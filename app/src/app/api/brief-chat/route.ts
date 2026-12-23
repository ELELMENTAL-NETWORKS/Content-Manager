// Chat del brief con IA. Pública (el cliente no tiene cuenta): se autoriza con el token del enlace, igual que el formulario.
// Usa la llave anónima de Supabase y las funciones atadas al enlace (0008 y 0011); nunca la llave maestra.
// La llave de OpenRouter vive solo en las variables de entorno de Vercel (OPENROUTER_API_KEY) y nunca llega al navegador.
import { createClient } from "@supabase/supabase-js";
import { ESQUEMA } from "@/lib/supabase/esquema";
import { limpiar, type EstadoBrief, type Respuestas, type TipoCliente } from "@/lib/brief";
import { HERRAMIENTA_GUARDAR, aplicarRespuestas, estadoBrief, promptSistema, type MensajeChat } from "@/lib/brief-chat";

export const maxDuration = 90;

const MODELOS = (process.env.BRIEF_CHAT_MODELOS || "anthropic/claude-sonnet-5.6,anthropic/claude-sonnet-5.5").split(",").map(s => s.trim()).filter(Boolean);
const TOPE_USD = Number(process.env.BRIEF_CHAT_TOPE_USD || "2");
const VUELTAS = 4;

type Brief = { nombre: string; equipo?: string; tipo: TipoCliente; estado: EstadoBrief; respuestas: Respuestas };
type Historial = { mensajes: MensajeChat[]; gasto_usd: number | string; mensajes_cliente: number };
type LlamadaHerramienta = { id: string; type: "function"; function: { name: string; arguments: string } };
type MensajeOR = { role: "system" | "user" | "assistant" | "tool"; content: unknown; tool_calls?: LlamadaHerramienta[]; tool_call_id?: string; reasoning_details?: unknown };

const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
const amable = (m: string) => /no es válido|venció|ya fue enviado|límite|muy rápido|no válido/i.test(m) ? m : "No pudimos guardar el mensaje. Inténtalo de nuevo.";

