"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { DecisionCorte, DecisionGuion, DecisionIdeaPieza } from "@/components/Decisiones";
import { EtiquetaEtapa } from "@/components/Etiquetas";
import { Clasificacion } from "@/components/Clasificacion";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { Pestanas } from "@/components/Pestanas";
import { Puede, useAcceso } from "@/components/Acceso";
import { permite } from "@/lib/permisos";
import { descartarPieza, reanudar, notaTramo, recuperarPieza, vetar } from "@/lib/acciones";
import { fecha, urlRender, useConsulta, useWorker } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import { esperaCorteDeEric, type Aprobacion, type Evento, type Pieza } from "@/lib/tipos";
const PESTANAS = [["resumen","Resumen"],["guion","Guion"],["edicion","Edición"],["copy","Copy"],["historial","Historial"]] as const;
type Vista = typeof PESTANAS[number][0];
const PASOS = [["Idea",["IDEA","IDEA_OK"]],["Guion",["GUION","GUION_OK"]],["Grabación",["POR_GRABAR","CRUDO"]],["Plan",["PLAN","PLAN_OK"]],["Edición y corte",["EN_EDICION","REVISION","CORTE_OK"]],["Copy",["COPY_OK"]],["Salida",["PROGRAMADO","PUBLICADO","MEDIDO"]]] as const;
export default function FichaPieza() {
  const { id } = useParams<{ id: string }>(); const w = useWorker(), acceso = useAcceso();
  const r = useConsulta<Pieza>(`pieza-${id}`, ["piezas"], () => supabase().from("piezas").select("*").eq("id", id).maybeSingle());
  const aprob = useConsulta<Aprobacion[]>(`aprob-${id}`, ["aprobaciones"], () => supabase().from("aprobaciones").select("*").eq("pieza_id", id).order("creada_at", { ascending: false }));
  const evs = useConsulta<Evento[]>(`ev-${id}`, ["eventos"], () => supabase().from("eventos").select("*").eq("pieza_id", id).order("id", { ascending: false }).limit(30));
  const notas = useConsulta<{ id: string; tramo: string; texto: string; creada_at: string }[]>(`notas-${id}`, ["notas_tramo"], () => supabase().from("notas_tramo").select("id,tramo,texto,creada_at").eq("pieza_id", id).order("creada_at", { ascending: false }));
  const [vista, setVista] = useState<Vista>("resumen"), [tramo, setTramo] = useState(""), [nota, setNota] = useState(""), [motivo, setMotivo] = useState("");
  const [mensaje, setMensaje] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false); const bloqueo = useRef(false);
  async function ejecutar(accion: () => Promise<unknown>, texto: string) {
    if (bloqueo.current) return; bloqueo.current = true; setOcupado(true); setError(""); setMensaje("");
    try { await accion(); setMensaje(texto); await r.recargar(); } catch (e) { setError((e as Error).message); } finally { bloqueo.current = false; setOcupado(false); }
  }
  if (r.cargando || r.error) return <main className="marco"><EstadoConsulta consulta={r} /></main>;
  const p = r.datos;
  if (!p) return <main className="marco"><h1 className="h3">No encontramos esta pieza</h1><Link href="/piezas">Volver a Piezas</Link></main>;
  const src = urlRender(w,p), idx = PASOS.findIndex(([, estados]) => (estados as readonly string[]).includes(p.estado));
  const vetable = ["REVISION","CORTE_OK","COPY_OK","PROGRAMADO"].includes(p.estado) || p.vetada;
  const video = <section className="caja"><div className="caja-cab"><h2 className="h3">Último corte</h2><span className="rotulo">Vista previa</span></div><div className="ficha-video">{src ? <video src={src} controls preload="metadata" style={{ width:"100%",maxHeight:520,objectFit:"contain" }} /> : <p>{p.render_path || p.render_nube ? "La vista previa no está disponible con esta conexión." : "El editor todavía no ha entregado un render."}</p>}</div></section>;
  return <main className="marco"><div className="acciones-cabecera"><div style={{ flex:"1 1 520px", minWidth:0 }}><p className="rotulo"><Link href="/piezas">Piezas</Link> / {p.pilar || "Contenido"}</p><h1 className="titulo" style={{ margin:"14px 0" }}>{p.titulo}</h1><div className="fila"><span className="chip chip-MOFU">{p.estado}</span><EtiquetaEtapa etapa={p.etapa} /><span className="rotulo">{p.formato} · {(p.redes || []).join(" / ")}</span></div></div><Puede capacidad="aprobar">{p.estado === "DESCARTADA" ? <button className="btn" disabled={ocupado} onClick={() => ejecutar(() => recuperarPieza(p),"Pieza recuperada.")}>Recuperar pieza</button> : !["PUBLICADO","MEDIDO"].includes(p.estado) && <button className="btn btn-tenue" disabled={ocupado} onClick={() => { const texto = prompt(`Motivo para descartar «${p.titulo}». Puedes recuperarla después.`); if (texto?.trim()) ejecutar(() => descartarPieza(p,texto.trim()),"Pieza descartada; sus salidas pendientes fueron canceladas."); }}>Descartar</button>}</Puede></div>
    {p.vetada && <p className="aviso">Esta pieza está vetada. Su salida permanece detenida.</p>}
    {p.estado === "DESCARTADA" && <p className="aviso">Pieza descartada. No se ejecutan trabajos pendientes sobre ella.</p>}
    <ol className="recorrido" aria-label="Recorrido de producción">{PASOS.map(([nombre],i) => <li key={nombre} aria-current={idx === i ? "step" : undefined}><span className="rotulo">{i<idx ? "Completado ✓" : i===idx ? "Paso actual" : "Pendiente"}</span><strong>{nombre}</strong></li>)}</ol>
    {mensaje && <p role="status" className="aviso">{mensaje}</p>}{error && <p role="alert" className="aviso">{error}</p>}
    <EstadoConsulta consulta={notas}/>{!!notas.datos?.length && <details className="caja"><summary className="notas-resumen">Notas del equipo · {notas.datos.length}</summary>{notas.datos.map(n=><div className="historial-fila" key={n.id}><p className="rotulo">{n.tramo} · {fecha(n.creada_at)}</p><p>{n.texto}</p><Puede capacidad="aprobar"><button className="btn btn-chico btn-tenue" onClick={()=>{setTramo(n.tramo);setNota(n.texto);}}>Preparar para el editor</button></Puede></div>)}</details>}<Pestanas id="ficha" opciones={PESTANAS} valor={vista} cambiar={setVista} etiqueta="Contenido de la pieza" />
    <div className="ficha-layout"><div className="stack-contenido"><section id={`ficha-panel-${vista}`} role="tabpanel" aria-labelledby={`ficha-tab-${vista}`} className="stack-contenido">
      {vista === "resumen" && <><Puede capacidad="aprobar">{p.estado === "GUION" && <DecisionGuion pieza={p} compacta />}{p.estado === "IDEA" && <DecisionIdeaPieza pieza={p} />}{esperaCorteDeEric(p) && <DecisionCorte pieza={p} src={src} />}</Puede>{video}<p className="ayuda">{p.salida_at ? `Salida prevista: ${fecha(p.salida_at)}` : "Esta pieza aún no tiene salida prevista."}</p></>}
      {vista === "guion" && <section className="caja"><div className="caja-cab"><h2 className="h3">Guion</h2><span className="rotulo">{p.gancho_elegido ? `Gancho ${p.gancho_elegido}` : "Sin gancho elegido"}</span></div><div className="caja-cuerpo contenido-texto">{p.guion_md || "El guionista todavía no ha entregado el guion."}</div></section>}
      {vista === "edicion" && <>{video}<section className="caja"><div className="caja-cab"><h2 className="h3">Plan de edición</h2></div><div className="caja-cuerpo contenido-texto">{p.plan_md || "El plan de edición aparecerá aquí."}</div></section></>}
      {vista === "copy" && <section className="caja"><div className="caja-cab"><h2 className="h3">Copy de publicación</h2><Puede capacidad="distribuir"><Link href="/publicaciones" className="btn btn-chico">Preparar publicación</Link></Puede></div><div className="caja-cuerpo contenido-texto">{p.copy_md || "El texto de publicación todavía no está listo."}</div></section>}
      {vista === "historial" && <><section className="caja"><div className="caja-cab"><h2 className="h3">Decisiones</h2></div><EstadoConsulta consulta={aprob} vacio={!aprob.datos?.length && "Sin decisiones todavía."}>{(aprob.datos || []).map(a => <div className="historial-fila" key={a.id}><p className="rotulo">{fecha(a.creada_at)} · {a.autor}</p><p><strong>{a.puerta}</strong> · {a.decision}{a.comentario ? ` · ${a.comentario}` : ""}</p></div>)}</EstadoConsulta></section><section className="caja"><div className="caja-cab"><h2 className="h3">Actividad</h2><Link href="/en-vivo">En vivo ↗</Link></div><EstadoConsulta consulta={evs} vacio={!evs.datos?.length && "Sin actividad de agentes."}>{(evs.datos || []).map(e => <div className="historial-fila" key={e.id}><p className="rotulo">{fecha(e.creada_at)} · {e.agente}</p><p>{e.mensaje}</p></div>)}</EstadoConsulta></section></>}
    </section></div><aside className="stack-contenido"><section className="caja"><div className="caja-cab"><h2 className="h3">Siguiente paso</h2></div><div className="caja-cuerpo"><p>{p.siguiente_paso || "Por definir"}</p><span className="rotulo">Responsable: {p.espera_a || "Por definir"}</span>{!permite(acceso?.rol ?? null,"aprobar") && ["IDEA","GUION"].includes(p.estado) && <p className="ayuda">Espera la aprobación de Eric.</p>}</div></section>
    <Puede capacidad="editar"><form className="caja" onSubmit={e => { e.preventDefault(); ejecutar(async () => { await notaTramo(p,tramo || "general",nota.trim()); setNota(""); setTramo(""); },permite(acceso?.rol??null,"aprobar")?"Nota enviada al editor.":"Nota registrada para que Eric la revise."); }}><div className="caja-cab"><h2 className="h3">Nota sobre el corte</h2></div><div className="caja-cuerpo"><label className="campo"><span>Tramo</span><input placeholder="00:03–00:18" value={tramo} onChange={e=>setTramo(e.target.value)} /></label><label className="campo"><span>Qué cambiar</span><textarea required rows={3} value={nota} onChange={e=>setNota(e.target.value)} /></label><button className="btn" disabled={ocupado || !nota.trim() || p.estado === "DESCARTADA"}>Enviar nota</button></div></form></Puede>
    <Puede capacidad="aprobar">{vetable && <section className="caja caja-cuerpo">{p.vetada ? <button className="btn" disabled={ocupado} onClick={() => ejecutar(() => reanudar(p),"Salida reanudada; revisa su programación.")}>Reanudar salida</button> : <><label className="campo"><span>Motivo del veto</span><textarea rows={2} value={motivo} onChange={e=>setMotivo(e.target.value)} /></label><button className="btn btn-primario" disabled={ocupado || !motivo.trim()} onClick={() => ejecutar(() => vetar(p,motivo.trim()),"Pieza vetada y salidas pendientes canceladas.")}>Vetar publicación</button></>}</section>}</Puede><details className="caja estrategia-desplegable"><summary>Clasificación y estrategia</summary><Clasificacion p={p} /></details></aside></div>
  </main>;
}
