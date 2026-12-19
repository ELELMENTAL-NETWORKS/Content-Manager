// Composición del estilo "aire" (Eric, 2026-12-18). La elige ReelEditado cuando la receta dice "estilo": "aire".
// Mismo motor de receta (tramos, anclas a palabras, SFX); cambian las plantillas y la cámara:
// - cámara: acercamiento rápido alterno en cada costura de corte (plano normal ↔ cerrado) con un destello de desenfoque
// - títulos arriba palabra por palabra (también sobre las páginas), páginas claras, tarjetas de vidrio
import React from "react";
import { AbsoluteFill, Audio, Easing, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { aire } from "../marca";
import { AIRE } from "../receta/medidas";
import type { Compilado, Overlay, TramoCompilado } from "../receta/receta";
import { VideoPorTramos } from "../components/VideoPorTramos";
import { CierreAire, DiagramaAire, GanchoAire, ImagenAire, ListaAire, PipAire, TitulosAire, VentanaAire, Pagina } from "../plantillas/aire/Aire";
import { Grano, IconoAire, PantallaAire, TarjetaAire, TexturasCtx } from "../plantillas/aire/AireV2";

const s = (seg: number, fps: number) => Math.round(seg * fps);

/** Acercamiento alterno por tramo + zooms dirigidos de la receta + destello de desenfoque de 4 cuadros en cada costura. */
const CamaraAire: React.FC<{ children: React.ReactNode; tramos: TramoCompilado[]; zooms: Compilado["zooms"] }> = ({ children, tramos, zooms = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const i = Math.max(0, tramos.findIndex((x) => t >= x.salidaDesde && t < x.salidaHasta));
  const punch = i % 2 === 1 ? AIRE.punchIn : 1;
  let z = 1;
  for (const w of zooms) {
    if (t < w.desde) continue;
    z = t <= w.hasta ? interpolate(t, [w.desde, w.hasta], [w.de, w.a], { easing: Easing.out(Easing.cubic), extrapolateRight: "clamp" }) : w.a;
  }
  const inicioTramo = tramos[i]?.salidaDesde ?? 0;
  const f0 = frame - Math.round(inicioTramo * fps);
  const blur = i > 0 ? interpolate(f0, [0, 4], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  return <AbsoluteFill style={{ transform: `scale(${punch * z})`, transformOrigin: "50% 38%", filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>{children}</AbsoluteFill>;
};

const RenderAire: React.FC<{ o: Overlay }> = ({ o }) => {
  switch (o.tipo) {
    case "gancho":
      return <GanchoAire texto={o.texto} resaltar={o.resaltar} />;
    case "lista":
      return <ListaAire items={o.items} apariciones={o.apariciones} titulo={o.titulo} />;
    case "ventana":
      return <VentanaAire titulo={o.titulo} ruta={o.ruta} icono={o.icono} filas={o.filas} apariciones={o.apariciones} resaltar={o.resaltar} />;
    case "diagrama":
      return <DiagramaAire centro={o.centro} rotulo={o.rotulo} arriba={o.arriba} abajo={o.abajo} apariciones={o.apariciones} pie={o.pie} />;
    case "imagen":
      return <ImagenAire src={o.src} />;
    case "tarjeta":
      return (
        <Pagina>
          <TarjetaAire {...o} />
        </Pagina>
      );
    case "pantalla":
      return (
        <Pagina>
          <PantallaAire {...o} />
        </Pagina>
      );
    case "icono":
      return (
        <Pagina>
          <IconoAire src={o.src} rotulo={o.rotulo} />
        </Pagina>
      );
    case "broll":
      return o.pantallaCompleta === false ? (
        <PipAire src={o.src} silenciar={o.silenciar} posicion={o.posicion} />
      ) : (
        <Pagina>
          <OffthreadVideo src={staticFile(o.src)} muted={o.silenciar ?? true} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        </Pagina>
      );
    default:
      return null; // lowerThird y dato aún no tienen versión aire
  }
};

export const ReelAire: React.FC<Compilado> = ({ video, tramos = [], fundidoCorteMs, captions, palabrasClave, cursivas, texturas, overlays, musica, sfx, cta, zooms, cortes, ocultarSubtitulo, fundidoFinal, duracionSegundos }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const framesFundido = fundidoFinal ? Math.round(fundidoFinal * fps) : 0;
  const opacidadFundido = framesFundido > 0 ? interpolate(frame, [durationInFrames - framesFundido, durationInFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  return (
    <TexturasCtx.Provider value={texturas ?? {}}>
    <AbsoluteFill style={{ background: aire.fondo }}>
      {video ? (
        <CamaraAire tramos={tramos} zooms={zooms}>
          <VideoPorTramos src={video} tramos={tramos} fundidoMs={fundidoCorteMs ?? 30} />
        </CamaraAire>
      ) : null}
      {/* Bruma clara arriba: los títulos se leen sobre cualquier fondo y la toma gana el "aire" de la referencia */}
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(255,247,236,0.82) 0px, rgba(255,247,236,0.55) ${AIRE.tituloY + 140}px, rgba(255,247,236,0) ${AIRE.contenidoY + 60}px)` }} />


      {overlays.map((o, i) => (
        <Sequence key={i} from={s(o.desde, fps)} durationInFrames={Math.max(1, s(o.hasta - o.desde, fps))}>
          <RenderAire o={o} />
        </Sequence>
      ))}

      {cta ? (
        <Sequence from={s(duracionSegundos, fps)} durationInFrames={s(cta.segundos, fps)}>
          <CierreAire />
        </Sequence>
      ) : null}

      <TitulosAire captions={captions} palabrasClave={palabrasClave} cursivas={cursivas} cortes={cortes} ocultar={ocultarSubtitulo} />

      {sfx?.map((e, i) => (
        <Sequence key={i} from={s(e.desde, fps)}>
          <Audio src={staticFile(e.src)} volume={e.volumen ?? 0.5} />
        </Sequence>
      ))}
      {musica ? <Audio src={staticFile(musica.src)} volume={musica.volumen ?? 0.12} /> : null}
      <Grano />
      {framesFundido > 0 ? <AbsoluteFill style={{ background: aire.fondo, opacity: opacidadFundido }} /> : null}
    </AbsoluteFill>
    </TexturasCtx.Provider>
  );
};
