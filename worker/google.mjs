// Acceso a Google (YouTube) para el worker. Credenciales SOLO en esta PC y fuera de git:
//   google-oauth.json  → cliente OAuth de escritorio (Google Cloud → Google Auth Platform → Clientes)
//   google-token.json  → permiso de Eric (refresh token), lo crea `npm run youtube-autorizar`
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const RUTA_CLIENTE = path.join(DIR, "google-oauth.json");
export const RUTA_TOKEN = path.join(DIR, "google-token.json");
export const ALCANCES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];

export function cliente() {
  const j = JSON.parse(fs.readFileSync(RUTA_CLIENTE, "utf8"));
  return j.installed ?? j.web;
}

export const youtubeListo = () => fs.existsSync(RUTA_CLIENTE) && fs.existsSync(RUTA_TOKEN);

let cache = { token: null, vence: 0 };
/** Access token vigente (se renueva solo con el refresh token). */
export async function accessToken() {
  if (cache.token && Date.now() < cache.vence - 60000) return cache.token;
  const { client_id, client_secret } = cliente();
  const { refresh_token } = JSON.parse(fs.readFileSync(RUTA_TOKEN, "utf8"));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: "refresh_token" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google: ${j.error_description || j.error || r.status}${j.error === "invalid_grant" ? " (el permiso se revocó o venció: corre npm run youtube-autorizar)" : ""}`);
  cache = { token: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return cache.token;
}

/** GET/POST a una API de Google con el token. Los errores nunca incluyen credenciales. */
export async function google(url, opciones = {}) {
  const r = await fetch(url, { ...opciones, headers: { ...(opciones.headers ?? {}), authorization: `Bearer ${await accessToken()}` } });
  if (opciones.crudo) return r;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Google ${r.status}: ${j.error?.message || j.error_description || "sin detalle"}`);
  return j;
}
