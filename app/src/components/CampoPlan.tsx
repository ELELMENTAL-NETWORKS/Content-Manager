"use client";
// Plan del cliente. En la cuenta principal (Capital Morgan) se elige de sus paquetes; «Otro» permite escribirlo.
// Las demás cuentas venden sus propios planes, así que lo escriben libre.
import { useId, useState } from "react";
import { PLANES_CAPITAL } from "@/lib/brief";

const OTRO = "__otro__";

export function CampoPlan({ valor, onChange, principal, rotulo = false }: { valor: string; onChange: (v: string) => void; principal: boolean; rotulo?: boolean }) {
  const id = useId();
  const enCatalogo = PLANES_CAPITAL.some(p => p.valor === valor);
  const [otro, setOtro] = useState(!!valor && !enCatalogo);
  const clase = rotulo ? "rotulo" : undefined;

  if (!principal) return <label className="campo"><span className={clase}>Plan</span>
    <input maxLength={120} placeholder="Ej.: 12 videos al mes" value={valor} onChange={e => onChange(e.target.value)} /></label>;

  const elegido = otro ? OTRO : valor;
  const detalle = PLANES_CAPITAL.find(p => p.valor === valor)?.detalle;
  return <div className="campo">
    <label htmlFor={id} className={clase}>Plan</label>
    <select id={id} value={elegido} onChange={e => { const v = e.target.value; if (v === OTRO) { setOtro(true); onChange(""); } else { setOtro(false); onChange(v); } }}>
      <option value="">Sin plan todavía</option>
      {PLANES_CAPITAL.map(p => <option key={p.valor} value={p.valor}>{p.valor}</option>)}
      <option value={OTRO}>Otro…</option>
    </select>
    {detalle && <span className="ayuda">{detalle}</span>}
    {otro && <input aria-label="Escribe el plan" maxLength={120} placeholder="Ej.: paquete especial de lanzamiento" value={valor} onChange={e => onChange(e.target.value)} autoFocus />}
  </div>;
}
