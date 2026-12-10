# Estado de la app del Content Manager · traspaso de sesión

> Última actualización: 2026-12-09 (3ª sesión). Léelo al retomar.

## Retomar aquí (2026-12-09)
- **Siguiente tarea: E2** — falta la prueba de subida (¿YouTube fuerza a privado por proyecto sin auditoría?); luego E3 (TikTok). E0 decidido 2026-12-10. D1 pospuesta (2026-12-10): Eric tiene dominio propio, se hace junto con D2. Ir en orden, **una por una**, y en pasos cortos cuando Eric tenga que hacer algo en un panel (pidió ir despacio).
- Publicar cambios: `git subtree push --prefix=content-manager github main` desde la raíz del repo → Vercel despliega solo. Commits con `git -c user.name="Eric Cuevas" -c user.email="k2@korsego.com" commit …` (git no tiene identidad global en esta PC).
- Worker: corre solo (acceso en la carpeta Inicio de Windows). En `content-manager/worker`: `npm run log`, `npm run detener`; para cargar código nuevo: `npm run detener` y lanzar `Content Manager Worker.vbs` de la carpeta Inicio. **No usar `npm start`** con el automático corriendo.
- Secretos: nunca en el chat. Para usarlos, scripts con `node --env-file=.env` que no impriman valores. `.env` del worker tiene SUPABASE_*, R2_*, TELEGRAM_BOT_TOKEN.
- Hecho esta sesión: respaldo diario de la base (C2), GitHub↔Vercel con despliegue automático, subida desde el celular por R2 (B2), arranque automático del worker (B1), vigía por Telegram (B3), Descartar/Recuperar pieza (B4), claude.exe sin shell (B5), respaldo de videos + limpieza a 30 días (C1), fix de Conexiones (faltaba await).
- Bash en Windows: anteponer `MSYS_NO_PATHCONV=1` a `vercel api /…`; no hay Python (usar node).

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
   Despliegue automático por push **probado OK** el 2026-12-09 (commit 8db8492 → Ready en 22 s).
8. ManyChat: Eric aún no tiene cuenta; el módulo Automatizaciones ya lo contempla. **Se deja para después.**

## Checklist de infraestructura pendiente (2026-12-09)

**A. Cierre rápido**
- [x] A1. GitHub y Vercel marcados «Conectada» en `/conexiones` (2026-12-09, tras arreglar el guardado).
- [x] A2. Pasos de Vercel en `/conexiones` corregidos (Root Directory `app`, no `content-manager/app`).

**B. Worker**
- [x] B1. Arranque automático (2026-12-09): `worker/arrancar.ps1` (lanzador oculto, reinicia si se cae: 10 s → hasta 60 s; una sola copia) + acceso `Content Manager Worker.vbs` en la carpeta Inicio de Windows (sin admin). Log en `worker/logs/worker.log` (rota a 5 MB). Comandos en `worker/`: `npm run log` (ver en vivo), `npm run detener`, `npm run arranque:instalar` / `arranque:quitar`. **Ya no usar `npm start`** mientras el automático corre (chocan en el puerto 8787). Probado: arranque oculto y reinicio tras matar el proceso. Ojo: si la PC se suspende, el worker se pausa hasta que despierte.
- [x] B2. Subir videos y ver renders desde el celular — **en línea y probado (2026-12-09)**: subida desde el celular → R2 → worker la bajó a `brutos/` y arrancó al editor (pieza de prueba descartada y limpiada). Bucket R2 **`contentmanager`** (sin guion; así va en `R2_BUCKET`), token `content-manager-worker-2` (Object Read & Write, solo ese bucket). Variables en Vercel (Production) y `worker/.env`. Pendiente: borrar en Cloudflare el token viejo `content-manager-worker` (sus llaves no se usan). Decisión de Eric: opción (b) con **Cloudflare R2** (Supabase gratis topa en 50 MB por archivo). Cómo funciona:
  - En la PC del worker, Subir sigue yendo directo a `localhost:8787` (sin límite ni costo). Fuera de la PC: `POST /api/subidas` → URL firmada → el navegador sube directo a R2 (`brutos/…`, máx. 5 GB) → fila en `subidas` (en_nube) → el worker la baja a `brutos/`, encola al editor y **la borra de R2**.
  - El worker sube cada render nuevo a R2 (`renders/<pieza>/…`, máx. 1 GB, borra el anterior) y lo guarda en `piezas.render_nube`; la app lo reproduce vía `/api/media` (sesión + URL firmada de 1 h).
  - Pasos de Eric: ① correr `supabase/migrations/0003_subidas_nube.sql`; ② Cloudflare → R2 → bucket `content-manager` + CORS (PUT/GET/HEAD desde el dominio de Vercel y localhost:3000); ③ API token de R2 con «Object Read & Write» solo para ese bucket; ④ las 4 variables `R2_*` en Vercel (Production) y en `worker/.env` — **las llaves nunca en el chat**; ⑤ redeploy y reiniciar el worker; ⑥ prueba desde el celular.
  - Límite conocido: subida en un solo PUT; si una conexión móvil se corta, se reintenta el archivo completo (multiparte, para después si hace falta).
