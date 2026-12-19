// Operaciones de Auth aisladas en Supabase. Nunca poner la service_role en Vercel.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowed = new Set((Deno.env.get("CM_APP_ORIGINS") || "https://contentmanager.capitalmorgan.com,https://content-manager-opal.vercel.app,http://localhost:3000").split(",").map(s => s.trim()));
const responder = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
Deno.serve(async req => {
  if (req.method !== "POST") return responder({ error: "Método no permitido." }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return responder({ error: "Sesión requerida." }, 401);
  const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } }, db: { schema: "capital_morgan" }, auth: { persistSession: false } });
  const { data: { user }, error: authError } = await caller.auth.getUser();
  if (authError || !user) return responder({ error: "La sesión venció." }, 401);
  const body = await req.json().catch(() => null);
  if (!body || !allowed.has(body.origen)) return responder({ error: "Solicitud no válida." }, 400);
  const admin = createClient(url, service, { db: { schema: "capital_morgan" }, auth: { persistSession: false, autoRefreshToken: false } });
  // Manda el correo de invitación sin tocar la contraseña ni la metadata de una cuenta Auth que ya exista.
  async function enviarInvitacion(email: string) {
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${body.origen}/auth/callback?next=/auth/invitacion`, data: { cm_primera_clave: true } });
    if (error && (error.code === "email_exists" || error.code === "user_already_exists" || /already.*registered|already.*exists/i.test(error.message))) {
      const authClient = createClient(url, anon, { auth: { persistSession: false } });
      const r = await authClient.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${body.origen}/auth/callback?next=/auth/invitacion` } });
      return r.error;
    }
    return error;
  }
  try {
    // Equipos de cada cuenta: el permiso (admin de esa cuenta o superadmin) lo decide la base con el JWT de quien invita.
    if (["invitar_cuenta", "reenviar_cuenta"].includes(body.accion)) {
      let cuenta: string, email: string, rol: string;
      if (body.accion === "reenviar_cuenta") {
        const m = await caller.from("miembros_cuenta").select("cuenta_id,email,rol,estado").eq("id", body.id).single();
        if (m.error || m.data.estado !== "pendiente") return responder({ error: "La invitación ya no está pendiente." }, 400);
        cuenta = m.data.cuenta_id; email = m.data.email; rol = m.data.rol;
      } else { cuenta = String(body.cuenta || ""); email = String(body.email || "").trim().toLowerCase(); rol = String(body.rol || ""); }
      const preparar = await caller.rpc("preparar_invitacion_cuenta", { p_cuenta: cuenta, p_email: email, p_rol: rol }); if (preparar.error) throw preparar.error;
      const envioError = await enviarInvitacion(email);
      const guardar = await admin.from("miembros_cuenta").update({ envio_estado: envioError ? "error" : "solicitado", enviada_at: envioError ? null : new Date().toISOString() }).eq("id", preparar.data).eq("estado", "pendiente");
      if (envioError || guardar.error) return responder({ error: "La invitación quedó registrada, pero no se pudo confirmar el envío del correo. Revisa su estado antes de reenviar." }, 502);
      return responder({ mensaje: "Invitación enviada. La persona entra a la cuenta al aceptar el correo." });
    }
    const cap = await caller.rpc("tiene_capacidad", { p_capacidad: "equipo" });
    if (cap.error || !cap.data) return responder({ error: "No tienes permiso para administrar el equipo." }, 403);
    if (["rol", "suspender", "reactivar"].includes(body.accion)) {
      const r = await caller.rpc("gestionar_miembro", { p_id: body.id, p_accion: body.accion, p_rol: body.rol ?? null }); if (r.error) throw r.error;
      return responder({ mensaje: "Acceso actualizado en Content Manager." });
    }
    if (body.accion === "cancelar") {
      const r = await caller.rpc("cancelar_invitacion", { p_id: body.id }); if (r.error) throw r.error;
      return responder({ mensaje: "Invitación cancelada." });
    }
    if (body.accion === "recuperacion") {
      // La consulta usa el JWT del administrador; nunca lista usuarios globales de Auth.
      const miembro = await caller.from("miembros").select("id,email,estado").eq("id", body.id).single();
      if (miembro.error || miembro.data.estado !== "activo") return responder({ error: "El miembro no está disponible." }, 400);
      const limite = await caller.rpc("registrar_recuperacion", { p_id: miembro.data.id }); if (limite.error) throw limite.error;
      const authClient = createClient(url, anon, { auth: { persistSession: false } });
      const r = await authClient.auth.resetPasswordForEmail(miembro.data.email, { redirectTo: `${body.origen}/auth/callback?next=/auth/clave` });
      if (r.error) return responder({ error: "No se pudo solicitar el correo de recuperación. Revisa la configuración del correo y espera antes de reintentar." }, 502);
      return responder({ mensaje: "Se solicitó el correo de recuperación. La persona definirá su contraseña." });
    }
    if (!["invitar", "reenviar"].includes(body.accion)) return responder({ error: "Acción no válida." }, 400);
    let email: string, rol: string;
    if (body.accion === "reenviar") {
      const i = await caller.from("invitaciones").select("email,rol,estado").eq("id", body.id).single();
      if (i.error || i.data.estado !== "pendiente") return responder({ error: "La invitación ya no está pendiente." }, 400);
      email = i.data.email; rol = i.data.rol;
    } else { email = String(body.email || "").trim().toLowerCase(); rol = String(body.rol || ""); }
    const preparar = await caller.rpc("preparar_invitacion", { p_email: email, p_rol: rol }); if (preparar.error) throw preparar.error;
    const id = preparar.data;
    const envioError = await enviarInvitacion(email);
    const guardar = await admin.from("invitaciones").update({ envio_estado: envioError ? "error" : "solicitado", enviada_at: envioError ? null : new Date().toISOString() }).eq("id", id).eq("estado", "pendiente");
    if (envioError || guardar.error) return responder({ error: "La invitación quedó registrada, pero no se pudo confirmar la solicitud de correo. Revisa su estado antes de reenviar." }, 502);
    return responder({ mensaje: "Invitación registrada. Se solicitó el envío; aparecerá activa cuando la persona la acepte." });
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : (error as { message?: string })?.message || "No se pudo completar el cambio.";
    return responder({ error: mensaje }, 400);
  }
});
