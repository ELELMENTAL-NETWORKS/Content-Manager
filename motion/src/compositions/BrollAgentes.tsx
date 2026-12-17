// B-roll animado de la pieza 2026-12-08_equipo-agentes-ia (sustituye las grabaciones de pantalla del guion).
// 3 clips verticales 9:16 sobre Carbon, estilo Retícula: líneas finas, esquinas rectas, mono para rótulos.
import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { marca } from "../marca";

const c = marca.colores;
const f = marca.fuentes;

const Reticula: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: c.fondo,
      backgroundImage:
        "linear-gradient(rgba(255,247,236,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,247,236,0.05) 1px, transparent 1px)",
      backgroundSize: "90px 90px",
    }}
  />
);

const Rotulo: React.FC<{ texto: string; top: number; frame: number }> = ({ texto, top, frame }) => (
  <div
    style={{
      position: "absolute", top, left: 80, right: 80,
      fontFamily: f.datos, fontSize: 30, fontWeight: 700, letterSpacing: 4, color: c.metodo,
      opacity: interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" }),
    }}
  >
    <span style={{ display: "inline-block", width: 18, height: 18, background: c.acentoRelleno, marginRight: 16 }} />
    {texto}
  </div>
);

const entrada = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 200 }, durationInFrames: 18 });

// ─────────────── 1 · Carpeta de agentes (frase 2) ───────────────
const ARCHIVOS = [
  { n: "trend-scout.md", r: "Tendencias" },
  { n: "guionista.md", r: "Guion" },
  { n: "assets-visuales.md", r: "Imágenes" },
  { n: "editor-video.md", r: "Edición" },
  { n: "copy-publicacion.md", r: "Copy" },
  { n: "publicador.md", r: "Publicación" },
  { n: "content-manager", r: "Jefe del equipo" },
];