- [x] B3. Vigía del worker (2026-12-09): Vercel Schedule `vigia-worker` (cada 5 min, función privada `src/app/api/vigia/route.ts`, sin URL pública). Si el worker lleva >15 min sin latir **y** hay trabajos en cola o videos en la nube, avisa por Telegram (bot `@cm_content_manager_bot`, chat de Eric); avisa también cuando vuelve. Lee la base con `vigia(token)` (migración 0004, tabla `ajustes` sin políticas): Vercel no tiene la service_role. Variables en Vercel: `TELEGRAM_BOT_TOKEN`, `VIGIA_TOKEN` (Secret), `TELEGRAM_CHAT_ID` (Config); `TELEGRAM_BOT_TOKEN` también en `worker/.env`. Revisar: `vercel schedules executions list vigia-worker`.
- [x] B4. Botón «Descartar» en la ficha de la pieza (2026-12-09): pide motivo, cancela trabajos pendientes y registra `[ESTADO previo] motivo` en aprobaciones (puerta DESCARTE); «Recuperar» la regresa a ese estado (puerta RECUPERAR). No detiene un agente que ya esté trabajando.
- [x] B5. Sin `DeprecationWarning` (2026-12-09): el worker lanza `claude.exe` directo, sin shell (busca `CLAUDE_BIN` → PATH → npm global; si no lo halla, usa el shell como respaldo). El log de arranque muestra la ruta.

**C. Datos y respaldo**
- [x] C1. Respaldo de videos (2026-12-09), decisión de Eric: R2 + borrar de la PC a los 30 días de publicada. `worker/archivo.mjs`: cada 30 min sube a R2 `archivo/<ruta>` lo de `brutos/` y `proyectos/*/entrega/` (por partes de 64 MB, sin tope; índice en `worker/logs/archivo.json`). Cada 6 h, `limpiar()` borra de la PC los archivos de piezas PUBLICADO/MEDIDO cuya última publicación tiene >30 días y sin publicaciones programadas, **solo si R2 confirma el mismo tamaño**; deja un evento en «En vivo». `proyectos/*/trabajo/` no se respalda ni se borra. Recuperar: `npm run recuperar -- <pieza>` (sin pieza lista lo respaldado); lo recuperado se respeta 7 días. Subida medida: ~7 Mbps (150 MB ≈ 3 min). Costo: R2 ~$0.015/GB-mes ($0.0185 desde 2027) tras 10 GB gratis. Disco C: tenía 54 GB libres.
- [x] C2. Respaldo de la base (2026-12-09): `worker/respaldo-db.mjs` exporta las 17 tablas + lista de usuarios a JSON gzip **una vez al día** (revisa cada hora) → `worker/respaldos/AAAA-MM-DD.json.gz` (últimos 7, fuera de git) y R2 `respaldo-db/` (últimos 30). Deja evento en «En vivo» (y evento de error si falla). El esquema vive en `supabase/migrations/`. Comandos en `worker/`: `npm run respaldar-db` (ahora), `npm run restaurar-db` (lista), `npm run restaurar-db -- <fecha>` (compara, no cambia nada), `… --aplicar [--tabla a,b]` (upsert por llave primaria; no borra filas nuevas; `eventos` solo si está vacía). Primer respaldo OK: 45 filas, 5 KB. **Pausa por inactividad:** el vigía de Vercel (B3) consulta la base cada 5 min aunque la PC esté apagada, así que el proyecto no se pausa; si algún día se quita el vigía, hace falta otro latido.

