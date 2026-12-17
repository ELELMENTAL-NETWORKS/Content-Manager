"use client";
import Link from "next/link";
import { useRef, useState, useId } from "react";
import { Puede, useAcceso } from "./Acceso";
import { permite } from "@/lib/permisos";
import { aprobarCorte, aprobarGuion, aprobarIdeaPieza, descartarIdea, elegirIdea, pedirCambios, pedirCambiosCorte } from "@/lib/acciones";
import type { Idea, Pieza } from "@/lib/tipos";
import { EtiquetaEtapa } from "./Etiquetas";

function useAccion() {
  const bloqueo = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function correr(f: () => Promise<unknown>) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true); setError("");
    try { await f(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setOcupado(false);
    bloqueo.current = false;
  }
  return { ocupado, error, correr };
}

function CajaCambios({ alEnviar, ocupado }: { alEnviar: (t: string) => void; ocupado: boolean }) {
  const identificador = useId();
  const [texto, setTexto] = useState("");
  return (
    <div className="campo">
      <label className="rotulo" htmlFor={identificador}>Qué cambiarías (va literal al agente)</label>
      <textarea id={identificador} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: el gancho B pero más corto; quita la frase 6" />
      <div className="fila">
        <button className="btn" disabled={ocupado || !texto.trim()} onClick={() => alEnviar(texto.trim())}>Enviar cambios</button>
      </div>
    </div>
  );
}

/** GUION: elegir gancho y aprobar, o pedir cambios. */
export function DecisionGuion({ pieza, compacta = false }: { pieza: Pieza; compacta?: boolean }) {
  const acceso = useAcceso();
  const ganchos = pieza.ganchos ?? [];
  const [gancho, setGancho] = useState<string | null>(pieza.gancho_elegido ?? ganchos.find((g) => g.recomendado)?.id ?? ganchos[0]?.id ?? null);
  const [cambios, setCambios] = useState(false);
  const { ocupado, error, correr } = useAccion();
  if (!permite(acceso?.rol ?? null, "aprobar")) return <p className="aviso">El guion espera la aprobación de Eric. <Link href={`/piezas/${encodeURIComponent(pieza.id)}`}>Ver pieza</Link></p>;
  return (
    <article className="caja">
      <div className="caja-cab">
        <span className="fila" style={{ gap: 8 }}><span className="chip chip-tu">Guion</span><EtiquetaEtapa etapa={pieza.etapa} consciencia={pieza.consciencia} tipo={pieza.tipo} /></span>
        <span className="rotulo">{[pieza.pilar, pieza.formato].filter(Boolean).join(" · ")}</span>
      </div>
      <div className="caja-cuerpo">
        <h3 className="h3" style={{ fontSize: 26 }}>{pieza.titulo}</h3>
        {ganchos.length > 0 ? (
          <div role="radiogroup" aria-label="Elige el gancho" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ganchos.map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={gancho === g.id} className="opcion" onClick={() => setGancho(g.id)}>
                <span style={{ fontFamily: "var(--mono)", fontWeight: 700, minWidth: 18 }}>{g.id}</span>
                <span style={{ flex: 1 }}>«{g.texto}»</span>
                {g.recomendado && <span className="rotulo">Recomendado</span>}
              </button>
            ))}
          </div>
        ) : (
          <p className="suave" style={{ margin: 0 }}>Este guion no trae variantes de gancho. Revísalo completo antes de aprobar.</p>
        )}
        {cambios && <CajaCambios ocupado={ocupado} alEnviar={(t) => correr(async () => { await pedirCambios(pieza, t); setCambios(false); })} />}
        <div className="fila">
          <button className="btn btn-primario" disabled={ocupado || (ganchos.length > 0 && !gancho)} onClick={() => correr(() => aprobarGuion(pieza, gancho))}>
            {ocupado ? "Guardando…" : `Aprobar guion${gancho ? ` con gancho ${gancho}` : ""}`}
          </button>
          {!compacta && <Link className="btn" href={`/piezas/${encodeURIComponent(pieza.id)}`}>Leer guion completo</Link>}
          <button className="btn btn-tenue" onClick={() => setCambios((v) => !v)} aria-expanded={cambios}>Pedir cambios</button>
        </div>
        {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>No se guardó: {error}</p>}
      </div>
    </article>
  );
}

