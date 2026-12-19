"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { permite, RUTAS_CUENTA, type Acceso, type Capacidad } from "@/lib/permisos";
const Contexto = createContext<Acceso | null>(null);
export const useAcceso = () => useContext(Contexto);
export function Puede({ capacidad, children }: { capacidad: Capacidad; children: ReactNode }) {
  const acceso = useAcceso(); return permite(acceso?.rol ?? null, capacidad) ? children : null;
}
export const releerAcceso = () => window.dispatchEvent(new Event("cm:acceso"));
export async function salir() {
  const { error } = await supabase().auth.signOut();
  if (error) throw new Error("No se pudo cerrar la sesión. Inténtalo de nuevo.");
  window.location.assign("/login");
}
export function AccesoProvider({ children }: { children: ReactNode }) {
  const [acceso, setAcceso] = useState<Acceso | null>(null), [error, setError] = useState("");
  const [cargando, setCargando] = useState(true), [intento, setIntento] = useState(0);
  const ruta = usePathname(), router = useRouter();
  // Quien solo pertenece a cuentas (no al equipo de Capital Morgan) trabaja en Clientes y Cuentas.
  const soloCuentas = !!acceso && !acceso.rol && acceso.cuentas?.length > 0;
  const rutaPermitida = !soloCuentas || RUTAS_CUENTA.some(p => ruta === p || ruta.startsWith(p + "/"));
  useEffect(() => { if (!rutaPermitida) router.replace("/clientes"); }, [rutaPermitida, router]);
  useEffect(() => {
    const abort = new AbortController();
    async function leer() {
      try {
        const r = await fetch("/api/acceso", { signal: abort.signal, cache: "no-store" });
        if (r.status === 401) { window.location.assign("/login"); return; }
        const data = await r.json(); if (!r.ok) throw new Error(data.error);
        setAcceso(data); setError("");
      } catch (e) { if (!abort.signal.aborted) setError((e as Error).message || "No se pudo verificar tu acceso."); }
      finally { if (!abort.signal.aborted) setCargando(false); }
    }
    leer(); const alVolver = () => { if (document.visibilityState === "visible") leer(); };
    document.addEventListener("visibilitychange", alVolver); const t = setInterval(leer, 60000);
    // Tras crear o cambiar una cuenta, la página pide releer el acceso sin esperar al siguiente minuto.
    window.addEventListener("cm:acceso", leer);
    return () => { abort.abort(); clearInterval(t); document.removeEventListener("visibilitychange", alVolver); window.removeEventListener("cm:acceso", leer); };
  }, [intento]);
  if (cargando) return <main className="acceso-espera" aria-busy="true"><p className="rotulo">Capital Morgan / Content Manager</p><h1 className="h3">Comprobando tu acceso…</h1></main>;
  if (error || !(acceso?.rol || acceso?.cuentas?.length)) return <main className="acceso-espera"><p className="rotulo">Capital Morgan</p><h1 className="titulo">{error ? "No pudimos comprobar tu acceso" : "Necesitas acceso al equipo"}</h1><p role={error ? "alert" : undefined}>{error || "Tu sesión está abierta, pero no perteneces a ningún equipo ni cuenta activa. Pide una invitación a quien administra tu cuenta."}</p><div className="fila">{!error && <Link className="btn" href="/auth/invitacion">Aceptar una invitación</Link>}{error && <button className="btn" onClick={() => { setCargando(true); setIntento(v => v + 1); }}>Reintentar</button>}<button className="btn btn-tenue" onClick={() => salir().catch(e => setError(e.message))}>Cerrar sesión</button></div></main>;
  if (!rutaPermitida) return <main className="acceso-espera" aria-busy="true"><h1 className="h3">Abriendo tus clientes…</h1></main>;
  return <Contexto.Provider value={acceso}>{children}</Contexto.Provider>;
}
