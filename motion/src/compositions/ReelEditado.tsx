// Composición maestra. El agente editor-video NO escribe código nuevo por cada video:
// genera un props.json (la "línea de tiempo") y renderiza esta composición con él.
//   npx remotion render ReelEditado out/video.mp4 --props=../proyectos/<id>/props.json
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";
import type { Caption } from "@remotion/captions";
import { marca, FORMATOS, FPS } from "../marca";
import { Subtitulos } from "../components/Subtitulos";
import { TituloGancho, LowerThird, DatoClave, CierreCTA } from "../components/Graficos";

type Base = { desde: number; hasta: number }; // segundos sobre la línea de tiempo final

export type Overlay =
  | (Base & { tipo: "gancho"; texto: string; resaltar?: string })
  | (Base & { tipo: "lowerThird"; nombre?: string; rol?: string })
  | (Base & { tipo: "dato"; valor: number; prefijo?: string; sufijo?: string; etiqueta: string; tono?: "acento" | "positivo" | "alerta"; fondoSolido?: boolean })
  | (Base & { tipo: "imagen"; src: string; pantallaCompleta?: boolean })
  | (Base & { tipo: "broll"; src: string; silenciar?: boolean });

export type ReelProps = {
  formato: keyof typeof FORMATOS;
  /** ruta dentro de motion/public/ (ej. "proyectos/2026-12-10_ia-prospectos/corte.mp4"); null = fondo de marca */
  video: string | null;
  duracionSegundos: number;
  captions: Caption[];
  /** palabras clave del PLAN.md que se resaltan en Electric Gold dentro del subtítulo */
  palabrasClave?: string[];
  overlays: Overlay[];
  musica?: { src: string; volumen?: number } | null;
  cta?: { texto: string; segundos: number } | null;
  /** zoom lento sobre el video base para dar ritmo a tomas estáticas */
  zoomSuave?: boolean;
};

const s = (seg: number, fps: number) => Math.round(seg * fps);

const KenBurns: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const z = interpolate(frame, [0, durationInFrames], [1.0, 1.08]);
  return <AbsoluteFill style={{ transform: `scale(${z})` }}>{children}</AbsoluteFill>;
};

const RenderOverlay: React.FC<{ o: Overlay }> = ({ o }) => {
  switch (o.tipo) {
    case "gancho":
      return <TituloGancho texto={o.texto} resaltar={o.resaltar} />;
    case "lowerThird":
      return <LowerThird nombre={o.nombre} rol={o.rol} />;
    case "dato":
      return <DatoClave {...o} />;
    case "imagen":
      return o.pantallaCompleta ? (
        <KenBurns>
          <Img src={staticFile(o.src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </KenBurns>
      ) : (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: marca.zonaSegura.lados }}>
          <Img src={staticFile(o.src)} style={{ maxWidth: "100%", maxHeight: "55%", borderRadius: marca.radio, boxShadow: `0 20px 60px ${marca.colores.sombra}` }} />
        </AbsoluteFill>
      );
    case "broll":
      return (
        <KenBurns>
          <OffthreadVideo src={staticFile(o.src)} muted={o.silenciar ?? true} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </KenBurns>
      );
  }
};

export const ReelEditado: React.FC<ReelProps> = ({ video, captions, palabrasClave, overlays, musica, cta, zoomSuave = true, duracionSegundos }) => {
  const { fps } = useVideoConfig();
  const finCta = cta ? duracionSegundos : 0;
  const base = video ? (
    <OffthreadVideo src={staticFile(video)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  ) : null;

  return (
    <AbsoluteFill style={{ background: marca.colores.fondo }}>
      {base ? zoomSuave ? <KenBurns>{base}</KenBurns> : base : null}

      {overlays.map((o, i) => (
        <Sequence key={i} from={s(o.desde, fps)} durationInFrames={Math.max(1, s(o.hasta - o.desde, fps))}>
          <RenderOverlay o={o} />
        </Sequence>
      ))}

      <Subtitulos captions={captions} palabrasClave={palabrasClave} />

      {cta ? (
        <Sequence from={s(finCta, fps)} durationInFrames={s(cta.segundos, fps)}>
          <CierreCTA cta={cta.texto} />
        </Sequence>
      ) : null}

      {musica ? <Audio src={staticFile(musica.src)} volume={musica.volumen ?? 0.12} /> : null}
    </AbsoluteFill>
  );
};

export const calcularMetadataReel: CalculateMetadataFunction<ReelProps> = ({ props }) => ({
  ...FORMATOS[props.formato],
  fps: FPS,
  durationInFrames: Math.max(1, Math.round((props.duracionSegundos + (props.cta?.segundos ?? 0)) * FPS)),
});

// Datos de ejemplo para previsualizar en Remotion Studio sin video real.
export const ejemploReel: ReelProps = {
  formato: "vertical",
  video: null,
  duracionSegundos: 9,
  zoomSuave: false,
  palabrasClave: ["subtítulos"],
  overlays: [
    { tipo: "gancho", desde: 0, hasta: 2.5, texto: "Así uso la IA para no perder prospectos", resaltar: "IA" },
    { tipo: "lowerThird", desde: 2.6, hasta: 5.5 },
    { tipo: "dato", desde: 5.6, hasta: 9, valor: 3, sufijo: " de 10", etiqueta: "prospectos se pierden por no dar seguimiento [EJEMPLO — no es dato real]", tono: "alerta", fondoSolido: true },
  ],
  captions: [
    { text: "Esto", startMs: 0, endMs: 300, timestampMs: 150, confidence: 1 },
    { text: " es", startMs: 300, endMs: 500, timestampMs: 400, confidence: 1 },
    { text: " un", startMs: 500, endMs: 650, timestampMs: 575, confidence: 1 },
    { text: " ejemplo", startMs: 650, endMs: 1200, timestampMs: 900, confidence: 1 },
    { text: " de", startMs: 1300, endMs: 1450, timestampMs: 1375, confidence: 1 },
    { text: " subtítulos", startMs: 1450, endMs: 2100, timestampMs: 1800, confidence: 1 },
  ],
  cta: { texto: "Sígueme para más herramientas", segundos: 2.5 },
};
