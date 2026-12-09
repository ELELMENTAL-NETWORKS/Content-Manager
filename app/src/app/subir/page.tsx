"use client";
import { useEffect, useState } from "react";
import { AvisoWorker } from "@/components/Etiquetas";
import { useConsulta, useWorker } from "@/lib/datos";
import { ETAPAS, PILARES, type Etapa } from "@/lib/estrategia";
import { supabase } from "@/lib/supabase/client";
import type { Pieza } from "@/lib/tipos";

type Subida = { nombre: string; progreso: number; estado: "subiendo" | "listo" | "error"; detalle?: string };
type Bruto = { nombre: string; mb: number; modificado: string; pieza: string | null };

export default function Subir() {
  const w = useWorker();
  const esperando = useConsulta<Pieza[]>("subir-piezas", ["piezas"], () =>
    supabase().from("piezas").select("*").in("estado", ["GUION_OK", "POR_GRABAR"]).order("actualizada_at", { ascending: false }));
  const [destino, setDestino] = useState<string>("nueva");
  const [titulo, setTitulo] = useState("");
  const [etapa, setEtapa] = useState<Etapa>("TOFU");
  const [pilar, setPilar] = useState<string>(PILARES[0]);
  const [tipo, setTipo] = useState("");
  const [subidas, setSubidas] = useState<Subida[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [brutos, setBrutos] = useState<Bruto[] | null>(null);

  async function leerBrutos() {
    if (!w.enLinea || !w.token) return;
    try {
      const r = await fetch(`${w.url}/brutos`, { headers: { "x-cm-token": w.token } });
      if (r.ok) setBrutos(await r.json());
    } catch { setBrutos(null); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { leerBrutos(); }, [w.enLinea, w.token]);

  const nuevaInvalida = destino === "nueva" && !titulo.trim();

  function subir(archivos: FileList | File[]) {
    if (!w.enLinea || !w.token || nuevaInvalida) return;
    Array.from(archivos).forEach((f) => {
      const params = new URLSearchParams({ nombre: f.name });
      if (destino === "nueva") {
        params.set("titulo", titulo.trim()); params.set("etapa", etapa); params.set("pilar", pilar);
        if (tipo) params.set("tipo", tipo);
      } else params.set("pieza", destino);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${w.url}/subir?${params}`);
      xhr.setRequestHeader("x-cm-token", w.token!);
      xhr.setRequestHeader("content-type", "application/octet-stream");
      const fila: Subida = { nombre: f.name, progreso: 0, estado: "subiendo" };
      setSubidas((s) => [fila, ...s]);
      const actualizar = (cambio: Partial<Subida>) => setSubidas((s) => s.map((x) => (x.nombre === f.name ? { ...x, ...cambio } : x)));
      xhr.upload.onprogress = (e) => e.lengthComputable && actualizar({ progreso: Math.round((e.loaded / e.total) * 100) });
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const r = JSON.parse(xhr.responseText);
          actualizar({ estado: "listo", progreso: 100, detalle: `Guardado en ${r.ruta} · pieza ${r.pieza}. El editor arranca solo.` });
          leerBrutos();
        } else actualizar({ estado: "error", detalle: xhr.responseText || `Error ${xhr.status}` });
      };
      xhr.onerror = () => actualizar({ estado: "error", detalle: "No hubo conexión con el worker de tu PC." });
      xhr.send(f);
    });
  }

  return (
    <main className="marco">
      <div>
        <p className="rotulo">Los videos van directo a content-manager/brutos/ en tu PC</p>
        <h1 className="titulo">Subir video</h1>
      </div>
      <AvisoWorker enLinea={w.enLinea} que="Para subir, abre esta página en tu PC con el worker encendido." />

      <div className="lado">
        <section className="principal">
          <div className="caja">
            <div className="caja-cab"><h2 className="rotulo-fuerte">1 · ¿De qué pieza es?</h2></div>
            <div className="caja-cuerpo">
              <label className="campo"><span className="rotulo">Pieza</span>
                <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                  <option value="nueva">Video nuevo (no tenía guion · Ruta B)</option>
                  {(esperando.datos ?? []).map((p) => <option key={p.id} value={p.id}>{p.titulo} · guion aprobado</option>)}
                </select>
              </label>
              {destino === "nueva" && (
                <div className="rejilla-2">
                  <label className="campo" style={{ gridColumn: "1 / -1" }}><span className="rotulo">Título de trabajo</span>
                    <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Cómo evalúo un proyecto agrícola" required />
                  </label>
                  <label className="campo"><span className="rotulo">Etapa</span>
                    <select value={etapa} onChange={(e) => { setEtapa(e.target.value as Etapa); setTipo(""); }}>
                      {(Object.keys(ETAPAS) as Etapa[]).map((e) => <option key={e} value={e}>{e} · {ETAPAS[e].nombre}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span className="rotulo">Tipo de contenido</span>
                    <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                      <option value="">Que lo proponga el editor</option>
                      {ETAPAS[etapa].tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span className="rotulo">Pilar</span>
                    <select value={pilar} onChange={(e) => setPilar(e.target.value)}>{PILARES.map((p) => <option key={p}>{p}</option>)}</select>
                  </label>
                </div>
              )}
            </div>
          </div>

          <label
            onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => { e.preventDefault(); setArrastrando(false); subir(e.dataTransfer.files); }}
            style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 220, padding: 24, textAlign: "center", cursor: w.enLinea && !nuevaInvalida ? "pointer" : "not-allowed",
              border: `2px dashed ${arrastrando ? "var(--accent)" : "var(--dash)"}`, background: arrastrando ? "var(--blanco)" : "var(--paper)" }}>
            <span className="rotulo-fuerte">2 · Arrastra aquí tus tomas y B-roll</span>
            <span className="suave">o haz clic para elegir archivos (.mp4, .mov). Puedes subir varias a la vez.</span>
            {nuevaInvalida && <span style={{ color: "var(--accent)" }}>Primero escribe el título de trabajo.</span>}
            <input type="file" accept="video/*,image/*,audio/*" multiple disabled={!w.enLinea || nuevaInvalida} onChange={(e) => e.target.files && subir(e.target.files)} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
          </label>

          {subidas.length > 0 && (
            <div className="caja">
              {subidas.map((s) => (
                <div key={s.nombre} style={{ padding: "12px 20px", borderBottom: "1px dashed var(--line)", display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className="fila" style={{ justifyContent: "space-between" }}><span>{s.nombre}</span><span className="rotulo" style={{ color: s.estado === "error" ? "var(--accent)" : undefined }}>{s.estado === "subiendo" ? `${s.progreso} %` : s.estado}</span></div>
                  <div style={{ height: 4, background: "var(--paper-2)" }}><div style={{ height: 4, width: `${s.progreso}%`, background: s.estado === "error" ? "var(--accent)" : "var(--ink)" }} /></div>
                  {s.detalle && <span className="suave" style={{ fontSize: 13 }}>{s.detalle}</span>}
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="secundaria">
          <h2 className="rotulo-fuerte">En brutos/</h2>
          <div className="caja">
            {!w.enLinea && <p className="suave" style={{ margin: 0, padding: 18 }}>Se ve con la PC encendida.</p>}
            {w.enLinea && brutos && brutos.length === 0 && <p className="suave" style={{ margin: 0, padding: 18 }}>La carpeta está vacía.</p>}
            {(brutos ?? []).map((b) => (
              <div key={b.nombre} style={{ padding: "10px 18px", borderBottom: "1px dashed var(--line)" }}>
                <div style={{ wordBreak: "break-all" }}>{b.nombre}</div>
                <div className="rotulo">{b.mb} MB · {b.pieza ?? "sin pieza"}</div>
              </div>
            ))}
          </div>
          <p className="suave" style={{ margin: 0, fontSize: 13 }}>Consejo de grabación: celular vertical, 30 fps, 1 s de silencio al inicio y al final. El editor quita tomas falsas y repeticiones.</p>
        </aside>
      </div>
    </main>
  );
}
