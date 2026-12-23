"use client";
// Biblioteca: catálogo de formatos de video y banco de ganchos (0013). Lo global lo ven todas las cuentas y lo cura
// la cuenta principal; lo privado solo lo ve su cuenta. Se guarda el patrón, nunca el video de otro.
import { useRef, useState } from "react";
import { useAcceso } from "@/components/Acceso";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { Pestanas } from "@/components/Pestanas";
import { useConsulta } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import { VERTICALES } from "@/lib/brief";
import type { Etapa } from "@/lib/estrategia";
import type { CuentaAcceso } from "@/lib/permisos";
import {
  ESTADOS_GANCHO, FORMATOS_EDICION, TIPOS_GANCHO, destinos, escribirReferencias, esCurador, leerReferencias, puedeEditar,
  type EstadoGancho, type Formato, type FormatoEdicion, type Gancho, type TipoGancho,
} from "@/lib/biblioteca";

const ETAPAS: Etapa[] = ["TOFU", "MOFU", "BOFU"];
const PESTANAS = [["formatos", "Formatos de video"], ["ganchos", "Banco de ganchos"]] as const;
const mensaje = (e: { message: string; code?: string }) =>
  e.code === "23505" ? "Ya existe un formato con ese identificador en ese destino." :
  /row-level|permission/.test(e.message) ? "No tienes permiso para guardar aquí. Lo global solo lo edita el equipo de Capital Morgan." :
  /no se puede mover|formatos globales/.test(e.message) ? e.message :
  /check/.test(e.message) ? "Revisa los datos: algún campo no es válido." : "No se pudo guardar. Inténtalo de nuevo.";
const t = (v: string) => v.trim() || null;

function Multi({ opciones, valor, cambiar, etiqueta }: { opciones: readonly string[]; valor: string[]; cambiar: (v: string[]) => void; etiqueta: string }) {
  return <div className="opciones-brief" role="group" aria-label={etiqueta}>{opciones.map(o => {
    const activa = valor.includes(o);
    return <button key={o} type="button" role="checkbox" aria-checked={activa} className="opcion-brief" onClick={() => cambiar(activa ? valor.filter(x => x !== o) : [...valor, o])}>{o}</button>;
  })}</div>;
}

