// Brief de cliente: secciones, preguntas, pasos de onboarding y exportación a Markdown.
// Las claves se guardan en briefs.respuestas (jsonb). Cambiar una clave pierde la respuesta guardada: agrega claves nuevas, no renombres.
// Las secciones "estilo", "recursos", "grabacion" y "limites" alimentan la ficha de estilo (marcas/_plantilla/ESTILO.md).

export type TipoCampo = "texto" | "largo" | "opcion" | "multi" | "url";
export type Campo = { clave: string; etiqueta: string; tipo: TipoCampo; ayuda?: string; ejemplo?: string; opciones?: string[]; requerido?: boolean };
export type Seccion = { id: string; titulo: string; intro: string; campos: Campo[]; estilo?: string };
export type Respuestas = Record<string, string | string[]>;

export type TipoCliente = "empresa" | "marca_personal" | "freelancer" | "creador";
export type EstadoCliente = "prospecto" | "onboarding" | "activo" | "pausado" | "baja";
export type EstadoBrief = "borrador" | "enviado" | "aprobado";
export type PasoHecho = { hecho: boolean; at: string; por: string };
export type Cliente = {
  id: string; cuenta_id: string; nombre: string; slug: string; tipo: TipoCliente; estado: EstadoCliente;
  contacto_nombre: string | null; contacto_correo: string | null; contacto_telefono: string | null; plan: string | null; notas: string | null;
  onboarding: Record<string, PasoHecho>; creado_at: string; actualizado_at: string;
};
export type Brief = {
  cliente_id: string; respuestas: Respuestas; estado: EstadoBrief; enviado_at: string | null; aprobado_at: string | null;
  actualizado_origen: "equipo" | "cliente"; actualizado_at: string;
};
export type EnlaceCliente = { id: string; cliente_id: string; estado: "activo" | "revocado"; vence_at: string; usos: number; ultimo_uso_at: string | null; creado_at: string };

export const TIPOS_CLIENTE: Record<TipoCliente, string> = { empresa: "Empresa", marca_personal: "Marca personal", freelancer: "Freelancer", creador: "Creador de contenido" };

// Paquetes que vende Capital Morgan (cuenta principal). Precios por definir: aquí solo nombre y alcance.
// Las demás cuentas escriben el plan que ellas le venden a su cliente.
export const PLANES_CAPITAL: { valor: string; detalle: string }[] = [
  { valor: "Content Manager", detalle: "Edición de video: videos editados con el estilo de la marca, listos para publicar." },
  { valor: "Content Strategy", detalle: "Estrategia de contenido orgánico para vender, además de la edición." },
  { valor: "Interno · marca propia", detalle: "Contenido de la propia cuenta; no compra un paquete." },
];
export const ESTADOS_CLIENTE: Record<EstadoCliente, string> = { prospecto: "Prospecto", onboarding: "En onboarding", activo: "Activo", pausado: "Pausado", baja: "Baja" };
export const ESTADOS_BRIEF: Record<EstadoBrief, string> = { borrador: "Borrador", enviado: "Enviado por el cliente", aprobado: "Aprobado" };

const SI_NO = ["Sí", "Algunos", "No"];

