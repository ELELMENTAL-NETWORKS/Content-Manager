// Revisor con Gemini: "ve" y "escucha" el video renderizado como lo haría una persona, antes de que lo vea Eric.
//   node scripts/revisar-gemini.mjs <video.mp4> [--receta <edicion.json>] [--modelo <id>] [--fps <n>]
// Salida: proyectos/<id>/qa/gemini.md y gemini.json (junto a la receta, o junto al video si no hay receta).
// Vía: OpenRouter si hay OPENROUTER_API_KEY (decisión de Eric 2026-12-16); si no, Google directo con GEMINI_API_KEY.
// Forzar: --via google | openrouter. Modelo: --modelo, GEMINI_MODELO o el de abajo (sin prefijo "google/").
// Por OpenRouter el video viaja dentro de la petición: se manda una copia de revisión ligera (540 px, 10 fps).
// El archivo subido a Google se borra al terminar.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilar } from "../src/receta/receta.ts";
import { aJsonSchema, llave, openrouterChat } from "./ia.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const API = "https://generativelanguage.googleapis.com";
// Comparativa 2026-12-16 por OpenRouter con el video de prueba (4 errores reales conocidos): 3.7-flash 4/4 a USD 0.013;
// 4-hydrogen 4/4 a USD 0.077 (más detalle); 3.5-flash 2/4 a USD 0.047.
const MODELO_POR_DEFECTO = "gemini-3.7-flash";
/** si el modelo elegido está saturado (503/429) tras los reintentos, se prueba el siguiente */
const RESPALDOS = ["gemini-4-hydrogen", "gemini-3.6-flash"];

const args = process.argv.slice(2);
const video = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--"));
const opt = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
if (!video || !existsSync(video)) {
  console.error("Uso: node scripts/revisar-gemini.mjs <video.mp4> [--receta edicion.json] [--modelo id] [--fps n]");
  process.exit(2);
}

const via = opt("via") || (llave("OPENROUTER_API_KEY") ? "openrouter" : "google");
const KEY = via === "google" ? llave("GEMINI_API_KEY") : null;
if (via === "google" && !KEY) throw new Error("Falta OPENROUTER_API_KEY o GEMINI_API_KEY en worker/.env");
const modelo = opt("modelo") || process.env.GEMINI_MODELO || MODELO_POR_DEFECTO;
const fps = Number(opt("fps") || 2);
const h = (extra = {}) => ({ "x-goog-api-key": KEY, ...extra });

