// LA RECETA DEL VIDEO (edicion.json): única fuente de verdad de una edición.
//
// Todo va en segundos del VIDEO ORIGINAL (la copia ligera proxy.mp4, que dura lo mismo que el bruto).
// El editor no corta pedazos con ffmpeg ni recalcula tiempos a mano: declara qué tramos se quedan y dónde
// va cada cosa, y `compilar()` produce la línea de tiempo final. Si cambia un corte, todo lo demás se mueve solo.
//
// Un letrero puede amarrarse a una palabra: { "palabra": "decisiones" } (la 1.ª vez que se dice),
// { "palabra": "agente", "vez": 2 } o { "palabra": "agente", "desplazar": -0.2 }.
//
// Este archivo es puro (sin React ni Remotion): lo usan la composición ReelReceta y scripts/receta.mjs.
import type { Caption } from "@remotion/captions";
import { AIRE, FORMATOS, SUBTITULO, ZONA_SEGURA } from "./medidas.ts";

// ───────────────────────── Tipos de la receta ─────────────────────────

export type Ancla = number | { palabra: string; vez?: number; desplazar?: number };

/** desde/hasta en el original; o `dura` (segundos en pantalla, línea final) en lugar de `hasta`. */
type Ventana = { desde: Ancla; hasta?: Ancla; dura?: number };

export type ItemLista = { texto: string; numero?: string };
export type ZonaTexto = "arriba" | "centro" | "abajo";

export type OverlayReceta =
  | (Ventana & { tipo: "gancho"; texto: string; resaltar?: string })
  | (Ventana & { tipo: "lowerThird"; nombre?: string; rol?: string })
  | (Ventana & { tipo: "dato"; valor: number; prefijo?: string; sufijo?: string; etiqueta: string; tono?: "acento" | "positivo" | "alerta"; fondoSolido?: boolean })
  | (Ventana & { tipo: "imagen"; src: string; pantallaCompleta?: boolean })
  | (Ventana & {
      tipo: "broll";
      src: string;
      silenciar?: boolean;
      pantallaCompleta?: boolean;
      posicion?: "arriba-derecha" | "arriba-izquierda";
      /** si el b-roll trae texto quemado, dónde (y desde qué segundo del b-roll aparece): la revisión de choques lo cuenta como texto */
      textoPropio?: ZonaTexto | { zona: ZonaTexto; desde?: number; hasta?: number };
    })
  | (Ventana & { tipo: "lista"; items: ItemLista[]; /** momento (en el original) en que entra cada ítem */ apariciones: Ancla[]; titulo?: string })
  /** Estilo aire: ventana de app (tarjeta de vidrio) con filas que entran una a una; `resaltar` = índice de la fila marcada */
  | (Ventana & { tipo: "ventana"; titulo: string; ruta?: string; icono?: string; filas: FilaVentana[]; apariciones: Ancla[]; resaltar?: number })
  /** Estilo aire: diagrama de equipo: tarjetas arriba → centro (chip escarlata) → tarjetas abajo; apariciones = [arriba, centro, abajo] */
  | (Ventana & { tipo: "diagrama"; centro: string; rotulo?: string; arriba: string[]; abajo: string[]; apariciones: Ancla[]; pie?: string })
  /** Estilo aire (v2): tarjeta grande con etiqueta, título (parte en cursiva) e ícono animado (Lottie) o miniatura */
  | (Ventana & { tipo: "tarjeta" } & DatosTarjeta)
  /** Estilo aire (v2): captura o grabación real dentro de un navegador/teléfono 3D. `inicio` = segundo de la grabación donde empieza */
  | (Ventana & { tipo: "pantalla" } & DatosPantalla)
  /** Estilo aire (v2): logo/ícono grande que entra con rebote y flota (p. ej. el símbolo de Claude al decir "Claude Code") */
  | (Ventana & { tipo: "icono"; src: string; rotulo?: string });

