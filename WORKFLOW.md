# WORKFLOW: Content Manager (marca personal Eric Cuevas / Capital Morgan)

> Cómo una idea o un video crudo se convierte en una publicación. El **Content Manager** (skill `/content-manager`) es el orquestador de agentes: no ejecuta, delega. La edición sigue la skill **`editor-video`** de Eric (con `planificador-video` y las skills de Remotion como apoyo). Eric decide la idea y el guion; el resto avanza solo, pasa una revisión automática de marca y se puede vetar hasta la hora de salida (decidido por Eric, 2026-12-08; ver §4).

## 1. El equipo

```
                         /content-manager  (orquestador)
                                   │
   ┌──────────────┬────────────────┼────────────────┬──────────────────┬─────────────┐
trend-scout    guionista     assets-visuales     editor-video      copy-publicacion  publicador
 (ideas)     (guion previo)  (imágenes/b-roll)  └ skill editor-video  (caption,      (calendario,
                                                 └ planificador-video   títulos)     publicar, métricas)
                                                 └ remotion-*, animation-principles…
```

| Etapa | Agente | Entrega |
|---|---|---|
| Orquestación | `/content-manager` (skill) | Mueve cada pieza, actualiza `TABLERO.md`, lleva las decisiones a Eric |
| Ideación | `trend-scout` | `tendencias/AAAA-MM-DD_reporte.md` con propuestas de video |
| Guion (antes de grabar) | `guionista` | `proyectos/<id>/guion.md` |
| Dirección creativa (2026-12-18) | `director-creativo` | `marcas/<marca>/ESTILO.md` (una vez, en el brief) · `proyectos/<id>/produccion.md` (tomas, ángulos, recursos a reunir, recurso por momento) · `qa/ESTILO.md` tras el render |
| Imágenes y B-roll | `assets-visuales` | `proyectos/<id>/assets/` + `assets.md` |
| Producción y postproducción | `editor-video` | `ESTADO.md`, `PLAN.md`, `trabajo/`, `entrega/` (según la skill) |
| Copy de publicación | `copy-publicacion` | `proyectos/<id>/copy.md` |
| Publicación y medición | `publicador` | `publicacion.md`, `calendario/`, `publicado/<id>.md` |

## 2. Carpetas (estructura de la skill editor-video + capa de publicación)

```
content-manager/
├── perfil-creador.md     ← TU estilo: formatos, colores/fuentes por rol, términos, sonido. Manda sobre todo
├── branding/             ← logos/, fuentes/, luts/
├── recursos/             ← TU material reutilizable: fotos/ broll/ capturas/ personales/ sfx/ musica/
├── brutos/               ← TU bandeja: videos crudos para editar (nunca se modifican)
├── referencias/<nombre>/ ← videos cuya edición te gusta (se analizan y se activan en el perfil)
├── planificacion/ejemplos.md ← tus correcciones a los planes (calibran el siguiente)
├── proyectos/<id>/       ← una carpeta por pieza
│   ├── ficha.md                                   (Content Manager: estado, aprobaciones)
│   ├── guion.md  assets.md  copy.md  publicacion.md  (agentes)
│   ├── assets/
│   └── ESTADO.md  PLAN.md  trabajo/  entrega/     (skill editor-video)
├── motion/               ← Remotion (tokens en src/marca.ts; transcripción en scripts/transcribir.mjs)
├── tendencias/  calendario/  publicado/  TABLERO.md
└── scripts/scout_youtube.py
```

**Lo que tú subes:** videos crudos → `brutos/`; material reutilizable → `recursos/`; logo, fuentes y LUT → `branding/`; videos de referencia → `referencias/<nombre>/`. Nombres descriptivos ayudan (`recursos/broll/rancho-agave-dron.mp4`).

## 3. El flujo

**Ruta A: de la idea al video (todavía no grabas)**
```
trend-scout → [IDEA_OK] → guionista → director-creativo (produccion.md) → [GUION_OK: guion + hoja de producción]
  → Eric graba con las tomas indicadas y junta los recursos del checklist → sube a brutos/ → Ruta B
(Marca nueva: antes de todo, director-creativo hace el onboarding de estilo → marcas/<marca>/ESTILO.md aprobado)
```

**Ruta B: ya tienes el video crudo (flujo de la skill editor-video)**
```
0. Ingesta        editor-video: transcribe por palabra y corrige términos del perfil
1. Plan           planificador-video: mapa de valor, puntuación de frases, plan por fases → PLAN.md
                  ─── [PLAN_OK auto] el Content Manager lo resuelve con el perfil; Eric lo ve en su sesión diaria
                      (sus correcciones van a planificacion/ejemplos.md)
                  en paralelo: assets-visuales (lo que pida el plan) y copy-publicacion (mapa de valor)
2–7. Ejecución    cortes → voz → zooms → motion graphics → subtítulos → SFX y música
8. Revisión       hoja de contactos + revision.mp4 + revisión automática de marca ─── [CORTE_OK auto]
                  (Eric puede dejar notas por tramo o vetar)
9. Entrega        video-unico (listo para subir) o kit por capas para CapCut
   Copy           revisión automática de marca ─── [COPY_OK auto]
   Publicación    publicador: paquete + calendario, salida ≥ 24 h después ─── [PROGRAMADO auto] → PUBLICADO
                  (vetable hasta la hora de salida)
   Medición       métricas a 48 h y 7 días → publicado/<id>.md → alimenta al trend-scout
```

