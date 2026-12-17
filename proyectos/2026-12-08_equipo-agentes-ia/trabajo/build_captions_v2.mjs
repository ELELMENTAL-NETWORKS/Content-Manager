import fs from "node:fs";

const IN = new URL("./captions.json", import.meta.url);
const OUT = new URL("./captions_cortado_v2.json", import.meta.url);

const pieces = [
  { a: 0, b: 7.3, speed: 1 },
  { a: 7.8, b: 15.5, speed: 1 },
  { a: 15.5, b: 23.91, speed: 1.175 },
  { a: 23.91, b: 27.46, speed: 1.175 },
  { a: 28.36, b: 39.14, speed: 1.175 },
  { a: 39.14, b: 55.06, speed: 1 },
  { a: 56.72, b: 67.34, speed: 1 },
  { a: 72.15, b: 72.3, speed: 1 },
  { a: 72.3, b: 98.64, speed: 1 },
];
let cum = 0;
const withOut = pieces.map((p) => {
  const dur = (p.b - p.a) / p.speed;
  const outA = cum;
  cum += dur;
  return { ...p, outA, outB: cum };
});
function brutoToNew(tSec) {
  for (const p of withOut) {
    if (tSec >= p.a - 1e-6 && tSec <= p.b + 1e-6) return p.outA + (tSec - p.a) / p.speed;
  }
  return null;
}

const raw = JSON.parse(fs.readFileSync(IN, "utf8"));
const out = [];
for (const w of raw) {
  const startS = w.startMs / 1000;
  const endS = w.endMs / 1000;
  const nStart = brutoToNew(startS);
  const nEnd = brutoToNew(endS);
  if (nStart == null || nEnd == null) continue; // cae en un corte
  const text = w.text.replace(/Cloud/g, "Claude").replace(/Clod/g, "Claude");
  out.push({
    text,
    startMs: Math.round(nStart * 1000),
    endMs: Math.round(nEnd * 1000),
    timestampMs: Math.round(((w.timestampMs ?? w.startMs) / 1000 >= startS ? nStart : nStart) * 1000),
    confidence: w.confidence,
  });
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`Palabras originales: ${raw.length} · conservadas: ${out.length}`);
console.log(`Duracion total nueva (ultima pieza): ${cum.toFixed(3)}`);
console.log(`Fin de la ultima palabra (ms): ${out[out.length - 1]?.endMs}`);