export type FilaVentana = { texto: string; etiqueta?: string };
export type Estilo = "reticula" | "aire";
export type DatosTarjeta = { etiqueta?: string; titulo: string; cursiva?: string; detalle?: string; lottie?: string; /** segundo de la animación donde arranca (salta el dibujado inicial) */ lottieInicio?: number; /** 1 = normal */ lottieVelocidad?: number; /** por defecto no se repite: se queda en el último cuadro */ lottieBucle?: boolean; imagen?: string; lado?: "izquierda" | "derecha" };
export type DatosPantalla = { src: string; inicio?: number; url?: string; marco?: "navegador" | "telefono"; giro?: "izquierda" | "derecha"; /** ancho/alto de la fuente (por defecto 1350/630) */ proporcion?: number; enfoque?: { x: number; y: number; zoom: number } };
/** Recursos globales del estilo aire: video de fondo de las páginas y textura de grano encima de todo */
export type TexturasAire = { fondo?: string; grano?: string; granoOpacidad?: number; /** segundos del clip de grano (para repetirlo en bucle) */ granoDuracion?: number };

export type Tramo = { desde: number; hasta: number; /** 1 = normal; 1.15 = 15 % más rápido (el audio conserva el tono) */ velocidad?: number };

export type Receta = {
  version: 1;
  formato: keyof typeof FORMATOS;
  /** ruta dentro de motion/public/, normalmente proyectos/<id>/proxy.mp4 */
  fuente: string;
  /** duración de la fuente en segundos (la pone `receta nueva`, sirve para validar tramos) */
  duracionFuente: number;
  tramos: Tramo[];
  /** palabras de la transcripción del original (ms del original); se recortan y recolocan solas */
  transcripcion: Caption[];
  /** correcciones de palabras mal transcritas: { "Cloud": "Claude" } */
  correcciones?: Record<string, string>;
  palabrasClave?: string[];
  /** estilo de plantillas; por defecto "reticula" (lo ya entregado no cambia) */
  estilo?: Estilo;
  /** estilo aire: palabras que van en cursiva serif en tinta (las palabrasClave van en cursiva escarlata) */
  cursivas?: string[];
  texturas?: TexturasAire;
  overlays: OverlayReceta[];
  zooms?: { desde: Ancla; hasta: Ancla; de: number; a: number }[];
  sfx?: { src: string; en: Ancla; volumen?: number }[];
  musica?: { src: string; volumen?: number } | null;
  /** cierre: se pone ENCIMA del video desde `desde` hasta el final (la cara sigue visible) */
  cta?: { texto: string; desde: Ancla } | null;
  ocultarSubtitulo?: { desde: Ancla; hasta: Ancla }[];
  fundidoFinal?: number;
  /** ms de fundido de audio en cada costura de corte (evita chasquidos); por defecto 30 */
  fundidoCorteMs?: number;
};

// ───────────────────────── Salida compilada (lo que pinta ReelEditado) ─────────────────────────

type Base = { desde: number; hasta: number };
export type Overlay =
  | (Base & { tipo: "gancho"; texto: string; resaltar?: string })
  | (Base & { tipo: "lowerThird"; nombre?: string; rol?: string })
  | (Base & { tipo: "dato"; valor: number; prefijo?: string; sufijo?: string; etiqueta: string; tono?: "acento" | "positivo" | "alerta"; fondoSolido?: boolean })
  | (Base & { tipo: "imagen"; src: string; pantallaCompleta?: boolean })
  | (Base & { tipo: "broll"; src: string; silenciar?: boolean; pantallaCompleta?: boolean; posicion?: "arriba-derecha" | "arriba-izquierda"; textoPropio?: ZonaTexto | { zona: ZonaTexto; desde?: number; hasta?: number } })
  | (Base & { tipo: "lista"; items: ItemLista[]; apariciones: number[]; titulo?: string })
  | (Base & { tipo: "ventana"; titulo: string; ruta?: string; icono?: string; filas: FilaVentana[]; apariciones: number[]; resaltar?: number })
  | (Base & { tipo: "diagrama"; centro: string; rotulo?: string; arriba: string[]; abajo: string[]; apariciones: number[]; pie?: string })
  | (Base & { tipo: "tarjeta" } & DatosTarjeta)
  | (Base & { tipo: "pantalla" } & DatosPantalla)
  | (Base & { tipo: "icono"; src: string; rotulo?: string });

export type TramoCompilado = { fuenteDesde: number; fuenteHasta: number; salidaDesde: number; salidaHasta: number; velocidad: number };

