"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

// Dos formas de entrar: contraseña (inmediata, sin correo) o enlace por correo.
// El correo integrado de Supabase (plan gratis) solo manda ~2 enlaces por hora.
export default function Login() {
  const [modo, setModo] = useState<"clave" | "enlace">("clave");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "error">("");
  const [error, setError] = useState("");

  // Muestra el motivo cuando /auth/callback regresa aquí con ?error=…
  useEffect(() => {
    const motivo = new URLSearchParams(window.location.search).get("error");
    if (motivo) { setError(motivo); setEstado("error"); }
  }, []);

  function traducir(msg: string) {
    if (/rate limit/i.test(msg)) return "Supabase ya mandó el máximo de correos de esta hora. Entra con contraseña o espera un rato.";
    if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
    return msg;
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    if (modo === "clave") {
      const { error } = await supabase().auth.signInWithPassword({ email: correo, password: clave });
      if (error) { setError(traducir(error.message)); setEstado("error"); return; }
      window.location.href = "/";
      return;
    }
    const { error } = await supabase().auth.signInWithOtp({
      email: correo,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
    });
    if (error) { setError(traducir(error.message)); setEstado("error"); } else setEstado("enviado");
  }

  const cambiar = () => { setModo(modo === "clave" ? "enlace" : "clave"); setEstado(""); setError(""); };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <form onSubmit={entrar} className="caja" style={{ width: "min(100%, 440px)" }}>
        <div className="caja-cab"><span className="rotulo-fuerte">Capital Morgan</span><span className="rotulo">Content Manager</span></div>
        <div className="caja-cuerpo">
          <h1 className="titulo" style={{ fontSize: 40 }}>Entrar</h1>
          <p className="suave" style={{ margin: 0 }}>
            {modo === "clave"
              ? "Entra con tu correo y contraseña. Solo entran los correos autorizados."
              : "Te mandamos un enlace de acceso a tu correo. Solo entran los correos autorizados."}
          </p>
          <label className="campo"><span className="rotulo">Correo</span>
            <input type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          {modo === "clave" && (
            <label className="campo"><span className="rotulo">Contraseña</span>
              <input type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} />
            </label>
          )}
          <button className="btn btn-primario" disabled={estado === "enviando"}>
            {estado === "enviando" ? (modo === "clave" ? "Entrando…" : "Enviando…") : (modo === "clave" ? "Entrar" : "Enviar enlace")}
          </button>
          {estado === "enviado" && <p style={{ margin: 0 }}>Listo: revisa tu correo y abre el enlace en este navegador.</p>}
          {estado === "error" && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
          <button type="button" onClick={cambiar} className="suave"
            style={{ background: "none", border: 0, padding: 0, textAlign: "left", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
            {modo === "clave" ? "Prefiero que me manden un enlace por correo" : "Prefiero entrar con contraseña"}
          </button>
        </div>
      </form>
    </main>
  );
}