## 4. Estados (`ficha.md` y `TABLERO.md`)

`IDEA` → `IDEA_OK` → `GUION` → `GUION_OK` → `POR_GRABAR` → `CRUDO` → `PLAN` → `PLAN_OK` → `EN_EDICION` → `REVISION` → `CORTE_OK` → `COPY_OK` → `PROGRAMADO` → `PUBLICADO` → `MEDIDO`

**Puertas (Eric, 2026-12-08):** `IDEA_OK` y `GUION_OK` **solo** con aprobación explícita de Eric, registrada en `ficha.md`. En piezas de **Capital con criterio** también `CORTE_OK` lo aprueba Eric. `PLAN_OK`, `CORTE_OK`, `COPY_OK` y `PROGRAMADO` avanzan solas, marcadas `(auto)`, si pasan la revisión automática de marca (perfil § Nunca quiero); si no la pasan, se vuelven decisión de Eric. La salida se programa al menos 24 h después para que Eric la vea en su sesión diaria; un veto la regresa a `REVISION`.

**Interfaz:** app `content-manager/app/` (Next.js en Vercel + Supabase) con worker local `content-manager/worker/` que ejecuta a los agentes en la PC de Eric. Módulos: Hoy · Ideas (chat) · Subir · En vivo · Piezas · Calendario · Publicaciones · Métricas. Instalación: `content-manager/app/README.md`. Uso: computadora, una sesión diaria.

## 5. Reglas de marca (todos los agentes)

- Detalle de estilo y "Nunca quiero" en `perfil-creador.md`. Visión de marca: `C:\Users\Erick Faramir\Downloads\Vision de Capital Morgan.md`.
- Frase: «De la idea al plan y del plan a la acción». Identidad visual: manual de marca edición «Retícula» (dic 2026). Pilares: **IA aplicada**, **Negocios por dentro**, **Capital con criterio**.
- Voz: primera persona, de tú, sin jerga; cada video deja algo usable.
- Inversión: lo que sabemos / lo que suponemos / los riesgos. Nunca prometer rendimientos. No es asesoría. No mencionar comisiones en público.
- Nunca inventar cifras: todo dato duro lleva fuente o `[PENDIENTE — verificar]`.

## 6. Skills instaladas (`content-manager/.claude/skills/`)

Viven aquí y no en la raíz para que no carguen contexto en sesiones de Evergreen/estrategia. Claude Code las descubre al trabajar con archivos de `content-manager/`; si alguna no aparece en el Skill tool, lee directamente su `SKILL.md` en esta carpeta.

- **Manda:** `editor-video` (flujo, criterio, puntos de control) y `planificador-video` (fase 1).
- **Apoyo:** `remotion-best-practices` (router oficial, trae dentro sus guías de markup, multimedia, etc.), `remotion-captions`, `remotion-render`, `remotion-studio`, `remotion-docs`, `remotion-motion-graphics`, `animation-principles`, `shot-composition`.
- **Archivadas (2026-12-16, limpieza aprobada por Eric):** HyperFrames (7), `after-effects`, `motion-graphics`, `cut-video`, `video-use`, copias sueltas de `remotion-*`, `remotion-video`, `color-motion`, `motion-background`, `motion-art-direction`. **En pausa:** `beat-sync-editing` (cuando haya música con licencia) y `logo-animation` (cuando haya logo). Todas en `content-manager/.claude/skills-archivo/`; para reactivar una, se mueve de vuelta a `skills/`.
- **Servicios externos aprobados (2026-12-16):** OpenRouter = llave única de modelos (OPENROUTER_API_KEY en worker/.env): revisor Gemini del video (motion/scripts/revisar-gemini.mjs, respaldo con GEMINI_API_KEY directa), imágenes IA (motion/scripts/generar-imagen.mjs) y Claude para el chat de la app (fase de servidor). Higgsfield queda solo como plugin de apps creativas, no en el flujo automático.

## 7. Pendientes para que el sistema quede completo

- [x] **Perfil configurado** (2026-12-08): edición Retícula (Floral White / Carbon Black / Scarlet; Space Grotesk + Inter + mono del sistema), estilo propio, video único, celular vertical, subtítulos frase completa, SFX sintetizados.
- [ ] **Faltan en el perfil**: logo (PNG con transparencia), LUT, biblioteca de música con licencia, términos propios extra, lista "Nunca quiero" completa.
- [x] **SFX**: 18 sintetizados en `recursos/sfx/` (`scripts/sfx_sintesis.py`).
- [ ] **Una o dos referencias** en `referencias/` para que la skill extraiga su lógica de edición.
- [ ] **Canal de publicación**: API directa, Metricool/Buffer o Make.com. Mientras tanto, paquete manual.
- [ ] **Scraping de Instagram/TikTok**: requiere un servicio tipo Apify; hoy el scout cubre YouTube/Shorts + web.
- [ ] **Primera transcripción**: descarga whisper.cpp + `large-v3-turbo` (~1.6 GB) en `content-manager/.whisper/`.
