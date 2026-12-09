"use client";
import Link from "next/link";
import { useState } from "react";
import { useConsulta } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import type { CampanaDM, Conexion, Pieza } from "@/lib/tipos";

type Resumen = { id: string; comentarios: number; dms: number; clics: number };

const VACIA = {
  id: "", nombre: "", palabra: "", red: "IG", pieza_id: "", recurso_tipo: "herramienta", recurso_nombre: "", recurso_url: "",
  respuestas: "¡Listo, {nombre}! Te lo mandé por mensaje.\nYa va en camino a tu bandeja.\nRevisa tus mensajes, ahí está.",
  mensaje_dm: "Hola {nombre}, aquí está lo que te prometí en el video:\n{enlace}\n\nSi lo usas, cuéntame cómo te fue.",
  pedir_seguir: false, seguimiento_dm: "", estado: "borrador", proveedor: "ninguno", proveedor_ref: "",
};
type Form = typeof VACIA;

const ESTADOS: CampanaDM["estado"][] = ["borrador", "lista", "activa", "pausada", "terminada"];

function desde(c: CampanaDM): Form {
  return {
    id: c.id, nombre: c.nombre, palabra: c.palabra, red: c.red, pieza_id: c.pieza_id ?? "", recurso_tipo: c.recurso_tipo,
    recurso_nombre: c.recurso_nombre ?? "", recurso_url: c.recurso_url ?? "", respuestas: c.respuesta_publica.join("\n"),
    mensaje_dm: c.mensaje_dm, pedir_seguir: c.pedir_seguir, seguimiento_dm: c.seguimiento_dm ?? "", estado: c.estado,
    proveedor: c.proveedor, proveedor_ref: c.proveedor_ref ?? "",
  };
}

/** Texto para armar el flujo a mano en ManyChat (Instagram → Comment Automation). */
function paraManyChat(f: Form, pieza?: Pieza) {
  const enlace = f.recurso_url || "[ENLACE DEL RECURSO]";
  return [
    `CAMPAÑA: ${f.nombre}`,
    `Trigger: comentario en ${pieza ? `la publicación «${pieza.titulo}»` : "una publicación específica"} que contenga la palabra ${f.palabra}`,
    `Respuesta pública (rotar):`,
    ...f.respuestas.split("\n").filter(Boolean).map((r) => `  - ${r.replaceAll("{nombre}", "{{first_name}}")}`),
    f.pedir_seguir ? `Condición: pedir que siga la cuenta antes de mandar el recurso` : "",
    `DM: ${f.mensaje_dm.replaceAll("{nombre}", "{{first_name}}").replaceAll("{enlace}", enlace)}`,
    f.seguimiento_dm ? `Seguimiento (24 h): ${f.seguimiento_dm.replaceAll("{nombre}", "{{first_name}}")}` : "",
  ].filter(Boolean).join("\n");
}

