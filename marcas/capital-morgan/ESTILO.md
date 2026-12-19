# Ficha de estilo · Capital Morgan (Eric Cuevas)

- **Marca / cliente:** Capital Morgan, marca personal de Eric Cuevas (IG @capitalmorganen)
- **Aprobada por / fecha:** Eric, 2026-12-19 («es buenísimo… nos quedó genial»)
- **Estado:** aprobada
- **Video de referencia aprobado:** `proyectos/2026-12-16_equipo-de-agentes-v2/muestra-aire-v2/muestra-aire-v2.mp4` · receta `muestra-aire-v2/edicion.json` (punto de partida para cada video nuevo)
- Voz, términos, sonido y «nunca quiero»: `perfil-creador.md` (sigue mandando en eso).

## 1. Referencias
| Link o archivo | Qué nos gusta (concreto) |
|---|---|
| Alex M · instagram.com/reel/DhA4BmOgu8Z (**la principal**) | Páginas claras con manchas de color, tarjetas de vidrio que entran inclinadas, títulos palabra por palabra con remate en cursiva, capturas reales en tarjetas, mascota/ícono animado, diagramas con líneas punteadas que caminan |
| Barsolmedia · DfFQiNCT8Lj, DhDd8zXzsQ0 | Ritmo, paleta cercana a la de la marca |
| Robert Thomson · DgKjt71xR3c | Energía de cortes |
Análisis completo: `referencias/_reels-eric-2026-12-18/ANALISIS.md`.

## 2. Intensidad
- Nivel: **energético**
- La cara vuelve al menos cada: **4 s** (nunca dos páginas seguidas sin cara si suman más de 6 s)
- Duración máxima de un gráfico sin cara: **3 s** (tarjeta), **5 s** (pantalla real o diagrama)
- Punch-in en cortes: **sí**, alterno ×1.12 con destello de desenfoque · Una tarjeta por idea: nada de listas largas en una sola página

## 3. Look
- Estilo base de Remotion: **`aire`** (`motion/src/plantillas/aire/`)
- Colores: fondo crema `#FFF7EC`, tinta `#1E1E1E`, escarlata `#DD1515`, coral `#FF6B6B`, durazno `#FFB59A`, papel `#F3E9DA`. **En video se abre la regla del 10 % de escarlata**: chips, bloques, palabra clave, líneas punteadas
- Tipografías: texto Inter · display Space Grotesk · **cursiva de énfasis Instrument Serif Italic** · mono para rutas y archivos
- Subtítulos: **arriba** (y≈250), ≤4 palabras por frase, entran palabra por palabra alternando 3 entradas (desenfoque lateral · subida · rebote). `palabrasClave` → cursiva escarlata más grande, rebote y **subrayado escarlata que se dibuja**; `cursivas` → cursiva en tinta; el punto final es el cuadrito escarlata de la marca. Bruma clara arriba para que siempre se lean
- Transiciones: páginas que entran con **zoom a través** (escala 1.16→1 + desenfoque) y salen **empujadas hacia arriba**; whoosh/swish alternados en cada entrada
- Tratamientos de recursos (tipos de la receta):
  - `icono`: logo de la herramienta que se nombra (rebote, destello, partículas, flota) → p. ej. Claude al decir «Claude Code»
  - `ventana`: ventana de app con filas que entran una a una (con `icono` en la barra)
  - `tarjeta`: etiqueta («Agente 01 · Tendencias», «Paso 01») + título con remate en cursiva + detalle + ícono Lottie; tarjetas fantasma detrás y curva punteada
  - `pantalla`: captura o grabación **real** en navegador 3D que gira al frente mientras la cámara empuja (`enfoque` para acercar la zona que importa)
  - `diagrama`: equipo arriba → centro escarlata → abajo, líneas punteadas que fluyen
  - `imagen`: foto a color en tarjeta redondeada
- Texturas: fondo de páginas = degradado pastel en movimiento (Envato) con velo claro; **grano de película** encima de todo (18 %, luz suave)
- Música y SFX: SFX propios de `recursos/sfx/` (whoosh/swish en entradas, pop en tarjetas, tic en filas, ding en íconos, impacto en remates). Volumen: ganancia fija + limitador de picos, −14 LUFS / −1 dBTP

## 4. Recursos de la marca
| Recurso | Tiene / falta | Dónde está |
|---|---|---|
| Logo (SVG/PNG transparente) | **falta** (monograma «M») | `branding/logos/` |
| Fotos personales/equipo | falta (se usó stock de Envato) | `recursos/personales/` |
| B-roll propio | parcial | `recursos/broll/` |
| Capturas / grabaciones de pantalla | sí: app del Content Manager, perfil de IG | `recursos/capturas/apps/` (ver `recursos/CATALOGO.md`) |
| Logos de herramientas | Claude | `recursos/logos-herramientas/` |
| Íconos animados | 8 (Lottie, recoloreados a la marca) | `recursos/lottie/` |
| Mascota o personaje | falta (idea: crearla con `lottie-creator` o Higgsfield) | — |
- Bibliotecas: **Envato Elements** (suscripción anual; workspace «Capital Morgan - redes sociales») · **LottieFiles** (`lottiefiles` y `lottie-creator`) · Higgsfield

## 5. Grabación
- Hoy: plano medio a cámara, laptop al frente, librero detrás (fondo cargado: por eso la bruma clara arriba). Mejor para el estilo: pared lisa y clara
- Pedir en cada hoja de producción las capturas/grabaciones reales de lo que se menciona (10–30 s, sin datos personales en pantalla)

## 6. Nunca
- Mostrar correos, contraseñas o datos personales en capturas (la grabación de la app trae el correo de Eric en los primeros 16 s: no usar esa parte)
- Material sin licencia (Pinterest y redes ajenas solo como inspiración)
- Logos de terceros como si fueran patrocinio
- Tarjetas de lista de más de 3 s seguidos sin volver a la cara

## 7. Aprendido (correcciones de cada video)
| Fecha | Video | Corrección | Regla que queda |
|---|---|---|---|
| 2026-12-18 | equipo-de-agentes-v2 (muestra 1) | «Los gráficos se ven simples, falta color, transiciones básicas, sin recursos» | Estilo aire con recursos reales y texturas |
| 2026-12-18 | muestra 1 | Listas de 15–20 s sin cara | Una tarjeta por idea, cara entre tarjetas |
| 2026-12-18 | muestra 1 | Foto del equipo en B/N y antes de tiempo | El recurso va en el segundo exacto en que se nombra, y a color |
| 2026-12-18 | muestra 1 | Faltaba el ícono de Claude Code animado | Siempre el logo de la herramienta que se nombra (`icono`) |
| 2026-12-19 | muestra 2 | Íconos Lottie vacíos (se dibujan en 1–2 s) y blancos | Usar `lottieInicio` para arrancar ya dibujados; recolorear a tinta/escarlata; revisar cada ícono con una foto fija antes del render |
