// Transcribe un video/audio en español con whisper.cpp (local, sin API) y genera
// captions.json con timestamps por palabra, listo para ReelEditado (props.captions).
//
// Uso (desde content-manager/remotion):
//   node scripts/transcribir.mjs <entrada.mp4> <salida-captions.json> [modelo]
// modelo: large-v3-turbo (default, ~1.6 GB, el que recomienda la skill editor-video) | medium | small
// La primera vez descarga whisper.cpp y el modelo en content-manager/.whisper/ (se reutiliza).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installWhisperCpp, downloadWhisperModel, transcribe, toCaptions } from "@remotion/install-whisper-cpp";

const [, , entrada, salida, modelo = "large-v3-turbo"] = process.argv;
if (!entrada || !salida) {
  console.error("Uso: node transcribir.mjs <entrada> <salida.json> [modelo]");
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const whisperDir = path.resolve(aqui, "..", "..", ".whisper");
const VERSION = "1.7.6";
mkdirSync(whisperDir, { recursive: true });

await installWhisperCpp({ to: whisperDir, version: VERSION, printOutput: false });
await downloadWhisperModel({ model: modelo, folder: whisperDir, printOutput: false });

// whisper.cpp requiere WAV 16 kHz mono
const wav = path.resolve(path.dirname(salida), "_tmp_16k.wav");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", entrada, "-ar", "16000", "-ac", "1", wav]);

const out = await transcribe({
  inputPath: wav,
  whisperPath: whisperDir,
  whisperCppVersion: VERSION,
  model: modelo,
  language: "es",
  tokenLevelTimestamps: true,
  printOutput: false,
});
rmSync(wav, { force: true });

const { captions } = toCaptions({ whisperCppOutput: out });
writeFileSync(salida, JSON.stringify(captions, null, 2), "utf-8");
writeFileSync(salida.replace(/\.json$/, ".txt"), captions.map((c) => c.text).join("").trim(), "utf-8");
console.log(`${captions.length} palabras -> ${salida} (+ .txt)`);
