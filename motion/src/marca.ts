// Tokens de diseño. Salen de perfil-creador.md (roles de color y tipografía); los gráficos SOLO leen de aquí.
// Estilo activo: "Retícula" (manual de marca, dic 2026). Reemplaza al Brand Book v2.0 (negro/oro) desde 2026-12-08.
// En video el fondo es Carbon Black (la cara y el fondo oscuro dominan la imagen); en web/app el fondo es Floral White.
// Para cambiar de estilo: nuevo juego de plantillas + tokens nuevos; no se restyla lo ya entregado (references/motor-graficos.md).
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSpace } from "@remotion/google-fonts/SpaceGrotesk";


const inter = loadInter("normal", { weights: ["400", "600", "700"], subsets: ["latin"] });
const space = loadSpace("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
// Mono: el manual usa la mono del sistema (en Windows, Cascadia Mono / Consolas), no una Google Font.
const monoStack = `ui-monospace, "Cascadia Mono", "SF Mono", Consolas, "Liberation Mono", monospace`;

export const marca = {
  nombre: "Capital Morgan",
  firma: "Eric Cuevas",
  frase: "De la idea al plan y del plan a la acción",
  colores: {
    // Paleta Retícula 60 / 30 / 10: Floral White · Carbon Black · Primary Scarlet
    fondo: "#1E1E1E", // Carbon Black: fondo de gráficos y tarjetas en video
    papel: "#FFF7EC", // Floral White: tarjetas claras, cierres
    papel2: "#F3E9DA", // Paper-2: superficie cálida secundaria
    texto: "#FFF7EC", // Floral White sobre fondo oscuro
    textoOscuro: "#1E1E1E", // Carbon Black sobre papel
    textoSuave: "rgba(255,247,236,0.72)",
    metodo: "#F3E9DA", // datos, pasos, rótulos (en la mono del sistema)
    acento: "#FF6B6B", // Accent-light: palabra clave o cifra COMO TEXTO sobre Carbon (legible)
    acentoRelleno: "#DD1515", // Primary Scarlet: bloques, barras, punto .mark, CTA (relleno, no texto chico)
    sobreAcento: "#FFFFFF",
    oro: "#DD1515", // alias de compatibilidad (antes Capital Gold): líneas, logo y detalles → escarlata
    oroProfundo: "#B80F0F", // alias de compatibilidad: sombra del escarlata
    tarjeta: "#2B2B2B", // Ink-2: tarjetas y paneles sobre Carbon
    muted: "#5C574F", // notas sobre papel
    tecnologia: "#FF6B6B", // Retícula no tiene azul: IA usa el mismo acento
    semantico: "#FF6B6B", // errores, tachados, riesgos (se distingue por el tachado o el ícono)
    acento2: "#F3E9DA", // alias de compatibilidad
    alerta: "#FF6B6B", // alias de compatibilidad
    sombra: "rgba(0,0,0,0.65)",
  },
  fuentes: {
    titulo: space.fontFamily, // Space Grotesk SemiBold: titulares (display)
    cuerpo: inter.fontFamily, // Inter Bold/SemiBold: subtítulos y tarjetas
    datos: monoStack, // mono del sistema: rótulos, cifras, coordenadas
    marca: space.fontFamily, // Space Grotesk: logotipo y frase de marca (Cormorant retirado)
  },
  peso: { titulo: 600, subtitulos: 700, tarjetas: 600, datos: 700 },
  titulosMayus: false, // Retícula: titulares en mayúsculas y minúsculas
  subtitulosMayus: false,
  radio: 0, // Retícula: esquinas rectas, líneas finas, retícula visible
  // Zona segura 9:16 (Reels/TikTok/Shorts): evitar UI de la app arriba y abajo
  zonaSegura: { arriba: 220, abajo: 420, lados: 80 },
} as const;

export const FORMATOS = {
  vertical: { width: 1080, height: 1920 },
  horizontal: { width: 1920, height: 1080 },
  cuadrado: { width: 1080, height: 1080 },
} as const;

export const FPS = 30;
