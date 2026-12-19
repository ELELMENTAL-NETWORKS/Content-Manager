# Análisis de referencias — reels elegidos por Eric (2026-12-18)

Hojas de contacto (1 cuadro por segundo) en `analisis/`. Eric pidió: **dinámico y energético**; le pesan gráficos y animaciones simples, poco color, transiciones básicas, falta de recursos visuales.

| Reel | Autor | Dur. | Ritmo visual | Nivel de producción |
|---|---|---|---|---|
| DfFQiNCT8Lj | Barsolmedia | 42 s | algo cambia **cada ~1 s** | muy alto (set con luces, varias locaciones, collage) |
| DhDd8zXzsQ0 | Barsolmedia | 36 s | cada ~1 s | muy alto |
| DhA4BmOgu8Z | Alex M (Director Creativo IA, en español) | 38 s | cada 1–2 s | alto en gráficos, grabación simple (fondo blanco) |
| DgKjt71xR3c | Robert Thomson | 36 s | cada 2–3 s | medio: el más fácil de replicar |

## Recursos que se repiten

1. **Tipografía cinética grande.** Palabras enormes que entran por partes, en curva alrededor de la persona o rotadas; mezcla de **sans condensada muy gruesa + serif cursiva** ("the *walk* from", "tu *tipografía*"). Palabra clave en el color de acento y mucho más grande que el resto.
2. **Texto detrás de la persona.** La persona se recorta y el número o palabra queda entre el fondo y ella ("30", "TOOLS", "DIRECTOR"). Es el recurso que más "calidad" da. **Necesita recorte de silueta** (el motor actual solo lo tiene en Mac).
3. **Pantallas completas de gráfico (cada 5–8 s).** Pósters/collage con halftone, papel rasgado y polaroids volando (Barsol); tarjetas de UI con pasos "PASO 01/02/03" sobre degradados suaves (Alex M). Cortan la "cara hablando".
4. **Mockups de interfaz** (chat de Claude, TikTok, carpetas 3D) inclinados y con sombra, con cursor que escribe y hace clic. Encaja directo con el pilar *IA aplicada*.
5. **La persona fuera del set**: recortada sobre otros fondos (pasto, pared de TVs, fondo blanco con copias de sí misma), en blanco y negro con halftone.
6. **Transiciones de marca**: barrido de color a pantalla completa, desenfoque/blur, golpe a blanco y negro con una franja diagonal (Thomson), giro rápido.
7. **Íconos dibujados por trazo** (casa naranja que se dibuja; fila de íconos de herramientas) y **tachados** grandes.
8. **Brillo y textura**: texto con resplandor, partículas, grano, halftone; degradados suaves de color (naranja/lavanda en Alex M).
9. **Cierre con logo** limpio sobre negro (Barsol) o palabra gigante en acento (Alex M).

## Hallazgo clave sobre "le falta color"

La paleta de Barsol es **rojo / negro / crema: casi idéntica a Retícula**. No usan más colores: usan el rojo **en superficies grandes** (fondos completos, bloques, barridos), fotos a todo color, texturas y brillos. El problema no es la paleta sino la regla de contención (10 % de rojo, un acento por plano), que en video deja todo apagado.

## Lo que no se logra solo con edición

Barsol y Alex M graban con luz de estudio, set cuidado o fondo blanco limpio. Parte del "look" viene de la grabación. El fondo liso facilita el recorte y los gráficos encima.

## Brechas técnicas del motor actual (Remotion, `motion/`)

- Recorte de silueta en Windows / Vultr (hoy solo `silueta.swift` en Mac).
- Plantillas nuevas: texto cinético (curvo, por partes, mezcla de fuentes), texto detrás de persona, póster/collage, mockup de UI con cursor, íconos por trazo, tachado, transiciones de marca, clones/fondos alternos.
- Fuente serif cursiva (no existe en Retícula: decisión de marca).
- Biblioteca de recursos: texturas (halftone, papel, grano), fotos/b-roll, capturas de herramientas.
