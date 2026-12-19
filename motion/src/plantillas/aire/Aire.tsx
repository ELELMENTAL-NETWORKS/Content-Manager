// Plantillas del estilo "aire" (Eric, 2026-12-18; referencia: reel de Alex M, ver
// referencias/_reels-eric-2026-12-18/ANALISIS.md). Juego aparte de las plantillas Retícula: lo ya entregado no cambia.
// Lenguaje: páginas claras con manchas de color, tarjetas de vidrio que entran inclinadas, títulos arriba palabra por
// palabra (desenfoque → nítido) con la palabra clave en cursiva serif, chips escarlata y el punto cuadrado de la marca.
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Caption } from "@remotion/captions";
import { aire, marca } from "../../marca";
import { AIRE, ZONA_SEGURA } from "../../receta/medidas";
import type { FilaVentana, ItemLista } from "../../receta/receta";
import { FondoVideo } from "./AireV2";

const ease = Easing.bezier(aire.curva[0], aire.curva[1], aire.curva[2], aire.curva[3]);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const avance = (frame: number, inicio: number, dur: number) => interpolate(frame, [inicio, inicio + dur], [0, 1], { ...clamp, easing: ease });
const normalizar = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]/g, "");
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const capitalizar = (t: string) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);

// ───────────────────────── Piezas base ─────────────────────────

/** Fondo claro con manchas de color difuminadas que se mueven despacio (sin filtros: barato de renderizar). */
export const FondoAire: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const mancha = (cx: number, cy: number, r: number, color: string, a: number, fx: number, fy: number, k: number) => (
    <div
      key={k}
      style={{
        position: "absolute",
        left: cx * width + Math.sin(t * fx + k) * 70 - r,
        top: cy * height + Math.cos(t * fy + k) * 90 - r,
        width: 2 * r,
        height: 2 * r,
        borderRadius: "50%",
        background: `radial-gradient(circle, ${rgba(color, a)} 0%, ${rgba(color, a * 0.45)} 38%, ${rgba(color, 0)} 70%)`,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ background: aire.fondo, overflow: "hidden" }}>
      {mancha(0.18, 0.66, 640, aire.coral, 0.5, 0.5, 0.4, 1)}
      {mancha(0.88, 0.52, 560, aire.durazno, 0.65, 0.35, 0.55, 2)}
      {mancha(0.5, 0.92, 620, aire.acento, 0.26, 0.42, 0.3, 3)}
      {mancha(0.25, 0.22, 460, aire.papel2, 0.9, 0.3, 0.45, 4)}
    </AbsoluteFill>
  );
};

/** Página completa: entra con desenfoque y se asienta; sale desenfocándose (transición de la referencia). */
export const Pagina: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const e = avance(frame, 0, 10);
  const s = interpolate(frame, [durationInFrames - 8, durationInFrames], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <AbsoluteFill
      style={{
        opacity: Math.min(e * 1.3, 1 - s),
        filter: `blur(${(1 - e) * 22 + s * 18}px)`,
        transform: `translateY(${-s * 70}px) scale(${1.16 - 0.16 * e - 0.08 * s})`,
      }}
    >
      <FondoVideo alterno={<FondoAire />} />
      {children}
    </AbsoluteFill>
  );
};

/** Estilo de entrada de una tarjeta: sube inclinada en 3D, desenfocada, y se asienta. */
const aparecer = (frame: number, inicio: number, dur = 14): React.CSSProperties => {
  const p = avance(frame, inicio, dur);
  return {
    opacity: p,
    transform: `perspective(1400px) translateY(${(1 - p) * 90}px) rotateX(${(1 - p) * 26}deg) scale(${0.96 + 0.04 * p})`,
    filter: `blur(${(1 - p) * 10}px)`,
  };
};

const vidrio: React.CSSProperties = {
  background: aire.vidrio,
  border: `1.5px solid ${aire.borde}`,
  borderRadius: aire.radio,
  boxShadow: aire.sombra,
};