/** Pieza en IDEA: aprobar o pedir cambios. */
export function DecisionIdeaPieza({ pieza }: { pieza: Pieza }) {
  const acceso = useAcceso();
  const [cambios, setCambios] = useState(false);
  const { ocupado, error, correr } = useAccion();
  if (!permite(acceso?.rol ?? null, "aprobar")) return <p className="aviso">La idea espera la aprobación de Eric. <Link href={`/piezas/${encodeURIComponent(pieza.id)}`}>Ver pieza</Link></p>;
  return (
    <article className="caja">
      <div className="caja-cab">
        <span className="fila" style={{ gap: 8 }}><span className="chip chip-tu">Idea</span><EtiquetaEtapa etapa={pieza.etapa} consciencia={pieza.consciencia} tipo={pieza.tipo} /></span>
        <span className="rotulo">{[pieza.pilar, pieza.formato].filter(Boolean).join(" · ")}</span>
      </div>
      <div className="caja-cuerpo">
        <h3 className="h3">{pieza.titulo}</h3>
        {pieza.siguiente_paso && <p className="suave" style={{ margin: 0 }}>{pieza.siguiente_paso}</p>}
        {cambios && <CajaCambios ocupado={ocupado} alEnviar={(t) => correr(async () => { await pedirCambios(pieza, t); setCambios(false); })} />}
        <div className="fila">
          <button className="btn btn-primario" disabled={ocupado} onClick={() => correr(() => aprobarIdeaPieza(pieza))}>Aprobar idea</button>
          <Link className="btn" href={`/piezas/${encodeURIComponent(pieza.id)}`}>Ver ficha</Link>
          <button className="btn btn-tenue" onClick={() => setCambios((v) => !v)}>Pedir cambios</button>
        </div>
        {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>No se guardó: {error}</p>}
      </div>
    </article>
  );
}

/** Una propuesta del trend-scout o del chat. */
export function FilaIdea({ idea }: { idea: Idea }) {
  const { ocupado, error, correr } = useAccion();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", padding: "14px 0", borderBottom: "1px dashed var(--line)" }}>
      <div style={{ flex: "1 1 360px", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <EtiquetaEtapa etapa={idea.etapa} consciencia={idea.consciencia} tipo={idea.tipo} />
        <span className="h3" style={{ fontSize: 18 }}>{idea.titulo}</span>
        {idea.porque && <span className="suave" style={{ fontSize: 13 }}>{idea.porque}{idea.fuente_url && <> · <a href={idea.fuente_url} target="_blank" rel="noreferrer">fuente</a></>}</span>}
        <span className="rotulo">{[idea.pilar, idea.formato, idea.origen].filter(Boolean).join(" · ")}</span>
      </div>
      <Puede capacidad="aprobar"><div className="fila" style={{ gap: 6 }}>
        <button className="btn btn-primario btn-chico" disabled={ocupado} onClick={() => correr(() => elegirIdea(idea))}>Elegir → guion</button>
        <button className="btn btn-tenue btn-chico" disabled={ocupado} onClick={() => correr(() => descartarIdea(idea))}>Descartar</button>
      </div></Puede>
      {error && <p role="alert" style={{ margin: 0, width: "100%", color: "var(--accent)" }}>{error}</p>}
    </div>
  );
}

/** CORTE (solo Capital con criterio): ver el render y aprobar o pedir cambios. */
export function DecisionCorte({ pieza, src }: { pieza: Pieza; src: string | null }) {
  const acceso = useAcceso();
  const [cambios, setCambios] = useState(false);
  const { ocupado, error, correr } = useAccion();
  if (!permite(acceso?.rol ?? null, "aprobar")) return <p className="aviso">El corte de Capital con criterio espera la aprobación de Eric.</p>;
  return (
    <article className="caja">
      <div className="caja-cab">
        <span className="fila" style={{ gap: 8 }}><span className="chip chip-tu">Corte</span><EtiquetaEtapa etapa={pieza.etapa} consciencia={pieza.consciencia} tipo={pieza.tipo} /></span>
        <span className="rotulo">Capital con criterio · lo apruebas tú</span>
      </div>
      <div className="caja-cuerpo">
        <h3 className="h3" style={{ fontSize: 24 }}>{pieza.titulo}</h3>
        <div className="lado" style={{ gap: 20 }}>
          <div style={{ flex: "0 1 240px", aspectRatio: "9 / 16", background: "var(--ink)", display: "grid", placeItems: "center" }}>
            {src ? <video src={src} controls style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              : <span className="rotulo" style={{ color: "#CFC6B8", padding: 12, textAlign: "center" }}>{pieza.render_path ? "El corte aparece cuando el servidor lo suba a la nube" : "El editor aún no deja el render"}</span>}
          </div>
          <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ margin: 0 }}>Revisa antes de aprobar:</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>Ninguna promesa de rendimiento ni «hazte rico»</li>
              <li>Cada cifra en pantalla tiene fuente</li>
              <li>Está claro lo que sabemos, lo que suponemos y los riesgos</li>
              <li>No suena a asesoría ni menciona comisiones</li>
            </ul>
          </div>
        </div>
        {cambios && <CajaCambios ocupado={ocupado} alEnviar={(t) => correr(async () => { await pedirCambiosCorte(pieza, t); setCambios(false); })} />}
        <div className="fila">
          <button className="btn btn-primario" disabled={ocupado || !pieza.render_path} onClick={() => correr(() => aprobarCorte(pieza))}>Aprobar corte</button>
          <Link className="btn" href={`/piezas/${encodeURIComponent(pieza.id)}`}>Abrir ficha</Link>
          <button className="btn btn-tenue" onClick={() => setCambios((v) => !v)}>Pedir cambios</button>
        </div>
        {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>No se guardó: {error}</p>}
      </div>
    </article>
  );
}
