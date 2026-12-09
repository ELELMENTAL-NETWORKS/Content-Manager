import { CONSCIENCIA, nombreTipo, type Etapa } from "@/lib/estrategia";

export function EtiquetaEtapa({ etapa, consciencia, tipo }: { etapa: Etapa | null; consciencia?: number | null; tipo?: string | null }) {
  if (!etapa) return <span className="chip" title="Sin etapa asignada">Sin etapa</span>;
  return (
    <span className="fila" style={{ gap: 6 }}>
      <span className={`chip chip-${etapa}`}>{etapa}</span>
      {consciencia ? <span className="rotulo" title={CONSCIENCIA[consciencia]}>Nivel {consciencia}</span> : null}
      {tipo ? <span className="rotulo">· {nombreTipo(tipo)}</span> : null}
    </span>
  );
}

export function AvisoWorker({ enLinea, que }: { enLinea: boolean; que: string }) {
  if (enLinea) return null;
  return (
    <p className="vacio" style={{ margin: 0, textAlign: "left" }}>
      <strong>Tu PC está apagada o el worker no está corriendo.</strong> {que} Enciéndelo con <code>npm start</code> en <code>content-manager/worker</code>.
    </p>
  );
}