export const BrollCarpetaAgentes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ventana = entrada(frame, fps, 4);
  const sel = Math.min(ARCHIVOS.length - 1, Math.max(0, Math.floor((frame - 20) / 12)));
  return (
    <AbsoluteFill>
      <Reticula />
      <Rotulo texto="CLAUDE CODE · .claude/agents" top={300} frame={frame} />
      <div
        style={{
          position: "absolute", left: 80, right: 80, top: 380,
          border: `2px solid rgba(255,247,236,0.25)`, background: c.tarjeta,
          opacity: ventana, transform: `translateY(${(1 - ventana) * 60}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "22px 28px", borderBottom: "2px solid rgba(255,247,236,0.15)" }}>
          {[c.acentoRelleno, c.metodo, c.metodo].map((col, i) => (
            <div key={i} style={{ width: 18, height: 18, background: col, opacity: i ? 0.35 : 1 }} />
          ))}
          <div style={{ fontFamily: f.datos, fontSize: 28, color: c.textoSuave, marginLeft: 16 }}>content-manager / agents</div>
        </div>
        <div style={{ padding: "20px 0" }}>
          {ARCHIVOS.map((a, i) => {
            const p = entrada(frame, fps, 14 + i * 10);
            const activo = i === sel && frame > 20;
            return (
              <div
                key={a.n}
                style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "26px 32px", opacity: p, transform: `translateX(${(1 - p) * -40}px)`,
                  background: activo ? "rgba(221,21,21,0.18)" : "transparent",
                  borderLeft: `6px solid ${activo ? c.acentoRelleno : "transparent"}`,
                }}
              >
                <span style={{ fontFamily: f.datos, fontSize: 38, color: c.texto }}>
                  <span style={{ color: c.acento }}>{i === ARCHIVOS.length - 1 ? "▸ " : "· "}</span>
                  {a.n}
                </span>
                <span style={{ fontFamily: f.cuerpo, fontWeight: 600, fontSize: 30, color: c.textoSuave }}>{a.r}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div
        style={{
          position: "absolute", left: 80, right: 80, bottom: 470, fontFamily: f.titulo, fontWeight: 600,
          fontSize: 76, color: c.texto, lineHeight: 1.05,
          opacity: interpolate(frame, [100, 115], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        7 agentes<span style={{ color: c.acento }}>.</span> CERO personas<span style={{ color: c.acento }}>.</span>
      </div>
    </AbsoluteFill>
  );
};

// ─────────────── 2 · El content manager reparte el trabajo (frase 5) ───────────────
const ROLES = ["Tendencias", "Guion", "Imágenes", "Edición", "Copy", "Publicación"];
const CENTRO = { x: 540, y: 1010 };
const posRol = (i: number) => {
  const fila = i < 3 ? 0 : 1;
  const col = i % 3;
  return { x: 200 + col * 340, y: fila === 0 ? 560 : 1460 };
};

export const BrollFlujoAgentes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const jefe = entrada(frame, fps, 4);
  return (
    <AbsoluteFill>
      <Reticula />
      <Rotulo texto="UN AGENTE = UN TRABAJO" top={300} frame={frame} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {ROLES.map((_, i) => {
          const p = posRol(i);
          const largo = Math.hypot(p.x - CENTRO.x, p.y - CENTRO.y);
          const dibujo = interpolate(frame, [30 + i * 6, 60 + i * 6], [0, 1], {
            extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic),
          });
          // pulso que viaja del jefe al agente, en bucle
          const t = ((frame - 80 - i * 9) % 60) / 60;
          const verPulso = frame > 80 + i * 9;
          return (
            <g key={i}>
              <line
                x1={CENTRO.x} y1={CENTRO.y} x2={p.x} y2={p.y}
                stroke="rgba(255,247,236,0.45)" strokeWidth={3}
                strokeDasharray={largo} strokeDashoffset={largo * (1 - dibujo)}
              />
              {verPulso && (
                <rect
                  x={CENTRO.x + (p.x - CENTRO.x) * t - 9} y={CENTRO.y + (p.y - CENTRO.y) * t - 9}
                  width={18} height={18} fill={c.acentoRelleno}
                />
              )}
            </g>
          );
        })}
      </svg>
      {ROLES.map((r, i) => {
        const p = posRol(i);
        const e = entrada(frame, fps, 40 + i * 6);
        return (
          <div
            key={r}
            style={{
              position: "absolute", left: p.x - 150, top: p.y - 60, width: 300, height: 120,
              display: "flex", alignItems: "center", justifyContent: "center",
              border: "2px solid rgba(255,247,236,0.35)", background: c.tarjeta,
              fontFamily: f.cuerpo, fontWeight: 700, fontSize: 36, color: c.texto,
              opacity: e, transform: `scale(${0.85 + e * 0.15})`,
            }}
          >
            {r}
          </div>
        );
      })}
      <div
        style={{
          position: "absolute", left: CENTRO.x - 250, top: CENTRO.y - 110, width: 500, height: 220,
          background: c.acentoRelleno, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          opacity: jefe, transform: `scale(${0.8 + jefe * 0.2})`,
        }}
      >
        <div style={{ fontFamily: f.datos, fontSize: 26, fontWeight: 700, letterSpacing: 4, color: c.sobreAcento, opacity: 0.85 }}>JEFE DEL EQUIPO</div>
        <div style={{ fontFamily: f.titulo, fontWeight: 600, fontSize: 58, color: c.sobreAcento, whiteSpace: "nowrap", textAlign: "center" }}>Content Manager</div>
      </div>
      <div
        style={{
          position: "absolute", left: 80, right: 80, top: 1640, textAlign: "center",
          fontFamily: f.cuerpo, fontWeight: 600, fontSize: 40, color: c.textoSuave,
          opacity: interpolate(frame, [130, 145], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        reparte el trabajo · <span style={{ color: c.acento }}>me trae lo que decido</span>
      </div>
    </AbsoluteFill>
  );
};

// ─────────────── 3 · «aprobado» (frase 6) ───────────────
const PALABRA = "aprobado";

export const BrollAprobado: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tarjeta = entrada(frame, fps, 4);
  const pregunta = entrada(frame, fps, 14);
  const letras = Math.max(0, Math.min(PALABRA.length, Math.floor((frame - 34) / 4)));
  const enviado = frame >= 34 + PALABRA.length * 4 + 10;
  const fEnvio = 34 + PALABRA.length * 4 + 10;
  const burbuja = entrada(frame, fps, fEnvio);
  const estado = entrada(frame, fps, fEnvio + 16);
  const cursor = Math.floor(frame / 8) % 2 === 0;
  return (
    <AbsoluteFill>
      <Reticula />
      <Rotulo texto="YO DECIDO LO QUE IMPORTA" top={300} frame={frame} />
      <div
        style={{
          position: "absolute", left: 80, right: 80, top: 380, bottom: 700,
          border: "2px solid rgba(255,247,236,0.25)", background: c.tarjeta,
          opacity: tarjeta, transform: `translateY(${(1 - tarjeta) * 60}px)`,
          display: "flex", flexDirection: "column",
        }}
      >
        <div style={{ padding: "26px 32px", borderBottom: "2px solid rgba(255,247,236,0.15)", fontFamily: f.datos, fontSize: 28, fontWeight: 700, letterSpacing: 3, color: c.metodo }}>
          CHAT CON EL CONTENT MANAGER
        </div>
        <div style={{ flex: 1, padding: 32, display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ alignSelf: "flex-start", maxWidth: "85%", background: c.papel, color: c.textoOscuro, padding: "26px 30px", opacity: pregunta, transform: `translateY(${(1 - pregunta) * 30}px)` }}>
            <div style={{ fontFamily: f.datos, fontSize: 22, fontWeight: 700, letterSpacing: 2, color: c.muted, marginBottom: 10 }}>CONTENT MANAGER</div>
            <div style={{ fontFamily: f.cuerpo, fontWeight: 600, fontSize: 38, lineHeight: 1.25 }}>
              El corte del video está listo. ¿Lo apruebas para publicar?
            </div>
          </div>
          {enviado && (
            <div style={{ alignSelf: "flex-end", background: c.fondo, border: `2px solid ${c.acentoRelleno}`, color: c.texto, padding: "22px 30px", opacity: burbuja, transform: `translateY(${(1 - burbuja) * 30}px)` }}>
              <div style={{ fontFamily: f.datos, fontSize: 22, fontWeight: 700, letterSpacing: 2, color: c.textoSuave, marginBottom: 8 }}>TÚ</div>
              <div style={{ fontFamily: f.cuerpo, fontWeight: 700, fontSize: 44 }}>{PALABRA}</div>
            </div>
          )}
          {enviado && (
            <div style={{ alignSelf: "center", marginTop: 20, display: "flex", alignItems: "center", gap: 18, fontFamily: f.datos, fontSize: 30, fontWeight: 700, letterSpacing: 2, opacity: estado, transform: `scale(${0.9 + estado * 0.1})` }}>
              <span style={{ color: c.textoSuave, textDecoration: "line-through" }}>EDICIÓN</span>
              <span style={{ color: c.acento }}>→</span>
              <span style={{ background: c.acentoRelleno, color: c.sobreAcento, padding: "10px 18px" }}>✓ LISTO PARA SALIR</span>
            </div>
          )}
        </div>
        <div style={{ margin: 32, border: "2px solid rgba(255,247,236,0.3)", padding: "24px 28px", fontFamily: f.cuerpo, fontSize: 40, fontWeight: 600, color: c.texto, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>
            {enviado ? "" : PALABRA.slice(0, letras)}
            <span style={{ opacity: cursor && !enviado ? 1 : 0, color: c.acento }}>|</span>
          </span>
          <span style={{ background: c.acentoRelleno, color: c.sobreAcento, fontFamily: f.datos, fontSize: 24, fontWeight: 700, letterSpacing: 2, padding: "10px 18px", opacity: letras === PALABRA.length || enviado ? 1 : 0.35 }}>
            ENVIAR
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
