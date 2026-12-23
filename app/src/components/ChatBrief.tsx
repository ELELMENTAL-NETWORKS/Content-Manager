"use client";
// Chat del brief (página pública /brief). La IA conversa y va llenando el formulario; el cliente puede corregirlo a mano.
import { Fragment, useEffect, useRef, useState } from "react";
import { saludoInicial, type MensajeChat } from "@/lib/brief-chat";
import type { Respuestas } from "@/lib/brief";
import { supabase } from "@/lib/supabase/client";

/** **negritas** y saltos de línea, sin HTML. */
function ConFormato({ texto }: { texto: string }) {
  return <>{texto.split("\n").map((linea, i) => <Fragment key={i}>{i > 0 && <br />}
    {linea.split(/(\*\*[^*]+\*\*)/g).map((t, k) => t.startsWith("**") && t.endsWith("**") && t.length > 4 ? <strong key={k}>{t.slice(2, -2)}</strong> : <Fragment key={k}>{t}</Fragment>)}
  </Fragment>)}</>;
}

export function ChatBrief({ token, nombre, equipo, antesDeEnviar, alGuardar, alNoDisponible }: {
  token: string; nombre: string; equipo?: string;
  antesDeEnviar: () => Promise<boolean>; alGuardar: (r: Respuestas) => void; alNoDisponible: () => void;
}) {
  const [mensajes, setMensajes] = useState<MensajeChat[] | null>(null);
  const [texto, setTexto] = useState(""), [enviando, setEnviando] = useState(false), [error, setError] = useState(""), [cerrado, setCerrado] = useState(false);
  const lista = useRef<HTMLDivElement>(null), entrada = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    supabase().rpc("brief_chat_publico", { p_token: token }).then(({ data, error }: { data: { mensajes: MensajeChat[] } | null; error: unknown }) => {
      if (error || !data) alNoDisponible(); else setMensajes(data.mensajes);
    });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: "smooth" }); }, [mensajes, enviando]);

  async function enviar() {
    const t = texto.trim();
    if (!t || enviando || cerrado) return;
    setEnviando(true); setError("");
    if (!(await antesDeEnviar())) { setEnviando(false); return; }
    setMensajes(m => [...(m ?? []), { rol: "cliente", contenido: t }]); setTexto("");
    try {
      const r = await fetch("/api/brief-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, mensaje: t }) });
      const j = await r.json().catch(() => ({})) as { respuesta?: string; respuestas?: Respuestas; error?: string; sinChat?: boolean };
      if (!r.ok || !j.respuesta) {
        setMensajes(m => (m ?? []).slice(0, -1)); setTexto(t);
        setError(j.error ?? "No hubo conexión. Revisa tu internet e inténtalo de nuevo.");
        if (j.sinChat) setCerrado(true);
      } else {
        setMensajes(m => [...(m ?? []), { rol: "ia", contenido: j.respuesta! }]);
        if (j.respuestas) alGuardar(j.respuestas);
      }
    } catch {
      setMensajes(m => (m ?? []).slice(0, -1)); setTexto(t);
      setError("No hubo conexión. Revisa tu internet e inténtalo de nuevo.");
    }
    setEnviando(false); entrada.current?.focus();
  }

  return <section className="chat-brief" aria-label="Chat con tu estratega">
    <div className="chat-brief-cab"><p className="rotulo-fuerte" style={{ margin: 0 }}>Tu estratega</p><span className="rotulo">IA · se guarda solo</span></div>
    <div className="chat-brief-lista" ref={lista} role="log" aria-live="polite" aria-busy={enviando}>
      {mensajes === null ? <p className="ayuda">Cargando la conversación…</p> : <>
        <div className="burbuja burbuja-ia"><ConFormato texto={saludoInicial(nombre, equipo)} /></div>
        {mensajes.map((m, i) => <div key={i} className={`burbuja burbuja-${m.rol}`}><ConFormato texto={m.contenido} /></div>)}
        {enviando && <div className="burbuja burbuja-ia burbuja-escribiendo" aria-label="Escribiendo"><span /><span /><span /></div>}
      </>}
    </div>
    {error && <p role="alert" className="chat-brief-error">{error}</p>}
    <form className="chat-brief-entrada" onSubmit={e => { e.preventDefault(); enviar(); }}>
      <label htmlFor="chat-brief-texto" className="sr-only">Tu mensaje</label>
      <textarea id="chat-brief-texto" ref={entrada} rows={2} maxLength={4000} value={texto} disabled={cerrado || mensajes === null}
        placeholder={cerrado ? "El chat no está disponible: sigue en «Mi brief»." : "Escribe tu respuesta… (Enter envía, Shift+Enter hace un salto de línea)"}
        onChange={e => setTexto(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }} />
      <button className="btn btn-chico btn-primario" type="submit" disabled={!texto.trim() || enviando || cerrado}>{enviando ? "…" : "Enviar"}</button>
    </form>
    <p className="ayuda" style={{ margin: 0 }}>Nunca compartas contraseñas por aquí.</p>
  </section>;
}
