"use client";
import Link from "next/link";
import { useState } from "react";
import { fecha, useConsulta } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import type { Pieza, Publicacion } from "@/lib/tipos";

const REDES = ["IG", "TikTok", "YT Shorts", "YT"];

export default function Publicaciones() {
  const pubs = useConsulta<(Publicacion & { piezas: Pick<Pieza, "titulo" | "etapa"> | null })[]>("pubs", ["publicaciones"], () =>
    supabase().from("publicaciones").select("*, piezas(titulo, etapa)").order("publicada_at", { ascending: false, nullsFirst: true }));
  const piezas = useConsulta<Pieza[]>("pubs-piezas", ["piezas"], () =>
    supabase().from("piezas").select("*").in("estado", ["COPY_OK", "PROGRAMADO", "PUBLICADO", "MEDIDO"]).order("actualizada_at", { ascending: false }));
  const [red, setRed] = useState("");
  const [form, setForm] = useState({ pieza_id: "", red: "IG", url: "", publicada_at: "" });
  const [error, setError] = useState("");
  const lista = (pubs.datos ?? []).filter((p) => !red || p.red === red);

  async function registrar(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const r = await supabase().from("publicaciones").insert({
      pieza_id: form.pieza_id, red: form.red, url: form.url || null, estado: "publicada",
      publicada_at: form.publicada_at ? new Date(form.publicada_at).toISOString() : new Date().toISOString(),
    });
    if (r.error) { setError(r.error.message); return; }
    await supabase().from("piezas").update({ estado: "PUBLICADO" }).eq("id", form.pieza_id).in("estado", ["COPY_OK", "PROGRAMADO"]);
    setForm({ ...form, url: "" });
  }

  return (
    <main className="marco">
      <div><p className="rotulo">Lo que ya salió y lo que está por salir, por red</p><h1 className="titulo">Publicaciones</h1></div>
      <div className="lado">
        <section className="principal">
          <div className="fila" style={{ gap: 6 }} role="group" aria-label="Filtrar por red">
            {["", ...REDES].map((r) => <button key={r || "todas"} aria-pressed={red === r} className={`btn btn-chico ${red === r ? "" : "btn-tenue"}`} style={red === r ? { background: "var(--ink)", color: "var(--paper)" } : undefined} onClick={() => setRed(r)}>{r || "Todas"}</button>)}
          </div>
          <div className="caja tabla-caja">
            <table>
              <thead><tr><th>Pieza</th><th>Etapa</th><th>Red</th><th>Estado</th><th>Fecha</th><th>Enlace</th></tr></thead>
              <tbody>
                {lista.length === 0 && <tr><td colSpan={6} className="suave">Aún no hay publicaciones registradas.</td></tr>}
                {lista.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/piezas/${encodeURIComponent(p.pieza_id)}`}>{p.piezas?.titulo ?? p.pieza_id}</Link></td>
                    <td>{p.piezas?.etapa ? <span className={`chip chip-${p.piezas.etapa}`}>{p.piezas.etapa}</span> : "—"}</td>
                    <td>{p.red}</td>
                    <td>{p.estado}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{fecha(p.publicada_at ?? p.programada_at)}</td>
                    <td>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">Abrir ›</a> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="secundaria">
          <form className="caja" onSubmit={registrar}>
            <div className="caja-cab"><h2 className="rotulo-fuerte">Registrar publicación</h2></div>
            <div className="caja-cuerpo">
              <p className="suave" style={{ margin: 0, fontSize: 13 }}>Mientras no haya publicación automática, registra aquí lo que subiste a mano para medirlo.</p>
              <label className="campo"><span className="rotulo">Pieza</span>
                <select required value={form.pieza_id} onChange={(e) => setForm({ ...form, pieza_id: e.target.value })}>
                  <option value="">Elige…</option>{(piezas.datos ?? []).map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
                </select>
              </label>
              <label className="campo"><span className="rotulo">Red</span>
                <select value={form.red} onChange={(e) => setForm({ ...form, red: e.target.value })}>{REDES.map((r) => <option key={r}>{r}</option>)}</select>
              </label>
              <label className="campo"><span className="rotulo">Enlace</span><input type="url" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://" /></label>
              <label className="campo"><span className="rotulo">Fecha y hora</span><input type="datetime-local" value={form.publicada_at} onChange={(e) => setForm({ ...form, publicada_at: e.target.value })} /></label>
              <button className="btn btn-primario">Registrar</button>
              {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
            </div>
          </form>
        </aside>
      </div>
    </main>
  );
}
