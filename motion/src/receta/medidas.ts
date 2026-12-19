// Medidas puras (sin fuentes ni React) para que las compartan Remotion y los scripts de Node
// (scripts/receta.mjs importa la receta directo, con el soporte de TypeScript de Node 24).
export const FPS = 30;

export const FORMATOS = {
  vertical: { width: 1080, height: 1920 },
  horizontal: { width: 1920, height: 1080 },
  cuadrado: { width: 1080, height: 1080 },
} as const;

/** Zona segura 9:16 (Reels/TikTok/Shorts): evitar la interfaz de la app arriba y abajo. */
export const ZONA_SEGURA = { arriba: 220, abajo: 420, lados: 80 } as const;

/** Subtítulo: centro vertical de la línea (fracción de la altura) — lo usan Subtitulos.tsx y la revisión de choques. */
export const SUBTITULO = { posicion: 0.7, tamano: 58, interlineado: 1.2, colaMs: 400 } as const;

/** Estilo aire (vertical): títulos arriba (franja de la pared, sobre la cabeza) y contenido de páginas debajo. */
export const AIRE = { tituloY: 250, tituloAlto: 230, contenidoY: 520, punchIn: 1.12 } as const;
