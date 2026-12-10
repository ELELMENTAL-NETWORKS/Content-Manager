// Publicación automática en YouTube (Shorts y videos) y métricas (E2).
// - publicar(): publicaciones red 'YT Shorts' | 'YT', estado 'programada', hora cumplida (Eric las programa en la app:
//   eso es su OK) → sube el video (subida reanudable) como público.
//   El texto se guarda como «título\n\ndescripción» (primera línea = título, máx. 100 caracteres).
// - medir(): a las 48 h y 7 días: vistas/me gusta/comentarios (Data API, al momento) + retención, compartidos y
//   suscriptores ganados (Analytics, llega con 1–3 días de retraso).
// Credenciales: google-oauth.json + google-token.json, solo en esta PC (ver google.mjs).
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { google, accessToken, youtubeListo } from "./google.mjs";
import { R2, bajarArchivo } from "./r2.mjs";

export { youtubeListo };
const REDES = ["YT Shorts", "YT"];
const MAX_INTENTOS = 3;

/** Separa «título\n\ndescripción». */
export function tituloYDescripcion(texto = "", red = "YT") {
  const [primera, ...resto] = String(texto).split(/\r?\n/);
  const titulo = (primera || "Sin título").replace(/[<>]/g, "").slice(0, 100);
  let descripcion = resto.join("\n").trim().replace(/[<>]/g, "").slice(0, 4900);
  if (red === "YT Shorts" && !/#shorts/i.test(titulo + descripcion)) descripcion = `${descripcion}\n\n#Shorts`.trim();
  return { titulo, descripcion };
}

/** Sube un archivo local a YouTube. Devuelve el recurso del video (id, status.privacyStatus…). */
export async function subirVideo(abs, { titulo, descripcion, privacidad = "public" }) {
  const { size } = await fsp.stat(abs);
  const ini = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      authorization: `Bearer ${await accessToken()}`, "content-type": "application/json; charset=UTF-8",
      "x-upload-content-length": String(size), "x-upload-content-type": "video/*",
    },
    body: JSON.stringify({
      snippet: { title: titulo, description: descripcion, categoryId: "22", defaultLanguage: "es", defaultAudioLanguage: "es" },
      status: { privacyStatus: privacidad, selfDeclaredMadeForKids: false },
    }),
  });
  if (!ini.ok) { const j = await ini.json().catch(() => ({})); throw new Error(`YouTube ${ini.status}: ${j.error?.message ?? "no aceptó la subida"}`); }
  const destino = ini.headers.get("location");
  const r = await fetch(destino, {
    method: "PUT", headers: { "content-length": String(size), "content-type": "video/*" },
    body: fs.createReadStream(abs), duplex: "half",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YouTube ${r.status}: ${j.error?.message ?? "falló la subida"}`);
  return j;
}

export function crearYoutube({ db, CM, log, evento }) {
  let publicando = false;

  /** Ruta local del video final; si solo está en R2, lo baja a una carpeta temporal. */
  async function videoLocal(pieza) {
    if (pieza.render_path) {
      const abs = path.join(CM, pieza.render_path);
      if (fs.existsSync(abs)) return { abs, temporal: false };
    }
    if (pieza.render_nube && R2) {
      const abs = path.join(os.tmpdir(), `cm-yt-${Date.now()}${path.extname(pieza.render_nube) || ".mp4"}`);
      await bajarArchivo(pieza.render_nube, abs);
      return { abs, temporal: true };
    }
    throw new Error("No encontré el video final de la pieza (ni en la PC ni en la nube)");
  }

  async function publicar() {
    if (publicando || !youtubeListo()) return;
    publicando = true;
    try {
      const { data: pendientes, error } = await db.from("publicaciones").select("*")
        .in("red", REDES).eq("estado", "programada").lte("programada_at", new Date().toISOString()).order("programada_at").limit(3);
      if (error) throw new Error(error.message);
      for (const p of pendientes ?? []) await publicarUna(p);
    } catch (e) {
      log("youtube: revisar pendientes falló:", e.message);
    } finally {
      publicando = false;
    }
  }

  async function publicarUna(p) {
    const { data: tomada } = await db.from("publicaciones").update({ estado: "publicando", error: null })
      .eq("id", p.id).eq("estado", "programada").select("id");
    if (!tomada?.length) return;
    const { data: pieza } = await db.from("piezas").select("id,titulo,render_path,render_nube").eq("id", p.pieza_id).single();
    let archivo;
    try {
      archivo = await videoLocal(pieza ?? {});
      const { titulo, descripcion } = tituloYDescripcion(p.texto, p.red);
      log(`youtube: subiendo «${titulo}» (${p.red})…`);
      await evento({ pieza_id: p.pieza_id, tipo: "inicio", mensaje: `Subiendo a YouTube (${p.red})…` });
      const v = await subirVideo(archivo.abs, { titulo, descripcion, privacidad: "public" });
      const url = p.red === "YT Shorts" ? `https://youtube.com/shorts/${v.id}` : `https://youtu.be/${v.id}`;
      // Proyectos sin auditoría de YouTube: el video puede quedar forzado a privado.
      const forzadoPrivado = v.status?.privacyStatus && v.status.privacyStatus !== "public";
      await db.from("publicaciones").update({
        estado: "publicada", publicada_at: new Date().toISOString(), externo_id: v.id, url,
        error: forzadoPrivado ? `YouTube lo dejó como «${v.status.privacyStatus}»: cámbialo a público en YouTube Studio` : null,
      }).eq("id", p.id);
      await db.from("piezas").update({ estado: "PUBLICADO" }).eq("id", p.pieza_id).in("estado", ["CORTE_OK", "COPY_OK", "PROGRAMADO"]);
      log(`youtube: subido ${url}${forzadoPrivado ? ` (quedó ${v.status.privacyStatus})` : ""}`);
      await evento({ pieza_id: p.pieza_id, tipo: forzadoPrivado ? "error" : "fin", mensaje: forzadoPrivado
        ? `YouTube subió el video pero lo dejó «${v.status.privacyStatus}». Ábrelo en YouTube Studio y ponlo público: ${url}`
        : `Publicado en YouTube: ${url}` });
    } catch (e) {
      const intentos = (p.intentos ?? 0) + 1;
      const final = intentos >= MAX_INTENTOS || /quota/i.test(e.message);
      await db.from("publicaciones").update({
        estado: final ? "fallida" : "programada", intentos, error: e.message.slice(0, 500),
        ...(final ? {} : { programada_at: new Date(Date.now() + 10 * 60000).toISOString() }),
      }).eq("id", p.id);
      log(`youtube: falló (intento ${intentos}/${MAX_INTENTOS}):`, e.message);
      await evento({ pieza_id: p.pieza_id, tipo: "error", mensaje: `YouTube: ${e.message}${final ? " · ya no se reintenta: revisa y vuelve a programar" : ` · reintento ${intentos + 1}/${MAX_INTENTOS} en 10 min`}` });
    } finally {
      if (archivo?.temporal) await fsp.unlink(archivo.abs).catch(() => {});
    }
  }

  async function metricasDe(videoId, publicadaAt) {
    const m = {};
    const d = await google(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoId}`);
    const s = d.items?.[0]?.statistics ?? {};
    m.vistas = s.viewCount != null ? Number(s.viewCount) : null;
    m.me_gusta = s.likeCount != null ? Number(s.likeCount) : null;
    m.comentarios = s.commentCount != null ? Number(s.commentCount) : null;
    try {
      const desde = publicadaAt.slice(0, 10), hasta = new Date().toISOString().slice(0, 10);
      const a = await google(`https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${desde}&endDate=${hasta}&filters=video==${videoId}&metrics=shares,averageViewPercentage,subscribersGained`);
      const [compartidos, retencion, suscriptores] = a.rows?.[0] ?? [];
      Object.assign(m, { compartidos: compartidos ?? null, retencion_pct: retencion ?? null, seguidores: suscriptores ?? null });
    } catch { /* Analytics aún sin datos */ }
    return m;
  }

  async function medir() {
    if (!youtubeListo()) return;
    try {
      const desde = new Date(Date.now() - 9 * 86400000).toISOString();
      const { data: pubs } = await db.from("publicaciones").select("id,pieza_id,red,externo_id,publicada_at,metricas(ventana)")
        .in("red", REDES).eq("estado", "publicada").not("externo_id", "is", null).gte("publicada_at", desde);
      for (const p of pubs ?? []) {
        const horas = (Date.now() - new Date(p.publicada_at).getTime()) / 3600000;
        const hechas = new Set((p.metricas ?? []).map((m) => m.ventana));
        const ventana = horas >= 168 ? (hechas.has("7d") ? null : "7d") : horas >= 48 && !hechas.has("48h") ? "48h" : null;
        if (!ventana) continue;
        try {
          const m = await metricasDe(p.externo_id, p.publicada_at);
          await db.from("metricas").upsert({ publicacion_id: p.id, ventana, ...m, registrada_at: new Date().toISOString() }, { onConflict: "publicacion_id,ventana" });
          log(`youtube: métricas ${ventana} de ${p.pieza_id}: ${m.vistas ?? "?"} vistas`);
          await evento({ pieza_id: p.pieza_id, tipo: "texto", mensaje: `Métricas de ${p.red} a ${ventana}: ${m.vistas ?? "?"} vistas · ${m.me_gusta ?? "?"} me gusta · retención ${m.retencion_pct ?? "?"} %`, datos: m });
        } catch (e) {
          log(`youtube: métricas de ${p.pieza_id} fallaron:`, e.message);
        }
      }
    } catch (e) {
      log("youtube: medir falló:", e.message);
    }
  }

  return { publicar, medir };
}
