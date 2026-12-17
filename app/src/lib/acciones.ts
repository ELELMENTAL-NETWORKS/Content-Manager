"use client";
import { supabase } from "./supabase/client";
import type { Idea, Pieza } from "./tipos";
/** Estado, auditoría y cola se guardan en una única transacción. */
async function decidir(accion: string, pieza: string | null, datos: Record<string, unknown> = {}) {
  const r = await supabase().rpc("accion_editorial", { p_accion: accion, p_pieza: pieza, p_datos: datos });
  if (r.error) throw new Error(["PGRST202", "42883"].includes(r.error.code) ? "La actualización de permisos está pendiente de activar." : r.error.message);
  return r.data as string;
}
export const elegirIdea = (idea: Idea) => decidir("elegir_idea", null, { idea: idea.id });
export async function descartarIdea(idea: Idea) { const r = await supabase().from("ideas").update({ estado: "descartada" }).eq("id", idea.id).eq("estado", "propuesta"); if (r.error) throw r.error; }
export const aprobarIdeaPieza = (p: Pieza) => decidir("aprobar_idea", p.id);
export const aprobarGuion = (p: Pieza, gancho: string | null) => decidir("aprobar_guion", p.id, { gancho });
export const pedirCambios = (p: Pieza, comentario: string) => decidir("cambios", p.id, { comentario });
export const vetar = (p: Pieza, comentario: string) => decidir("veto", p.id, { comentario });
export const reanudar = (p: Pieza) => decidir("reanudar", p.id);
export const notaTramo = (p: Pieza, tramo: string, comentario: string) => decidir("nota", p.id, { tramo, comentario });
export const aprobarCorte = (p: Pieza) => decidir("aprobar_corte", p.id);
export const pedirCambiosCorte = (p: Pieza, comentario: string) => decidir("cambios_corte", p.id, { comentario });
export const descartarPieza = (p: Pieza, comentario: string) => decidir("descartar", p.id, { comentario });
export const recuperarPieza = (p: Pieza) => decidir("recuperar", p.id);