export const SECCIONES: Seccion[] = [
  { id: "negocio", titulo: "Tu negocio", intro: "Lo básico para entender qué vendes y a quién.", campos: [
    { clave: "negocio_nombre", etiqueta: "Nombre comercial o de la marca", tipo: "texto", requerido: true },
    { clave: "negocio_que", etiqueta: "¿Qué vendes?", tipo: "largo", requerido: true, ayuda: "Productos o servicios principales, en tus palabras." },
    { clave: "negocio_precio", etiqueta: "Precio o ticket promedio", tipo: "texto", ejemplo: "MXN 2,500 por servicio" },
    { clave: "negocio_ubicacion", etiqueta: "¿Dónde vendes?", tipo: "texto", ejemplo: "Monterrey y en línea a todo México" },
    { clave: "negocio_web", etiqueta: "Sitio web", tipo: "url" },
    { clave: "negocio_historia", etiqueta: "¿Cómo empezó?", tipo: "largo", ayuda: "Una historia corta y real que podamos contar en video." },
  ] },
  { id: "objetivos", titulo: "Objetivos", intro: "Qué tiene que lograr el contenido.", campos: [
    { clave: "obj_principal", etiqueta: "Objetivo principal", tipo: "opcion", requerido: true, opciones: ["Darme a conocer", "Conseguir prospectos", "Vender", "Construir autoridad", "Crear comunidad"] },
    { clave: "obj_meta", etiqueta: "¿Qué tendría que pasar en 90 días para decir que funcionó?", tipo: "largo" },
    { clave: "obj_cta", etiqueta: "¿Qué queremos que haga quien ve el video?", tipo: "opcion", opciones: ["Enviar mensaje directo", "Escribir por WhatsApp", "Agendar una llamada", "Visitar el sitio web", "Comprar en línea", "Seguir la cuenta"] },
    { clave: "obj_cta_link", etiqueta: "Enlace de ese llamado a la acción", tipo: "url" },
    { clave: "obj_frecuencia", etiqueta: "Videos por semana", tipo: "opcion", opciones: ["1", "2", "3", "5", "Diario"] },
  ] },
  { id: "audiencia", titulo: "Tu cliente ideal", intro: "Mientras más concreto, mejores ganchos y guiones.", campos: [
    { clave: "aud_quien", etiqueta: "¿Quién es?", tipo: "largo", requerido: true, ayuda: "Edad, ocupación, situación, dónde vive." },
    { clave: "aud_dolor", etiqueta: "¿Qué problema le quita el sueño?", tipo: "largo", requerido: true },
    { clave: "aud_deseo", etiqueta: "¿Qué quiere lograr?", tipo: "largo" },
    { clave: "aud_objeciones", etiqueta: "¿Qué dudas tiene antes de comprarte?", tipo: "largo" },
    { clave: "aud_frases", etiqueta: "Frases textuales que dicen tus clientes", tipo: "largo", ayuda: "Tal como las dicen en mensajes o llamadas." },
  ] },
  { id: "diferencia", titulo: "Por qué tú", intro: "Lo que te hace distinto. Solo publicamos datos que puedas respaldar.", campos: [
    { clave: "dif_porque", etiqueta: "¿Por qué te eligen a ti y no a otro?", tipo: "largo", requerido: true },
    { clave: "dif_resultados", etiqueta: "Resultados o casos reales", tipo: "largo", ayuda: "Con permiso para compartirlos. No inventamos cifras." },
    { clave: "dif_competencia", etiqueta: "Competidores o cuentas de tu sector que sigues", tipo: "largo" },
  ] },
  { id: "voz", titulo: "Voz y personalidad", intro: "Cómo hablas para que los guiones suenen a ti.", campos: [
    { clave: "voz_tono", etiqueta: "Tono", tipo: "multi", opciones: ["Cercano", "Experto", "Divertido", "Directo", "Inspirador", "Elegante", "Rebelde"] },
    { clave: "voz_trato", etiqueta: "¿Tú o usted?", tipo: "opcion", opciones: ["Tú", "Usted", "Depende del tema"] },
    { clave: "voz_quien", etiqueta: "¿Quién sale a cámara?", tipo: "texto", requerido: true, ejemplo: "La fundadora, Ana" },
    { clave: "voz_si", etiqueta: "Palabras o expresiones tuyas", tipo: "largo" },
    { clave: "voz_no", etiqueta: "Palabras que nunca usarías", tipo: "largo" },
  ] },
  { id: "marca", titulo: "Identidad visual", intro: "Para que los gráficos respeten tu marca.", estilo: "ESTILO §3 Look", campos: [
    { clave: "marca_colores", etiqueta: "Colores de marca", tipo: "texto", ayuda: "En código hex si los tienes.", ejemplo: "#1E1E1E, #FA1F1F" },
    { clave: "marca_tipos", etiqueta: "Tipografías", tipo: "texto" },
    { clave: "marca_logo", etiqueta: "¿Tienes logo?", tipo: "opcion", opciones: ["Sí, en vector (SVG o PDF)", "Sí, solo PNG o JPG", "No tengo"] },
    { clave: "marca_manual", etiqueta: "Manual de marca o carpeta con el logo", tipo: "url" },
  ] },
  { id: "redes", titulo: "Redes", intro: "Solo usuarios o enlaces. Nunca compartas contraseñas en este formulario: las conexiones se hacen aparte y de forma segura.", campos: [
    { clave: "red_prioridad", etiqueta: "Redes donde quieres publicar", tipo: "multi", requerido: true, opciones: ["Instagram", "TikTok", "YouTube Shorts", "YouTube largo", "LinkedIn", "Facebook"] },
    { clave: "red_instagram", etiqueta: "Instagram", tipo: "texto", ejemplo: "@tumarca" },
    { clave: "red_tiktok", etiqueta: "TikTok", tipo: "texto" },
    { clave: "red_youtube", etiqueta: "YouTube", tipo: "texto" },
    { clave: "red_linkedin", etiqueta: "LinkedIn", tipo: "texto" },
    { clave: "red_facebook", etiqueta: "Facebook", tipo: "texto" },
  ] },
  { id: "estilo", titulo: "Estilo de edición", intro: "Así arrancamos tu ficha de estilo. Después te mandamos un video de muestra para aprobarla.", estilo: "ESTILO §1 Referencias, §2 Intensidad, §3 Look", campos: [
    { clave: "est_referencias", etiqueta: "3 a 5 videos que te gusten", tipo: "largo", requerido: true, ayuda: "Un enlace por línea y qué te gusta de cada uno (ritmo, textos, colores, transiciones…)." },
    { clave: "est_intensidad", etiqueta: "Ritmo de edición", tipo: "opcion", opciones: ["Sobrio y pausado", "Medio", "Dinámico y energético"] },
    { clave: "est_subtitulos", etiqueta: "Subtítulos", tipo: "opcion", opciones: ["Frase completa", "Palabra por palabra con énfasis", "Sin subtítulos"] },
    { clave: "est_musica", etiqueta: "Música", tipo: "largo", ayuda: "Qué estilo sí y cuál no." },
    { clave: "est_no", etiqueta: "Lo que NO quieres ver en tus videos", tipo: "largo" },
  ] },
  { id: "recursos", titulo: "Recursos que ya tienes", intro: "Material real de tu marca: hace que los videos se vean propios.", estilo: "ESTILO §4 Recursos", campos: [
    { clave: "rec_fotos", etiqueta: "Fotos tuyas o del equipo", tipo: "opcion", opciones: SI_NO },
    { clave: "rec_broll", etiqueta: "Video de apoyo propio (local, producto, proceso)", tipo: "opcion", opciones: SI_NO },
    { clave: "rec_capturas", etiqueta: "Capturas o grabaciones de pantalla de tu producto", tipo: "opcion", opciones: [...SI_NO, "No aplica"] },
    { clave: "rec_carpeta", etiqueta: "Carpeta compartida con todo", tipo: "url", ayuda: "Google Drive, Dropbox u otra." },
  ] },
  { id: "grabacion", titulo: "Grabación", intro: "Para planear tomas que puedas hacer de verdad.", estilo: "ESTILO §5 Grabación", campos: [
    { clave: "gra_donde", etiqueta: "¿Dónde grabas?", tipo: "largo", ayuda: "Lugar, fondo y luz." },
    { clave: "gra_equipo", etiqueta: "¿Con qué grabas?", tipo: "opcion", opciones: ["Celular", "Cámara", "Ambos"] },
    { clave: "gra_tiempo", etiqueta: "Tiempo para grabar por semana", tipo: "opcion", opciones: ["Menos de 1 hora", "1 a 2 horas", "3 horas o más"] },
    { clave: "gra_angulos", etiqueta: "Tomas o ángulos que te gustan o no", tipo: "largo" },
  ] },
  { id: "limites", titulo: "Límites y aprobaciones", intro: "Lo que nunca debe salir y cómo trabajamos juntos.", estilo: "ESTILO §6 Nunca", campos: [
    { clave: "lim_temas", etiqueta: "Temas prohibidos o delicados", tipo: "largo" },
    { clave: "lim_legal", etiqueta: "Reglas de tu sector", tipo: "largo", ayuda: "Ej.: finanzas, salud o legal. Qué no se puede prometer." },
    { clave: "lim_aprueba", etiqueta: "¿Quién aprueba los videos y en cuánto tiempo responde?", tipo: "texto", requerido: true },
    { clave: "lim_contacto", etiqueta: "Mejor canal para avisos rápidos", tipo: "texto", ejemplo: "WhatsApp de Ana" },
  ] },
];