export type Compilado = {
  formato: keyof typeof FORMATOS;
  video: string | null;
  tramos?: TramoCompilado[];
  fundidoCorteMs?: number;
  duracionSegundos: number;
  captions: Caption[];
  palabrasClave?: string[];
  estilo?: Estilo;
  cursivas?: string[];
  texturas?: TexturasAire;
  overlays: Overlay[];
  musica?: { src: string; volumen?: number } | null;
  sfx?: { src: string; desde: number; volumen?: number }[];
  cta?: { texto: string; segundos: number } | null;
  zoomSuave?: boolean;
  zooms?: { desde: number; hasta: number; de: number; a: number }[];
  cortes?: number[];
  ocultarSubtitulo?: { desde: number; hasta: number }[];
  fundidoFinal?: number;
};

export type Problema = { nivel: "error" | "aviso"; desde?: number; hasta?: number; que: string; sugerencia?: string };

// ───────────────────────── Compilar ─────────────────────────

const normalizar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]/g, "");

export const esReceta = (x: unknown): x is Receta => !!x && typeof x === "object" && (x as Receta).version === 1 && Array.isArray((x as Receta).tramos);

export function compilar(r: Receta): { props: Compilado; problemas: Problema[] } {
  const problemas: Problema[] = [];
  const err = (que: string, sugerencia?: string, desde?: number, hasta?: number) => problemas.push({ nivel: "error", que, sugerencia, desde, hasta });
  const aviso = (que: string, sugerencia?: string, desde?: number, hasta?: number) => problemas.push({ nivel: "aviso", que, sugerencia, desde, hasta });

  // 1) Tramos → mapa original → final
  const tramos = [...r.tramos].sort((a, b) => a.desde - b.desde);
  const segs: TramoCompilado[] = [];
  let acumulado = 0;
  tramos.forEach((t, i) => {
    const v = t.velocidad ?? 1;
    if (!(t.hasta > t.desde)) err(`Tramo ${i + 1} vacío o al revés (${t.desde}–${t.hasta})`);
    if (t.desde < 0 || t.hasta > r.duracionFuente + 0.05) err(`Tramo ${i + 1} (${t.desde}–${t.hasta}) sale del original (dura ${r.duracionFuente} s)`);
    if (i > 0 && t.desde < tramos[i - 1].hasta - 0.001) err(`Tramos ${i} y ${i + 1} se enciman en el original`);
    if (v < 0.5 || v > 2) err(`Tramo ${i + 1}: velocidad ${v} fuera de rango (0.5–2)`);
    if (v > 1.25) aviso(`Tramo ${i + 1} va a ${v}×: arriba de 1.25× la voz suele notarse acelerada`, "Mejor cortar contenido que acelerar más");
    const dur = (t.hasta - t.desde) / v;
    segs.push({ fuenteDesde: t.desde, fuenteHasta: t.hasta, salidaDesde: acumulado, salidaHasta: acumulado + dur, velocidad: v });
    acumulado += dur;
  });
  const duracion = acumulado;

  /** tiempo del original → final. modo "entrada": si cae en un corte, salta al siguiente tramo; "salida": al anterior. */
  const aFinal = (t: number, modo: "entrada" | "salida" | "exacto" = "exacto"): number | null => {
    for (const s of segs) if (t >= s.fuenteDesde - 1e-6 && t <= s.fuenteHasta + 1e-6) return s.salidaDesde + (Math.min(Math.max(t, s.fuenteDesde), s.fuenteHasta) - s.fuenteDesde) / s.velocidad;
    if (modo === "entrada") {
      const sig = segs.find((s) => s.fuenteDesde > t);
      return sig ? sig.salidaDesde : null;
    }
    if (modo === "salida") {
      const ant = [...segs].reverse().find((s) => s.fuenteHasta < t);
      return ant ? ant.salidaHasta : null;
    }
    return null;
  };

  // 2) Palabras: corrige, recorta y recoloca
  const corr = Object.fromEntries(Object.entries(r.correcciones ?? {}).map(([k, v]) => [normalizar(k), v]));
  const captions: Caption[] = [];
  for (const c of r.transcripcion) {
    const ini = c.startMs / 1000;
    const fin = c.endMs / 1000;
    const medio = (ini + fin) / 2;
    const seg = segs.find((s) => medio >= s.fuenteDesde && medio <= s.fuenteHasta);
    if (!seg) continue; // palabra cortada
    const a = aFinal(Math.max(ini, seg.fuenteDesde))!;
    const b = aFinal(Math.min(fin, seg.fuenteHasta))!;
    const reemplazo = corr[normalizar(c.text)];
    const texto = reemplazo ? c.text.replace(c.text.trim(), reemplazo) : c.text;
    captions.push({ ...c, text: texto, startMs: Math.round(a * 1000), endMs: Math.round(b * 1000), timestampMs: Math.round(((a + b) / 2) * 1000) });
  }

  // 3) Anclas
  const palabras = r.transcripcion.map((c) => ({ n: normalizar(c.text), ini: c.startMs / 1000, fin: c.endMs / 1000 }));
  const resolverOriginal = (a: Ancla, borde: "ini" | "fin", donde: string): number | null => {
    if (typeof a === "number") return a;
    const objetivo = normalizar(a.palabra);
    const hallazgos = palabras.filter((p) => p.n === objetivo || (objetivo.length >= 4 && p.n.startsWith(objetivo)));
    const p = hallazgos[(a.vez ?? 1) - 1];
    if (!p) {
      err(`${donde}: no encontré la palabra "${a.palabra}"${a.vez ? ` (vez ${a.vez})` : ""} en la transcripción`, `Revisa cómo quedó transcrita (hay ${hallazgos.length} coincidencias)`);
      return null;
    }
    return (borde === "ini" ? p.ini : p.fin) + (a.desplazar ?? 0);
  };
  const ventana = (o: { desde: Ancla; hasta?: Ancla; dura?: number }, donde: string): Base | null => {
    const d0 = resolverOriginal(o.desde, "ini", donde);
    if (d0 === null) return null;
    const desde = aFinal(d0, "entrada");
    if (desde === null) {
      err(`${donde}: empieza después del último tramo; quedó fuera del video`);
      return null;
    }
    if (aFinal(d0) === null) aviso(`${donde}: su inicio cae en una parte cortada; entra al empezar el siguiente tramo`, undefined, desde);
    let hasta: number | null;
    if (o.dura !== undefined) hasta = desde + o.dura;
    else if (o.hasta !== undefined) {
      const h0 = resolverOriginal(o.hasta, "fin", donde);
      if (h0 === null) return null;
      hasta = aFinal(h0, "salida");
    } else {
      err(`${donde}: le falta "hasta" o "dura"`);
      return null;
    }
    if (hasta === null || hasta <= desde + 0.05) {
      err(`${donde}: quedó sin duración (todo su tramo se cortó)`, "Muévelo o bórralo de la receta", desde);
      return null;
    }
    return { desde: +desde.toFixed(3), hasta: +Math.min(hasta, duracion).toFixed(3) };
  };

  const overlays: Overlay[] = [];
  r.overlays.forEach((o, i) => {
    const donde = `Letrero ${i + 1} (${o.tipo}${"texto" in o ? ` "${o.texto}"` : "nombre" in o && o.nombre ? ` "${o.nombre}"` : ""})`;
    const w = ventana(o, donde);
    if (!w) return;
    const { desde: _d, hasta: _h, dura: _du, ...resto } = o as OverlayReceta & { dura?: number };
    if ("apariciones" in o) {
      const apar = o.apariciones.map((a, k) => {
        const t0 = resolverOriginal(a, "ini", `${donde}, ítem ${k + 1}`);
        const t = t0 === null ? null : aFinal(t0, "entrada");
        return t === null ? 0 : Math.max(0, +(t - w.desde).toFixed(3));
      });
      overlays.push({ ...resto, ...w, apariciones: apar } as Overlay);
    } else {
      overlays.push({ ...resto, ...w } as Overlay);
    }
  });

  const zooms = (r.zooms ?? []).flatMap((z, i) => {
    const w = ventana(z, `Zoom ${i + 1}`);
    return w ? [{ ...w, de: z.de, a: z.a }] : [];
  });
  const ocultarSubtitulo = (r.ocultarSubtitulo ?? []).flatMap((z, i) => {
    const w = ventana(z, `Ocultar subtítulo ${i + 1}`);
    return w ? [w] : [];
  });
  const sfx = (r.sfx ?? []).flatMap((e, i) => {
    const t0 = resolverOriginal(e.en, "ini", `Efecto ${i + 1}`);
    const t = t0 === null ? null : aFinal(t0, "entrada");
    return t === null ? [] : [{ src: e.src, desde: +t.toFixed(3), volumen: e.volumen }];
  });

  // Costuras donde se quitó contenido real (para no mezclar frases en un mismo subtítulo)
  const cortes = segs.slice(1).filter((s, i) => s.fuenteDesde - segs[i].fuenteHasta > 0.05).map((s) => +s.salidaDesde.toFixed(3));

  // Cierre encima de los últimos segundos: ReelEditado lo pinta desde duracionSegundos durante cta.segundos.
  let inicioCierre = duracion;
  let cta: Compilado["cta"] = null;
  if (r.cta) {
    const t0 = resolverOriginal(r.cta.desde, "ini", "Cierre (CTA)");
    const t = t0 === null ? null : aFinal(t0, "entrada");
    if (t !== null && t < duracion - 0.5) {
      inicioCierre = +t.toFixed(3);
      cta = { texto: r.cta.texto, segundos: +(duracion - t).toFixed(3) };
    } else if (t !== null) err("Cierre (CTA): empieza a menos de 0.5 s del final", "Ánclalo a una palabra anterior");
  }

  const props: Compilado = {
    formato: r.formato,
    video: r.fuente,
    tramos: segs,
    fundidoCorteMs: r.fundidoCorteMs ?? 30,
    duracionSegundos: inicioCierre,
    captions,
    palabrasClave: r.palabrasClave,
    estilo: r.estilo ?? "reticula",
    cursivas: r.cursivas,
    texturas: r.texturas,
    overlays,
    musica: r.musica ?? null,
    sfx,
    cta,
    zoomSuave: false,
    zooms,
    cortes,
    ocultarSubtitulo,
    fundidoFinal: r.fundidoFinal,
  };
  return { props, problemas };
}

