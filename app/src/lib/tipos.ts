import type { Etapa } from "./estrategia";

export type Estado =
  | "IDEA" | "IDEA_OK" | "GUION" | "GUION_OK" | "POR_GRABAR" | "CRUDO" | "PLAN" | "PLAN_OK"
  | "EN_EDICION" | "REVISION" | "CORTE_OK" | "COPY_OK" | "PROGRAMADO" | "PUBLICADO" | "MEDIDO" | "DESCARTADA";

export type Gancho = { id: string; texto: string; recomendado?: boolean };

export type Pieza = {
  id: string; titulo: string; estado: Estado; ruta: "A" | "B" | null; formato: string | null;
  pilar: string | null; segmento: string | null; etapa: Etapa | null; consciencia: number | null;
  tipo: string | null; redes: string[]; siguiente_paso: string | null; espera_a: string | null;
  guion_md: string | null; ganchos: Gancho[]; gancho_elegido: string | null; plan_md: string | null;
  copy_md: string | null; bruto_path: string | null; render_path: string | null; render_nube: string | null; salida_at: string | null;
  vetada: boolean; creada_at: string; actualizada_at: string;
};

export type Idea = {
  id: string; titulo: string; porque: string | null; fuente_url: string | null; pilar: string | null;
  formato: string | null; etapa: Etapa | null; consciencia: number | null; tipo: string | null;
  origen: string; estado: "propuesta" | "elegida" | "descartada"; pieza_id: string | null; creada_at: string;
};

export type Aprobacion = {
  id: string; pieza_id: string; puerta: string; decision: string; comentario: string | null;
  autor: string; creada_at: string;
};

export type Mensaje = { id: string; hilo_id: string; rol: "eric" | "asistente" | "sistema"; contenido: string; creada_at: string };
export type Hilo = { id: string; titulo: string; creada_at: string };

export type Evento = {
  id: number; trabajo_id: string | null; pieza_id: string | null; agente: string; tipo: string;
  mensaje: string; datos: Record<string, unknown> | null; creada_at: string;
};

export type Trabajo = {
  id: string; tipo: string; pieza_id: string | null; hilo_id: string | null; payload: Record<string, unknown>;
  estado: "pendiente" | "en_curso" | "hecho" | "error"; creada_at: string; iniciada_at: string | null; terminada_at: string | null;
};

export type Publicacion = {
  id: string; pieza_id: string; red: string; url: string | null; programada_at: string | null;
  publicada_at: string | null; estado: string; creada_at: string;
  texto: string | null; externo_id: string | null; error: string | null; intentos: number; opciones?: Record<string, unknown> | null;
};

export type Metrica = {
  id: string; publicacion_id: string; ventana: "48h" | "7d" | "30d"; vistas: number | null; alcance: number | null;
  me_gusta: number | null; comentarios: number | null; guardados: number | null; compartidos: number | null;
  seguidores: number | null; retencion_pct: number | null; clics: number | null; mensajes: number | null;
  registros: number | null; registrada_at: string;
};

// Grupos del tablero (15 estados → 6 columnas)
export const COLUMNAS: { nombre: string; estados: Estado[] }[] = [
  { nombre: "Idea", estados: ["IDEA", "IDEA_OK"] },
  { nombre: "Guion", estados: ["GUION", "GUION_OK"] },
  { nombre: "Por grabar", estados: ["POR_GRABAR", "CRUDO"] },
  { nombre: "Edición", estados: ["PLAN", "PLAN_OK", "EN_EDICION"] },
  { nombre: "Listo para salir", estados: ["REVISION", "CORTE_OK", "COPY_OK", "PROGRAMADO"] },
  { nombre: "Publicado", estados: ["PUBLICADO", "MEDIDO"] },
];

// Puertas que decide Eric (WORKFLOW.md §4)
export function esperaAEric(p: Pieza) {
  return p.estado === "IDEA" || p.estado === "GUION" || esperaCorteDeEric(p);
}

/** Capital con criterio: Eric aprueba también el corte (riesgo legal en inversión). Decidido 2026-12-08. */
export const PILAR_CORTE_MANUAL = "Capital con criterio";
export function esperaCorteDeEric(p: Pieza) {
  return p.estado === "REVISION" && p.pilar === PILAR_CORTE_MANUAL && !p.vetada;
}

export type CampanaDM = {
  id: string; nombre: string; palabra: string; red: "IG" | "FB" | "TikTok" | "YT"; pieza_id: string | null;
  recurso_tipo: string; recurso_nombre: string | null; recurso_url: string | null; respuesta_publica: string[];
  mensaje_dm: string; pedir_seguir: boolean; seguimiento_dm: string | null;
  estado: "borrador" | "lista" | "activa" | "pausada" | "terminada"; proveedor: "ninguno" | "manychat" | "meta_api";
  proveedor_ref: string | null; inicia_at: string | null; termina_at: string | null; creada_at: string;
};

export type Conexion = {
  id: string; nombre: string; estado: "pendiente" | "en_proceso" | "conectada" | "error" | "no_aplica";
  para_que: string | null; notas: string | null; actualizada_at: string;
};

export type SubidaNube = {
  id: string; clave: string; nombre: string; bytes: number | null; pieza_id: string; nueva: boolean;
  titulo: string | null; estado: "subiendo" | "en_nube" | "bajando" | "en_pc" | "error"; error: string | null;
  ruta_local: string | null; creada_at: string; bajada_at: string | null;
};
