// Publicación en TikTok y métricas (E3). Mismo esquema que instagram.mjs / youtube.mjs:
// - cuenta(): consulta creator_info y la deja en conexiones('tiktok').datos para que la app arme el formulario.
// - publicar(): publicaciones red 'TikTok', estado 'programada', hora cumplida → Direct Post con lo que Eric eligió
//   (privacidad, interacciones, contenido comercial). Sube el archivo por partes (FILE_UPLOAD) y espera el resultado.
//   Mientras la app no pase la auditoría de TikTok, TikTok deja los posts como privados (SELF_ONLY).
// - medir(): a las 48 h y 7 días, vistas / me gusta / comentarios / compartidos (video.query).
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { tiktok, tiktokListo } from "./tiktok.mjs";
import { R2, bajarArchivo } from "./r2.mjs";

export { tiktokListo };
const MAX_INTENTOS = 3;
const MB = 1024 * 1024;

/** Reglas de TikTok: partes de 5–64 MB (la última puede ser mayor); menos de 5 MB = una sola parte. */
function partes(size) {
  if (size < 5 * MB) return { chunk: size, total: 1 };
  const chunk = 10 * MB;
  return { chunk, total: Math.max(1, Math.floor(size / chunk)) };
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export function crearTiktok({ db, CM, log, evento }) {
  let publicando = false;

  async function cuenta() {
    if (!tiktokListo()) return null;
    try {
      const c = await tiktok("post/publish/creator_info/query/", { method: "POST", body: {} });
      const datos = {
        nickname: c.creator_nickname, usuario: c.creator_username, avatar: c.creator_avatar_url,
        privacidad: c.privacy_level_options ?? [], sin_comentarios: !!c.comment_disabled, sin_duo: !!c.duet_disabled,
        sin_stitch: !!c.stitch_disabled, max_segundos: c.max_video_post_duration_sec ?? null, revisado_at: new Date().toISOString(),
      };
      await db.from("conexiones").update({ datos, estado: "conectada" }).eq("id", "tiktok");
      return c;
    } catch (e) {
      log("tiktok: consultar cuenta falló:", e.message);
      return null;
    }
  }

  async function videoLocal(pieza) {
    if (pieza.render_path) {
      const abs = path.join(CM, pieza.render_path);
      if (fs.existsSync(abs)) return { abs, temporal: false };
    }
    if (pieza.render_nube && R2) {
      const abs = path.join(os.tmpdir(), `cm-tt-${Date.now()}${path.extname(pieza.render_nube) || ".mp4"}`);
      await bajarArchivo(pieza.render_nube, abs);
      return { abs, temporal: true };
    }
    throw new Error("No encontré el video final de la pieza (ni en la PC ni en la nube)");
  }

  async function publicar() {
    if (publicando || !tiktokListo()) return;
    publicando = true;
    try {
      const { data: pendientes, error } = await db.from("publicaciones").select("*")
        .eq("red", "TikTok").eq("estado", "programada").lte("programada_at", new Date().toISOString()).order("programada_at").limit(3);
      if (error) throw new Error(error.message);
      for (const p of pendientes ?? []) await publicarUna(p);
    } catch (e) {
      log("tiktok: revisar pendientes falló:", e.message);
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
      const o = p.opciones ?? {};
      // TikTok pide volver a consultar la cuenta justo antes de publicar.
      const c = await cuenta();
      if (!c) throw new Error("No pude consultar la cuenta de TikTok");
      if (!o.privacy_level || !(c.privacy_level_options ?? []).includes(o.privacy_level)) throw new Error(`La privacidad elegida (${o.privacy_level ?? "ninguna"}) ya no está disponible en tu cuenta`);
      archivo = await videoLocal(pieza ?? {});
      const { size } = await fsp.stat(archivo.abs);
      const { chunk, total } = partes(size);
      log(`tiktok: publicando «${pieza.titulo}»…`);
      await evento({ pieza_id: p.pieza_id, tipo: "inicio", mensaje: "Publicando en TikTok…" });
      const init = await tiktok("post/publish/video/init/", {
        method: "POST",
        body: {
          post_info: {
            title: (p.texto ?? "").slice(0, 2200), privacy_level: o.privacy_level,
            disable_comment: !!o.disable_comment, disable_duet: !!o.disable_duet, disable_stitch: !!o.disable_stitch,
            brand_content_toggle: !!o.brand_content_toggle, brand_organic_toggle: !!o.brand_organic_toggle,
          },
          source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: total },
        },
      });
      // Subida por partes (la última se lleva el sobrante).
      const fh = await fsp.open(archivo.abs, "r");
      try {
        for (let n = 0; n < total; n++) {
          const ini = n * chunk, fin = n === total - 1 ? size - 1 : ini + chunk - 1;
          const buf = Buffer.alloc(fin - ini + 1);
          await fh.read(buf, 0, buf.length, ini);
          const r = await fetch(init.upload_url, { method: "PUT", body: buf, headers: { "content-type": "video/mp4", "content-range": `bytes ${ini}-${fin}/${size}` } });
          if (!r.ok) throw new Error(`TikTok rechazó la parte ${n + 1}/${total} (HTTP ${r.status})`);
        }
      } finally { await fh.close(); }
      // Esperar el resultado (hasta 15 min).
      let estado, idPublico;
      for (let i = 0; i < 60; i++) {
        await esperar(15000);
        const s = await tiktok("post/publish/status/fetch/", { method: "POST", body: { publish_id: init.publish_id } });
        estado = s.status;
        if (estado === "FAILED") throw new Error(`TikTok no lo publicó (${s.fail_reason ?? "sin motivo"})`);
        if (estado === "PUBLISH_COMPLETE") { idPublico = s.publicaly_available_post_id?.[0]; break; }
      }
      if (estado !== "PUBLISH_COMPLETE") throw new Error(`TikTok sigue procesando (${estado ?? "sin estado"}); revisa tu perfil`);
      const usuario = c.creator_username;
      const url = idPublico && usuario ? `https://www.tiktok.com/@${usuario}/video/${idPublico}` : null;
      const privado = o.privacy_level === "SELF_ONLY" || !idPublico;
      await db.from("publicaciones").update({
        estado: "publicada", publicada_at: new Date().toISOString(), externo_id: idPublico ?? init.publish_id, url,
        error: !idPublico ? "Quedó como privado: TikTok solo publica en público cuando la app pasa su auditoría" : null,
      }).eq("id", p.id);
      await db.from("piezas").update({ estado: "PUBLICADO" }).eq("id", p.pieza_id).in("estado", ["CORTE_OK", "COPY_OK", "PROGRAMADO"]);
      log(`tiktok: publicado ${url ?? `(privado, publish_id ${init.publish_id})`}`);
      await evento({ pieza_id: p.pieza_id, tipo: "fin", mensaje: privado ? "Publicado en TikTok como privado (solo tú lo ves)." : `Publicado en TikTok: ${url}` });
    } catch (e) {
      const intentos = (p.intentos ?? 0) + 1;
      const final = intentos >= MAX_INTENTOS || /privacidad elegida|spam|limit/i.test(e.message);
      await db.from("publicaciones").update({
        estado: final ? "fallida" : "programada", intentos, error: e.message.slice(0, 500),
        ...(final ? {} : { programada_at: new Date(Date.now() + 10 * 60000).toISOString() }),
      }).eq("id", p.id);
      log(`tiktok: falló (intento ${intentos}/${MAX_INTENTOS}):`, e.message);
      await evento({ pieza_id: p.pieza_id, tipo: "error", mensaje: `TikTok: ${e.message}${final ? " · ya no se reintenta: revisa y vuelve a programar" : ` · reintento ${intentos + 1}/${MAX_INTENTOS} en 10 min`}` });
    } finally {
      if (archivo?.temporal) await fsp.unlink(archivo.abs).catch(() => {});
    }
  }

  async function medir() {
    if (!tiktokListo()) return;
    try {
      const desde = new Date(Date.now() - 9 * 86400000).toISOString();
      const { data: pubs } = await db.from("publicaciones").select("id,pieza_id,externo_id,publicada_at,url,metricas(ventana)")
        .eq("red", "TikTok").eq("estado", "publicada").not("url", "is", null).gte("publicada_at", desde);
      for (const p of pubs ?? []) {
        const horas = (Date.now() - new Date(p.publicada_at).getTime()) / 3600000;
        const hechas = new Set((p.metricas ?? []).map((m) => m.ventana));
        const ventana = horas >= 168 ? (hechas.has("7d") ? null : "7d") : horas >= 48 && !hechas.has("48h") ? "48h" : null;
        if (!ventana) continue;
        try {
          const d = await tiktok("video/query/?fields=id,view_count,like_count,comment_count,share_count", { method: "POST", body: { filters: { video_ids: [p.externo_id] } } });
          const v = d.videos?.[0];
          if (!v) continue;
          const m = { vistas: v.view_count ?? null, me_gusta: v.like_count ?? null, comentarios: v.comment_count ?? null, compartidos: v.share_count ?? null };
          await db.from("metricas").upsert({ publicacion_id: p.id, ventana, ...m, registrada_at: new Date().toISOString() }, { onConflict: "publicacion_id,ventana" });
          log(`tiktok: métricas ${ventana} de ${p.pieza_id}: ${m.vistas ?? "?"} vistas`);
          await evento({ pieza_id: p.pieza_id, tipo: "texto", mensaje: `Métricas de TikTok a ${ventana}: ${m.vistas ?? "?"} vistas · ${m.me_gusta ?? "?"} me gusta · ${m.compartidos ?? "?"} compartidos`, datos: m });
        } catch (e) {
          log(`tiktok: métricas de ${p.pieza_id} fallaron:`, e.message);
        }
      }
    } catch (e) {
      log("tiktok: medir falló:", e.message);
    }
  }

  return { cuenta, publicar, medir };
}

