// Acceso a TikTok para el worker (E3). Credenciales SOLO en esta PC y fuera de git:
//   worker/.env        → TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET (developers.tiktok.com → app → Credenciales)
//   tiktok-token.json  → permiso de Eric (access 24 h + refresh 365 días), lo crea `npm run tiktok-autorizar`
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const RUTA_TOKEN_TT = path.join(DIR, "tiktok-token.json");
export const REDIRECT_TT = "https://content-manager-opal.vercel.app/tiktok/callback";
export const PUERTO_TT = 53682;
export const ALCANCES_TT = ["user.info.basic", "video.publish", "video.upload", "video.list"];
const API = "https://open.tiktokapis.com/v2";

export const tiktokListo = () => Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET && fs.existsSync(RUTA_TOKEN_TT));

/** Cambia un código o un refresh token por tokens nuevos y los guarda. */
export async function pedirToken(params) {
  const r = await fetch(`${API}/oauth/token/`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, client_secret: process.env.TIKTOK_CLIENT_SECRET, ...params }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`TikTok: ${j.error_description || j.error || `HTTP ${r.status}`}`);
  const t = {
    open_id: j.open_id, scope: j.scope, access_token: j.access_token, refresh_token: j.refresh_token,
    vence: Date.now() + j.expires_in * 1000, refresh_vence: Date.now() + j.refresh_expires_in * 1000,
  };
  fs.writeFileSync(RUTA_TOKEN_TT, JSON.stringify(t, null, 1));
  return t;
}

/** Access token vigente (se renueva solo; el refresh dura 365 días). */
export async function tokenTT() {
  const t = JSON.parse(fs.readFileSync(RUTA_TOKEN_TT, "utf8"));
  if (Date.now() < t.vence - 10 * 60000) return t.access_token;
  return (await pedirToken({ grant_type: "refresh_token", refresh_token: t.refresh_token })).access_token;
}

/** Llamada a la API de TikTok. Los errores nunca incluyen credenciales. */
export async function tiktok(ruta, { method = "GET", body } = {}) {
  const r = await fetch(`${API}/${ruta}`, {
    method,
    headers: { authorization: `Bearer ${await tokenTT()}`, ...(body ? { "content-type": "application/json; charset=UTF-8" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.error?.code && j.error.code !== "ok")) throw new Error(`TikTok: ${j.error?.message || `HTTP ${r.status}`}${j.error?.code ? ` [${j.error.code}]` : ""}`);
  return j.data ?? j;
}
