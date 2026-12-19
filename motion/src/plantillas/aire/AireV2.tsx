// Estilo "aire" v2 (Eric, 2026-12-18, tras ver la muestra 1): recursos reales y más movimiento.
// - TarjetaAire: tarjeta grande (etiqueta · título con remate en cursiva · detalle) con ícono Lottie o miniatura, y tarjetas fantasma detrás.
// - PantallaAire: grabación o captura REAL dentro de un navegador 3D que gira hacia el frente mientras la cámara empuja.
// - IconoAire: logo de la herramienta que se menciona (p. ej. Claude) entra con rebote, destello y partículas, y flota.
// - Texturas: video de fondo para las páginas (Envato) y grano de película encima de todo.
import React, { createContext, useContext, useEffect, useState } from "react";
import { AbsoluteFill, Easing, Img, Loop, Sequence, OffthreadVideo, cancelRender, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Lottie, type LottieAnimationData } from "@remotion/lottie";
import { aire } from "../../marca";
import { AIRE, ZONA_SEGURA } from "../../receta/medidas";
import type { DatosPantalla, DatosTarjeta, TexturasAire } from "../../receta/receta";

const ease = Easing.bezier(aire.curva[0], aire.curva[1], aire.curva[2], aire.curva[3]);
const rebote = Easing.out(Easing.back(1.7));
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const avance = (frame: number, inicio: number, dur: number, curva = ease) => interpolate(frame, [inicio, inicio + dur], [0, 1], { ...clamp, easing: curva });
const esVideo = (src: string) => /\.(mp4|mov|webm|m4v)$/i.test(src);

// ───────────────────────── Texturas (contexto global del reel) ─────────────────────────

export const TexturasCtx = createContext<TexturasAire>({});

/** Fondo de las páginas: el video de Envato (si la receta lo trae) con un velo claro para no pelear con el contenido. */
export const FondoVideo: React.FC<{ alterno: React.ReactNode }> = ({ alterno }) => {
  const { fondo } = useContext(TexturasCtx);
  if (!fondo) return <>{alterno}</>;
  return (
    <AbsoluteFill style={{ background: aire.fondo, overflow: "hidden" }}>
      <OffthreadVideo src={staticFile(fondo)} muted playbackRate={0.6} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.15)" }} />
      <AbsoluteFill style={{ background: "rgba(255,247,236,0.38)" }} />
    </AbsoluteFill>
  );
};

/** Grano de película encima de todo (en bucle), en modo "luz suave": da textura sin ensuciar. */
export const Grano: React.FC = () => {
  const { grano, granoOpacidad = 0.16, granoDuracion } = useContext(TexturasCtx);
  const { fps } = useVideoConfig();
  if (!grano) return null;
  const capa = <OffthreadVideo src={staticFile(grano)} muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
  return (
    <AbsoluteFill style={{ mixBlendMode: "soft-light", opacity: granoOpacidad, pointerEvents: "none" }}>
      {granoDuracion ? <Loop durationInFrames={Math.max(1, Math.floor(granoDuracion * fps) - 1)}>{capa}</Loop> : capa}
    </AbsoluteFill>
  );
};

// ───────────────────────── Lottie ─────────────────────────

