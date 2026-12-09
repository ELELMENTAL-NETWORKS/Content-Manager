import { adminActual, r2Configurado, urlFirmada } from "@/lib/r2";

// Reproduce un archivo de R2: verifica la sesión y redirige a una URL firmada (GET, 1 h).
// Uso: <video src="/api/media?clave=renders/…">
export async function GET(req: Request) {
  const clave = new URL(req.url).searchParams.get("clave") ?? "";
  if (!/^(renders|brutos)\/[^\0]+$/.test(clave) || clave.includes("..")) return Response.json({ error: "Clave no válida" }, { status: 400 });
  if (!r2Configurado()) return Response.json({ error: "R2 sin configurar" }, { status: 503 });
  if (!(await adminActual())) return Response.json({ error: "Sin permiso" }, { status: 401 });
  return new Response(null, { status: 302, headers: { location: await urlFirmada(clave, "GET", 3600), "cache-control": "private, max-age=600" } });
}
