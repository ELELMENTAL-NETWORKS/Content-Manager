# Estado de la app del Content Manager · traspaso de sesión

> Última actualización: 2026-12-08. Léelo al retomar.

## Hecho
- **App** Next.js 16 en `content-manager/app/`: Hoy · Ideas (chat) · Subir · En vivo · Piezas · Calendario · Publicaciones · Métricas · Automatizaciones · Conexiones. Compila (`npx next build`).
- **Base** Supabase: `supabase/migrations/0001_content_manager.sql` y `0002_conexiones_y_dm.sql` (no se han corrido todavía).
- **Worker** local en `content-manager/worker/` (`npm start`): ejecuta a los agentes con `claude -p`, recibe videos en `brutos/`, sirve renders en `localhost:8787`, sincroniza `proyectos/` → base.
- **Branding** Retícula: `avatar-branding/manual-de-marca/brandbook.html`; tokens en `motion/src/marca.ts`, `perfil-creador.md` y `app/src/app/globals.css`. Falta su carpeta `assets/` (logos, brand-tokens.json, fotos).
- **Estrategia** TOFU/MOFU/BOFU (Schwartz), mezcla 60/30/10: `content-manager/ESTRATEGIA_ORGANICA.md`.
- **Puertas**: Eric decide IDEA_OK, GUION_OK y CORTE_OK de Capital con criterio; lo demás automático con revisión de marca y veto.
- **Vercel**: CLI 68.9.0 instalado; plugin `vercel-plugin@vercel` en Claude Code (también se registró en Cursor y VS Code).

## Pendiente (en orden)
1. Eric: `vercel login` en una terminal (o `! vercel login` en el chat de Claude Code).
2. Eric: reiniciar VS Code → `/mcp` → `plugin:vercel:vercel` → autenticar.
3. Eric: crear proyecto Supabase, correr las 2 migraciones, `insert into admins(email) values ('…')`, invitarse en Authentication → Users. Pasar URL + anon key (la service_role NUNCA en el chat: solo en `worker/.env`).
4. Claude: `vercel link` en `content-manager/app`, variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`, deploy a producción.
5. Eric: Supabase → Authentication → URL Configuration con el dominio de Vercel + `/auth/callback`.
6. Eric: `worker/.env` (APP_ORIGINS con el dominio de Vercel) y `npm start`. Probar de punta a punta con la pieza `2026-12-08_equipo-agentes-ia`.
7. GitHub privado (opcional para Vercel CLI; necesario para despliegue automático por push). Eric no ha dicho si sube todo el repo o solo Content Manager + manual.
8. ManyChat: Eric aún no tiene cuenta; el módulo Automatizaciones ya lo contempla.

## Dudas abiertas
- Guion del reel de agentes, frase 6 «nada se publica sin que yo diga que sí»: ya no es cierta con las puertas nuevas.
- Productos BOFU vigentes por validar (CM Investment, Morgan Strategy, CM Academy).