async function subir(archivo) {
  const bytes = readFileSync(archivo);
  const ini = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: h({
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.length),
      "X-Goog-Upload-Header-Content-Type": "video/mp4",
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ file: { display_name: path.basename(archivo) } }),
  });
  const url = ini.headers.get("x-goog-upload-url");
  if (!url) throw new Error(`No se pudo iniciar la subida: ${ini.status} ${await ini.text()}`);
  const fin = await fetch(url, { method: "POST", headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize", "Content-Length": String(bytes.length) }, body: bytes });
  const j = await fin.json();
  if (!j.file) throw new Error(`Subida fallida: ${JSON.stringify(j).slice(0, 300)}`);
  let f = j.file;
  for (let i = 0; f.state === "PROCESSING" && i < 120; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    f = await (await fetch(`${API}/v1beta/${f.name}`, { headers: h() })).json();
  }
  if (f.state !== "ACTIVE") throw new Error(`Google no terminó de procesar el video (estado ${f.state})`);
  return f;
}

// Contexto: lo que DEBERÍA verse y oírse (para comparar), sacado de la receta compilada.
let contexto = "";
// Sin receta: si el video es el proxy (motion/public/proyectos/<id>/), el QA va a proyectos/<id>/qa;
// si es una entrega (proyectos/<id>/entrega/), va a la carpeta qa hermana.
const enPublic = path.resolve(video).split(path.sep).join("/").match(/\/motion\/public\/proyectos\/([^/]+)\//);
let carpetaQa = enPublic
  ? path.join(aqui, "..", "..", "proyectos", enPublic[1], "qa")
  : path.join(path.dirname(path.resolve(video)), "..", "qa");
const recetaPath = opt("receta");
if (recetaPath) {
  const { props } = compilar(JSON.parse(readFileSync(recetaPath, "utf8")));
  carpetaQa = path.join(path.dirname(path.resolve(recetaPath)), "qa");
  const texto = props.captions.map((c) => c.text).join("").replace(/\s+/g, " ").trim();
  const fmt = (t) => t.toFixed(1);
  const capas = props.overlays.map((o) => `- ${fmt(o.desde)}–${fmt(o.hasta)} s: ${o.tipo}${"texto" in o ? ` "${o.texto}"` : ""}${"nombre" in o && o.nombre ? ` "${o.nombre}"` : ""}${"src" in o ? ` (${o.src.split("/").pop()})` : ""}${"items" in o ? `: ${o.items.map((x) => x.texto).join(", ")}` : ""}`);
  if (props.cta) capas.push(`- ${fmt(props.duracionSegundos)} s al final: cierre "${props.cta.texto}"`);
  contexto = `\n\nGuion que se dice (transcripción ya editada; úsala para detectar palabras repetidas, cortadas o que falten):\n"""${texto}"""\n\nCapas gráficas previstas (segundos del video):\n${capas.join("\n")}\n`;
}

const PROMPT = `Eres el control de calidad de un editor de video profesional. Revisa este Reel vertical (español de México, un creador hablando a cámara con subtítulos, letreros, listas y b-roll). Míralo y escúchalo completo, segundo a segundo, como lo vería un espectador exigente antes de publicarlo.

Busca SOLO errores reales, no opiniones de estilo:
1. Textos encimados o ilegibles: dos textos en la misma zona al mismo tiempo (subtítulo con letrero, letrero con texto propio de una imagen, etc.), texto cortado por el borde o tapado.
2. Cara tapada en momentos clave (inicio, frases importantes, cierre/llamada a la acción).
3. Voz: palabras o frases repetidas por tropiezo ("de agentes de agentes"), palabras cortadas a la mitad, frases incompletas, silencios muertos en los que el creador se queda callado o leyendo, voz acelerada que suena artificial.
4. Cortes: saltos bruscos de imagen o de audio, chasquidos, cambios de volumen.
5. Imagen: pantallas en negro, imagen congelada, b-roll que no corresponde a lo que se dice.
6. Cierre: final abrupto, última palabra cortada, el video se queda en negro o congelado.
7. Ortografía de los textos en pantalla (subtítulos y letreros) y nombres propios mal escritos.

Arriba al centro hay un contador amarillo "T=12.3s": es el tiempo exacto del video; léelo para dar los segundos (si no hay contador, usa la posición del video). Para cada error da el segundo exacto de inicio y fin como número total de segundos desde el inicio del video (1:18 se escribe 78, nunca 18), qué se ve u oye, y la corrección concreta. Si dudas, márcalo con gravedad "baja" y dilo. No inventes errores: si una parte está bien, no la menciones. Responde en español.${contexto}`;

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    veredicto: { type: "STRING", enum: ["PASA", "CORREGIR"] },
    resumen: { type: "STRING" },
    problemas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          desde: { type: "NUMBER" },
          hasta: { type: "NUMBER" },
          tipo: { type: "STRING", enum: ["textos_encimados", "cara_tapada", "voz", "corte", "imagen", "cierre", "ortografia", "otro"] },
          gravedad: { type: "STRING", enum: ["alta", "media", "baja"] },
          que: { type: "STRING" },
          correccion: { type: "STRING" },
        },
        required: ["desde", "hasta", "tipo", "gravedad", "que", "correccion"],
      },
    },
  },
  required: ["veredicto", "resumen", "problemas"],
};

