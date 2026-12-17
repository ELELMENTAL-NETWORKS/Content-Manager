"use client";
import { useEffect, useRef, useState } from "react";
import { FilaIdea } from "@/components/Decisiones";
import { Puede } from "@/components/Acceso";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { AvisoWorker } from "@/components/Etiquetas";
import { encolar, fecha, useConsulta, useWorker } from "@/lib/datos";
import { ETAPAS, type Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import type { Hilo, Idea, Mensaje, Trabajo } from "@/lib/tipos";

const ATAJOS = [
  { texto: "Busca qué está funcionando sobre esto", prefijo: "Busca tendencias y evidencia (con fuente) sobre: " },
  { texto: "Afínalo en 3 ángulos", prefijo: "Dame 3 ángulos distintos para esta idea, con etapa, nivel y tipo: " },
  { texto: "Guion final listo para grabar", prefijo: "Conviértelo en una pieza nueva con guion final listo para grabar (3 ganchos, desarrollo, CTA de la etapa, notas de grabación): " },
];

function Chat() {
  const w = useWorker();
  const hilos = useConsulta<Hilo[]>("hilos", ["hilos"], () => supabase().from("hilos").select("*").order("creada_at", { ascending: false }).limit(20));
  const [hiloId, setHiloId] = useState<string | null>(null);
  // "" = conversación nueva (aún sin crear); null = la más reciente
  const actual = hiloId === "" ? null : hiloId ?? hilos.datos?.[0]?.id ?? null;
  const mensajes = useConsulta<Mensaje[]>(`msj-${actual}`, ["mensajes"], () =>
    supabase().from("mensajes").select("*").eq("hilo_id", actual ?? "00000000-0000-0000-0000-000000000000").order("creada_at"));
  const trabajos = useConsulta<Trabajo[]>(`trab-${actual}`, ["trabajos"], () =>
    supabase().from("trabajos").select("*").eq("hilo_id", actual ?? "00000000-0000-0000-0000-000000000000").in("estado", ["pendiente", "en_curso"]));
  const [texto, setTexto] = useState("");
  const [etapa, setEtapa] = useState<Etapa | "">("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const bloqueo = useRef(false);
  const solicitud = useRef<{ texto: string; id: string } | null>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const pensando = (trabajos.datos ?? []).length > 0;

  useEffect(() => { fondo.current?.scrollIntoView({ block: "end" }); }, [mensajes.datos?.length, pensando]);

  async function enviar(contenido: string) {
    if (!contenido.trim() || bloqueo.current) return;
    bloqueo.current = true; setEnviando(true); setError("");
    if (!solicitud.current || solicitud.current.texto !== contenido) solicitud.current = { texto: contenido, id: crypto.randomUUID() };
    try {
      const r = await supabase().rpc("enviar_mensaje", { p_hilo: actual, p_texto: contenido, p_etapa: etapa || null, p_solicitud: solicitud.current.id });
      if (r.error) throw r.error;
      setHiloId(r.data); setTexto(""); solicitud.current = null; await hilos.recargar(); await mensajes.recargar();
    } catch (e) { setError((e as Error).message || "No se pudo enviar. Tu texto se conserva."); }
    finally { bloqueo.current = false; setEnviando(false); }
  }

  return (
    <section className="caja" style={{ display: "flex", flexDirection: "column", minHeight: 640 }}>
      <div className="caja-cab">
        <h2 className="rotulo-fuerte">Chat con el Content Manager</h2>
        <div className="fila" style={{ gap: 6 }}>
          <label className="rotulo" htmlFor="hilo">Conversación</label>
          <select id="hilo" value={actual ?? ""} onChange={(e) => setHiloId(e.target.value || null)} style={{ minHeight: 36, border: "1px solid var(--dash)", background: "var(--paper)", maxWidth: 220 }}>
            {(hilos.datos ?? []).map((h) => <option key={h.id} value={h.id}>{h.titulo}</option>)}
            {!hilos.datos?.length && <option value="">(nueva)</option>}
          </select>
          <button className="btn btn-chico btn-tenue" onClick={() => setHiloId("")}>Nueva</button>
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12, maxHeight: 560 }}>
        <EstadoConsulta consulta={mensajes} />
        {!mensajes.cargando && !mensajes.error && (hiloId === "" || !(mensajes.datos ?? []).length) && (
          <p className="suave" style={{ margin: 0 }}>Cuéntale una idea, pide tendencias o pide un guion final. Responde tu Content Manager desde el servidor con los mismos agentes y reglas de marca; lo que proponga aparece como idea o como pieza nueva.</p>
        )}
        {hiloId !== "" && (mensajes.datos ?? []).map((m) => (
          <div key={m.id} style={{ alignSelf: m.rol === "eric" ? "flex-end" : "flex-start", maxWidth: "86%", padding: "10px 14px", whiteSpace: "pre-wrap",
            background: m.rol === "eric" ? "var(--ink)" : m.rol === "sistema" ? "var(--paper-2)" : "var(--paper)", color: m.rol === "eric" ? "var(--paper)" : undefined, border: m.rol === "eric" ? undefined : "1px solid var(--line)" }}>
            <p className="rotulo" style={{ color: m.rol === "eric" ? "#CFC6B8" : undefined, marginBottom: 4 }}>{m.rol === "eric" ? "Tú" : m.rol === "sistema" ? "Sistema" : "Content Manager"} · {fecha(m.creada_at, { hour: "2-digit", minute: "2-digit" })}</p>
            {m.contenido}
          </div>
        ))}
        {pensando && hiloId !== "" && <p className="rotulo" style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="punto-vivo on" /> El Content Manager está trabajando… (míralo en En vivo)</p>}
        <div ref={fondo} />
      </div>
      <div style={{ borderTop: "1px dashed var(--dash)", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <AvisoWorker enLinea={w.enLinea} que="Tus mensajes se guardan y se responden en cuanto la enciendas." />
        <div className="fila" style={{ gap: 6 }}>
          {ATAJOS.map((a) => <button key={a.texto} className="btn btn-chico btn-tenue" onClick={() => setTexto(a.prefijo + texto)}>{a.texto}</button>)}
        </div>
        <div className="fila" style={{ gap: 6 }} role="radiogroup" aria-label="Etapa del embudo">
          <span className="rotulo">Etapa:</span>
          {(["", "TOFU", "MOFU", "BOFU"] as const).map((e) => (
            <button key={e || "auto"} role="radio" aria-checked={etapa === e} className={`btn btn-chico ${etapa === e ? "" : "btn-tenue"}`} style={etapa === e ? { background: "var(--ink)", color: "var(--paper)" } : undefined} onClick={() => setEtapa(e)}>
              {e || "Que decida"}
            </button>
          ))}
        </div>
        <Puede capacidad="editar"><form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <label className="campo" style={{ flex: 1 }}>
            <span className="rotulo">Tu idea o pregunta</span>
            <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); enviar(texto); } }}
              placeholder="Ej.: quiero un video sobre los 3 errores al invertir en tokens agrícolas" />
          </label>
          <button className="btn btn-primario" disabled={!texto.trim() || enviando || pensando}>{enviando ? "Enviando…" : "Enviar"}</button>
        </form></Puede>
        {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
      </div>
    </section>
  );
}

