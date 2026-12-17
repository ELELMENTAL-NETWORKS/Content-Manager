"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { errorAuth } from "@/lib/permisos";
import { AuthLayout } from "@/components/AuthLayout";
import { Password } from "@/components/Password";
export default function Login() {
  const [modo, setModo] = useState<"clave" | "enlace" | "recuperar">("clave");
  const [correo, setCorreo] = useState(""), [clave, setClave] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado">(""), [error, setError] = useState("");
  const bloqueo = useRef(false);
  useEffect(() => { const motivo = new URLSearchParams(location.search).get("error"); if (motivo) setError(errorAuth(motivo)); }, []);
  async function entrar(e: React.FormEvent) {
    e.preventDefault(); if (bloqueo.current) return; bloqueo.current = true; setEstado("enviando"); setError("");
    try {
      const sb = supabase(); const email = correo.trim();
      if (modo === "clave") {
        const r = await sb.auth.signInWithPassword({ email, password: clave }); if (r.error) throw r.error;
        window.location.assign("/"); return;
      }
      if (modo === "recuperar") {
        const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/auth/clave` }); if (r.error) throw r.error;
      } else {
        const r = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback`, shouldCreateUser: false } });
        // Evitar revelar si existe una cuenta.
        if (r.error && !/not found|not allowed|signups/i.test(r.error.message)) throw r.error;
      }
      setEstado("enviado");
    } catch (e) { setError(errorAuth((e as Error).message)); setEstado(""); }
    finally { bloqueo.current = false; }
  }
  function cambiar(nuevo: typeof modo) { if (bloqueo.current) return; setModo(nuevo); setEstado(""); setError(""); setClave(""); }
  return <AuthLayout><div><p className="rotulo">Content Manager / Acceso al equipo</p><h1 className="titulo" style={{ margin: "16px 0 12px" }}>{modo === "recuperar" ? "Recuperar acceso" : "Entrar"}</h1><p className="suave">{modo === "clave" ? "Continúa con tu correo y contraseña." : modo === "recuperar" ? "Solicita un enlace para definir una nueva contraseña." : "Recibe un enlace de acceso en tu correo."}</p></div>
    <form onSubmit={entrar} aria-busy={estado === "enviando"}>
      <label className="campo"><span>Correo</span><input type="email" autoComplete="email" required value={correo} onChange={e => setCorreo(e.target.value)} /></label>
      {modo === "clave" && <label className="campo"><span>Contraseña</span><Password required autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} /></label>}
      {modo === "clave" && <button type="button" className="enlace-boton" style={{ alignSelf: "flex-end", fontSize: 13 }} onClick={() => cambiar("recuperar")}>Olvidé mi contraseña</button>}
      <button className="btn btn-primario" disabled={estado === "enviando" || estado === "enviado"}>{estado === "enviando" ? "Un momento…" : estado === "enviado" ? "Solicitud enviada" : modo === "clave" ? "Entrar →" : modo === "recuperar" ? "Enviar recuperación →" : "Enviar enlace →"}</button>
      {estado === "enviado" && <p role="status" className="aviso">Si tu cuenta permite este acceso, recibirás un enlace. Revisa tu correo y abre el enlace en este navegador.</p>}
      {error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
      <button type="button" className="enlace-boton" disabled={estado === "enviando"} onClick={() => cambiar(modo === "clave" ? "enlace" : "clave")}>{modo === "clave" ? "Prefiero un enlace por correo" : "Volver a contraseña"}</button>
    </form><p className="login-pie">Acceso por invitación.<br />¿Necesitas acceso? Contacta a quien administra tu equipo.</p></AuthLayout>;
}
