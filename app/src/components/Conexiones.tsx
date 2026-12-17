"use client";
import { useState } from "react";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { fecha, useConsulta, useWorker } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import type { Conexion } from "@/lib/tipos";

// Pasos para conectar cada servicio. Lo que requiere tu login lo haces tú; lo demás lo deja listo Claude.
const PASOS: Record<string, string[]> = {
  supabase: ["Si estás viendo esta página, ya está conectado.", "Corre también supabase/migrations/0002_conexiones_y_dm.sql en el SQL Editor si no lo has hecho."],
  github: ["El repositorio vinculado es ELELMENTAL-NETWORKS/Content-Manager.", "Comprueba el despliegue después de publicar cambios.", "No subir credenciales, videos privados ni respaldos."],
  vercel: ["vercel.com → Add New → Project → importa el repo de GitHub.", "Root Directory: app (el repo solo contiene la carpeta content-manager).", "Variables: NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.", "Pon el dominio en Supabase → Authentication → URL Configuration y en worker/.env (APP_ORIGINS)."],
  worker: ["El procesamiento corre en el servidor (Vultr), encendido 24/7.", "Si no hay contacto, un administrador debe revisar el arranque y el registro del worker. No abrir una segunda instancia."],
  manychat: ["Crea la cuenta en manychat.com y conecta tu Instagram profesional (vinculado a una página de Facebook).", "Revisa qué plan necesitas para automatizar comentarios en Instagram con tu volumen.", "Arma cada flujo con «Copiar para ManyChat» desde Automatizaciones (trigger: comentario con palabra clave).", "Para que las métricas lleguen solas: genera la API key de ManyChat y pásasela a Claude para conectar el webhook."],
  instagram: ["Cuenta profesional (creador o empresa) vinculada a una página de Facebook.", "App en developers.facebook.com con permisos instagram_basic, instagram_content_publish, instagram_manage_insights e instagram_manage_comments (requiere revisión de Meta).", "Con eso el publicador sube Reels y lee métricas sin capturarlas a mano."],
  youtube: ["Proyecto en Google Cloud con YouTube Data API v3 activa.", "Credencial OAuth de tipo escritorio para el worker (sube Shorts y videos largos desde el servidor).", "YouTube Analytics API para las métricas."],
  tiktok: ["Cuenta en TikTok for Developers y app con Content Posting API (pasa por auditoría de TikTok).", "Mientras no esté aprobada, se publica a mano con el paquete del publicador."],
  metricool: ["Alternativa a conectar cada red: una cuenta de Metricool o Buffer programa en IG, TikTok y YouTube y da métricas por API.", "Si la eliges, cámbiala a «pendiente» y se deja de lado la conexión directa de cada red."],
};

const ORDEN = ["supabase", "github", "vercel", "worker", "manychat", "instagram", "youtube", "tiktok", "metricool"];
const ETIQUETA: Record<Conexion["estado"], string> = { pendiente: "Pendiente", en_proceso: "En proceso", conectada: "Conectada", error: "Con error", no_aplica: "No aplica" };

function Tarjeta({ c, enLinea, alGuardar }: { c: Conexion; enLinea?: boolean; alGuardar: () => void }) {
  const [notas, setNotas] = useState(c.notas ?? "");
  const [error, setError] = useState("");
  const estado = c.id === "worker" ? (enLinea ? "conectada" : "pendiente") : c.estado;
  // Supabase solo envía la consulta cuando se espera (await); sin él, el cambio nunca llegaba a la base.
  const guardar = async (campos: Partial<Conexion>) => {
    const r = await supabase().from("conexiones").update({ ...campos, actualizada_at: new Date().toISOString() }).eq("id", c.id);
    setError(r.error ? `No se guardó: ${r.error.message}` : "");
    alGuardar();
  };
  const fuerte = estado === "conectada";
  return (
    <article className={fuerte ? "oscura" : "caja"} style={{ display: "flex", flexDirection: "column" }}>
      <div className="caja-cab" style={fuerte ? { borderBottomColor: "#4A4640" } : undefined}>
        <h2 className="h3" style={{ fontSize: 20 }}>{c.nombre}</h2>
        <span className="chip" style={estado === "conectada" ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" } : estado === "error" ? { color: "var(--accent)", borderColor: "var(--accent)" } : undefined}>{ETIQUETA[estado]}</span>
      </div>
      <div className="caja-cuerpo" style={{ flex: 1 }}>
        <p style={{ margin: 0, opacity: .85 }}>{c.para_que}</p>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, display: "flex", flexDirection: "column", gap: 4 }}>
          {(PASOS[c.id] ?? []).map((p) => <li key={p}>{p}</li>)}
        </ol>
        {c.id !== "worker" && (
          <div className="fila" style={{ gap: 8, marginTop: "auto" }}>
            <label className="campo" style={{ flex: "1 1 160px" }}><span className="rotulo">Estado</span>
              <select value={c.estado} onChange={(e) => guardar({ estado: e.target.value as Conexion["estado"] })} style={fuerte ? { background: "var(--ink-2)", color: "var(--paper)" } : undefined}>
                {Object.entries(ETIQUETA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="campo" style={{ flex: "2 1 220px" }}><span className="rotulo">Notas</span>
              <input value={notas} onChange={(e) => setNotas(e.target.value)} onBlur={() => notas !== (c.notas ?? "") && guardar({ notas })} placeholder="Ej.: cuenta creada, falta revisión de Meta" style={fuerte ? { background: "var(--ink-2)", color: "var(--paper)" } : undefined} />
            </label>
          </div>
        )}
        {error && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
        <p className="rotulo" style={{ marginTop: 4 }}>Actualizado {fecha(c.actualizada_at, { day: "numeric", month: "short" })}</p>
      </div>
    </article>
  );
}

export default function Conexiones() {
  const w = useWorker();
  const con = useConsulta<Conexion[]>("conexiones", ["conexiones"], () => supabase().from("conexiones").select("*"));
  const lista = [...(con.datos ?? [])].sort((a, b) => ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id));
  const listas = lista.filter((c) => (c.id === "worker" ? w.enLinea : c.estado === "conectada")).length;
  return (
    <section className="stack-contenido">
      <div className="fila" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="rotulo">Cuentas e infraestructura</p><h2 className="h3">Conexiones</h2></div>
        <p className="rotulo">{listas} de {lista.filter((c) => c.estado !== "no_aplica").length} conectadas</p>
      </div>
      <p className="ayuda">El contacto con el procesamiento se comprueba automáticamente. Los demás estados son declarados manualmente por el equipo; no equivalen a una prueba de conexión.</p>
      <EstadoConsulta consulta={con} />
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))", gap: 16 }}>
        {lista.map((c) => <Tarjeta key={c.id} c={c} enLinea={c.id === "worker" ? w.enLinea : undefined} alGuardar={con.recargar} />)}
      </section>
      <p className="suave" style={{ margin: 0, fontSize: 13 }}>Las claves nunca se escriben aquí: van en Vercel (variables de entorno) o en worker/.env del servidor.</p>
    </section>
  );
}
