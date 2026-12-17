# QA · 2026-12-08_equipo-agentes-ia · render_v2 · 2026-12-16 · vuelta 2 (última)

Render revisado: `trabajo/render_v2.mp4` (88.107 s, 1080×1920, h264+aac — specs OK, hay audio, sin negros).

Veredicto: **CORREGIR**

Esta es la 2.ª y última vuelta de QA posible sobre este render. Los 2 huecos de audio graves y el cierre del CTA de la vuelta 1 están resueltos. Pero aparece (seguramente ya existía y no se detectó en vuelta 1) un bug de **textos encimados** en dos tramos distintos — la misma categoría de error que Eric marcó en su nota original del "Seg 14", ahora en una variante no verificada en vuelta 1. Es gravedad alta y por sí solo impide el PASA. Según la regla de máximo 2 vueltas, si esto no se resuelve ya, el editor debe reportarlo a Eric en vez de pedir una 3.ª QA.

## 1. Verificación específica de las 4 correcciones reportadas por editor-video

| # | Punto reportado | Verificación con ffmpeg | Resultado |
|---|---|---|---|
| 1 | Hueco de audio 22.3–25.2 s reextraído y nivelado a ~-19/-20 dB | `volumedetect` en 22.0–25.5 s → mean -17.6 dB, max -0.6 dB (línea base del vídeo: ~-17/-18 dB) | **RESUELTO** — nivel normal, igual al resto del vídeo. Transcripción confirma la frase completa: "otro busca las imágenes o si no las genera con la misma inteligencia artificial". |
| 2 | Silencio digital total 34.5–59.5 s reextraído de `corte_bruto.mp4` y nivelado | `volumedetect` en 34.0–60.0 s → mean -18.0 dB, max -0.6 dB. Sub-ventana exacta 50.0–52.8 s (donde `silencedetect` marcó un hueco de 1.49 s) → mean -17.8 dB | **RESUELTO** — no queda silencio digital (-91 dB) en ningún punto; los huecos que marca `silencedetect` (50.4–51.9 s, 54.4–55.0 s) son pausas naturales de entonación dentro de frases con alta confianza de transcripción (0.94–0.99), no audio roto. |
| 3 | Cierre del CTA: fundido 0.22 s + 0.5 s de aire real, CTA hasta ~9.45 s | Transcripción: última palabra "cómo" termina a los 87.48–87.56 s; duración total del archivo 88.107 s → **~0.55 s de aire tras la última palabra**. `freezedetect`/`blackdetect` no marcan nada en 85–88.1 s (no hay congelado ni negro). Fotograma final: cara de Eric visible, boca en movimiento natural. | **RESUELTO** |
| 4 | "0" → "CERO" en b-roll 02 ("7 agentes. CERO personas.") | Fotogramas a los 13–15 s muestran el texto con la palabra "CERO" (no el dígito "0"). | **RESUELTO** (ver también fila de abajo: el texto es legible pero queda tapado por otro overlay, ver error #1). |

## 2. QA técnico general (todo el render)

- Duración/resolución/audio: 88.107 s, 1080×1920, h264+aac. OK.
- `blackdetect d=0.4 pix_th=0.10`: sin resultados — no hay negros.
- `freezedetect n=0.003 d=1.0`: 16.3–34.3 s y 66.6–78.6 s (gráficos "Lista/pasos" a pantalla completa, consistentes con el plan, no son errores). Nada cerca del cierre (85–88.1 s).
- `silencedetect noise=-35dB d=0.6`: 4 huecos cortos (50.4–51.9 s, 54.4–55.0 s, 79.3–79.9 s), todos verificados con `volumedetect` como pausas naturales de entonación (nivel medio normal en la ventana completa), no silencios muertos. No se cortan.
- Transcripción del render (`qa/render_captions_v2.json`, modelo `small`): no se detectan palabras ni frases repetidas por tropiezo (el "de agentes de agentes" de la nota 1 de Eric sigue resuelto). "Cloud Code" que transcribe Whisper del audio es un error fonético del modelo, no del subtítulo: el fotograma a los 10.7 s confirma que en pantalla dice correctamente "Claude Code" en rojo.
- Zonas seguras / texto cortado por borde: no se detectaron textos fuera de zona segura ni cortados por el borde.
- Cara tapada por b-roll en momentos clave (gancho, remate, CTA): no, cara visible en gancho y CTA; b-roll 06 ("aprobado") y el recuadro de chat aparecen en recuadro pequeño arriba-izquierda sin tapar la cara (confirmado a los 60 s).
- Asset `07_equipo-personas.jpg` con Ken Burns: aparece ~61–63 s, justo antes de "no empieces por la herramienta", como pedía la nota de Eric.

## 3. Error nuevo / no resuelto: textos encimados (gravedad alta)

| # | Segundo (render) | Tipo | Qué está mal | Corrección concreta para editor-video | Gravedad |
|---|---|---|---|---|---|
| 1 | ~13.1–14.9 s | Visual/Texto | Tres capas de texto compiten por la misma zona inferior de pantalla al mismo tiempo: (a) el subtítulo de frase ("como un equipo de verdad, cada uno tiene un..."), (b) el overlay `DatoClave` **"UN AGENTE = UN TRABAJO"**, y (c) el texto propio del b-roll 02 **"7 agentes. CERO personas."**. Entre 13.1–14.0 s se ven las tres a la vez; entre 14.0–14.9 s siguen (b) y (c) encimadas e ilegibles (confirmado en fotogramas a 13.15, 13.3, 13.6, 14.2, 14.6, 14.9 s). El plan asumía que el b-roll 02 "no tiene texto propio", pero sí lo tiene, y por eso el overlay `DatoClave` cae exactamente encima. | Mover el overlay "UN AGENTE = UN TRABAJO" a la zona superior de pantalla (por debajo de los 220 px de zona segura, pero claramente por encima de donde el b-roll pone su propio texto) durante 13.6–15.5 s, o bien ocultarlo del todo en este tramo porque la idea ya la transmite el texto propio del b-roll (quedaría redundante pero legible). No tocar el fix del "0"→"CERO", ya quedó bien. | Alta |
| 2 | ~47.0–50.5 s (verificado hasta 50.0 s; probablemente se extiende hasta que termina el subtítulo "...¿Qué contenido pasa y qué contenido no?" ≈52.6 s) | Visual/Texto | El overlay `DatoClave` **"DECISIONES"** (lower-left) queda encimado con el subtítulo de frase "decisiones. ¿Qué" / "contenido pasa y qué contenido no?", que ocupa la misma zona inferior izquierda. Ambos textos se mezclan y "DECISIONES" queda ilegible (confirmado en fotogramas a 47.0, 47.5, 48.3, 49.0, 49.5, 50.0 s). Esta es una reaparición del mismo tipo de bug que Eric marcó en el "Seg 14" (subtítulo encimado con texto propio/overlay) — en vuelta 1 solo se verificó que el subtítulo no chocara con el texto del b-roll 02, pero no se revisó este segundo punto del vídeo donde el mismo patrón se repite con otro overlay. | Mover "DECISIONES" a la parte superior de la pantalla (zona segura, fuera de los 420 px inferiores donde vive el subtítulo de frase) durante todo el tiempo que esté activo, o retrasar su aparición hasta que el subtítulo de esa frase termine (~52.6 s) y asegurar que no vuelva a solaparse con el siguiente subtítulo. | Alta |

## 4. No verificado / fuera de alcance de este QA automatizado
- No se puede confirmar de oído si el tramo acelerado de la lista de roles (nota 3 de Eric, 1.15–1.2×) suena natural o con efecto "ardilla"; el análisis automatizado de audio no evalúa tono/pitch. El tiempo medido es consistente con una aceleración ~1.19× (acorde a lo pedido), pero recomiendo que alguien lo confirme de oído antes de publicar.
- No se revisaron con fotograma exacto los overlays "1 DEFINE LOS PUESTOS / 2 ASIGNA UN AGENTE / 3 TÚ DECIDES" del método (66–86 s) más allá de las hojas de contacto a 1 fps; en esa muestra no se vio encimado, pero no se descarta al 100% un solapamiento puntual de 1–2 fotogramas que una hoja a 1 fps no capturaría.

## Resumen para quien me llamó
Veredicto: **CORREGIR** (vuelta 2, última QA posible sobre este render). Los 4 puntos reportados por editor-video quedaron **resueltos y verificados con ffmpeg** (audio normalizado a ~-17/-18 dB en ambos huecos de la vuelta 1, sin silencio digital; CTA con ~0.55 s de aire real tras la última palabra, sin congelado; "0"→"CERO" aplicado). Pero aparecieron **2 errores de gravedad alta** de textos encimados (mismo tipo de bug que la nota original de Eric del "Seg 14"): a los ~13.1–14.9 s (overlay "UN AGENTE = UN TRABAJO" chocando con el texto propio del b-roll 02) y a los ~47.0–50.5 s (overlay "DECISIONES" chocando con el subtítulo de frase). Ningún error de gravedad baja/media pendiente aparte de un punto no verificable de oído (velocidad/tono de la lista acelerada). Por la regla de máximo 2 vueltas, el editor debe reportar estos 2 puntos a Eric en vez de pedir una 3.ª QA. Detalle completo en `content-manager/proyectos/2026-12-08_equipo-agentes-ia/qa/QA.md`.