export const Chip: React.FC<{ texto: string; tono?: "acento" | "tinta" | "suave"; tam?: number }> = ({ texto, tono = "acento", tam = 22 }) => (
  <span
    style={{
      display: "inline-block",
      fontFamily: aire.fuentes.texto,
      fontWeight: 700,
      fontSize: tam,
      letterSpacing: "0.14em",
      textTransform: "uppercase",
      padding: `${tam * 0.45}px ${tam * 0.95}px`,
      borderRadius: 999,
      color: tono === "suave" ? aire.tinta : "#FFFFFF",
      background: tono === "acento" ? aire.acento : tono === "tinta" ? aire.tinta : aire.papel2,
      whiteSpace: "nowrap",
    }}
  >
    {texto}
  </span>
);

/** El punto cuadrado escarlata de la marca (cierra titulares). */
const Punto: React.FC<{ tam: number; p: number }> = ({ tam, p }) => (
  <span style={{ display: "inline-block", width: tam, height: tam, background: aire.acento, marginLeft: tam * 0.35, transform: `scale(${p})`, verticalAlign: "baseline" }} />
);

// ───────────────────────── Títulos (los subtítulos del estilo aire) ─────────────────────────

type Palabra = { texto: string; ini: number; fin: number };
type PaginaTitulo = { palabras: Palabra[]; ini: number; fin: number };

/** Une los trozos de Whisper/Scribe ("Cont"+"rat"+"é") en palabras y arma frases cortas (≤4 palabras). */
const armarPaginas = (captions: Caption[], cortes: number[]): PaginaTitulo[] => {
  const palabras: Palabra[] = [];
  for (const c of captions) {
    const t = c.text;
    if (t.startsWith(" ") || palabras.length === 0) palabras.push({ texto: t.trim(), ini: c.startMs, fin: c.endMs });
    else {
      const u = palabras[palabras.length - 1];
      u.texto += t;
      u.fin = c.endMs;
    }
  }
  const paginas: PaginaTitulo[] = [];
  let actual: Palabra[] = [];
  const cerrar = () => {
    if (actual.length) paginas.push({ palabras: actual, ini: actual[0].ini, fin: actual[actual.length - 1].fin });
    actual = [];
  };
  for (const w of palabras) {
    if (!w.texto) continue;
    const prev = actual[actual.length - 1];
    const corte = prev && cortes.some((c) => c * 1000 > prev.ini && c * 1000 <= w.ini);
    const pausa = prev && w.ini - prev.fin > 320;
    const lleno = actual.length >= 4;
    const finFrase = prev && /[.,;:?!]$/.test(prev.texto) && actual.length >= 2;
    if (prev && (corte || pausa || lleno || finFrase)) cerrar();
    actual.push(w);
  }
  cerrar();
  return paginas.map((p, i) => ({ ...p, fin: Math.min(paginas[i + 1]?.ini ?? Infinity, p.fin + 550) }));
};

