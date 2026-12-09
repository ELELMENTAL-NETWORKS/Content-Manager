"use client";
import { useEffect, useRef, useState } from "react";
import { FilaIdea } from "@/components/Decisiones";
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
  const fondo = useRef<HTMLDivElement>(null);
  const pensando = (trabajos.datos ?? []).length > 0;

  useEffect(() => { fondo.current?.scrollIntoView({ block: "end" }); }, [mensajes.datos?.length, pensando]);

  async function enviar(contenido: string) {
    if (!contenido.trim()) return;
    setError("");
    let id = actual;
    const sb = supabase();
    if (!id) {
      const h = await sb.from("hilos").insert({ titulo: contenido.slice(0, 60) }).select("id").single();
      if (h.error) { setError(h.error.message); return; }
      id = h.data.id as string; setHiloId(id);
    }
    const m = await sb.from("mensajes").insert({ hilo_id: id, rol: "eric", contenido });
    if (m.error) { setError(m.error.message); return; }
    await encolar("chat", { hilo_id: id!, payload: { etapa: etapa || null } });
    setTexto("");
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
        {(hiloId === "" || !(mensajes.datos ?? []).length) && (
          <p className="suave" style={{ margin: 0 }}>Cuéntale una idea, pide tendencias o pide un guion final. Responde tu Content Manager desde la PC con los mismos agentes y reglas de marca; lo que proponga aparece como idea o como pieza nueva.</p>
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
        <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <label className="campo" style={{ flex: 1 }}>
            <span className="rotulo">Tu idea o pregunta</span>
            <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); enviar(texto); } }}
              placeholder="Ej.: quiero un video sobre los 3 errores al invertir en tokens agrícolas" />
          </label>
          <button className="btn btn-primario" disabled={!texto.trim()}>Enviar</button>
        </form>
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

  async function pedirPropuestas() {
    await encolar("scout", { payload: { etapa: filtro === "TODAS" ? null : filtro } });
    setPedido(true);
  }

  return (
    <main className="marco">
      <div>
        <p className="rotulo">Propuestas del trend-scout y tus ideas</p>
        <h1 className="titulo">Ideas</h1>
      </div>
      <div className="lado">
        <section className="principal">
          <div className="fila" style={{ justifyContent: "space-between" }}>
            <div className="fila" style={{ gap: 6 }} role="group" aria-label="Filtrar por etapa">
              {(["TODAS", "TOFU", "MOFU", "BOFU"] as const).map((e) => (
                <button key={e} aria-pressed={filtro === e} className={`btn btn-chico ${filtro === e ? "" : "btn-tenue"}`} style={filtro === e ? { background: "var(--ink)", color: "var(--paper)" } : undefined} onClick={() => setFiltro(e)}>{e}</button>
              ))}
            </div>
            <button className="btn" onClick={pedirPropuestas} disabled={pedido}>{pedido ? "Pedido: ver En vivo" : `Pedir propuestas${filtro !== "TODAS" ? ` ${filtro}` : ""}`}</button>
          </div>
          {filtro !== "TODAS" && (
            <p className="suave" style={{ margin: 0 }}><strong>{filtro} · {ETAPAS[filtro].nombre}.</strong> {ETAPAS[filtro].objetivo}. Tipos: {ETAPAS[filtro].tipos.map((t) => t.nombre).join(", ")}.</p>
          )}
          {!w.enLinea && pedido && <AvisoWorker enLinea={false} que="El pedido queda en cola." />}
          <div className="caja" style={{ padding: "4px 20px 12px" }}>
            {ideas.cargando && <p className="suave">Cargando…</p>}
            {!ideas.cargando && lista.length === 0 && <p className="suave" style={{ padding: "16px 0", margin: 0 }}>No hay propuestas {filtro !== "TODAS" ? `de ${filtro} ` : ""}pendientes. Pídelas o cuéntale una idea al chat.</p>}
            {lista.map((i) => <FilaIdea key={i.id} idea={i} />)}
          </div>
        </section>
        <div className="secundaria" style={{ flexBasis: 520 }}><Chat /></div>
      </div>
    </main>
  );
}
