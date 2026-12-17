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
export type Acceso = { id: string; correo: string; nombre: string; rol: Rol | null; migrado: boolean };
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
