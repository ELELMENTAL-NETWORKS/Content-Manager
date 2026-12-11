"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase/client";
import { ESQUEMA } from "./supabase/esquema";

/**
 * Lee una consulta y la vuelve a leer cuando cambia cualquiera de las tablas indicadas (Realtime).
 * `leer` debe devolver la promesa de supabase-js ({ data, error }).
 */
export function useConsulta<T>(
  clave: string,
  tablas: string[],
  leer: () => PromiseLike<{ data: T | null; error: { message: string } | null }>,
) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recargar = useCallback(async () => {
    const r = await leer();
    if (r.error) setError(r.error.message);
    else { setError(null); setDatos(r.data); }
    setCargando(false);
  }, [clave]);

  useEffect(() => {
    recargar();
    const sb = supabase();
    let canal: ReturnType<typeof sb.channel> | null = null;
    let vivo = true;
    (async () => {
      // Tiempo real con la sesión del usuario: sin esto RLS (is_admin) filtra los eventos.
      const { data } = await sb.auth.getSession();
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      if (!vivo) return;
      canal = sb.channel(`c-${clave}-${Math.random().toString(36).slice(2)}`);
      tablas.forEach((t) =>
        canal!.on("postgres_changes", { event: "*", schema: ESQUEMA, table: t }, () => { recargar(); }),
      );
      canal.subscribe();
    })();
    // Respaldo por si el tiempo real se cae: relee cada 30 s y al volver a la pestaña.
    const respaldo = setInterval(() => { if (document.visibilityState === "visible") recargar(); }, 30000);
    const alVolver = () => { if (document.visibilityState === "visible") recargar(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      clearInterval(respaldo);
      document.removeEventListener("visibilitychange", alVolver);
      if (canal) sb.removeChannel(canal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, recargar]);

  return { datos, error, cargando, recargar };
}

export type EstadoWorker = { enLinea: boolean; url: string; token: string | null; visto: string | null };

/** El worker de la PC late cada 20 s en worker_estado. En línea = latido de hace menos de 60 s. */
export function useWorker(): EstadoWorker {
  const { datos, recargar } = useConsulta<{ visto_at: string; url_local: string; token: string | null }[]>(
    "worker", ["worker_estado"],
    () => supabase().from("worker_estado").select("visto_at,url_local,token").limit(1),
  );
  const [ahora, setAhora] = useState(() => Date.now());
  // El latido se relee cada 20 s aunque el tiempo real falle: el indicador nunca se congela.
  useEffect(() => {
    const t = setInterval(() => { setAhora(Date.now()); if (document.visibilityState === "visible") recargar(); }, 20000);
    return () => clearInterval(t);
  }, [recargar]);
  const w = datos?.[0];
  const enLinea = !!w && ahora - new Date(w.visto_at).getTime() < 60000;
  return { enLinea, url: w?.url_local ?? "http://localhost:8787", token: w?.token ?? null, visto: w?.visto_at ?? null };
}

/** Video de una pieza: la copia en R2 (se ve desde cualquier lugar) o, si no hay, la del worker local. */
export function urlRender(w: EstadoWorker, p: { render_path: string | null; render_nube?: string | null }) {
  if (p.render_nube) return `/api/media?clave=${encodeURIComponent(p.render_nube)}`;
  return urlMedia(w, p.render_path);
}

/** ¿Esta pestaña alcanza al worker local? Solo en la misma PC (en el celular, no). null = revisando. */
export function useWorkerLocal(w: EstadoWorker) {
  const [local, setLocal] = useState<boolean | null>(null);
  useEffect(() => {
    if (!w.enLinea) { setLocal(false); return; }
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 1500);
    fetch(`${w.url}/salud`, { signal: c.signal }).then((r) => setLocal(r.ok)).catch(() => setLocal(false)).finally(() => clearTimeout(t));
    return () => { c.abort(); clearTimeout(t); };
  }, [w.enLinea, w.url]);
  return local;
}

/** URL para ver un archivo de content-manager/ servido por el worker local (solo funciona en la PC). */
export function urlMedia(w: EstadoWorker, ruta: string | null) {
  if (!ruta || !w.token) return null;
  return `${w.url}/media?ruta=${encodeURIComponent(ruta)}&t=${encodeURIComponent(w.token)}`;
}

export function fecha(iso: string | null, opciones: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-MX", opciones).format(new Date(iso));
}

/** Encola un trabajo para el worker de la PC. */
export async function encolar(tipo: string, campos: { pieza_id?: string; hilo_id?: string; payload?: Record<string, unknown> } = {}) {
  return supabase().from("trabajos").insert({ tipo, ...campos, payload: campos.payload ?? {} });
}
