"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { releerAcceso, useAcceso } from "@/components/Acceso";
import { CambiarClave } from "@/components/CambiarClave";
import { EstadoConsulta } from "@/components/EstadoConsulta";
import { useConsulta } from "@/lib/datos";
import { ROLES_CUENTA } from "@/lib/permisos";
import { supabase } from "@/lib/supabase/client";

type Cuenta = { id: string; nombre: string; estado: "activa" | "suspendida"; plan: string | null; principal: boolean; creada_at: string; clientes: { count: number }[]; miembros_cuenta: { count: number }[] };

async function invitar(body: Record<string, unknown>) {
  const r = await fetch("/api/cuentas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.error || "No se pudo enviar la invitación."); return data;
}

function MiPerfil() {
  const acceso = useAcceso(); const [nombre, setNombre] = useState(acceso?.nombre || ""), [mensaje, setMensaje] = useState(""), [ocupado, setOcupado] = useState(false);
  return <section className="caja"><div className="caja-cab"><h2 className="h3" style={{ margin: 0 }}>Mi perfil</h2><span className="ayuda">{acceso?.correo}</span></div><div className="caja-cuerpo">
    <form className="fila" onSubmit={async e => { e.preventDefault(); setOcupado(true); const r = await supabase().rpc("actualizar_perfil_cuenta", { p_nombre: nombre }); setOcupado(false); setMensaje(r.error ? "No se pudo guardar tu nombre." : "Nombre guardado."); if (!r.error) releerAcceso(); }}>
      <label className="campo" style={{ flex: 1 }}><span>Tu nombre</span><input required maxLength={100} value={nombre} onChange={e => setNombre(e.target.value)} /></label>
      <button className="btn" disabled={ocupado}>Guardar</button></form>
    {mensaje && <p role="status" style={{ margin: 0 }}>{mensaje}</p>}
    <CambiarClave />
  </div></section>;
}

export default function Cuentas() {
  const router = useRouter(), acceso = useAcceso(), superadmin = !!acceso?.superadmin;
  const lista = useConsulta<Cuenta[]>("cuentas", ["cuentas", "miembros_cuenta", "clientes"], () => supabase().from("cuentas").select("id,nombre,estado,plan,principal,creada_at,clientes(count),miembros_cuenta(count)").order("principal", { ascending: false }).order("creada_at", { ascending: false }));
  const dialogo = useRef<HTMLDialogElement>(null), abrir = useRef<HTMLButtonElement>(null);
  const [f, setF] = useState({ nombre: "", plan: "", correo: "" }), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const rolDe = (id: string) => acceso?.cuentas.find(c => c.id === id)?.rol;

  async function crear(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return; setOcupado(true); setError("");
    const r = await supabase().rpc("crear_cuenta", { p_nombre: f.nombre.trim(), p_plan: f.plan.trim() || null });
    if (r.error) { setOcupado(false); setError(/function|schema cache/i.test(r.error.message) ? "Cuentas pendiente de activar (migración 0008)." : r.error.message); return; }
    const id = r.data as string; let aviso = "";
    if (f.correo.trim()) { try { await invitar({ accion: "invitar_cuenta", cuenta: id, email: f.correo.trim(), rol: "admin" }); } catch (x) { aviso = `?aviso=${encodeURIComponent((x as Error).message)}`; } }
    setOcupado(false); dialogo.current?.close(); setF({ nombre: "", plan: "", correo: "" }); releerAcceso();
    router.push(`/cuentas/${id}${aviso}`);
  }

  return <main className="marco">
    <div className="acciones-cabecera">
      <div><p className="rotulo">{superadmin ? "Administración de Content Manager" : "Tu acceso"}</p><h1 className="titulo" style={{ marginTop: 12 }}>Cuentas y equipos</h1>
        <p className="suave" style={{ marginBottom: 0 }}>Cada cuenta trabaja con su propio equipo y solo ve sus clientes. Sus admins invitan a su gente y aprueban sus briefs.</p></div>
      {superadmin && <button ref={abrir} className="btn btn-primario" onClick={() => { setError(""); dialogo.current?.showModal(); }}>+ Nueva cuenta</button>}
    </div>
    <EstadoConsulta consulta={lista} vacio={!lista.datos?.length && "No perteneces a ninguna cuenta todavía."}>
      <section className="rejilla-clientes">{(lista.datos ?? []).map(c => <Link key={c.id} href={`/cuentas/${c.id}`} className="tarjeta-cliente"><article className="caja">
        <div className="caja-cab"><span className={`chip ${c.estado === "activa" ? "chip-tu" : ""}`}>{c.estado === "activa" ? "Activa" : "Suspendida"}</span><span className="rotulo">{c.principal ? "Cuenta principal" : rolDe(c.id) ? `Tu rol: ${ROLES_CUENTA[rolDe(c.id)!]}` : ""}</span></div>
        <div className="caja-cuerpo"><p className="h3" style={{ margin: 0, fontSize: 22 }}>{c.nombre}</p>
          <p className="ayuda" style={{ margin: 0 }}>{c.miembros_cuenta?.[0]?.count ?? 0} en el equipo · {c.clientes?.[0]?.count ?? 0} clientes{c.plan ? ` · ${c.plan}` : ""}</p></div>
      </article></Link>)}</section>
    </EstadoConsulta>
    {!acceso?.rol && <MiPerfil />}

    <dialog className="dialogo" ref={dialogo} aria-labelledby="titulo-cuenta" onClose={() => abrir.current?.focus()} style={{ width: "min(560px, calc(100% - 32px))" }}>
      <form onSubmit={crear}>
        <h2 className="h3" id="titulo-cuenta">Nueva cuenta</h2>
        <p className="ayuda">Para una persona que hace su propio contenido, una que se lo hace a otros, o un equipo completo.</p>
        <label className="campo"><span>Nombre de la cuenta</span><input autoFocus required maxLength={80} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></label>
        <label className="campo"><span>Plan</span><input maxLength={120} placeholder="Ej.: Mensual 997" value={f.plan} onChange={e => setF({ ...f, plan: e.target.value })} /></label>
        <label className="campo"><span>Correo de su admin</span><input type="email" maxLength={254} value={f.correo} onChange={e => setF({ ...f, correo: e.target.value })} /><span className="ayuda">Le llega una invitación. Después esa persona invita a su propio equipo.</span></label>
        {error && <p role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
        <div className="fila"><button className="btn btn-primario" disabled={ocupado}>{ocupado ? "Creando…" : "Crear cuenta"}</button><button type="button" className="btn btn-tenue" onClick={() => dialogo.current?.close()}>Cancelar</button></div>
      </form>
    </dialog>
  </main>;
}
