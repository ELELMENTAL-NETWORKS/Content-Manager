// Publicación automática en Instagram y métricas (E1).
// - publicar(): toma las publicaciones red='IG', estado='programada' con hora cumplida (Eric las programa en la app:
//   eso es su OK para esa pieza, red y fecha), sube el Reel vía URL firmada de R2 y lo publica.
// - medir(): a las 48 h y 7 días de publicada, lee las métricas del Reel y las guarda en «metricas».
// El token (META_ACCESS_TOKEN) vive solo en worker/.env: nunca se imprime ni sale de esta PC.
import { R2, urlR2 } from "./r2.mjs";

const API = "https://graph.facebook.com/v23.0";
const MAX_INTENTOS = 3;
const ESPERA_PROCESO_MIN = 15; // minutos máximos que esperamos a que Meta procese el video

const token = () => process.env.META_ACCESS_TOKEN?.trim();
export const instagramListo = () => Boolean(token() && process.env.INSTAGRAM_USER_ID && R2);

/** Llama a la Graph API. Nunca incluye el token en los errores. */
async function graph(ruta, { method = "GET", params = {} } = {}) {
  const q = new URLSearchParams({ ...params, access_token: token() });
  const r = method === "GET" ? await fetch(`${API}/${ruta}?${q}`) : await fetch(`${API}/${ruta}`, { method, body: q });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`Instagram: ${j.error?.error_user_msg || j.error?.message || `HTTP ${r.status}`}`);
  return j;
}

