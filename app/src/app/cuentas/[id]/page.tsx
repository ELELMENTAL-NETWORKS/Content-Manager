"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { releerAcceso, useAcceso } from "@/components/Acceso";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { fecha, useConsulta } from "@/lib/datos";
import { puedeCuenta, ROLES_CUENTA, type RolCuenta } from "@/lib/permisos";
import { supabase } from "@/lib/supabase/client";

type Cuenta = { id: string; nombre: string; estado: "activa" | "suspendida"; plan: string | null; principal: boolean };
type Miembro = { id: string; email: string; nombre: string; rol: RolCuenta; estado: "pendiente" | "activo" | "suspendido"; envio_estado: string; enviada_at: string | null; usuario_id: string | null };
const ESTADOS: Record<Miembro["estado"], string> = { pendiente: "Invitación pendiente", activo: "Activo", suspendido: "Suspendido" };

async function invitar(body: Record<string, unknown>) {
  const r = await fetch("/api/cuentas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.error || "No se pudo enviar la invitación."); return data;
}

function DatosCuenta({ c, superadmin, admin }: { c: Cuenta; superadmin: boolean; admin: boolean }) {
  const [f, setF] = useState({ nombre: c.nombre, estado: c.estado, plan: c.plan ?? "" }), [mensaje, setMensaje] = useState(""), [ocupado, setOcupado] = useState(false);
  async function guardar(e: React.FormEvent) {
    e.preventDefault(); if (f.estado === "suspendida" && c.estado !== "suspendida" && !confirm(`¿Suspender «${c.nombre}»? Su equipo deja de entrar y los enlaces de brief de sus clientes dejan de funcionar.`)) return;
    setOcupado(true); setMensaje("");
    const r = await supabase().rpc("actualizar_cuenta", superadmin ? { p_cuenta: c.id, p_nombre: f.nombre, p_estado: f.estado, p_plan: f.plan } : { p_cuenta: c.id, p_nombre: f.nombre });
    setOcupado(false); setMensaje(r.error ? r.error.message : "Cuenta actualizada."); if (!r.error) releerAcceso();
  }
  return <form className="caja" onSubmit={guardar}><div className="caja-cab"><h2 className="h3" style={{ margin: 0 }}>Datos de la cuenta</h2></div><div className="caja-cuerpo">
    <fieldset disabled={!admin || ocupado} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 12 }}>
      <label className="campo"><span>Nombre</span><input required maxLength={80} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
      {superadmin && <div className="rejilla-2" style={{ gap: 12 }}>
        <label className="campo"><span>Estado</span><select disabled={c.principal} value={f.estado} onChange={e => setF({ ...f, estado: e.target.value as Cuenta["estado"] })}><option value="activa">Activa</option><option value="suspendida">Suspendida</option></select></label>
        <label className="campo"><span>Plan</span><input maxLength={120} value={f.plan} onChange={e => setF({ ...f, plan: e.target.value })} /></label></div>}
      {!superadmin && c.plan && <p className="ayuda" style={{ margin: 0 }}>Plan: {c.plan}</p>}
      {admin && <div><button className="btn">Guardar</button></div>}
    </fieldset>
    {mensaje && <p role="status" style={{ margin: 0 }}>{mensaje}</p>}
  </div></form>;
}