// ───────────────────────── .srt para YouTube ─────────────────────────

/** Muletillas y palabras cortadas que Scribe sí transcribe ("eh", "de--"): no van al .srt si sobrevivieron al corte. */
const esRelleno = (t: string) => /^(eh+|em+|mm+|ehm+|mmm+)[.,]?$/i.test(t) || /(--|—|-)$/.test(t);

/**
 * .srt del video FINAL, desde la receta compilada: mismas palabras y tiempos que los subtítulos quemados
 * (ya recortadas, recolocadas y corregidas). Lleva TODO lo hablado, aunque en pantalla haya ventanas
 * `ocultarSubtitulo`. Corta subtítulo en punto final, pausas > 0.7 s, costuras de corte, ~84 caracteres o 6 s;
 * máximo 2 líneas de ~42 caracteres (recomendación de YouTube).
 */
export function generarSrt(p: Compilado): string {
  const MAX_CAR = 84, MAX_SEG = 6, PAUSA = 0.7, LINEA = 42;
  // Whisper parte palabras en pedazos sin espacio inicial ("Cont" + "rat" + "é"): se unen a la anterior.
  const unidas: { t: string; ini: number; fin: number }[] = [];
  for (const c of [...p.captions].sort((a, b) => a.startMs - b.startMs)) {
    const ini = c.startMs / 1000, fin = c.endMs / 1000;
    const ult = unidas[unidas.length - 1];
    if (ult && !/^\s/.test(c.text) && ini - ult.fin < 0.05) {
      ult.t += c.text;
      ult.fin = fin;
    } else unidas.push({ t: c.text.trim(), ini, fin });
  }
  const palabras = unidas.filter((w) => w.t && !esRelleno(w.t));
  const cortes = p.cortes ?? [];
  const grupos: (typeof palabras)[] = [];
  let actual: typeof palabras = [];
  const largo = (g: typeof palabras) => g.map((w) => w.t).join(" ").length;
  for (const w of palabras) {
    const prev = actual[actual.length - 1];
    if (prev) {
      const hayCorte = cortes.some((c) => c > prev.fin - 0.01 && c <= w.ini + 0.01);
      const romper =
        /[.?!…]$/.test(prev.t) ||
        (/[,;:]$/.test(prev.t) && largo(actual) >= 30) ||
        w.ini - prev.fin > PAUSA ||
        hayCorte ||
        largo(actual) + 1 + w.t.length > MAX_CAR ||
        w.fin - actual[0].ini > MAX_SEG;
      if (romper) {
        grupos.push(actual);
        actual = [];
      }
    }
    actual.push(w);
  }
  if (actual.length) grupos.push(actual);

  const tc = (s: number) => {
    const ms = Math.max(0, Math.round(s * 1000));
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), seg = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(seg).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
  };
  const enLineas = (texto: string) => {
    if (texto.length <= LINEA) return texto;
    // parte en el espacio más cercano a la mitad
    const mitad = texto.length / 2;
    let mejor = -1;
    for (let i = 0; i < texto.length; i++) if (texto[i] === " " && (mejor < 0 || Math.abs(i - mitad) < Math.abs(mejor - mitad))) mejor = i;
    return mejor < 0 ? texto : `${texto.slice(0, mejor)}\n${texto.slice(mejor + 1)}`;
  };
  const total = p.duracionSegundos + (p.cta?.segundos ?? 0);
  return grupos
    .map((g, i) => {
      const ini = g[0].ini;
      const sig = grupos[i + 1]?.[0].ini ?? total;
      // mínimo ~0.8 s en pantalla para poder leer, sin pisar el siguiente
      const fin = Math.min(Math.max(g[g.length - 1].fin, ini + 0.8), sig, total);
      const texto = g.map((w) => w.t).join(" ");
      return `${i + 1}\n${tc(ini)} --> ${tc(fin)}\n${enLineas(texto)}\n`;
    })
    .join("\n");
}

