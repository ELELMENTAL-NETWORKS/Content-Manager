"use client";
import Link from "next/link";
import { DecisionCorte, DecisionGuion, DecisionIdeaPieza, FilaIdea } from "@/components/Decisiones";
import { Mezcla } from "@/components/Mezcla";
import { fecha, urlMedia, useConsulta, useWorker } from "@/lib/datos";
import type { Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import { esperaCorteDeEric, type Aprobacion, type Idea, type Pieza } from "@/lib/tipos";

function inicioSemana() {
  const d = new Date(); const dia = (d.getDay() + 6) % 7;
  d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - dia); return d;
}

export default function Hoy() {
  const w = useWorker();
  const piezas = useConsulta<Pieza[]>("hoy-piezas", ["piezas"], () =>
    supabase().from("piezas").select("*").neq("estado", "DESCARTADA").order("actualizada_at", { ascending: false }));
  const ideas = useConsulta<Idea[]>("hoy-ideas", ["ideas"], () =>
    supabase().from("ideas").select("*").eq("estado", "propuesta").order("creada_at", { ascending: false }).limit(6));
  const autos = useConsulta<Aprobacion[]>("hoy-autos", ["aprobaciones"], () =>
    supabase().from("aprobaciones").select("*").eq("decision", "auto")
      .gte("creada_at", new Date(Date.now() - 48 * 3600e3).toISOString()).order("creada_at", { ascending: false }));

  const todas = piezas.datos ?? [];
  const guiones = todas.filter((p) => p.estado === "GUION");
  const ideasPieza = todas.filter((p) => p.estado === "IDEA");
  const cortes = todas.filter(esperaCorteDeEric);
  const propuestas = ideas.datos ?? [];
  // Cada tarjeta de la bandeja cuenta como una decisión; el número siempre coincide con lo que ves.
  const decisiones = cortes.length + guiones.length + ideasPieza.length + (propuestas.length > 0 ? 1 : 0);
  const porTitulo = new Map(todas.map((p) => [p.id, p.titulo]));

  const ahora = new Date();
  const salidas = todas.filter((p) => p.salida_at && new Date(p.salida_at) >= ahora)
    .sort((a, b) => +new Date(a.salida_at!) - +new Date(b.salida_at!)).slice(0, 5);
  const ini = inicioSemana(); const fin = new Date(ini); fin.setDate(fin.getDate() + 7);
  const semana = todas.filter((p) => p.salida_at && new Date(p.salida_at) >= ini && new Date(p.salida_at) < fin);
  const cuenta = { TOFU: 0, MOFU: 0, BOFU: 0 } as Record<Etapa, number>;
  semana.forEach((p) => { if (p.etapa) cuenta[p.etapa]++; });

  const cargando = piezas.cargando || ideas.cargando;
  const error = piezas.error || ideas.error;

  return (
    <main className="marco">
      <section className="lado" style={{ alignItems: "flex-end" }}>
        <div className="principal">
          <p className="rotulo">{fecha(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" })} · sesión diaria</p>
          <h1 className="titulo">
            {cargando ? "Cargando…" : decisiones === 0 ? "Hoy no te toca decidir nada" : decisiones === 1 ? "Hoy te toca decidir 1 cosa" : `Hoy te toca decidir ${decisiones} cosas`}
          </h1>
          <p className="suave" style={{ margin: 0, maxWidth: 640 }}>Tú decides la idea, el guion y el corte de Capital con criterio. Lo demás avanza solo, pasa la revisión de marca y puedes vetarlo hasta la hora de salida.</p>
        </div>
        <div className="secundaria" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0, border: "1px solid var(--ink)" }}>
          <div className="oscura" style={{ padding: "14px 18px" }}><p className="rotulo" style={{ color: "var(--accent-light)" }}>Te esperan</p><p className="h3" style={{ fontSize: 38 }}>{decisiones}</p></div>
          <div style={{ padding: "14px 18px", borderRight: "1px dashed var(--dash)" }}><p className="rotulo">Avanzó solo · 48 h</p><p className="h3" style={{ fontSize: 38 }}>{autos.datos?.length ?? 0}</p></div>
          <div style={{ padding: "14px 18px" }}><p className="rotulo">Salen esta semana</p><p className="h3" style={{ fontSize: 38 }}>{semana.length}</p></div>
        </div>
      </section>

      {error && <p role="alert" className="vacio" style={{ color: "var(--accent)" }}>No pude leer la base: {error}</p>}

      <section className="lado">
        <div className="principal">
          <h2 className="rotulo-fuerte">Bandeja · decides tú</h2>
          {!cargando && decisiones === 0 && (
            <p className="vacio" style={{ margin: 0 }}>Nada pendiente. Pide propuestas en <Link href="/ideas">Ideas</Link> o cuéntale una idea al Content Manager.</p>
          )}
          {cortes.map((p) => <DecisionCorte key={p.id} pieza={p} src={urlMedia(w, p.render_path)} />)}
          {guiones.map((p) => <DecisionGuion key={p.id} pieza={p} />)}
          {ideasPieza.map((p) => <DecisionIdeaPieza key={p.id} pieza={p} />)}
          {propuestas.length > 0 && (
            <article className="caja">
              <div className="caja-cab"><span className="fila" style={{ gap: 8 }}><span className="chip chip-tu">Ideas</span><span className="rotulo">{propuestas.length} propuestas nuevas</span></span><Link className="rotulo" href="/ideas">Ver todas ›</Link></div>
              <div style={{ padding: "4px 20px 12px" }}>{propuestas.map((i) => <FilaIdea key={i.id} idea={i} />)}</div>
            </article>
          )}
        </div>

        <aside className="secundaria">
          <h2 className="rotulo-fuerte">Avanzó solo · puedes vetar</h2>
          <div className="oscura">
            {(autos.datos ?? []).length === 0 && <p style={{ margin: 0, padding: 18, color: "#CFC6B8" }}>Nada avanzó solo en las últimas 48 h.</p>}
            {(autos.datos ?? []).map((a, i) => (
              <div key={a.id} style={{ padding: "14px 18px", borderTop: i ? "1px dashed #4A4640" : undefined }}>
                <p className="rotulo" style={{ color: "var(--accent-light)" }}>{a.puerta.replace("_OK", "")} · auto · {fecha(a.creada_at)}</p>
                <p className="h3" style={{ fontSize: 17, margin: "4px 0" }}>{porTitulo.get(a.pieza_id) ?? a.pieza_id}</p>
                {a.comentario && <p style={{ margin: 0, fontSize: 13, color: "#CFC6B8" }}>{a.comentario}</p>}
                <Link href={`/piezas/${encodeURIComponent(a.pieza_id)}`} className="rotulo" style={{ color: "var(--paper)", display: "inline-block", marginTop: 8 }}>Revisar o vetar ›</Link>
              </div>
            ))}
          </div>

          <h2 className="rotulo-fuerte">Próximas salidas</h2>
          <div className="caja">
            {salidas.length === 0 && <p className="suave" style={{ margin: 0, padding: 18 }}>No hay salidas programadas.</p>}
            {salidas.map((p, i) => (
              <Link key={p.id} href={`/piezas/${encodeURIComponent(p.id)}`} style={{ display: "flex", gap: 14, padding: "12px 18px", textDecoration: "none", borderTop: i ? "1px dashed var(--line)" : undefined }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 12, minWidth: 92 }}>{fecha(p.salida_at)}</span>
                <span style={{ flex: 1 }}>{p.titulo}<br /><span className="rotulo">{p.etapa ?? "sin etapa"} · {(p.redes ?? []).join(" · ")}</span></span>
              </Link>
            ))}
          </div>
          <Mezcla cuenta={cuenta} titulo="Mezcla de esta semana" />
        </aside>
      </section>
    </main>
  );
}
