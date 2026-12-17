import { adminActual, r2Configurado, urlFirmada } from "@/lib/r2";

// Prepara una subida a R2: registra la fila en `subidas` y devuelve la URL firmada (PUT, 1 h).
// El navegador sube el archivo directo a R2; Vercel nunca toca el video.

const MAX_BYTES = 5 * 1024 ** 3; // límite de un PUT simple en R2
const EXT = /\.(mp4|mov|m4v|webm|png|jpe?g|webp|wav|mp3|m4a)$/i;

function slug(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").split("-").slice(0, 5).join("-") || "pieza";
}
const hoyMX = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

export async function POST(req: Request) {
  if (!r2Configurado()) return Response.json({ error: "Falta configurar R2 en Vercel (variables R2_*)." }, { status: 503 });
  const sb = await adminActual("editar");
  if (!sb) return Response.json({ error: "Sin permiso" }, { status: 401 });

  const b = await req.json().catch(() => null) as
    { nombre?: string; bytes?: number; pieza?: string; titulo?: string; etapa?: string; pilar?: string; tipo?: string } | null;
  const nombre = (b?.nombre ?? "").split(/[\\/]/).pop()!.replace(/[^\w.\-]+/g, "_").slice(0, 120);
  if (!EXT.test(nombre)) return Response.json({ error: "Tipo de archivo no permitido" }, { status: 400 });
  if (b?.bytes && b.bytes > MAX_BYTES) return Response.json({ error: "El archivo pasa de 5 GB" }, { status: 400 });

  let piezaId = b?.pieza ?? "";
  const nueva = !piezaId;
  if (nueva) {
    if (!b?.titulo?.trim()) return Response.json({ error: "Falta la pieza o el título" }, { status: 400 });
    piezaId = `${hoyMX()}_${slug(b.titulo)}`;
  } else {
    const { data } = await sb.from("piezas").select("id").eq("id", piezaId).maybeSingle();
    if (!data) return Response.json({ error: "La pieza no existe" }, { status: 404 });
  }

  const clave = `brutos/${crypto.randomUUID()}_${nombre}`;
  const { data: fila, error } = await sb.from("subidas").insert({
    clave, nombre, bytes: b?.bytes ?? null, pieza_id: piezaId, nueva,
    titulo: nueva ? b!.titulo!.trim() : null, etapa: b?.etapa ?? null, pilar: b?.pilar ?? null, tipo: b?.tipo || null,
  }).select("id").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ id: fila.id, pieza: piezaId, url: await urlFirmada(clave, "PUT", 3600) });
}
