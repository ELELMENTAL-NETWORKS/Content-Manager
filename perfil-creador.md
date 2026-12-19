# Perfil del creador

> Lo que pongas aquí manda sobre todo lo demás (skill `editor-video`). **Estado: CONFIGURADO (2026-12-08)**, con Eric por bloques: diseño, entrega, grabación, subtítulos y sonido. Lo marcado *(propuesto)* sale de la visión de marca y se puede corregir; lo marcado *(pendiente)* falta por decidir, pero no bloquea la edición.

## Canal
- Nombre: **Capital Morgan**, la marca personal de **Eric Cuevas** (la cara y la voz)
- Frase de marca: «De la idea al plan y del plan a la acción» (manual de marca Retícula, dic 2026)
- Temática: tres pilares: **IA aplicada** (herramientas, skills y repos probados en tareas concretas), **Negocios por dentro** (cómo se organiza un negocio para vender, crecer y levantar capital privado), **Capital con criterio** (finanzas e inversión con proyectos reales en México)
- Público: 20–27 (empezar o hacer crecer un negocio, IA); 28–35 (inversión en México, incl. mexicanos y latinos en EE. UU.); 36–50 más adelante
- Tono: cercano, de tú, primera persona, sin jerga; resiliente y estratega. Critica al sistema sin protestar (la culpa es del sistema, no de la audiencia). Cada video deja algo usable: una herramienta, una mejora para el negocio o una pregunta para evaluar una oportunidad.
- Plataformas: Instagram y YouTube primero (luego TikTok)
- Título y miniatura del vídeo actual: se definen por pieza (los da `copy-publicacion`)

## Formatos que hago
| Formato | Corte cada | Gráfico cada | Música | Subtítulos quemados |
|---|---|---|---|---|
| reel / short 9:16, 30–60 s *(propuesto: densidad `gancho` los primeros 3 s, `medio` el resto)* | 1–1,5 s en el gancho; 2–4 s después | 2–4 s | 12–15 % bajo la voz | **Todo el vídeo**, frase completa (en redes se ve sin sonido) |
| tutorial de IA con pantalla, 9:16 o 16:9 *(propuesto)* | 3–5 s, alternando cara ↔ pantalla | 5–10 s (señalar en la captura lo que se nombra) | 10 % | Todo en vertical; gancho y remates en horizontal |
| YouTube largo 16:9, 6–15 min *(propuesto)* | 3–6 s | 10–20 s | 10–15 % | Gancho y remates + `.srt` |

## Cómo grabo
- ¿Grabo el bruto como montaje final y no quiero cortes?: **no**
- ¿Quitar muletillas?: **solo las que tropiezan** (Eric, 2026-12-08): se quitan tomas falsas, repeticiones, arranques fallidos y silencios largos; se mantiene su forma natural de hablar
- Cámara: **celular en vertical** (9:16, 1080p o 4K, 30 fps). Consecuencia: si el bruto es 1080p, los zooms y reencuadres se limitan a ~115 % para no perder nitidez; si es 4K, hasta ~200 %. Medir la resolución en la ingesta.
- Tipos de plano: cara a cámara (principal), capturas o grabaciones de pantalla del celular o de la computadora (IA aplicada), b-roll real del celular (proyectos, oficina, campo)

## Términos propios
<!-- lo que oye el transcriptor → lo correcto -->
- Cloud / Clod → Claude
- Cloud Code → Claude Code
- Capital Morgan, Morgan Strategy, CM Academy, CM Investment, CM Club Challenge (se escriben así)
- CBI (se escribe en mayúsculas)
- Korsego, Rancho Magueytoken, COCOATOKEN, Spots of the World, Terraza Santo Domingo
- Make / Make.com, Higgsfield, Remotion, CapCut, CRM, VSL, ROI, LTV
- *(pendiente: nombres de socios, clientes y herramientas que menciones seguido)*

