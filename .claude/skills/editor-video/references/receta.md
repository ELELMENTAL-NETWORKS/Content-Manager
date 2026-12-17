# La receta del video (`proyectos/<id>/edicion.json`)

Desde el 2026-12-16 la edición se ejecuta **escribiendo una receta**, no cortando archivos. La receta es la única fuente de verdad: Remotion arma el video directo desde la copia ligera (`motion/public/proyectos/<id>/proxy.mp4`), por tramos, sin archivos intermedios. Formato y reglas en `motion/src/receta/receta.ts` (comentarios al inicio).

## Qué ya está hecho cuando te llaman

El worker, antes de despertarte con un bruto nuevo, ya dejó:
- `motion/public/proyectos/<id>/proxy.mp4` + `proxy.json` (copia ligera 1080, misma duración que el bruto).
- `proyectos/<id>/trabajo/captions.json` (transcripción por palabra, tiempos del original).

**No los rehagas** ni recodifiques el 4K. Si faltan, corre `node scripts/proxy.mjs <bruto> <id>` (en `motion/`).

## Flujo

1. `node scripts/receta.mjs nueva <id>` → crea `proyectos/<id>/edicion.json` con un solo tramo (todo el original) y la transcripción.
2. Traduce el `PLAN.md` aprobado a la receta. **Todo va en segundos del original** (los de `captions.json`):
   - **Cortes** = `tramos`: los pedazos que SE QUEDAN, en orden. Quitar algo = partir un tramo. Acelerar = `"velocidad": 1.15` en ese tramo (máx. 1.25 recomendado; el tono se conserva).
   - **Letreros, b-roll, listas, zooms, efectos**: con `desde`/`hasta` del original, o mejor **amarrados a una palabra**: `{ "palabra": "decisiones" }`, `{ "palabra": "agente", "vez": 2, "desplazar": -0.2 }`. Así sobreviven a cualquier cambio de corte. `dura` (segundos en pantalla) en lugar de `hasta` cuando importa el tiempo de lectura.
   - **B-roll con texto quemado**: declara `textoPropio` (`"arriba" | "centro" | "abajo"` o `{ "zona": "abajo", "desde": 3 }` = aparece 3 s después de que entra). Si no lo declaras, la revisión no puede verlo.
   - **Cierre (CTA)**: `{ "texto": "...", "desde": { "palabra": "sígueme" } }` → va encima del video hasta el final; la cara sigue visible.
   - **Términos mal transcritos**: `correcciones` (`{ "Cloud": "Claude" }`), nunca editando `captions.json` a mano.
3. `node scripts/receta.mjs revisar proyectos/<id>/edicion.json` → `qa/choques.md`. Detecta textos encimados (subtítulo, letreros, b-roll con texto, lista, cierre), anclas que no existen, tramos rotos, cosas que tapan la cara en gancho y cierre, y letreros que no dan tiempo a leerse. **Con errores no se renderiza.** Corrige la receta y repite (es instantáneo).
4. `node scripts/receta.mjs ver proyectos/<id>/edicion.json 12.5 47 85` → fotogramas sueltos (segundos de la línea FINAL) en `trabajo/vista_*.jpg`. Úsalo para revisar gráficos; **no hagas renders de prueba**.
5. `node scripts/receta.mjs render proyectos/<id>/edicion.json` → **un solo render**, a `entrega/<id>.mp4`, y al lado `entrega/<id>.srt` para YouTube (se regenera en cada render; quita muletillas y palabras cortadas que hayan quedado). Revisa de nuevo antes de renderizar. Solo el `.srt`, sin render: `node scripts/receta.mjs srt proyectos/<id>/edicion.json`.

## Cambios del creador ("en el segundo 47 se enciman…")

Los segundos que da el creador son de la línea FINAL. Busca qué palabra se dice ahí (en `trabajo/_compilado.json` → `captions`) y edita la receta: quitar un letrero = borrar su entrada; recortar = ajustar un tramo; mover = cambiar el ancla. Después `revisar` → `ver` → `render`. Nunca recalcules tiempos a mano ni cortes pedazos con ffmpeg.

## Lo que NO cambia

El criterio de edición (qué cortar, dónde va cada gráfico, ritmo, subtítulos, sonido) sigue siendo el de esta skill y del `PLAN.md`. La receta solo cambia **cómo se ejecuta**.

Limitación conocida: la limpieza de voz con filtros (Fase 3) todavía no está en la receta; el audio sale de la copia ligera con un fundido de 30 ms en cada costura. Si la voz necesita filtro, díselo al creador antes de improvisar archivos intermedios.
