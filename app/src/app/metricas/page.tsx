"use client";
import { useState } from "react";
import { fecha, useConsulta } from "@/lib/datos";
import { ETAPAS, type Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import type { Metrica, Pieza, Publicacion } from "@/lib/tipos";

type Fila = Metrica & { publicaciones: (Pick<Publicacion, "red" | "url" | "publicada_at" | "pieza_id"> & { piezas: Pick<Pieza, "titulo" | "etapa"> | null }) | null };

const CAMPOS: { id: keyof Metrica; nombre: string }[] = [
  { id: "vistas", nombre: "Vistas" }, { id: "alcance", nombre: "Alcance" }, { id: "seguidores", nombre: "Seguidores" },
  { id: "me_gusta", nombre: "Me gusta" }, { id: "comentarios", nombre: "Comentarios" }, { id: "guardados", nombre: "Guardados" },
  { id: "compartidos", nombre: "Compartidos" }, { id: "retencion_pct", nombre: "Retención %" }, { id: "clics", nombre: "Clics" },
  { id: "mensajes", nombre: "Mensajes" }, { id: "registros", nombre: "Registros" },
];

// Lo que importa en cada etapa (ESTRATEGIA_ORGANICA.md §1)
const CLAVE: Record<Etapa, { id: keyof Metrica; nombre: string }[]> = {
  TOFU: [{ id: "vistas", nombre: "Vistas" }, { id: "seguidores", nombre: "Seguidores ganados" }, { id: "compartidos", nombre: "Compartidos" }],
  MOFU: [{ id: "guardados", nombre: "Guardados" }, { id: "comentarios", nombre: "Comentarios" }, { id: "mensajes", nombre: "Mensajes" }],
  BOFU: [{ id: "mensajes", nombre: "Mensajes" }, { id: "registros", nombre: "Registros" }, { id: "clics", nombre: "Clics" }],
};

const n = (v: number | null | undefined) => (v == null ? "—" : new Intl.NumberFormat("es-MX").format(v));

export default function Metricas() {
  const [ventana, setVentana] = useState<"48h" | "7d" | "30d">("7d");
  const datos = useConsulta<Fila[]>(`met-${ventana}`, ["metricas", "publicaciones"], () =>
    supabase().from("metricas").select("*, publicaciones(red, url, publicada_at, pieza_id, piezas(titulo, etapa))").eq("ventana", ventana).order("registrada_at", { ascending: false }));
  const pubs = useConsulta<(Publicacion & { piezas: Pick<Pieza, "titulo"> | null })[]>("met-pubs", ["publicaciones"], () =>
    supabase().from("publicaciones").select("*, piezas(titulo)").eq("estado", "publicada").order("publicada_at", { ascending: false }));
  const [form, setForm] = useState<Record<string, string>>({ publicacion_id: "", ventana: "48h" });
  const [error, setError] = useState("");
  const filas = datos.datos ?? [];

  const suma = (e: Etapa, campo: keyof Metrica) => filas.filter((f) => f.publicaciones?.piezas?.etapa === e)
    .reduce((s, f) => s + (Number(f[campo]) || 0), 0);
  const cuantas = (e: Etapa) => filas.filter((f) => f.publicaciones?.piezas?.etapa === e).length;

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault(); setError("");
    const fila: Record<string, unknown> = { publicacion_id: form.publicacion_id, ventana: form.ventana };
    CAMPOS.forEach((c) => { if (form[c.id] !== undefined && form[c.id] !== "") fila[c.id] = Number(form[c.id]); });
    const r = await supabase().from("metricas").upsert(fila, { onConflict: "publicacion_id,ventana" });
    if (r.error) setError(r.error.message); else setForm({ publicacion_id: "", ventana: form.ventana });
  }

  return (
    <main className="marco">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="rotulo">Cada etapa se mide con lo suyo</p><h1 className="titulo">Métricas</h1></div>
        <div className="fila" style={{ gap: 6 }} role="radiogroup" aria-label="Ventana de medición">
          {(["48h", "7d", "30d"] as const).map((v) => <button key={v} role="radio" aria-checked={ventana === v} className={`btn btn-chico ${ventana === v ? "" : "btn-tenue"}`} style={ventana === v ? { background: "var(--ink)", color: "var(--paper)" } : undefined} onClick={() => setVentana(v)}>A {v}</button>)}
        </div>
      </div>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 16 }}>
        {(Object.keys(ETAPAS) as Etapa[]).map((e) => (
          <div key={e} className={e === "MOFU" ? "oscura" : "caja"} style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="fila" style={{ justifyContent: "space-between" }}>
              <span className={`chip chip-${e}`} style={e === "MOFU" ? { borderColor: "var(--paper)" } : undefined}>{e}</span>
              <span className="rotulo">{cuantas(e)} publicaciones medidas</span>
            </div>
            <p style={{ margin: 0, fontSize: 13, opacity: .85 }}>{ETAPAS[e].objetivo}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              {CLAVE[e].map((c) => (
                <div key={c.id}>
                  <p className="h3" style={{ fontSize: 28, fontVariantNumeric: "tabular-nums" }}>{cuantas(e) ? n(suma(e, c.id)) : "—"}</p>
                  <p className="rotulo" style={{ fontSize: 10 }}>{c.nombre}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <div className="lado">
        <section className="principal">
          <h2 className="rotulo-fuerte">Por publicación · a {ventana}</h2>
          <div className="caja tabla-caja">
            <table>
              <thead><tr><th>Pieza</th><th>Red</th><th>Etapa</th><th className="num">Vistas</th><th className="num">Seguidores</th><th className="num">Guardados</th><th className="num">Coment.</th><th className="num">Mensajes</th><th className="num">Registros</th><th className="num">Ret. %</th></tr></thead>
              <tbody>
                {!datos.cargando && !datos.error && filas.length === 0 && <tr><td colSpan={10} className="suave">Sin métricas a {ventana}. El publicador las registra a 48 h y 7 días, o captúralas aquí.</td></tr>}
                {filas.map((f) => (
                  <tr key={f.id}>
                    <td>{f.publicaciones?.url ? <a href={f.publicaciones.url} target="_blank" rel="noreferrer">{f.publicaciones?.piezas?.titulo}</a> : f.publicaciones?.piezas?.titulo}<br /><span className="rotulo">{fecha(f.publicaciones?.publicada_at ?? null, { day: "numeric", month: "short" })}</span></td>
                    <td>{f.publicaciones?.red}</td>
                    <td>{f.publicaciones?.piezas?.etapa ? <span className={`chip chip-${f.publicaciones.piezas.etapa}`}>{f.publicaciones.piezas.etapa}</span> : "—"}</td>
                    <td className="num">{n(f.vistas)}</td><td className="num">{n(f.seguidores)}</td><td className="num">{n(f.guardados)}</td>
                    <td className="num">{n(f.comentarios)}</td><td className="num">{n(f.mensajes)}</td><td className="num">{n(f.registros)}</td><td className="num">{f.retencion_pct ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="secundaria">
          <form className="caja" onSubmit={guardar}>
            <div className="caja-cab"><h2 className="rotulo-fuerte">Capturar métricas</h2></div>
            <div className="caja-cuerpo">
              <label className="campo"><span className="rotulo">Publicación</span>
                <select required value={form.publicacion_id} onChange={(e) => setForm({ ...form, publicacion_id: e.target.value })}>
                  <option value="">Elige…</option>{(pubs.datos ?? []).map((p) => <option key={p.id} value={p.id}>{p.piezas?.titulo} · {p.red}</option>)}
                </select>
              </label>
              <label className="campo"><span className="rotulo">Ventana</span>
                <select value={form.ventana} onChange={(e) => setForm({ ...form, ventana: e.target.value })}><option value="48h">48 h</option><option value="7d">7 días</option><option value="30d">30 días</option></select>
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                {CAMPOS.map((c) => (
                  <label key={c.id} className="campo"><span className="rotulo">{c.nombre}</span>
                    <input type="number" min={0} step={c.id === "retencion_pct" ? "0.1" : "1"} inputMode="decimal" value={form[c.id] ?? ""} onChange={(e) => setForm({ ...form, [c.id]: e.target.value })} />
                  </label>
                ))}
              </div>
              <button className="btn btn-primario">Guardar</button>
              {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
            </div>
          </form>
        </aside>
      </div>
    </main>
  );
}
