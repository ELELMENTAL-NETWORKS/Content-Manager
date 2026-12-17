import { supabaseServidor } from "@/lib/supabase/server";
import type { Acceso, Capacidad } from "./permisos";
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
    acceso = { id: user.id, correo: user.email ?? "", nombre: user.user_metadata?.nombre || "", rol: legacy.data ? "propietario" : null, migrado: false };
  } else {
    const m = Array.isArray(r.data) ? r.data[0] : r.data;
    acceso = { id: user.id, correo: user.email ?? "", nombre: m?.nombre || user.user_metadata?.nombre || "", rol: m?.rol ?? null, migrado: true };
  }
  return { sb, user, acceso };
}
export async function exigirAcceso(capacidad: Capacidad) {
  const actual = await accesoActual();
  return actual && permite(actual.acceso.rol, capacidad) ? actual : null;
}
