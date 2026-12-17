// Remapea captions.json (tiempos del bruto) a la línea de tiempo tras los cortes de Fase 1,
// descarta palabras en los tramos cortados y corrige "Cloud Code" -> "Claude Code".
import fs from "node:fs";

const IN = new URL("./captions.json", import.meta.url);
const OUT = new URL("./captions_cortado.json", import.meta.url);

const segs = [
  { a: 0, b: 23910, off: 0 },
  { a: 28160, b: 28360, off: -4250 },
  { a: 28360, b: 55060, off: -4250 },
  { a: 56570, b: 56720, off: -5760 },
  { a: 56720, b: 67340, off: -5760 },
  { a: 72150, b: 72300, off: -10570 },
  { a: 72300, b: 98420, off: -10570 },
];

const raw = JSON.parse(fs.readFileSync(IN, "utf8"));
const out = [];
for (const w of raw) {
  const seg = segs.find((s) => w.startMs >= s.a && w.startMs < s.b);
  if (!seg) continue; // cae en un tramo cortado
  const text = w.text.replace(/Cloud/g, "Claude").replace(/Clod/g, "Claude");
  out.push({
    text,
    startMs: w.startMs + seg.off,
    endMs: w.endMs + seg.off,
    timestampMs: w.timestampMs + seg.off,
    confidence: w.confidence,
  });
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`Palabras originales: ${raw.length} · conservadas: ${out.length}`);
console.log(`Fin de la última palabra (ms): ${out[out.length - 1]?.endMs}`);
