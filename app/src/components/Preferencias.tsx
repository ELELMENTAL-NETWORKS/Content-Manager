"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
type Movimiento = "sistema" | "reducido";
const Contexto = createContext({ movimiento: "sistema" as Movimiento, reducido: false, cambiar: (_: Movimiento) => {} });
export const useMovimiento = () => useContext(Contexto);
export function Preferencias({ children }: { children: ReactNode }) {
  const [movimiento, setMovimiento] = useState<Movimiento>("sistema"), [sistema, setSistema] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"); const actualizar = () => setSistema(q.matches);
    actualizar(); q.addEventListener("change", actualizar);
    try { if (localStorage.getItem("cm-motion") === "off") setMovimiento("reducido"); } catch {}
    return () => q.removeEventListener("change", actualizar);
  }, []);
  const reducido = sistema || movimiento === "reducido";
  useEffect(() => { document.documentElement.dataset.motion = reducido ? "off" : "on"; }, [reducido]);
  function cambiar(valor: Movimiento) { setMovimiento(valor); try { localStorage.setItem("cm-motion", valor === "reducido" ? "off" : "on"); } catch {} }
  return <Contexto.Provider value={{ movimiento, reducido, cambiar }}>{children}</Contexto.Provider>;
}
