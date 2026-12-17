# Mejoras de edición · estado para retomar

**Última sesión:** 2026-12-16/17 · Objetivo de Eric: 1) mejor calidad de edición, 2) menos tiempo, 3) ajustes más fáciles.

## Hecho (Fase 1, probada de punta a punta con `proyectos/2026-12-16_equipo-de-agentes-v2`)
- **Receta** (`proyectos/<id>/edicion.json`): única fuente de verdad. Remotion renderiza directo del proxy por tramos. Código: `motion/src/receta/`, `motion/scripts/receta.mjs` (`nueva | revisar | ver | render`). Guía del editor: `.claude/skills/editor-video/references/receta.md`.
- **Revisión de choques** (`receta.mjs revisar`): bloquea el render si hay textos encimados.
- **Worker** prepara solo el proxy y la transcripción antes de llamar al editor (`worker/index.mjs` → `prepararBruto`).
- **Revisor Gemini** vía OpenRouter (`motion/scripts/revisar-gemini.mjs`, modelo por defecto gemini-3.7-flash, ~USD 0.01 por video). Necesita la copia 1080 con contador quemado (ya lo hace).
- **Imágenes IA** vía OpenRouter (`motion/scripts/generar-imagen.mjs`, nano-banana-3 ~USD 0.04).
- Skills: quedan 10; las otras 24 en `.claude/skills-archivo/`.
- Bug corregido 2026-12-16: `Subtitulos.tsx` solo ocultaba páginas que *empezaban* dentro de `ocultarSubtitulo`.
- Calibración nueva en `planificacion/ejemplos.md` (repetición que Whisper no oye, "CERO" con letra, cierre en palabra exacta, **no cortar lo improvisado que remata una idea**).

## Tiempos medidos en la prueba (laptop Ryzen 3 3250U, 2 núcleos, sin GPU)
| Paso | Tiempo |
|---|---|
| Bajar bruto + proxy | 5 min |
| Transcripción Whisper local | **28 min** |
| Editor (plan, receta, fotogramas) | 37 min |
| Render | **11–15 min cada uno** |
| QA revisor | 17 min |
| Hasta video corregido | ~2 h |

## Problemas de calidad que siguen abiertos
1. Whisper no capta repeticiones ni tropiezos ("de agentes de agentes"), y alarga palabras: los cortes finos caen mal. Gemini sí los oye, pero sus tiempos no son exactos.
2. El editor cortó un remate improvisado valioso del CTA (ya en calibración).
3. Letreros horneados en b-roll reutilizados (b-roll 05) que el plan quería quitar.
4. ~~El `.srt` lo genera el editor con un script suelto; no se regenera al re-renderizar.~~ ✅ 2026-12-17: `receta.mjs render` escribe `entrega/<id>.srt` desde la receta compilada en cada render (`generarSrt` en `motion/src/receta/receta.ts`; también `receta.mjs srt`). Máx. 2 líneas de 42 caracteres, corta en punto, pausas y costuras; quita "eh" y palabras cortadas ("de--").
5. Normalización de volumen (−14 LUFS) aún no está en el camino de la receta.

