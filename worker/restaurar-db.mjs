// Respaldos de la base (C2) a mano. Desde content-manager/worker:
//   npm run respaldar-db                         → hace un respaldo ahora (PC + R2)
//   npm run restaurar-db                         → lista los respaldos (PC y R2)
//   npm run restaurar-db -- 2026-12-09           → compara ese respaldo con la base actual (no cambia nada)
//   npm run restaurar-db -- 2026-12-09 --aplicar [--tabla piezas,ideas]
//       → escribe el respaldo en la base: inserta lo que falte y regresa a su valor respaldado lo que exista
//         (por llave primaria). NO borra filas que se crearon después del respaldo.
//         «eventos» (bitácora de En vivo) solo se restaura si la tabla está vacía.
// Si el proyecto de Supabase se perdiera: crear uno nuevo, correr app/supabase/migrations/ en orden, crear el
// usuario (Create new user + Auto Confirm), poner la URL/llave nuevas en worker/.env y Vercel, y luego --aplicar.
import fsp from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { R2, urlR2 } from "./r2.mjs";
import { TABLAS, PREFIJO, DIR_LOCAL, listarR2, crearRespaldoDb } from "./respaldo-db.mjs";

const args = process.argv.slice(2);
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) { console.error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en worker/.env"); process.exit(1); }
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false }, db: { schema: process.env.SUPABASE_SCHEMA || "public" } });

async function locales() {
  try { return (await fsp.readdir(DIR_LOCAL)).filter((n) => n.endsWith(".json.gz")).map((n) => n.replace(".json.gz", "")).sort(); } catch { return []; }
}

async function cargar(fecha) {
  const local = path.join(DIR_LOCAL, `${fecha}.json.gz`);
  let gz = await fsp.readFile(local).catch(() => null);
  if (!gz && R2) {
    const r = await R2.aws.fetch(urlR2(`${PREFIJO}${fecha}.json.gz`));
    if (r.ok) gz = Buffer.from(await r.arrayBuffer());
  }
  if (!gz) throw new Error(`No encontré el respaldo ${fecha} ni en la PC ni en R2.`);
  return JSON.parse(gunzipSync(gz).toString("utf8"));
}

async function contar(tabla) {
  const { count, error } = await db.from(tabla).select("*", { count: "exact", head: true });
  return error ? `¿? (${error.message})` : count;
}

async function main() {
  if (args[0] === "ahora") {
    const { respaldarDb } = crearRespaldoDb({ db, log: (...m) => console.log(...m), evento: async (e) => { await db.from("eventos").insert({ agente: "content-manager", ...e }); } });
    await respaldarDb({ forzar: true });
    return;
  }

  if (!args[0]) {
    const pc = await locales();
    const nube = R2 ? (await listarR2(PREFIJO)).map((k) => k.slice(PREFIJO.length).replace(".json.gz", "")) : [];
    const todas = [...new Set([...pc, ...nube])].sort();
    if (!todas.length) return console.log("Aún no hay respaldos. Haz uno con: npm run respaldar-db");
    console.log("Respaldos de la base:\n");
    for (const f of todas) console.log(`  ${f}   ${pc.includes(f) ? "PC" : "  "} ${nube.includes(f) ? "R2" : ""}`);
    console.log(`\nVer uno: npm run restaurar-db -- ${todas.at(-1)}`);
    return;
  }

  const fecha = args[0];
  const aplicar = args.includes("--aplicar");
  const i = args.indexOf("--tabla");
  const solo = i >= 0 ? args[i + 1]?.split(",") : null;
  const r = await cargar(fecha);
  console.log(`Respaldo ${fecha} (creado ${r.creado})\n`);
  console.log("  tabla               respaldo   ahora");
  const tablas = TABLAS.filter((t) => r.tablas[t] && (!solo || solo.includes(t)));
  for (const t of tablas) console.log(`  ${t.padEnd(20)}${String(r.tablas[t].length).padStart(8)}${String(await contar(t)).padStart(8)}`);
  if (r.usuarios?.length) console.log(`\n  Usuarios de acceso en el respaldo: ${r.usuarios.map((u) => u.email).join(", ")} (se recrean a mano en Supabase).`);

  if (!aplicar) return console.log(`\nNo cambié nada. Para escribirlo en la base: npm run restaurar-db -- ${fecha} --aplicar`);

  console.log("\nRestaurando…");
  for (const t of tablas) {
    let filas = r.tablas[t];
    if (!filas.length) continue;
    if (t === "eventos") {
      if ((await contar(t)) !== 0) { console.log(`  eventos: la tabla ya tiene datos, la dejo como está`); continue; }
      filas = filas.map(({ id, ...resto }) => resto); // id es «generated always»: Postgres pone uno nuevo
    }
    for (let k = 0; k < filas.length; k += 500) {
      const lote = filas.slice(k, k + 500);
      const { error } = t === "eventos" ? await db.from(t).insert(lote) : await db.from(t).upsert(lote);
      if (error) throw new Error(`${t}: ${error.message}`);
    }
    console.log(`  ${t}: ${filas.length} filas`);
  }
  console.log("Listo.");
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
