"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AvisoWorker } from "@/components/Etiquetas";
import { fecha, urlMedia, useConsulta, useWorker } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import type { Evento, Trabajo } from "@/lib/tipos";

const AGENTES = [
  { id: "content-manager", nombre: "Content Manager", hace: "Reparte el trabajo y te trae las decisiones" },
  { id: "trend-scout", nombre: "Trend scout", hace: "Busca qué está funcionando" },
  { id: "guionista", nombre: "Guionista", hace: "Escribe guiones" },
  { id: "assets-visuales", nombre: "Assets visuales", hace: "Imágenes y B-roll" },
  { id: "editor-video", nombre: "Editor de video", hace: "Corta, gráficos, subtítulos, sonido" },
  { id: "copy-publicacion", nombre: "Copy", hace: "Caption, títulos, hashtags" },
  { id: "publicador", nombre: "Publicador", hace: "Calendario y métricas" },
];

const ES_IMAGEN = /\.(png|jpe?g|webp)$/i;
const ES_VIDEO = /\.(mp4|mov|webm)$/i;

export default function EnVivo() {
  const w = useWorker();
  const eventos = useConsulta<Evento[]>("eventos", ["eventos"], () =>
    supabase().from("eventos").select("*").order("id", { ascending: false }).limit(200));
  const enCurso = useConsulta<Trabajo[]>("trab-curso", ["trabajos"], () =>
    supabase().from("trabajos").select("*").in("estado", ["pendiente", "en_curso"]).order("creada_at"));
  const [filtro, setFiltro] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 5000); return () => clearInterval(t); }, []);

  const lista = (eventos.datos ?? []).filter((e) => !filtro || e.agente === filtro);
  const ultimoPor = new Map<string, Evento>();
  (eventos.datos ?? []).forEach((e) => { if (!ultimoPor.has(e.agente)) ultimoPor.set(e.agente, e); });
  const medio = (eventos.datos ?? []).find((e) => e.tipo === "archivo" && typeof e.datos?.ruta === "string" && (ES_IMAGEN.test(e.datos.ruta as string) || ES_VIDEO.test(e.datos.ruta as string)));
  const rutaMedio = (medio?.datos?.ruta as string) ?? null;
  const src = urlMedia(w, rutaMedio);

  return (
    <main className="marco">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <p className="rotulo">Lo que hacen tus agentes, en el momento</p>
          <h1 className="titulo">En vivo</h1>
        </div>
        <p className="rotulo">{(enCurso.datos ?? []).filter((t) => t.estado === "en_curso").length} trabajando · {(enCurso.datos ?? []).filter((t) => t.estado === "pendiente").length} en cola</p>
      </div>
      <AvisoWorker enLinea={w.enLinea} que="Los trabajos esperan en cola hasta que la enciendas." />

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", border: "1px solid var(--ink)", background: "var(--blanco)" }}>
        {AGENTES.map((a) => {
          const u = ultimoPor.get(a.id);
          const activo = !!u && u.tipo !== "fin" && u.tipo !== "error" && ahora - new Date(u.creada_at).getTime() < 120000;
          const sel = filtro === a.id;
          return (
            <button key={a.id} onClick={() => setFiltro(sel ? null : a.id)} aria-pressed={sel}
              style={{ textAlign: "left", padding: "14px 16px", border: "none", borderRight: "1px dashed var(--dash)", borderBottom: "1px dashed var(--dash)", cursor: "pointer",
                background: activo ? "var(--ink)" : sel ? "var(--paper)" : "var(--blanco)", color: activo ? "var(--paper)" : "var(--ink)", display: "flex", flexDirection: "column", gap: 4, minHeight: 112 }}>
              <span className="rotulo" style={{ display: "flex", gap: 8, alignItems: "center", color: activo ? "var(--accent-light)" : undefined }}>
                <span className={`punto-vivo ${activo ? "on" : ""}`} style={{ background: activo ? "var(--accent)" : "var(--dash)" }} />{activo ? "Trabajando" : "En espera"}
              </span>
              <span className="h3" style={{ fontSize: 17 }}>{a.nombre}</span>
              <span style={{ fontSize: 12, opacity: .85 }}>{u ? u.mensaje.slice(0, 70) : a.hace}</span>
            </button>
          );
        })}
      </section>

      <div className="lado">
        <section className="principal">
          <div className="fila" style={{ justifyContent: "space-between" }}>
            <h2 className="rotulo-fuerte">Bitácora {filtro ? `· ${AGENTES.find((a) => a.id === filtro)?.nombre}` : ""}</h2>
            {filtro && <button className="btn btn-chico btn-tenue" onClick={() => setFiltro(null)}>Ver todos</button>}
          </div>
          <ol className="caja" style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 720, overflowY: "auto" }}>
            {!eventos.cargando && !eventos.error && lista.length === 0 && <li className="suave" style={{ padding: 20 }}>Sin actividad todavía.</li>}
            {lista.map((e) => (
              <li className="bitacora-fila" key={e.id} style={{ display: "grid", gridTemplateColumns: "72px 130px 1fr", gap: 12, padding: "10px 18px", borderBottom: "1px dashed var(--line)", alignItems: "baseline" }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 12 }}>{fecha(e.creada_at, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                <span className="rotulo" style={{ color: e.tipo === "error" ? "var(--accent)" : undefined }}>{e.agente}</span>
                <span style={{ wordBreak: "break-word" }}>
                  {e.tipo === "herramienta" && <span className="chip" style={{ marginRight: 8 }}>{String(e.datos?.herramienta ?? "acción")}</span>}
                  {e.mensaje}
                  {e.pieza_id && <> · <Link href={`/piezas/${encodeURIComponent(e.pieza_id)}`} className="rotulo">{e.pieza_id}</Link></>}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <aside className="secundaria">
          <h2 className="rotulo-fuerte">Lo último que salió del editor</h2>
          <div className="oscura" style={{ aspectRatio: "9 / 16", maxWidth: 380, width: "100%", display: "grid", placeItems: "center", overflow: "hidden" }}>
            {src && ES_VIDEO.test(rutaMedio!) && <video src={src} controls style={{ width: "100%", height: "100%", objectFit: "contain" }} />}
            {src && ES_IMAGEN.test(rutaMedio!) && <img src={src} alt={`Vista previa: ${rutaMedio}`} style={{ width: "100%", height: "100%", objectFit: "contain" }} />}
            {!src && <span className="rotulo" style={{ padding: 20, textAlign: "center" }}>{rutaMedio ? "La vista previa aparece cuando el servidor suba este archivo a la nube" : "Aquí aparece la hoja de contactos o el render en cuanto el editor los genere"}</span>}
          </div>
          {rutaMedio && <p className="rotulo" style={{ wordBreak: "break-all" }}>{rutaMedio}</p>}
          <h2 className="rotulo-fuerte">Cola</h2>
          <div className="caja">
            {(enCurso.datos ?? []).length === 0 && <p className="suave" style={{ margin: 0, padding: 16 }}>Nada en cola.</p>}
            {(enCurso.datos ?? []).map((t) => (
              <div key={t.id} style={{ padding: "10px 16px", borderBottom: "1px dashed var(--line)" }}>
                <span className="chip" style={t.estado === "en_curso" ? { background: "var(--ink)", color: "var(--paper)" } : undefined}>{t.estado === "en_curso" ? "trabajando" : "en cola"}</span>{" "}
                {t.tipo}{t.pieza_id ? ` · ${t.pieza_id}` : ""}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
