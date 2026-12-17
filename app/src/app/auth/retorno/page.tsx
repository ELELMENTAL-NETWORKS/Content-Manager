"use client";
import { useEffect, useRef, useState } from "react";
import { destinoAuth } from "@/lib/permisos";
import Link from "next/link";
import { AuthLayout } from "@/components/AuthLayout";
import { supabase } from "@/lib/supabase/client";
export default function Retorno() {
  const [error, setError] = useState("");
  const proceso = useRef<Promise<string> | null>(null);
  useEffect(() => {
    let vivo = true;
    async function terminar(): Promise<string> {
      const hash = new URLSearchParams(location.hash.slice(1));
      const access_token = hash.get("access_token"), refresh_token = hash.get("refresh_token"), tipo = hash.get("type");
      const next = destinoAuth(new URLSearchParams(location.search).get("next"));
      history.replaceState(null, "", location.pathname);
      if (!access_token || !refresh_token) throw new Error("El enlace está incompleto o venció. Solicita uno nuevo.");
      const r = await supabase().auth.setSession({ access_token, refresh_token });
      if (r.error) throw new Error("El enlace venció o ya no es válido. Solicita uno nuevo.");
      return tipo === "recovery" ? "/auth/clave" : tipo === "invite" ? "/auth/invitacion" : next;
    }
    proceso.current ??= terminar();
    proceso.current.then(destino => { if (vivo) location.replace(destino); }).catch(e => { if (vivo) setError(e.message || "No se pudo completar el acceso. Revisa tu conexión."); });
    return () => { vivo = false; };
  }, []);
  return <AuthLayout><h1 className="titulo">Confirmando acceso</h1>{error ? <p role="alert">{error} <Link href="/login">Volver al acceso</Link></p> : <p role="status">Un momento…</p>}</AuthLayout>;
}
