// Autoriza al worker a usar la cuenta de TikTok de Eric (una sola vez; repetir si se revoca). `npm run tiktok-autorizar`
// Muestra una URL → Eric la abre y acepta → TikTok regresa a /tiktok/callback (Vercel) → esa página reenvía el
// código a http://127.0.0.1:53682 (este script) → se cambia por el token aquí, con la clave secreta local.
import http from "node:http";
import crypto from "node:crypto";
import { ALCANCES_TT, PUERTO_TT, REDIRECT_TT, pedirToken, tiktok } from "./tiktok.mjs";

if (!process.env.TIKTOK_CLIENT_KEY || !process.env.TIKTOK_CLIENT_SECRET) {
  console.log("Faltan TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET en worker/.env");
  process.exit(1);
}
const estado = crypto.randomBytes(16).toString("hex");

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  const fin = (msg) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<p style="font:18px sans-serif;padding:40px">${msg}</p>`);
  const code = u.searchParams.get("code");
  if (!code) { res.writeHead(404).end(); return; }
  if (u.searchParams.get("state") !== estado) { fin("La autorización no corresponde a esta sesión. Vuelve a correr el autorizador."); return; }
  try {
    const t = await pedirToken({ code, grant_type: "authorization_code", redirect_uri: REDIRECT_TT });
    fin("Listo: el Content Manager ya está conectado a tu TikTok. Puedes cerrar esta pestaña.");
    console.log("Permiso guardado en tiktok-token.json (fuera de git). Permisos:", t.scope);
    try {
      const { user } = await tiktok("user/info/?fields=open_id,display_name,username");
      console.log(`Cuenta: ${user?.display_name ?? "?"}${user?.username ? ` (@${user.username})` : ""}`);
    } catch (e) { console.log("Perfil:", e.message); }
    try {
      const c = await tiktok("post/publish/creator_info/query/", { method: "POST", body: {} });
      console.log(`Publicación: privacidad posible = ${(c.privacy_level_options ?? []).join(", ")} · video máx. ${c.max_video_post_duration_sec ?? "?"} s`);
    } catch (e) { console.log("Info de publicación:", e.message); }
  } catch (e) {
    fin("Algo falló al guardar el permiso. Revisa la terminal.");
    console.log("Error:", e.message);
  }
  servidor.close();
});

servidor.listen(PUERTO_TT, "127.0.0.1", () => {
  const p = new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY, scope: ALCANCES_TT.join(","), response_type: "code", redirect_uri: REDIRECT_TT, state: estado });
  console.log("Abre esta dirección en el navegador de esta PC (con tu sesión de TikTok):\n" + `https://www.tiktok.com/v2/auth/authorize/?${p}`);
});
setTimeout(() => { console.log("Se acabó el tiempo (10 min) sin autorizar."); process.exit(1); }, 10 * 60000).unref();
