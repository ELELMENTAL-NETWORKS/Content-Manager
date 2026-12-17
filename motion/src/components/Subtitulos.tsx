// Subtítulos de Eric (perfil 2026-12-08): frase completa, mayúsculas y minúsculas, sobria.
// Sin karaoke palabra a palabra: solo se resaltan las palabras clave que marca el plan (`palabrasClave`).
import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import { marca } from "../marca";

type Props = {
  captions: Caption[];
  /** palabras (sin acentos ni mayúsculas importan) que van en color Acento */
  palabrasClave?: string[];
  /** ms en que se agrupan palabras en una misma línea; ~2 s = frase corta completa */
  agruparMs?: number;
  /** posición vertical del centro de la línea (0 = arriba, 1 = abajo) */
  posicion?: number;
  /**
   * Segundos de las costuras de corte (Fase 1). Dos palabras que quedaron pegadas por un corte
   * pueden caer en la misma página de @remotion/captions aunque pertenezcan a frases distintas
   * (el hueco real entre ellas era mucho mayor antes de cortar); esto fuerza el salto de línea ahí.
   */
  cortes?: number[];
  /** ventanas (segundos, linea de tiempo final) donde se oculta el subtitulo porque choca con texto propio
   * de un grafico/overlay en pantalla (p. ej. un lowerThird en la misma franja vertical). */
  ocultar?: { desde: number; hasta: number }[];
};

type Pagina = { startMs: number; durationMs: number; tokens: { text: string; fromMs: number; toMs: number }[] };

/** Divide cualquier página cuyo rango de palabras cruce una costura de corte, para no mezclar dos frases. */
const partirEnCortes = (pages: Pagina[], cortesMs: number[]): Pagina[] => {
  if (cortesMs.length === 0) return pages;
  const out: Pagina[] = [];
  for (const page of pages) {
    let actuales = page.tokens;
    let corteActual: { text: string; fromMs: number; toMs: number }[] = [];
    for (const t of actuales) {
      // Nunca partir a media palabra: Whisper divide palabras en trozos ("intel"+"igen"+"cia") y solo
      // el primero empieza con espacio. Partir antes de un trozo dejó "igencia artificial" en el render v2 (Gemini, 2026-12-16).
      const iniciaPalabra = t.text.startsWith(" ") || corteActual.length === 0;
      const cruza = iniciaPalabra && cortesMs.some((c) => c * 1000 > (corteActual[0]?.fromMs ?? t.fromMs) && c * 1000 <= t.fromMs);
      if (cruza && corteActual.length > 0) {
        const s = corteActual[0].fromMs;
        const e = corteActual[corteActual.length - 1].toMs;
        out.push({ startMs: s, durationMs: e - s, tokens: corteActual });
        corteActual = [];
      }
      corteActual.push(t);
    }
    if (corteActual.length > 0) {
      const s = corteActual[0].fromMs;
      const e = corteActual[corteActual.length - 1].toMs;
      out.push({ startMs: s, durationMs: e - s, tokens: corteActual });
    }
  }
  return out;
};

const normalizar = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ]/g, "");

const Linea: React.FC<{ tokens: { text: string }[]; clave: Set<string> }> = ({ tokens, clave }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entrada = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 5 });

  return (
    <div
      style={{
        opacity: entrada,
        transform: `translateY(${interpolate(entrada, [0, 1], [12, 0])}px)`,
        fontFamily: marca.fuentes.cuerpo,
        fontWeight: marca.peso.subtitulos,
        fontSize: 58,
        lineHeight: 1.2,
        textAlign: "center",
        textTransform: marca.subtitulosMayus ? "uppercase" : "none",
        color: marca.colores.texto,
        WebkitTextStroke: `8px ${marca.colores.sombra}`,
        paintOrder: "stroke",
        padding: `0 ${marca.zonaSegura.lados}px`,
        whiteSpace: "pre-wrap",
      }}
    >
      {tokens.map((t, i) => {
        const esClave = clave.has(normalizar(t.text));
        return (
          <span key={i} style={{ color: esClave ? marca.colores.acento : marca.colores.texto }}>
            {t.text}
          </span>
        );
      })}
    </div>
  );
};

export const Subtitulos: React.FC<Props> = ({ captions, palabrasClave = [], agruparMs = 2000, posicion = 0.7, cortes = [], ocultar = [] }) => {
  const { fps, height } = useVideoConfig();
  const pages = useMemo(() => {
    const { pages: crudas } = createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: agruparMs });
    return partirEnCortes(crudas as Pagina[], cortes);
  }, [captions, agruparMs, cortes]);
  const clave = useMemo(() => new Set(palabrasClave.map(normalizar)), [palabrasClave]);

  return (
    <AbsoluteFill>
      {pages.map((page, i) => {
        const fin = Math.min(pages[i + 1]?.startMs ?? Infinity, page.startMs + page.durationMs + 400);
        // Tramos visibles de la página: su duración menos las ventanas de ocultarSubtitulo
        // (una página que empezó antes de la ventana también se apaga dentro de ella).
        let visibles: [number, number][] = [[page.startMs / 1000, fin / 1000]];
        for (const v of ocultar) {
          visibles = visibles.flatMap(([a, b]): [number, number][] => {
            if (v.hasta <= a || v.desde >= b) return [[a, b]];
            const resto: [number, number][] = [];
            if (v.desde > a) resto.push([a, v.desde]);
            if (v.hasta < b) resto.push([v.hasta, b]);
            return resto;
          });
        }
        return visibles.map(([a, b], j) => {
          const from = Math.round(a * fps);
          const dur = Math.round(b * fps) - from;
          if (dur < 1) return null;
          return (
            <Sequence key={`${i}-${j}`} from={from} durationInFrames={dur} layout="none">
              <AbsoluteFill style={{ top: height * posicion - 70, height: "auto" }}>
                <Linea tokens={page.tokens} clave={clave} />
              </AbsoluteFill>
            </Sequence>
          );
        });
      })}
    </AbsoluteFill>
  );
};
