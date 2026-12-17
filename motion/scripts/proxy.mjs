// Copia ligera (proxy) del bruto: el único archivo de video con el que trabaja la receta.
// Se hace UNA vez por video, al llegar el bruto (el worker la lanza solo). Nunca se recodifica el 4K otra vez.
//   node scripts/proxy.mjs <bruto> <id-pieza>
// Salida: motion/public/proyectos/<id>/proxy.mp4 (1080 de ancho en vertical, 30 fps, keyframe cada 1 s para
// que Remotion salte rápido entre tramos) + proxy.json con duración y medidas.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const [bruto, id] = process.argv.slice(2);
if (!bruto || !id) {
  console.error("Uso: node scripts/proxy.mjs <bruto> <id-pieza>");
  process.exit(2);
}
if (!existsSync(bruto)) {
  console.error(`No existe el bruto: ${bruto}`);
  process.exit(2);
}

const sonda = (archivo) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", archivo], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffprobe falló: ${r.stderr}`);
  return JSON.parse(r.stdout);
};

// Medidas visibles (respeta la rotación del celular: un .mov 3840x2160 con rotación 90 es vertical).
const info = sonda(bruto);
const v = info.streams.find((s) => s.codec_type === "video");
const rot = Math.abs(Number(v.tags?.rotate ?? v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0)) % 180;
const ancho = rot === 90 ? v.height : v.width;
const alto = rot === 90 ? v.width : v.height;
const vertical = alto >= ancho;
// Lado corto a 1080 (vertical 1080x1920, horizontal 1920x1080); nunca agranda.
const escala = vertical ? `scale='min(1080,iw)':-2` : `scale=-2:'min(1080,ih)'`;

const carpeta = path.resolve(aqui, "..", "public", "proyectos", id);
mkdirSync(carpeta, { recursive: true });
const salida = path.join(carpeta, "proxy.mp4");
const temporal = path.join(carpeta, "proxy.tmp.mp4");

const t0 = Date.now();
const args = [
  "-y", "-hide_banner", "-loglevel", "error", "-stats",
  "-i", bruto,
  "-map", "0:v:0", "-map", "0:a:0?",
  "-vf", `${escala},fps=30,format=yuv420p`,
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
  "-g", "30", "-keyint_min", "30", "-sc_threshold", "0",
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
  "-movflags", "+faststart",
  temporal,
];
const r = spawnSync("ffmpeg", args, { stdio: "inherit" });
if (r.status !== 0) {
  console.error("ffmpeg falló al crear el proxy");
  process.exit(1);
}

// Verificación: se abre, dura lo mismo que el bruto (±0.2 s) y trae audio.
const p = sonda(temporal);
const durBruto = Number(info.format.duration);
const durProxy = Number(p.format.duration);
const pv = p.streams.find((s) => s.codec_type === "video");
const tieneAudio = p.streams.some((s) => s.codec_type === "audio");
if (Math.abs(durBruto - durProxy) > 0.2 || !tieneAudio) {
  console.error(`Proxy inválido: bruto ${durBruto}s, proxy ${durProxy}s, audio=${tieneAudio}`);
  process.exit(1);
}
// Renombrar solo cuando está verificado (nunca dejar un proxy roto con el nombre bueno).
if (existsSync(salida)) spawnSync(process.platform === "win32" ? "cmd" : "rm", process.platform === "win32" ? ["/c", "del", "/f", "/q", salida] : ["-f", salida]);
await import("node:fs").then((fs) => fs.renameSync(temporal, salida));

const meta = {
  bruto: path.resolve(bruto),
  proxy: `proyectos/${id}/proxy.mp4`,
  duracion: durProxy,
  ancho: pv.width,
  alto: pv.height,
  creado: new Date().toISOString(),
  segundosEnCrear: Math.round((Date.now() - t0) / 1000),
  megas: Math.round(statSync(salida).size / 1e6),
};
writeFileSync(path.join(carpeta, "proxy.json"), JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta));
