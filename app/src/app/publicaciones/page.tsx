"use client";
import Link from "next/link";
import { useState } from "react";
import { fecha, useConsulta } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import type { Pieza, Publicacion } from "@/lib/tipos";
import { OpcionesTiktok, TIKTOK_VACIO, opcionesTiktok, validarTiktok, type CuentaTiktok, type ElegidoTiktok } from "@/components/OpcionesTiktok";

const REDES = ["IG", "TikTok", "YT Shorts", "YT"];

export default function Publicaciones() {
  const pubs = useConsulta<(Publicacion & { piezas: Pick<Pieza, "titulo" | "etapa"> | null })[]>("pubs", ["publicaciones"], () =>
    supabase().from("publicaciones").select("*, piezas(titulo, etapa)").order("publicada_at", { ascending: false, nullsFirst: true }));
  const piezas = useConsulta<Pieza[]>("pubs-piezas", ["piezas"], () =>
    supabase().from("piezas").select("*").in("estado", ["CORTE_OK", "COPY_OK", "PROGRAMADO", "PUBLICADO", "MEDIDO"]).order("actualizada_at", { ascending: false }));
  const [red, setRed] = useState("");
  const [form, setForm] = useState({ pieza_id: "", red: "IG", url: "", publicada_at: "" });
  const [error, setError] = useState("");
  const lista = (pubs.datos ?? []).filter((p) => !red || p.red === red);
  const conVideo = (piezas.datos ?? []).filter((p) => p.render_nube && ["CORTE_OK", "COPY_OK", "PROGRAMADO"].includes(p.estado));
  const vacio = { pieza_id: "", red: "IG", cuando: "", titulo: "", texto: "" };
  const [prog, setProg] = useState(vacio);
  const [errorProg, setErrorProg] = useState("");
  const esYT = prog.red === "YT Shorts" || prog.red === "YT";
  const esTT = prog.red === "TikTok";
  const [tt, setTt] = useState<ElegidoTiktok>(TIKTOK_VACIO);
  const cuentaTT = useConsulta<{ datos: CuentaTiktok | null } | null>("conex-tiktok", ["conexiones"], () =>
    supabase().from("conexiones").select("datos").eq("id", "tiktok").maybeSingle());
  const DESTINO: Record<string, string> = { IG: "Instagram (@capitalmorganen)", "YT Shorts": "YouTube Shorts (CapitalMorgan)", YT: "YouTube (CapitalMorgan)", TikTok: "TikTok (@capitalmorganen)" };

  // Programar = OK de Eric para esa pieza, esa red y esa fecha. El worker lo publica al llegar la hora.
  async function programar(e: React.FormEvent) {
    e.preventDefault(); setErrorProg("");
    if (esTT) { const m = validarTiktok(tt); if (m) { setErrorProg(m); return; } }
    if (!esYT && prog.texto.length > 2200) { setErrorProg("Instagram acepta máximo 2,200 caracteres en el texto."); return; }
    if (prog.red === "IG" && (prog.texto.match(/#/g) ?? []).length > 30) { setErrorProg("Instagram acepta máximo 30 hashtags."); return; }
    if (esYT && !prog.titulo.trim()) { setErrorProg("YouTube necesita un título."); return; }
    if (esYT && /[<>]/.test(prog.titulo + prog.texto)) { setErrorProg("YouTube no acepta los signos < ni >."); return; }
    const pieza = conVideo.find((p) => p.id === prog.pieza_id);
    const cuando = new Date(prog.cuando);
    if (!window.confirm(`¿Publicar «${pieza?.titulo}» en ${DESTINO[prog.red]} el ${cuando.toLocaleString("es-MX")}?`)) return;
    // YouTube: el worker toma la primera línea como título y el resto como descripción.
    const texto = esYT ? `${prog.titulo.trim().replace(/\r?\n/g, " ")}\n\n${prog.texto}` : prog.texto;
    const r = await supabase().from("publicaciones").insert({
      pieza_id: prog.pieza_id, red: prog.red, estado: "programada", programada_at: cuando.toISOString(), texto,
      ...(esTT ? { opciones: opcionesTiktok(tt) } : {}),
    });
    if (r.error) { setErrorProg(r.error.message); return; }
    await supabase().from("piezas").update({ estado: "PROGRAMADO" }).eq("id", prog.pieza_id).in("estado", ["CORTE_OK", "COPY_OK"]);
    setProg({ ...vacio, red: prog.red }); setTt(TIKTOK_VACIO);
  }

  async function cancelar(id: string) {
    if (!window.confirm("¿Cancelar esta publicación programada?")) return;
    await supabase().from("publicaciones").update({ estado: "cancelada" }).eq("id", id).eq("estado", "programada");
  }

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
                {!pubs.cargando && !pubs.error && lista.length === 0 && <tr><td colSpan={6} className="suave">Aún no hay publicaciones registradas.</td></tr>}
                {lista.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/piezas/${encodeURIComponent(p.pieza_id)}`}>{p.piezas?.titulo ?? p.pieza_id}</Link></td>
                    <td>{p.piezas?.etapa ? <span className={`chip chip-${p.piezas.etapa}`}>{p.piezas.etapa}</span> : "—"}</td>
                    <td>{p.red}</td>
                    <td>
                      {p.estado}
                      {p.estado === "programada" && <> · <button className="btn btn-chico btn-tenue" onClick={() => cancelar(p.id)}>Cancelar</button></>}
                      {p.error && <div className="suave" style={{ fontSize: 12, color: p.estado === "fallida" ? "var(--accent)" : undefined }}>{p.error}</div>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{fecha(p.publicada_at ?? p.programada_at)}</td>
                    <td>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">Abrir ›</a> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="secundaria">
          <form className="caja" onSubmit={programar}>
            <div className="caja-cab"><h2 className="rotulo-fuerte">Programar publicación</h2></div>
            <div className="caja-cuerpo">
              <p className="suave" style={{ margin: 0, fontSize: 13 }}>Se publica sola a la hora que elijas (tu PC con el worker debe estar encendida). Solo aparecen piezas con el video final en la nube. En TikTok, mientras la app no pase la revisión, los videos quedan privados.</p>
              <label className="campo"><span className="rotulo">Red</span>
                <select value={prog.red} onChange={(e) => setProg({ ...prog, red: e.target.value })}>
                  <option value="IG">Instagram</option><option value="YT Shorts">YouTube Shorts</option><option value="YT">YouTube (video largo)</option><option value="TikTok">TikTok</option>
                </select>
              </label>
              <label className="campo"><span className="rotulo">Pieza</span>
                <select required value={prog.pieza_id} onChange={(e) => setProg({ ...prog, pieza_id: e.target.value })}>
                  <option value="">{conVideo.length ? "Elige…" : "Ninguna pieza lista todavía"}</option>{conVideo.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
                </select>
              </label>
              <label className="campo"><span className="rotulo">Fecha y hora</span><input required type="datetime-local" value={prog.cuando} onChange={(e) => setProg({ ...prog, cuando: e.target.value })} /></label>
              {esYT && (
                <label className="campo"><span className="rotulo">Título ({prog.titulo.length}/100)</span>
                  <input required maxLength={100} value={prog.titulo} onChange={(e) => setProg({ ...prog, titulo: e.target.value })} />
                </label>
              )}
              <label className="campo"><span className="rotulo">{esYT ? `Descripción (${prog.texto.length}/4900)` : `Texto (${prog.texto.length}/2200)`}</span>
                <textarea rows={6} maxLength={esYT ? 4900 : undefined} value={prog.texto} onChange={(e) => setProg({ ...prog, texto: e.target.value })} placeholder={esYT ? "Descripción y hashtags" : "Caption y hashtags, tal cual"} />
              </label>
              {prog.pieza_id && conVideo.find((p) => p.id === prog.pieza_id)?.copy_md && (
                <button type="button" className="btn btn-chico btn-tenue" onClick={() => setProg({ ...prog, texto: conVideo.find((p) => p.id === prog.pieza_id)?.copy_md ?? "" })}>Traer copy.md para editarlo</button>
              )}
              {esTT && <OpcionesTiktok cuenta={cuentaTT.datos?.datos ?? null} valor={tt} cambiar={setTt} />}
              <button className="btn btn-primario" disabled={!conVideo.length || (esTT && !!validarTiktok(tt))}>Programar</button>
              {errorProg && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{errorProg}</p>}
            </div>
          </form>
          <form className="caja" onSubmit={registrar}>
            <div className="caja-cab"><h2 className="rotulo-fuerte">Registrar publicación</h2></div>
            <div className="caja-cuerpo">
              <p className="suave" style={{ margin: 0, fontSize: 13 }}>Para TikTok, YouTube o lo que subas a mano: regístralo aquí para tenerlo en el historial.</p>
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
