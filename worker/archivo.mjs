// Respaldo de videos en R2 (archivo/…) y limpieza del disco local (C1).
// - respaldar(): sube a R2 los archivos de brutos/ y proyectos/<id>/entrega/ que aún no estén (mismo tamaño).
// - limpiar(): borra de la PC los archivos de piezas publicadas hace más de DIAS días, SOLO si R2
//   confirma el mismo tamaño justo antes de borrar. proyectos/<id>/trabajo/ no se toca.
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { R2, subirArchivo, tamanoEnR2 } from "./r2.mjs";

export const DIAS = 30;
const GRACIA_DIAS = 7; // un archivo recuperado (mtime reciente) no se borra antes de esto
const MEDIOS = /\.(mp4|mov|m4v|mkv|webm|wav|mp3|m4a|aac|png|jpe?g|webp|heic)$/i;
const TIPOS = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
const MB = (b) => Math.round(b / 1048576);

export function crearArchivo({ db, CM, log, evento }) {
  const rel = (abs) => path.relative(CM, abs).split(path.sep).join("/");
  const clave = (r) => `archivo/${r}`;
  // Índice local de lo ya confirmado en R2: evita preguntar a R2 por cada archivo en cada vuelta.
  const rutaIndice = path.join(path.dirname(fileURLToPath(import.meta.url)), "logs", "archivo.json");
  let indice = {};
  try { indice = JSON.parse(fs.readFileSync(rutaIndice, "utf8")); } catch { /* primera vez */ }
  const guardarIndice = () => { fs.mkdirSync(path.dirname(rutaIndice), { recursive: true }); fs.writeFileSync(rutaIndice, JSON.stringify(indice, null, 1)); };

  async function listar(dir, filtro = () => true) {
    let nombres = [];
    try { nombres = await fsp.readdir(dir); } catch { return []; }
    const out = [];
    for (const n of nombres) {
      if (n.startsWith(".") || /\.(subiendo|descargando)$/.test(n) || !MEDIOS.test(n) || !filtro(n)) continue;
      const abs = path.join(dir, n);
      const st = await fsp.stat(abs).catch(() => null);
      if (st?.isFile()) out.push({ abs, rel: rel(abs), size: st.size, mtime: st.mtimeMs });
    }
    return out;
  }

  /** Archivos de medios que se respaldan: brutos/ y la entrega final de cada proyecto. */
  async function candidatos() {
    const lista = await listar(path.join(CM, "brutos"));
    let ids = [];
    try { ids = (await fsp.readdir(path.join(CM, "proyectos"), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name); } catch { /* vacío */ }
    for (const id of ids) lista.push(...(await listar(path.join(CM, "proyectos", id, "entrega"))));
    return lista;
  }

  let respaldando = false;
  async function respaldar() {
    if (!R2 || respaldando) return;
    respaldando = true;
    let subidos = 0, bytes = 0;
    try {
      for (const f of await candidatos()) {
        if (Date.now() - f.mtime < 2 * 60000) continue;           // se está escribiendo: la próxima vuelta
        const ya = indice[f.rel];
        if (ya && ya.size === f.size && ya.mtime === f.mtime) continue;
        const enR2 = await tamanoEnR2(clave(f.rel)).catch(() => undefined);
        if (enR2 !== f.size) {
          log(`respaldo: subiendo ${f.rel} (${MB(f.size)} MB)…`);
          try { await subirArchivo(f.abs, clave(f.rel), TIPOS[path.extname(f.abs).toLowerCase()]); }
          catch (e) { log(`respaldo de ${f.rel} falló:`, e.message); continue; }
          subidos++; bytes += f.size;
        }
        indice[f.rel] = { size: f.size, mtime: f.mtime, at: new Date().toISOString() };
        guardarIndice();
      }
      if (subidos) log(`respaldo: ${subidos} archivo(s), ${MB(bytes)} MB → R2 archivo/`);
    } finally { respaldando = false; }
  }

  /** Fecha desde la que cuentan los DIAS: la última publicación; null si aún no se puede limpiar. */
  async function publicadaDesde(p) {
    const { data: pubs } = await db.from("publicaciones").select("estado,publicada_at").eq("pieza_id", p.id);
    if ((pubs ?? []).some((x) => x.estado === "programada")) return null; // todavía sale en alguna red
    const fechas = (pubs ?? []).filter((x) => x.estado === "publicada" && x.publicada_at).map((x) => Date.parse(x.publicada_at));
    if (fechas.length) return Math.max(...fechas);
    return p.salida_at ? Date.parse(p.salida_at) : null;
  }

  let limpiando = false;
  async function limpiar() {
    if (!R2 || limpiando) return;
    limpiando = true;
    try {
      const { data: piezas } = await db.from("piezas").select("id,titulo,salida_at").in("estado", ["PUBLICADO", "MEDIDO"]);
      for (const p of piezas ?? []) {
        const desde = await publicadaDesde(p);
        if (!desde || Date.now() - desde < DIAS * 86400000) continue;
        const archivos = [
          ...(await listar(path.join(CM, "brutos"), (n) => n.startsWith(`${p.id}_`))),
          ...(await listar(path.join(CM, "proyectos", p.id, "entrega"))),
        ];
        let borrados = 0, bytes = 0;
        for (const f of archivos) {
          if (Date.now() - f.mtime < GRACIA_DIAS * 86400000) continue; // recuperado hace poco: se respeta
          const enR2 = await tamanoEnR2(clave(f.rel)).catch(() => undefined);
          if (enR2 !== f.size) { log(`limpieza: ${f.rel} aún no está respaldado; no lo borro`); continue; }
          await fsp.rm(f.abs);
          borrados++; bytes += f.size;
        }
        if (borrados) {
          const msg = `Liberé ${MB(bytes)} MB de tu PC: ${borrados} archivo(s) de «${p.titulo}» (publicada hace más de ${DIAS} días). Siguen en el respaldo; recupéralos con npm run recuperar -- ${p.id}`;
          log(`limpieza: ${msg}`);
          await evento({ pieza_id: p.id, tipo: "archivo", mensaje: msg });
        }
      }
    } finally { limpiando = false; }
  }

  return { respaldar, limpiar };
}