export default function Automatizaciones() {
  const campanas = useConsulta<CampanaDM[]>("campanas", ["campanas_dm"], () => supabase().from("campanas_dm").select("*").order("creada_at", { ascending: false }));
  const resumen = useConsulta<Resumen[]>("campanas-res", ["interacciones_dm"], () => supabase().from("campanas_dm_resumen").select("*"));
  const piezas = useConsulta<Pieza[]>("campanas-piezas", ["piezas"], () => supabase().from("piezas").select("*").neq("estado", "DESCARTADA").order("actualizada_at", { ascending: false }));
  const conexion = useConsulta<Conexion[]>("con-manychat", ["conexiones"], () => supabase().from("conexiones").select("*").in("id", ["manychat", "instagram"]));
  const [f, setF] = useState<Form | null>(null);
  const [error, setError] = useState("");
  const [copiado, setCopiado] = useState(false);

  const manychat = conexion.datos?.find((c) => c.id === "manychat");
  const conectado = manychat?.estado === "conectada";
  const porId = new Map((resumen.datos ?? []).map((r) => [r.id, r]));
  const piezaDe = (id: string | null | undefined) => (piezas.datos ?? []).find((p) => p.id === id);
  const set = (cambio: Partial<Form>) => setF((x) => (x ? { ...x, ...cambio } : x));

  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (!f) return; setError("");
    const fila = {
      nombre: f.nombre.trim(), palabra: f.palabra.trim().toUpperCase(), red: f.red, pieza_id: f.pieza_id || null,
      recurso_tipo: f.recurso_tipo, recurso_nombre: f.recurso_nombre || null, recurso_url: f.recurso_url || null,
      respuesta_publica: f.respuestas.split("\n").map((s) => s.trim()).filter(Boolean), mensaje_dm: f.mensaje_dm,
      pedir_seguir: f.pedir_seguir, seguimiento_dm: f.seguimiento_dm || null, estado: f.estado, proveedor: f.proveedor,
      proveedor_ref: f.proveedor_ref || null,
    };
    const r = f.id ? await supabase().from("campanas_dm").update(fila).eq("id", f.id) : await supabase().from("campanas_dm").insert(fila);
    if (r.error) setError(r.error.message.includes("campanas_dm_palabra_activa") ? `La palabra ${fila.palabra} ya está lista o activa en otra campaña de ${f.red}.` : r.error.message);
    else setF(null);
  }

  const pieza = piezaDe(f?.pieza_id);
  const enlace = f?.recurso_url || "[enlace]";

  return (
    <main className="marco">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="rotulo">«Comenta la palabra y te lo mando por DM»</p><h1 className="titulo">Automatizaciones</h1></div>
        {!f && <button className="btn btn-primario" onClick={() => { setF({ ...VACIA }); setCopiado(false); }}>Nueva campaña</button>}
      </div>

      {!conectado && (
        <p className="vacio" style={{ margin: 0, textAlign: "left" }}>
          <strong>ManyChat todavía no está conectado.</strong> Diseña aquí la campaña y márcala como <em>lista</em>; con «Copiar para ManyChat» te llevas el flujo armado. Cuando tengas la cuenta, se conecta en <Link href="/conexiones">Conexiones</Link> y las métricas de comentarios, DMs y clics llegan solas.
        </p>
      )}

      {f && (
        <form onSubmit={guardar} className="lado">
          <section className="principal">
            <div className="caja">
              <div className="caja-cab"><h2 className="rotulo-fuerte">{f.id ? "Editar campaña" : "Nueva campaña"}</h2><button type="button" className="btn btn-chico btn-tenue" onClick={() => setF(null)}>Cancelar</button></div>
              <div className="caja-cuerpo">
                <div className="rejilla-2">
                  <label className="campo"><span className="rotulo">Nombre interno</span><input required value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej.: Plantilla de agentes" /></label>
                  <label className="campo"><span className="rotulo">Palabra que comentan</span>
                    <input required value={f.palabra} onChange={(e) => set({ palabra: e.target.value.toUpperCase().replace(/\s+/g, "") })} placeholder="AGENTES" style={{ fontFamily: "var(--mono)", letterSpacing: ".12em" }} />
                  </label>
                  <label className="campo"><span className="rotulo">Red</span>
                    <select value={f.red} onChange={(e) => set({ red: e.target.value })}><option value="IG">Instagram</option><option value="FB">Facebook</option><option value="TikTok">TikTok</option><option value="YT">YouTube</option></select>
                  </label>
                  <label className="campo"><span className="rotulo">Video donde se pide</span>
                    <select value={f.pieza_id} onChange={(e) => set({ pieza_id: e.target.value })}>
                      <option value="">Sin pieza todavía</option>
                      {(piezas.datos ?? []).map((p) => <option key={p.id} value={p.id}>{p.etapa ? `[${p.etapa}] ` : ""}{p.titulo}</option>)}
                    </select>
                  </label>
                </div>
                <p className="suave" style={{ margin: 0, fontSize: 13 }}>Encaja mejor en piezas <strong>MOFU</strong> (convertir seguidores en prospectos) y en TOFU de herramienta o recurso. El copy del video usará esta palabra en su llamado a la acción.</p>
              </div>
            </div>

            <div className="caja">
              <div className="caja-cab"><h2 className="rotulo-fuerte">Qué reciben</h2></div>
              <div className="caja-cuerpo rejilla-2">
                <label className="campo"><span className="rotulo">Tipo</span>
                  <select value={f.recurso_tipo} onChange={(e) => set({ recurso_tipo: e.target.value })}>
                    <option value="herramienta">Herramienta</option><option value="plantilla">Plantilla</option><option value="guia">Guía</option><option value="enlace">Enlace</option><option value="registro">Registro (clase, lista de espera)</option>
                  </select>
                </label>
                <label className="campo"><span className="rotulo">Nombre del recurso</span><input value={f.recurso_nombre} onChange={(e) => set({ recurso_nombre: e.target.value })} placeholder="Ej.: Plantilla de puestos para agentes" /></label>
                <label className="campo" style={{ gridColumn: "1 / -1" }}><span className="rotulo">Enlace</span><input type="url" value={f.recurso_url} onChange={(e) => set({ recurso_url: e.target.value })} placeholder="https://" /></label>
              </div>
            </div>

            <div className="caja">
              <div className="caja-cab"><h2 className="rotulo-fuerte">Mensajes</h2><span className="rotulo">{"{nombre}"} y {"{enlace}"} se rellenan solos</span></div>
              <div className="caja-cuerpo">
                <label className="campo"><span className="rotulo">Respuestas públicas al comentario (una por línea; se rotan para no parecer bot)</span>
                  <textarea rows={3} value={f.respuestas} onChange={(e) => set({ respuestas: e.target.value })} />
                </label>
                <label className="campo"><span className="rotulo">Mensaje directo</span><textarea rows={5} required value={f.mensaje_dm} onChange={(e) => set({ mensaje_dm: e.target.value })} /></label>
                <label className="fila" style={{ gap: 10 }}><input type="checkbox" checked={f.pedir_seguir} onChange={(e) => set({ pedir_seguir: e.target.checked })} style={{ width: 20, height: 20 }} /> Pedir que me siga antes de mandar el recurso</label>
                <label className="campo"><span className="rotulo">Seguimiento a las 24 h (opcional)</span><textarea rows={2} value={f.seguimiento_dm} onChange={(e) => set({ seguimiento_dm: e.target.value })} placeholder="Ej.: ¿Pudiste usarla? Si quieres, te cuento cómo la aplico yo." /></label>
              </div>
            </div>

            <div className="caja">
              <div className="caja-cab"><h2 className="rotulo-fuerte">Estado y proveedor</h2></div>
              <div className="caja-cuerpo rejilla-2">
                <label className="campo"><span className="rotulo">Estado</span>
                  <select value={f.estado} onChange={(e) => set({ estado: e.target.value })}>{ESTADOS.map((s) => <option key={s} value={s} disabled={s === "activa" && !conectado}>{s}{s === "activa" && !conectado ? " (requiere ManyChat)" : ""}</option>)}</select>
                </label>
                <label className="campo"><span className="rotulo">Proveedor</span>
                  <select value={f.proveedor} onChange={(e) => set({ proveedor: e.target.value })}><option value="ninguno">Ninguno (todavía)</option><option value="manychat">ManyChat</option><option value="meta_api">API de Instagram (Meta)</option></select>
                </label>
                {f.proveedor !== "ninguno" && <label className="campo" style={{ gridColumn: "1 / -1" }}><span className="rotulo">ID del flujo en el proveedor</span><input value={f.proveedor_ref} onChange={(e) => set({ proveedor_ref: e.target.value })} /></label>}
              </div>
            </div>
            <div className="fila">
              <button className="btn btn-primario">Guardar campaña</button>
              <button type="button" className="btn" onClick={async () => { await navigator.clipboard.writeText(paraManyChat(f, pieza)); setCopiado(true); }}>{copiado ? "Copiado" : "Copiar para ManyChat"}</button>
            </div>
            {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
          </section>

          <aside className="secundaria">
            <h2 className="rotulo-fuerte">Así lo vive tu seguidor</h2>
            <div className="oscura" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
              <p className="rotulo">1 · Comenta en {pieza ? `«${pieza.titulo}»` : "tu video"}</p>
              <p style={{ margin: 0, padding: "8px 12px", background: "var(--ink-2)" }}><strong>@seguidor</strong> {f.palabra || "PALABRA"}</p>
              <p className="rotulo">2 · Respuesta pública</p>
              <p style={{ margin: 0, padding: "8px 12px", background: "var(--ink-2)" }}><strong>@capitalmorgan</strong> {(f.respuestas.split("\n")[0] || "").replaceAll("{nombre}", "Ana")}</p>
              {f.pedir_seguir && <p className="rotulo" style={{ color: "var(--accent-light)" }}>Si no te sigue, primero le pide seguirte</p>}
              <p className="rotulo">3 · Mensaje directo</p>
              <p style={{ margin: 0, padding: "10px 14px", background: "var(--paper)", color: "var(--ink)", whiteSpace: "pre-wrap" }}>{f.mensaje_dm.replaceAll("{nombre}", "Ana").replaceAll("{enlace}", enlace)}</p>
            </div>
          </aside>
        </form>
      )}

      {!f && (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 16 }}>
          {campanas.cargando && <p className="suave">Cargando…</p>}
          {!campanas.cargando && (campanas.datos ?? []).length === 0 && (
            <p className="vacio" style={{ margin: 0, gridColumn: "1 / -1" }}>Aún no hay campañas. Crea la primera: una palabra, un recurso y el mensaje que reciben.</p>
          )}
          {(campanas.datos ?? []).map((c) => {
            const r = porId.get(c.id);
            return (
              <article key={c.id} className="caja">
                <div className="caja-cab"><span className="chip" style={c.estado === "activa" ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" } : undefined}>{c.estado}</span><span className="rotulo">{c.red} · {c.proveedor === "ninguno" ? "sin proveedor" : c.proveedor}</span></div>
                <div className="caja-cuerpo">
                  <p style={{ margin: 0, fontFamily: "var(--mono)", fontSize: 28, fontWeight: 700, letterSpacing: ".12em" }}>{c.palabra}</p>
                  <p className="h3" style={{ fontSize: 18 }}>{c.nombre}</p>
                  <p className="suave" style={{ margin: 0, fontSize: 13 }}>{c.recurso_nombre ?? c.recurso_tipo}{c.pieza_id ? <> · <Link href={`/piezas/${encodeURIComponent(c.pieza_id)}`}>{piezaDe(c.pieza_id)?.titulo ?? c.pieza_id}</Link></> : " · sin video asignado"}</p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, borderTop: "1px dashed var(--line)", paddingTop: 10 }}>
                    {[["Comentarios", r?.comentarios], ["DMs", r?.dms], ["Clics", r?.clics]].map(([n, v]) => (
                      <div key={n as string}><p className="h3" style={{ fontSize: 22 }}>{c.proveedor === "ninguno" ? "—" : v ?? 0}</p><p className="rotulo" style={{ fontSize: 10 }}>{n}</p></div>
                    ))}
                  </div>
                  <button className="btn btn-chico" onClick={() => { setF(desde(c)); setCopiado(false); }}>Editar</button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
