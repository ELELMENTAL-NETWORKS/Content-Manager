# Plan de edición: 2026-12-16_equipo-de-agentes-v2

> TC = segundos del bruto `brutos/2026-12-16_equipo-de-agentes-v2_IMG_7282.mov` (4K, 3840×2160, 30 fps, 109.5 s). Ruta B, re-grabación del mismo guion que `2026-12-08_equipo-agentes-ia` (v1): se reutiliza su plan ya aprobado por Eric y las correcciones que dejó la revisión QA de v1 (`planificacion/ejemplos.md`), adaptadas a los tiempos reales de esta toma. PLAN_OK y CORTE_OK son automáticas en esta pieza (pilar IA aplicada); las decisiones dudosas quedan anotadas en `ficha.md`.

## Resumen
- Mismo reel que v1: "7 empleados que nunca duermen" (agentes de IA armados con Claude Code, coordinados por un Content Manager); remate "la IA ejecuta, tú decides".
- Se reutilizan los 4 assets de v1 (`02_broll-carpeta-agentes`, `05_broll-flujo-content-manager`, `06_broll-aprobado`, `07_equipo-personas.jpg`) y la plantilla "Lista/pasos" — ya existen, no hace falta construir nada nuevo.
- Verificación de audio antes de cortar (`ffmpeg silencedetect` + Gemini + retranscripción aislada, ver Fase 0): un silencio real de **6.1 s** (55.1–61.2 s) donde Whisper desalineó ~15 s de palabras siguientes; se corrigieron a mano los tiempos de esa frase a partir de una retranscripción aislada del tramo 58–73 s.
- Aplico directo las 5 correcciones que la revisión de v1 ya dejó en `planificacion/ejemplos.md` (no hace falta que Eric las repita): no cortar el inciso "o si no las genera…" (acelerar en su lugar), cortar cualquier silencio donde Eric mira guion/laptop, b-roll "aprobado" en recuadro (nunca pantalla completa), imagen "equipo de personas" antes de "no empieces por la herramienta", CTA con cara visible y sin letrero duplicado del subtítulo.
- Letreros de texto sueltos ("UN AGENTE = UN TRABAJO", "DECISIONES") que en v1 quedaron encimados con el subtítulo y el texto propio del b-roll: **se eliminan**; el subtítulo con palabra clave resaltada ya cubre esa idea (regla de la calibración 2026-12-16).
- Cifras: **5 tramos** (1 corte real: el silencio de 6.1 s + el inciso final "o hacer ajustes…"; 1 tramo acelerado 1.15×) · **2 zooms** · **6 b-roll/imagen** + **2 listas** (roles y método) · **8 palabras clave** en subtítulos · **~12 eventos de SFX** · sin música (pendiente en el perfil).

## Fase 0 · Verificación de audio (antes de fijar cortes)
- Revisión con Gemini sobre el proxy (`qa/gemini_preedicion.md`): marcó un posible tropiezo en 7.4–8.8 s ("de agente de de agentes…") y un silencio largo en 55.5–61.0 s.
- Contrastado con dos transcripciones Whisper independientes (completa + clip aislado 5–10 s): **el tropiezo no aparece en ninguna** (texto limpio "un equipo de agentes de inteligencia artificial" en ambas). Decisión: no cortar nada ahí — es la duda más abierta de este plan (ver "Dudas").
- El silencio sí se confirmó con `ffmpeg silencedetect` (ground truth de audio, no depende de Whisper): **55.096–61.200 s, 6.10 s**. Whisper alineó mal toda la frase siguiente ("Ellos trabajan… decidir… grabar el video.") por este hueco (la reportaba empezando en 56.72 s en vez de 61.2 s reales). Se retranscribió aislado el tramo 58–73 s del bruto y se recalcularon a mano los tiempos de esa frase (ver `edicion.json`, bloque "Ellos trabajan…decidir").
- Otros 3 huecos cortos (66.96–67.47, 70.99–72.87) confirmados también por `silencedetect`; coinciden con los cortes de contenido de la Fase 1.

## Fase 1 · Cortes (tramos de `edicion.json`)
| Tramo | TC | Qué es | Velocidad | Motivo |
|---|---|---|---|---|
| T1 | 0.0–15.54 | Gancho + "…un solo trabajo." | 1× | — |
| T2 | 15.54–39.14 | Enumeración de los 6 roles (incluye "o si no las genera…") | **1.15×** | Calibración v1: no cortar el inciso, acelerar todo el tramo sin cambiar el tono |
| — | 39.14–55.15 → 55.15 | — | — | Fin de T3 (ver abajo), el "?" termina en 55.06 |
| T3 | 39.14–55.15 | Content Manager: "Y arriba de todos… ¿qué contenido no?" | 1× | — |
| *(corte)* | 55.15–61.00 | Silencio real de 6.1 s, Eric mira guion | — | Calibración v1: cualquier silencio en que mira guion/laptop se corta aunque no esté en el plan original |
| T4 | 61.00–67.05 | "Ellos trabajan por sí solos… decidir" | 1× | Tiempos corregidos a mano (Fase 0) |
| *(corte)* | 67.05–72.15 | "…o hacer ajustes y grabar el video." + pausa | — | Nota 0 (reformula/confuso) + silencio sin función, igual que v1 |
| T5 | 72.15–98.90 | "Si quieres…" hasta CTA + 0.48 s de aire tras "cómo" | 1× | — |
| *(corte)* | 98.90–109.53 | "…y al final te voy a mostrar cómo integrarlo en un sistema…generando ventas." | — | Nota 2 del v1: alarga el CTA, promesa de resultado sin dato (perfil "Nunca quiero") |

