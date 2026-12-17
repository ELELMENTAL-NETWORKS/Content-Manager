"use client";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { errorAuth } from "@/lib/permisos";
import { Password } from "./Password";
export function CambiarClave({ recuperacion = false }: { recuperacion?: boolean }) {
  const [clave, setClave] = useState(""), [confirmar, setConfirmar] = useState("");
  const [error, setError] = useState(""), [estado, setEstado] = useState<"comprobando" | "lista" | "guardando" | "hecho" | "sin-sesion">("comprobando");
  const bloqueo = useRef(false);
  useEffect(() => { let vivo = true; supabase().auth.getUser().then(({ data }: { data: { user: User | null } }) => { if (vivo) setEstado(data.user ? "lista" : "sin-sesion"); }).catch(() => { if (vivo) setEstado("sin-sesion"); }); return () => { vivo = false; }; }, []);
  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (bloqueo.current) return; setError("");
    if (clave.length < 12) { setError("Utiliza al menos 12 caracteres."); return; }
    if (clave !== confirmar) { setError("Las contraseñas no coinciden."); return; }
    bloqueo.current = true; setEstado("guardando");
    try { const r = await supabase().auth.updateUser({ password: clave }); if (r.error) throw r.error; setClave(""); setConfirmar(""); setEstado("hecho"); }
    catch (e) { setError(errorAuth((e as Error).message)); setEstado("lista"); } finally { bloqueo.current = false; }
  }
  if (estado === "comprobando") return <p role="status">Comprobando tu sesión…</p>;
  if (estado === "sin-sesion") return <p className="aviso">El enlace venció o no hay una sesión válida. <Link href="/login">Solicitar un nuevo enlace</Link></p>;
  if (estado === "hecho") return <div className="caja-cuerpo"><p role="status">Tu contraseña se actualizó.</p><Link href="/" className="btn btn-primario">Continuar a Content Manager</Link></div>;
  return <form className="formulario-cuenta" onSubmit={guardar} style={{ display: "flex", flexDirection: "column", gap: 18 }} aria-busy={estado === "guardando"}>
    <p className="ayuda">Esta contraseña corresponde a tu identidad de Korsego. Cambiarla afecta a otros productos que utilicen la misma cuenta.</p>
    <label className="campo"><span>Nueva contraseña</span><Password aria-label="Nueva contraseña" required minLength={12} maxLength={128} autoComplete="new-password" value={clave} onChange={e => setClave(e.target.value)} /></label>
    <label className="campo"><span>Confirmar nueva contraseña</span><Password aria-label="Confirmar nueva contraseña" required minLength={12} maxLength={128} autoComplete="new-password" value={confirmar} onChange={e => setConfirmar(e.target.value)} /></label>
    <button className="btn btn-primario" disabled={estado === "guardando"}>{estado === "guardando" ? "Guardando…" : recuperacion ? "Establecer contraseña" : "Cambiar mi contraseña"}</button>
    {error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
  </form>;
}
