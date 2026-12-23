"use client";
import { useState } from "react";
import { CAMPOS_OPCIONALES, SECCIONES_ESENCIALES, SECCIONES_OPCIONALES, avance, vacio, type Campo, type Respuestas, type Seccion } from "@/lib/brief";

function Opciones({ campo, valor, cambiar, soloLectura }: { campo: Campo; valor: string | string[] | undefined; cambiar: (v: string | string[]) => void; soloLectura: boolean }) {
  const multiple = campo.tipo === "multi";
  const elegidas = Array.isArray(valor) ? valor : valor ? [valor] : [];
  return <div className="opciones-brief" role={multiple ? "group" : "radiogroup"} aria-labelledby={`et-${campo.clave}`}>
    {campo.opciones!.map(o => {
      const activa = elegidas.includes(o);
      return <button key={o} type="button" role={multiple ? "checkbox" : "radio"} aria-checked={activa} disabled={soloLectura} className="opcion-brief"
        onClick={() => cambiar(multiple ? (activa ? elegidas.filter(x => x !== o) : [...elegidas, o]) : (activa ? "" : o))}>{o}</button>;
    })}
  </div>;
}

type Props = { valores: Respuestas; cambiar: (r: Respuestas) => void; soloLectura?: boolean; marcarFaltantes?: boolean };

function Bloque({ s, n, valores, cambiar, soloLectura = false, marcarFaltantes = false }: Props & { s: Seccion; n: string }) {
  const set = (clave: string, v: string | string[]) => cambiar({ ...valores, [clave]: v });
  const hechas = s.campos.filter(c => !vacio(valores[c.clave])).length;
  return <section className="caja" aria-labelledby={`sec-${s.id}`}>
    <div className="caja-cab"><h2 className="rotulo-fuerte" id={`sec-${s.id}`}>{n} · {s.titulo}</h2><span className="rotulo">{hechas}/{s.campos.length}</span></div>
    <div className="caja-cuerpo">
      <p className="ayuda" style={{ margin: 0 }}>{s.intro}</p>
      <div className="rejilla-2">
        {s.campos.map(c => {
          const v = valores[c.clave];
          const falta = marcarFaltantes && c.requerido && vacio(v);
          const ancho = c.tipo === "largo" || c.tipo === "multi" || c.tipo === "opcion";
          const etiqueta = <span className="rotulo" id={`et-${c.clave}`}>{c.etiqueta}{c.requerido && <span aria-hidden="true" style={{ color: "var(--accent)" }}> *</span>}{c.requerido && <span className="sr-only"> (obligatoria)</span>}</span>;
          const ayuda = (c.ayuda || falta) && <span className="ayuda" id={`ay-${c.clave}`} style={falta ? { color: "var(--accent)" } : undefined}>{falta ? "Esta respuesta es necesaria para enviar." : c.ayuda}</span>;
          if (c.tipo === "opcion" || c.tipo === "multi") return <div className="campo" key={c.clave} style={{ gridColumn: "1 / -1" }}>{etiqueta}<Opciones campo={c} valor={v} cambiar={x => set(c.clave, x)} soloLectura={soloLectura} />{ayuda}</div>;
          const comunes = { id: `campo-${c.clave}`, value: typeof v === "string" ? v : "", readOnly: soloLectura, placeholder: c.ejemplo ? `Ej.: ${c.ejemplo}` : undefined, maxLength: 5000, "aria-invalid": falta || undefined, "aria-describedby": ayuda ? `ay-${c.clave}` : undefined };
          return <label className="campo" key={c.clave} style={ancho ? { gridColumn: "1 / -1" } : undefined}>{etiqueta}
            {c.tipo === "largo" ? <textarea rows={3} {...comunes} onChange={e => set(c.clave, e.target.value)} /> : <input type={c.tipo === "url" ? "url" : "text"} inputMode={c.tipo === "url" ? "url" : undefined} {...comunes} onChange={e => set(c.clave, e.target.value)} />}
            {ayuda}</label>;
        })}
      </div>
    </div>
  </section>;
}

/** Formulario del brief. Lo usan el equipo (ficha del cliente) y el cliente (página pública con enlace).
 *  Primero el brief esencial; después «Si quieres contarnos más», cerrado salvo que ya tenga respuestas. */
export function FormularioBrief(props: Props) {
  const { valores } = props;
  const { respondidas, total, extra } = avance(valores);
  const [abierto, setAbierto] = useState(extra > 0);
  return <div className="stack-contenido">
    <div className="progreso-brief" aria-label={`${respondidas} de ${total} preguntas esenciales respondidas`}><span style={{ width: `${Math.round(respondidas / total * 100)}%` }} /></div>
    {SECCIONES_ESENCIALES.map((s, i) => <Bloque key={s.id} s={s} n={String(i + 1).padStart(2, "0")} {...props} />)}
    <details className="brief-extra" open={abierto} onToggle={e => setAbierto((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span className="rotulo-fuerte">Si quieres contarnos más</span> <span className="rotulo">Opcional · {extra}/{CAMPOS_OPCIONALES.length}</span>
        <span className="ayuda" style={{ display: "block", marginTop: 6 }}>No hace falta: tu estilo, tus formatos y tu forma de comunicar te los proponemos nosotros y tú los apruebas. Si ya tienes preferencias, aquí puedes adelantarlas.</span></summary>
      {abierto && <div className="stack-contenido" style={{ marginTop: 16 }}>
        {SECCIONES_OPCIONALES.map((s, i) => <Bloque key={s.id} s={s} n={`+${i + 1}`} {...props} />)}
      </div>}
    </details>
  </div>;
}
