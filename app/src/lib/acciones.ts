"use client";
import { supabase } from "./supabase/client";
import { encolar } from "./datos";
import type { Idea, Pieza } from "./tipos";

const sb = () => supabase();

function slug(t: string) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 5).join("-") || "pieza";
}
export function nuevoId(titulo: string) {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  return `${hoy}_${slug(titulo)}`;
}

async function registrar(pieza_id: string, puerta: string, decision: string, comentario?: string) {
  const r = await sb().from("aprobaciones").insert({ pieza_id, puerta, decision, comentario: comentario || null });
  if (r.error) throw new Error(r.error.message);
}

/** IDEA_OK: la idea se vuelve pieza y el guionista arranca. */
export async function elegirIdea(idea: Idea) {
  const id = nuevoId(idea.titulo);
  const p = await sb().from("piezas").insert({
    id, titulo: idea.titulo, estado: "IDEA_OK", ruta: "A", formato: idea.formato, pilar: idea.pilar,
    etapa: idea.etapa, consciencia: idea.consciencia, tipo: idea.tipo,
    siguiente_paso: "El guionista escribe el guion", espera_a: "guionista",
  });
  if (p.error) throw new Error(p.error.message);
  await sb().from("ideas").update({ estado: "elegida", pieza_id: id }).eq("id", idea.id);
  await registrar(id, "IDEA_OK", "aprobado");
  await encolar("avanzar", { pieza_id: id, payload: { puerta: "IDEA_OK", idea_id: idea.id } });
  return id;
}

export async function descartarIdea(idea: Idea) {
  const r = await sb().from("ideas").update({ estado: "descartada" }).eq("id", idea.id);
  if (r.error) throw new Error(r.error.message);
}

/** Pieza que ya existía en IDEA (creada desde archivos o el chat). */
export async function aprobarIdeaPieza(p: Pieza) {
  await sb().from("piezas").update({ estado: "IDEA_OK", siguiente_paso: "El guionista escribe el guion", espera_a: "guionista" }).eq("id", p.id);
  await registrar(p.id, "IDEA_OK", "aprobado");
  await encolar("avanzar", { pieza_id: p.id, payload: { puerta: "IDEA_OK" } });
}

/** GUION_OK con el gancho elegido. */
export async function aprobarGuion(p: Pieza, gancho: string | null) {
  const r = await sb().from("piezas").update({
    estado: "GUION_OK", gancho_elegido: gancho, siguiente_paso: "Graba y sube el bruto en «Subir»", espera_a: "Eric",
  }).eq("id", p.id);
  if (r.error) throw new Error(r.error.message);
  await registrar(p.id, "GUION_OK", "aprobado", gancho ? `Gancho ${gancho}` : undefined);
  await encolar("avanzar", { pieza_id: p.id, payload: { puerta: "GUION_OK", gancho } });
}

/** Pedir cambios en idea o guion: vuelve al agente con el texto literal de Eric. */
export async function pedirCambios(p: Pieza, comentario: string) {
  await registrar(p.id, p.estado === "IDEA" ? "IDEA_OK" : "GUION_OK", "cambios", comentario);
  await sb().from("piezas").update({ siguiente_paso: "El agente corrige con tus comentarios", espera_a: "guionista" }).eq("id", p.id);
  await encolar("avanzar", { pieza_id: p.id, payload: { cambios: comentario } });
}

export async function vetar(p: Pieza, motivo: string) {
  await sb().from("piezas").update({ vetada: true, estado: "REVISION", siguiente_paso: "Vetada: el editor revisa tu nota", espera_a: "editor-video" }).eq("id", p.id);
  await registrar(p.id, "VETO", "veto", motivo);
  await encolar("avanzar", { pieza_id: p.id, payload: { veto: motivo } });
}

export async function reanudar(p: Pieza) {
  await sb().from("piezas").update({ vetada: false }).eq("id", p.id);
  await registrar(p.id, "VETO", "reanudar");
  await encolar("avanzar", { pieza_id: p.id, payload: { reanudar: true } });
}

export async function notaTramo(p: Pieza, tramo: string, texto: string) {
  const r = await sb().from("notas_tramo").insert({ pieza_id: p.id, tramo, texto });
  if (r.error) throw new Error(r.error.message);
  await encolar("avanzar", { pieza_id: p.id, payload: { nota_tramo: { tramo, texto } } });
}

/** CORTE_OK manual (solo piezas de Capital con criterio). */
export async function aprobarCorte(p: Pieza) {
  const r = await sb().from("piezas").update({ estado: "CORTE_OK", siguiente_paso: "Copy y programación (automático)", espera_a: "copy-publicacion" }).eq("id", p.id);
  if (r.error) throw new Error(r.error.message);
  await registrar(p.id, "CORTE_OK", "aprobado");
  await encolar("avanzar", { pieza_id: p.id, payload: { puerta: "CORTE_OK" } });
}

export async function pedirCambiosCorte(p: Pieza, comentario: string) {
  await registrar(p.id, "CORTE_OK", "cambios", comentario);
  await sb().from("piezas").update({ siguiente_paso: "El editor corrige con tus notas", espera_a: "editor-video" }).eq("id", p.id);
  await encolar("avanzar", { pieza_id: p.id, payload: { cambios_corte: comentario } });
}

/** Descarta la pieza: sale de las listas y se cancelan sus trabajos pendientes.
 *  El estado previo queda en la decisión ([ESTADO] motivo) para poder recuperarla. */
export async function descartarPieza(p: Pieza, motivo: string) {
  const r = await sb().from("piezas").update({ estado: "DESCARTADA", siguiente_paso: `Descartada: ${motivo}`, espera_a: null }).eq("id", p.id);
  if (r.error) throw new Error(r.error.message);
  await registrar(p.id, "DESCARTE", "veto", `[${p.estado}] ${motivo}`);
  await sb().from("trabajos").update({ estado: "error", resultado: { cancelado: "pieza descartada" }, terminada_at: new Date().toISOString() })
    .eq("pieza_id", p.id).eq("estado", "pendiente");
}

/** Recupera una pieza descartada al estado que tenía antes. */
export async function recuperarPieza(p: Pieza) {
  const { data } = await sb().from("aprobaciones").select("comentario").eq("pieza_id", p.id).eq("puerta", "DESCARTE")
    .order("creada_at", { ascending: false }).limit(1);
  const previo = data?.[0]?.comentario?.match(/^\[([A-Z_]+)\]/)?.[1] ?? "IDEA";
  const r = await sb().from("piezas").update({ estado: previo, siguiente_paso: "Recuperada: revisa el siguiente paso", espera_a: "Eric" }).eq("id", p.id);
  if (r.error) throw new Error(r.error.message);
  await registrar(p.id, "RECUPERAR", "reanudar", `Vuelve a ${previo}`);
  return previo;
}
