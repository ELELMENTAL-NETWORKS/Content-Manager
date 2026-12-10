"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DecisionCorte, DecisionGuion, DecisionIdeaPieza } from "@/components/Decisiones";
import { EtiquetaEtapa } from "@/components/Etiquetas";
import { descartarPieza, reanudar, notaTramo, recuperarPieza, vetar } from "@/lib/acciones";
import { fecha, urlRender, useConsulta, useWorker } from "@/lib/datos";
import { ETAPAS, CONSCIENCIA, PILARES, type Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import { esperaCorteDeEric, PILAR_CORTE_MANUAL, type Aprobacion, type Estado, type Evento, type Pieza } from "@/lib/tipos";

const PASOS: { nombre: string; hasta: Estado[]; quien: string }[] = [
  { nombre: "Idea", hasta: ["IDEA", "IDEA_OK"], quien: "Tú" },
  { nombre: "Guion", hasta: ["GUION", "GUION_OK"], quien: "Tú" },
  { nombre: "Grabación", hasta: ["POR_GRABAR", "CRUDO"], quien: "Tú" },
  { nombre: "Plan", hasta: ["PLAN", "PLAN_OK"], quien: "Auto" },
  { nombre: "Edición y corte", hasta: ["EN_EDICION", "REVISION", "CORTE_OK"], quien: "Auto" },
  { nombre: "Copy", hasta: ["COPY_OK"], quien: "Auto" },
  { nombre: "Salida", hasta: ["PROGRAMADO", "PUBLICADO", "MEDIDO"], quien: "Auto" },
];

function Clasificacion({ p }: { p: Pieza }) {
  const [guardando, setGuardando] = useState(false);
  async function cambiar(campos: Partial<Pieza>) {
    setGuardando(true);
    await supabase().from("piezas").update(campos).eq("id", p.id);
    setGuardando(false);
  }
  const etapa = (p.etapa ?? "TOFU") as Etapa;
  return (
    <div className="caja">
      <div className="caja-cab"><h2 className="rotulo-fuerte">Estrategia</h2><span className="rotulo">{guardando ? "Guardando…" : "Se guarda solo"}</span></div>
      <div className="caja-cuerpo">
        <label className="campo"><span className="rotulo">Etapa</span>
          <select value={p.etapa ?? ""} onChange={(e) => cambiar({ etapa: (e.target.value || null) as Etapa | null, tipo: null, consciencia: e.target.value ? ETAPAS[e.target.value as Etapa].consciencia[0] : null })}>
            <option value="">Sin etapa</option>{(Object.keys(ETAPAS) as Etapa[]).map((e) => <option key={e} value={e}>{e} · {ETAPAS[e].nombre}</option>)}
          </select>
        </label>
        {p.etapa && <>
          <label className="campo"><span className="rotulo">Nivel de consciencia</span>
            <select value={p.consciencia ?? ""} onChange={(e) => cambiar({ consciencia: Number(e.target.value) })}>
              {ETAPAS[etapa].consciencia.map((n) => <option key={n} value={n}>{n} · {CONSCIENCIA[n]}</option>)}
            </select>
          </label>
          <label className="campo"><span className="rotulo">Tipo de contenido</span>
            <select value={p.tipo ?? ""} onChange={(e) => cambiar({ tipo: e.target.value || null })}>
              <option value="">Sin tipo</option>{ETAPAS[etapa].tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </label>
          <p className="suave" style={{ margin: 0, fontSize: 13 }}>Objetivo: {ETAPAS[etapa].objetivo}. Se mide con: {ETAPAS[etapa].mide}.</p>
        </>}
        <label className="campo"><span className="rotulo">Pilar</span>
          <select value={p.pilar ?? ""} onChange={(e) => cambiar({ pilar: e.target.value || null })}><option value="">—</option>{PILARES.map((x) => <option key={x}>{x}</option>)}</select>
        </label>
      </div>
    </div>
  );
}

export default function FichaPieza() {
  const { id } = useParams<{ id: string }>();
  const piezaId = decodeURIComponent(id);
  const w = useWorker();
  const r = useConsulta<Pieza>(`pieza-${piezaId}`, ["piezas"], () => supabase().from("piezas").select("*").eq("id", piezaId).maybeSingle());
  const aprob = useConsulta<Aprobacion[]>(`aprob-${piezaId}`, ["aprobaciones"], () => supabase().from("aprobaciones").select("*").eq("pieza_id", piezaId).order("creada_at", { ascending: false }));
  const evs = useConsulta<Evento[]>(`ev-${piezaId}`, ["eventos"], () => supabase().from("eventos").select("*").eq("pieza_id", piezaId).order("id", { ascending: false }).limit(30));
  const [tramo, setTramo] = useState("");
  const [nota, setNota] = useState("");
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState("");
  const [descartando, setDescartando] = useState(false);
  const [motivoDescarte, setMotivoDescarte] = useState("");
  const [msgDescarte, setMsgDescarte] = useState("");

  const p = r.datos;
  if (r.cargando) return <main className="marco"><p className="suave">Cargando…</p></main>;
  if (!p) return <main className="marco"><p className="vacio">No encontré la pieza «{piezaId}». <Link href="/piezas">Volver a Piezas</Link></p></main>;

  const idx = PASOS.findIndex((s) => s.hasta.includes(p.estado));
  const src = urlRender(w, p);
  const vetable = ["REVISION", "CORTE_OK", "COPY_OK", "PROGRAMADO"].includes(p.estado) || p.vetada;

  return (
    <main className="marco">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 560px" }}>
          <p className="rotulo"><Link href="/piezas">Piezas</Link> / {p.id}</p>
          <h1 className="titulo" style={{ fontSize: "clamp(32px, 3.6vw, 46px)" }}>{p.titulo}</h1>
          <div className="fila" style={{ marginTop: 10 }}><EtiquetaEtapa etapa={p.etapa} consciencia={p.consciencia} tipo={p.tipo} /><span className="rotulo">{[p.pilar, p.formato, (p.redes ?? []).join(" · ")].filter(Boolean).join(" · ")}</span></div>
        </div>
        <div className="fila" style={{ gap: 8 }}>
          <span className="chip" style={{ background: p.estado === "DESCARTADA" ? "var(--accent)" : "var(--ink)", color: "var(--paper)" }}>{p.estado}</span>
          {p.salida_at && <span className="rotulo">Sale {fecha(p.salida_at)}</span>}
          {p.estado !== "DESCARTADA" && !descartando && !["PUBLICADO", "MEDIDO"].includes(p.estado) &&
            <button className="btn btn-chico btn-tenue" onClick={() => { setDescartando(true); setMsgDescarte(""); }}>Descartar</button>}
        </div>
      </div>

      {descartando && (
        <section className="caja" style={{ borderColor: "var(--accent)" }}>
          <div className="caja-cuerpo">
            <p style={{ margin: 0 }}><strong>¿Descartar «{p.titulo}»?</strong> Sale de Hoy y de Piezas, y se cancelan sus trabajos pendientes. Si un agente ya está trabajando en ella, termina lo que está haciendo. Puedes recuperarla después desde esta misma página.</p>
            <label className="campo"><span className="rotulo">Motivo</span>
              <input autoFocus value={motivoDescarte} onChange={(e) => setMotivoDescarte(e.target.value)} placeholder="Ej.: era una prueba; ya no aplica; se junta con otra pieza" />
            </label>
            <div className="fila" style={{ gap: 8 }}>
              <button className="btn btn-primario" disabled={!motivoDescarte.trim()} onClick={async () => {
                try { await descartarPieza(p, motivoDescarte.trim()); setDescartando(false); setMotivoDescarte(""); setMsgDescarte("Pieza descartada."); }
                catch (e) { setMsgDescarte(`No se pudo descartar: ${(e as Error).message}`); }
              }}>Sí, descartar</button>
              <button className="btn btn-tenue" onClick={() => { setDescartando(false); setMotivoDescarte(""); }}>Cancelar</button>
            </div>
          </div>
        </section>
      )}
      {p.estado === "DESCARTADA" && (
        <p className="vacio" style={{ margin: 0, textAlign: "left" }}>
          <strong>Esta pieza está descartada.</strong> No aparece en Hoy ni en Piezas.{" "}
          <button className="btn btn-chico" onClick={async () => {
            try { const e = await recuperarPieza(p); setMsgDescarte(`Recuperada: volvió a ${e}.`); }
            catch (e) { setMsgDescarte(`No se pudo recuperar: ${(e as Error).message}`); }
          }}>Recuperar</button>
        </p>
      )}
      {msgDescarte && <p role="status" style={{ margin: 0 }}>{msgDescarte}</p>}

      <ol aria-label="Recorrido" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", border: "1px solid var(--ink)", background: "var(--blanco)" }}>
        {PASOS.map((s, i) => {
          const hecho = i < idx, actual = i === idx;
          return (
            <li key={s.nombre} aria-current={actual ? "step" : undefined} style={{ padding: "10px 14px", borderRight: "1px dashed var(--dash)", display: "flex", flexDirection: "column", gap: 2,
              background: actual ? (p.vetada ? "var(--accent)" : "var(--ink)") : hecho ? "var(--paper)" : undefined, color: actual ? "var(--paper)" : undefined }}>
              <span className="rotulo" style={{ color: actual ? "var(--accent-light)" : undefined }}>{s.nombre === "Edición y corte" && p.pilar === PILAR_CORTE_MANUAL ? "Tú" : s.quien}{hecho ? " · ✓" : ""}</span>
              <span className="h3" style={{ fontSize: 15 }}>{s.nombre}</span>
            </li>
          );
        })}
      </ol>
      {p.siguiente_paso && <p style={{ margin: 0 }}><strong>Siguiente paso:</strong> {p.siguiente_paso}{p.espera_a ? ` · espera a ${p.espera_a}` : ""}</p>}

      <div className="lado">
        <div className="principal">
          {p.estado === "GUION" && <DecisionGuion pieza={p} compacta />}
          {p.estado === "IDEA" && <DecisionIdeaPieza pieza={p} />}
          {esperaCorteDeEric(p) && <DecisionCorte pieza={p} src={src} />}

          {(p.render_path || vetable) && (
            <section className="caja">
              <div className="caja-cab"><h2 className="rotulo-fuerte">Video</h2>{p.render_path && <span className="rotulo">{p.render_path}</span>}</div>
              <div className="caja-cuerpo">
                <div className="lado" style={{ gap: 20 }}>
                  <div style={{ flex: "0 1 300px", aspectRatio: "9 / 16", background: "var(--ink)", display: "grid", placeItems: "center" }}>
                    {src ? <video src={src} controls style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                      : <span className="rotulo" style={{ color: "#CFC6B8", padding: 16, textAlign: "center" }}>{p.render_path ? "Enciende la PC para ver el render" : "Aún no hay render"}</span>}
                  </div>
                  <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 12 }}>
                    <h3 className="rotulo-fuerte">Nota para el editor</h3>
                    <label className="campo"><span className="rotulo">Tramo (ej. 00:03–00:18)</span><input value={tramo} onChange={(e) => setTramo(e.target.value)} /></label>
                    <label className="campo"><span className="rotulo">Qué cambiar</span><textarea rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: quita el zoom; la cifra va sin animar" /></label>
                    <button className="btn" disabled={!nota.trim()} onClick={async () => { await notaTramo(p, tramo || "general", nota.trim()); setNota(""); setTramo(""); setMsg("Nota enviada al editor."); }}>Enviar nota</button>
                    {vetable && !p.vetada && <>
                      <label className="campo"><span className="rotulo">Motivo del veto</span><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: la cifra no tiene fuente" /></label>
                      <button className="btn btn-primario" disabled={!motivo.trim()} onClick={async () => { await vetar(p, motivo.trim()); setMotivo(""); setMsg("Vetada: no sale hasta que la reanudes."); }}>Vetar publicación</button>
                    </>}
                    {p.vetada && <button className="btn" onClick={async () => { await reanudar(p); setMsg("Reanudada."); }}>Reanudar salida</button>}
                    {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
                  </div>
                </div>
              </div>
            </section>
          )}

          <section className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">Guion</h2>{p.gancho_elegido && <span className="rotulo">Gancho elegido: {p.gancho_elegido}</span>}</div>
            <div className="caja-cuerpo">
              {p.guion_md ? <div style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{p.guion_md}</div> : <p className="suave" style={{ margin: 0 }}>Aún no hay guion.</p>}
            </div>
          </section>
          {p.copy_md && (
            <section className="caja"><div className="caja-cab"><h2 className="rotulo-fuerte">Copy</h2></div><div className="caja-cuerpo" style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{p.copy_md}</div></section>
          )}
        </div>

        <aside className="secundaria">
          <Clasificacion p={p} />
          <section className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">Decisiones</h2></div>
            {(aprob.datos ?? []).length === 0 && <p className="suave" style={{ margin: 0, padding: 16 }}>Sin decisiones todavía.</p>}
            {(aprob.datos ?? []).map((a) => (
              <div key={a.id} style={{ padding: "10px 16px", borderBottom: "1px dashed var(--line)" }}>
                <span className="rotulo">{fecha(a.creada_at)} · {a.autor}</span><br />
                <strong>{a.puerta}</strong> · {a.decision}{a.comentario ? ` · ${a.comentario}` : ""}
              </div>
            ))}
          </section>
          <section className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">Actividad de agentes</h2><Link className="rotulo" href="/en-vivo">En vivo ›</Link></div>
            {(evs.datos ?? []).length === 0 && <p className="suave" style={{ margin: 0, padding: 16 }}>Sin actividad.</p>}
            {(evs.datos ?? []).map((e) => (
              <div key={e.id} style={{ padding: "8px 16px", borderBottom: "1px dashed var(--line)", fontSize: 13 }}>
                <span className="rotulo">{fecha(e.creada_at, { hour: "2-digit", minute: "2-digit" })} · {e.agente}</span><br />{e.mensaje}
              </div>
            ))}
          </section>
        </aside>
      </div>
    </main>
  );
}