/** Google directo: sube el archivo (Files API), revisa y lo borra. */
async function revisarGoogle() {
  console.log(`Subiendo ${path.basename(video)} (${Math.round(statSync(video).size / 1e6)} MB) a Google…`);
  const archivo = await subir(video);
  try {
    const cuerpo = JSON.stringify({
      contents: [{ role: "user", parts: [{ file_data: { mime_type: "video/mp4", file_uri: archivo.uri }, video_metadata: { fps } }, { text: PROMPT }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: ESQUEMA, temperature: 0.2 },
    });
    let r, j, usado;
    intentos: for (const m of [modelo, ...RESPALDOS.filter((x) => x !== modelo)]) {
      for (let intento = 1; intento <= 3; intento++) {
        console.log(`Revisando con ${m} a ${fps} fps (intento ${intento})…`);
        r = await fetch(`${API}/v1beta/models/${m}:generateContent`, { method: "POST", headers: h({ "Content-Type": "application/json" }), body: cuerpo });
        j = await r.json();
        if (r.ok) { usado = m; break intentos; }
        if (r.status !== 503 && r.status !== 429 && r.status !== 500) throw new Error(`Gemini respondió ${r.status}: ${j.error?.message}`);
        console.log(`  ${r.status}: ${j.error?.message?.slice(0, 80)} — espero ${15 * intento} s`);
        await new Promise((res) => setTimeout(res, 15000 * intento));
      }
    }
    if (!r.ok) throw new Error(`Gemini saturado en todos los modelos: ${j.error?.message}`);
    const texto = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const uso = j.usageMetadata ?? {};
    return { texto, usado: `google:${usado}`, entrada: uso.promptTokenCount, salida: uso.candidatesTokenCount, costo: null };
  } finally {
    await fetch(`${API}/v1beta/${archivo.name}`, { method: "DELETE", headers: h() }).catch(() => {});
  }
}

// Contador de segundos grabado arriba (franja de la interfaz de la app, sin contenido): por OpenRouter Gemini
// pierde la cuenta del tiempo (prueba 2026-12-16: marcó 1:59 en un video de 1:28); leyendo el contador no se equivoca.
/** ancho de la copia de revisión: 1080 lee bien los letreros (540 se perdió textos encimados en la prueba del 2026-12-16) */
const ANCHO = Number(opt("ancho") || 1080);
const FUENTE = process.platform === "win32" ? "C\\:/Windows/Fonts/consola.ttf" : "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf";
const CONTADOR = `scale=${ANCHO}:-2,fps=10,drawtext=fontfile='${FUENTE}':text='T=%{eif\\:floor(t)\\:d}.%{eif\\:mod(floor(t*10)\\,10)\\:d}s':x=(w-tw)/2:y=28:fontsize=${Math.round(ANCHO / 16)}:fontcolor=yellow:box=1:boxcolor=black@0.85:boxborderw=8`;

/** OpenRouter: copia de revisión ligera en base64 dentro de la petición. */
async function revisarOpenRouter() {
  const tmp = path.join(os.tmpdir(), `revision_${Date.now()}.mp4`);
  const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-i", video, "-vf", CONTADOR, "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-c:a", "aac", "-b:a", "64k", "-ac", "1", tmp], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg no pudo hacer la copia de revisión");
  const bytes = readFileSync(tmp);
  rmSync(tmp, { force: true });
  console.log(`Copia de revisión: ${(bytes.length / 1e6).toFixed(1)} MB`);
  const modelos = [modelo, ...RESPALDOS.filter((x) => x !== modelo)].map((m) => (m.includes("/") ? m : `google/${m}`));
  const { json, modelo: usado } = await openrouterChat(
    {
      messages: [{ role: "user", content: [{ type: "video_url", video_url: { url: `data:video/mp4;base64,${bytes.toString("base64")}` } }, { type: "text", text: PROMPT }] }],
      response_format: { type: "json_schema", json_schema: { name: "revision_video", strict: true, schema: aJsonSchema(ESQUEMA) } },
      temperature: 0.2,
      usage: { include: true },
    },
    modelos,
  );
  const u = json.usage ?? {};
  return { texto: json.choices?.[0]?.message?.content ?? "", usado: `openrouter:${usado}`, entrada: u.prompt_tokens, salida: u.completion_tokens, costo: u.cost ?? null };
}

const t0 = Date.now();
{
  const res = via === "openrouter" ? await revisarOpenRouter() : await revisarGoogle();
  const rev = JSON.parse(res.texto.replace(/^\`\`\`(json)?|\`\`\`$/g, "").trim());
  // Descarta tiempos imposibles (fuera de la duración real del video).
  const durVideo = Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8" }).stdout);
  const fuera = rev.problemas.filter((p) => !(p.desde >= 0 && p.desde <= durVideo + 0.5));
  rev.problemas = rev.problemas.filter((p) => !fuera.includes(p)).map((p) => ({ ...p, hasta: Math.min(p.hasta, durVideo) }));
  if (fuera.length) rev.descartadosPorTiempo = fuera;
  rev.problemas.sort((a, b) => a.desde - b.desde);
  const usado = res.usado;
  const meta = { modelo: usado, fps, video: path.resolve(video), segundos: Math.round((Date.now() - t0) / 1000), tokensEntrada: res.entrada, tokensSalida: res.salida, costoUSD: res.costo, fecha: new Date().toISOString() };

  mkdirSync(carpetaQa, { recursive: true });
  const sufijo = opt("sufijo") ? `_${opt("sufijo")}` : "";
  writeFileSync(path.join(carpetaQa, `gemini${sufijo}.json`), JSON.stringify({ ...rev, meta }, null, 2));
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
  const md = [
    `# Revisión Gemini · ${path.basename(video)}`,
    ``,
    `Modelo ${usado} · ${fps} fps · ${meta.segundos} s · tokens ${meta.tokensEntrada ?? "?"} entrada / ${meta.tokensSalida ?? "?"} salida${meta.costoUSD != null ? ` · costo USD ${Number(meta.costoUSD).toFixed(4)}` : ""} · ${meta.fecha}`,
    ``,
    `Veredicto: **${rev.veredicto}** — ${rev.resumen}`,
    ``,
    `| Desde | Hasta | Tipo | Gravedad | Qué pasa | Corrección |`,
    `|---|---|---|---|---|---|`,
    ...rev.problemas.map((p) => `| ${fmt(p.desde)} | ${fmt(p.hasta)} | ${p.tipo} | ${p.gravedad} | ${p.que} | ${p.correccion} |`),
    ...(rev.descartadosPorTiempo?.length ? [``, `Descartados por tiempo imposible (video de ${durVideo.toFixed(1)} s): ${rev.descartadosPorTiempo.map((p) => `${p.desde}s ${p.tipo}`).join("; ")}`] : []),
  ];
  writeFileSync(path.join(carpetaQa, `gemini${sufijo}.md`), md.join("\n") + "\n");
  console.log(md.join("\n"));
}
