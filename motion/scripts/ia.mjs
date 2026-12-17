// Conexión común a los modelos de IA (decisión de Eric 2026-12-16: OpenRouter como llave única;
// la llave directa de Google queda como respaldo del revisor). Las llaves viven SOLO en worker/.env.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ENV = path.resolve(aqui, "..", "..", "worker", ".env");

/** Lee una llave del entorno o de worker/.env. Devuelve null si no está (nunca la imprime). */
export function llave(nombre) {
  if (process.env[nombre]) return process.env[nombre].trim();
  if (!existsSync(ENV)) return null;
  const m = readFileSync(ENV, "utf8").match(new RegExp(`^${nombre}=(.+)$`, "m"));
  return m ? m[1].trim().replace(/^['"]|['"]$/g, "") || null : null;
}

export const OPENROUTER = "https://openrouter.ai/api/v1";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * POST /chat/completions de OpenRouter con reintentos (429/5xx) y modelos de respaldo.
 * `cuerpo` sin `model`; devuelve { json, modelo }.
 */
export async function openrouterChat(cuerpo, modelos) {
  const key = llave("OPENROUTER_API_KEY");
  if (!key) throw new Error("Falta OPENROUTER_API_KEY en worker/.env");
  let ultimo = "";
  for (const modelo of modelos) {
    for (let intento = 1; intento <= 3; intento++) {
      console.log(`OpenRouter · ${modelo} (intento ${intento})…`);
      const r = await fetch(`${OPENROUTER}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "X-Title": "Content Manager",
        },
        body: JSON.stringify({ ...cuerpo, model: modelo }),
      });
      const texto = await r.text();
      let j;
      try { j = JSON.parse(texto); } catch { j = { error: { message: texto.slice(0, 300) } }; }
      if (r.ok && !j.error) return { json: j, modelo };
      ultimo = `${r.status}: ${j.error?.message ?? "sin detalle"}`;
      const reintentable = r.status === 429 || r.status >= 500 || (j.error?.code ?? 0) >= 500;
      if (!reintentable) throw new Error(`OpenRouter respondió ${ultimo}`);
      console.log(`  ${ultimo.slice(0, 100)} — espero ${15 * intento} s`);
      await espera(15000 * intento);
    }
  }
  throw new Error(`OpenRouter no respondió con ningún modelo: ${ultimo}`);
}

/** Esquema estilo Google (type: "OBJECT") → JSON Schema estándar (type: "object") para OpenRouter. */
export function aJsonSchema(e) {
  if (Array.isArray(e)) return e.map(aJsonSchema);
  if (!e || typeof e !== "object") return e;
  const out = {};
  for (const [k, v] of Object.entries(e)) out[k] = k === "type" && typeof v === "string" ? v.toLowerCase() : aJsonSchema(v);
  if (out.type === "object" && out.properties) {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties);
  }
  return out;
}
