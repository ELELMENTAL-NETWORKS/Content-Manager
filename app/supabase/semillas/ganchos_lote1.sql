-- Banco de ganchos · lote 1 (2026-12-23) · se corre DESPUÉS de la migración 0013.
-- Patrones globales en estado «observado»: inspiración, nunca copia. Cada uno guarda la estructura
-- (con huecos entre corchetes) y la fuente donde se vio.
-- Fuente: páginas públicas de hooked.so (categorías finance y business). Las vistas son las que
-- muestra ese sitio; no las verificamos contra TikTok y el sitio no da fecha ni enlace al video.
-- Son cuentas de marca en inglés (sobre todo apps financieras de EE. UU.): hay que adaptarlos a México.
-- Volver a correrlo no duplica: salta los patrones que ya existan como globales.

insert into capital_morgan.ganchos
  (cuenta_id, patron, tipo, verbal, texto_pantalla, visual, por_que, fuente_url, fuente_cuenta, fuente_metricas, etapa, formato_id, verticales, estado)
select null, g.patron, g.tipo, g.verbal, g.texto_pantalla, g.visual, g.por_que, g.fuente_url, g.fuente_cuenta, g.fuente_metricas, g.etapa,
       (select f.id from capital_morgan.formatos f where f.cuenta_id is null and f.slug = g.formato),
       g.verticales, 'observado'
