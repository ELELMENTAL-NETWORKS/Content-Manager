// Respaldo diario de la base Supabase (C2). El plan gratuito no da respaldos restaurables, así que el worker
// exporta todas las tablas a un JSON comprimido y lo guarda en dos lugares:
//   - R2: respaldo-db/AAAA-MM-DD.json.gz (se conservan los últimos DIAS_R2)
//   - PC: worker/respaldos/AAAA-MM-DD.json.gz (se conservan los últimos DIAS_PC)
// El esquema no va aquí: vive en app/supabase/migrations/ (en git). Restaurar: restaurar-db.mjs.
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { R2, urlR2 } from "./r2.mjs";

// En orden de dependencias (padres antes que hijos): así se restauran sin chocar con las llaves foráneas.
export const TABLAS = [
  "admins", "ajustes", "conexiones", "worker_estado", "piezas", "ideas", "aprobaciones", "notas_tramo",
  "hilos", "mensajes", "trabajos", "eventos", "publicaciones", "metricas", "campanas_dm", "interacciones_dm", "subidas",
  "miembros", "invitaciones", "auditoria_equipo",
  // 0008 (cuentas, clientes y brief):
  "cuentas", "miembros_cuenta", "auditoria_cuentas", "clientes", "briefs", "enlaces_cliente",
  // 0013 (biblioteca):
  "formatos", "ganchos",
];
// Tablas de migraciones posteriores a 0006: si la base aún no las tiene, el respaldo sigue sin ellas.
const OPCIONALES = ["miembros", "invitaciones", "auditoria_equipo", "cuentas", "miembros_cuenta", "auditoria_cuentas", "clientes", "briefs", "enlaces_cliente", "formatos", "ganchos"];
export const PREFIJO = "respaldo-db/";
export const DIR_LOCAL = path.join(path.dirname(fileURLToPath(import.meta.url)), "respaldos");
const DIAS_R2 = 30, DIAS_PC = 7, CADA_HORAS = 20;
const LOTE = 1000;

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }); // AAAA-MM-DD

/** Lee una tabla completa por páginas (la API devuelve como máximo 1000 filas por consulta). */
async function leerTabla(db, tabla) {
  const filas = [];
  for (let desde = 0; ; desde += LOTE) {
    const { data, error } = await db.from(tabla).select("*").range(desde, desde + LOTE - 1);
    if (error && OPCIONALES.includes(tabla) && ["PGRST205", "42P01"].includes(error.code)) return [];
    if (error) throw new Error(`${tabla}: ${error.message}`);
    filas.push(...data);
    if (data.length < LOTE) return filas;
  }
}

/** Claves de R2 bajo un prefijo (ListObjectsV2). */
export async function listarR2(prefijo) {
  const claves = [];
  let token = "";
  do {
    const q = `list-type=2&prefix=${encodeURIComponent(prefijo)}${token ? `&continuation-token=${encodeURIComponent(token)}` : ""}`;
    const r = await R2.aws.fetch(`${R2.base}?${q}`);
    if (!r.ok) throw new Error(`R2 listar ${r.status}`);
    const xml = await r.text();
    claves.push(...[...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]));
    token = /<IsTruncated>true<\/IsTruncated>/.test(xml) ? xml.match(/<NextContinuationToken>([^<]+)</)?.[1] ?? "" : "";
  } while (token);
  return claves.sort();
}

/** Arma el respaldo completo en memoria: { creado, tablas: { nombre: filas[] }, usuarios: [...] }. */
export async function exportarBase(db) {
  const tablas = {};
  for (const t of TABLAS) tablas[t] = await leerTabla(db, t);
  // Auth es compartido con otros productos; respaldar solo las referencias de este equipo.
  const usuarios = tablas.miembros.map(({ id, email }) => ({ id, email }));
  return { creado: new Date().toISOString(), tablas, usuarios };
}

export function crearRespaldoDb({ db, log, evento }) {
  let corriendo = false;
  let ultimo = 0; // ms del último respaldo correcto en esta sesión del worker

  async function respaldarDb({ forzar = false } = {}) {
    if (corriendo) return;
    corriendo = true;
    try {
      const fecha = hoy();
      const archivo = `${fecha}.json.gz`;
      const local = path.join(DIR_LOCAL, archivo);
      if (!forzar) {
        if (Date.now() - ultimo < CADA_HORAS * 3600000) return;
        const st = await fsp.stat(local).catch(() => null);
        if (st) { ultimo = st.mtimeMs; return; } // el de hoy ya existe
      }
      const datos = await exportarBase(db);
      const gz = gzipSync(JSON.stringify(datos));
      const filas = Object.values(datos.tablas).reduce((n, f) => n + f.length, 0);

      await fsp.mkdir(DIR_LOCAL, { recursive: true });
      await fsp.writeFile(local + ".tmp", gz);
      await fsp.rename(local + ".tmp", local);
      let enNube = false;
      if (R2) {
        const r = await R2.aws.fetch(urlR2(PREFIJO + archivo), { method: "PUT", body: gz, headers: { "content-type": "application/gzip" } });
        if (!r.ok) throw new Error(`R2 PUT ${r.status}`);
        enNube = true;
      }
      ultimo = Date.now();
      const kb = Math.round(gz.length / 1024);
      log(`respaldo-db: ${fecha} listo (${filas} filas, ${kb} KB)${enNube ? " · PC y R2" : " · solo PC (R2 sin configurar)"}`);
      await evento({ tipo: "texto",mensaje: `Respaldo de la base del ${fecha}: ${filas} filas (${kb} KB)${enNube ? ", en la PC y en R2" : ", en la PC"}` });

      // Rotación: borra los más viejos.
      const locales = (await fsp.readdir(DIR_LOCAL)).filter((n) => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(n)).sort();
      for (const n of locales.slice(0, -DIAS_PC)) await fsp.unlink(path.join(DIR_LOCAL, n)).catch(() => {});
      if (R2) {
        const claves = (await listarR2(PREFIJO)).filter((k) => /\d{4}-\d{2}-\d{2}\.json\.gz$/.test(k));
        for (const k of claves.slice(0, -DIAS_R2)) await R2.aws.fetch(urlR2(k), { method: "DELETE" }).catch(() => {});
      }
    } catch (e) {
      log(`respaldo-db: falló: ${e.message}`);
      await evento({ tipo: "error", mensaje: `Falló el respaldo de la base: ${e.message}` }).catch(() => {});
    } finally {
      corriendo = false;
    }
  }

  return { respaldarDb };
}
