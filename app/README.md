# App del Content Manager · Capital Morgan

La interfaz para operar el Content Manager: **Hoy · Ideas (con chat) · Subir · En vivo · Piezas · Calendario · Publicaciones · Métricas**. Identidad visual: manual de marca «Retícula» (`avatar-branding/manual-de-marca/`). Estrategia: `content-manager/ESTRATEGIA_ORGANICA.md`.

## Cómo está armada

```
 Vercel (esta app, Next.js)  ⇄  Supabase (base de datos, login, tiempo real)  ⇄  Worker en tu PC (content-manager/worker)
                                                                                    ├─ ejecuta tus agentes con Claude Code
                                                                                    ├─ recibe los videos en brutos/
                                                                                    └─ sirve los renders para la vista previa
```

- **Todo el trabajo corre en tu PC.** Si está apagada, la app sigue funcionando para ver y decidir; los pedidos quedan en cola y se ejecutan cuando la enciendas.
- **Los videos nunca suben a la nube.** Se guardan en `content-manager/brutos/`. Subir y ver renders solo funciona desde tu PC.
- La app muestra arriba a la derecha si tu PC está en línea.

## Puesta en marcha (una sola vez, ~20 min)

### 1. Supabase
1. En supabase.com → **New project** (región: la más cercana, ej. `us-east-1`). Guarda la contraseña de la base.
2. **SQL Editor** → pega todo `supabase/migrations/0001_content_manager.sql` → **Run**. Luego lo mismo con `0002_conexiones_y_dm.sql`.
3. En el mismo editor, autoriza tu correo (solo los correos de esta tabla ven datos):
   ```sql
   insert into admins(email) values ('TU-CORREO');
   ```
4. **Authentication → Users → Add user → Send invitation** con ese mismo correo (la app no deja registrarse a nadie más).
5. **Authentication → URL Configuration**: *Site URL* = tu dominio de Vercel (paso 3); en *Redirect URLs* agrega `https://TU-APP.vercel.app/auth/callback` y `http://localhost:3000/auth/callback`.
6. **Project Settings → API**: copia `Project URL`, la `anon public` key y la `service_role` key.

### 2. GitHub
Sube el repo como **privado** (contiene hojas financieras y documentos de clientes). Los `.env` y videos ya están en `.gitignore`.

### 3. Vercel
1. **Add New → Project** → importa el repo.
2. **Root Directory**: `content-manager/app` (Framework: Next.js, se detecta solo).
3. **Environment Variables**: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (la *anon*, nunca la service_role).
4. **Deploy.** Copia el dominio que te da (ej. `content-manager-xyz.vercel.app`) y ponlo en el paso 1.5.

### 4. Worker en tu PC
```bash
cd content-manager/worker
copy .env.example .env      # y llénalo: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, APP_ORIGINS=https://TU-APP.vercel.app,http://localhost:3000
npm install
npm start
```
Déjalo corriendo en una terminal mientras trabajas. Al arrancar sincroniza `proyectos/` con la base (tu pieza del equipo de agentes aparecerá en «Hoy» lista para aprobar).

> La `service_role` key salta todos los permisos: solo va en `worker/.env` de tu PC. Nunca en Vercel, nunca en git.

### Desarrollo local (opcional)
```bash
cd content-manager/app
copy .env.example .env.local   # con la URL y la anon key
npm install
npm run dev                    # http://localhost:3000
```

## Qué hace cada módulo

| Módulo | Para qué |
|---|---|
| **Hoy** | Tu sesión diaria: lo que decides tú (ideas, guiones y el corte de Capital con criterio), lo que avanzó solo (con veto), próximas salidas y la mezcla 60/30/10 de la semana |
| **Ideas** | Propuestas del trend-scout filtradas por TOFU/MOFU/BOFU + chat con el Content Manager para afinar ideas, buscar tendencias y pedir guiones finales |
| **Subir** | Arrastras tus tomas; van a `brutos/` y el editor arranca solo |
| **En vivo** | Cada agente con su estado, la bitácora paso a paso y lo último que generó el editor |
| **Piezas** | Tablero por estado; cada tarjeta abre su ficha (guion, video, notas por tramo, veto, estrategia, decisiones) |
| **Calendario** | Mes con las salidas por etapa y la mezcla del mes |
| **Publicaciones** | Lo que salió por red; registro manual mientras no hay publicación automática |
| **Métricas** | Captura a 48 h / 7 d / 30 d y totales por etapa con la métrica que le importa a cada una |
| **Automatizaciones** | Campañas «comenta la palabra y te lo mando por DM» (estilo ManyChat): palabra, recurso, respuestas públicas, DM y vista previa. Sin ManyChat conectado se diseñan y se copian; conectado, llegan comentarios, DMs y clics |
| **Conexiones** | Estado de Supabase, GitHub, Vercel, worker, ManyChat, Instagram, YouTube y TikTok, con los pasos de cada una |

## Cómo se conecta con los agentes

La app escribe en la tabla `trabajos`; el worker los toma y corre `claude -p` en la raíz del repo con la skill `content-manager`:
- `chat`: conversación del módulo Ideas. Las ideas que proponga llegan a la tabla `ideas`.
- `scout`: pedir propuestas al trend-scout.
- `avanzar`: una decisión tuya (aprobar idea o guion, cambios, veto, nota por tramo, bruto nuevo). El Content Manager la registra en `ficha.md` y sigue el flujo.

Cada paso de los agentes se guarda en `eventos` y se ve en **En vivo**. Los archivos (`ficha.md`, `guion.md`, `copy.md`, renders) siguen siendo la fuente del contenido; el worker los sincroniza a la base al terminar cada trabajo y cada 5 minutos.
