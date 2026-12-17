# ESTADO · 2026-12-16_equipo-de-agentes-v2

- **Fase actual (2026-12-17): CERRADA COMO PRUEBA.** Eric decidió no seguir corrigiendo esta versión; probablemente la regraba y se edita de nuevo desde cero.
- **Última entrega:** `entrega/2026-12-16_equipo-de-agentes-v2.mp4` (83.6 s, render 19:41 con la receta corregida). El `.srt` es de la versión anterior (no coincide).
- **Correcciones aplicadas (sesión principal):** corte de la repetición 7.3–7.8, gancho "CERO PERSONAS", bug de `ocultarSubtitulo` en `Subtitulos.tsx`, tramo 5 desde 72.8 (silencio) con tokens "Si/quieres" movidos, tramo final hasta 98.77.
- **Lo que quedó mal / aprendido:** Gemini sigue oyendo "de… de agentes" (0:07) y "cómo y al…" al final. Eric: el cierre debía terminar en "…cómo integrarlos en un sistema" (improvisado fuera del guion, pero valioso) → regla en `planificacion/ejemplos.md`. Letrero horneado en el b-roll 05 sin resolver.
- Respaldo del render anterior: `trabajo/render_antes_correccion1.mp4`; receta anterior: `trabajo/edicion_antes_correccion1.json`.

---
## Estado previo (editor-video, 19:07)

- **Fase actual:** REVISION — render de entrega terminado y verificado (84.9 s, 1080×1920, H.264+AAC, 30 fps, `ffprobe` confirmado). Ruta B, PLAN_OK y CORTE_OK automáticas (pilar IA aplicada) — resueltas con el criterio del perfil, sin parar en Eric. Me detengo aquí: el QA lo hace otro agente.
- **Hecho en esta sesión:**
  1. Fase 0 (ingesta): `trabajo/captions.json`/`.txt` ya existían (de una corrida previa). Verificación de audio antes de cortar: revisión Gemini sobre el proxy (`qa/gemini_preedicion.md`) + `ffmpeg silencedetect` (ground truth) + dos retranscripciones Whisper aisladas (clips 5–10 s y 58–73 s del bruto) para contrastar lo que Gemini marcó. Detalle y decisiones en `PLAN.md` Fase 0 y "Dudas".
  2. Se confirmó un silencio real de 6.10 s (55.10–61.20 s) que Whisper alineó mal en toda la frase siguiente ("Ellos trabajan…decidir"); se parchearon a mano esos 30 tokens en la copia de `transcripcion` embebida en `edicion.json` (NO se tocó `trabajo/captions.json` original). Script usado: ver `edicion.json` directamente: no quedó guardado fuera del proyecto, el parche está documentado en `PLAN.md` Fase 0.
  3. Copié a `motion/public/proyectos/2026-12-16_equipo-de-agentes-v2/` los 4 assets reutilizables de `2026-12-08_equipo-agentes-ia` (b-roll 02/05/06 + imagen 07) y los 9 SFX usados, por ser piezas genéricas del mismo guion, no ligadas a esa toma.
  4. Fase 1 (planificación): `PLAN.md` completo, reusando el plan ya aprobado de v1 y aplicando directo las 5 correcciones de la calibración de v1 (`planificacion/ejemplos.md`) sin esperar a que Eric las repita.
  5. Ejecución: `proyectos/2026-12-16_equipo-de-agentes-v2/edicion.json` con 5 tramos (1 acelerado 1.15×), 2 zooms, 7 overlays (gancho, 3 b-roll, 1 imagen, 2 listas), 8 palabras clave de subtítulo, 15 SFX, CTA, 3 ventanas de `ocultarSubtitulo` (b-roll02 con texto propio, lista de roles por overlap con subtítulo, CTA). Sin música (pendiente en el perfil).
  6. `node scripts/receta.mjs revisar edicion.json` → **LISTA PARA RENDER** (0 errores, 0 avisos) tras corregir 1 choque (lista de 6 roles + título se encimaba con el subtítulo → se agregó `ocultarSubtitulo` en esa ventana).
  7. `node scripts/receta.mjs ver` en 12 fotogramas clave (gancho, b-roll 02, lista de roles, b-roll 05, b-roll 06 en recuadro, imagen 07, lista de método, CTA) — revisados antes de renderizar.
- **Decisiones dudosas (ver `ficha.md` Historial para el detalle):**
  1. No corté el posible tropiezo que marcó Gemini en 7.4–8.8 s porque dos transcripciones Whisper independientes no lo muestran.
  2. Tiempos de "Ellos trabajan…decidir" recalculados a mano (no vienen de Whisper tal cual).
  3. Duración final ~84.9 s, por encima del tope reel (30–60 s) — mismo criterio que Eric ya aprobó en v1 (dejar largo).
- **Hecho:** render final en `entrega/2026-12-16_equipo-de-agentes-v2.mp4` + `entrega/2026-12-16_equipo-de-agentes-v2.srt` (generado con un script puntual que replica la lógica de `Subtitulos.tsx` — cortes y `ocultarSubtitulo` — para que coincida con lo quemado en el video; no quedó guardado como script permanente). `ficha.md` actualizado con la ruta y el historial. Detenido aquí, como pide la tarea: el QA lo hace otro agente.
- **Al retomar:** leer `PLAN.md` completo. Si hay que corregir algo, editar `edicion.json` directamente (no hay script intermedio guardado) y repetir `revisar` → `ver` → `render`.