export const TitulosAire: React.FC<{
  captions: Caption[];
  palabrasClave?: string[];
  cursivas?: string[];
  cortes?: number[];
  ocultar?: { desde: number; hasta: number }[];
}> = ({ captions, palabrasClave = [], cursivas = [], cortes = [], ocultar = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const paginas = useMemo(() => armarPaginas(captions, cortes), [captions, cortes]);
  const clave = useMemo(() => new Set(palabrasClave.map(normalizar)), [palabrasClave]);
  const cursiva = useMemo(() => new Set(cursivas.map(normalizar)), [cursivas]);
  const ms = (frame / fps) * 1000;
  if (ocultar.some((o) => ms >= o.desde * 1000 && ms < o.hasta * 1000)) return null;
  const indice = paginas.findIndex((p) => ms >= p.ini && ms < p.fin);
  const pag = paginas[indice];
  if (!pag) return null;
  const salida = interpolate(ms, [pag.fin - 130, pag.fin], [0, 1], clamp);
  const ultima = pag.palabras[pag.palabras.length - 1];
  const cierraConPunto = /\.$/.test(ultima.texto);
  const pUlt = avance(ms, ultima.fin, 160);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          top: AIRE.tituloY,
          left: ZONA_SEGURA.lados,
          right: ZONA_SEGURA.lados,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "baseline",
          columnGap: 18,
          rowGap: 0,
          opacity: 1 - salida,
          filter: `blur(${salida * 8}px)`,
        }}
      >
        {pag.palabras.map((w, i) => {
          const p = avance(ms, w.ini - 40, 210);
          const limpio = w.texto.replace(/[.,;:!]+$/, "");
          const n = normalizar(limpio);
          const esClave = clave.has(n);
          const esCursiva = esClave || cursiva.has(n);
          // v2: tres entradas que se alternan por frase (desenfoque lateral · subida · rebote) para que no se sienta repetido
          const pr = interpolate(ms, [w.ini - 40, w.ini + 220], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
          const variante = indice % 3;
          const mov =
            variante === 0
              ? `translate(${(1 - p) * 16}px, ${(1 - p) * 10}px)`
              : variante === 1
                ? `translateY(${(1 - p) * 46}px)`
                : `scale(${0.55 + 0.45 * pr})`;
          // la palabra clave siempre rebota y se subraya con una barra escarlata que se dibuja
          const pop = esClave ? `scale(${0.7 + 0.3 * pr})` : "";
          const sub = esClave ? avance(ms, w.ini + 140, 240) : 0;
          return (
            <span
              key={i}
              style={{
                position: "relative",
                fontFamily: esCursiva ? aire.fuentes.cursiva : aire.fuentes.texto,
                fontStyle: esCursiva ? "italic" : "normal",
                fontWeight: esCursiva ? 400 : 600,
                fontSize: esClave ? 96 : esCursiva ? 84 : 68,
                letterSpacing: esCursiva ? "-0.01em" : "-0.035em",
                lineHeight: 1.12,
                color: esClave ? aire.acento : aire.tinta,
                opacity: p,
                filter: `blur(${(1 - p) * 14}px)`,
                transform: `${mov} ${pop}`,
                transformOrigin: "50% 80%",
                textShadow: "0 0 28px rgba(255,247,236,0.9)",
                display: "inline-block",
              }}
            >
              {limpio}
              {esClave ? <span style={{ position: "absolute", left: 0, bottom: 6, height: 9, width: `${sub * 100}%`, background: aire.acento, borderRadius: 5, opacity: 0.9 }} /> : null}
              {i === pag.palabras.length - 1 && cierraConPunto ? <Punto tam={16} p={pUlt} /> : null}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── Gancho ─────────────────────────

/** Titular del gancho arriba: línea en sans + remate grande en cursiva escarlata, palabra por palabra. */
export const GanchoAire: React.FC<{ texto: string; resaltar?: string }> = ({ texto, resaltar }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const linea1 = (resaltar ? texto.replace(resaltar, "") : texto).trim().split(/\s+/).filter(Boolean);
  const remate = resaltar ? resaltar.replace(/\.$/, "") : "";
  const salida = interpolate(frame, [durationInFrames - 6, durationInFrames], [0, 1], clamp);
  const pal = (t: string, i: number, cursiva: boolean) => {
    const p = avance(frame, 2 + i * 4, 9);
    return (
      <span
        key={`${cursiva}-${i}`}
        style={{
          display: "inline-block",
          fontFamily: cursiva ? aire.fuentes.cursiva : aire.fuentes.texto,
          fontStyle: cursiva ? "italic" : "normal",
          fontWeight: cursiva ? 400 : 600,
          fontSize: cursiva ? 150 : 92,
          letterSpacing: cursiva ? "-0.02em" : "-0.04em",
          lineHeight: 1.0,
          color: cursiva ? aire.acento : aire.tinta,
          opacity: p,
          filter: `blur(${(1 - p) * 16}px)`,
          transform: `translateY(${(1 - p) * 18}px)`,
          textShadow: "0 0 36px rgba(255,247,236,0.95)",
          margin: "0 12px",
        }}
      >
        {t}
      </span>
    );
  };
  const n1 = linea1.length;
  const remPal = remate ? remate.split(/\s+/) : [];
  const pPunto = avance(frame, 2 + (n1 + remPal.length) * 4 + 6, 8);
  return (
    <AbsoluteFill style={{ opacity: 1 - salida, filter: `blur(${salida * 10}px)` }}>
      <div style={{ position: "absolute", top: AIRE.tituloY - 30, left: ZONA_SEGURA.lados - 20, right: ZONA_SEGURA.lados - 20, textAlign: "center" }}>
        <div>{linea1.map((t, i) => pal(t, i, false))}</div>
        {remate ? (
          <div style={{ marginTop: 6 }}>
            {remPal.map((t, i) => pal(t, n1 + i, true))}
            <Punto tam={26} p={pPunto} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── Páginas ─────────────────────────

/** Ventana de app (vidrio) con filas que entran una a una; la fila `resaltar` lleva borde y chip escarlata. */
export const VentanaAire: React.FC<{ titulo: string; ruta?: string; icono?: string; filas: FilaVentana[]; apariciones: number[]; resaltar?: number }> = ({ titulo, ruta, icono, filas, apariciones, resaltar }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alto = Math.min(118, (1920 - AIRE.contenidoY - ZONA_SEGURA.abajo - 190) / Math.max(1, filas.length));
  return (
    <Pagina>
      <div style={{ position: "absolute", top: AIRE.contenidoY, left: ZONA_SEGURA.lados, right: ZONA_SEGURA.lados, ...vidrio, padding: 34, ...aparecer(frame, 2, 16) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
          {[aire.acento, aire.durazno, aire.papel2].map((c) => (
            <span key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
          ))}
          {icono ? <Img src={staticFile(icono)} style={{ marginLeft: 16, width: 40, height: 40, transform: `rotate(${frame * 1.5}deg) scale(${0.6 + 0.4 * avance(frame, 0, 14)})` }} /> : null}
          <span style={{ marginLeft: 14, fontFamily: aire.fuentes.texto, fontWeight: 600, fontSize: 28, color: aire.tinta, letterSpacing: "-0.01em" }}>{titulo}</span>
        </div>
        {ruta ? <div style={{ fontFamily: aire.fuentes.mono, fontSize: 24, color: aire.tintaSuave, marginBottom: 18 }}>{ruta}</div> : null}
        {filas.map((f, i) => {
          const inicio = Math.round((apariciones[i] ?? 0) * fps);
          const marcada = resaltar === i && frame >= inicio + 6;
          return (
            <div
              key={i}
              style={{
                height: alto - 14,
                marginBottom: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 26px",
                borderRadius: 18,
                background: marcada ? "#FFFFFF" : "rgba(255,255,255,0.55)",
                border: `2px solid ${marcada ? aire.acento : "rgba(30,30,30,0.06)"}`,
                ...aparecer(frame, inicio, 10),
              }}
            >
              <span style={{ fontFamily: aire.fuentes.mono, fontSize: 32, color: aire.tinta }}>{f.texto}</span>
              {f.etiqueta ? <Chip texto={f.etiqueta} tono={marcada ? "acento" : "suave"} tam={18} /> : null}
            </div>
          );
        })}
      </div>
    </Pagina>
  );
};

/** Lista / pasos en tarjetas de vidrio. La más reciente va marcada; las anteriores se atenúan. */
export const ListaAire: React.FC<{ items: ItemLista[]; apariciones: number[]; titulo?: string }> = ({ items, apariciones, titulo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inicios = items.map((_, i) => Math.round((apariciones[i] ?? 0) * fps));
  const actual = inicios.reduce((acc, f, i) => (frame >= f ? i : acc), -1);
  const disponible = 1920 - AIRE.contenidoY - ZONA_SEGURA.abajo - (titulo ? 80 : 0);
  const alto = Math.min(150, (disponible - (items.length - 1) * 18) / items.length);
  const tam = Math.min(56, alto * 0.42);
  return (
    <Pagina>
      <div style={{ position: "absolute", top: AIRE.contenidoY, left: ZONA_SEGURA.lados, right: ZONA_SEGURA.lados }}>
        {titulo ? (
          <div style={{ textAlign: "center", marginBottom: 26, ...aparecer(frame, 0, 10) }}>
            <Chip texto={titulo} tono="tinta" />
          </div>
        ) : null}
        {items.map((it, i) => {
          const esActual = i === actual;
          const pasada = actual > i;
          return (
            <div
              key={i}
              style={{
                ...vidrio,
                height: alto,
                marginBottom: 18,
                display: "flex",
                alignItems: "center",
                gap: 26,
                padding: "0 34px",
                border: `2px solid ${esActual ? aire.acento : aire.borde}`,
                background: esActual ? "#FFFFFF" : aire.vidrio,
                ...aparecer(frame, inicios[i], 13),
                ...(pasada ? { opacity: 0.62 } : {}),
              }}
            >
              {it.numero ? (
                <Chip texto={`Paso ${it.numero.padStart(2, "0")}`} tono={esActual ? "acento" : "suave"} tam={Math.max(16, tam * 0.36)} />
              ) : (
                <span style={{ width: tam * 0.34, height: tam * 0.34, background: esActual ? aire.acento : aire.tintaSuave, flex: "none" }} />
              )}
              <span style={{ fontFamily: aire.fuentes.texto, fontWeight: 600, fontSize: tam, letterSpacing: "-0.03em", color: aire.tinta }}>{capitalizar(it.texto)}</span>
            </div>
          );
        })}
      </div>
    </Pagina>
  );
};

/** Diagrama de equipo: fila de arriba → centro (chip escarlata) → fila de abajo, unidos por líneas punteadas que se dibujan. */
export const DiagramaAire: React.FC<{ centro: string; rotulo?: string; arriba: string[]; abajo: string[]; apariciones: number[]; pie?: string }> = ({ centro, rotulo, arriba, abajo, apariciones, pie }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const [fA, fC, fB] = [0, 1, 2].map((k) => Math.round((apariciones[k] ?? k * 1.2) * fps));
  const util = width - 2 * ZONA_SEGURA.lados;
  const yA = 40, yC = 330, yB = 640;
  const xs = (n: number) => Array.from({ length: n }, (_, i) => ZONA_SEGURA.lados + (util / n) * (i + 0.5));
  const fila = (nombres: string[], y: number, f0: number) =>
    nombres.map((n, i) => (
      <div
        key={n}
        style={{
          position: "absolute",
          top: y,
          left: xs(nombres.length)[i] - util / nombres.length / 2 + 8,
          width: util / nombres.length - 16,
          height: 110,
          ...vidrio,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: aire.fuentes.texto,
          fontWeight: 600,
          fontSize: 34,
          letterSpacing: "-0.02em",
          color: aire.tinta,
          ...aparecer(frame, f0 + i * 4, 12),
        }}
      >
        {n}
      </div>
    ));
  const linea = (x1: number, y1: number, x2: number, y2: number, f0: number, k: string) => {
    const p = avance(frame, f0, 16);
    const d = `M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;
    // punteado que "camina" hacia abajo (flujo de trabajo); aparece con la tarjeta de destino
    return <path key={k} d={d} fill="none" stroke={aire.acento} strokeWidth={4} strokeDasharray="2 14" strokeLinecap="round" strokeDashoffset={-frame * 1.2} opacity={p} />;
  };
  const cx = width / 2;
  const pC = avance(frame, fC, 14);
  return (
    <Pagina>
      <div style={{ position: "absolute", top: AIRE.contenidoY, left: 0, right: 0, height: 900 }}>
        <svg width={width} height={900} style={{ position: "absolute", inset: 0 }}>
          {xs(arriba.length).map((x, i) => linea(x, yA + 110, cx, yC, fC - 6, `a${i}`))}
          {xs(abajo.length).map((x, i) => linea(cx, yC + 190, x, yB, fB - 6, `b${i}`))}
        </svg>
        {fila(arriba, yA, fA)}
        <div
          style={{
            position: "absolute",
            top: yC,
            left: cx - 330,
            width: 660,
            height: 190,
            borderRadius: aire.radio,
            background: aire.acento,
            boxShadow: `0 30px 80px ${rgba(aire.acento, 0.35)}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            ...aparecer(frame, fC, 14),
            transform: `${aparecer(frame, fC, 14).transform} scale(${0.9 + 0.1 * pC})`,
          }}
        >
          {rotulo ? <span style={{ fontFamily: aire.fuentes.texto, fontWeight: 700, fontSize: 22, letterSpacing: "0.16em", color: "rgba(255,255,255,0.85)", textTransform: "uppercase" }}>{rotulo}</span> : null}
          <span style={{ fontFamily: aire.fuentes.cursiva, fontStyle: "italic", fontSize: 76, color: "#FFFFFF", lineHeight: 1 }}>{centro}</span>
        </div>
        {fila(abajo, yB, fB)}
        {pie ? (
          <div style={{ position: "absolute", top: yB + 150, left: ZONA_SEGURA.lados, right: ZONA_SEGURA.lados, textAlign: "center", fontFamily: aire.fuentes.cursiva, fontStyle: "italic", fontSize: 44, color: aire.tintaSuave, ...aparecer(frame, fB + 18, 12) }}>{pie}</div>
        ) : null}
      </div>
    </Pagina>
  );
};

/** Foto en tarjeta redondeada sobre la página clara (en vez de foto a pantalla completa). */
export const ImagenAire: React.FC<{ src: string }> = ({ src }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const z = interpolate(frame, [0, durationInFrames], [1.0, 1.08]);
  return (
    <Pagina>
      <div style={{ position: "absolute", top: AIRE.contenidoY, left: ZONA_SEGURA.lados, right: ZONA_SEGURA.lados, height: 880, borderRadius: aire.radio, overflow: "hidden", boxShadow: aire.sombra, ...aparecer(frame, 0, 14) }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})` }} />
      </div>
    </Pagina>
  );
};

/** Video chico en marco blanco redondeado (picture in picture), entra con salto suave. */
export const PipAire: React.FC<{ src: string; silenciar?: boolean; posicion?: "arriba-derecha" | "arriba-izquierda" }> = ({ src, silenciar = true, posicion }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = avance(frame, 0, 10);
  const s = interpolate(frame, [durationInFrames - 6, durationInFrames], [0, 1], clamp);
  return (
    <div
      style={{
        position: "absolute",
        top: AIRE.contenidoY - 40,
        ...(posicion === "arriba-izquierda" ? { left: ZONA_SEGURA.lados } : { right: ZONA_SEGURA.lados }),
        width: "36%",
        aspectRatio: "9 / 16",
        borderRadius: aire.radio,
        border: "8px solid #FFFFFF",
        boxShadow: aire.sombra,
        overflow: "hidden",
        opacity: p * (1 - s),
        transform: `scale(${0.82 + 0.18 * p}) rotate(${(1 - p) * 4}deg)`,
        filter: `blur(${(1 - p) * 8}px)`,
      }}
    >
      <OffthreadVideo src={staticFile(src)} muted={silenciar} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    </div>
  );
};

/** Cierre: tarjeta de vidrio abajo con la marca; la cara sigue visible y los títulos siguen arriba. */
export const CierreAire: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: ZONA_SEGURA.lados, right: ZONA_SEGURA.lados, bottom: ZONA_SEGURA.abajo, ...vidrio, background: "rgba(255,247,236,0.9)", padding: "34px 30px", textAlign: "center", ...aparecer(frame, 0, 14) }}>
        <Chip texto="Sígueme" />
        <div style={{ fontFamily: aire.fuentes.texto, fontWeight: 600, fontSize: 60, letterSpacing: "-0.035em", color: aire.tinta, marginTop: 18 }}>
          {marca.nombre}
          <Punto tam={14} p={avance(frame, 12, 8)} />
        </div>
        <div style={{ fontFamily: aire.fuentes.cursiva, fontStyle: "italic", fontSize: 40, color: aire.acento, marginTop: 6 }}>{marca.frase}</div>
      </div>
    </AbsoluteFill>
  );
};
