"use client";
import {useState} from "react";
import {supabase} from "@/lib/supabase/client";
import {ETAPAS,CONSCIENCIA,PILARES,type Etapa} from "@/lib/estrategia";
import type {Pieza} from "@/lib/tipos";
import {useAcceso} from "./Acceso";
import {permite} from "@/lib/permisos";
export function Clasificacion({ p }: { p: Pieza }) {
  const acceso=useAcceso(); const editar=permite(acceso?.rol??null,"editar");
  const [error,setError]=useState("");
  const [guardando, setGuardando] = useState(false);
  async function cambiar(campos: Partial<Pieza>) {
    setGuardando(true);
    try { const r=await supabase().from("piezas").update(campos).eq("id", p.id); setError(r.error ? r.error.message : ""); } catch { setError("No se pudo guardar el cambio."); }
    setGuardando(false);
  }
  const etapa = (p.etapa ?? "TOFU") as Etapa;
  return (
    <div className="caja">
      <div className="caja-cab"><h2 className="rotulo-fuerte">Estrategia</h2><span className="rotulo">{guardando ? "Guardando…" : "Se guarda solo"}</span></div>
      <div className="caja-cuerpo">{error && <p role="alert">{error}</p>}
        <label className="campo"><span className="rotulo">Etapa</span>
          <select disabled={!editar || guardando} value={p.etapa ?? ""} onChange={(e) => cambiar({ etapa: (e.target.value || null) as Etapa | null, tipo: null, consciencia: e.target.value ? ETAPAS[e.target.value as Etapa].consciencia[0] : null })}>
            <option value="">Sin etapa</option>{(Object.keys(ETAPAS) as Etapa[]).map((e) => <option key={e} value={e}>{e} · {ETAPAS[e].nombre}</option>)}
          </select>
        </label>
        {p.etapa && <>
          <label className="campo"><span className="rotulo">Nivel de consciencia</span>
            <select disabled={!editar || guardando} value={p.consciencia ?? ""} onChange={(e) => cambiar({ consciencia: Number(e.target.value) })}>
              {ETAPAS[etapa].consciencia.map((n) => <option key={n} value={n}>{n} · {CONSCIENCIA[n]}</option>)}
            </select>
          </label>
          <label className="campo"><span className="rotulo">Tipo de contenido</span>
            <select disabled={!editar || guardando} value={p.tipo ?? ""} onChange={(e) => cambiar({ tipo: e.target.value || null })}>
              <option value="">Sin tipo</option>{ETAPAS[etapa].tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </label>
          <p className="suave" style={{ margin: 0, fontSize: 13 }}>Objetivo: {ETAPAS[etapa].objetivo}. Se mide con: {ETAPAS[etapa].mide}.</p>
        </>}
        <label className="campo"><span className="rotulo">Pilar</span>
          <select disabled={!editar || guardando} value={p.pilar ?? ""} onChange={(e) => cambiar({ pilar: e.target.value || null })}><option value="">—</option>{PILARES.map((x) => <option key={x}>{x}</option>)}</select>
        </label>
      </div>
    </div>
  );
}
