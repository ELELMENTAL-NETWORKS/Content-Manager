"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { fecha, useConsulta } from "@/lib/datos";
import { permite, ROLES, type Rol } from "@/lib/permisos";
import { useAcceso } from "./Acceso";
import { useMovimiento } from "./Preferencias";
import { CambiarClave } from "./CambiarClave";
import { EstadoConsulta } from "./EstadoConsulta";
import Conexiones from "./Conexiones";
type Miembro = { id: string; nombre: string; email: string; rol: Rol; estado: "activo" | "suspendido" };
type Invitacion = { id: string; email: string; rol: Rol; estado: "pendiente" | "aceptada" | "cancelada"; vence_at: string; envio_estado: string; enviada_at: string | null };
const SECCIONES = [["equipo", "Equipo"], ["cuenta", "Mi cuenta"], ["preferencias", "Preferencias"], ["conexiones", "Conexiones"]];
async function operacion(body: Record<string, unknown>) {
  const r = await fetch("/api/equipo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json(); if (!r.ok) throw new Error(data.error || "No se pudo completar la solicitud."); return data;
}
function Equipo() {
  const acceso = useAcceso();
  const lista = useConsulta<Miembro[]>("equipo", ["miembros"], () => supabase().from("miembros").select("id,nombre,email,rol,estado").order("creado_at"));
  const invitaciones = useConsulta<Invitacion[]>("invitaciones", ["invitaciones"], () => supabase().from("invitaciones").select("id,email,rol,estado,vence_at,envio_estado,enviada_at").eq("estado", "pendiente").order("creada_at", { ascending: false }));
  const dialogo = useRef<HTMLDialogElement>(null), abrir = useRef<HTMLButtonElement>(null), bloqueo = useRef(false);
  const [correo, setCorreo] = useState(""), [rol, setRol] = useState<Rol>("editor"), [error, setError] = useState(""), [mensaje, setMensaje] = useState(""), [ocupado, setOcupado] = useState(false);
  async function ejecutar(body: Record<string, unknown>) {
    if (bloqueo.current) return; bloqueo.current = true; setOcupado(true); setError(""); setMensaje("");
    try { const data = await operacion(body); setMensaje(data.mensaje || "Cambio guardado."); await Promise.all([lista.recargar(), invitaciones.recargar()]); return true; }
    catch (e) { setError((e as Error).message); return false; } finally { bloqueo.current = false; setOcupado(false); }
  }
  const pendiente = !acceso?.migrado;
  return <section className="stack-contenido"><div className="acciones-cabecera"><div><h2 className="h3">Personas y permisos</h2><p className="ayuda">Invita a tu equipo con el acceso que necesita.</p></div><button ref={abrir} className="btn btn-primario" disabled={pendiente} onClick={() => { setError(""); dialogo.current?.showModal(); }}>+ Invitar persona</button></div>
    {pendiente ? <p className="aviso">La gestión del equipo estará disponible al activar la migración de permisos y el servicio de invitaciones. Tu acceso actual se conserva.</p> : <>
      <EstadoConsulta consulta={lista}><div className="caja tabla-caja"><table><thead><tr><th>Persona</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{(lista.datos ?? []).map(m => <tr key={m.id}><td><strong>{m.nombre || m.email}</strong><br /><span className="ayuda">{m.email}</span></td><td>{m.rol === "propietario" || m.id === acceso?.id ? ROLES[m.rol] : <label className="campo"><span className="sr-only">Rol de {m.email}</span><select disabled={ocupado} value={m.rol} onChange={async e => { const nuevo = e.target.value; if (confirm(`¿Cambiar el rol de ${m.email} a ${ROLES[nuevo as Rol]}?`)) await ejecutar({ accion: "rol", id: m.id, rol: nuevo }); }}><option value="administrador">Administrador</option><option value="editor">Editor</option><option value="consulta">Consulta</option></select></label>}</td><td><span className="chip">{m.estado === "activo" ? "Activo" : "Suspendido"}</span></td><td>{m.rol === "propietario" || m.id === acceso?.id ? <span className="ayuda">{m.id === acceso?.id ? "Tu cuenta" : "Propietario"}</span> : <div className="fila"><button className="btn btn-chico btn-tenue" disabled={ocupado} onClick={() => { const accion = m.estado === "activo" ? "suspender" : "reactivar"; if (confirm(`¿${accion === "suspender" ? "Suspender el acceso de" : "Reactivar a"} ${m.email} en Content Manager?`)) ejecutar({ accion, id: m.id }); }}>{m.estado === "activo" ? "Suspender" : "Reactivar"}</button><button className="btn btn-chico btn-tenue" disabled={ocupado} onClick={() => { if (confirm(`¿Enviar un enlace de recuperación a ${m.email}?`)) ejecutar({ accion: "recuperacion", id: m.id }); }}>Enviar recuperación</button></div>}</td></tr>)}</tbody></table></div></EstadoConsulta>
      <h3 className="h3">Invitaciones</h3><EstadoConsulta consulta={invitaciones} vacio={!invitaciones.datos?.length && "No hay invitaciones pendientes."}><div className="caja tabla-caja"><table><thead><tr><th>Correo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{(invitaciones.datos ?? []).map(i => <tr key={i.id}><td>{i.email}</td><td>{ROLES[i.rol]}</td><td>{new Date(i.vence_at).getTime() < Date.now() ? "Vencida" : i.envio_estado === "error" ? "No se pudo solicitar el envío" : "Pendiente de aceptación"}<br /><small>{i.enviada_at ? `Envío solicitado ${fecha(i.enviada_at)}` : "Sin envío confirmado"}</small></td><td><div className="fila"><button className="btn btn-chico" disabled={ocupado} onClick={() => ejecutar({ accion: "reenviar", id: i.id })}>Reenviar</button><button className="btn btn-chico btn-tenue" disabled={ocupado} onClick={() => { if (confirm(`¿Cancelar la invitación de ${i.email}?`)) ejecutar({ accion: "cancelar", id: i.id }); }}>Cancelar</button></div></td></tr>)}</tbody></table></div></EstadoConsulta>
    </>}
    <p className="aviso">Las aprobaciones de ideas, guiones y cortes de Capital con criterio siguen reservadas a Eric. Suspender a una persona solo afecta a esta app.</p>
    {error && !dialogo.current?.open && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    <dialog className="dialogo" ref={dialogo} aria-labelledby="titulo-invitar" onClose={() => abrir.current?.focus()}><form onSubmit={async e => { e.preventDefault(); if (await ejecutar({ accion: "invitar", email: correo, rol })) { dialogo.current?.close(); setCorreo(""); } }}><h2 className="h3" id="titulo-invitar">Invitar al equipo</h2><label className="campo"><span>Correo</span><input autoFocus type="email" required value={correo} maxLength={254} onChange={e => setCorreo(e.target.value)} /></label><label className="campo"><span>Rol</span><select value={rol} onChange={e => setRol(e.target.value as Rol)}><option value="editor">Editor</option><option value="consulta">Consulta</option><option value="administrador">Administrador</option></select></label><p className="ayuda">{rol === "consulta" ? "Puede consultar piezas, calendario y resultados." : rol === "editor" ? "Puede crear ideas, subir material y editar borradores. No aprueba ni publica." : "Puede administrar equipo, conexiones y distribución respetando las aprobaciones de Eric."}</p>{error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}<div className="fila"><button className="btn btn-primario" disabled={ocupado}>{ocupado ? "Enviando…" : "Enviar invitación"}</button><button type="button" className="btn btn-tenue" disabled={ocupado} onClick={() => dialogo.current?.close()}>Cancelar</button></div></form></dialog>
  </section>;
}
function Cuenta() {
  const acceso = useAcceso(); const [nombre, setNombre] = useState(acceso?.nombre || ""), [mensaje, setMensaje] = useState(""), [ocupado, setOcupado] = useState(false);
  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return; setOcupado(true); setMensaje("");
    try { const r = await supabase().rpc("actualizar_perfil", { p_nombre: nombre.trim() }); if (r.error) throw r.error; setMensaje("Nombre actualizado. Se reflejará en tu cuenta al volver a abrirla."); } catch { setMensaje("No se pudo guardar el nombre. Inténtalo de nuevo."); } finally { setOcupado(false); }
  }
  return <div className="stack-contenido"><h2 className="h3">Mi cuenta y seguridad</h2><form onSubmit={guardar} className="formulario-cuenta"><label className="campo"><span>Correo</span><input readOnly value={acceso?.correo || ""} autoComplete="email" /></label><label className="campo"><span>Nombre</span><input value={nombre} maxLength={100} required onChange={e => setNombre(e.target.value)} /></label><button className="btn" style={{ marginTop: 16 }} disabled={ocupado || !acceso?.migrado}>Guardar nombre</button>{mensaje && <p role="status">{mensaje}</p>}</form><h3 className="h3">Cambiar mi contraseña</h3><CambiarClave /></div>;
}
export function Ajustes({ seccion }: { seccion: string }) {
  const acceso = useAcceso(), { movimiento, reducido, cambiar } = useMovimiento();
  const [compacta, setCompacta] = useState(false);
  useEffect(() => { try { setCompacta(localStorage.getItem(`cm-nav-${acceso?.id}`) === "compacta"); } catch {} }, [acceso?.id]);
  const actual = SECCIONES.some(([id]) => seccion === id) ? seccion : "equipo";
  const administrar = permite(acceso?.rol ?? null, "equipo");
  return <main className="marco"><div><p className="rotulo">Sistema / Configuración</p><h1 className="titulo" style={{ marginTop: 12 }}>Ajustes</h1><p className="suave">Tu equipo, tu cuenta y la forma en que trabajas.</p></div><div className="ajustes-layout"><nav className="ajustes-nav" aria-label="Secciones de Ajustes">{SECCIONES.filter(([id]) => administrar || !["equipo", "conexiones"].includes(id)).map(([id, nombre]) => <Link href={`/ajustes?seccion=${id}`} key={id} aria-current={actual === id ? "page" : undefined}>{nombre}</Link>)}</nav><div style={{ minWidth: 0 }}>
    {actual === "equipo" && (administrar ? <Equipo /> : <Cuenta />)}{actual === "cuenta" && <Cuenta />}
    {actual === "conexiones" && (administrar ? <Conexiones /> : <p className="aviso">Solo quienes administran el equipo pueden gestionar conexiones.</p>)}
    {actual === "preferencias" && <div className="stack-contenido"><h2 className="h3">Preferencias de este dispositivo</h2><label className="campo"><span>Movimiento</span><select value={movimiento} onChange={e => cambiar(e.target.value as "sistema" | "reducido")}><option value="sistema">Según el sistema</option><option value="reducido">Reducido</option></select></label><p className="ayuda">{reducido ? "El movimiento decorativo está desactivado." : "Se permiten animaciones breves y la M del login."} Siempre se respeta la preferencia de movimiento reducido del sistema.</p><label className="campo"><span>Barra lateral</span><select value={compacta ? "compacta" : "expandida"} onChange={e => { setCompacta(e.target.value === "compacta"); try { localStorage.setItem(`cm-nav-${acceso?.id}`, e.target.value); } catch {} window.dispatchEvent(new Event("cm:navegacion")); }}><option value="expandida">Expandida</option><option value="compacta">Compacta</option></select></label><p className="ayuda">Las fechas se muestran en {Intl.DateTimeFormat().resolvedOptions().timeZone}. Las publicaciones indican su zona horaria antes de confirmar.</p></div>}
  </div></div></main>;
}
