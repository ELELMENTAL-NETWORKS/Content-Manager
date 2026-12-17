/** Revalida la membresía al tomar cada trabajo, incluso si fue suspendida después de encolarlo. */
export async function permisoTrabajo(db, trabajo) {
  if (trabajo.origen !== "usuario") return { lectura: false, nota: false };
  if (!trabajo.creado_por) throw new Error("El trabajo no tiene un autor verificable.");
  const { data, error } = await db.from("miembros").select("rol,estado").eq("id", trabajo.creado_por).maybeSingle();
  if (error || !data || data.estado !== "activo" || data.rol === "consulta") throw new Error("El autor ya no tiene permiso para ejecutar este trabajo.");
  if (data.rol === "propietario") return { lectura: false, nota: false };
  if (trabajo.tipo === "avanzar" && trabajo.payload?.nota_tramo) return { lectura: false, nota: true };
  if (!["chat", "scout"].includes(trabajo.tipo)) throw new Error("Esta ejecución requiere aprobación de Eric.");
  return { lectura: true, nota: false };
}
