// Genera UN archivo .sql con la estructura completa + los datos del último respaldo de la base (C2),
// listo para pegar en el SQL Editor de un proyecto de Supabase nuevo. `npm run exportar-sql [-- AAAA-MM-DD]`
// Sale en worker/respaldos/ (fuera de git): trae datos privados (correo de admin, token del vigía).
// No incluye usuarios de acceso (las contraseñas no salen de Supabase): se crean a mano.
import fs from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { TABLAS, DIR_LOCAL } from "./respaldo-db.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const esquema = fs.readFileSync(path.join(DIR, "..", "app", "supabase", "esquema-completo.sql"), "utf8");
const fechas = fs.readdirSync(DIR_LOCAL).filter((n) => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(n)).sort();
const archivo = process.argv[2] ? `${process.argv[2]}.json.gz` : fechas.at(-1);
if (!archivo || !fs.existsSync(path.join(DIR_LOCAL, archivo))) { console.log("No hay respaldo. Corre antes: npm run respaldar-db"); process.exit(1); }
const r = JSON.parse(gunzipSync(fs.readFileSync(path.join(DIR_LOCAL, archivo))).toString("utf8"));

// Cada tabla se inserta desde JSON con json_populate_recordset: respeta tipos (jsonb, arreglos, enums, fechas).
// Etiqueta $cm$ … $cm$ para no tener que escapar comillas.
const lit = (v) => { const s = JSON.stringify(v); if (s.includes("$cm$")) throw new Error("dato con $cm$"); return `$cm$${s}$cm$`; };
let datos = `\n-- ════════════ DATOS (respaldo ${archivo.replace(".json.gz", "")}, creado ${r.creado}) ════════════\n`;
datos += "-- Las conexiones del esquema traen valores iniciales: se reemplazan por las del respaldo.\n";
datos += "delete from conexiones;\n";
for (const t of TABLAS) {
  const filas = r.tablas[t] ?? [];
  if (!filas.length) { datos += `-- ${t}: sin filas\n`; continue; }
  const override = t === "eventos" ? " overriding system value" : "";
  datos += `insert into ${t}${override} select * from json_populate_recordset(null::${t}, ${lit(filas)}) on conflict do nothing;\n`;
}
datos += "select setval(pg_get_serial_sequence('eventos','id'), coalesce((select max(id) from eventos), 1));\n";
const usuarios = (r.usuarios ?? []).map((u) => u.email).join(", ");
datos += `-- Usuarios de acceso del proyecto anterior: ${usuarios || "ninguno"} → crearlos en Authentication → Users → Add user (Auto Confirm).\n`;

const salida = path.join(DIR_LOCAL, `exportacion-completa-${archivo.replace(".json.gz", "")}.sql`);
fs.writeFileSync(salida, `-- Exportación completa del Content Manager: estructura + datos. PRIVADO: no subir a git ni compartir.\n${esquema}\n${datos}`);
const filas = Object.values(r.tablas).reduce((n, f) => n + f.length, 0);
console.log(`Listo: ${salida}\n${filas} filas de ${TABLAS.length} tablas · ${Math.round(fs.statSync(salida).size / 1024)} KB`);