function Ficha() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(), aviso = useSearchParams().get("aviso");
  const acceso = useAcceso(), rol = acceso?.cuentas.find(c => c.id === id)?.rol, admin = puedeCuenta(rol, "admin"), superadmin = !!acceso?.superadmin;
  const cuenta = useConsulta<Cuenta>(`cuenta-${id}`, ["cuentas"], () => supabase().from("cuentas").select("id,nombre,estado,plan,principal").eq("id", id).maybeSingle());
  const equipo = useConsulta<Miembro[]>(`equipo-cuenta-${id}`, ["miembros_cuenta"], () => supabase().from("miembros_cuenta").select("id,email,nombre,rol,estado,envio_estado,enviada_at,usuario_id").eq("cuenta_id", id).order("creado_at"));
  const [correo, setCorreo] = useState(""), [rolNuevo, setRolNuevo] = useState<RolCuenta>("operador");
  const [mensaje, setMensaje] = useState(""), [error, setError] = useState(aviso ? `La cuenta se creó, pero la invitación no salió: ${aviso}` : ""), [ocupado, setOcupado] = useState(false);
  async function correr(fn: () => Promise<unknown>, ok: string) {
    if (ocupado) return false; setOcupado(true); setError(""); setMensaje("");
    try { await fn(); setMensaje(ok); await equipo.recargar(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setOcupado(false); }
  }
  const gestionar = (m: Miembro, accion: string, rolCambio?: RolCuenta) => correr(async () => { const r = await supabase().rpc("gestionar_miembro_cuenta", { p_id: m.id, p_accion: accion, p_rol: rolCambio ?? null }); if (r.error) throw new Error(r.error.message); }, "Acceso actualizado.");
  const c = cuenta.datos;
  return <main className="marco">
    <p className="rotulo" style={{ margin: 0 }}><Link href="/cuentas">← Cuentas y equipos</Link></p>
    <EstadoConsulta consulta={cuenta} vacio={!c && "Esta cuenta no existe o no tienes acceso."}>{c && <>
      <div className="acciones-cabecera"><div><p className="rotulo">{c.principal ? "Cuenta principal" : rol ? `Tu rol: ${ROLES_CUENTA[rol]}` : "Cuenta"}</p><h1 className="titulo" style={{ marginTop: 12 }}>{c.nombre}</h1></div>
        <div className="fila"><span className={`chip ${c.estado === "activa" ? "chip-tu" : ""}`}>{c.estado === "activa" ? "Activa" : "Suspendida"}</span>
          <button className="btn btn-tenue" onClick={() => { try { localStorage.setItem(`cm-cuenta-${acceso?.id}`, c.id); } catch {} router.push("/clientes"); }}>Ver sus clientes</button></div></div>

      <section className="stack-contenido">
        <div className="acciones-cabecera"><div><h2 className="h3">Equipo</h2><p className="ayuda">Admin: da de alta clientes, aprueba briefs, crea enlaces e invita gente. Operador: llena briefs y marca el onboarding.</p></div></div>
        <EstadoConsulta consulta={equipo} vacio={!equipo.datos?.length && "Aún no hay nadie en esta cuenta. Invita a su admin."}>
          <div className="caja tabla-caja"><table><thead><tr><th>Persona</th><th>Rol</th><th>Estado</th>{admin && <th>Acciones</th>}</tr></thead><tbody>{(equipo.datos ?? []).map(m => {
            const yo = m.usuario_id === acceso?.id;
            return <tr key={m.id}><td><strong>{m.nombre || m.email}</strong>{yo && " (tú)"}<br /><span className="ayuda">{m.email}</span></td>
              <td>{admin && !yo ? <label className="campo"><span className="sr-only">Rol de {m.email}</span><select disabled={ocupado} value={m.rol} onChange={e => { const nuevo = e.target.value as RolCuenta; if (confirm(`¿Cambiar a ${m.email} a ${ROLES_CUENTA[nuevo]}?`)) gestionar(m, "rol", nuevo); }}>{Object.entries(ROLES_CUENTA).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label> : ROLES_CUENTA[m.rol]}</td>
              <td>{ESTADOS[m.estado]}{m.estado === "pendiente" && <><br /><small className="ayuda">{m.envio_estado === "error" ? "El correo no salió" : m.enviada_at ? `Correo enviado ${fecha(m.enviada_at)}` : "Sin correo enviado"}</small></>}</td>
              {admin && <td>{!yo && <div className="fila">
                {m.estado === "pendiente" && <button className="btn btn-chico" disabled={ocupado} onClick={() => correr(() => invitar({ accion: "reenviar_cuenta", id: m.id }), "Invitación reenviada.")}>Reenviar</button>}
                {m.estado === "activo" && <button className="btn btn-chico btn-tenue" disabled={ocupado} onClick={() => { if (confirm(`¿Suspender a ${m.email}? Deja de entrar a esta cuenta.`)) gestionar(m, "suspender"); }}>Suspender</button>}
                {m.estado === "suspendido" && <button className="btn btn-chico" disabled={ocupado} onClick={() => gestionar(m, "reactivar")}>Reactivar</button>}
                <button className="btn btn-chico btn-tenue" disabled={ocupado} onClick={() => { if (confirm(`¿Quitar a ${m.email} de la cuenta?`)) gestionar(m, "quitar"); }}>Quitar</button></div>}</td>}
            </tr>;
          })}</tbody></table></div>
        </EstadoConsulta>
        {admin && <form className="caja" onSubmit={async e => { e.preventDefault(); if (await correr(() => invitar({ accion: "invitar_cuenta", cuenta: c.id, email: correo, rol: rolNuevo }), `Invitación enviada a ${correo.trim().toLowerCase()}.`)) setCorreo(""); }}>
          <div className="caja-cab"><h3 className="h3" style={{ margin: 0 }}>Invitar al equipo</h3></div>
          <div className="caja-cuerpo"><div className="fila" style={{ alignItems: "end" }}>
            <label className="campo" style={{ flex: 2, minWidth: 220 }}><span>Correo</span><input type="email" required maxLength={254} value={correo} onChange={e => setCorreo(e.target.value)} /></label>
            <label className="campo" style={{ flex: 1, minWidth: 140 }}><span>Rol</span><select value={rolNuevo} onChange={e => setRolNuevo(e.target.value as RolCuenta)}>{Object.entries(ROLES_CUENTA).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
            <button className="btn btn-primario" disabled={ocupado}>{ocupado ? "Enviando…" : "Invitar"}</button></div>
            <p className="ayuda" style={{ margin: 0 }}>La persona recibe un correo, define su contraseña y entra solo a esta cuenta.</p></div>
        </form>}
        {error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
      </section>
      <DatosCuenta key={`${c.nombre}-${c.estado}-${c.plan}`} c={c} superadmin={superadmin} admin={admin} />
    </>}</EstadoConsulta>
  </main>;
}

export default function FichaCuenta() { return <Suspense><Ficha /></Suspense>; }
