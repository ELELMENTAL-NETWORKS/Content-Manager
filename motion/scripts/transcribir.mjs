// Transcribe un video/audio en español con whisper.cpp (local, sin API) y genera
// captions.json con timestamps por palabra, listo para ReelEditado (props.captions).
//
// Uso (desde content-manager/remotion):
//   node scripts/transcribir.mjs <entrada.mp4> <salida-captions.json> [modelo]
// modelo: large-v3-turbo (default, ~1.6 GB, el que recomienda la skill editor-video) | medium | small
// La primera vez descarga whisper.cpp y el modelo en content-manager/.whisper/ (se reutiliza).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync, renameSync } from "node:fs";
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
// Desde whisper.cpp 1.7.4 el programa es build/bin/whisper-cli(.exe). En Windows el zip 1.7.x lo trae en Release/:
// se mueve a build/bin/, que es donde lo busca Remotion.
const ejecutable = path.join(whisperDir, "build", "bin", process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli");
const acomodarRelease = () => {
  const release = path.join(whisperDir, "Release");
  if (existsSync(ejecutable) || !existsSync(path.join(release, path.basename(ejecutable)))) return;
  mkdirSync(path.dirname(ejecutable), { recursive: true });
  for (const f of readdirSync(release)) renameSync(path.join(release, f), path.join(path.dirname(ejecutable), f));
  rmSync(release, { recursive: true, force: true });
};
acomodarRelease();
if (!existsSync(ejecutable)) {
  // installWhisperCpp no instala si la carpeta ya existe (aunque falte el programa): si .whisper/ ya tiene el modelo,
  // se instala en una carpeta temporal y se mueve adentro, sin volver a bajar el modelo.
  if (existsSync(whisperDir)) {
    const tmp = `${whisperDir}-instalando`;
    rmSync(tmp, { recursive: true, force: true });
    await installWhisperCpp({ to: tmp, version: VERSION, printOutput: false });
    for (const f of readdirSync(tmp)) renameSync(path.join(tmp, f), path.join(whisperDir, f));
    rmSync(tmp, { recursive: true, force: true });
  } else {
    await installWhisperCpp({ to: whisperDir, version: VERSION, printOutput: false });
  }
  acomodarRelease();
}
mkdirSync(whisperDir, { recursive: true });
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
