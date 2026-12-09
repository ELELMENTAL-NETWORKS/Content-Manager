"use client";
import Link from "next/link";
import { useState } from "react";
import { EtiquetaEtapa } from "@/components/Etiquetas";
import { useConsulta } from "@/lib/datos";
import { PILARES, type Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import { COLUMNAS, esperaAEric, type Pieza } from "@/lib/tipos";

export default function Tablero() {
  const piezas = useConsulta<Pieza[]>("tablero", ["piezas"], () =>
    supabase().from("piezas").select("*").neq("estado", "DESCARTADA").order("actualizada_at", { ascending: false }));
  const [etapa, setEtapa] = useState<Etapa | "">("");
  const [pilar, setPilar] = useState<string>("");
  const lista = (piezas.datos ?? []).filter((p) => (!etapa || p.etapa === etapa) && (!pilar || p.pilar === pilar));

  return (
    <main className="marco" style={{ maxWidth: "none" }}>
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="rotulo">En qué paso va cada pieza</p><h1 className="titulo">Piezas</h1></div>
        <div className="fila" style={{ gap: 8 }}>
          <label className="campo"><span className="rotulo">Etapa</span>
            <select value={etapa} onChange={(e) => setEtapa(e.target.value as Etapa | "")}><option value="">Todas</option><option>TOFU</option><option>MOFU</option><option>BOFU</option></select>
          </label>
          <label className="campo"><span className="rotulo">Pilar</span>
            <select value={pilar} onChange={(e) => setPilar(e.target.value)}><option value="">Todos</option>{PILARES.map((p) => <option key={p}>{p}</option>)}</select>
          </label>
        </div>
      </div>
      {piezas.error && <p role="alert" className="vacio" style={{ color: "var(--accent)" }}>{piezas.error}</p>}
      <div className="tabla-caja caja">
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${COLUMNAS.length}, minmax(220px, 1fr))`, minWidth: COLUMNAS.length * 220 }}>
          {COLUMNAS.map((c, i) => {
            const de = lista.filter((p) => c.estados.includes(p.estado));
            return (
              <section key={c.nombre} style={{ borderRight: i < COLUMNAS.length - 1 ? "1px dashed var(--dash)" : undefined, background: i % 2 ? "var(--blanco)" : "#FFFCF7", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "12px 14px", borderBottom: "1px dashed var(--dash)", display: "flex", justifyContent: "space-between" }}>
                  <h2 className="rotulo-fuerte">{c.nombre}</h2><span className="rotulo">{de.length}</span>
                </div>
                <p className="rotulo" style={{ padding: "6px 14px", borderBottom: "1px dashed var(--line)", fontSize: 10 }}>{c.estados.join(" · ")}</p>
                <div style={{ padding: 10, display: "flex", flexDirection: "column", gap: 10, minHeight: 420 }}>
                  {de.length === 0 && <p className="suave" style={{ fontSize: 13, margin: 4 }}>—</p>}
                  {de.map((p) => {
                    const tu = esperaAEric(p);
                    const agente = !tu && p.espera_a && p.espera_a !== "Eric";
                    return (
                      <Link key={p.id} href={`/piezas/${encodeURIComponent(p.id)}`}
                        style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, textDecoration: "none",
                          background: agente ? "var(--ink)" : "var(--blanco)", color: agente ? "var(--paper)" : "var(--ink)",
                          border: tu ? "2px solid var(--accent)" : agente ? "1px solid var(--ink)" : "1px solid var(--dash)" }}>
                        <span className="fila" style={{ justifyContent: "space-between", gap: 6 }}>
                          <span style={{ fontFamily: "var(--mono)", fontSize: 10, fontWeight: 700, letterSpacing: ".1em", color: tu ? "var(--accent)" : agente ? "var(--accent-light)" : undefined }}>{p.estado}{p.vetada ? " · VETADA" : ""}</span>
                          <span style={{ fontFamily: "var(--mono)", fontSize: 10 }}>{p.formato}</span>
                        </span>
                        <span className="h3" style={{ fontSize: 16 }}>{p.titulo}</span>
                        <EtiquetaEtapa etapa={p.etapa} />
                        {p.siguiente_paso && <span style={{ fontSize: 12, paddingTop: 6, borderTop: "1px dashed var(--line)" }}>{p.siguiente_paso}</span>}
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <p className="suave" style={{ margin: 0, fontSize: 13 }}>Borde escarlata = espera tu decisión. Fondo oscuro = un agente trabaja en ella. Cada tarjeta abre su propia ficha.</p>
    </main>
  );
}
