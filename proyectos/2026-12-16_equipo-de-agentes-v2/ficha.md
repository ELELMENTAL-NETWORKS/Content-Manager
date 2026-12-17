# 2026-12-16_equipo-de-agentes-v2
- Título: Equipo de agentes v2
- Estado: REVISION (render de entrega listo, pendiente QA)
- Ruta: B
- Bruto: brutos/2026-12-16_equipo-de-agentes-v2_IMG_7282.mov
- Formato: reel
- Pilar: IA aplicada
- Segmento: 20-27
- Etapa: TOFU
- Consciencia: 1
- Tipo: herramienta-gratis
- Redes: IG Reels, TikTok, YT Shorts
- Entrega final: proyectos/2026-12-16_equipo-de-agentes-v2/entrega/2026-12-16_equipo-de-agentes-v2.mp4 (84.9 s, 1080×1920, H.264+AAC, 30 fps) + `.srt`

## Aprobaciones
| Fecha | Qué aprobó Eric | Comentarios |
|---|---|---|

## Historial
- 2026-12-16: Eric sube el bruto `IMG_7282.mov` (v2 de la pieza del equipo de agentes). Ruta B: no requiere IDEA_OK/GUION_OK (va directo de bruto a edición). Content Manager crea la ficha y pasa a `editor-video` para plan y edición. Transcripción ya existía en `trabajo/captions.txt`/`captions.json` de una corrida previa; se reutiliza en la ingesta.
- 2026-12-16: `editor-video` ejecuta el plan completo (ingesta → plan → cortes → zooms → gráficos → subtítulos → SFX → render), con PLAN_OK y CORTE_OK automáticas (pilar IA aplicada). Mismo guion que `2026-12-08_equipo-agentes-ia` (v1): se reutilizó su plan ya aprobado y las correcciones que dejó la calibración de v1 (`planificacion/ejemplos.md`) sin esperar a que Eric las repitiera. Render final en `entrega/2026-12-16_equipo-de-agentes-v2.mp4` (84.9 s) + `.srt`. Detalle completo en `PLAN.md` y `ESTADO.md`.
  - **Decisiones dudosas (las más importantes para revisar en el QA):**
    1. Un silencio real de 6.1 s (confirmado con `ffmpeg silencedetect`, no con Whisper) desalineó ~15 s de la transcripción siguiente ("Ellos trabajan…decidir"); corregí esos tiempos a mano con una retranscripción aislada del tramo 58–73 s del bruto en vez de usar `captions.json` tal cual. Si el subtítulo se ve desincronizado entre los segundos ~52–58 del render final, revisar esto primero.
    2. Gemini marcó un posible tropiezo de voz en el bruto (7.4–8.8 s, "de agente de de agentes…"), pero dos transcripciones Whisper independientes no lo muestran — decidí no cortar nada ahí. Si al oír el render se nota el tropiezo, es el primer corte pendiente.
    3. Duración final ~84.9 s, por encima del tope reel (30–60 s) del formato: mantuve el criterio que Eric ya aprobó en v1 (dejar largo, no recortar ideas por tiempo).
  - No se usó música (pendiente en el perfil); se reutilizaron los 4 assets de b-roll/imagen y los SFX de v1 (mismo guion, piezas genéricas).
- 2026-12-16: `revisor-video` hace la 1.ª vuelta de QA → veredicto **CORREGIR** (4 hallazgos: 2 altos — subtítulo encimado con letrero del b-roll 12.4–14.55s, y cierre sin aire en 83.5–84.885s; 2 medios — letrero horneado en b-roll 05 que el plan decía eliminar, y desfase de ~0.55s en el corte "decidir"→"Si quieres" del parche manual). Detalle en `qa/QA.md`.
  - **Nota de proceso:** a mitad de esa 1.ª vuelta, `revisor-video` aplicó por su cuenta al menos la corrección #1 directo sobre `edicion.json` y disparó un re-render (fuera del flujo normal, que dice que el QA solo reporta y `editor-video` corrige). El Content Manager lo detectó porque `entrega/*.mp4` desapareció a medio QA; se confirmó con `editor-video` (sin proceso propio colgado) y se esperó con un poll de archivo a que el nuevo render terminara: 708 s después, `entrega/2026-12-16_equipo-de-agentes-v2.mp4` quedó estable en 83.605 s, 1080×1920, H.264+AAC (verificado con `ffprobe`). `qa/choques.md` de esa receta reporta 6 tramos, 79.9 s + 3.72 s de cierre, "LISTA PARA RENDER".
  - Se cuenta como la corrección de la 1.ª vuelta; toca la 2.ª (y última, por regla) vuelta de QA sobre este render para confirmar si los 4 hallazgos quedaron resueltos.
