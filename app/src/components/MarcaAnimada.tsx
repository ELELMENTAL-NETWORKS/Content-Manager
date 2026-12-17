"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMovimiento } from "./Preferencias";
export function MarcaAnimada() {
  const { reducido } = useMovimiento();
  const frame = useRef<HTMLIFrameElement>(null);
  const [pausado, setPausado] = useState(false), [visible, setVisible] = useState(true);
  useEffect(() => {
    const actualizar = () => setVisible(!document.hidden); actualizar(); document.addEventListener("visibilitychange", actualizar);
    return () => document.removeEventListener("visibilitychange", actualizar);
  }, []);
  const enviar = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: "cm-motion", off: pausado || reducido || !visible }, window.location.origin);
  }, [pausado, reducido, visible]);
  useEffect(enviar, [enviar]);
  return <><div className="marca-particulas" aria-hidden="true"><img className="marca-modelo-respaldo" src="/marca/m-estatica.png" width="700" height="650" alt="" />{!reducido && <iframe ref={frame} src="/marca/escena.html" title="M de Capital Morgan" tabIndex={-1} onLoad={enviar} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />}</div><div className="login-arte-pie"><p>Tu criterio. Tu contenido. Tu equipo.</p>{!reducido && <button type="button" className="enlace-boton" aria-pressed={pausado} onClick={() => setPausado(!pausado)}>{pausado ? "Reanudar movimiento" : "Pausar movimiento"}</button>}</div></>;
}
