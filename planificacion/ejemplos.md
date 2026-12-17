# Ejemplos de calibración

> Correcciones de Eric a los planes de edición (skill `planificador-video`). Cada corrección se guarda aquí para que el siguiente plan se parezca más a lo que él habría hecho. Formato en `content-manager/.claude/skills/planificador-video/references/calibracion.md`.

Fuente de estas entradas: notas de Eric sobre el render 1 de `2026-12-08_equipo-agentes-ia` (2026-12-15, tabla "Notas de corte" de su `ficha.md`) y los errores que encontró la revisión con Gemini (2026-12-16).

## 2026-12-15 · equipo-agentes-ia
- Frase: "lo hizo un equipo de agentes de agentes de inteligencia artificial"
- Plan propuesto: no se marcó corte (Whisper transcribe "de agentes" una sola vez: no oye repeticiones).
- Corrección: cortar la repetición. En el bruto `2026-12-08_equipo-agentes-ia_IMG_7282.mov` está en **7.3–7.8 s** (dato de Eric con contador; no buscarla otra vez).
- Por qué: "me equivoco… dije de agentes dos veces".
- Regla que se deduce: los tropiezos y repeticiones no aparecen en la transcripción; en el plan, pide revisarlos (Gemini o el creador) en vez de darlos por limpios.

## 2026-12-15 · equipo-agentes-ia
- Frase: "…otro busca las imágenes o si no las genera con la misma inteligencia artificial"
- Plan propuesto: cortar el inciso "o si no las genera…" (nota 0, reformula).
- Corrección: dejarlo, y acelerar todo el tramo de la lista de agentes ~1.15–1.2× sin cambiar el tono.
- Por qué: "se corta cuando digo el agente que busca o genera imágenes" / "acelerar la voz en ese momento".
- Regla que se deduce: en enumeraciones, Eric prefiere acelerar (≤1.2×) a cortar ítems; no quites lo que describe qué hace cada pieza.

## 2026-12-15 · equipo-agentes-ia
- Frase: pausa larga antes de "…trabajan por sí solos" (~seg 51 del render 1)
- Plan propuesto: dejar la pausa.
- Corrección: cortarla.
- Por qué: "me quedo callado en lo que leo el guion… no se vea como me quedo esperando".
- Regla que se deduce: cualquier silencio en el que Eric mira el guion o la laptop se corta, aunque mida menos de 1 s; las pausas expresivas mirando a cámara se respetan.

## 2026-12-15 · equipo-agentes-ia
- Frase: "…no empieces por la herramienta" (~min 1:01)
- Plan propuesto: corte directo + b-roll de "aprobado" a pantalla completa.
- Corrección: suavizar el corte y no tapar la cara; el b-roll va en recuadro pequeño; antes de la frase, una imagen de "equipo de personas trabajando" (2–3 s, Ken Burns lento).
- Por qué: "se ve muy de tajo el corte, además el b-roll me tapa la cara" / "metería algo así como un equipo de personas trabajando".
- Regla que se deduce: en frases de tesis o consejo directo la cara manda: b-roll en recuadro, nunca a pantalla completa; los saltos de corte en esos momentos se disimulan con zoom.

## 2026-12-15 · equipo-agentes-ia
- Frase: CTA "Sígueme: en los próximos videos te enseño cómo"
- Plan propuesto: cierre sobre fondo negro a pantalla completa.
- Corrección: cara visible todo el CTA, texto superpuesto, última palabra completa y ~0.5 s de aire; la cola "y al final te voy a mostrar…" se corta.
- Por qué: "se queda mucho en negros… en el CTA debe aparecer mi cara porque es el momento importante".
- Regla que se deduce: el CTA siempre con la cara; y el letrero del cierre NO convive con el subtítulo que dice lo mismo (usa `ocultarSubtitulo` en ese tramo).

## 2026-12-16 · equipo-agentes-ia (revisión Gemini + revisión de choques)
- Frase: "cada uno tiene un solo trabajo" (seg 13–15) y "decisiones. ¿Qué contenido pasa y qué no?" (seg 46–50)
- Plan propuesto: letreros "UN AGENTE = UN TRABAJO" y "DECISIONES" abajo a la izquierda, sobre el b-roll 02 (que trae su propio texto "7 agentes. CERO personas." abajo, desde ~3 s) y sobre el subtítulo.
- Corrección: quedaron encimados e ilegibles (Eric ya lo había marcado en el seg 14).
- Por qué: tres textos en la misma franja.
- Regla que se deduce: un letrero que repite lo que dice el subtítulo o la imagen sobra; si se queda, va arriba y con `ocultarSubtitulo`. Todo b-roll con texto quemado se declara con `textoPropio` en la receta.

## 2026-12-16 · equipo-de-agentes-v2 (edición desde cero con la receta)
- Frase: "un equipo de agentes de agentes de inteligencia artificial" (bruto 7.3–7.8 s, mismo archivo que v1)
- Plan propuesto: no cortar, porque dos transcripciones Whisper no muestran la repetición, aunque Gemini la oyó y esta calibración ya daba el segundo exacto.
- Corrección: cortar 7.3–7.8 (Gemini la volvió a marcar en el render).
- Por qué: Whisper "limpia" tropiezos y repeticiones; retranscribir con Whisper no sirve para descartarlos.
- Regla que se deduce: si una entrada de esta calibración da el segundo exacto de un error del mismo bruto, se aplica sin volver a verificar. Si Gemini oye un tropiezo y Whisper no, gana Gemini.

## 2026-12-16 · equipo-de-agentes-v2
- Frase: gancho "7 EMPLEADOS. 0 PERSONAS"
- Corrección: "7 EMPLEADOS. CERO PERSONAS".
- Por qué: en la tipografía del gancho, el 0 se lee como la letra O (nota vieja de Eric en la ficha de v1).
- Regla que se deduce: el cero en letreros va escrito con letra ("CERO"); los demás números pueden ir en cifra.

## 2026-12-16 · equipo-de-agentes-v2
- Frase: cierre "…te enseñaré cómo y al fin—"
- Plan propuesto: terminar el último tramo 0.48 s después de "cómo" "para dar aire".
- Corrección: terminar justo al acabar "cómo" (98.42 s); la frase siguiente empieza sin pausa.
- Regla que se deduce: el aire después de la última palabra solo se deja si el bruto tiene silencio ahí; si la siguiente palabra empieza enseguida, se corta en el final exacto de la palabra (y el CTA en pantalla da el aire).

## 2026-12-16 · equipo-de-agentes-v2 (nota de Eric al ver el render corregido)
- Frase: cierre "…te enseñaré cómo y al final te voy a mostrar cómo integrarlo en un sistema…"
- Plan propuesto: cortar después de "cómo" (98.9 s del bruto), con base en la nota 2 de v1 ("alarga el CTA").
- Corrección: el CTA debía terminar en "…te enseño cómo integrarlos en un sistema". Ese remate no estaba en el guion, pero es de las ideas que salen al grabar y le dan un toque más fino al video.
- Por qué: "se presentan ideas en el momento de la grabación que le dan un toque más fino al video".
- Regla que se deduce: lo que Eric improvisa fuera del guion NO se corta por estar fuera del guion. Se corta solo si repite, se traba o se pierde. En el cierre, termina en la frase completa que remata la idea, no en la primera palabra donde se podría cortar. Si hay duda, se deja y se marca en "Dudas" del plan.
