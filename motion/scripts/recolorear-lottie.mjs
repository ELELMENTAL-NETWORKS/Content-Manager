// Recolorea un Lottie JSON a la marca: colores saturados → escarlata, el resto (blancos, grises, negros) → tinta.
// Uso: node scripts/recolorear-lottie.mjs <entrada.json> <salida.json> [--acento #DD1515] [--tinta #1E1E1E]
import { readFileSync, writeFileSync } from "node:fs";

const [entrada, salida, ...resto] = process.argv.slice(2);
if (!entrada || !salida) {
  console.error("Uso: node scripts/recolorear-lottie.mjs <entrada.json> <salida.json> [--acento #hex] [--tinta #hex]");
  process.exit(1);
}
const opt = (n, d) => (resto.includes(n) ? resto[resto.indexOf(n) + 1] : d);
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255);
const ACENTO = rgb(opt("--acento", "#DD1515"));
const TINTA = rgb(opt("--tinta", "#1E1E1E"));
let n = 0;
const mapa = (c) => {
  n++;
  const sat = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
  return (sat > 0.25 ? ACENTO : TINTA).concat(c.length > 3 ? [c[3]] : []);
};
const recorrer = (o) => {
  if (!o || typeof o !== "object") return;
  if ((o.ty === "st" || o.ty === "fl") && o.c) {
    if (!o.c.a && Array.isArray(o.c.k)) o.c.k = mapa(o.c.k);
    else if (o.c.a) for (const kf of o.c.k) { if (kf.s) kf.s = mapa(kf.s); if (kf.e) kf.e = mapa(kf.e); }
  }
  for (const k in o) recorrer(o[k]);
};
const j = JSON.parse(readFileSync(entrada, "utf8"));
recorrer(j.layers);
recorrer(j.assets);
writeFileSync(salida, JSON.stringify(j));
console.log(`${salida}: ${n} colores recoloreados`);
