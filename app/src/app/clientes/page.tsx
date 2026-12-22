"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAcceso } from "@/components/Acceso";
import { CampoPlan } from "@/components/CampoPlan";
import { CampoTelefono } from "@/components/CampoTelefono";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { useConsulta } from "@/lib/datos";
import { supabase } from "@/lib/supabase/client";
import { ESTADOS_BRIEF, ESTADOS_CLIENTE, PASOS_ONBOARDING, TIPOS_CLIENTE, slugDe, type Cliente, type EstadoBrief, type EstadoCliente, type TipoCliente } from "@/lib/brief";

type Fila = Cliente & { briefs: { estado: EstadoBrief } | null; cuentas: { nombre: string } | null };
const VACIO = { nombre: "", slug: "", tipo: "empresa" as TipoCliente, contacto_nombre: "", contacto_correo: "", contacto_telefono: "", plan: "" };
const PASOS_ALTA = ["Empresa", "Datos personales", "Plan"];
const FILTROS: [string, string][] = [["vigentes", "Vigentes"], ["onboarding", "En onboarding"], ["activo", "Activos"], ["todos", "Todos"]];

export default function Clientes() {
  const router = useRouter();
  const acceso = useAcceso(), cuentas = acceso?.cuentas ?? [], cuentasAdmin = cuentas.filter(c => c.rol === "admin");
  const lista = useConsulta<Fila[]>("clientes", ["clientes", "briefs"], () => supabase().from("clientes").select("*, briefs(estado), cuentas(nombre)").order("creado_at", { ascending: false }));
  // Cuenta elegida: se recuerda por persona. "todas" solo tiene sentido con más de una cuenta.
  const [cuenta, setCuenta] = useState("todas"), [cuentaNueva, setCuentaNueva] = useState("");
  useEffect(() => { try { const g = localStorage.getItem(`cm-cuenta-${acceso?.id}`); if (g && (g === "todas" || cuentas.some(c => c.id === g))) setCuenta(g); } catch {} }, [acceso?.id, cuentas]);
  function elegirCuenta(v: string) { setCuenta(v); try { localStorage.setItem(`cm-cuenta-${acceso?.id}`, v); } catch {} }
  const dialogo = useRef<HTMLDialogElement>(null), abrir = useRef<HTMLButtonElement>(null);
  const [f, setF] = useState(VACIO), [slugManual, setSlugManual] = useState(false), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState("vigentes"), [paso, setPaso] = useState(0);

  async function crear(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return;
    // El navegador ya validó los campos del paso visible; los dos primeros pasos solo avanzan.
    if (paso < PASOS_ALTA.length - 1) { setError(""); setPaso(paso + 1); return; }
    setOcupado(true); setError("");
    const fila = {
      nombre: f.nombre.trim(), slug: f.slug || slugDe(f.nombre), tipo: f.tipo, contacto_nombre: f.contacto_nombre.trim() || null,
      contacto_correo: f.contacto_correo.trim().toLowerCase() || null, contacto_telefono: f.contacto_telefono.trim() || null, plan: f.plan.trim() || null,
    };
    const r = await supabase().from("clientes").insert({ ...fila, cuenta_id: cuentaNueva }).select("id").single();
    setOcupado(false);
    if (r.error) { setError(r.error.code === "23505" ? `Esta cuenta ya tiene una marca con el identificador «${fila.slug}». Cambia el identificador.` : r.error.message.includes("row-level") ? "Solo quien administra la cuenta puede dar de alta clientes." : "No se pudo crear el cliente. Revisa los datos."); return; }
    dialogo.current?.close(); setF(VACIO); setSlugManual(false); setPaso(0);
    router.push(`/clientes/${r.data.id}`);
  }

  const elegida = cuentas.find(c => c.id === cuenta), principalNueva = cuentas.find(c => c.id === cuentaNueva)?.principal;
  const filas = (lista.datos ?? []).filter(c => !elegida || c.cuenta_id === elegida.id).filter(c => filtro === "todos" ? true : filtro === "vigentes" ? !["baja"].includes(c.estado) : c.estado === filtro);
  return <main className="marco">
    <div className="acciones-cabecera">
      <div><p className="rotulo">{elegida ? elegida.nombre : cuentas.length > 1 ? "Todas tus cuentas" : "Empresas y marcas personales"}</p><h1 className="titulo" style={{ marginTop: 12 }}>Clientes</h1><p className="suave" style={{ marginBottom: 0 }}>Alta, brief y onboarding de cada marca a la que le haces contenido, incluida la tuya.</p></div>
      {cuentasAdmin.length > 0 && <button ref={abrir} className="btn btn-primario" onClick={() => { setError(""); setPaso(0); setCuentaNueva(elegida && elegida.rol === "admin" ? elegida.id : cuentasAdmin[0].id); dialogo.current?.showModal(); }}>+ Nuevo cliente</button>}
    </div>
    {cuentas.length === 0 && <p className="aviso">No perteneces a ninguna cuenta todavía. Pide a quien administra tu cuenta que te invite a su equipo.</p>}
    {cuentas.length > 1 && <label className="campo" style={{ maxWidth: 360 }}><span>Cuenta</span><select value={elegida ? cuenta : "todas"} onChange={e => elegirCuenta(e.target.value)}><option value="todas">Todas ({cuentas.length})</option>{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}{c.estado !== "activa" ? " (suspendida)" : ""}</option>)}</select></label>}
    <div className="fila" role="group" aria-label="Filtrar clientes">{FILTROS.map(([id, nombre]) => <button key={id} type="button" className={`btn btn-chico ${filtro === id ? "" : "btn-tenue"}`} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nombre}</button>)}</div>
    <EstadoConsulta consulta={lista} vacio={!filas.length && (lista.datos?.length ? "No hay clientes con este filtro." : "Aún no hay clientes. Da de alta el primero y comparte su brief.")}>
      <section className="rejilla-clientes">{filas.map(c => {
        const hechos = PASOS_ONBOARDING.filter(p => c.onboarding?.[p.id]?.hecho).length;
        const siguiente = PASOS_ONBOARDING.find(p => !c.onboarding?.[p.id]?.hecho);
        return <Link key={c.id} href={`/clientes/${c.id}`} className="tarjeta-cliente"><article className="caja">
          <div className="caja-cab"><span className={`chip ${c.estado === "activo" ? "chip-tu" : ""}`}>{ESTADOS_CLIENTE[c.estado as EstadoCliente]}</span><span className="rotulo">{!elegida && cuentas.length > 1 && c.cuentas ? c.cuentas.nombre : TIPOS_CLIENTE[c.tipo]}</span></div>
          <div className="caja-cuerpo">
            <p className="h3" style={{ margin: 0, fontSize: 22 }}>{c.nombre}</p>
            <p className="ayuda" style={{ margin: 0 }}>Brief: {c.briefs ? ESTADOS_BRIEF[c.briefs.estado] : "—"}{c.plan ? ` · ${c.plan}` : ""}</p>
            <div className="progreso-brief" aria-label={`Onboarding: ${hechos} de ${PASOS_ONBOARDING.length} pasos`}><span style={{ width: `${Math.round(hechos / PASOS_ONBOARDING.length * 100)}%` }} /></div>
            <p className="ayuda" style={{ margin: 0 }}>{siguiente ? <>Siguiente: <strong>{siguiente.nombre}</strong></> : "Onboarding completo"} · {hechos}/{PASOS_ONBOARDING.length}</p>
          </div>
        </article></Link>;
      })}</section>
    </EstadoConsulta>

    <dialog className="dialogo" ref={dialogo} aria-labelledby="titulo-cliente" onClose={() => abrir.current?.focus()} style={{ width: "min(620px, calc(100% - 32px))" }}>
      <form onSubmit={crear}>
        <h2 className="h3" id="titulo-cliente">Nuevo cliente</h2>
        <ol className="pasos-alta" aria-label="Pasos del alta">{PASOS_ALTA.map((p, i) => <li key={p} aria-current={i === paso ? "step" : undefined} className={i < paso ? "hecho" : i === paso ? "actual" : undefined}><span className="pasos-alta-num">{i + 1}</span>{p}</li>)}</ol>
        {paso === 0 && <div className="pasos-alta-cuerpo">
          {cuentasAdmin.length > 1 && <label className="campo"><span>Cuenta</span><select required value={cuentaNueva} onChange={e => setCuentaNueva(e.target.value)}>{cuentasAdmin.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
          <label className="campo"><span>Nombre de la marca o empresa</span><input autoFocus required maxLength={120} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value, slug: slugManual ? f.slug : slugDe(e.target.value) })} /></label>
          <label className="campo"><span>Identificador</span><input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} value={f.slug} onChange={e => { setSlugManual(true); setF({ ...f, slug: e.target.value.toLowerCase() }); }} style={{ fontFamily: "var(--mono)" }} /><span className="ayuda">{principalNueva ? <>Carpeta de la marca: marcas/{f.slug || "…"}/. </> : null}No se puede cambiar después.</span></label>
          <label className="campo"><span>Tipo</span><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value as TipoCliente })}>{Object.entries(TIPOS_CLIENTE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        </div>}
        {paso === 1 && <div className="pasos-alta-cuerpo">
          <label className="campo"><span>Nombre de contacto</span><input autoFocus maxLength={120} autoComplete="off" value={f.contacto_nombre} onChange={e => setF({ ...f, contacto_nombre: e.target.value })} /><span className="ayuda">Como le gusta que le llamen: con ese nombre le saludamos por WhatsApp.</span></label>
          <label className="campo"><span>Correo</span><input type="email" maxLength={254} value={f.contacto_correo} onChange={e => setF({ ...f, contacto_correo: e.target.value })} /></label>
          <CampoTelefono etiqueta="WhatsApp o teléfono" valor={f.contacto_telefono} onChange={v => setF({ ...f, contacto_telefono: v })} />
        </div>}
        {paso === 2 && <div className="pasos-alta-cuerpo">
          <CampoPlan principal={!!principalNueva} valor={f.plan} onChange={v => setF({ ...f, plan: v })} />
          <p className="ayuda" style={{ margin: 0 }}>Puedes cambiar el plan, el tipo y los datos de contacto después. El identificador y la cuenta no.</p>
        </div>}
        {error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
        <div className="fila">
          <button className="btn btn-primario" disabled={ocupado}>{paso < PASOS_ALTA.length - 1 ? "Siguiente" : ocupado ? "Creando…" : "Crear y abrir"}</button>
          {paso > 0 && <button type="button" className="btn btn-tenue" onClick={() => { setError(""); setPaso(paso - 1); }}>Atrás</button>}
          <button type="button" className="btn btn-tenue" onClick={() => dialogo.current?.close()}>Cancelar</button>
        </div>
      </form>
    </dialog>
  </main>;
}
