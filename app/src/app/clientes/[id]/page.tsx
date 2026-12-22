"use client";
import Link from "next/link";
import { CampoPlan } from "@/components/CampoPlan";
import { CampoTelefono } from "@/components/CampoTelefono";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAcceso } from "@/components/Acceso";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { FormularioBrief } from "@/components/FormularioBrief";
import { Pestanas } from "@/components/Pestanas";
import { fecha, useConsulta } from "@/lib/datos";
import { puedeCuenta } from "@/lib/permisos";
import { supabase } from "@/lib/supabase/client";
import { ESTADOS_BRIEF, ESTADOS_CLIENTE, PASOS_ONBOARDING, TIPOS_CLIENTE, avance, briefMarkdown, limpiar, type Brief, type Cliente, type EnlaceCliente, type EstadoCliente, type Respuestas, type TipoCliente } from "@/lib/brief";

const PESTANAS = [["onboarding", "Onboarding"], ["brief", "Brief"], ["enlace", "Enlace del cliente"], ["datos", "Datos"]] as const;
type Vista = typeof PESTANAS[number][0];
const errorRpc = (e: { message: string; code?: string }) => ["PGRST202", "42883", "42P01", "PGRST205"].includes(e.code ?? "") ? "El módulo de clientes está pendiente de activar en la base (migración 0008)." : e.message;

function Onboarding({ c, puede }: { c: Cliente; puede: boolean }) {
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  const siguiente = PASOS_ONBOARDING.find(p => !c.onboarding?.[p.id]?.hecho);
  async function marcar(paso: string, hecho: boolean) {
    setOcupado(paso); setError("");
    const r = await supabase().rpc("marcar_paso_onboarding", { p_cliente: c.id, p_paso: paso, p_hecho: hecho });
    setOcupado(""); if (r.error) setError(errorRpc(r.error));
  }
  return <div className="lado">
    <section className="principal"><div className="caja"><div className="caja-cab"><h2 className="rotulo-fuerte">Pasos de onboarding</h2><span className="rotulo">{PASOS_ONBOARDING.filter(p => c.onboarding?.[p.id]?.hecho).length}/{PASOS_ONBOARDING.length}</span></div>
      <div className="caja-cuerpo"><ol className="pasos-onboarding">{PASOS_ONBOARDING.map((p, i) => {
        const hecho = c.onboarding?.[p.id];
        return <li key={p.id} className={siguiente?.id === p.id ? "paso-siguiente" : undefined}>
          <input type="checkbox" id={`paso-${p.id}`} checked={!!hecho?.hecho} disabled={!puede || !!ocupado} onChange={e => marcar(p.id, e.target.checked)} />
          <label htmlFor={`paso-${p.id}`}><strong>{i + 1}. {p.nombre}</strong><br /><span className="ayuda">{p.guia.replace("<slug>", c.slug)}</span></label>
          <span className="ayuda" style={{ textAlign: "right" }}>{hecho?.hecho ? <>{hecho.por}<br />{fecha(hecho.at, { day: "numeric", month: "short" })}</> : siguiente?.id === p.id ? "Siguiente" : ""}</span>
        </li>;
      })}</ol>{error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}</div></div></section>
    <aside className="secundaria"><div className="aviso"><strong>Cómo se usa.</strong> El brief se marca solo cuando el cliente lo envía desde su enlace. Al terminar el último paso, cambia el estado del cliente a «Activo» en Datos.</div>
      {!puede && <p className="ayuda">Tu rol puede consultar el avance, pero no marcar pasos.</p>}</aside>
  </div>;
}

