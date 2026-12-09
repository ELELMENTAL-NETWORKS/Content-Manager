# Estado de la app del Content Manager · traspaso de sesión

> Última actualización: 2026-12-08 (2ª sesión). Léelo al retomar.

**En línea:** https://content-manager-opal.vercel.app · Vercel `ion-korsego/content-manager` · Supabase `cxskneysjucladnajbgm` (llave publishable `sb_publishable_…` cargada como `NEXT_PUBLIC_SUPABASE_ANON_KEY` en los 3 entornos).

## Hecho
- **App** Next.js 16 en `content-manager/app/`: Hoy · Ideas (chat) · Subir · En vivo · Piezas · Calendario · Publicaciones · Métricas · Automatizaciones · Conexiones. Compila (`npx next build`).
- **Base** Supabase: `supabase/migrations/0001_content_manager.sql` y `0002_conexiones_y_dm.sql` (no se han corrido todavía).
- **Worker** local en `content-manager/worker/` (`npm start`): ejecuta a los agentes con `claude -p`, recibe videos en `brutos/`, sirve renders en `localhost:8787`, sincroniza `proyectos/` → base.
- **Branding** Retícula: `avatar-branding/manual-de-marca/brandbook.html`; tokens en `motion/src/marca.ts`, `perfil-creador.md` y `app/src/app/globals.css`. Falta su carpeta `assets/` (logos, brand-tokens.json, fotos).
- **Estrategia** TOFU/MOFU/BOFU (Schwartz), mezcla 60/30/10: `content-manager/ESTRATEGIA_ORGANICA.md`.
- **Puertas**: Eric decide IDEA_OK, GUION_OK y CORTE_OK de Capital con criterio; lo demás automático con revisión de marca y veto.
- **Vercel**: CLI 68.9.0 instalado; plugin `vercel-plugin@vercel` en Claude Code (también se registró en Cursor y VS Code).

## Pendiente (en orden)
1. ✅ Eric: `vercel login`.
2. (Opcional) Eric: reiniciar VS Code → `/mcp` → `plugin:vercel:vercel` → autenticar.
3. ✅ Supabase: 2 migraciones corridas, Eric en `admins`, usuario creado (Create new user + Auto Confirm). (La secret key NUNCA en el chat: solo en `worker/.env`.)
4. ✅ Claude: `vercel link`, variables y deploy a producción (`content-manager-opal.vercel.app`).
5. ✅ URL Configuration (Site URL + 2 Redirect URLs). **Login con contraseña funcionando** (2026-12-08). El enlace por correo existe pero el SMTP integrado de Supabase limita a ~2 correos/hora → pendiente opcional: SMTP propio (Resend).
6. ✅ (2026-12-08) Worker con `.env` y en línea; prueba de punta a punta OK: GUION_OK + gancho C desde la app → worker → content-manager actualizó ficha/guion/TABLERO → pieza en POR_GRABAR. Antes: `worker/.env` (APP_ORIGINS con el dominio de Vercel) y `npm start`. Probar de punta a punta con la pieza `2026-12-08_equipo-agentes-ia`.
7. ✅ (2026-12-09) GitHub privado `xtension354/Content-Manager`: solo la carpeta `content-manager/` (rama local `cm-github` = `git subtree split --prefix=content-manager`; remoto `github`, rama `main`). Vercel conectado al repo con Root Directory `app` y rama de producción `main`. Para publicar: `git subtree push --prefix=content-manager github main` → despliegue automático. Sin secretos en el repo (solo `.env.example`).
8. ManyChat: Eric aún no tiene cuenta; el módulo Automatizaciones ya lo contempla.

## Dudas abiertas
- ✅ Frase 6 del reel de agentes corregida (opción B, 2026-12-08).
- Productos BOFU vigentes por validar (CM Investment, Morgan Strategy, CM Academy).
