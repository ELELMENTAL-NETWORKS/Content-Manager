"use client";
// Roadmap de onboarding: etapas y pasos (ETAPAS_ONBOARDING / PASOS_ONBOARDING) como un camino.
// modo "equipo": guía interna y botón para marcar · modo "cliente": solo lectura con textos para el cliente (página /brief).
import { useState } from "react";
import { ETAPAS_ONBOARDING, PASOS_ONBOARDING, type PasoHecho, type QuienPaso } from "@/lib/brief";

type Avance = Record<string, Partial<PasoHecho> | undefined> | null | undefined;
const QUIEN: Record<"equipo" | "cliente", Record<QuienPaso, string>> = {
  equipo: { equipo: "Lo hace el equipo", cliente: "Lo hace el cliente", juntos: "Equipo y cliente" },
  cliente: { equipo: "Lo hace tu equipo", cliente: "Lo haces tú", juntos: "Lo hacemos juntos" },
};
const dia = (iso?: string) => iso ? new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "long" }) : "";

export function Roadmap({ avance, modo, slug = "", puede = false, ocupado = "", marcar }: {
  avance: Avance; modo: "equipo" | "cliente"; slug?: string; puede?: boolean; ocupado?: string; marcar?: (paso: string, hecho: boolean) => void;
}) {
  const hecho = (id: string) => !!avance?.[id]?.hecho;
  const siguiente = PASOS_ONBOARDING.find(p => !hecho(p.id));
  const hechos = PASOS_ONBOARDING.filter(p => hecho(p.id)).length;
  const [abierto, setAbierto] = useState(siguiente?.id ?? PASOS_ONBOARDING[PASOS_ONBOARDING.length - 1].id);
  const iEtapa = siguiente ? ETAPAS_ONBOARDING.findIndex(e => e.id === siguiente.etapa) : ETAPAS_ONBOARDING.length - 1;
  const paso = PASOS_ONBOARDING.find(p => p.id === abierto) ?? PASOS_ONBOARDING[0];
  const nPaso = PASOS_ONBOARDING.indexOf(paso) + 1;
  const datoPaso = avance?.[paso.id];
  const estadoDe = (id: string) => hecho(id) ? "hecho" : siguiente?.id === id ? "actual" : "pendiente";

  return <div className="roadmap-marco">
    <div className="roadmap-resumen">
      <div>
        <p className="rotulo">{siguiente ? `Etapa ${iEtapa + 1} de ${ETAPAS_ONBOARDING.length}` : "Onboarding completo"}</p>
        <p className="roadmap-titulo">{siguiente ? ETAPAS_ONBOARDING[iEtapa].nombre : modo === "cliente" ? "¡Ya estamos produciendo tu contenido!" : "Cliente listo para pasar a Activo"}</p>
        <p className="ayuda" style={{ margin: 0 }}>{siguiente ? <>Siguiente paso: <strong>{siguiente.nombre}</strong></> : modo === "cliente" ? "Terminamos el arranque. Gracias por tu confianza." : "Cambia el estado del cliente a «Activo» en Datos."}</p>
      </div>
      <div className="roadmap-cuenta">
        <span className="roadmap-cifra">{hechos}<span>/{PASOS_ONBOARDING.length}</span></span>
        <div className="progreso-brief" role="progressbar" aria-label="Avance del onboarding" aria-valuemin={0} aria-valuemax={PASOS_ONBOARDING.length} aria-valuenow={hechos}><span style={{ width: `${Math.round(hechos / PASOS_ONBOARDING.length * 100)}%` }} /></div>
      </div>
    </div>

    <ol className="roadmap">{ETAPAS_ONBOARDING.map((e, i) => {
      const pasos = PASOS_ONBOARDING.filter(p => p.etapa === e.id);
      const completa = pasos.every(p => hecho(p.id));
      const estado = completa ? "completa" : i === iEtapa ? "en-curso" : "por-venir";
      return <li key={e.id} className={`roadmap-etapa roadmap-${estado}`}>
        <div className="roadmap-etapa-cab">
          <span className="rotulo">{String(i + 1).padStart(2, "0")} · {completa ? "Completada" : i === iEtapa ? "En curso" : "Por venir"}</span>
          <h3 className="roadmap-etapa-nombre">{e.nombre}</h3>
          <p className="ayuda" style={{ margin: 0 }}>{e.lema}</p>
        </div>
        <ol className="roadmap-pasos">{pasos.map(p => {
          const est = estadoDe(p.id), n = PASOS_ONBOARDING.indexOf(p) + 1;
          return <li key={p.id} className={`roadmap-paso roadmap-paso-${est}`}>
            <button type="button" className="roadmap-boton" aria-pressed={abierto === p.id} aria-controls="roadmap-detalle" onClick={() => {
                setAbierto(p.id);
                // En celular el detalle queda debajo del camino: lo traemos a la vista.
                if (matchMedia("(max-width: 900px)").matches) requestAnimationFrame(() => document.getElementById("roadmap-detalle")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
              }}
              aria-label={`Paso ${n}: ${p.nombre}. ${est === "hecho" ? "Hecho" : est === "actual" ? "Siguiente" : "Pendiente"}`}>
              <span className="roadmap-nodo" aria-hidden="true">{est === "hecho" ? "✓" : n}</span>
              <span className="roadmap-paso-nombre">{p.nombre}</span>
            </button>
          </li>;
        })}</ol>
      </li>;
    })}</ol>

    <div className="roadmap-detalle" id="roadmap-detalle" aria-live="polite">
      <div className="roadmap-detalle-cab">
        <p className="rotulo">Paso {nPaso} de {PASOS_ONBOARDING.length} · {ETAPAS_ONBOARDING.find(e => e.id === paso.etapa)?.nombre}</p>
        <span className={`roadmap-chip roadmap-chip-${estadoDe(paso.id)}`}>{hecho(paso.id) ? `Hecho${datoPaso?.at ? ` el ${dia(datoPaso.at)}` : ""}` : siguiente?.id === paso.id ? "Siguiente" : "Pendiente"}</span>
      </div>
      <h3 className="h3" style={{ margin: 0 }}>{paso.nombre}</h3>
      <p style={{ margin: 0 }}>{modo === "cliente" ? paso.cliente : paso.guia.replace("<slug>", slug)}</p>
      <p className="ayuda" style={{ margin: 0 }}>{QUIEN[modo][paso.quien]}{modo === "equipo" && hecho(paso.id) && datoPaso?.por ? ` · Marcó: ${datoPaso.por}` : ""}</p>
      {modo === "equipo" && marcar && (puede
        ? <div className="fila"><button type="button" className={`btn btn-chico ${hecho(paso.id) ? "btn-tenue" : "btn-primario"}`} disabled={!!ocupado} onClick={() => marcar(paso.id, !hecho(paso.id))}>
            {ocupado === paso.id ? "Guardando…" : hecho(paso.id) ? "Marcar como pendiente" : "Marcar como hecho"}</button></div>
        : <p className="ayuda" style={{ margin: 0 }}>Tu rol puede consultar el avance, pero no marcar pasos.</p>)}
    </div>
  </div>;
}
