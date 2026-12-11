import { createClient } from "@supabase/supabase-js";
import { handleSchedule } from "@vercel/schedules";
import { ESQUEMA } from "@/lib/supabase/esquema";

// Vigía del worker (B3). Función PRIVADA: solo la ejecuta el programador de Vercel (schedule «vigia-worker»
// en vercel.json, cada 5 min). Avisa por Telegram si el worker lleva más de 15 min sin latir y hay algo
// esperando; y avisa cuando vuelve. Lee la base con vigia(token), no con la service_role key.

const MINUTOS_SIN_SENAL = 15;

async function telegram(texto: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) throw new Error("Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID");
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: texto, disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error(`Telegram respondió ${r.status}: ${await r.text()}`);
}

type Estado = { visto_at: string | null; trabajos: number; subidas: number; ultimo_aviso: string | null };

async function revisarWorker() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false }, db: { schema: ESQUEMA } });
  const token = process.env.VIGIA_TOKEN;
  if (!token) throw new Error("Falta VIGIA_TOKEN");
  const consultar = async (aviso?: string) => {
    const { data, error } = await sb.rpc("vigia", { p_token: token, p_aviso: aviso ?? null });
    if (error) throw new Error(`vigia(): ${error.message}`);
    return data as Estado;
  };

  const e = await consultar();
  const minutos = e.visto_at ? Math.round((Date.now() - new Date(e.visto_at).getTime()) / 60000) : Infinity;
  const caido = minutos > MINUTOS_SIN_SENAL;
  const esperando = Number(e.trabajos) + Number(e.subidas);

  if (caido && esperando > 0 && e.ultimo_aviso !== "caido") {
    const partes = [e.subidas ? `${e.subidas} video(s) en la nube` : "", e.trabajos ? `${e.trabajos} trabajo(s) en cola` : ""].filter(Boolean).join(" y ");
    await telegram(
      `⚠️ Content Manager: tu PC lleva ${Number.isFinite(minutos) ? `${minutos} min` : "rato"} sin señal y hay ${partes} esperando.\n\n` +
      `Revisa que la PC esté encendida, sin suspender y con tu sesión iniciada (el worker arranca solo al iniciar sesión).`,
    );
    await consultar("caido");
    return { aviso: "caido", minutos, esperando };
  }
  if (!caido && e.ultimo_aviso === "caido") {
    await telegram(`✅ Content Manager: tu PC volvió a dar señal. ${esperando ? `Ya está trabajando lo pendiente (${esperando}).` : "No quedó nada pendiente."}`);
    await consultar("ok");
    return { aviso: "volvio", minutos, esperando };
  }
  return { aviso: null, minutos, esperando };
}

export const POST = handleSchedule(async (meta) => {
  const r = await revisarWorker();
  console.log(`vigia ${meta.executionId}: ${JSON.stringify(r)}`);
});