// ───────────────────────── Revisión de choques ─────────────────────────
// Cajas aproximadas de cada elemento en pantalla (px) según las plantillas de components/Graficos.tsx.
// Si cambias el tamaño o la posición de una plantilla, ajusta aquí su caja.

type Caja = { x: number; y: number; w: number; h: number };
type Elemento = { nombre: string; desde: number; hasta: number; caja: Caja; clase: "texto" | "tapa" };

const lineas = (texto: string, px: number, anchoDisponible: number, factor = 0.55) =>
  Math.max(1, Math.ceil((texto.length * px * factor) / anchoDisponible));

export function elementosEnPantalla(p: Compilado): Elemento[] {
  const { width: W, height: H } = FORMATOS[p.formato];
  const Z = ZONA_SEGURA;
  const util = W - 2 * Z.lados;
  const els: Elemento[] = [];

  // Subtítulos: bloques de habla (huecos < 1 s se unen) + cola de 400 ms, menos las ventanas ocultas.
  const altoSub = SUBTITULO.tamano * SUBTITULO.interlineado * 2;
  const aireActivo = p.estilo === "aire";
  const cajaSub: Caja = aireActivo ? { x: Z.lados, y: AIRE.tituloY - 10, w: util, h: AIRE.tituloAlto } : { x: Z.lados, y: H * SUBTITULO.posicion - 70, w: util, h: altoSub };
  const bloques: Base[] = [];
  for (const c of p.captions) {
    const a = c.startMs / 1000;
    const b = c.endMs / 1000 + SUBTITULO.colaMs / 1000;
    const ult = bloques[bloques.length - 1];
    if (ult && a - ult.hasta < 1) ult.hasta = Math.max(ult.hasta, b);
    else bloques.push({ desde: a, hasta: b });
  }
  const ocultas = p.ocultarSubtitulo ?? [];
  for (const bl of bloques) {
    let partes: Base[] = [bl];
    for (const o of ocultas) partes = partes.flatMap((x) => (o.hasta <= x.desde || o.desde >= x.hasta ? [x] : [{ desde: x.desde, hasta: o.desde }, { desde: o.hasta, hasta: x.hasta }].filter((y) => y.hasta - y.desde > 0.05)));
    for (const x of partes) els.push({ nombre: "subtítulo", ...x, caja: cajaSub, clase: "texto" });
  }

  const pantalla: Caja = { x: 0, y: 0, w: W, h: H };
  const zonaTexto = (z: ZonaTexto): Caja =>
    z === "arriba" ? { x: Z.lados, y: Z.arriba, w: util, h: 320 } : z === "centro" ? { x: Z.lados, y: H / 2 - 220, w: util, h: 440 } : { x: Z.lados, y: H - Z.abajo - 420, w: util, h: 420 };

  for (const o of p.overlays) {
    const t = { desde: o.desde, hasta: o.hasta };
    switch (o.tipo) {
      case "gancho": {
        const n = lineas(o.texto, 68, util - 80);
        els.push({ nombre: `gancho "${o.texto}"`, ...t, caja: { x: Z.lados, y: Z.arriba, w: util, h: 56 + n * 75 + 8 }, clase: "texto" });
        break;
      }
      case "lowerThird": {
        const nombre = o.nombre ?? "Eric Cuevas";
        const h = 16 + 77 + (o.rol ? 54 : 0);
        const base = H - (Z.abajo + 120);
        els.push({ nombre: `letrero "${nombre}"`, ...t, caja: { x: Z.lados, y: base - h, w: Math.min(util, nombre.length * 64 * 0.6), h }, clase: "texto" });
        break;
      }
      case "dato":
        if (o.fondoSolido) els.push({ nombre: `dato ${o.valor} (fondo)`, ...t, caja: pantalla, clase: "tapa" });
        els.push({ nombre: `dato ${o.valor} "${o.etiqueta}"`, ...t, caja: { x: Z.lados, y: H / 2 - 160, w: util, h: 200 + 24 + lineas(o.etiqueta, 48, util) * 58 }, clase: "texto" });
        break;
      case "imagen":
        els.push({ nombre: `imagen ${o.src.split("/").pop()}`, ...t, caja: o.pantallaCompleta ? pantalla : { x: Z.lados, y: H * 0.225, w: util, h: H * 0.55 }, clase: "tapa" });
        break;
      case "broll": {
        const nombre = `b-roll ${o.src.split("/").pop()}`;
        if (o.pantallaCompleta === false) {
          const w = W * 0.34;
          els.push({ nombre, ...t, caja: { x: o.posicion === "arriba-izquierda" ? Z.lados : W - Z.lados - w, y: Z.arriba, w, h: (w * 16) / 9 }, clase: "tapa" });
        } else {
          els.push({ nombre, ...t, caja: pantalla, clase: "tapa" });
          if (o.textoPropio) {
            const tp = typeof o.textoPropio === "string" ? { zona: o.textoPropio } : o.textoPropio;
            const d = o.desde + (tp.desde ?? 0);
            const h = tp.hasta !== undefined ? Math.min(o.hasta, o.desde + tp.hasta) : o.hasta;
            if (h > d) els.push({ nombre: `texto propio del ${nombre}`, desde: d, hasta: h, caja: zonaTexto(tp.zona), clase: "texto" });
          }
        }
        break;
      }
      case "ventana":
      case "diagrama":
      case "tarjeta":
      case "pantalla":
      case "icono":
        // páginas del estilo aire: dejan libre la franja de títulos (arriba) y ponen su contenido debajo
        els.push({ nombre: `${o.tipo} (fondo)`, ...t, caja: pantalla, clase: "tapa" });
        els.push({ nombre: `${o.tipo} "${o.tipo === "ventana" || o.tipo === "tarjeta" ? o.titulo : o.tipo === "diagrama" ? o.centro : o.src.split("/").pop()}"`, ...t, caja: { x: Z.lados, y: AIRE.contenidoY, w: util, h: H - AIRE.contenidoY - Z.abajo }, clase: "texto" });
        break;
      case "lista": {
        if (aireActivo) {
          els.push({ nombre: "lista (fondo)", ...t, caja: pantalla, clase: "tapa" });
          els.push({ nombre: `lista "${o.items.map((x) => x.texto).join(", ")}"`, ...t, caja: { x: Z.lados, y: AIRE.contenidoY, w: util, h: H - AIRE.contenidoY - Z.abajo }, clase: "texto" });
          break;
        }
        const alto = ((o.titulo ? 60 : 0) + o.items.length * 96 + (o.items.length - 1) * 18) * 0.94; // medido en render 2026-12-16
        els.push({ nombre: "lista (fondo)", ...t, caja: pantalla, clase: "tapa" });
        els.push({ nombre: `lista "${o.items.map((x) => x.texto).join(", ")}"`, ...t, caja: { x: Z.lados, y: H / 2 - alto / 2, w: util, h: alto }, clase: "texto" });
        break;
      }
    }
  }
  if (p.cta) els.push({ nombre: `cierre "${p.cta.texto}"`, desde: p.duracionSegundos, hasta: p.duracionSegundos + p.cta.segundos, caja: { x: Z.lados, y: H - Z.abajo - 360, w: util, h: 360 }, clase: "texto" });
  return els;
}

