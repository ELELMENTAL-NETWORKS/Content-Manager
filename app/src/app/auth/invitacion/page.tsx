"use client";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { AuthLayout } from "@/components/AuthLayout";
import { Password } from "@/components/Password";
import { supabase } from "@/lib/supabase/client";
import { errorAuth } from "@/lib/permisos";
export default function AceptarInvitacion() {
  const [correo, setCorreo] = useState(""), [clave, setClave] = useState(""), [confirmar, setConfirmar] = useState("");
  const [error, setError] = useState(""), [estado, setEstado] = useState("comprobando"), [nueva, setNueva] = useState(false); const bloqueo = useRef(false);
  useEffect(() => { let vivo = true; supabase().auth.getUser().then(({ data }: { data: { user: User | null } }) => { if (!vivo) return; if (!data.user) setEstado("sin-sesion"); else { setCorreo(data.user.email || ""); setNueva(!!data.user.user_metadata?.cm_primera_clave); setEstado("lista"); } }).catch(() => { if (vivo) setEstado("sin-sesion"); }); return () => { vivo = false; }; }, []);
  async function aceptar(e: React.FormEvent) {
    e.preventDefault(); if (bloqueo.current) return; setError("");
    if (nueva && (clave.length < 12 || clave !== confirmar)) { setError("Escribe y confirma una contraseña de al menos 12 caracteres."); return; }
    bloqueo.current = true; setEstado("guardando");
    try {
      const sb = supabase();
      // Validar que la invitación sigue vigente antes de cambiar la contraseña de una identidad nueva.
      const validar = await sb.rpc("comprobar_invitacion"); if (validar.error) throw new Error(validar.error.message);
      if (nueva) { const r = await sb.auth.updateUser({ password: clave, data: { cm_primera_clave: false } }); if (r.error) throw new Error(errorAuth(r.error.message)); }
      const r = await sb.rpc("aceptar_invitacion"); if (r.error) throw r.error;
      location.assign("/");
    } catch (e) { setError((e as Error).message); setEstado("lista"); } finally { bloqueo.current = false; }
  }
  return <AuthLayout><div><p className="rotulo">Content Manager / Equipo</p><h1 className="titulo" style={{ marginTop: 16 }}>Unirte al equipo</h1></div>{estado === "comprobando" ? <p role="status">Comprobando tu sesión…</p> : estado === "sin-sesion" ? <p className="aviso">Abre el enlace de tu invitación o <Link href="/login">entra con el correo invitado</Link> y vuelve a esta página.</p> : <form onSubmit={aceptar}><p>Continuarás con <strong>{correo}</strong>.</p>{nueva ? <><label className="campo"><span>Tu contraseña</span><Password required minLength={12} autoComplete="new-password" value={clave} onChange={e => setClave(e.target.value)} /></label><label className="campo"><span>Confirma tu contraseña</span><Password required minLength={12} autoComplete="new-password" value={confirmar} onChange={e => setConfirmar(e.target.value)} /></label></> : <p className="ayuda">Usarás tu cuenta existente y su contraseña actual.</p>}<button className="btn btn-primario" disabled={estado === "guardando"}>{estado === "guardando" ? "Activando acceso…" : "Aceptar invitación"}</button>{error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}</form>}</AuthLayout>;
}
