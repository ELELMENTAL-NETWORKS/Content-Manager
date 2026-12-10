// Baja del respaldo (R2 archivo/) los videos de una pieza a su lugar original en content-manager/.
// Uso (en content-manager/worker):  npm run recuperar -- 2026-12-09_mi-pieza
//                                   npm run recuperar            (lista las piezas que hay en el respaldo)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { R2, bajarArchivo } from "./r2.mjs";

const CM = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!R2) { console.error("Faltan las variables R2_* en worker/.env"); process.exitCode = 1; }

async function listar(prefijo) {
  const claves = [];
  let token = null;
  do {
    const q = new URLSearchParams({ "list-type": "2", prefix: prefijo });
    if (token) q.set("continuation-token", token);
    const r = await R2.aws.fetch(`${R2.base}?${q}`);
    const xml = await r.text();
    if (!r.ok) throw new Error(`R2 list ${r.status}`);
    for (const m of xml.matchAll(/<Contents>[\s\S]*?<Key>([^<]+)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g))
      claves.push({ clave: m[1].replace(/&amp;/g, "&"), size: Number(m[2]) });
    token = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1] ?? null;
  } while (token);
  return claves;
}

async function principal() {
if (!R2) return;
const pieza = process.argv[2];
if (!pieza) {
  const todo = [...(await listar("archivo/brutos/")), ...(await listar("archivo/proyectos/"))];
  const ids = new Set(todo.map((x) => x.clave.match(/^archivo\/(?:brutos\/(\d{4}-\d{2}-\d{2}_[^_]+)_|proyectos\/([^/]+)\/)/)).filter(Boolean).map((m) => m[1] || m[2]));
  console.log(ids.size ? `Piezas en el respaldo:\n  ${[...ids].sort().join("\n  ")}\n\nUsa: npm run recuperar -- <pieza>` : "El respaldo está vacío.");
  return;
}

const objetos = [...(await listar(`archivo/brutos/${pieza}_`)), ...(await listar(`archivo/proyectos/${pieza}/entrega/`))];
if (!objetos.length) { console.log(`No encontré nada de «${pieza}» en el respaldo.`); return; }
for (const o of objetos) {
  const destino = path.join(CM, ...o.clave.replace(/^archivo\//, "").split("/"));
  if (fs.existsSync(destino) && fs.statSync(destino).size === o.size) { console.log(`ya está: ${path.relative(CM, destino)}`); continue; }
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  process.stdout.write(`bajando ${path.relative(CM, destino)} (${Math.round(o.size / 1048576)} MB)… `);
  await bajarArchivo(o.clave, destino);
  console.log("listo");
}
console.log(`\nRecuperados en content-manager/. Se quedan en tu PC al menos 7 días; después la limpieza los vuelve a quitar (siguen en el respaldo). Si los quieres conservar, muévelos fuera de content-manager/.`);
}

// Sin process.exit(): en Windows, cerrar a la fuerza con fetch abiertos dispara un assert de libuv.
await principal();