const cruceCajas = (a: Caja, b: Caja) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function revisarChoques(p: Compilado): Problema[] {
  const els = elementosEnPantalla(p);
  const problemas: Problema[] = [];
  const textos = els.filter((e) => e.clase === "texto");
  const vistos = new Set<string>();
  for (let i = 0; i < textos.length; i++) {
    for (let j = i + 1; j < textos.length; j++) {
      const a = textos[i];
      const b = textos[j];
      const desde = Math.max(a.desde, b.desde);
      const hasta = Math.min(a.hasta, b.hasta);
      if (hasta - desde < 0.1 || !cruceCajas(a.caja, b.caja)) continue;
      const clave = `${a.nombre}|${b.nombre}`;
      if (vistos.has(clave)) {
        // amplía el último problema del mismo par
        const ult = [...problemas].reverse().find((x) => x.que.includes(a.nombre) && x.que.includes(b.nombre));
        if (ult && ult.hasta !== undefined) ult.hasta = Math.max(ult.hasta, +hasta.toFixed(2));
        continue;
      }
      vistos.add(clave);
      const conSub = a.nombre === "subtítulo" || b.nombre === "subtítulo";
      const otro = a.nombre === "subtítulo" ? b.nombre : a.nombre;
      problemas.push({
        nivel: "error",
        desde: +desde.toFixed(2),
        hasta: +hasta.toFixed(2),
        que: `Textos encimados: ${a.nombre} y ${b.nombre}`,
        sugerencia: conSub
          ? `Quita o mueve ${otro}, o agrega una ventana en "ocultarSubtitulo" si el letrero ya dice lo mismo`
          : `Separa ${a.nombre} y ${b.nombre} en el tiempo, o quita uno`,
      });
    }
  }

  // La cara importa en el gancho y en el cierre: avisar si algo la tapa por completo.
  const W = FORMATOS[p.formato].width;
  const total = p.duracionSegundos + (p.cta?.segundos ?? 0);
  const tapaTodo = els.filter((e) => e.clase === "tapa" && e.caja.w >= W * 0.9);
  for (const e of tapaTodo) {
    if (e.desde < 1.5) problemas.push({ nivel: "aviso", desde: e.desde, hasta: e.hasta, que: `${e.nombre} tapa la cara en el gancho (primeros 1.5 s)` });
    if (e.hasta > total - 3) problemas.push({ nivel: "aviso", desde: e.desde, hasta: e.hasta, que: `${e.nombre} tapa la cara en el cierre`, sugerencia: "En el CTA va la cara visible (nota de Eric 2026-12-15)" });
  }
  // Tiempo de lectura: ~0.4 s + 0.3 s por palabra.
  for (const e of textos) {
    if (e.nombre === "subtítulo") continue;
    const m = e.nombre.match(/"([^"]+)"/);
    if (!m) continue;
    const palabras = m[1].split(/\s+/).length;
    const minimo = 0.4 + 0.3 * palabras;
    if (e.hasta - e.desde < minimo - 0.05) problemas.push({ nivel: "aviso", desde: e.desde, hasta: e.hasta, que: `${e.nombre} dura ${(e.hasta - e.desde).toFixed(1)} s: no da tiempo a leerlo (mínimo ~${minimo.toFixed(1)} s)` });
  }
  return problemas.sort((a, b) => (a.desde ?? 0) - (b.desde ?? 0));
}
