import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useVideoConfig } from "remotion";
import type { TramoCompilado } from "../receta/receta";

/** Video base armado por tramos del original: cada tramo es un <Sequence> que lee la copia ligera desde su punto.
 * Sin archivos intermedios: un cambio de corte es cambiar un número en la receta. Fundido corto de audio en cada costura. */
export const VideoPorTramos: React.FC<{ src: string; tramos: TramoCompilado[]; fundidoMs: number }> = ({ src, tramos, fundidoMs }) => {
  const { fps } = useVideoConfig();
  const fFade = Math.max(1, Math.round((fundidoMs / 1000) * fps));
  return (
    <AbsoluteFill>
      {tramos.map((t, i) => {
        const from = Math.round(t.salidaDesde * fps);
        const to = Math.round(t.salidaHasta * fps);
        const dur = Math.max(1, to - from);
        return (
          <Sequence key={i} from={from} durationInFrames={dur} layout="none">
            <OffthreadVideo
              src={staticFile(src)}
              trimBefore={Math.round(t.fuenteDesde * fps)}
              playbackRate={t.velocidad}
              volume={(f) => interpolate(f, [0, fFade, dur - fFade, dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
              style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

