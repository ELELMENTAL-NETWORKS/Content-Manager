// Biblioteca: catálogo de formatos de video y banco de ganchos (migración 0013, PLAN_ONBOARDING_MARCA.md §3 y §4).
// cuenta_id null = patrón global (lo cura la cuenta principal); con cuenta = privado de esa cuenta.
// Se guarda el patrón, nunca el video de otro: la fuente es solo una referencia.
import type { Etapa } from "@/lib/estrategia";
import type { CuentaAcceso } from "@/lib/permisos";

export type Referencia = { url: string; nota?: string };
export type Formato = {
  id: string; cuenta_id: string | null; slug: string; nombre: string; que_es: string; exige: string | null;
  etapas: Etapa[]; verticales_principal: string[]; verticales_apoyo: string[]; formato_edicion: FormatoEdicion | null;
  sin_cara: boolean; con_ia: boolean; hoja_grabacion: string | null; receta: string | null; reglas: string | null;
  referencias: Referencia[]; activo: boolean; orden: number; actualizado_at: string;
};
export type Gancho = {
  id: string; cuenta_id: string | null; patron: string; tipo: TipoGancho; verbal: string | null; texto_pantalla: string | null;
  visual: string | null; por_que: string | null; fuente_url: string | null; fuente_cuenta: string | null; fuente_fecha: string | null;
  fuente_metricas: string | null; etapa: Etapa | null; formato_id: string | null; verticales: string[]; estado: EstadoGancho; actualizado_at: string;
};

export type FormatoEdicion = "gancho" | "vsl" | "largo" | "medio" | "vlog";
export const FORMATOS_EDICION: Record<FormatoEdicion, string> = {
  gancho: "Clip corto (ritmo de gancho)", vsl: "Video de venta", largo: "Largo educativo", medio: "Medio (1 a 10 min, un tema)", vlog: "Vlog o experiencia",
};

export type TipoGancho = "curiosidad" | "contradiccion" | "cifra" | "error" | "pregunta" | "historia" | "lista" | "promesa" | "prueba-visual";
export const TIPOS_GANCHO: Record<TipoGancho, string> = {
  curiosidad: "Curiosidad", contradiccion: "Contradicción", cifra: "Cifra", error: "Error", pregunta: "Pregunta",
  historia: "Historia", lista: "Lista", promesa: "Promesa", "prueba-visual": "Prueba visual",
};

export type EstadoGancho = "observado" | "probado" | "ganador" | "descartado";
export const ESTADOS_GANCHO: Record<EstadoGancho, { nombre: string; ayuda: string }> = {
  observado: { nombre: "Observado", ayuda: "Viene de fuera; todavía no lo usamos." },
  probado: { nombre: "Probado", ayuda: "Ya lo usamos al menos una vez y tiene métricas nuestras." },
  ganador: { nombre: "Ganador", ayuda: "Supera la mediana de la cuenta en varios videos." },
  descartado: { nombre: "Descartado", ayuda: "No funcionó o ya no aplica." },
};

/** Quién cura lo global: el equipo (admin u operador) de la cuenta principal. Coincide con es_curador() en la base. */
export const esCurador = (cuentas: CuentaAcceso[] | undefined) => !!cuentas?.some(c => c.principal && c.estado === "activa");
/** Destinos donde la sesión puede crear: «global» si cura, y cada cuenta activa donde edita. */
export function destinos(cuentas: CuentaAcceso[] | undefined) {
  const lista: { id: string; nombre: string }[] = [];
  if (esCurador(cuentas)) lista.push({ id: "global", nombre: "Global · para todas las cuentas" });
  for (const c of cuentas ?? []) if (c.estado === "activa") lista.push({ id: c.id, nombre: `Solo ${c.nombre}` });
  return lista;
}
export const puedeEditar = (cuentaId: string | null, cuentas: CuentaAcceso[] | undefined) =>
  cuentaId === null ? esCurador(cuentas) : !!cuentas?.some(c => c.id === cuentaId && c.estado === "activa");

/** «url | nota» por línea → referencias; solo enlaces http(s). */
export function leerReferencias(texto: string): Referencia[] {
  return texto.split("\n").map(l => l.trim()).filter(Boolean).map(l => {
    const [url, ...resto] = l.split("|");
    return { url: url.trim(), nota: resto.join("|").trim() || undefined };
  }).filter(r => /^https?:\/\/\S+$/.test(r.url)).slice(0, 30);
}
export const escribirReferencias = (r: Referencia[]) => r.map(x => x.nota ? `${x.url} | ${x.nota}` : x.url).join("\n");
