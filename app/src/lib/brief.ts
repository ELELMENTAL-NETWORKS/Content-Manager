// Brief de cliente: secciones, preguntas, pasos de onboarding y exportación a Markdown.
// Las claves se guardan en briefs.respuestas (jsonb). Cambiar una clave pierde la respuesta guardada: agrega claves nuevas, no renombres.
// Brief corto (PLAN_ONBOARDING_MARCA.md §6, Eric 2026-12-23): solo se pregunta lo que únicamente el cliente sabe.
// Voz, pilares, formatos, ganchos y estilo los propone director-creativo; las preguntas viejas viven en secciones `opcional`.
// Las secciones marcadas con `estilo` alimentan la ficha de estilo (marcas/_plantilla/ESTILO.md).

export type TipoCampo = "texto" | "largo" | "opcion" | "multi" | "url";
export type Campo = { clave: string; etiqueta: string; tipo: TipoCampo; ayuda?: string; ejemplo?: string; opciones?: string[]; requerido?: boolean };
export type Seccion = { id: string; titulo: string; intro: string; campos: Campo[]; estilo?: string; opcional?: boolean };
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

// TipoCliente dice a quién le facturamos; la vertical (respuesta «vertical» del brief) dice qué contenido le hacemos.
export const TIPOS_CLIENTE: Record<TipoCliente, string> = { empresa: "Empresa", marca_personal: "Marca personal", freelancer: "Freelancer", creador: "Creador de contenido" };
export const VERTICALES = ["Influencer", "Marca personal", "Servicios", "Inmobiliario", "Turismo", "Hospitalidad", "Consumo", "Infoproductor"];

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
  // ── Brief esencial: unos 10 minutos ──
  { id: "marca", titulo: "Tu marca", intro: "Lo básico para entender qué vendes y a quién.", campos: [
    { clave: "negocio_nombre", etiqueta: "Nombre de la marca", tipo: "texto", requerido: true },
    { clave: "vertical", etiqueta: "¿Qué tipo de proyecto es?", tipo: "opcion", requerido: true, opciones: VERTICALES },
    { clave: "negocio_que", etiqueta: "¿Qué vendes, a quién y a qué precio aproximado?", tipo: "largo", requerido: true, ayuda: "En tus palabras, como se lo contarías a un amigo.", ejemplo: "Consultoría de IA para dueños de pymes, desde MXN 5,000 al mes" },
    { clave: "negocio_web", etiqueta: "Sitio web", tipo: "url" },
  ] },
  { id: "meta", titulo: "Lo que quieres lograr", intro: "Hacia dónde apuntamos los primeros 90 días.", campos: [
    { clave: "obj_meta", etiqueta: "¿Qué quieres que pase en 90 días?", tipo: "largo", requerido: true, ayuda: "Si tienes un número en mente (seguidores, mensajes, ventas), escríbelo. Si no, con la idea basta." },
  ] },
  { id: "clientes", titulo: "Tus clientes", intro: "Lo que ya te funciona al vender: de aquí salen los mejores ganchos.", campos: [
    { clave: "aud_objeciones", etiqueta: "¿Qué te preguntan o qué dudas tienen tus clientes antes de comprarte?", tipo: "largo", requerido: true, ayuda: "Tal como te lo dicen por WhatsApp o en persona." },
    { clave: "dif_porque", etiqueta: "¿Por qué te eligen a ti? ¿Tienes resultados o clientes que lo prueben?", tipo: "largo", requerido: true, ayuda: "Solo publicamos lo que puedas respaldar. No inventamos cifras." },
  ] },
  { id: "canales", titulo: "Redes y grabación", intro: "Solo usuarios o enlaces. Nunca compartas contraseñas aquí: las redes se conectan aparte y de forma segura.", campos: [
    { clave: "red_prioridad", etiqueta: "Redes donde quieres publicar", tipo: "multi", requerido: true, opciones: ["Instagram", "TikTok", "YouTube Shorts", "YouTube largo", "LinkedIn", "Facebook"] },
    { clave: "red_instagram", etiqueta: "Instagram", tipo: "texto", ejemplo: "@tumarca" },
    { clave: "red_tiktok", etiqueta: "TikTok", tipo: "texto" },
    { clave: "red_youtube", etiqueta: "YouTube", tipo: "texto" },
    { clave: "voz_quien", etiqueta: "¿Quién sale a cámara?", tipo: "texto", requerido: true, ejemplo: "La fundadora, Ana · o nadie: solo producto o lugar" },
    { clave: "gra_tiempo", etiqueta: "Tiempo para grabar por semana", tipo: "opcion", opciones: ["Menos de 1 hora", "1 a 2 horas", "3 horas o más"] },
  ] },
  { id: "limites", titulo: "Límites y aprobación", intro: "Lo que nunca debe salir y cómo trabajamos juntos.", estilo: "ESTILO §6 Nunca", campos: [
    { clave: "lim_temas", etiqueta: "¿Qué nunca debe salir?", tipo: "largo", requerido: true, ayuda: "Temas, promesas o reglas de tu sector (por ejemplo, en finanzas o salud)." },
    { clave: "lim_aprueba", etiqueta: "¿Quién aprueba los contenidos y en cuánto tiempo responde?", tipo: "texto", requerido: true },
    { clave: "lim_contacto", etiqueta: "Mejor canal para avisos rápidos", tipo: "texto", ejemplo: "WhatsApp de Ana" },
  ] },
  { id: "material", titulo: "Tu branding y tu material", intro: "Con esto tus videos, gráficos y stories salen con tus colores y tu estilo. Si no tienes algo, no pasa nada: lo proponemos nosotros.", estilo: "ESTILO §1 Referencias, §3 Look, §4 Recursos", campos: [
    { clave: "marca_manual", etiqueta: "Carpeta con tu branding", tipo: "url", ayuda: "Logo (de preferencia SVG o PNG sin fondo), manual de marca, tipografías. Google Drive, Dropbox u otra." },
    { clave: "marca_colores", etiqueta: "Colores de marca", tipo: "texto", ayuda: "En código hex si los tienes.", ejemplo: "#1E1E1E, #FA1F1F" },
    { clave: "marca_tipos", etiqueta: "Tipografías", tipo: "texto" },
    { clave: "rec_carpeta", etiqueta: "Carpeta con tus fotos, videos o audios", tipo: "url", ayuda: "Si puedes, incluye 2 o 3 audios o videos donde hables natural: así los guiones suenan a ti." },
    { clave: "est_referencias", etiqueta: "Cuentas o videos que te gusten", tipo: "largo", ayuda: "Un enlace por línea. Si quieres, di qué te gusta; si no, con el enlace basta." },
  ] },

  // ── Si quieres contarnos más (opcional, cerrado por defecto) ──
  // Lo puede llenar el cliente, el equipo o, con el tiempo, la memoria de la marca. Lo creativo lo propone director-creativo.
  { id: "negocio", titulo: "Más de tu negocio", intro: "Detalles que ayudan a contar tu historia.", opcional: true, campos: [
    { clave: "negocio_precio", etiqueta: "Precio o ticket promedio", tipo: "texto", ejemplo: "MXN 2,500 por servicio" },
    { clave: "negocio_ubicacion", etiqueta: "¿Dónde vendes?", tipo: "texto", ejemplo: "Monterrey y en línea a todo México" },
    { clave: "negocio_historia", etiqueta: "¿Cómo empezó?", tipo: "largo", ayuda: "Una historia corta y real que podamos contar en video." },
  ] },
  { id: "objetivos", titulo: "Objetivos", intro: "Si ya tienes claro qué debe hacer quien ve tus videos.", opcional: true, campos: [
    { clave: "obj_principal", etiqueta: "Objetivo principal", tipo: "opcion", opciones: ["Darme a conocer", "Conseguir prospectos", "Vender", "Construir autoridad", "Crear comunidad"] },
    { clave: "obj_cta", etiqueta: "¿Qué queremos que haga quien ve el video?", tipo: "opcion", opciones: ["Enviar mensaje directo", "Escribir por WhatsApp", "Agendar una llamada", "Visitar el sitio web", "Comprar en línea", "Seguir la cuenta"] },
    { clave: "obj_cta_link", etiqueta: "Enlace de ese llamado a la acción", tipo: "url" },
    { clave: "obj_frecuencia", etiqueta: "Videos por semana", tipo: "opcion", opciones: ["1", "2", "3", "5", "Diario"] },
  ] },
  { id: "audiencia", titulo: "Tu cliente ideal", intro: "Todo lo que nos cuentes aquí afina los guiones.", opcional: true, campos: [
    { clave: "aud_quien", etiqueta: "¿Quién es?", tipo: "largo", ayuda: "Edad, ocupación, situación, dónde vive." },
    { clave: "aud_dolor", etiqueta: "¿Qué problema le quita el sueño?", tipo: "largo" },
    { clave: "aud_deseo", etiqueta: "¿Qué quiere lograr?", tipo: "largo" },
    { clave: "aud_frases", etiqueta: "Frases textuales que dicen tus clientes", tipo: "largo", ayuda: "Tal como las dicen en mensajes o llamadas." },
  ] },
  { id: "diferencia", titulo: "Resultados y competencia", intro: "Solo publicamos datos que puedas respaldar.", opcional: true, campos: [
    { clave: "dif_resultados", etiqueta: "Resultados o casos reales", tipo: "largo", ayuda: "Con permiso para compartirlos. No inventamos cifras." },
    { clave: "dif_competencia", etiqueta: "Competidores o cuentas de tu sector que sigues", tipo: "largo" },
  ] },
  { id: "voz", titulo: "Tu forma de hablar", intro: "La deducimos de tus videos y audios; si quieres, adelántanos algo.", opcional: true, campos: [
    { clave: "voz_tono", etiqueta: "Tono", tipo: "multi", opciones: ["Cercano", "Experto", "Divertido", "Directo", "Inspirador", "Elegante", "Rebelde"] },
    { clave: "voz_trato", etiqueta: "¿Tú o usted?", tipo: "opcion", opciones: ["Tú", "Usted", "Depende del tema"] },
    { clave: "voz_si", etiqueta: "Palabras o expresiones tuyas", tipo: "largo" },
    { clave: "voz_no", etiqueta: "Palabras que nunca usarías", tipo: "largo" },
  ] },
  { id: "logo", titulo: "Logo", intro: "Para saber en qué formato lo tienes.", estilo: "ESTILO §3 Look", opcional: true, campos: [
    { clave: "marca_logo", etiqueta: "¿Tienes logo?", tipo: "opcion", opciones: ["Sí, en vector (SVG o PDF)", "Sí, solo PNG o JPG", "No tengo"] },
  ] },
  { id: "redes", titulo: "Otras redes", intro: "Solo usuarios o enlaces.", opcional: true, campos: [
    { clave: "red_linkedin", etiqueta: "LinkedIn", tipo: "texto" },
    { clave: "red_facebook", etiqueta: "Facebook", tipo: "texto" },
  ] },
  { id: "estilo", titulo: "Estilo de edición", intro: "Te proponemos un estilo y lo apruebas con un video de muestra. Si ya tienes preferencias, cuéntanos.", estilo: "ESTILO §2 Intensidad, §3 Look", opcional: true, campos: [
    { clave: "est_intensidad", etiqueta: "Ritmo de edición", tipo: "opcion", opciones: ["Sobrio y pausado", "Medio", "Dinámico y energético"] },
    { clave: "est_subtitulos", etiqueta: "Subtítulos", tipo: "opcion", opciones: ["Frase completa", "Palabra por palabra con énfasis", "Sin subtítulos"] },
    { clave: "est_musica", etiqueta: "Música", tipo: "largo", ayuda: "Qué estilo sí y cuál no." },
    { clave: "est_no", etiqueta: "Lo que NO quieres ver en tus videos", tipo: "largo" },
  ] },
  { id: "recursos", titulo: "Recursos que ya tienes", intro: "Material real de tu marca: hace que los videos se vean propios.", estilo: "ESTILO §4 Recursos", opcional: true, campos: [
    { clave: "rec_fotos", etiqueta: "Fotos tuyas o del equipo", tipo: "opcion", opciones: SI_NO },
    { clave: "rec_broll", etiqueta: "Video de apoyo propio (local, producto, proceso)", tipo: "opcion", opciones: SI_NO },
    { clave: "rec_capturas", etiqueta: "Capturas o grabaciones de pantalla de tu producto", tipo: "opcion", opciones: [...SI_NO, "No aplica"] },
  ] },
  { id: "grabacion", titulo: "Grabación", intro: "Para planear tomas que puedas hacer de verdad.", estilo: "ESTILO §5 Grabación", opcional: true, campos: [
    { clave: "gra_donde", etiqueta: "¿Dónde grabas?", tipo: "largo", ayuda: "Lugar, fondo y luz." },
    { clave: "gra_equipo", etiqueta: "¿Con qué grabas?", tipo: "opcion", opciones: ["Celular", "Cámara", "Ambos"] },
    { clave: "gra_angulos", etiqueta: "Tomas o ángulos que te gustan o no", tipo: "largo" },
  ] },
  { id: "legal", titulo: "Reglas de tu sector", intro: "Si tu sector tiene reglas de publicidad.", opcional: true, campos: [
    { clave: "lim_legal", etiqueta: "Reglas de tu sector", tipo: "largo", ayuda: "Ej.: finanzas, salud o legal. Qué no se puede prometer." },
  ] },
];

