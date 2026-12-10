// Autoriza al worker a usar el canal de YouTube de Eric (una sola vez). `npm run youtube-autorizar`
// Abre el navegador → Eric acepta → Google regresa a http://127.0.0.1:<puerto> → se guarda google-token.json.
// Nunca imprime tokens.
import fs from "node:fs";
import http from "node:http";
import crypto from "node:crypto";
import { ALCANCES, RUTA_TOKEN, cliente, google } from "./google.mjs";

const { client_id, client_secret } = cliente();
const estado = crypto.randomBytes(16).toString("hex");
const verificador = crypto.randomBytes(48).toString("base64url");
const reto = crypto.createHash("sha256").update(verificador).digest("base64url");

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  if (u.pathname !== "/") { res.writeHead(404).end(); return; }
  const code = u.searchParams.get("code");
  const fin = (msg) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<p style="font:18px sans-serif;padding:40px">${msg}</p>`); };
  if (u.searchParams.get("state") !== estado || !code) { fin(`No se autorizó (${u.searchParams.get("error") ?? "respuesta inválida"}). Cierra esta pestaña y vuelve a intentarlo.`); console.log("No se autorizó:", u.searchParams.get("error") ?? "respuesta inválida"); servidor.close(); return; }
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ code, client_id, client_secret, code_verifier: verificador, grant_type: "authorization_code", redirect_uri: `http://127.0.0.1:${servidor.address().port}` }),
    });
    const j = await r.json();
    if (!r.ok || !j.refresh_token) throw new Error(j.error_description || j.error || "Google no devolvió refresh token");
    fs.writeFileSync(RUTA_TOKEN, JSON.stringify({ refresh_token: j.refresh_token, scope: j.scope, creado: new Date().toISOString() }, null, 1));
    fin("Listo: el Content Manager ya puede publicar en tu canal. Puedes cerrar esta pestaña.");
    console.log("Permiso guardado en google-token.json (fuera de git).");
    const canal = await google("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true");
    const c = canal.items?.[0];
    console.log(c ? `Canal: ${c.snippet.title} · ${c.statistics.subscriberCount} suscriptores · ${c.statistics.videoCount} videos` : "Ojo: esta cuenta no tiene canal de YouTube.");
    try {
      const hoy = new Date().toISOString().slice(0, 10);
      await google(`https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${hoy}&endDate=${hoy}&metrics=views`);
      console.log("YouTube Analytics API: OK");
    } catch (e) { console.log("YouTube Analytics API: falla →", e.message); }
  } catch (e) {
    fin("Algo falló al guardar el permiso. Revisa la terminal.");
    console.log("Error:", e.message);
  }
  servidor.close();
});

servidor.listen(0, "127.0.0.1", () => {
  const p = new URLSearchParams({
    client_id, redirect_uri: `http://127.0.0.1:${servidor.address().port}`, response_type: "code",
    scope: ALCANCES.join(" "), access_type: "offline", prompt: "consent", state: estado,
    code_challenge: reto, code_challenge_method: "S256",
  });
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  // No se abre solo: Eric la pega en el navegador donde tiene la sesión de la cuenta del canal.
  console.log("Abre esta dirección en el navegador donde tienes la sesión de tu canal:\n" + url);
});
setTimeout(() => { console.log("Se acabó el tiempo (10 min) sin autorizar."); process.exit(1); }, 10 * 60000).unref();