## Siguiente (aprobado por Eric el 2026-12-16: "si me parece bien")
**Opción A: sacar lo pesado de la laptop**
1. Transcripción por API: probar ElevenLabs Scribe vs. lo que ofrezca OpenRouter con este mismo bruto (`brutos/2026-12-16_equipo-de-agentes-v2_IMG_7282.mov`); gana el que transcriba "de agentes de agentes" con tiempos por palabra. Scribe ~USD 0.20–0.22/hora de audio según comparadores (verificar). **Pendiente de Eric:** crear cuenta y llave si gana Scribe.
   - **Prueba OpenRouter hecha (2026-12-17):** no hay modelo de transcripción dedicado (ni Whisper ni Scribe), solo modelos que escuchan audio en el chat. `gemini-3.7-flash` con instrucción "literal" sí oyó "de agente de de agentes" (54 s, USD 0.046 el video de 110 s), pero sus tiempos fallan 0.2–0.45 s contra los silencios reales (ffmpeg `silencedetect`): sirve para *detectar* tropiezos, no para cortar. → Hace falta un STT dedicado. Scribe: USD 0.20/h de audio en su página oficial (2026-12-17), con tiempos por palabra; también está en el AI Gateway de Vercel. Esperando cuenta/llave de Eric (`ELEVENLABS_API_KEY` solo en `worker/.env`).
   - **✅ Integrado 2026-12-17:** llave creada (solo permisos "De voz a texto" y "Alineación forzada") y guardada en `worker/.env`. Scribe v3 con el bruto de prueba: **4 s** (vs 28 min Whisper), escribe "de agente de-- de agentes" y "eh", tiempos alineados con los silencios reales. `transcribir.mjs` usa Scribe y cae a Whisper si falla (o con `--whisper`); guarda `captions.scribe.json`. El worker reporta el tiempo en segundos. Resuelve el problema de calidad #1. Falta: correr un video nuevo completo por el worker.
2. Render de revisión en baja resolución; el final solo una vez.
   - **Medido 2026-12-17 y descartado en la laptop:** 5 s de video tardan 80 s a 1080 y 79 s a 540 (ni con 4 hilos baja de 72 s). Con una copia de 540 px además de salida a 540: 64 s (−20 %). El cuello no son los píxeles: ~200 ms por fotograma en sacar la imagen del proxy (`OffthreadVideo`) contra 73 ms de captura, más ~20 s fijos de empaquetado. Además Gemini necesita la copia a 1080 para leer letreros, así que el render de revisión no puede ser de 540. **Conclusión: la palanca es más núcleos (Vultr), no menos resolución.** Ideas pendientes: probar el `<Video>` de `@remotion/media` en vez de `OffthreadVideo`; re-renderizar solo el tramo corregido.
3. Recortar tiempo de agentes: el editor no revisa 12 fotogramas (ya lo cubre la revisión de choques); el QA se apoya en Gemini + choques.

**Servidor Vultr: ✅ worker corriendo ahí desde 2026-12-17** (latido confirmado; worker de la laptop apagado y su arranque automático movido a `worker/arranque-windows-desactivado/`). Textos de la app cambiados de "tu PC" a "el servidor" (publicado 2026-12-17, commit bd6c8bf, Vercel OK). Pendiente: confirmar que el servidor tenga `transcribir.mjs` con Scribe + `ELEVENLABS_API_KEY`, prueba completa subiendo un video, medir render ahí.

**Servidor Vultr (Eric quiere integrarlo)**
- Sirve para render (escala con núcleos), proxy y disponibilidad 24/7. No acelera el tiempo de los agentes ni Whisper sin GPU.
- Plan: VM "CPU Optimized" (dedicada) con Ubuntu; según comparadores ~USD 40/mes (2 vCPU) y ~USD 80/mes (4 vCPU) [verificar en vultr.com].
- Primero una **prueba por horas**: renderizar este mismo video en 4 y 8 vCPU, medir y decidir.
- Requiere: adaptar el worker a Linux (rutas, fuente `consola.ttf` del contador Gemini, `shell` win32), Node + ffmpeg + dependencias de Chrome, Claude Code con sesión o llave en el servidor, `.env` copiado directo (nunca por GitHub: el repo es público), assets desde R2.
- **Pendiente de Eric:** abrir la cuenta de Vultr. No se contrata ni se gasta sin su visto bueno.

Meta estimada (no medida): de ~2 h a 30–45 min por video.

## Después
- Fase 2: reproductor en la app con "Nota aquí" y controles rápidos.
- Fase 3: normalización de volumen y generar el `.srt` desde la receta.
- Video viejo `2026-12-08_equipo-agentes-ia`: correcciones pospuestas (Eric probablemente regraba).