/** Carga un Lottie JSON de public/ y lo reproduce en bucle. */
export const IconoLottie: React.FC<{ src: string; tam: number; inicio?: number; velocidad?: number; bucle?: boolean }> = ({ src, tam, inicio = 0, velocidad = 1.5, bucle = false }) => {
  const { fps } = useVideoConfig();
  const [datos, setDatos] = useState<LottieAnimationData | null>(null);
  const [handle] = useState(() => delayRender(`lottie ${src}`));
  useEffect(() => {
    fetch(staticFile(src))
      .then((r) => r.json())
      .then((j) => {
        setDatos(j);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [src, handle]);
  if (!datos) return null;
  // arranca `inicio` segundos dentro de la animación (la Sequence negativa adelanta el reloj que lee Lottie)
  return (
    <Sequence from={-Math.round((inicio * fps) / velocidad)} layout="none">
      <Lottie animationData={datos} loop={bucle} playbackRate={velocidad} style={{ width: tam, height: tam }} />
    </Sequence>
  );
};

// ───────────────────────── Piezas compartidas ─────────────────────────

const vidrio: React.CSSProperties = {
  background: "rgba(255,255,255,0.82)",
  border: `1.5px solid ${aire.borde}`,
  borderRadius: aire.radio,
  boxShadow: aire.sombra,
};

/** Curva punteada escarlata que "camina" (decoración de la referencia). */
const CurvaPunteada: React.FC<{ d: string; ancho: number; alto: number; top: number; left: number; p: number }> = ({ d, ancho, alto, top, left, p }) => {
  const frame = useCurrentFrame();
  return (
    <svg width={ancho} height={alto} style={{ position: "absolute", top, left, overflow: "visible", opacity: p }}>
      <path d={d} fill="none" stroke={aire.acento} strokeWidth={5} strokeDasharray="2 16" strokeLinecap="round" strokeDashoffset={-frame * 1.4} />
    </svg>
  );
};

// ───────────────────────── Tarjeta ─────────────────────────

export const TarjetaAire: React.FC<DatosTarjeta> = ({ etiqueta, titulo, cursiva, detalle, lottie, lottieInicio, lottieVelocidad, lottieBucle, imagen, lado = "derecha" }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const util = width - 2 * ZONA_SEGURA.lados;
  const p = avance(frame, 1, 16, rebote);
  const pFant = avance(frame, 6, 14);
  const pIcono = avance(frame, 7, 16, rebote);
  const pTexto = (k: number) => avance(frame, 6 + k * 3, 12);
  const flota = Math.sin(frame / 14) * 6;
  const top = AIRE.contenidoY + 30;
  const alto = 900;
  const media = 400;
  const fantasma = (k: number) => (
    <div
      key={k}
      style={{
        position: "absolute",
        top: top + 26 * k,
        left: ZONA_SEGURA.lados + 30 * k,
        right: ZONA_SEGURA.lados + 30 * k,
        height: alto,
        ...vidrio,
        background: "rgba(255,255,255,0.45)",
        opacity: pFant * (0.7 - 0.25 * k),
        transform: `translateY(${(1 - pFant) * -40 + 34 * k}px) scale(${1 - 0.05 * k})`,
      }}
    />
  );
  return (
    <AbsoluteFill>
      <CurvaPunteada d={`M 0 0 C ${util * 0.4} 40, ${util * 0.2} 210, ${util * 0.75} 250`} ancho={util} alto={260} top={top - 250} left={ZONA_SEGURA.lados + 20} p={pFant} />
      {fantasma(2)}
      {fantasma(1)}
      <div
        style={{
          position: "absolute",
          top,
          left: ZONA_SEGURA.lados,
          right: ZONA_SEGURA.lados,
          height: alto,
          ...vidrio,
          display: "flex",
          flexDirection: "column-reverse",
          alignItems: "flex-start",
          justifyContent: "flex-end",
          gap: 44,
          padding: "60px 56px",
          opacity: Math.min(1, p * 1.4),
          transform: `perspective(1600px) translateY(${(1 - p) * 160 + flota * 0.4}px) rotateX(${(1 - p) * 34}deg) rotateZ(${(1 - p) * (lado === "izquierda" ? 4 : -4)}deg) scale(${0.9 + 0.1 * p})`,
          filter: `blur(${(1 - Math.min(1, p)) * 12}px)`,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          {etiqueta ? (
            <div style={{ fontFamily: aire.fuentes.texto, fontWeight: 700, fontSize: 28, letterSpacing: "0.22em", textTransform: "uppercase", color: aire.tintaSuave, marginBottom: 18, opacity: pTexto(0), transform: `translateY(${(1 - pTexto(0)) * 14}px)` }}>
              {etiqueta}
            </div>
          ) : null}
          <div style={{ fontFamily: aire.fuentes.texto, fontWeight: 700, fontSize: 92, lineHeight: 1.0, letterSpacing: "-0.045em", color: aire.tinta, opacity: pTexto(1), transform: `translateY(${(1 - pTexto(1)) * 20}px)` }}>
            {titulo}
            {cursiva ? (
              <span style={{ fontFamily: aire.fuentes.cursiva, fontStyle: "italic", fontWeight: 400, fontSize: 112, letterSpacing: "-0.02em", color: aire.acento, display: "inline-block", marginLeft: 14, opacity: pTexto(2), transform: `scale(${0.8 + 0.2 * avance(frame, 12, 12, rebote)})`, transformOrigin: "left bottom" }}>
                {cursiva}
              </span>
            ) : null}
          </div>
          {detalle ? <div style={{ fontFamily: aire.fuentes.texto, fontWeight: 500, fontSize: 40, color: aire.tintaSuave, marginTop: 24, opacity: pTexto(3) }}>{detalle}</div> : null}
        </div>
        {lottie || imagen ? (
          <div
            style={{
              width: media,
              height: media,
              flex: "none",
              borderRadius: 40,
              overflow: "hidden",
              alignSelf: lado === "izquierda" ? "flex-end" : "flex-start",
              background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${aire.papel2} 70%)`,
              border: `1.5px solid ${aire.borde}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${pIcono}) rotate(${(1 - pIcono) * -12}deg) translateY(${flota}px)`,
            }}
          >
            {lottie ? <IconoLottie src={lottie} tam={media * 0.82} inicio={lottieInicio} velocidad={lottieVelocidad} bucle={lottieBucle} /> : <Img src={staticFile(imagen!)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── Pantalla real (navegador 3D) ─────────────────────────

export const PantallaAire: React.FC<DatosPantalla> = ({ src, inicio = 0, url, giro = "izquierda", enfoque, proporcion }) => {
  const frame = useCurrentFrame();
  const { width, fps, durationInFrames } = useVideoConfig();
  const p = avance(frame, 0, 18);
  const t = frame / durationInFrames;
  const signo = giro === "izquierda" ? 1 : -1;
  const ancho = width - 2 * ZONA_SEGURA.lados + 40;
  const z0 = enfoque?.zoom ?? 1;
  const zoom = z0 * (1 + 0.07 * t); // empuje lento de cámara dentro de la pantalla
  const prop = proporcion ?? 1350 / 630;
  const altoContenido = Math.min(1020, (ancho / prop) * z0);
  const fx = enfoque?.x ?? 0.5;
  const fy = enfoque?.y ?? 0.3;
  const anchoMedia = ancho * zoom;
  const altoMedia = anchoMedia / prop;
  const dx = Math.min(0, Math.max(ancho - anchoMedia, ancho / 2 - fx * anchoMedia));
  const dy = Math.min(0, Math.max(altoContenido - altoMedia, altoContenido / 2 - fy * altoMedia));
  const rotY = signo * interpolate(frame, [0, 22, durationInFrames], [34, 12, 4], { ...clamp, easing: ease });
  const rotX = interpolate(frame, [0, durationInFrames], [14, 5], clamp);
  const media: React.CSSProperties = { position: "absolute", left: dx, top: dy, width: anchoMedia, height: altoMedia, objectFit: "cover" };
  return (
    <AbsoluteFill style={{ perspective: 1800 }}>
      <div
        style={{
          position: "absolute",
          top: AIRE.contenidoY + 40,
          left: ZONA_SEGURA.lados - 20,
          width: ancho,
          borderRadius: 30,
          overflow: "hidden",
          background: "#FFFFFF",
          border: `1.5px solid ${aire.borde}`,
          boxShadow: `0 60px 120px rgba(30,30,30,0.22), 0 18px 40px rgba(221,21,21,0.10)`,
          opacity: p,
          transform: `translateY(${(1 - p) * 220}px) rotateY(${rotY}deg) rotateX(${rotX}deg) scale(${0.82 + 0.18 * p})`,
          filter: `blur(${(1 - p) * 14}px)`,
        }}
      >
        <div style={{ height: 64, display: "flex", alignItems: "center", gap: 12, padding: "0 24px", background: aire.papel2, borderBottom: `1.5px solid ${aire.borde}` }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <span key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />
          ))}
          {url ? (
            <span style={{ marginLeft: 18, flex: 1, height: 38, borderRadius: 19, background: "#FFFFFF", display: "flex", alignItems: "center", padding: "0 20px", fontFamily: aire.fuentes.mono, fontSize: 22, color: aire.tintaSuave }}>{url}</span>
          ) : null}
        </div>
        <div style={{ position: "relative", height: altoContenido, overflow: "hidden" }}>
          {esVideo(src) ? <OffthreadVideo src={staticFile(src)} muted startFrom={Math.round(inicio * fps)} style={media} /> : <Img src={staticFile(src)} style={media} />}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── Ícono / logo de herramienta ─────────────────────────

export const IconoAire: React.FC<{ src: string; rotulo?: string }> = ({ src, rotulo }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const p = avance(frame, 0, 14, rebote);
  const halo = avance(frame, 2, 18);
  const pR = avance(frame, 6, 12);
  const tam = 300;
  const cx = width / 2;
  const cy = AIRE.contenidoY + 360;
  const giro = (1 - p) * -140 + frame * 0.6;
  const flota = Math.sin(frame / 10) * 10;
  return (
    <AbsoluteFill>
      {/* destello */}
      <div style={{ position: "absolute", left: cx - 420, top: cy - 420, width: 840, height: 840, borderRadius: "50%", background: "radial-gradient(circle, rgba(217,119,87,0.42) 0%, rgba(255,181,154,0.22) 35%, rgba(255,247,236,0) 68%)", opacity: halo, transform: `scale(${0.4 + 0.6 * halo})` }} />
      {/* partículas: cuadritos de la marca que salen disparados */}
      {Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2 + 0.3;
        const d = avance(frame, 3, 22) * (230 + (k % 3) * 70);
        const o = interpolate(frame, [3, 10, 30], [0, 1, 0], clamp);
        const lado = 12 + (k % 3) * 6;
        return <span key={k} style={{ position: "absolute", left: cx + Math.cos(a) * d - lado / 2, top: cy + Math.sin(a) * d - lado / 2, width: lado, height: lado, background: k % 2 ? aire.acento : aire.coral, opacity: o, transform: `rotate(${frame * 4 + k * 20}deg)` }} />;
      })}
      <div style={{ position: "absolute", left: cx - tam / 2, top: cy - tam / 2 + flota, width: tam, height: tam, transform: `scale(${p}) rotate(${giro}deg)` }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%" }} />
      </div>
      {rotulo ? (
        <div style={{ position: "absolute", top: cy + tam / 2 + 60, left: 0, right: 0, textAlign: "center", fontFamily: aire.fuentes.cursiva, fontStyle: "italic", fontSize: 96, color: aire.tinta, opacity: pR, transform: `translateY(${(1 - pR) * 24}px)`, filter: `blur(${(1 - pR) * 10}px)` }}>
          {rotulo}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