export default function Biblioteca() {
  const acceso = useAcceso(), cuentas = acceso?.cuentas ?? [];
  const formatos = useConsulta<Formato[]>("formatos", ["formatos"], () => supabase().from("formatos").select("*").order("orden").order("nombre"));
  const ganchos = useConsulta<Gancho[]>("ganchos", ["ganchos"], () => supabase().from("ganchos").select("*").order("actualizado_at", { ascending: false }));
  const [pestana, setPestana] = useState<"formatos" | "ganchos">("formatos");
  const [vertical, setVertical] = useState(""), [etapa, setEtapa] = useState(""), [buscar, setBuscar] = useState("");
  const [soloSinCara, setSoloSinCara] = useState(false), [soloIa, setSoloIa] = useState(false), [inactivos, setInactivos] = useState(false);
  const [tipo, setTipo] = useState(""), [estado, setEstado] = useState("");
  const [formato, setFormato] = useState<Formato | "nuevo" | null>(null), [gancho, setGancho] = useState<Gancho | "nuevo" | null>(null);
  const curador = esCurador(cuentas), puedeCrear = destinos(cuentas).length > 0;
  const nombreCuenta = (id: string | null) => id === null ? "Global" : cuentas.find(c => c.id === id)?.nombre ?? "Tu cuenta";
  const q = buscar.trim().toLowerCase();

  const listaFormatos = (formatos.datos ?? []).filter(f => (inactivos || f.activo)
    && (!vertical || f.verticales_principal.includes(vertical) || f.verticales_apoyo.includes(vertical))
    && (!etapa || f.etapas.includes(etapa as Etapa)) && (!soloSinCara || f.sin_cara) && (!soloIa || f.con_ia)
    && (!q || `${f.nombre} ${f.que_es}`.toLowerCase().includes(q)))
    // Con vertical elegida: primero donde es principal.
    .sort((a, b) => vertical ? Number(b.verticales_principal.includes(vertical)) - Number(a.verticales_principal.includes(vertical)) : 0);
  const listaGanchos = (ganchos.datos ?? []).filter(g => (!vertical || g.verticales.includes(vertical)) && (!etapa || g.etapa === etapa)
    && (!tipo || g.tipo === tipo) && (estado ? g.estado === estado : g.estado !== "descartado")
    && (!q || `${g.patron} ${g.verbal ?? ""} ${g.por_que ?? ""}`.toLowerCase().includes(q)));
  const nombreFormato = (id: string | null) => formatos.datos?.find(f => f.id === id)?.nombre;

  return <main className="marco">
    <div className="acciones-cabecera">
      <div><p className="rotulo">Estrategia / Biblioteca</p><h1 className="titulo" style={{ marginTop: 12 }}>Formatos y ganchos</h1>
        <p className="suave" style={{ marginBottom: 0 }}>Lo que ya funciona, para inspirarse y adaptarlo a cada marca. Guardamos el patrón, nunca copiamos el video de otro.</p></div>
      {puedeCrear && <button className="btn btn-primario" onClick={() => pestana === "formatos" ? setFormato("nuevo") : setGancho("nuevo")}>{pestana === "formatos" ? "+ Nuevo formato" : "+ Nuevo gancho"}</button>}
    </div>
    <Pestanas id="biblioteca" etiqueta="Secciones de la biblioteca" opciones={PESTANAS} valor={pestana} cambiar={setPestana} />

    <div className="fila" role="group" aria-label="Filtros" style={{ alignItems: "flex-end" }}>
      <label className="campo" style={{ minWidth: 180 }}><span>Vertical</span><select value={vertical} onChange={e => setVertical(e.target.value)}><option value="">Todas</option>{VERTICALES.map(v => <option key={v}>{v}</option>)}</select></label>
      <label className="campo" style={{ minWidth: 140 }}><span>Etapa</span><select value={etapa} onChange={e => setEtapa(e.target.value)}><option value="">Todas</option>{ETAPAS.map(v => <option key={v}>{v}</option>)}</select></label>
      {pestana === "ganchos" && <>
        <label className="campo" style={{ minWidth: 160 }}><span>Tipo</span><select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos</option>{Object.entries(TIPOS_GANCHO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="campo" style={{ minWidth: 160 }}><span>Estado</span><select value={estado} onChange={e => setEstado(e.target.value)}><option value="">Vigentes</option>{Object.entries(ESTADOS_GANCHO).map(([v, x]) => <option key={v} value={v}>{x.nombre}</option>)}</select></label>
      </>}
      <label className="campo" style={{ flex: "1 1 200px" }}><span>Buscar</span><input type="search" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder={pestana === "formatos" ? "Ej.: recorrido" : "Ej.: nadie te dice"} /></label>
      {pestana === "formatos" && <>
        <button type="button" className={`btn btn-chico ${soloSinCara ? "" : "btn-tenue"}`} aria-pressed={soloSinCara} onClick={() => setSoloSinCara(!soloSinCara)}>Sin cara</button>
        <button type="button" className={`btn btn-chico ${soloIa ? "" : "btn-tenue"}`} aria-pressed={soloIa} onClick={() => setSoloIa(!soloIa)}>Con IA</button>
        {curador && <button type="button" className={`btn btn-chico ${inactivos ? "" : "btn-tenue"}`} aria-pressed={inactivos} onClick={() => setInactivos(!inactivos)}>Ver retirados</button>}
      </>}
    </div>

    {pestana === "formatos" && <div role="tabpanel" id="biblioteca-panel-formatos" aria-labelledby="biblioteca-tab-formatos">
      <EstadoConsulta consulta={formatos} vacio={!listaFormatos.length && (formatos.datos?.length ? "Ningún formato coincide con estos filtros." : "Todavía no hay formatos. Si acabas de publicar, falta correr la migración 0013.")}>
        <section className="rejilla-clientes">{listaFormatos.map(f => <button key={f.id} type="button" className="tarjeta-cliente" style={{ all: "unset", cursor: "pointer", display: "block" }} onClick={() => setFormato(f)}>
          <article className="caja" style={{ height: "100%" }}>
            <div className="caja-cab"><span className="rotulo">{f.etapas.join(" · ") || "Sin etapa"}</span><span className="rotulo">{nombreCuenta(f.cuenta_id)}{f.activo ? "" : " · retirado"}</span></div>
            <div className="caja-cuerpo">
              <p className="h3" style={{ margin: 0, fontSize: 20 }}>{f.nombre}</p>
              <p className="ayuda" style={{ margin: 0 }}>{f.que_es}</p>
              <p className="ayuda" style={{ margin: 0 }}>{vertical && f.verticales_principal.includes(vertical) ? <strong>Principal en {vertical}</strong> : vertical ? `Apoyo en ${vertical}` : f.verticales_principal.length ? `Principal en: ${f.verticales_principal.join(", ")}` : `Apoyo en: ${f.verticales_apoyo.join(", ")}`}</p>
              <div className="fila">{f.sin_cara && <span className="chip">Sin cara</span>}{f.con_ia && <span className="chip chip-tu">Con IA</span>}{f.reglas && <span className="chip">Con reglas</span>}</div>
            </div>
          </article>
        </button>)}</section>
      </EstadoConsulta>
    </div>}

    {pestana === "ganchos" && <div role="tabpanel" id="biblioteca-panel-ganchos" aria-labelledby="biblioteca-tab-ganchos">
      <EstadoConsulta consulta={ganchos} vacio={!listaGanchos.length && (ganchos.datos?.length ? "Ningún gancho coincide con estos filtros." : "El banco está vacío. Cada semana se agregan patrones de lo que funciona fuera, siempre con su fuente.")}>
        <section className="rejilla-clientes">{listaGanchos.map(g => <article key={g.id} className="caja">
          <div className="caja-cab"><span className={`chip ${g.estado === "ganador" ? "chip-tu" : ""}`} title={ESTADOS_GANCHO[g.estado].ayuda}>{ESTADOS_GANCHO[g.estado].nombre}</span><span className="rotulo">{TIPOS_GANCHO[g.tipo]}{g.etapa ? ` · ${g.etapa}` : ""}</span></div>
          <div className="caja-cuerpo">
            <p className="h3" style={{ margin: 0, fontSize: 19 }}>{g.patron}</p>
            {g.por_que && <p className="ayuda" style={{ margin: 0 }}><strong>Por qué funciona:</strong> {g.por_que}</p>}
            {g.visual && <p className="ayuda" style={{ margin: 0 }}><strong>Primer segundo:</strong> {g.visual}</p>}
            <p className="ayuda" style={{ margin: 0 }}>{[nombreFormato(g.formato_id), g.verticales.join(", "), nombreCuenta(g.cuenta_id)].filter(Boolean).join(" · ")}</p>
            <div className="fila">
              {g.fuente_url && <a className="btn btn-chico btn-tenue" href={g.fuente_url} target="_blank" rel="noopener noreferrer nofollow">Ver referencia{g.fuente_cuenta ? ` · ${g.fuente_cuenta}` : ""}</a>}
              {puedeEditar(g.cuenta_id, cuentas) && <button type="button" className="btn btn-chico btn-tenue" onClick={() => setGancho(g)}>Editar</button>}
            </div>
          </div>
        </article>)}</section>
      </EstadoConsulta>
    </div>}

    {formato && <DialogoFormato formato={formato === "nuevo" ? null : formato} cuentas={cuentas} cerrar={() => setFormato(null)} listo={() => { setFormato(null); formatos.recargar(); }} />}
    {gancho && <DialogoGancho gancho={gancho === "nuevo" ? null : gancho} formatos={(formatos.datos ?? []).filter(f => f.activo)} cuentas={cuentas} cerrar={() => setGancho(null)} listo={() => { setGancho(null); ganchos.recargar(); }} />}
  </main>;
}

type Cuentas = CuentaAcceso[];

function Dialogo({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return <dialog className="dialogo" ref={el => { ref.current = el; if (el && !el.open) el.showModal(); }} aria-labelledby="titulo-biblioteca" onClose={cerrar} style={{ width: "min(720px, calc(100% - 32px))" }}>
    <h2 className="h3" id="titulo-biblioteca">{titulo}</h2>{children}
  </dialog>;
}

function DialogoFormato({ formato, cuentas, cerrar, listo }: { formato: Formato | null; cuentas: Cuentas; cerrar: () => void; listo: () => void }) {
  const editable = formato ? puedeEditar(formato.cuenta_id, cuentas) : true;
  const opcionesDestino = destinos(cuentas);
  const [editando, setEditando] = useState(!formato);
  const [f, setF] = useState(() => ({
    destino: formato ? formato.cuenta_id ?? "global" : opcionesDestino[0]?.id ?? "", slug: formato?.slug ?? "", nombre: formato?.nombre ?? "", que_es: formato?.que_es ?? "", exige: formato?.exige ?? "",
    etapas: formato?.etapas ?? [] as Etapa[], verticales_principal: formato?.verticales_principal ?? [], verticales_apoyo: formato?.verticales_apoyo ?? [],
    formato_edicion: formato?.formato_edicion ?? "" as FormatoEdicion | "", sin_cara: formato?.sin_cara ?? false, con_ia: formato?.con_ia ?? false,
    hoja_grabacion: formato?.hoja_grabacion ?? "", receta: formato?.receta ?? "", reglas: formato?.reglas ?? "", referencias: escribirReferencias(formato?.referencias ?? []), activo: formato?.activo ?? true,
  }));
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return; setOcupado(true); setError("");
    const fila = {
      nombre: f.nombre.trim(), que_es: f.que_es.trim(), exige: t(f.exige), etapas: f.etapas, verticales_principal: f.verticales_principal,
      verticales_apoyo: f.verticales_apoyo.filter(v => !f.verticales_principal.includes(v)), formato_edicion: f.formato_edicion || null,
      sin_cara: f.sin_cara, con_ia: f.con_ia, hoja_grabacion: t(f.hoja_grabacion), receta: t(f.receta), reglas: t(f.reglas), referencias: leerReferencias(f.referencias), activo: f.activo,
    };
    const r = formato ? await supabase().from("formatos").update(fila).eq("id", formato.id).select("id")
      : await supabase().from("formatos").insert({ ...fila, slug: f.slug, cuenta_id: f.destino === "global" ? null : f.destino }).select("id");
    setOcupado(false);
    if (r.error) return setError(mensaje(r.error));
    if (!r.data?.length) return setError("No tienes permiso para guardar aquí.");
    listo();
  }

  if (formato && !editando) return <Dialogo titulo={formato.nombre} cerrar={cerrar}>
    <div className="stack-contenido">
      <p style={{ margin: 0 }}>{formato.que_es}</p>
      <dl className="stack-contenido" style={{ margin: 0 }}>
        {([["Exige", formato.exige], ["Etapas", formato.etapas.join(" · ")], ["Principal en", formato.verticales_principal.join(", ")], ["Apoyo en", formato.verticales_apoyo.join(", ")],
          ["Ritmo de edición", formato.formato_edicion ? FORMATOS_EDICION[formato.formato_edicion] : ""], ["Hoja de grabación", formato.hoja_grabacion], ["Receta de edición", formato.receta], ["Reglas", formato.reglas]] as [string, string | null][])
          .filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="rotulo">{k}</dt><dd style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{v}</dd></div>)}
        {formato.referencias.length > 0 && <div><dt className="rotulo">Referencias (solo para inspirarse)</dt><dd style={{ margin: "4px 0 0" }}><ul style={{ margin: 0, paddingLeft: 18 }}>{formato.referencias.map(r => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer nofollow">{r.nota || r.url}</a></li>)}</ul></dd></div>}
      </dl>
      {!formato.hoja_grabacion && !formato.receta && <p className="ayuda" style={{ margin: 0 }}>La hoja de grabación y la receta de edición se llenan cuando el director creativo produzca el primer video con este formato.</p>}
      <div className="fila">{editable && <button type="button" className="btn btn-primario" onClick={() => setEditando(true)}>Editar</button>}<button type="button" className="btn btn-tenue" onClick={cerrar}>Cerrar</button></div>
    </div>
  </Dialogo>;

  return <Dialogo titulo={formato ? `Editar · ${formato.nombre}` : "Nuevo formato"} cerrar={cerrar}>
    <form onSubmit={guardar} className="stack-contenido">
      {!formato && <label className="campo"><span>Dónde se guarda</span><select required value={f.destino} onChange={e => setF({ ...f, destino: e.target.value })}>{opcionesDestino.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></label>}
      <label className="campo"><span>Nombre</span><input required maxLength={80} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
      {!formato && <label className="campo"><span>Identificador</span><input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={40} value={f.slug} onChange={e => setF({ ...f, slug: e.target.value.toLowerCase() })} style={{ fontFamily: "var(--mono)" }} /><span className="ayuda">Minúsculas y guiones. No se puede cambiar después.</span></label>}
      <label className="campo"><span>Qué es</span><textarea required rows={2} maxLength={600} value={f.que_es} onChange={e => setF({ ...f, que_es: e.target.value })} /></label>
      <label className="campo"><span>Qué exige</span><input maxLength={600} value={f.exige} onChange={e => setF({ ...f, exige: e.target.value })} /></label>
      <div className="campo"><span className="rotulo">Etapas donde rinde</span><Multi etiqueta="Etapas" opciones={ETAPAS} valor={f.etapas} cambiar={v => setF({ ...f, etapas: v as Etapa[] })} /></div>
      <div className="campo"><span className="rotulo">Formato principal en</span><Multi etiqueta="Verticales principales" opciones={VERTICALES} valor={f.verticales_principal} cambiar={v => setF({ ...f, verticales_principal: v })} /></div>
      <div className="campo"><span className="rotulo">De apoyo en</span><Multi etiqueta="Verticales de apoyo" opciones={VERTICALES.filter(v => !f.verticales_principal.includes(v))} valor={f.verticales_apoyo} cambiar={v => setF({ ...f, verticales_apoyo: v })} /></div>
      <label className="campo"><span>Ritmo de edición</span><select value={f.formato_edicion} onChange={e => setF({ ...f, formato_edicion: e.target.value as FormatoEdicion | "" })}><option value="">Sin definir</option>{Object.entries(FORMATOS_EDICION).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <div className="fila">
        <label className="fila"><input type="checkbox" checked={f.sin_cara} onChange={e => setF({ ...f, sin_cara: e.target.checked })} /> Sin cara (no sale nadie grabado)</label>
        <label className="fila"><input type="checkbox" checked={f.con_ia} onChange={e => setF({ ...f, con_ia: e.target.checked })} /> Hecho con IA</label>
        {formato && <label className="fila"><input type="checkbox" checked={f.activo} onChange={e => setF({ ...f, activo: e.target.checked })} /> Activo</label>}
      </div>
      <label className="campo"><span>Hoja de grabación</span><textarea rows={3} maxLength={3000} value={f.hoja_grabacion} onChange={e => setF({ ...f, hoja_grabacion: e.target.value })} /><span className="ayuda">Tomas, ángulos y qué preparar.</span></label>
      <label className="campo"><span>Receta de edición</span><textarea rows={3} maxLength={3000} value={f.receta} onChange={e => setF({ ...f, receta: e.target.value })} /></label>
      <label className="campo"><span>Reglas</span><textarea rows={2} maxLength={2000} value={f.reglas} onChange={e => setF({ ...f, reglas: e.target.value })} /></label>
      <label className="campo"><span>Referencias externas</span><textarea rows={3} value={f.referencias} onChange={e => setF({ ...f, referencias: e.target.value })} placeholder="https://… | qué funciona en este video" /><span className="ayuda">Un enlace por línea; después de «|», qué funciona. Solo para inspirarse: nunca se reutiliza el material.</span></label>
      {error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}
      <div className="fila"><button className="btn btn-primario" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar"}</button><button type="button" className="btn btn-tenue" onClick={() => formato ? setEditando(false) : cerrar()}>Cancelar</button></div>
    </form>
  </Dialogo>;
}

function DialogoGancho({ gancho, formatos, cuentas, cerrar, listo }: { gancho: Gancho | null; formatos: Formato[]; cuentas: Cuentas; cerrar: () => void; listo: () => void }) {
  const opcionesDestino = destinos(cuentas);
  const [g, setG] = useState(() => ({
    destino: gancho ? gancho.cuenta_id ?? "global" : opcionesDestino[0]?.id ?? "", patron: gancho?.patron ?? "", tipo: gancho?.tipo ?? "curiosidad" as TipoGancho,
    verbal: gancho?.verbal ?? "", texto_pantalla: gancho?.texto_pantalla ?? "", visual: gancho?.visual ?? "", por_que: gancho?.por_que ?? "",
    fuente_url: gancho?.fuente_url ?? "", fuente_cuenta: gancho?.fuente_cuenta ?? "", fuente_fecha: gancho?.fuente_fecha ?? "", fuente_metricas: gancho?.fuente_metricas ?? "",
    etapa: gancho?.etapa ?? "" as Etapa | "", formato_id: gancho?.formato_id ?? "", verticales: gancho?.verticales ?? [], estado: gancho?.estado ?? "observado" as EstadoGancho,
  }));
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const cuentaDestino = g.destino === "global" ? null : g.destino;
  const formatosValidos = formatos.filter(f => f.cuenta_id === null || f.cuenta_id === cuentaDestino);

  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return; setOcupado(true); setError("");
    const fila = {
      patron: g.patron.trim(), tipo: g.tipo, verbal: t(g.verbal), texto_pantalla: t(g.texto_pantalla), visual: t(g.visual), por_que: t(g.por_que),
      fuente_url: t(g.fuente_url), fuente_cuenta: t(g.fuente_cuenta), fuente_fecha: g.fuente_fecha || null, fuente_metricas: t(g.fuente_metricas),
      etapa: g.etapa || null, formato_id: formatosValidos.some(f => f.id === g.formato_id) ? g.formato_id : null, verticales: g.verticales, estado: g.estado,
    };
    const r = gancho ? await supabase().from("ganchos").update(fila).eq("id", gancho.id).select("id")
      : await supabase().from("ganchos").insert({ ...fila, cuenta_id: cuentaDestino }).select("id");
    setOcupado(false);
    if (r.error) return setError(mensaje(r.error));
    if (!r.data?.length) return setError("No tienes permiso para guardar aquí.");
    listo();
  }

  return <Dialogo titulo={gancho ? "Editar gancho" : "Nuevo gancho"} cerrar={cerrar}>
    <form onSubmit={guardar} className="stack-contenido">
      <p className="aviso" style={{ margin: 0 }}>Guarda el <strong>patrón</strong> con huecos, no la frase copiada. Ejemplo: «Nadie te dice que [X] hasta que [consecuencia]».</p>
      {!gancho && <label className="campo"><span>Dónde se guarda</span><select required value={g.destino} onChange={e => setG({ ...g, destino: e.target.value })}>{opcionesDestino.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></label>}
      <label className="campo"><span>Patrón</span><input required minLength={3} maxLength={400} value={g.patron} onChange={e => setG({ ...g, patron: e.target.value })} /></label>
      <div className="rejilla-2">
        <label className="campo"><span>Tipo</span><select value={g.tipo} onChange={e => setG({ ...g, tipo: e.target.value as TipoGancho })}>{Object.entries(TIPOS_GANCHO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="campo"><span>Estado</span><select value={g.estado} onChange={e => setG({ ...g, estado: e.target.value as EstadoGancho })}>{Object.entries(ESTADOS_GANCHO).map(([v, x]) => <option key={v} value={v}>{x.nombre}</option>)}</select><span className="ayuda">{ESTADOS_GANCHO[g.estado].ayuda}</span></label>
        <label className="campo"><span>Etapa</span><select value={g.etapa} onChange={e => setG({ ...g, etapa: e.target.value as Etapa | "" })}><option value="">Sin definir</option>{ETAPAS.map(v => <option key={v}>{v}</option>)}</select></label>
        <label className="campo"><span>Formato</span><select value={g.formato_id} onChange={e => setG({ ...g, formato_id: e.target.value })}><option value="">Cualquiera</option>{formatosValidos.map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>
      </div>
      <div className="campo"><span className="rotulo">Verticales donde aplica</span><Multi etiqueta="Verticales" opciones={VERTICALES} valor={g.verticales} cambiar={v => setG({ ...g, verticales: v })} /></div>
      <label className="campo"><span>Lo que se dice (gancho verbal)</span><input maxLength={600} value={g.verbal} onChange={e => setG({ ...g, verbal: e.target.value })} /></label>
      <div className="rejilla-2">
        <label className="campo"><span>Texto en pantalla</span><input maxLength={200} value={g.texto_pantalla} onChange={e => setG({ ...g, texto_pantalla: e.target.value })} /></label>
        <label className="campo"><span>Lo que se ve en el primer segundo</span><input maxLength={600} value={g.visual} onChange={e => setG({ ...g, visual: e.target.value })} /></label>
      </div>
      <label className="campo"><span>Por qué funciona</span><input maxLength={600} value={g.por_que} onChange={e => setG({ ...g, por_que: e.target.value })} /></label>
      <fieldset className="stack-contenido" style={{ border: "1px dashed var(--dash)", padding: 16, margin: 0 }}><legend className="rotulo">Fuente (referencia, no se reutiliza)</legend>
        <div className="rejilla-2">
          <label className="campo"><span>Enlace</span><input type="url" maxLength={500} value={g.fuente_url} onChange={e => setG({ ...g, fuente_url: e.target.value })} placeholder="https://" /></label>
          <label className="campo"><span>Cuenta</span><input maxLength={120} value={g.fuente_cuenta} onChange={e => setG({ ...g, fuente_cuenta: e.target.value })} placeholder="@cuenta" /></label>
          <label className="campo"><span>Fecha en que lo vimos</span><input type="date" value={g.fuente_fecha} onChange={e => setG({ ...g, fuente_fecha: e.target.value })} /></label>
          <label className="campo"><span>Métricas públicas que se veían</span><input maxLength={300} value={g.fuente_metricas} onChange={e => setG({ ...g, fuente_metricas: e.target.value })} placeholder="Ej.: 1.2 M vistas" /></label>
        </div>
      </fieldset>
      {error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}
      <div className="fila"><button className="btn btn-primario" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar"}</button><button type="button" className="btn btn-tenue" onClick={cerrar}>Cancelar</button></div>
    </form>
  </Dialogo>;
}
