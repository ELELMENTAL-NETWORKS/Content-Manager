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
        {rol ? (
          <div style={{ fontFamily: marca.fuentes.cuerpo, fontWeight: 600, fontSize: 38, color: marca.colores.textoSuave, opacity: entra }}>
            {rol}
          </div>
        ) : null}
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

/** Cierre con llamada a la acción y la frase de marca: texto superpuesto sobre la cara (sin fondo negro
 * a pantalla completa, nota de Eric 2026-12-15) — scrim suave solo detrás del texto, abajo. */
export const CierreCTA: React.FC<{ cta: string }> = ({ cta }) => {
  const { entra } = useEntrada();
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", padding: `0 ${marca.zonaSegura.lados}px ${marca.zonaSegura.abajo}px` }}>
      <div
        style={{
          textAlign: "center",
          opacity: entra,
          transform: `translateY(${interpolate(entra, [0, 1], [40, 0])}px)`,
          background: "linear-gradient(0deg, rgba(30,30,30,0.92) 0%, rgba(30,30,30,0.78) 55%, rgba(30,30,30,0) 100%)",
          padding: "48px 28px 24px",
          borderRadius: marca.radio,
          width: "100%",
        }}
      >
        <div style={{ fontFamily: marca.fuentes.titulo, fontWeight: marca.peso.titulo, fontSize: 64, color: marca.colores.texto, lineHeight: 1.15, textShadow: `0 4px 20px ${marca.colores.sombra}` }}>{cta}</div>
        <div style={{ height: 6, width: 140, background: marca.colores.acentoRelleno, margin: "28px auto", borderRadius: marca.radio }} />
        <div style={{ fontFamily: marca.fuentes.marca, fontWeight: 700, fontSize: 44, color: marca.colores.oro, lineHeight: 1.1 }}>{marca.nombre}</div>
        <div style={{ fontFamily: marca.fuentes.marca, fontWeight: 700, fontSize: 28, color: marca.colores.metodo, marginTop: 10, maxWidth: 760, marginLeft: "auto", marginRight: "auto" }}>{marca.frase}</div>
      </div>
    </AbsoluteFill>
  );
};

/** Fondo de retícula tenue sobre Carbon (líneas finas, módulos). Reutilizable por cualquier plantilla "hoja". */
const FondoReticula: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: marca.colores.fondo,
      backgroundImage:
        "linear-gradient(rgba(255,247,236,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,247,236,0.05) 1px, transparent 1px)",
      backgroundSize: "90px 90px",
    }}
  />
);

export type ItemLista = { texto: string; numero?: string };

/**
 * "Lista/pasos" (aprobada 2026-12-15): marco modular Retícula + rótulo en mono, sin ícono por rol.
 * Misma plantilla para listas simples (roles) y para métodos numerados (pasos). Los ítems se acumulan
 * (cascada): cada uno entra en su momento y se queda en pantalla. El último ítem dispara un leve "zoom out"
 * del marco completo para revelar la lista entera junta (sustituye un zoom de cámara aparte).
 */
export const ListaPasos: React.FC<{ items: ItemLista[]; apariciones: number[]; titulo?: string }> = ({
  items,
  apariciones,
  titulo,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ultimo = apariciones[apariciones.length - 1] ?? 0;
  const revelado = spring({ frame: frame - Math.round(ultimo * fps), fps, config: { damping: 200 }, durationInFrames: 18 });
  const marcoEscala = interpolate(revelado, [0, 1], [1, 0.94]);

  return (
    <AbsoluteFill>
      <FondoReticula />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: `0 ${marca.zonaSegura.lados}px` }}>
        <div style={{ width: "100%", transform: `scale(${marcoEscala})`, display: "flex", flexDirection: "column", gap: 18 }}>
          {titulo ? (
            <div
              style={{
                fontFamily: marca.fuentes.datos,
                fontSize: 28,
                fontWeight: 700,
                letterSpacing: 4,
                color: marca.colores.metodo,
                marginBottom: 8,
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <span style={{ display: "inline-block", width: 16, height: 16, background: marca.colores.acentoRelleno }} />
              {titulo}
            </div>
          ) : null}
          {items.map((it, i) => {
            const delay = Math.round((apariciones[i] ?? 0) * fps);
            const p = spring({ frame: frame - delay, fps, config: { damping: 200 }, durationInFrames: 14 });
            const visible = frame >= delay;
            return (
              <div
                key={i}
                style={{
                  display: visible ? "flex" : "none",
                  alignItems: "center",
                  gap: 24,
                  border: "2px solid rgba(255,247,236,0.25)",
                  background: marca.colores.tarjeta,
                  padding: "26px 32px",
                  opacity: p,
                  transform: `translateX(${(1 - p) * -50}px)`,
                }}
              >
                {it.numero ? (
                  <span
                    style={{
                      fontFamily: marca.fuentes.datos,
                      fontSize: 34,
                      fontWeight: 700,
                      color: marca.colores.sobreAcento,
                      background: marca.colores.acentoRelleno,
                      width: 48,
                      height: 48,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {it.numero}
                  </span>
                ) : (
                  <span style={{ display: "inline-block", width: 16, height: 16, background: marca.colores.acentoRelleno, flexShrink: 0 }} />
                )}
                <span
                  style={{
                    fontFamily: marca.fuentes.datos,
                    fontSize: 36,
                    fontWeight: 700,
                    letterSpacing: 2,
                    color: marca.colores.texto,
                    textTransform: "uppercase",
                  }}
                >
                  {it.texto}
                </span>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