Duración estimada final: **≈84.9 s** + cierre CTA ≈3.8 s ≈ **88.7 s** total. Por encima del tope reel (30–60 s) — mismo caso que v1 (Eric ya resolvió: se deja largo, no se recortan ideas).

## Fase 2 · Zooms
| TC (original) | Frase | Movimiento |
|---|---|---|
| 0.0–2.0 | "Contraté a 7 empleados…" | Punch-in leve 1.0→1.06, se sostiene (gancho) |
| 39.14–55.06 | Bloque Content Manager (incluye b-roll 05) | Empujón continuo 1.0→1.18, se sostiene el resto del vídeo (mismo criterio que v1: bruto 4K, hay margen) |

## Fase 3 · Motion graphics
| TC | Qué | Tipo | Notas |
|---|---|---|---|
| 0.0–4.3 | Gancho | `gancho` | "7 EMPLEADOS. 0 PERSONAS", resaltar "0 PERSONAS" |
| ~10.6–14.9 | "…programé con Claude Code… un solo trabajo." | `broll` 02 pantalla completa | Trae su propio texto abajo desde ~3 s → `ocultarSubtitulo` en esa ventana |
| 16.3–39.1 | Lista de 6 roles | `lista` (acumulada) | TENDENCIAS·GUION·IMÁGENES·EDICIÓN·COPY·PUBLICACIÓN, un ítem por cláusula |
| ~44.7–51.6 | "…existe uno que se llama Content Manager… decisiones." | `broll` 05 pantalla completa | Sin texto propio |
| ~64.5–67.0 | "…me tengo que meter a decidir" | `broll` 06 **en recuadro** arriba-derecha | Nunca pantalla completa (regla "la cara manda") |
| 72.15–74.65 | "Si quieres hacer algo así…" (cutaway) | `imagen` 07 pantalla completa, Ken Burns | Entra justo al empezar la frase, 2.5 s |
| 76.3–90.3 | Método de 3 pasos + remate "tú decides" | `lista` (acumulada, con numeración) | Mismo lenguaje que la lista de roles; el "zoom out" de revelación lo hace el propio componente |
| 95.05→fin | CTA | `cta` | "Sígueme: en los próximos videos te enseño cómo"; cara visible, `ocultarSubtitulo` desde 95.0 |

Sin letreros sueltos de texto ("UN AGENTE = UN TRABAJO", "DECISIONES"): eliminados por la calibración 2026-12-16 (quedaban encimados y son redundantes con el subtítulo).

## Fase 4 · Subtítulos de énfasis
Frase completa todo el vídeo (regla del perfil). Palabras clave (una por idea, sin repetir raíces frecuentes como "agente"): **humano, Claude, trabajo, Manager, decisiones, decidir, posiciones, decides**.

## Fase 5 · Efectos de sonido
| TC aprox. | Evento | SFX |
|---|---|---|
| 0.0 / 0.4 | Entra el gancho | `riser` + `impacto` |
| 10.6 | Entra b-roll 02 | `clic` |
| 16.4/19.8/22.5/28.4/32.3/35.6 | Cada ítem de la lista de roles | `pop`/`pop_agudo` alternos |
| 44.7 | Entra b-roll 05 | `whoosh` |
| 64.5 | Empieza a escribirse "aprobado" | `teclas` |
| 66.5 | Termina de escribirse | `exito` |
| 77.1 / 82.9 | Paso 1 / paso 2 del método | `golpe_suave` |
| 88.85 | Paso 3 / remate "tú decides" | `impacto` |

Sin SFX en el cutaway de imagen 07 ni en el CTA (regla del mapa de sonidos: aparición de texto/calma antes del cierre).

## Fase 6 · Música
Sin biblioteca todavía (perfil: pendiente). Entrega sin música; Eric añade audio de tendencia al publicar.

## Elementos reutilizados (no se regeneran)
`motion/public/proyectos/2026-12-16_equipo-de-agentes-v2/`: `02_broll-carpeta-agentes.mp4`, `05_broll-flujo-content-manager.mp4`, `06_broll-aprobado.mp4`, `07_equipo-personas.jpg`, `sfx/*.wav` — copiados de `2026-12-08_equipo-agentes-ia` (mismo guion, piezas genéricas no ligadas a esta toma concreta).

## Dudas / decisiones tomadas sin Eric (puerta automática — quedan anotadas en `ficha.md`)
1. **Posible tropiezo 7.4–8.8 s** ("de agente de de agentes…" según Gemini): dos transcripciones Whisper independientes no lo muestran. Decidí **no cortar** (prevalece la señal más fuerte, dos ASR vs. un VLM a 2 fps). Si al revisar el render se oye el tropiezo, es el primer punto a corregir.
2. **Silencio de 6.1 s con desalineo de Whisper**: corregí a mano los tiempos de "Ellos trabajan…decidir" con una retranscripción aislada del tramo 58–73 s en vez de confiar en `captions.json` tal cual. Si el render muestra el subtítulo desincronizado en ese tramo, revisar esos tiempos primero.
3. **Duración ~89 s** (fuera del rango 30–60 s del formato reel): mantuve el criterio ya aprobado por Eric en v1 (dejar largo, no recortar ideas por tiempo).