export const CAMPOS = SECCIONES.flatMap(s => s.campos);

// Mismos pasos que la función marcar_paso_onboarding (0008).
// etapa: dónde cae en el roadmap · quien: quién lo mueve · cliente: cómo se le explica al cliente en su enlace.
export type EtapaOnboarding = "arranque" | "conocerte" | "estilo" | "producir";
export type QuienPaso = "equipo" | "cliente" | "juntos";
export type PasoOnboarding = { id: string; nombre: string; guia: string; etapa: EtapaOnboarding; quien: QuienPaso; cliente: string };
export const ETAPAS_ONBOARDING: { id: EtapaOnboarding; nombre: string; lema: string }[] = [
  { id: "arranque", nombre: "Arranque", lema: "Acordamos cómo vamos a trabajar." },
  { id: "conocerte", nombre: "Conocerte", lema: "Entendemos tu marca, tu audiencia y tus redes." },
  { id: "estilo", nombre: "Tu estilo", lema: "Definimos cómo se ven y se sienten tus videos." },
  { id: "producir", nombre: "A producir", lema: "Planeamos el mes y sale tu primer video." },
];
export const PASOS_ONBOARDING: PasoOnboarding[] = [
  { id: "contrato", nombre: "Contrato y pago", etapa: "arranque", quien: "juntos", guia: "Propuesta aceptada, contrato firmado y primer pago recibido.", cliente: "Formalizamos el trabajo y recibimos tu primer pago." },
  { id: "kickoff", nombre: "Llamada de arranque", etapa: "arranque", quien: "juntos", guia: "Presentación del equipo, cómo trabajamos, puertas de aprobación y tiempos.", cliente: "Te presentamos al equipo, cómo trabajamos, cuándo apruebas y los tiempos de entrega." },
  { id: "brief", nombre: "Brief recibido", etapa: "conocerte", quien: "cliente", guia: "Comparte el enlace del brief. Se marca solo cuando el cliente lo envía.", cliente: "Nos cuentas de tu marca en este brief. Se marca solo cuando lo envías." },
  { id: "accesos", nombre: "Redes vinculadas", etapa: "conocerte", quien: "juntos", guia: "Conexión segura a cada red (nunca contraseñas por chat ni en el brief).", cliente: "Conectamos tus redes de forma segura. Nunca te pediremos contraseñas por chat." },
  { id: "recursos", nombre: "Recursos reunidos", etapa: "estilo", quien: "juntos", guia: "Logo, fotos, b-roll y carpeta compartida en marcas/<slug>/.", cliente: "Reunimos tu logo, tus fotos y el material con el que vamos a editar." },
  { id: "estilo", nombre: "Ficha de estilo", etapa: "estilo", quien: "equipo", guia: "Exporta el brief y pide al director creativo marcas/<slug>/ESTILO.md.", cliente: "Con tus referencias definimos tu estilo de edición: ritmo, textos, colores y sonido." },
  { id: "muestra", nombre: "Reel de muestra aprobado", etapa: "estilo", quien: "juntos", guia: "Un video real del cliente editado con la ficha; el cliente lo aprueba.", cliente: "Editamos un video tuyo con ese estilo y tú lo apruebas o nos pides ajustes." },
  { id: "calendario", nombre: "Calendario del primer mes", etapa: "producir", quien: "juntos", guia: "Ideas y fechas acordadas según la frecuencia del brief.", cliente: "Acordamos las ideas y las fechas de tu primer mes." },
  { id: "primer_video", nombre: "Primer video publicado", etapa: "producir", quien: "equipo", guia: "Fin del onboarding: el cliente pasa a Activo.", cliente: "¡Sale tu primer video! Desde aquí trabajamos al ritmo de tu calendario." },
];

