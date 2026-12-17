import type { ReactNode } from "react";
export function EstadoConsulta({ consulta, vacio, children }: { consulta: { cargando: boolean; error: string | null; recargar: () => unknown }; vacio?: string | false; children?: ReactNode }) {
  if (consulta.cargando) return <div className="estado-consulta" role="status" aria-busy="true"><p>Cargando…</p></div>;
  if (consulta.error) return <div className="estado-consulta estado-error" role="alert"><p>No se pudo cargar esta información. {consulta.error}</p><button type="button" className="btn btn-chico" onClick={() => consulta.recargar()}>Reintentar</button></div>;
  if (vacio) return <div className="estado-consulta"><p>{vacio}</p></div>;
  return children;
}
