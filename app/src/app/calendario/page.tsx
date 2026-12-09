"use client";
import Link from "next/link";
import { useState } from "react";
import { Mezcla } from "@/components/Mezcla";
import { fecha, useConsulta } from "@/lib/datos";
import type { Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import type { Pieza } from "@/lib/tipos";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const clave = (d: Date) => d.toLocaleDateString("en-CA");

export default function Calendario() {
  const [mes, setMes] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; });
  const ini = new Date(mes); ini.setDate(1 - ((mes.getDay() + 6) % 7));
  const fin = new Date(ini); fin.setDate(ini.getDate() + 42);
  const piezas = useConsulta<Pieza[]>(`cal-${clave(mes)}`, ["piezas"], () =>
    supabase().from("piezas").select("*").gte("salida_at", ini.toISOString()).lt("salida_at", fin.toISOString()).order("salida_at"));
  const sinFecha = useConsulta<Pieza[]>("cal-sin", ["piezas"], () =>
    supabase().from("piezas").select("*").is("salida_at", null).in("estado", ["GUION_OK", "POR_GRABAR", "CRUDO", "PLAN", "PLAN_OK", "EN_EDICION", "REVISION", "CORTE_OK", "COPY_OK"]));
  const [diaSel, setDiaSel] = useState<string | null>(null);

  const porDia = new Map<string, Pieza[]>();
  (piezas.datos ?? []).forEach((p) => { const k = clave(new Date(p.salida_at!)); porDia.set(k, [...(porDia.get(k) ?? []), p]); });
  const hoy = clave(new Date());
  const delMes = (piezas.datos ?? []).filter((p) => new Date(p.salida_at!).getMonth() === mes.getMonth());
  const cuenta = { TOFU: 0, MOFU: 0, BOFU: 0 } as Record<Etapa, number>;
  delMes.forEach((p) => { if (p.etapa) cuenta[p.etapa]++; });
  const celdas = Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); return d; });
  const seleccion = diaSel ? porDia.get(diaSel) ?? [] : [];
  const mover = (n: number) => { const d = new Date(mes); d.setMonth(d.getMonth() + n); setMes(d); setDiaSel(null); };

  return (
    <main className="marco">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="rotulo">Cuándo sale cada pieza</p><h1 className="titulo">{mes.toLocaleDateString("es-MX", { month: "long", year: "numeric" })}</h1></div>
        <div className="fila" style={{ gap: 6 }}>
          <button className="btn" onClick={() => mover(-1)} aria-label="Mes anterior">‹</button>
          <button className="btn btn-tenue" onClick={() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); setMes(d); }}>Hoy</button>
          <button className="btn" onClick={() => mover(1)} aria-label="Mes siguiente">›</button>
        </div>
      </div>
      <div className="lado">
        <section className="principal">
          <div className="caja tabla-caja">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(110px, 1fr))", minWidth: 770 }}>
              {DIAS.map((d) => <div key={d} className="rotulo" style={{ padding: "10px 12px", borderBottom: "1px solid var(--ink)" }}>{d}</div>)}
              {celdas.map((d) => {
                const k = clave(d); const items = porDia.get(k) ?? []; const otroMes = d.getMonth() !== mes.getMonth();
                return (
                  <button key={k} onClick={() => setDiaSel(k)} aria-pressed={diaSel === k} aria-label={`${d.toLocaleDateString("es-MX", { day: "numeric", month: "long" })}: ${items.length} salidas`}
                    style={{ textAlign: "left", minHeight: 104, padding: 8, border: "none", borderRight: "1px dashed var(--line)", borderBottom: "1px dashed var(--line)", cursor: "pointer",
                      background: diaSel === k ? "var(--paper)" : "var(--blanco)", opacity: otroMes ? 0.45 : 1, display: "flex", flexDirection: "column", gap: 4, boxShadow: k === hoy ? "inset 0 3px 0 var(--accent)" : undefined }}>
                    <span style={{ fontFamily: "var(--display)", fontWeight: 600, fontSize: 18 }}>{d.getDate()}</span>
                    {items.slice(0, 3).map((p) => (
                      <span key={p.id} className={`chip chip-${p.etapa ?? "TOFU"}`} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%", fontWeight: 400, letterSpacing: ".04em", textTransform: "none", fontFamily: "var(--body)", fontSize: 11, opacity: p.estado === "PROGRAMADO" || p.estado === "PUBLICADO" ? 1 : 0.7 }}>
                        {fecha(p.salida_at, { hour: "2-digit", minute: "2-digit" })} {p.titulo}
                      </span>
                    ))}
                    {items.length > 3 && <span className="rotulo">+{items.length - 3}</span>}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="suave" style={{ margin: 0, fontSize: 13 }}>Color = etapa (claro TOFU, oscuro MOFU, escarlata BOFU). Atenuado = aún en producción; la hora es tentativa.</p>
        </section>
        <aside className="secundaria">
          <section className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">{diaSel ? new Date(diaSel + "T12:00").toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }) : "Elige un día"}</h2></div>
            {diaSel && seleccion.length === 0 && <p className="suave" style={{ margin: 0, padding: 16 }}>No sale nada ese día.</p>}
            {seleccion.map((p) => (
              <Link key={p.id} href={`/piezas/${encodeURIComponent(p.id)}`} style={{ display: "block", padding: "10px 16px", borderBottom: "1px dashed var(--line)", textDecoration: "none" }}>
                <span className="rotulo">{fecha(p.salida_at, { hour: "2-digit", minute: "2-digit" })} · {p.estado} · {(p.redes ?? []).join(" · ")}</span><br />{p.titulo}
              </Link>
            ))}
          </section>
          <Mezcla cuenta={cuenta} titulo="Mezcla del mes" />
          <section className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">En producción sin fecha</h2><span className="rotulo">{(sinFecha.datos ?? []).length}</span></div>
            {(sinFecha.datos ?? []).map((p) => (
              <Link key={p.id} href={`/piezas/${encodeURIComponent(p.id)}`} style={{ display: "block", padding: "10px 16px", borderBottom: "1px dashed var(--line)", textDecoration: "none" }}>
                <span className="rotulo">{p.etapa ?? "sin etapa"} · {p.estado}</span><br />{p.titulo}
              </Link>
            ))}
          </section>
        </aside>
      </div>
    </main>
  );
}