export function vacio(v: string | string[] | undefined) {
  return v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");
}

export function avance(r: Respuestas) {
  const requeridos = CAMPOS.filter(c => c.requerido);
  const faltan = requeridos.filter(c => vacio(r[c.clave]));
  return { respondidas: CAMPOS.filter(c => !vacio(r[c.clave])).length, total: CAMPOS.length, faltan, completo: faltan.length === 0 };
}

/** Quita claves desconocidas y espacios sobrantes antes de guardar. */
export function limpiar(r: Respuestas): Respuestas {
  const salida: Respuestas = {};
  for (const c of CAMPOS) {
    const v = r[c.clave];
    if (vacio(v)) continue;
    salida[c.clave] = Array.isArray(v) ? v.filter(x => c.opciones?.includes(x)) : v!.slice(0, 5000);
  }
  return salida;
}

export function slugDe(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}

/** Brief en Markdown para el director creativo (ficha de estilo) y el resto de agentes. */
export function briefMarkdown(c: Pick<Cliente, "nombre" | "slug" | "tipo">, b: Pick<Brief, "respuestas" | "estado" | "actualizado_at">) {
  const linea = (v: string | string[] | undefined) => vacio(v) ? "_[PENDIENTE — no inventar]_" : Array.isArray(v) ? v.join(", ") : v!.includes("\n") ? "\n\n" + v!.trim() : v!.trim();
  const partes = [
    `# Brief · ${c.nombre}`,
    "",
    `- **Marca (slug):** \`${c.slug}\` → \`content-manager/marcas/${c.slug}/\``,
    `- **Tipo:** ${TIPOS_CLIENTE[c.tipo]}`,
    `- **Estado del brief:** ${ESTADOS_BRIEF[b.estado]} · actualizado ${b.actualizado_at.slice(0, 10)}`,
    "",
    `> Para \`director-creativo\`: las secciones marcadas con «ESTILO» alimentan \`marcas/${c.slug}/ESTILO.md\` (plantilla \`marcas/_plantilla/ESTILO.md\`). Lo pendiente no se inventa: se pregunta.`,
  ];
  for (const s of SECCIONES) {
    partes.push("", `## ${s.titulo}${s.estilo ? ` · ${s.estilo}` : ""}`, "");
    for (const campo of s.campos) partes.push(`- **${campo.etiqueta}:** ${linea(b.respuestas[campo.clave])}`);
  }
  return partes.join("\n") + "\n";
}
