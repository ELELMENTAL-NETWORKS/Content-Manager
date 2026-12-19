// Composición maestra. El agente editor-video NO escribe código nuevo por cada video:
// genera un props.json (la "línea de tiempo") y renderiza esta composición con él.
//   npx remotion render ReelEditado out/video.mp4 --props=../proyectos/<id>/props.json
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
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
import { TituloGancho, LowerThird, DatoClave, CierreCTA, ListaPasos, type ItemLista } from "../components/Graficos";

import type { Compilado, Overlay } from "../receta/receta";
import { compilar, esReceta, type Receta } from "../receta/receta";
import { VideoPorTramos } from "../components/VideoPorTramos";
import { ReelAire } from "./ReelAire";

export type { Overlay } from "../receta/receta";
/** Un empujón de escala en una ventana de tiempo; antes de "desde" vale "de", después de "hasta" se queda en "a". */
export type Zoom = { desde: number; hasta: number; de: number; a: number };

/**
 * Props de la maestra = salida compilada de una receta (receta/receta.ts).
 * Modo viejo (aún soportado): un props.json con `video` ya cortado y tiempos de la línea final, sin `tramos`.
 * Modo receta: `tramos` presente → el video base se arma por tramos directo desde la copia ligera (sin ffmpeg).
 */
export type ReelProps = Compilado;

const s = (seg: number, fps: number) => Math.round(seg * fps);

const KenBurns: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const z = interpolate(frame, [0, durationInFrames], [1.0, 1.08]);
  return <AbsoluteFill style={{ transform: `scale(${z})` }}>{children}</AbsoluteFill>;
};

/** Zooms dirigidos (Fase 2 del plan): fuera de cualquier ventana vale 1; dentro, interpola de->a con ease-out;
 * después de "hasta" se queda en "a" (el acercamiento se sostiene hasta el siguiente corte/gráfico). */
const ZoomDirigido: React.FC<{ children: React.ReactNode; zooms: Zoom[] }> = ({ children, zooms }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  let z = 1;
  for (const w of zooms) {
    if (t < w.desde) continue;
    if (t <= w.hasta) {
      z = interpolate(t, [w.desde, w.hasta], [w.de, w.a], { easing: Easing.out(Easing.cubic), extrapolateRight: "clamp" });
    } else {
      z = w.a;
    }
  }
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
      return o.pantallaCompleta === false ? (
        <div
          style={{
            position: "absolute",
            top: marca.zonaSegura.arriba,
            ...(o.posicion === "arriba-izquierda" ? { left: marca.zonaSegura.lados } : { right: marca.zonaSegura.lados }),
            width: "34%",
            aspectRatio: "9 / 16",
            border: `3px solid ${marca.colores.acentoRelleno}`,
            boxShadow: `0 20px 60px ${marca.colores.sombra}`,
            overflow: "hidden",
          }}
        >
          <OffthreadVideo src={staticFile(o.src)} muted={o.silenciar ?? true} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </div>
      ) : (
        <KenBurns>
          <OffthreadVideo src={staticFile(o.src)} muted={o.silenciar ?? true} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </KenBurns>
      );
    case "lista":
      return <ListaPasos items={o.items} apariciones={o.apariciones} titulo={o.titulo} />;
  }
};

/** Elige el juego de plantillas según el estilo de la receta (lo ya entregado sigue en Retícula). */
export const ReelEditado: React.FC<ReelProps> = (props) => (props.estilo === "aire" ? <ReelAire {...props} /> : <ReelReticula {...props} />);

const ReelReticula: React.FC<ReelProps> = ({ video, tramos, fundidoCorteMs, captions, palabrasClave, overlays, musica, sfx, cta, zoomSuave = true, zooms, cortes, ocultarSubtitulo, fundidoFinal, duracionSegundos }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const finCta = cta ? duracionSegundos : 0;
  const framesFundido = fundidoFinal ? Math.round(fundidoFinal * fps) : 0;
  const opacidadFundido = framesFundido > 0 ? interpolate(frame, [durationInFrames - framesFundido, durationInFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const base = video ? (
    tramos && tramos.length > 0 ? (
      <VideoPorTramos src={video} tramos={tramos} fundidoMs={fundidoCorteMs ?? 30} />
    ) : (
      <OffthreadVideo src={staticFile(video)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    )
  ) : null;

  return (
    <AbsoluteFill style={{ background: marca.colores.fondo }}>
      {base ? (
        zooms && zooms.length > 0 ? (
          <ZoomDirigido zooms={zooms}>{base}</ZoomDirigido>
        ) : zoomSuave ? (
          <KenBurns>{base}</KenBurns>
        ) : (
          base
        )
      ) : null}

      {overlays.map((o, i) => (
        <Sequence key={i} from={s(o.desde, fps)} durationInFrames={Math.max(1, s(o.hasta - o.desde, fps))}>
          <RenderOverlay o={o} />
        </Sequence>
      ))}

      <Subtitulos captions={captions} palabrasClave={palabrasClave} cortes={cortes} ocultar={ocultarSubtitulo} />

      {cta ? (
        <Sequence from={s(finCta, fps)} durationInFrames={s(cta.segundos, fps)}>
          <CierreCTA cta={cta.texto} />
        </Sequence>
      ) : null}

      {sfx?.map((e, i) => (
        <Sequence key={i} from={s(e.desde, fps)}>
          <Audio src={staticFile(e.src)} volume={e.volumen ?? 0.5} />
        </Sequence>
      ))}

      {musica ? <Audio src={staticFile(musica.src)} volume={musica.volumen ?? 0.12} /> : null}

      {framesFundido > 0 ? (
        <AbsoluteFill style={{ background: marca.colores.fondo, opacity: opacidadFundido, pointerEvents: "none" }} />
      ) : null}
    </AbsoluteFill>
  );
};

export const calcularMetadataReel: CalculateMetadataFunction<ReelProps> = ({ props }) => ({
  ...FORMATOS[props.formato],
  fps: FPS,
  durationInFrames: Math.max(1, Math.round((props.duracionSegundos + (props.cta?.segundos ?? 0)) * FPS)),
});

/** Composición ReelReceta: recibe la receta (edicion.json) tal cual y la compila aquí mismo. */
export const calcularMetadataReceta: CalculateMetadataFunction<ReelProps> = ({ props }) => {
  const compilado = esReceta(props) ? compilar(props as unknown as Receta).props : props;
  return {
    ...FORMATOS[compilado.formato],
    fps: FPS,
    durationInFrames: Math.max(1, Math.round((compilado.duracionSegundos + (compilado.cta?.segundos ?? 0)) * FPS)),
    props: compilado,
  };
};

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
