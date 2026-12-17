import { accesoActual } from "@/lib/acceso-servidor";
export async function GET() {
  try {
    const actual = await accesoActual();
    return Response.json(actual?.acceso ?? null, { status: actual ? 200 : 401, headers: { "Cache-Control": "private, no-store" } });
  } catch { return Response.json({ error: "No se pudieron comprobar tus permisos. Inténtalo de nuevo." }, { status: 503 }); }
}
