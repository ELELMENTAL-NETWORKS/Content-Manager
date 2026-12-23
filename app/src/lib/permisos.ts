export type Rol = "propietario" | "administrador" | "editor" | "consulta";
export type Capacidad = "leer" | "editar" | "aprobar" | "distribuir" | "equipo";
export const ROLES: Record<Rol, string> = { propietario: "Propietario", administrador: "Administrador", editor: "Editor", consulta: "Consulta" };
export function permite(rol: Rol | null, capacidad: Capacidad) {
  if (!rol) return false;
  if (capacidad === "leer") return true;
  if (capacidad === "editar") return rol !== "consulta";
  if (capacidad === "aprobar") return rol === "propietario";
  return rol === "propietario" || rol === "administrador";
}
// Cuentas (0008): cada empresa/persona usa la herramienta con su propio equipo. El superadmin es admin en todas.
export type RolCuenta = "admin" | "operador";
export type CapacidadCuenta = "leer" | "editar" | "admin";
export type CuentaAcceso = { id: string; nombre: string; rol: RolCuenta; estado: string; principal: boolean };
export const ROLES_CUENTA: Record<RolCuenta, string> = { admin: "Admin", operador: "Operador" };
export function puedeCuenta(rol: RolCuenta | null | undefined, capacidad: CapacidadCuenta) {
  if (!rol) return false;
  return capacidad === "admin" ? rol === "admin" : true;
}
export type Acceso = { id: string; correo: string; nombre: string; rol: Rol | null; migrado: boolean; cuentas: CuentaAcceso[]; superadmin: boolean };
/** Rutas que puede abrir quien solo pertenece a cuentas (no al equipo de Capital Morgan). */
export const RUTAS_CUENTA = ["/clientes", "/cuentas", "/biblioteca"];
export function destinoAuth(valor: string | null) { return valor === "/auth/clave" || valor === "/auth/invitacion" ? valor : "/"; }
export function errorAuth(mensaje: string) {
  if (/rate limit|too many/i.test(mensaje)) return "Se alcanzó el límite de solicitudes. Espera unos minutos antes de volver a intentar.";
  if (/invalid login credentials/i.test(mensaje)) return "Correo o contraseña incorrectos.";
  if (/expired|invalid.*token|otp_expired/i.test(mensaje)) return "El enlace venció o ya se utilizó. Solicita uno nuevo.";
  if (/same password/i.test(mensaje)) return "Elige una contraseña distinta de la anterior.";
  if (/weak password|password should/i.test(mensaje)) return "La contraseña no cumple los requisitos de seguridad. Utiliza al menos 12 caracteres.";
  if (/fetch|network/i.test(mensaje)) return "No hubo conexión. Revisa tu conexión e inténtalo de nuevo.";
  return "No se pudo completar la solicitud. Inténtalo de nuevo o contacta a quien administra el equipo.";
}
