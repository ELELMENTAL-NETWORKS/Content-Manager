// Genera una imagen con IA vía OpenRouter (decisión de Eric 2026-12-16: reemplaza Higgsfield/OpenAI directo).
//   node scripts/generar-imagen.mjs "<prompt>" <salida.png> [--formato 9:16] [--modelo <id>] [--ref <imagen>]
// --formato: 9:16 (por defecto, Reel), 16:9, 1:1, 4:5. --ref: imagen de referencia (estilo o persona), opcional.
// Modelo por defecto: nano-banana-3 (comparativa 2026-12-16: USD 0.036 vs 0.128 de ChatGPT, calidad parecida).
// Para el de ChatGPT: --modelo openai/gpt-5.4-image-2. Costo: lo cobra OpenRouter del saldo prepagado.
// Escribe además <salida>.json con prompt, modelo y costo (para assets.md).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { openrouterChat } from "./ia.mjs";

const args = process.argv.slice(2);
const opt = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const sueltos = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const [prompt, salida] = sueltos;
if (!prompt || !salida) {
  console.error('Uso: node scripts/generar-imagen.mjs "<prompt>" <salida.png> [--formato 9:16] [--modelo id] [--ref imagen]');
  process.exit(2);
}
const formato = opt("formato") || "9:16";
const MODELOS = [opt("modelo") || process.env.IMAGEN_MODELO || "google/gemini-nano-banana-3", "google/gemini-3.1-flash-image", "openai/gpt-5.4-image-2"];

const contenido = [{ type: "text", text: `${prompt}\n\nFormato vertical ${formato}. Sin texto, letras, logotipos ni marcas de agua en la imagen.` }];
const ref = opt("ref");
if (ref) {
  const ext = path.extname(ref).slice(1).toLowerCase().replace("jpg", "jpeg");
  contenido.push({ type: "image_url", image_url: { url: `data:image/${ext};base64,${readFileSync(ref).toString("base64")}` } });
}

const t0 = Date.now();
const { json, modelo } = await openrouterChat(
  {
    messages: [{ role: "user", content: contenido }],
    modalities: ["image", "text"],
    image_config: { aspect_ratio: formato },
    usage: { include: true },
  },
  [...new Set(MODELOS)],
);
const imagen = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
if (!imagen?.startsWith("data:image/")) throw new Error(`El modelo no devolvió imagen: ${JSON.stringify(json.choices?.[0]?.message ?? json).slice(0, 300)}`);
mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
writeFileSync(salida, Buffer.from(imagen.split(",")[1], "base64"));
const meta = { prompt, formato, modelo, referencia: ref ?? null, costoUSD: json.usage?.cost ?? null, segundos: Math.round((Date.now() - t0) / 1000), fecha: new Date().toISOString() };
writeFileSync(`${salida}.json`, JSON.stringify(meta, null, 2));
console.log(`Imagen lista: ${path.resolve(salida)} · ${modelo}${meta.costoUSD != null ? ` · USD ${Number(meta.costoUSD).toFixed(4)}` : ""}`);