function BriefCliente({ c, b, puedeEditar, puedeAprobar }: { c: Cliente; b: Brief; puedeEditar: boolean; puedeAprobar: boolean }) {
  const [valores, setValores] = useState<Respuestas>(b.respuestas ?? {}), [sucio, setSucio] = useState(false);
  const [mensaje, setMensaje] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  // Si el cliente guarda mientras la pestaña está abierta y aquí no hay cambios, mostrar lo nuevo.
  useEffect(() => { if (!sucio) setValores(b.respuestas ?? {}); }, [b.actualizado_at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sucio) return; const aviso = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", aviso); return () => removeEventListener("beforeunload", aviso); }, [sucio]);
  const bloqueado = !puedeEditar || (b.estado === "aprobado" && !puedeAprobar);
  const { respondidas, total, faltan } = avance(valores);
  async function correr(accion: () => PromiseLike<{ error: { message: string; code?: string } | null }>, texto: string) {
    setOcupado(true); setError(""); setMensaje("");
    const r = await accion(); setOcupado(false);
    if (r.error) setError(errorRpc(r.error)); else setMensaje(texto);
    return !r.error;
  }
  const guardar = async () => { if (await correr(() => supabase().rpc("guardar_brief", { p_cliente: c.id, p_respuestas: limpiar(valores) }), "Brief guardado.")) setSucio(false); };
  const md = () => briefMarkdown(c, { ...b, respuestas: limpiar(valores) });
  function descargar() {
    const url = URL.createObjectURL(new Blob([md()], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `BRIEF_${c.slug}.md`; a.click(); URL.revokeObjectURL(url);
  }
  return <div className="lado">
    <section className="principal">
      <FormularioBrief valores={valores} cambiar={r => { setValores(r); setSucio(true); }} soloLectura={bloqueado} />
    </section>
    <aside className="secundaria" style={{ position: "sticky", top: 16 }}>
      <div className="caja"><div className="caja-cab"><span className={`chip ${b.estado === "aprobado" ? "chip-tu" : ""}`}>{ESTADOS_BRIEF[b.estado]}</span><span className="rotulo">{respondidas}/{total}</span></div>
        <div className="caja-cuerpo">
          <p className="ayuda" style={{ margin: 0 }}>Última edición: {b.actualizado_origen === "cliente" ? "el cliente" : "el equipo"}, {fecha(b.actualizado_at)}{b.enviado_at ? ` · enviado ${fecha(b.enviado_at)}` : ""}</p>
          {faltan.length > 0 && <p className="ayuda" style={{ margin: 0 }}>Faltan {faltan.length} obligatorias: {faltan.map(f => f.etiqueta).join(" · ")}</p>}
          {!bloqueado && <button className="btn btn-primario" disabled={ocupado || !sucio} onClick={guardar}>{sucio ? "Guardar cambios" : "Sin cambios"}</button>}
          {b.estado === "aprobado" && !puedeAprobar && <p className="ayuda" style={{ margin: 0 }}>Brief aprobado: solo un admin de la cuenta puede reabrirlo.</p>}
          {puedeAprobar && b.estado !== "aprobado" && <button className="btn" disabled={ocupado || sucio || faltan.length > 0} title={faltan.length ? "Completa las obligatorias antes de aprobar" : undefined} onClick={() => { if (confirm(`¿Aprobar el brief de ${c.nombre}? Con esto se arma su ficha de estilo.`)) correr(() => supabase().rpc("cambiar_estado_brief", { p_cliente: c.id, p_estado: "aprobado" }), "Brief aprobado."); }}>Aprobar brief</button>}
          {puedeAprobar && b.estado !== "borrador" && <button className="btn btn-tenue" disabled={ocupado} onClick={() => { if (confirm("¿Reabrir el brief? El cliente podrá editarlo otra vez desde su enlace.")) correr(() => supabase().rpc("cambiar_estado_brief", { p_cliente: c.id, p_estado: "borrador" }), "Brief reabierto."); }}>Reabrir para el cliente</button>}
          {mensaje && <p role="status" style={{ margin: 0 }}>{mensaje}</p>}{error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}
        </div></div>
      <div className="caja"><div className="caja-cab"><h2 className="rotulo-fuerte">Para el director creativo</h2></div><div className="caja-cuerpo">
        <p className="ayuda" style={{ margin: 0 }}>Exporta el brief en Markdown para crear <code>marcas/{c.slug}/ESTILO.md</code>. Lo que falte sale como «PENDIENTE — no inventar».</p>
        <div className="fila"><button className="btn btn-chico" onClick={descargar}>Descargar .md</button><button className="btn btn-chico btn-tenue" onClick={async () => { await navigator.clipboard.writeText(md()); setMensaje("Brief copiado."); }}>Copiar</button></div>
      </div></div>
    </aside>
  </div>;
}

function EnlaceDelCliente({ c, b }: { c: Cliente; b: Brief | null }) {
  const enlaces = useConsulta<EnlaceCliente[]>(`enlaces-${c.id}`, ["enlaces_cliente"], () => supabase().from("enlaces_cliente").select("id,cliente_id,estado,vence_at,usos,ultimo_uso_at,creado_at").eq("cliente_id", c.id).eq("estado", "activo"));
  const [nuevo, setNuevo] = useState(""), [dias, setDias] = useState(30), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [copiado, setCopiado] = useState("");
  const activo = enlaces.datos?.[0];
  const vigente = activo && new Date(activo.vence_at).getTime() > Date.now();
  const mensajeWhats = (url: string) => `Hola${c.contacto_nombre ? ` ${c.contacto_nombre.split(" ")[0]}` : ""}, para arrancar con tu contenido necesitamos conocer tu marca. Llena este brief cuando puedas (toma unos 20 minutos y se guarda solo):\n${url}\n\nNo pongas contraseñas ahí; las conexiones a tus redes las hacemos aparte.`;
  async function crear() {
    if (activo && !confirm("Ya hay un enlace activo. Si creas uno nuevo, el anterior deja de funcionar. ¿Continuar?")) return;
    setOcupado(true); setError(""); setNuevo("");
    const r = await supabase().rpc("crear_enlace_cliente", { p_cliente: c.id, p_dias: dias });
    setOcupado(false);
    if (r.error) setError(errorRpc(r.error)); else { setNuevo(`${location.origin}/brief#${r.data as string}`); enlaces.recargar(); }
  }
  async function revocar() {
    if (!confirm("¿Desactivar el enlace? El cliente ya no podrá abrir su brief.")) return;
    setOcupado(true); const r = await supabase().rpc("revocar_enlace_cliente", { p_cliente: c.id }); setOcupado(false);
    if (r.error) setError(errorRpc(r.error)); else { setNuevo(""); enlaces.recargar(); }
  }
  const copiar = async (texto: string, que: string) => { await navigator.clipboard.writeText(texto); setCopiado(que); };
  return <div className="lado">
    <section className="principal"><div className="caja"><div className="caja-cab"><h2 className="rotulo-fuerte">Enlace para que el cliente llene su brief</h2></div><div className="caja-cuerpo">
      <p className="ayuda" style={{ margin: 0 }}>El cliente no necesita cuenta. Puede guardar avance y volver; al enviarlo, el brief queda bloqueado hasta que lo reabras. Por seguridad, el enlace completo solo se muestra al crearlo.</p>
      <EstadoConsulta consulta={enlaces}>
        {activo ? <p style={{ margin: 0 }}><span className="chip">{vigente ? "Activo" : "Vencido"}</span> Vence {fecha(activo.vence_at, { day: "numeric", month: "long" })} · {activo.usos} guardados{activo.ultimo_uso_at ? ` · último uso ${fecha(activo.ultimo_uso_at)}` : " · aún no se abre"}</p> : <p style={{ margin: 0 }}>No hay enlace activo.</p>}
      </EstadoConsulta>
      {b?.estado !== "borrador" && <p className="aviso" style={{ margin: 0 }}>El brief está {b ? ESTADOS_BRIEF[b.estado].toLowerCase() : "sin crear"}: el cliente podrá verlo pero no editarlo hasta que lo reabras en la pestaña Brief.</p>}
      {nuevo && <div className="stack-contenido" style={{ gap: 12 }}>
        <div className="enlace-copiar"><label className="sr-only" htmlFor="enlace-nuevo">Enlace nuevo</label><input id="enlace-nuevo" readOnly value={nuevo} onFocus={e => e.target.select()} /><button className="btn btn-chico btn-primario" onClick={() => copiar(nuevo, "enlace")}>{copiado === "enlace" ? "Copiado" : "Copiar enlace"}</button></div>
        <label className="campo"><span className="rotulo">Mensaje sugerido</span><textarea readOnly rows={6} value={mensajeWhats(nuevo)} /></label>
        <div className="fila"><button className="btn btn-chico" onClick={() => copiar(mensajeWhats(nuevo), "mensaje")}>{copiado === "mensaje" ? "Copiado" : "Copiar mensaje"}</button>
          {c.contacto_telefono && <a className="btn btn-chico btn-tenue" target="_blank" rel="noreferrer" href={`https://wa.me/${c.contacto_telefono.replace(/\D/g, "")}?text=${encodeURIComponent(mensajeWhats(nuevo))}`}>Abrir WhatsApp</a>}</div>
        <p className="ayuda" style={{ margin: 0 }}>Guárdalo o envíalo ahora: al salir de esta página ya no se puede volver a ver.</p>
      </div>}
      <div className="fila">
        <label className="campo" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><span className="rotulo">Vigencia</span><select value={dias} onChange={e => setDias(Number(e.target.value))}><option value={7}>7 días</option><option value={30}>30 días</option><option value={90}>90 días</option></select></label>
        <button className="btn btn-primario" disabled={ocupado || c.estado === "baja"} onClick={crear}>{activo ? "Crear enlace nuevo" : "Crear enlace"}</button>
        {activo && <button className="btn btn-tenue" disabled={ocupado} onClick={revocar}>Desactivar</button>}
      </div>
      {error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}
    </div></div></section>
  </div>;
}

function Datos({ c, puede, principal }: { c: Cliente; puede: boolean; principal: boolean }) {
  const [f, setF] = useState({ nombre: c.nombre, tipo: c.tipo, estado: c.estado, contacto_nombre: c.contacto_nombre ?? "", contacto_correo: c.contacto_correo ?? "", contacto_telefono: c.contacto_telefono ?? "", plan: c.plan ?? "", notas: c.notas ?? "" });
  const [mensaje, setMensaje] = useState(""), [ocupado, setOcupado] = useState(false);
  async function guardar(e: React.FormEvent) {
    e.preventDefault(); setOcupado(true); setMensaje("");
    if (f.estado === "baja" && c.estado !== "baja" && !confirm(`¿Dar de baja a ${c.nombre}? Su enlace de brief deja de funcionar.`)) { setOcupado(false); return; }
    const r = await supabase().from("clientes").update({ nombre: f.nombre.trim(), tipo: f.tipo, estado: f.estado, contacto_nombre: f.contacto_nombre.trim() || null, contacto_correo: f.contacto_correo.trim().toLowerCase() || null, contacto_telefono: f.contacto_telefono.trim() || null, plan: f.plan.trim() || null, notas: f.notas.trim() || null }).eq("id", c.id);
    setOcupado(false); setMensaje(r.error ? `No se pudo guardar: ${errorRpc(r.error)}` : "Datos guardados.");
  }
  return <form onSubmit={guardar} className="caja" style={{ maxWidth: 820 }}><div className="caja-cuerpo">
    <fieldset disabled={!puede} style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="rejilla-2">
        <label className="campo"><span className="rotulo">Nombre</span><input required maxLength={120} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
        <label className="campo"><span className="rotulo">Identificador</span><input readOnly value={c.slug} style={{ fontFamily: "var(--mono)" }} /></label>
        <label className="campo"><span className="rotulo">Tipo</span><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value as TipoCliente })}>{Object.entries(TIPOS_CLIENTE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="campo"><span className="rotulo">Estado</span><select value={f.estado} onChange={e => setF({ ...f, estado: e.target.value as EstadoCliente })}>{Object.entries(ESTADOS_CLIENTE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label className="campo"><span className="rotulo">Nombre de contacto</span><input maxLength={120} value={f.contacto_nombre} onChange={e => setF({ ...f, contacto_nombre: e.target.value })} /></label>
        <label className="campo"><span className="rotulo">Correo</span><input type="email" maxLength={254} value={f.contacto_correo} onChange={e => setF({ ...f, contacto_correo: e.target.value })} /></label>
        <CampoTelefono rotulo etiqueta="WhatsApp o teléfono" valor={f.contacto_telefono} onChange={v => setF({ ...f, contacto_telefono: v })} />
        <CampoPlan rotulo principal={principal} valor={f.plan} onChange={v => setF({ ...f, plan: v })} />
      </div>
      <label className="campo"><span className="rotulo">Notas internas (el cliente no las ve)</span><textarea rows={4} maxLength={5000} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></label>
      {puede && <div className="fila"><button className="btn btn-primario" disabled={ocupado}>Guardar datos</button></div>}
    </fieldset>
    {!puede && <p className="ayuda" style={{ margin: 0 }}>Solo quien administra la cuenta puede editar los datos del cliente.</p>}
    {mensaje && <p role="status" style={{ margin: 0 }}>{mensaje}</p>}
  </div></form>;
}

export default function FichaCliente() {
  const { id } = useParams<{ id: string }>(); const acceso = useAcceso();
  const cliente = useConsulta<Cliente>(`cliente-${id}`, ["clientes"], () => supabase().from("clientes").select("*").eq("id", id).maybeSingle());
  const brief = useConsulta<Brief>(`brief-${id}`, ["briefs"], () => supabase().from("briefs").select("*").eq("cliente_id", id).maybeSingle());
  const [vista, setVista] = useState<Vista>("onboarding");
  const primera = useRef(true);
  // Si el brief ya llegó y falta revisarlo, abrir directo en Brief.
  useEffect(() => { if (primera.current && brief.datos) { primera.current = false; if (brief.datos.estado === "enviado") setVista("brief"); } }, [brief.datos]);
  const c = cliente.datos, b = brief.datos;
  // Permisos por cuenta: el admin de la cuenta dueña del cliente aprueba; el operador llena y marca.
  const cuenta = acceso?.cuentas.find(x => x.id === c?.cuenta_id), rolCuenta = cuenta?.rol ?? null;
  const admin = puedeCuenta(rolCuenta, "admin"), editar = puedeCuenta(rolCuenta, "editar");
  return <main className="marco">
    <p className="rotulo" style={{ margin: 0 }}><Link href="/clientes">← Clientes</Link></p>
    <EstadoConsulta consulta={cliente} vacio={!c && "Este cliente no existe o no tienes acceso."}>{c && <>
      <div className="acciones-cabecera"><div><p className="rotulo">{cuenta && (acceso?.cuentas.length ?? 0) > 1 ? `${cuenta.nombre} · ` : ""}{TIPOS_CLIENTE[c.tipo]}{cuenta?.principal ? ` · marcas/${c.slug}/` : ""}</p><h1 className="titulo" style={{ marginTop: 12 }}>{c.nombre}</h1></div>
        <div className="fila"><span className={`chip ${c.estado === "activo" ? "chip-tu" : ""}`}>{ESTADOS_CLIENTE[c.estado]}</span>{b && <span className="chip">Brief: {ESTADOS_BRIEF[b.estado]}</span>}</div></div>
      <Pestanas id="cliente" etiqueta="Secciones del cliente" opciones={PESTANAS.filter(([v]) => v !== "enlace" || admin)} valor={vista} cambiar={setVista} />
      <div role="tabpanel" id={`cliente-panel-${vista}`} aria-labelledby={`cliente-tab-${vista}`} className="panel-pestana">
        {vista === "onboarding" && <Onboarding c={c} puede={editar} />}
        {vista === "brief" && <EstadoConsulta consulta={brief} vacio={!b && "Este cliente aún no tiene brief."}>{b && <BriefCliente c={c} b={b} puedeEditar={editar} puedeAprobar={admin} />}</EstadoConsulta>}
        {vista === "enlace" && admin && <EnlaceDelCliente c={c} b={b} />}
        {vista === "datos" && <Datos key={c.actualizado_at} c={c} puede={admin} principal={!!cuenta?.principal} />}
      </div>
    </>}</EstadoConsulta>
  </main>;
}
