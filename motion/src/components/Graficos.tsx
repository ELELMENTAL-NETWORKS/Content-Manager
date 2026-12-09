import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { marca } from "../marca";

const useEntrada = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const entra = spring({ frame: frame - delay, fps, config: { damping: 14, mass: 0.6 } });
  const sale = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return { entra, sale };
};

/** Gancho de los primeros 1-3 s: frase grande arriba, palabra clave resaltada. */
export const TituloGancho: React.FC<{ texto: string; resaltar?: string }> = ({ texto, resaltar }) => {
  const { entra, sale } = useEntrada();
  const partes = resaltar ? texto.split(resaltar) : [texto];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: marca.zonaSegura.arriba }}>
      <div
        style={{
          opacity: sale,
          transform: `translateY(${interpolate(entra, [0, 1], [-60, 0])}px) scale(${interpolate(entra, [0, 1], [0.9, 1])})`,
          background: marca.colores.fondo,
          color: marca.colores.texto,
          fontFamily: marca.fuentes.titulo,
          fontWeight: marca.peso.titulo,
          fontSize: 68,
          lineHeight: 1.1,
          textTransform: marca.titulosMayus ? "uppercase" : "none",
          textAlign: "center",
          padding: "28px 40px",
          margin: `0 ${marca.zonaSegura.lados}px`,
          borderRadius: marca.radio,
          borderBottom: `8px solid ${marca.colores.acento}`,
        }}
      >
        {partes[0]}
        {resaltar && partes.length > 1 ? (
          <>
            <span style={{ color: marca.colores.acento }}>{resaltar}</span>
            {partes.slice(1).join(resaltar)}
          </>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Nombre + rol, abajo a la izquierda. */
export const LowerThird: React.FC<{ nombre?: string; rol?: string }> = ({
  nombre = marca.firma,
  rol = marca.nombre,
}) => {
  const { entra, sale } = useEntrada();
  const ancho = interpolate(entra, [0, 1], [0, 1]);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: `0 ${marca.zonaSegura.lados}px ${marca.zonaSegura.abajo + 120}px` }}>
      <div style={{ opacity: sale, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ height: 8, width: 140 * ancho, background: marca.colores.acentoRelleno, borderRadius: marca.radio }} />
        <div style={{ fontFamily: marca.fuentes.titulo, fontWeight: marca.peso.titulo, fontSize: 64, color: marca.colores.texto, textShadow: `0 4px 20px ${marca.colores.sombra}`, clipPath: `inset(0 ${100 - ancho * 100}% 0 0)` }}>
          {nombre}
        </div>
        <div style={{ fontFamily: marca.fuentes.cuerpo, fontWeight: 600, fontSize: 38, color: marca.colores.textoSuave, opacity: entra }}>
          {rol}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Cifra grande que cuenta hacia arriba + etiqueta. Para "Capital con criterio". */
export const DatoClave: React.FC<{
  valor: number;
  prefijo?: string;
  sufijo?: string;
  etiqueta: string;
  tono?: "acento" | "positivo" | "alerta";
  fondoSolido?: boolean;
}> = ({ valor, prefijo = "", sufijo = "", etiqueta, tono = "acento", fondoSolido = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { entra, sale } = useEntrada();
  const progreso = spring({ frame, fps, config: { damping: 30 }, durationInFrames: 30 });
  const color = tono === "positivo" ? marca.colores.metodo : tono === "alerta" ? marca.colores.semantico : marca.colores.acento;
  const numero = Math.round(valor * progreso).toLocaleString("es-MX");
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        background: fondoSolido ? marca.colores.fondo : `linear-gradient(transparent, ${marca.colores.sombra}, transparent)`,
        opacity: sale,
      }}
    >
      <div style={{ transform: `scale(${interpolate(entra, [0, 1], [0.6, 1])})`, textAlign: "center" }}>
        <div style={{ fontFamily: marca.fuentes.datos, fontWeight: marca.peso.datos, fontSize: 200, color, lineHeight: 1, letterSpacing: -4 }}>
          {prefijo}
          {numero}
          {sufijo}
        </div>
        <div style={{ fontFamily: marca.fuentes.cuerpo, fontWeight: 600, fontSize: 48, color: marca.colores.texto, marginTop: 24, padding: `0 ${marca.zonaSegura.lados}px` }}>
          {etiqueta}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Cierre con llamada a la acción y la frase de marca. */
export const CierreCTA: React.FC<{ cta: string }> = ({ cta }) => {
  const { entra } = useEntrada();
  return (
    <AbsoluteFill style={{ background: marca.colores.fondo, justifyContent: "center", alignItems: "center", padding: marca.zonaSegura.lados }}>
      <div style={{ textAlign: "center", opacity: entra, transform: `translateY(${interpolate(entra, [0, 1], [40, 0])}px)` }}>
        <div style={{ fontFamily: marca.fuentes.titulo, fontWeight: marca.peso.titulo, fontSize: 84, color: marca.colores.texto, lineHeight: 1.1 }}>{cta}</div>
        <div style={{ height: 6, width: 160, background: marca.colores.acentoRelleno, margin: "40px auto", borderRadius: marca.radio }} />
        <div style={{ fontFamily: marca.fuentes.marca, fontWeight: 700, fontSize: 60, color: marca.colores.oro, lineHeight: 1.1 }}>{marca.nombre}</div>
        <div style={{ fontFamily: marca.fuentes.marca, fontWeight: 700, fontSize: 40, color: marca.colores.metodo, marginTop: 12, maxWidth: 760, marginLeft: "auto", marginRight: "auto" }}>{marca.frase}</div>
      </div>
    </AbsoluteFill>
  );
};
