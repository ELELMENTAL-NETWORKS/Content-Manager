"use client";
import { useEffect, useState } from "react";

// Regreso de la autorización de TikTok (Login Kit). Página pública: no guarda nada en Vercel.
// Reenvía el código a la PC de Eric (worker, `npm run tiktok-autorizar`, puerto fijo 53682), que lo cambia
// por el token con la clave secreta que solo existe en worker/.env.
const PUERTO = 53682;

export default function TiktokCallback() {
  const [msg, setMsg] = useState("Enviando la autorización a tu PC…");
  useEffect(() => {
    const q = window.location.search;
    if (!new URLSearchParams(q).get("code")) { setMsg(`TikTok no autorizó: ${new URLSearchParams(q).get("error_description") ?? new URLSearchParams(q).get("error") ?? "sin código"}.`); return; }
    window.location.replace(`http://127.0.0.1:${PUERTO}/${q}`);
    const t = setTimeout(() => setMsg("No encontré el autorizador en esta PC. Corre `npm run tiktok-autorizar` en content-manager/worker y vuelve a intentarlo desde aquí, en la misma computadora."), 4000);
    return () => clearTimeout(t);
  }, []);
  return <main className="marco" style={{ maxWidth: 640 }}><h1 className="titulo">TikTok</h1><p>{msg}</p></main>;
}