export async function POST(req: Request) {
  const llave = process.env.OPENROUTER_API_KEY;
  if (!llave) return json({ error: "El chat no está disponible por ahora. Puedes seguir con el formulario.", sinChat: true }, 503);

  let token = "", mensaje = "";
  try { ({ token, mensaje } = await req.json()); } catch { /* cuerpo inválido */ }
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return json({ error: "Este enlace no es válido." }, 400);
  if (typeof mensaje !== "string" || !mensaje.trim() || mensaje.length > 4000) return json({ error: "Escribe un mensaje (máximo 4,000 caracteres)." }, 400);
  mensaje = mensaje.trim();

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { db: { schema: ESQUEMA }, auth: { persistSession: false } });
  const [b, h] = await Promise.all([sb.rpc("brief_publico", { p_token: token }), sb.rpc("brief_chat_publico", { p_token: token })]);
  if (b.error || !b.data) return json({ error: amable(b.error?.message ?? "") }, 403);
  if (h.error || !h.data) return json({ error: "El chat no está disponible por ahora. Puedes seguir con el formulario.", sinChat: true }, 503);
  const brief = b.data as Brief, historial = h.data as Historial;
  if (brief.estado !== "borrador") return json({ error: "Este brief ya fue enviado. Si necesitas cambiar algo, escríbele a tu equipo." }, 409);
  // Los mismos frenos de la base, revisados ANTES de gastar en la IA.
  const ultimo = historial.mensajes.at(-1)?.creado_at;
  if (ultimo && Date.now() - new Date(ultimo).getTime() < 2500) return json({ error: "Vas muy rápido: espera un momento y vuelve a enviar." }, 429);
  if (historial.mensajes_cliente >= 200) return json({ error: "Este chat alcanzó su límite de mensajes. Puedes seguir con el formulario.", sinChat: true }, 429);
  if (Number(historial.gasto_usd) >= TOPE_USD) return json({ error: "Este chat llegó a su límite. Tu avance está guardado: puedes terminar con el formulario.", sinChat: true }, 429);

  const mensajes: MensajeOR[] = [
    { role: "system", content: [{ type: "text", text: promptSistema(brief), cache_control: { type: "ephemeral" } }] },
    ...historial.mensajes.slice(-80).map(m => ({ role: m.rol === "ia" ? "assistant" as const : "user" as const, content: m.contenido })),
    { role: "user", content: `${estadoBrief(brief.respuestas ?? {})}\n\n${mensaje}` },
  ];

  let respuestas: Respuestas = { ...(brief.respuestas ?? {}) }, cambio = false;
  let costo = 0, entrada = 0, salida = 0, modelo = MODELOS[0], texto = "";
  for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
    let r: Response;
    try {
      r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json", "X-Title": "Content Manager · Brief" },
        body: JSON.stringify({
          models: MODELOS, messages: mensajes, tools: [HERRAMIENTA_GUARDAR], tool_choice: "auto",
          max_tokens: 2500, reasoning: { effort: "low" }, usage: { include: true },
        }),
        signal: AbortSignal.timeout(75_000),
      });
    } catch { return json({ error: "La IA tardó demasiado en responder. Inténtalo de nuevo." }, 504); }
    const j = await r.json().catch(() => null) as { model?: string; error?: { message?: string }; usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number }; choices?: { message: MensajeOR & { content: string | null } }[] } | null;
    if (!r.ok || !j || j.error || !j.choices?.[0]) {
      console.error("brief-chat: OpenRouter", r.status, j?.error?.message?.slice(0, 200));
      return json({ error: "La IA no pudo responder en este momento. Inténtalo de nuevo en un minuto." }, 502);
    }
    modelo = j.model ?? modelo;
    costo += j.usage?.cost ?? 0; entrada += j.usage?.prompt_tokens ?? 0; salida += j.usage?.completion_tokens ?? 0;
    const m = j.choices[0].message;
    if (!m.tool_calls?.length) { texto = (m.content ?? "").trim(); break; }
    mensajes.push({ role: "assistant", content: m.content ?? "", tool_calls: m.tool_calls, ...(m.reasoning_details ? { reasoning_details: m.reasoning_details } : {}) });
    for (const llamada of m.tool_calls) {
      let resultado: string;
      if (llamada.function?.name !== "guardar_respuestas") resultado = "Herramienta desconocida.";
      else {
        let args: unknown = null;
        try { args = JSON.parse(llamada.function.arguments || "{}"); } catch { /* JSON inválido */ }
        const a = aplicarRespuestas(respuestas, args);
        if (a.guardadas.length) { respuestas = a.respuestas; cambio = true; }
        resultado = [a.guardadas.length ? `Guardado: ${a.guardadas.join(", ")}.` : "", ...a.errores].filter(Boolean).join(" ") || "Nada que guardar.";
      }
      mensajes.push({ role: "tool", tool_call_id: llamada.id, content: resultado });
    }
  }
  if (!texto) texto = "Listo, ya lo guardé en tu brief. ¿Seguimos?";

  if (cambio) {
    const g = await sb.rpc("guardar_brief_publico", { p_token: token, p_respuestas: limpiar(respuestas), p_enviar: false });
    if (g.error) return json({ error: amable(g.error.message) }, 409);
  }
  const reg = await sb.rpc("brief_chat_registrar", {
    p_token: token, p_cliente: mensaje, p_ia: texto.slice(0, 12000), p_modelo: modelo,
    p_tokens_entrada: entrada, p_tokens_salida: salida, p_costo_usd: Math.round(costo * 1e6) / 1e6,
  });
  if (reg.error) return json({ error: amable(reg.error.message) }, 409);
  return json({ respuesta: texto, respuestas: limpiar(respuestas), costo_usd: costo });
}