export default function Ideas() {
  const w = useWorker();
  const [filtro, setFiltro] = useState<Etapa | "TODAS">("TODAS");
  const ideas = useConsulta<Idea[]>("ideas", ["ideas"], () =>
    supabase().from("ideas").select("*").eq("estado", "propuesta").order("creada_at", { ascending: false }));
  const lista = (ideas.datos ?? []).filter((i) => filtro === "TODAS" || i.etapa === filtro);
  const [pedido, setPedido] = useState(false);
  const [errorPedido, setErrorPedido] = useState("");
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [movil, setMovil] = useState("ideas");

  async function pedirPropuestas() {
    if (enviandoPedido) return;
    setEnviandoPedido(true); setErrorPedido("");
    try { await encolar("scout", { payload: { etapa: filtro === "TODAS" ? null : filtro } }); setPedido(true); }
    catch (e) { setErrorPedido((e as Error).message); }
    finally { setEnviandoPedido(false); }
  }

  return (
    <main className="marco">
      <div>
        <p className="rotulo">Propuestas del trend-scout y tus ideas</p>
        <h1 className="titulo">Ideas</h1>
      </div>
      <div className="fila ideas-movil" role="group" aria-label="Vista de Ideas"><button className="btn btn-chico" aria-pressed={movil === "ideas"} onClick={() => setMovil("ideas")}>Ideas</button><button className="btn btn-chico" aria-pressed={movil === "chat"} onClick={() => setMovil("chat")}>Conversación</button></div>
      <div className={`lado ideas-layout mostrar-${movil}`}>
        <section className="principal ideas-propuestas">
          <div className="fila" style={{ justifyContent: "space-between" }}>
            <div className="fila" style={{ gap: 6 }} role="group" aria-label="Filtrar por etapa">
              {(["TODAS", "TOFU", "MOFU", "BOFU"] as const).map((e) => (
                <button key={e} aria-pressed={filtro === e} className={`btn btn-chico ${filtro === e ? "" : "btn-tenue"}`} style={filtro === e ? { background: "var(--ink)", color: "var(--paper)" } : undefined} onClick={() => setFiltro(e)}>{e}</button>
              ))}
            </div>
            <Puede capacidad="editar"><button className="btn" onClick={pedirPropuestas} disabled={enviandoPedido}>{enviandoPedido ? "Pidiendo…" : `Pedir propuestas${filtro !== "TODAS" ? ` ${filtro}` : ""}`}</button></Puede>
          </div>
          {filtro !== "TODAS" && (
            <p className="suave" style={{ margin: 0 }}><strong>{filtro} · {ETAPAS[filtro].nombre}.</strong> {ETAPAS[filtro].objetivo}. Tipos: {ETAPAS[filtro].tipos.map((t) => t.nombre).join(", ")}.</p>
          )}
          {errorPedido && <p role="alert">{errorPedido}</p>}
          {pedido && <p role="status">Pedido registrado. Puedes seguirlo en En vivo.</p>}
          {!w.enLinea && pedido && <AvisoWorker enLinea={false} que="El pedido queda en cola." />}
          <div className="caja" style={{ padding: "4px 20px 12px" }}>
            <EstadoConsulta consulta={ideas} />
            {!ideas.cargando && !ideas.error && lista.length === 0 && <p className="suave" style={{ padding: "16px 0", margin: 0 }}>No hay propuestas {filtro !== "TODAS" ? `de ${filtro} ` : ""}pendientes. Pídelas o cuéntale una idea al chat.</p>}
            {lista.map((i) => <FilaIdea key={i.id} idea={i} />)}
          </div>
        </section>
        <div className="secundaria ideas-chat" style={{ flexBasis: 520 }}><Chat /></div>
      </div>
    </main>
  );
}