from (values
  ('¿Por qué soy así? + un mal hábito con [tema] que tu audiencia también tiene',
   'pregunta', null, '¿POR QUÉ SOY ASÍ?', 'La persona se descubre haciendo el mal hábito, cara de culpa.',
   'Autoironía: la audiencia se reconoce y comenta o comparte para etiquetar a alguien. No enseña nada; abre la puerta.',
   'https://www.hooked.so/hooks/finance/why-am-i-like-this-mone', '@moneylion', '122.5 M vistas según hooked.so', 'TOFU', 'pov',
   array['Influencer','Marca personal','Consumo']),

  ('POV: [gastas o pierdes de más] por haber querido ahorrar [algo pequeño]',
   'contradiccion', null, 'POV: [situación absurda]', 'Escena del costo escondido (el croissant caro en el aeropuerto).',
   'La contradicción entre la intención (ahorrar) y el resultado (gastar más) se entiende en un segundo y da risa con dolor.',
   'https://www.hooked.so/hooks/finance/pov-at-the-airport-eating-a-18-croissant-because-i-bought-a--mone', '@moneylion', '19.4 M vistas según hooked.so', 'TOFU', 'pov',
   array['Influencer','Marca personal','Turismo','Consumo']),

  ('Los secretos de precios de [marca o negocio que todos conocen]',
   'curiosidad', null, 'SECRETOS DE PRECIOS DE [MARCA]', 'Tomas del lugar conocido mientras se explica.',
   'Usa la fama de algo cotidiano y promete información escondida a plena vista.',
   'https://www.hooked.so/hooks/finance/costco-pricing-secrets-step', '@step', '7.1 M vistas según hooked.so', 'TOFU', 'voz-broll',
   array['Marca personal','Infoproductor','Consumo']),

  ('¿Cómo gana dinero [negocio cotidiano]?',
   'curiosidad', '¿Alguna vez te has preguntado cómo gana dinero [negocio]?', '¿CÓMO GANA DINERO [NEGOCIO]?', 'Tomas del negocio + cifras en pantalla.',
   'Convierte algo que el público usa a diario en un caso de negocio; deja ver al creador como alguien que entiende el dinero.',
   'https://www.hooked.so/hooks/finance/how-do-gyms-make-money-step', '@step', '2.6 M vistas según hooked.so', 'TOFU', 'voz-broll',
   array['Marca personal','Infoproductor','Servicios']),

  ('La lista definitiva de [beneficios o cosas gratis] que casi nadie aprovecha',
   'lista', null, 'LA LISTA DEFINITIVA DE [X]', 'Un corte por cada elemento de la lista, rápido.',
   'Promete valor inmediato y guardable; el formato lista invita a quedarse hasta el final y a guardar el video.',
   'https://www.hooked.so/hooks/finance/the-ultimate-birthday-freebie-list-gives-you-step', '@step', '6.0 M vistas según hooked.so', 'TOFU', 'recorrido',
   array['Influencer','Turismo','Hospitalidad','Consumo']),

  ('[Lugar] más loco de [ciudad]',
   'curiosidad', null, 'EL [LUGAR] MÁS LOCO DE [CIUDAD]', 'Recorrido caminando, mostrando lo inesperado desde el primer segundo.',
   'El superlativo + la ciudad concreta prometen algo que no has visto; funciona para atraer a quien planea ir.',
   'https://www.hooked.so/hooks/finance/craziest-grocery-store-in-vegas-supe', '@super', '6.2 M vistas según hooked.so', 'TOFU', 'recorrido',
   array['Turismo','Hospitalidad','Inmobiliario','Consumo']),

  ('Si ya tienes [algo que tu audiencia tiene], haz esto',
   'promesa', 'Si ya tienes [X], esto te interesa.', 'SI YA TIENES [X]', 'A cámara, directo.',
   'Segmenta en la primera frase: quien tiene X siente que el video es para él y se queda.',
   'https://www.hooked.so/hooks/finance/if-you-already-have-a-401k-robi', '@robinhoodapp', '5.1 M vistas según hooked.so', 'MOFU', 'a-camara',
   array['Marca personal','Servicios','Infoproductor','Inmobiliario']),

  ('¿Cuánto [ahorras, ganas, gastas] al mes en [tema]?',
   'pregunta', '¿Cuánto [ahorras] al mes?', '¿CUÁNTO [AHORRAS] AL MES?', 'Pregunta a cámara o a gente en la calle.',
   'Una pregunta personal y medible obliga a contestar mentalmente y dispara comentarios con cifras propias.',
   'https://www.hooked.so/hooks/finance/how-much-do-you-currently-save-per-month-temb', '@tembomoney', '3.1 M vistas según hooked.so', 'TOFU', 'calle',
   array['Influencer','Marca personal','Infoproductor']),

  ('Pensando en cuánto habría [ganado o ahorrado] si hubiera conocido [solución] antes',
   'error', null, 'SI LO HUBIERA SABIDO ANTES…', 'Cara pensativa, cifra imaginada en pantalla.',
   'El arrepentimiento ajeno hace que el espectador quiera no cometer el mismo error; acerca a la solución sin vender de frente.',
   'https://www.hooked.so/hooks/finance/thinking-about-how-much-i-could-have-set-aside-if-i-knew-abo-plum', '@plumapp', '3.7 M vistas según hooked.so', 'MOFU', 'texto-musica',
   array['Marca personal','Servicios','Infoproductor']),

  ('Yo diciéndole a mi familia que dejé [el camino seguro] para [el camino propio]',
   'historia', null, 'YO: CONTÁNDOLE A MI FAMILIA QUE RENUNCIÉ', 'Reacción exagerada o baile, texto en pantalla.',
   'Historia de cambio de vida en una línea; la audiencia que sueña con lo mismo se identifica.',
   'https://www.hooked.so/hooks/business/me-telling-my-friends-and-family-that-i-quit-my-9-5-pump-the-teac', '@teachable.com', '11.4 M vistas según hooked.so', 'TOFU', 'texto-musica',
   array['Influencer','Marca personal','Infoproductor']),

  ('[Oficio] · [ciudad]: ¿cuánto ganas y cómo llegaste ahí?',
   'curiosidad', '¿A qué te dedicas y cuánto ganas?', '[OFICIO] 📍[CIUDAD]', 'Entrevista en la calle o en el lugar de trabajo, micrófono a la vista.',
   'La curiosidad por el dinero ajeno + un oficio concreto; la serie se repite con muchos oficios.',
   'https://www.hooked.so/hooks/business/bread-maker-brisbane-australia-stay-out-of-them-chains-geta', '@getahead.app', '9.7 M vistas según hooked.so', 'TOFU', 'calle',
   array['Marca personal','Servicios','Infoproductor']),

  ('Descubrí a [alguien cercano] usando [herramienta de IA] para [situación seria]',
   'historia', null, 'ATRAPÉ A MI HERMANO USANDO IA', 'Grabación «a escondidas» de la pantalla o la escena.',
   'Mezcla chisme, tecnología nueva y un dilema (¿es trampa?). Muy usado para mostrar una herramienta de IA sin parecer anuncio.',
   'https://www.hooked.so/hooks/business/caught-my-brother-using-ai-for-his-interview-fina', '@finalroundai.com', '9.5 M vistas según hooked.so', 'TOFU', 'reaccion',
   array['Marca personal','Infoproductor','Servicios']),

  ('Truco de [plataforma]: [acción que casi nadie sabe hacer]',
   'promesa', null, 'TRUCO DE [PLATAFORMA]', 'Grabación de pantalla paso a paso.',
   'Utilidad inmediata y concreta; se guarda para después. Abre la puerta a enseñar más.',
   'https://www.hooked.so/hooks/business/instagram-hack-rearrange-carousel-posts-late', '@later.com', '4.7 M vistas según hooked.so', 'TOFU', 'tutorial-pantalla',
   array['Marca personal','Infoproductor','Servicios']),

  ('Lo que gana de verdad [perfil] en [país]: [rango]',
   'cifra', null, '[PERFIL]: $[RANGO]', 'Cifra grande en pantalla desde el primer segundo.',
   'Una cifra concreta sobre dinero provoca acuerdo o pelea en comentarios. La cifra debe tener fuente.',
   'https://www.hooked.so/hooks/business/uitm-graduates-expected-salary-banking-graduate-between-rm-2-hire', '@hiredly.official', '1.2 M vistas según hooked.so', 'TOFU', 'texto-musica',
   array['Marca personal','Infoproductor','Servicios']),

  ('Las alternativas baratas a [marca cara] que nadie te dice',
   'lista', null, 'DUPES DE [MARCA] 🤯', 'Comparación lado a lado, producto caro vs. barato.',
   'Ahorro + comparación visual; el espectador se queda para ver si conoce las alternativas.',
   'https://www.hooked.so/hooks/finance/costco-dupes-step', '@step', '3.4 M vistas según hooked.so', 'TOFU', 'antes-despues',
   array['Influencer','Consumo'])
) as g(patron, tipo, verbal, texto_pantalla, visual, por_que, fuente_url, fuente_cuenta, fuente_metricas, etapa, formato, verticales)
where not exists (select 1 from capital_morgan.ganchos x where x.cuenta_id is null and x.patron = g.patron);
