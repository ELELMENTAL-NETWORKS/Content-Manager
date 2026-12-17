import { exigirAcceso } from "@/lib/acceso-servidor";
const ACCIONES = new Set(["invitar", "reenviar", "cancelar", "rol", "suspender", "reactivar", "recuperacion"]);
export async function POST(req: Request) {
  const origen = req.headers.get("origin");
  if (origen && new URL(origen).host !== (req.headers.get("host") || new URL(req.url).host)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  try {
    const actual = await exigirAcceso("equipo");
    if (!actual) return Response.json({ error: "No tienes permiso para administrar el equipo." }, { status: 403 });
    if (!actual.acceso.migrado) return Response.json({ error: "La actualización de permisos está pendiente de activar." }, { status: 503 });
    const body = await req.json().catch(() => null);
    if (!body || !ACCIONES.has(body.accion)) return Response.json({ error: "Solicitud no válida." }, { status: 400 });
    const { data: { session } } = await actual.sb.auth.getSession();
    if (!session) return Response.json({ error: "Tu sesión venció." }, { status: 401 });
    const { data, error } = await actual.sb.functions.invoke("cm-equipo", { body: { ...body, origen: origen || new URL(req.url).origin }, headers: { Authorization: `Bearer ${session.access_token}` } });
    if (error) {
      const contexto = (error as { context?: Response }).context;
      const detalle = contexto instanceof Response ? await contexto.json().catch(() => null) : null;
      return Response.json({ error: detalle?.error || "El servicio de equipo no está disponible. Verifica su configuración antes de reenviar." }, { status: contexto?.status || 503 });
    }
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "No se pudo completar la solicitud. Inténtalo de nuevo." }, { status: 503 }); }
}
