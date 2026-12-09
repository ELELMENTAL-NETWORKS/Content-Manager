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

export const Subtitulos: React.FC<Props> = ({ captions, palabrasClave = [], agruparMs = 2000, posicion = 0.7 }) => {
  const { fps, height } = useVideoConfig();
  const { pages } = useMemo(
    () => createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: agruparMs }),
    [captions, agruparMs],
  );
  const clave = useMemo(() => new Set(palabrasClave.map(normalizar)), [palabrasClave]);

  return (
    <AbsoluteFill>
      {pages.map((page, i) => {
        const fin = Math.min(pages[i + 1]?.startMs ?? Infinity, page.startMs + page.durationMs + 400);
        const from = Math.round((page.startMs / 1000) * fps);
        const dur = Math.max(1, Math.round(((fin - page.startMs) / 1000) * fps));
        return (
          <Sequence key={i} from={from} durationInFrames={dur} layout="none">
            <AbsoluteFill style={{ top: height * posicion - 70, height: "auto" }}>
              <Linea tokens={page.tokens} clave={clave} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
