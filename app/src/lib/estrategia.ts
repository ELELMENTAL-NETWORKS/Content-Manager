// Espejo de content-manager/ESTRATEGIA_ORGANICA.md. Si cambias uno, cambia el otro.
export type Etapa = "TOFU" | "MOFU" | "BOFU";

export const ETAPAS: Record<Etapa, {
  nombre: string; objetivo: string; consciencia: number[]; meta: number; mide: string;
  tipos: { id: string; nombre: string }[];
}> = {
  TOFU: {
    nombre: "Atraer", objetivo: "Alcance: vistas, alcance y seguidores", consciencia: [1], meta: 0.6,
    mide: "Vistas, alcance, seguidores, compartidos",
    tipos: [
      { id: "tip", nombre: "Tip" },
      { id: "herramienta-gratis", nombre: "Herramienta gratis" },
      { id: "tutorial", nombre: "Tutorial" },
      { id: "recurso", nombre: "Recurso" },
    ],
  },
  MOFU: {
    nombre: "Convertir en prospecto", objetivo: "Que vea su problema y que tú tienes la solución", consciencia: [2, 3], meta: 0.3,
    mide: "Guardados, comentarios, mensajes, registros",
    tipos: [
      { id: "problema-especifico", nombre: "Problema específico" },
      { id: "error-que-frena", nombre: "Error que frena" },
      { id: "consejo-para-resolver", nombre: "Consejo para resolver" },
      { id: "problema-y-mi-metodo", nombre: "Problema + mi método" },
      { id: "rompe-creencias", nombre: "Rompe creencias" },
    ],
  },
  BOFU: {
    nombre: "Vender", objetivo: "Ventas", consciencia: [4, 5], meta: 0.1,
    mide: "Mensajes con intención, registros, ventas",
    tipos: [
      { id: "como-funciona-programa", nombre: "Cómo funciona el programa" },
      { id: "producto-en-accion", nombre: "Producto en acción" },
      { id: "testimonio", nombre: "Testimonio" },
      { id: "caso-de-exito", nombre: "Caso de éxito" },
      { id: "antes-y-despues", nombre: "Antes y después" },
    ],
  },
};

export const CONSCIENCIA: Record<number, string> = {
  1: "Inconsciente",
  2: "Consciente del problema",
  3: "Consciente de la solución",
  4: "Consciente del producto",
  5: "Totalmente consciente",
};

export const PILARES = ["IA aplicada", "Negocios por dentro", "Capital con criterio"] as const;

export function nombreTipo(id?: string | null) {
  if (!id) return "";
  for (const e of Object.values(ETAPAS)) {
    const t = e.tipos.find((x) => x.id === id);
    if (t) return t.nombre;
  }
  return id;
}
