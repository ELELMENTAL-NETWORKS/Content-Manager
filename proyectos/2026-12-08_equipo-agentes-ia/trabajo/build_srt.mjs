import fs from "node:fs";

const captions = JSON.parse(fs.readFileSync(new URL("./captions_cortado.json", import.meta.url), "utf8"));

// Agrupa por ~2s igual que Subtitulos.tsx (createTikTokStyleCaptions) de forma simple para el .srt.
const AGRUPAR_MS = 2000;
const paginas = [];
let actual = null;
for (const w of captions) {
  if (!actual || w.startMs - actual.tokens[actual.tokens.length - 1].endMs > 1200 || w.endMs - actual.tokens[0].startMs > AGRUPAR_MS) {
    actual = { tokens: [w] };
    paginas.push(actual);
  } else {
    actual.tokens.push(w);
  }
}

const srtTime = (ms) => {
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  const msR = String(Math.floor(ms % 1000)).padStart(3, "0");
  return `${h}:${m}:${s},${msR}`;
};

const lines = paginas.map((p, i) => {
  const start = p.tokens[0].startMs;
  const end = p.tokens[p.tokens.length - 1].endMs + 300;
  const text = p.tokens.map((t) => t.text).join("").trim();
  return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${text}\n`;
});

fs.writeFileSync(new URL("../entrega/2026-12-08_equipo-agentes-ia.srt", import.meta.url), lines.join("\n"));
console.log(`SRT listo: ${paginas.length} líneas`);
