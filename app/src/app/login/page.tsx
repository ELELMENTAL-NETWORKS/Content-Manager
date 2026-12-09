"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function Login() {
  const [correo, setCorreo] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "error">("");
  const [error, setError] = useState("");

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    const { error } = await supabase().auth.signInWithOtp({
      email: correo,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
    });
    if (error) { setError(error.message); setEstado("error"); } else setEstado("enviado");
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <form onSubmit={entrar} className="caja" style={{ width: "min(100%, 440px)" }}>
        <div className="caja-cab"><span className="rotulo-fuerte">Capital Morgan</span><span className="rotulo">Content Manager</span></div>
        <div className="caja-cuerpo">
          <h1 className="titulo" style={{ fontSize: 40 }}>Entrar</h1>
          <p className="suave" style={{ margin: 0 }}>Te mandamos un enlace de acceso a tu correo. Solo entran los correos autorizados.</p>
          <label className="campo"><span className="rotulo">Correo</span>
            <input type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
          </label>
          <button className="btn btn-primario" disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Enviar enlace"}</button>
          {estado === "enviado" && <p style={{ margin: 0 }}>Listo: revisa tu correo y abre el enlace en este navegador.</p>}
          {estado === "error" && <p role="alert" style={{ margin: 0, color: "var(--accent)" }}>{error}</p>}
        </div>
      </form>
    </main>
  );
}
