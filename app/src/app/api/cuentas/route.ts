import { accesoActual } from "@/lib/acceso-servidor";
// Invitaciones al equipo de una cuenta. Aquí solo se exige sesión; quién puede invitar a qué cuenta lo decide la base (0008).
const ACCIONES = new Set(["invitar_cuenta", "reenviar_cuenta"]);
export async function POST(req: Request) {
  const origen = req.headers.get("origin");
  if (origen && new URL(origen).host !== (req.headers.get("host") || new URL(req.url).host)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  try {
    const actual = await accesoActual();
    if (!actual) return Response.json({ error: "Tu sesión venció." }, { status: 401 });
    const body = await req.json().catch(() => null);
    if (!body || !ACCIONES.has(body.accion)) return Response.json({ error: "Solicitud no válida." }, { status: 400 });
    const limpio = body.accion === "reenviar_cuenta" ? { accion: body.accion, id: String(body.id || "") } : { accion: body.accion, cuenta: String(body.cuenta || ""), email: String(body.email || ""), rol: String(body.rol || "") };
    const { data: { session } } = await actual.sb.auth.getSession();
    if (!session) return Response.json({ error: "Tu sesión venció." }, { status: 401 });
    const { data, error } = await actual.sb.functions.invoke("cm-equipo", { body: { ...limpio, origen: origen || new URL(req.url).origin }, headers: { Authorization: `Bearer ${session.access_token}` } });
    if (error) {
      const contexto = (error as { context?: Response }).context;
      const detalle = contexto instanceof Response ? await contexto.json().catch(() => null) : null;
      return Response.json({ error: detalle?.error || "El servicio de invitaciones no está disponible. Verifica su configuración antes de reenviar." }, { status: contexto?.status || 503 });
    }
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "No se pudo completar la solicitud. Inténtalo de nuevo." }, { status: 503 }); }
}
