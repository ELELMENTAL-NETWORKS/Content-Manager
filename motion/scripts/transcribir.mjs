// Transcribe un video/audio en español y genera captions.json con tiempos por palabra,
// listo para ReelEditado (props.captions).
//
// Motor (decisión de Eric 2026-12-17):
//   1. ElevenLabs Scribe por API si hay ELEVENLABS_API_KEY en worker/.env: ~3 s por video, oye repeticiones
//      y tropiezos ("de agente de-- de agentes") y da tiempos exactos. ~USD 0.20 por hora de audio.
//      Guarda además la respuesta completa en <salida>.scribe.json (incluye eventos de audio: risas, etc.).
//   2. Whisper local (whisper.cpp) como respaldo si no hay llave, si Scribe falla, o si se fuerza con --whisper.
//      En la laptop tarda ~28 min y suaviza los tropiezos.
//
// Uso (desde content-manager/motion):
//   node scripts/transcribir.mjs <entrada.mp4> <salida-captions.json> [--whisper] [modelo-whisper]
// modelo-whisper: large-v3-turbo (default) | medium | small. La primera vez descarga whisper.cpp y el modelo
// en content-manager/.whisper/ (se reutiliza).
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { llave } from "./ia.mjs";

const args = process.argv.slice(2);
const forzarWhisper = args.includes("--whisper");
const [entrada, salida, modelo = "large-v3-turbo"] = args.filter((a) => a !== "--whisper");
if (!entrada || !salida) {
  console.error("Uso: node transcribir.mjs <entrada> <salida.json> [--whisper] [modelo-whisper]");
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));

/** ElevenLabs Scribe → captions en el formato de Remotion (texto con espacio inicial entre palabras). */
async function conScribe(key) {
  // Solo el audio, mono 16 kHz en mp3: sube ~0.6 MB por cada 2 min en vez del video entero.
  const mp3 = path.resolve(path.dirname(salida), "_tmp_scribe.mp3");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", entrada, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", mp3]);
  try {
    for (const modeloScribe of ["scribe_v3", "scribe_v2"]) {
      const fd = new FormData();
      fd.append("model_id", modeloScribe);
      fd.append("language_code", "spa");
      fd.append("timestamps_granularity", "word");
      fd.append("tag_audio_events", "true");
      fd.append("file", new Blob([readFileSync(mp3)], { type: "audio/mpeg" }), "audio.mp3");
      const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
        method: "POST",
        headers: { "xi-api-key": key },
        body: fd,
      });
      const texto = await r.text();
      if (!r.ok) {
        console.log(`Scribe ${modeloScribe} respondió ${r.status}: ${texto.slice(0, 200)}`);
        if (r.status === 401 || r.status === 403) break; // llave mala o sin permiso: no tiene caso reintentar
        continue;
      }
      const j = JSON.parse(texto);
      writeFileSync(salida.replace(/\.json$/, ".scribe.json"), JSON.stringify(j, null, 2), "utf-8");
      // Solo palabras: los espacios los pone el texto y los eventos de audio ("(risas)") no van al subtítulo.
      const palabras = (j.words ?? []).filter((w) => w.type === "word");
      return palabras.map((w, i) => ({
        text: (i === 0 ? "" : " ") + w.text,
        startMs: Math.round(w.start * 1000),
        endMs: Math.round(w.end * 1000),
        timestampMs: Math.round(((w.start + w.end) / 2) * 1000),
        confidence: typeof w.logprob === "number" ? Math.exp(w.logprob) : null,
      }));
    }
    return null;
  } finally {
    rmSync(mp3, { force: true });
  }
}

/** Whisper local (whisper.cpp). Lento en la laptop, pero no depende de internet ni de llaves. */
async function conWhisper() {
  const { installWhisperCpp, downloadWhisperModel, transcribe, toCaptions } = await import("@remotion/install-whisper-cpp");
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
  return toCaptions({ whisperCppOutput: out }).captions;
}

const t0 = Date.now();
let captions = null;
let motor = "whisper";
const key = forzarWhisper ? null : llave("ELEVENLABS_API_KEY");
if (key) {
  try {
    captions = await conScribe(key);
    if (captions) motor = "scribe";
  } catch (e) {
    console.log(`Scribe falló (${e.message}); sigo con Whisper local.`);
  }
}
if (!captions) captions = await conWhisper();

writeFileSync(salida, JSON.stringify(captions, null, 2), "utf-8");
writeFileSync(salida.replace(/\.json$/, ".txt"), captions.map((c) => c.text).join("").trim(), "utf-8");
console.log(`${captions.length} palabras con ${motor} en ${Math.round((Date.now() - t0) / 1000)} s -> ${salida} (+ .txt)`);