/** URL temporal (GET) de un objeto de R2 para que Meta descargue el video. */
async function urlTemporal(clave, segundos = 3 * 3600) {
  const u = new URL(urlR2(clave));
  u.searchParams.set("X-Amz-Expires", String(segundos));
  return (await R2.aws.sign(u.toString(), { method: "GET", aws: { signQuery: true } })).url;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Crea el contenedor del Reel y espera a que Meta termine de procesarlo. Devuelve el id del contenedor. */
export async function prepararReel({ clave, texto, log = () => {} }) {
  const igId = process.env.INSTAGRAM_USER_ID;
  const video_url = await urlTemporal(clave);
  const { id } = await graph(`${igId}/media`, { method: "POST", params: { media_type: "REELS", video_url, caption: texto ?? "", share_to_feed: "true" } });
  const limite = Date.now() + ESPERA_PROCESO_MIN * 60000;
  while (Date.now() < limite) {
    await esperar(15000);
    const { status_code, status } = await graph(id, { params: { fields: "status_code,status" } });
    if (status_code === "FINISHED") return id;
    if (status_code === "ERROR" || status_code === "EXPIRED") throw new Error(`Meta no pudo procesar el video (${status_code}: ${status ?? "sin detalle"})`);
    log(`instagram: Meta procesando el video (${status_code})…`);
  }
  throw new Error(`Meta tardó más de ${ESPERA_PROCESO_MIN} min en procesar el video`);
}

export function crearInstagram({ db, log, evento }) {
  let publicando = false;

  async function publicar() {
    if (publicando || !instagramListo()) return;
    publicando = true;
    try {
      const { data: pendientes, error } = await db.from("publicaciones").select("*")
        .eq("red", "IG").eq("estado", "programada").lte("programada_at", new Date().toISOString()).order("programada_at").limit(5);
      if (error) throw new Error(error.message);
      for (const p of pendientes ?? []) await publicarUna(p);
    } catch (e) {
      log("instagram: revisar pendientes falló:", e.message);
    } finally {
      publicando = false;
    }
  }

  async function publicarUna(p) {
    // Reservar la fila (si otra vuelta ya la tomó, no hace nada): evita publicar dos veces.
    const { data: tomada } = await db.from("publicaciones").update({ estado: "publicando", error: null })
      .eq("id", p.id).eq("estado", "programada").select("id");
    if (!tomada?.length) return;
    const { data: pieza } = await db.from("piezas").select("id,titulo,render_nube,estado").eq("id", p.pieza_id).single();
    try {
      if (!pieza?.render_nube) throw new Error("La pieza no tiene el video final en la nube (render_nube vacío)");
      log(`instagram: publicando «${pieza.titulo}»…`);
      await evento({ pieza_id: p.pieza_id, tipo: "inicio", mensaje: "Publicando el Reel en Instagram…" });
      const contenedor = await prepararReel({ clave: pieza.render_nube, texto: p.texto, log });
      const { id: mediaId } = await graph(`${process.env.INSTAGRAM_USER_ID}/media_publish`, { method: "POST", params: { creation_id: contenedor } });
      const { permalink } = await graph(mediaId, { params: { fields: "permalink" } }).catch(() => ({}));
      await db.from("publicaciones").update({ estado: "publicada", publicada_at: new Date().toISOString(), externo_id: mediaId, url: permalink ?? null, error: null }).eq("id", p.id);
      await db.from("piezas").update({ estado: "PUBLICADO" }).eq("id", p.pieza_id).in("estado", ["CORTE_OK", "COPY_OK", "PROGRAMADO"]);
      log(`instagram: publicado ${permalink ?? mediaId}`);
      await evento({ pieza_id: p.pieza_id, tipo: "fin", mensaje: `Publicado en Instagram${permalink ? `: ${permalink}` : ""}` });
    } catch (e) {
      const intentos = (p.intentos ?? 0) + 1;
      const final = intentos >= MAX_INTENTOS;
      // Si no es el último intento, vuelve a «programada» en 10 min.
      await db.from("publicaciones").update({
        estado: final ? "fallida" : "programada", intentos, error: e.message.slice(0, 500),
        ...(final ? {} : { programada_at: new Date(Date.now() + 10 * 60000).toISOString() }),
      }).eq("id", p.id);
      log(`instagram: falló (intento ${intentos}/${MAX_INTENTOS}):`, e.message);
      await evento({ pieza_id: p.pieza_id, tipo: "error", mensaje: `Instagram: ${e.message}${final ? " · ya no se reintenta: revisa y vuelve a programar" : ` · reintento ${intentos + 1}/${MAX_INTENTOS} en 10 min`}` });
    }
  }

  /** Métricas de un Reel. Las básicas en una llamada; las opcionales una por una (Meta cambia los nombres). */
  async function metricasDe(mediaId) {
    const v = {};
    const leer = (data) => { for (const d of data ?? []) v[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? null; };
    leer((await graph(`${mediaId}/insights`, { params: { metric: "reach,views,likes,comments,saved,shares" } })).data);
    for (const extra of ["ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "follows", "profile_visits"]) {
      try { leer((await graph(`${mediaId}/insights`, { params: { metric: extra } })).data); } catch { /* no disponible */ }
    }
    return v;
  }

  async function medir() {
    if (!instagramListo()) return;
    try {
      const desde = new Date(Date.now() - 9 * 86400000).toISOString(); // 7 días + margen por si la PC estuvo apagada
      const { data: pubs } = await db.from("publicaciones").select("id,pieza_id,externo_id,publicada_at,metricas(ventana)")
        .eq("red", "IG").eq("estado", "publicada").not("externo_id", "is", null).gte("publicada_at", desde);
      for (const p of pubs ?? []) {
        const horas = (Date.now() - new Date(p.publicada_at).getTime()) / 3600000;
        const hechas = new Set((p.metricas ?? []).map((m) => m.ventana));
        // Si la PC estuvo apagada y ya pasaron 7 días, la de 48 h se omite (ya no sería de 48 h).
        const ventana = horas >= 168 ? (hechas.has("7d") ? null : "7d") : horas >= 48 && !hechas.has("48h") ? "48h" : null;
        if (!ventana) continue;
        try {
          const m = await metricasDe(p.externo_id);
          await db.from("metricas").upsert({
            publicacion_id: p.id, ventana,
            vistas: m.views ?? null, alcance: m.reach ?? null, me_gusta: m.likes ?? null, comentarios: m.comments ?? null,
            guardados: m.saved ?? null, compartidos: m.shares ?? null, seguidores: m.follows ?? null,
            registrada_at: new Date().toISOString(),
          }, { onConflict: "publicacion_id,ventana" });
          log(`instagram: métricas ${ventana} de ${p.pieza_id}: ${m.views ?? "?"} vistas, ${m.reach ?? "?"} alcance`);
          await evento({ pieza_id: p.pieza_id, tipo: "texto", mensaje: `Métricas de Instagram a ${ventana}: ${m.views ?? "?"} vistas · ${m.reach ?? "?"} cuentas alcanzadas · ${m.likes ?? "?"} me gusta · ${m.saved ?? "?"} guardados`, datos: m });
        } catch (e) {
          log(`instagram: métricas de ${p.pieza_id} fallaron:`, e.message);
        }
      }
    } catch (e) {
      log("instagram: medir falló:", e.message);
    }
  }

  return { publicar, medir };
}
