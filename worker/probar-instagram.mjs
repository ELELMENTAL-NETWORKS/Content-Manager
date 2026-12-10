// Prueba de Instagram SIN publicar nada. Desde content-manager/worker:
//   npm run probar-instagram                → revisa token, cuenta y cupo de publicación
//   npm run probar-instagram -- <video.mp4> → además sube el video a R2 (pruebas/), Meta lo procesa como Reel
//                                              y se detiene ANTES de publicar (el contenedor caduca solo en 24 h).
// Nunca imprime el token.
import path from "node:path";
import { R2, subirArchivo, urlR2 } from "./r2.mjs";
import { instagramListo, prepararReel } from "./instagram.mjs";

const API = "https://graph.facebook.com/v23.0";
const t = process.env.META_ACCESS_TOKEN?.trim();
const ig = process.env.INSTAGRAM_USER_ID;
const g = async (ruta) => (await fetch(`${API}/${ruta}${ruta.includes("?") ? "&" : "?"}access_token=${encodeURIComponent(t)}`)).json();

if (!instagramListo()) { console.log("Falta META_ACCESS_TOKEN, INSTAGRAM_USER_ID o R2_* en worker/.env"); process.exit(1); }
const cuenta = await g(`${ig}?fields=username,followers_count,media_count`);
if (cuenta.error) { console.log("Error con la cuenta:", cuenta.error.message); process.exit(1); }
console.log(`Cuenta: @${cuenta.username} · ${cuenta.followers_count} seguidores · ${cuenta.media_count} publicaciones`);
const lim = await g(`${ig}/content_publishing_limit?fields=quota_usage,config`);
console.log(`Cupo: ${lim.data?.[0]?.quota_usage ?? "?"} de ${lim.data?.[0]?.config?.quota_total ?? "?"} en 24 h`);

const archivo = process.argv[2];
if (archivo) {
  const clave = `pruebas/${Date.now()}_${path.basename(archivo).replace(/[^\w.\-]+/g, "_")}`;
  try {
    await subirArchivo(path.resolve(archivo), clave, "video/mp4");
    console.log("Video en R2. Meta lo está procesando (puede tardar 1–3 min)…");
    const id = await prepararReel({ clave, texto: "Prueba (no se publica)", log: (m) => console.log(" ", m) });
    console.log(`OK: Meta procesó el Reel (contenedor ${id}). NO se publicó; el contenedor caduca solo.`);
  } catch (e) {
    console.log("Falló:", e.message);
    process.exitCode = 1;
  } finally {
    await R2.aws.fetch(urlR2(clave), { method: "DELETE" }).catch(() => {});
  }
}