## Diseño (roles): **Manual de marca, edición «Retícula»** (dic 2026; adoptado por Eric para todo el sistema el 2026-12-08, reemplaza al Brand Book v2.0 negro/oro). Tokens en `motion/src/marca.ts`
Paleta 60 / 30 / 10 (hex; valores exactos de `avatar-branding/manual-de-marca/brandbook.html`):
- Floral White #FFF7EC (60 %): papel, fondo de web/app, tarjetas claras y cierres en video
- Carbon Black #1E1E1E (30 %): tinta; **fondo de gráficos en video** (sobre él va el texto en Floral White)
- Primary Scarlet #DD1515 (10 %): bloques, barras, el punto cuadrado `.mark` tras los titulares, CTA. Como relleno o en texto grande, **no** en texto chico sobre Carbon
- Accent-light #FF6B6B: el acento **como texto** sobre Carbon (palabra clave de subtítulos, cifras); legible
- Paper-2 #F3E9DA (superficie cálida secundaria y rótulos sobre Carbon) · Ink-2 #2B2B2B (tarjetas sobre Carbon) · Muted #5C574F (notas sobre papel)
- Riesgos y tachados: mismo acento; se distinguen por el tachado o el ícono, no por otro color
- Retícula no tiene azul: las piezas de IA aplicada usan la misma paleta

Fuentes (Google Fonts, se cargan en `marca.ts`; no hace falta instalarlas):
- Display (titulares): **Space Grotesk** SemiBold, en mayúsculas y minúsculas, tracking ajustado, con el punto escarlata al final
- Subtítulos: **Inter Bold**, en mayúsculas y minúsculas, con contorno oscuro
- Tarjetas y texto: Inter SemiBold / Regular
- Rótulos, cifras y coordenadas: **mono del sistema** (Cascadia Mono / Consolas en Windows), en mayúsculas espaciadas
- Marca (logo, frase y cierre): Space Grotesk. Cormorant Garamond queda retirada

Logo: branding/logos/ *(pendiente: monograma «M» y logotipo en PNG con transparencia o SVG, del kit de marca)*
Iconos (estilo): trazo fino, un solo color (Carbon o Floral White, según el fondo); esquinas rectas