**D. Correo y acceso**
- [ ] D1. (Pospuesta 2026-12-10: Eric tiene dominio; hacer junto con D2, el remitente usará ese dominio) SMTP propio con Resend para el enlace mágico (hoy ~2 correos/h). Con contraseña ya se entra.
- [ ] D2. (Opcional) Dominio propio para la app (ej. subdominio de Capital Morgan) → actualizar Supabase URL Configuration y `APP_ORIGINS`.

**E. Publicación y métricas automáticas** (decidir primero: conexión directa por red **o** Metricool/Buffer)
- [x] E0. (2026-12-10) Mezcla: Instagram y YouTube **directo** (gratis, cuenta propia, métricas completas); TikTok con paquete manual del publicador mientras se pide la auditoría de Content Posting API; si la auditoría se atora, Buffer solo para TikTok. Meta: Eric ya tiene una app creada que se reutiliza. Metricool descartado por ahora (API solo en plan Advanced, precio sin confirmar).
- [ ] E1. Instagram — **conexión lista (2026-12-10)**: cuenta **@capitalmorganen** (IG id 17841479911811301) ligada a la página de Facebook **CapitalMorgan**. Token `META_ACCESS_TOKEN` en `worker/.env` (usuario del sistema «Elemental», app ElementalNetwork, no vence, permisos instagram_content_publish + instagram_manage_insights). El token también controla anuncios/WhatsApp/negocio: **solo en worker/.env, jamás en Vercel ni git**. Cupo de Meta: 100 publicaciones/24 h. **Código listo (2026-12-10):** `worker/instagram.mjs` publica cada minuto lo programado (red IG, estado programada, hora cumplida): URL firmada de R2 (3 h) → contenedor REELS → espera FINISHED → media_publish → guarda permalink, pieza a PUBLICADO; 3 intentos cada 10 min y luego `fallida` con el error visible en /publicaciones y evento en «En vivo». Mide a 48 h y 7 días (views, reach, likes, comments, saved, shares, follows) → `metricas`. App: /publicaciones → «Programar en Instagram» (pieza con render_nube, fecha, texto ≤2200 y ≤30 #; pide confirmación) = OK de Eric; botón Cancelar. Prueba sin publicar: `npm run probar-instagram -- <video.mp4>` (OK 2026-12-10: Meta procesó el Reel, no se publicó). `INSTAGRAM_USER_ID` en worker/.env. Migración 0005 corrida y verificada (2026-12-10). **Pendiente:** primera publicación real con la primera pieza terminada (confirmar también la lectura de métricas).
- [ ] E2. YouTube — **conectado y con código (2026-12-10)**: proyecto Google Cloud `content-manager` (cuenta Capital morgan Elemental), YouTube Data API v3 + YouTube Analytics API habilitadas, pantalla de permiso **publicada** (Externo, sin verificación; página principal = la app, privacidad = `/privacidad`, dominio autorizado `content-manager-opal.vercel.app`). Cliente OAuth de escritorio en `worker/google-oauth.json` y permiso en `worker/google-token.json` (**ambos fuera de git**; rehacer con `npm run youtube-autorizar`, abre una URL que Eric pega en su navegador). Canal: **CapitalMorgan**. `worker/youtube.mjs`: publica lo programado en «YT Shorts»/«YT» (subida reanudable, público; texto = «título

descripción»; Shorts agrega #Shorts), mide a 48 h/7 d (Data API + Analytics: retención, compartidos, suscriptores). App: /publicaciones → «Programar publicación» con selector de red y título para YouTube. **Duda abierta:** Google históricamente forzaba a privado los videos subidos por API desde proyectos sin auditoría; sus páginas actuales ya no lo dicen. El código lo detecta y avisa («cámbialo a público en YouTube Studio»). Si aplica: pedir la auditoría (formulario yt_api_form).
- [ ] E3. TikTok: app con Content Posting API (auditoría); mientras, publicación manual con el paquete del publicador.
- [ ] E4. Métricas a 48 h / 7 días entrando solas a `/metricas` (depende de E1–E3).

**F. Después**
- [ ] F1. ManyChat (cuenta + flujos desde Automatizaciones + API key para métricas).

## Dudas abiertas
- ✅ Frase 6 del reel de agentes corregida (opción B, 2026-12-08).
- Productos BOFU vigentes por validar (CM Investment, Morgan Strategy, CM Academy).