export const CAMPOS = SECCIONES.flatMap(s => s.campos);
export const SECCIONES_ESENCIALES = SECCIONES.filter(s => !s.opcional);
export const SECCIONES_OPCIONALES = SECCIONES.filter(s => s.opcional);
export const CAMPOS_ESENCIALES = SECCIONES_ESENCIALES.flatMap(s => s.campos);
export const CAMPOS_OPCIONALES = SECCIONES_OPCIONALES.flatMap(s => s.campos);

// Mismos pasos que la función marcar_paso_onboarding (0008, ampliada en 0012).
// etapa: dónde cae en el roadmap · quien: quién lo mueve · cliente: cómo se le explica al cliente en su enlace.
export type EtapaOnboarding = "arranque" | "conocerte" | "mensaje" | "estilo" | "producir";
export type QuienPaso = "equipo" | "cliente" | "juntos";
export type PasoOnboarding = { id: string; nombre: string; guia: string; etapa: EtapaOnboarding; quien: QuienPaso; cliente: string };
export const ETAPAS_ONBOARDING: { id: EtapaOnboarding; nombre: string; lema: string }[] = [
  { id: "arranque", nombre: "Arranque", lema: "Acordamos cómo vamos a trabajar." },
  { id: "conocerte", nombre: "Conocerte", lema: "Entendemos tu marca, tus redes y de dónde partimos." },
  { id: "mensaje", nombre: "Tu mensaje", lema: "Definimos qué dice tu marca, a quién y con qué formatos." },
  { id: "estilo", nombre: "Tu estilo", lema: "Definimos cómo se ven y se sienten tus videos." },
  { id: "producir", nombre: "A producir", lema: "Planeamos el mes y arranca el piloto de 30 días." },
];
export const PASOS_ONBOARDING: PasoOnboarding[] = [
  { id: "contrato", nombre: "Contrato y pago", etapa: "arranque", quien: "juntos", guia: "Propuesta aceptada, contrato firmado y primer pago recibido.", cliente: "Formalizamos el trabajo y recibimos tu primer pago." },
  { id: "kickoff", nombre: "Llamada de arranque", etapa: "arranque", quien: "juntos", guia: "Presentación del equipo, cómo trabajamos, puertas de aprobación y tiempos.", cliente: "Te presentamos al equipo, cómo trabajamos, cuándo apruebas y los tiempos de entrega." },
  { id: "brief", nombre: "Brief recibido", etapa: "conocerte", quien: "cliente", guia: "Comparte el enlace del brief (unos 10 minutos). Se marca solo cuando el cliente lo envía.", cliente: "Nos cuentas de tu marca en este brief corto. Se marca solo cuando lo envías." },
  { id: "accesos", nombre: "Redes vinculadas", etapa: "conocerte", quien: "juntos", guia: "Conexión segura a cada red (nunca contraseñas por chat ni en el brief).", cliente: "Conectamos tus redes de forma segura. Nunca te pediremos contraseñas por chat." },
  { id: "auditoria", nombre: "Punto de partida", etapa: "conocerte", quien: "equipo", guia: "Foto del punto cero: seguidores, alcance y vistas de 30 días, frecuencia, bio, destacados y stories. Más señales de venta (qué preguntan y qué cierra ventas). Si tiene historial: 3 mejores y 3 peores piezas. Si no: 3 a 5 cuentas referentes del nicho.", cliente: "Revisamos cómo están hoy tus redes. Es tu punto de partida: contra él medimos cuánto crece tu cuenta." },
  { id: "plataforma", nombre: "Plataforma de marca", etapa: "mensaje", quien: "juntos", guia: "Director creativo propone: mensaje central, nicho y subnichos, pilares, mezcla 60/30/10, formatos, estrategia de stories y meta del piloto (perfil.md + estrategia.md). El cliente la aprueba.", cliente: "Te proponemos qué va a comunicar tu marca: tu mensaje, tus temas y los formatos de tus videos. Tú lo apruebas o lo ajustamos." },
  { id: "recursos", nombre: "Branding y recursos", etapa: "estilo", quien: "juntos", guia: "Logo, manual, colores, tipografías, fotos y b-roll reunidos en la carpeta de la marca.", cliente: "Reunimos tu logo, tus colores, tus fotos y el material con el que vamos a editar." },
  { id: "estilo", nombre: "Ficha de estilo", etapa: "estilo", quien: "equipo", guia: "Exporta el brief y pide al director creativo marcas/<slug>/ESTILO.md (propone 2 o 3 direcciones si el cliente no trajo referencias).", cliente: "Te proponemos tu estilo de edición: ritmo, textos, colores y sonido." },
  { id: "muestra", nombre: "Reel de muestra aprobado", etapa: "estilo", quien: "juntos", guia: "Un video real del cliente editado con la plataforma y la ficha: valida lo que dice y cómo se ve. El cliente lo aprueba.", cliente: "Editamos un video tuyo con ese mensaje y ese estilo, y tú lo apruebas o nos pides ajustes." },
  { id: "calendario", nombre: "Calendario del primer mes", etapa: "producir", quien: "juntos", guia: "Videos y secuencias de stories (cada una con objetivo) para el piloto de 30 días, según la frecuencia acordada.", cliente: "Acordamos tus videos y tus stories del primer mes." },
  { id: "primer_video", nombre: "Primer video publicado", etapa: "producir", quien: "equipo", guia: "Fin del onboarding: el cliente pasa a Activo y arranca el piloto (reportes los días 7, 15, 21 y 30).", cliente: "¡Sale tu primer video! Arranca tu piloto de 30 días, con reportes los días 7, 15, 21 y 30." },
];