## Subtítulos (Eric, 2026-12-08: **frase completa, normal**)
- Palabras por línea: frase completa corta (agrupación ~2 s, 1–2 líneas como máximo)
- Posición: en vertical, centro de la línea a ~70 % de la altura (encima de la UI de Reels/TikTok, nunca sobre la boca); en horizontal, centrados abajo
- Mayúsculas: **no** (mayúsculas y minúsculas)
- Animación: entrada sobria (fundido y subida de 12 px en ~0,15 s). **Sin karaoke palabra a palabra**: solo se resaltan en Accent-light (#FF6B6B) las palabras clave que marca el plan (`palabrasClave` en `props.json`), una o dos por frase como máximo

## Sonido
- Carpeta de SFX: recursos/sfx/: **pack propio de 18 sonidos sintetizados** (2026-12-08, `scripts/sfx_sintesis.py`; sin samples ni derechos de terceros). Escucha de muestra: `recursos/sfx/_MUESTRA_todos.wav`. Si Eric trae su pack, se sustituyen los `.wav` con el mismo nombre.
- Nivel de los efectos: discretos, claramente por debajo de la voz; solo el `impacto` del gancho sube cerca de la voz
- Mapa de sonidos por tipo de gráfico:
  - Cortinilla de capítulo → `whoosh_grave`
  - Titular grande → `impacto` (con `riser` antes solo en el gancho) · titular menor → `golpe_suave`
  - Contador / cifra → `tic` por paso, `ding` al llegar (`caja` si es dinero)
  - Lista (cada ítem) → `pop` / `pop_agudo` alternos (`bloop` si son razones)
  - Tachado / error / riesgo → `error`
  - Aparición de texto (subtítulo) → sin sonido
  - Ventana de captura / clic → `teclas` al escribir, `clic` al pulsar, `exito` o `notificacion` al completar
  - Transición marcada → `whoosh`; flash o corte brusco → `glitch` (pocas veces)
  - Zoom rápido en palabra clave → `swish` (solo en algunos)

## Música
- Estilo por mood *(propuesto)*: IA aplicada → electrónica ligera; Negocios por dentro → lo-fi / corporativa suave; Capital con criterio → sobria, piano o ambiente
- Fuente: recursos/musica/ *(pendiente: biblioteca con licencia)*. Mientras no haya, el video se entrega **sin música** y Eric agrega el audio en tendencia dentro de la app al publicar (queda anotado en `publicacion.md`).

## Color
- LUT: branding/luts/<archivo>.cube *(pendiente)*. Como la entrega es video único, si hay LUT se aplica en el render con ffmpeg (`lut3d`) al 50 %; sin LUT, solo corrección básica (exposición y balance de blancos) si el bruto lo necesita, midiendo antes.
- Intensidad habitual: empezar a la mitad

## Estilo de motion
- **ESTILO POR DEFECTO: «aire» (aprobado por Eric el 2026-12-19: «es buenísimo»).** Toda receta nueva de Capital Morgan lleva `"estilo": "aire"`. Ficha completa: `marcas/capital-morgan/ESTILO.md` (manda sobre lo de abajo en todo lo visual). Video de referencia aprobado: `proyectos/2026-12-16_equipo-de-agentes-v2/muestra-aire-v2/muestra-aire-v2.mp4` (receta `muestra-aire-v2/edicion.json`: cópiala como punto de partida). Referencia de estilo: reel de **Alex M** (`referencias/_reels-eric-2026-12-18/ANALISIS.md`). Decisiones: dinámico y energético; **se abre la regla del 10 % de escarlata en video**; **cursiva serif** (Instrument Serif Italic) para la palabra clave; **recursos reales** (capturas y grabaciones de sus herramientas, logo de la herramienta que se menciona, fotos a color) en el segundo exacto en que se nombran; la cara vuelve entre tarjeta y tarjeta. Plantillas en `motion/src/plantillas/aire/`.
- Retícula (abajo) queda para piezas ya entregadas y para la **marca en estático** (manual de marca). En video, solo si Eric lo pide para una pieza.
- Estilo de motion: **propio, edición «Retícula»** (manual de marca dic 2026; adoptado 2026-12-08). No hay `references/estilos/propio.md`: las reglas son estas.
  - Lenguaje: **retícula visible** (líneas finas y punteadas, módulos), **punto escarlata** `.mark` al cierre de titulares, **rótulos en mono** espaciados, **partículas / halftone** (monolito «M» y orbe 3D del manual, solo en aperturas y cierres), **coordenadas** y **marcos modulares**
  - Contención: el gráfico explica, no decora. Proporción 60/30/10; **un solo acento escarlata por plano**
  - Movimiento: coreografía medida y pausable: curvas `ease-out (.23,1,.32,1)` y `ease-in-out (.77,0,.175,1)`; parallax suave (±8 % a ±10 %); entrar, asentarse, quedarse quieto; sin rebotes
  - Tarjetas: Ink-2 sobre Carbon o Floral White sobre Carbon, esquinas rectas, borde fino; rótulos y cifras en mono del sistema
- Acento de marca: #DD1515 (relleno) / #FF6B6B (texto sobre Carbon)
- Fuentes de marca: Space Grotesk (display y marca) / Inter (texto y subtítulos) / mono del sistema (rótulos)

## Motor de gráficos
- Motor: **remotion** (v4.0.549, Node 24, Windows)
- Proyecto: motion/
- Plantillas que ya tengo (estilo propio, tokens de `marca.ts`): composición `ReelEditado` dirigida por `props.json` (video base + `Subtitulos` frase completa con `palabrasClave` + overlays `gancho`, `lowerThird`, `dato`, `imagen`, `broll` + `CierreCTA`), y piezas sueltas `Gancho`, `LowerThird`, `DatoClave`, `CierreCTA`. Faltan por crear cuando el plan las pida: lista/pasos, comparación, tachado, captura señalada, gráfica, línea de flujo.
- Transparencia comprobada (2026-12-08): ProRes 4444 con alfa (`yuva444p12le`), verificada sobre fondo de color.
- Transcriptor: whisper.cpp vía `motion/scripts/transcribir.mjs` (modelo `large-v3-turbo`, marcas por palabra, idioma es)
- Licencia: Remotion es gratis para personas y empresas de hasta 3 empleados; arriba de eso, licencia de empresa.

## Entrega
- Tipo: **video-unico** (elegido por Eric, 2026-12-08): MP4 final con subtítulos quemados, gráficos y SFX, listo para subir. El kit para CapCut solo si Eric lo pide para una pieza concreta.
- Carpeta donde dejar la entrega: proyectos/<nombre>/entrega/ (+ `.srt` para YouTube)
- Resolución y fps: 1080×1920 a 30 fps (reels/shorts); 1920×1080 a 30 fps (YouTube largo). H.264 + AAC, voz a -14 LUFS.

## Referencias activas
- (ninguna; mete en `referencias/<nombre>/` un video cuya edición te guste y pide analizarlo)

## Nunca quiero
- Promesas de rendimiento, "hazte rico rápido" ni nada que suene a asesoría de inversión
- Cifras o datos de proyectos en pantalla sin fuente confirmada
- Mencionar comisiones en público
- Música o imágenes sin licencia
- *(pendiente: lo que tú añadas)*
