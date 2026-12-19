import { supabaseServidor } from "@/lib/supabase/server";
import type { Acceso, Capacidad, CuentaAcceso } from "./permisos";
import { permite } from "./permisos";
export async function accesoActual() {
  const sb = await supabaseServidor();
  const { data: { user }, error } = await sb.auth.getUser();
  if (error || !user) return null;
  const r = await sb.rpc("mi_acceso");
  let acceso: Acceso;
  if (r.error) {
    // Compatibilidad solo mientras se instala 0007. Un fallo de red no concede acceso.
    if (!["PGRST202", "42883"].includes(r.error.code)) throw new Error("No se pudieron verificar tus permisos.");
    const legacy = await sb.from("admins").select("email").eq("email", user.email ?? "").maybeSingle();
    if (legacy.error) throw new Error("No se pudieron verificar tus permisos.");
    acceso = { id: user.id, correo: user.email ?? "", nombre: user.user_metadata?.nombre || "", rol: legacy.data ? "propietario" : null, migrado: false, cuentas: [], superadmin: false };
  } else {
    const m = Array.isArray(r.data) ? r.data[0] : r.data;
    acceso = { id: user.id, correo: user.email ?? "", nombre: m?.nombre || user.user_metadata?.nombre || "", rol: m?.rol ?? null, migrado: true, cuentas: [], superadmin: m?.rol === "propietario" };
    acceso.cuentas = await cuentasDe(sb);
  }
  return { sb, user, acceso };
}
// Activa invitaciones pendientes a su correo verificado y lee sus cuentas. Sin 0008 aún: sin cuentas.
async function cuentasDe(sb: Awaited<ReturnType<typeof supabaseServidor>>): Promise<CuentaAcceso[]> {
  const ausente = (e: { code?: string } | null) => !!e && ["PGRST202", "42883", "PGRST205", "42P01"].includes(e.code ?? "");
  const v = await sb.rpc("vincular_cuentas");
  if (v.error && !ausente(v.error)) throw new Error("No se pudieron verificar tus permisos.");
  if (v.error) return [];
  const r = await sb.rpc("mis_cuentas");
  if (r.error) { if (ausente(r.error)) return []; throw new Error("No se pudieron verificar tus permisos."); }
  return (r.data ?? []) as CuentaAcceso[];
}
export async function exigirAcceso(capacidad: Capacidad) {
  const actual = await accesoActual();
  return actual && permite(actual.acceso.rol, capacidad) ? actual : null;
}