export function vacio(v: string | string[] | undefined) {
  return v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === "");
}

/** Avance del brief esencial. `extra` cuenta lo opcional que ya se llenó. */
export function avance(r: Respuestas) {
  const faltan = CAMPOS.filter(c => c.requerido && vacio(r[c.clave]));
  return {
    respondidas: CAMPOS_ESENCIALES.filter(c => !vacio(r[c.clave])).length, total: CAMPOS_ESENCIALES.length,
    extra: CAMPOS_OPCIONALES.filter(c => !vacio(r[c.clave])).length, faltan, completo: faltan.length === 0,
  };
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

/** Brief en Markdown para el director creativo (plataforma de marca y ficha de estilo) y el resto de agentes. */
export function briefMarkdown(c: Pick<Cliente, "nombre" | "slug" | "tipo">, b: Pick<Brief, "respuestas" | "estado" | "actualizado_at">) {
  const linea = (v: string | string[] | undefined) => vacio(v) ? "_[PENDIENTE — no inventar]_" : Array.isArray(v) ? v.join(", ") : v!.includes("\n") ? "\n\n" + v!.trim() : v!.trim();
  const partes = [
    `# Brief · ${c.nombre}`,
    "",
    `- **Marca (slug):** \`${c.slug}\` → \`content-manager/marcas/${c.slug}/\``,
    `- **Tipo de cliente:** ${TIPOS_CLIENTE[c.tipo]} · **Vertical:** ${linea(b.respuestas.vertical)}`,
    `- **Estado del brief:** ${ESTADOS_BRIEF[b.estado]} · actualizado ${b.actualizado_at.slice(0, 10)}`,
    "",
    `> Para \`director-creativo\`: el brief es corto a propósito. Voz, nicho y subnichos, pilares, formatos, ganchos, stories y estilo **los propones tú** en la plataforma de marca y en \`marcas/${c.slug}/ESTILO.md\` (plantilla \`marcas/_plantilla/ESTILO.md\`), y el cliente los aprueba (\`content-manager/app/PLAN_ONBOARDING_MARCA.md\` §6). Las secciones marcadas con «ESTILO» alimentan la ficha. Los datos del negocio que falten no se inventan: se preguntan.`,
  ];
  for (const s of SECCIONES_ESENCIALES) {
    partes.push("", `## ${s.titulo}${s.estilo ? ` · ${s.estilo}` : ""}`, "");
    for (const campo of s.campos) partes.push(`- **${campo.etiqueta}:** ${linea(b.respuestas[campo.clave])}`);
  }
  const extras = SECCIONES_OPCIONALES.map(s => ({ s, campos: s.campos.filter(campo => !vacio(b.respuestas[campo.clave])) })).filter(x => x.campos.length);
  partes.push("", "## Lo que además contó (opcional)", "");
  if (!extras.length) partes.push("_Nada: lo creativo lo propone director-creativo._");
  for (const { s, campos } of extras) {
    partes.push(`### ${s.titulo}${s.estilo ? ` · ${s.estilo}` : ""}`, "");
    for (const campo of campos) partes.push(`- **${campo.etiqueta}:** ${linea(b.respuestas[campo.clave])}`);
    partes.push("");
  }
  return partes.join("\n").trimEnd() + "\n";
}
