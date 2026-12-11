-- Esquema completo del Content Manager = migraciones 0001 a 0006 en orden (generado 2026-12-11).
-- Para un proyecto de Supabase NUEVO: SQL Editor → New query → pegar todo → Run. Se puede correr más de una vez.
-- No trae datos: esos se pasan con worker/restaurar-db.mjs (respaldo C2).

-- ════════════ migrations/0001_content_manager.sql ════════════
-- Content Manager · Capital Morgan
-- Esquema inicial. Fuente de verdad del ESTADO de cada pieza y de las decisiones de Eric.
-- Los archivos (guion.md, PLAN.md, videos) siguen en la PC; el worker local los sincroniza.

create extension if not exists pgcrypto;

-- ── Acceso: solo los correos de esta tabla entran a la app ───────────────────
create table if not exists admins (
  email text primary key
);
-- Después de correr esta migración: insert into admins(email) values ('<tu correo>');

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where email = (auth.jwt() ->> 'email'));
$$;

-- ── Catálogos ───────────────────────────────────────────────────────────────
do $$ begin
  create type etapa_funnel as enum ('TOFU', 'MOFU', 'BOFU');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estado_pieza as enum (
    'IDEA','IDEA_OK','GUION','GUION_OK','POR_GRABAR','CRUDO','PLAN','PLAN_OK',
    'EN_EDICION','REVISION','CORTE_OK','COPY_OK','PROGRAMADO','PUBLICADO','MEDIDO','DESCARTADA'
  );
exception when duplicate_object then null; end $$;

-- ── Piezas ──────────────────────────────────────────────────────────────────
create table if not exists piezas (
  id text primary key,                         -- AAAA-MM-DD_slug (= carpeta proyectos/<id>)
  titulo text not null,
  estado estado_pieza not null default 'IDEA',
  ruta text check (ruta in ('A','B')),
  formato text,                                -- reel | tutorial | largo
  pilar text,                                  -- IA aplicada | Negocios por dentro | Capital con criterio
  segmento text,
  etapa etapa_funnel,
  consciencia smallint check (consciencia between 1 and 5),
  tipo text,                                   -- tipo de contenido (ESTRATEGIA_ORGANICA.md)
  redes text[] default '{}',
  siguiente_paso text,
  espera_a text,                               -- 'Eric' | nombre del agente | null
  guion_md text,
  ganchos jsonb default '[]',                  -- [{id:'A', texto:'…', recomendado:true}]
  gancho_elegido text,
  plan_md text,
  copy_md text,
  bruto_path text,                             -- relativo a content-manager/
  render_path text,                            -- entrega/… o trabajo/revision.mp4
  salida_at timestamptz,
  vetada boolean not null default false,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);

-- ── Ideas (propuestas del trend-scout o del chat) ───────────────────────────
create table if not exists ideas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  porque text,                                 -- evidencia, con fuente
  fuente_url text,
  pilar text,
  formato text,
  etapa etapa_funnel,
  consciencia smallint check (consciencia between 1 and 5),
  tipo text,
  origen text not null default 'trend-scout',  -- trend-scout | chat | eric
  estado text not null default 'propuesta' check (estado in ('propuesta','elegida','descartada')),
  pieza_id text references piezas(id) on delete set null,
  reporte text,                                -- tendencias/AAAA-MM-DD_reporte.md
  creada_at timestamptz not null default now()
);

-- ── Decisiones (manuales de Eric y automáticas) ─────────────────────────────
create table if not exists aprobaciones (
  id uuid primary key default gen_random_uuid(),
  pieza_id text not null references piezas(id) on delete cascade,
  puerta text not null,                        -- IDEA_OK | GUION_OK | PLAN_OK | CORTE_OK | COPY_OK | PROGRAMADO | VETO | CAMBIOS
  decision text not null check (decision in ('aprobado','cambios','veto','auto','reanudar')),
  comentario text,
  autor text not null default 'Eric',
  creada_at timestamptz not null default now()
);

-- ── Notas por tramo del corte ───────────────────────────────────────────────
create table if not exists notas_tramo (
  id uuid primary key default gen_random_uuid(),
  pieza_id text not null references piezas(id) on delete cascade,
  tramo text not null,                         -- '00:03–00:18'
  texto text not null,
  resuelta boolean not null default false,
  creada_at timestamptz not null default now()
);

-- ── Chat con el Content Manager ─────────────────────────────────────────────
create table if not exists hilos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default 'Nueva conversación',
  creada_at timestamptz not null default now()
);

create table if not exists mensajes (
  id uuid primary key default gen_random_uuid(),
  hilo_id uuid not null references hilos(id) on delete cascade,
  rol text not null check (rol in ('eric','asistente','sistema')),
  contenido text not null,
  creada_at timestamptz not null default now()
);

-- ── Trabajos para el worker local (cola) ────────────────────────────────────
create table if not exists trabajos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,                          -- chat | avanzar | scout | sync
  pieza_id text references piezas(id) on delete set null,
  hilo_id uuid references hilos(id) on delete set null,
  payload jsonb not null default '{}',
  estado text not null default 'pendiente' check (estado in ('pendiente','en_curso','hecho','error')),
  resultado jsonb,
  creada_at timestamptz not null default now(),
  iniciada_at timestamptz,
  terminada_at timestamptz
);
create index if not exists trabajos_pendientes on trabajos (estado, creada_at);

-- ── Eventos de los agentes (vista «En vivo») ────────────────────────────────
create table if not exists eventos (
  id bigint generated always as identity primary key,
  trabajo_id uuid references trabajos(id) on delete cascade,
  pieza_id text references piezas(id) on delete set null,
  agente text not null,                        -- content-manager | trend-scout | guionista | editor-video | …
  tipo text not null,                          -- inicio | pensando | herramienta | archivo | texto | fin | error
  mensaje text not null,
  datos jsonb,
  creada_at timestamptz not null default now()
);
create index if not exists eventos_recientes on eventos (creada_at desc);

-- ── Estado del worker (latido) ──────────────────────────────────────────────
create table if not exists worker_estado (
  id text primary key default 'pc-eric',
  visto_at timestamptz not null default now(),
  url_local text not null default 'http://localhost:8787',
  token text,                                  -- secreto que la app manda al worker local (lo renueva el worker al arrancar)
  version text
);

-- ── Publicaciones y métricas ────────────────────────────────────────────────
create table if not exists publicaciones (
  id uuid primary key default gen_random_uuid(),
  pieza_id text not null references piezas(id) on delete cascade,
  red text not null,                           -- IG | TikTok | YT Shorts | YT
  url text,
  programada_at timestamptz,
  publicada_at timestamptz,
  estado text not null default 'programada' check (estado in ('programada','publicada','fallida','cancelada')),
  creada_at timestamptz not null default now()
);

create table if not exists metricas (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references publicaciones(id) on delete cascade,
  ventana text not null check (ventana in ('48h','7d','30d')),
  vistas integer, alcance integer, me_gusta integer, comentarios integer,
  guardados integer, compartidos integer, seguidores integer,
  retencion_pct numeric(5,2), clics integer, mensajes integer, registros integer,
  registrada_at timestamptz not null default now(),
  unique (publicacion_id, ventana)
);

-- ── updated_at ──────────────────────────────────────────────────────────────
create or replace function tocar_actualizada() returns trigger language plpgsql as $$
begin new.actualizada_at = now(); return new; end $$;
drop trigger if exists piezas_tocar on piezas;
create trigger piezas_tocar before update on piezas for each row execute function tocar_actualizada();

-- ── Seguridad: solo admins (Eric). El worker usa la service key y se salta RLS ─
do $$
declare t text;
begin
  foreach t in array array['piezas','ideas','aprobaciones','notas_tramo','hilos','mensajes','trabajos','eventos','worker_estado','publicaciones','metricas'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists solo_admin on %I', t);
    execute format('create policy solo_admin on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;
alter table admins enable row level security;
drop policy if exists admin_se_ve on admins;
create policy admin_se_ve on admins for select using (email = (auth.jwt() ->> 'email'));

-- ── Realtime (la app escucha estos cambios) ─────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['piezas','ideas','mensajes','trabajos','eventos','worker_estado','aprobaciones'] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ════════════ migrations/0002_conexiones_y_dm.sql ════════════
-- Conexiones externas y campañas «Comenta la palabra X y te mando el recurso por DM» (estilo ManyChat).
-- El módulo queda listo aunque no haya proveedor conectado: las campañas se diseñan aquí y se cargan
-- en ManyChat (o en la API de Instagram) cuando exista la cuenta.

-- ── Conexiones: estado de cada integración ──────────────────────────────────
create table if not exists conexiones (
  id text primary key,                         -- supabase | vercel | github | worker | manychat | instagram | youtube | tiktok | metricool
  nombre text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_proceso','conectada','error','no_aplica')),
  para_que text,
  notas text,
  actualizada_at timestamptz not null default now()
);

insert into conexiones (id, nombre, estado, para_que) values
  ('supabase',  'Supabase',            'conectada', 'Base de datos, login y tiempo real de la app'),
  ('vercel',    'Vercel',              'pendiente', 'Publica la app en internet'),
  ('github',    'GitHub (privado)',    'pendiente', 'Guarda el código; Vercel despliega desde aquí'),
  ('worker',    'Worker en tu PC',     'pendiente', 'Ejecuta a los agentes, recibe videos y sirve renders'),
  ('manychat',  'ManyChat',            'pendiente', 'Responde comentarios con palabra clave y manda el DM'),
  ('instagram', 'Instagram (Meta)',    'pendiente', 'Publicar Reels y leer métricas automáticamente'),
  ('youtube',   'YouTube',             'pendiente', 'Publicar Shorts y videos largos; métricas'),
  ('tiktok',    'TikTok',              'pendiente', 'Publicar y leer métricas'),
  ('metricool', 'Metricool / Buffer',  'no_aplica', 'Alternativa para programar en todas las redes desde un solo lugar')
on conflict (id) do nothing;

-- ── Campañas de palabra clave ───────────────────────────────────────────────
create table if not exists campanas_dm (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  palabra text not null,                       -- en mayúsculas, sin espacios: GUIA, AGENTES, CACAO
  red text not null default 'IG' check (red in ('IG','FB','TikTok','YT')),
  pieza_id text references piezas(id) on delete set null,
  recurso_tipo text not null default 'enlace' check (recurso_tipo in ('enlace','herramienta','plantilla','guia','registro')),
  recurso_nombre text,
  recurso_url text,
  respuesta_publica text[] not null default '{}', -- variantes para responder el comentario (se rotan para no parecer bot)
  mensaje_dm text not null,                    -- usa {nombre} y {enlace}
  pedir_seguir boolean not null default false, -- «sígueme para recibirlo»
  seguimiento_dm text,                         -- segundo mensaje opcional (ej. 24 h después)
  estado text not null default 'borrador' check (estado in ('borrador','lista','activa','pausada','terminada')),
  proveedor text not null default 'ninguno' check (proveedor in ('ninguno','manychat','meta_api')),
  proveedor_ref text,                          -- id del flujo/automatización en el proveedor
  inicia_at timestamptz,
  termina_at timestamptz,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);
-- Una palabra no puede estar activa dos veces en la misma red
create unique index if not exists campanas_dm_palabra_activa on campanas_dm (red, upper(palabra)) where estado in ('lista','activa');

drop trigger if exists campanas_dm_tocar on campanas_dm;
create trigger campanas_dm_tocar before update on campanas_dm for each row execute function tocar_actualizada();

-- Lo que reporte el proveedor cuando esté conectado (comentarios, DMs, clics)
create table if not exists interacciones_dm (
  id uuid primary key default gen_random_uuid(),
  campana_id uuid not null references campanas_dm(id) on delete cascade,
  usuario text,                                -- @usuario (dato personal: no se exporta ni se publica)
  comentario text,
  dm_enviado boolean not null default false,
  clic boolean not null default false,
  sigue boolean,
  creada_at timestamptz not null default now()
);

-- Resumen por campaña para la app
create or replace view campanas_dm_resumen with (security_invoker = true) as
select c.id,
       count(i.*)                              as comentarios,
       count(i.*) filter (where i.dm_enviado)  as dms,
       count(i.*) filter (where i.clic)        as clics
from campanas_dm c left join interacciones_dm i on i.campana_id = c.id
group by c.id;

-- ── Seguridad y tiempo real ─────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['conexiones','campanas_dm','interacciones_dm'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists solo_admin on %I', t);
    execute format('create policy solo_admin on %I for all using (is_admin()) with check (is_admin())', t);
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ════════════ migrations/0003_subidas_nube.sql ════════════
-- 0003 · Subidas por la nube (Cloudflare R2)
-- La app sube el video directo a R2 con una URL firmada; el worker lo baja a brutos/,
-- arranca al editor y lo borra de R2. Los renders se suben a R2 para verlos desde el celular.
-- Correr en Supabase → SQL Editor. Se puede correr más de una vez.

create table if not exists subidas (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,                    -- llave del objeto en R2 (brutos/…)
  nombre text not null,                          -- nombre original del archivo
  bytes bigint,
  pieza_id text not null,                        -- existente, o la nueva (AAAA-MM-DD_slug) calculada al subir
  nueva boolean not null default false,          -- true = Ruta B: el worker crea la pieza
  titulo text, etapa text, pilar text, tipo text,
  estado text not null default 'subiendo'
    check (estado in ('subiendo','en_nube','bajando','en_pc','error')),
  error text,
  ruta_local text,                               -- brutos/… una vez en la PC
  creada_at timestamptz not null default now(),
  bajada_at timestamptz
);
create index if not exists subidas_estado on subidas (estado, creada_at);

-- Render subido a R2 (renders/<pieza>/…). Null = solo existe en la PC.
alter table piezas add column if not exists render_nube text;

alter table subidas enable row level security;
drop policy if exists solo_admin on subidas;
create policy solo_admin on subidas for all using (is_admin()) with check (is_admin());

do $$
begin
  alter publication supabase_realtime add table subidas;
exception when duplicate_object then null;
end $$;

-- ════════════ migrations/0004_vigia_worker.sql ════════════
-- 0004 · Vigía del worker (B3)
-- Vercel revisa cada 5 min si el worker de la PC sigue latiendo. Si lleva más de 15 min sin señal
-- y hay algo esperando (trabajos en cola o videos en la nube), avisa por Telegram; y avisa cuando vuelve.
-- Vercel NO tiene la service_role key: llama a vigia() con su propio token, que se guarda en `ajustes`.
-- Correr en Supabase → SQL Editor. Se puede correr más de una vez.

create table if not exists ajustes (
  clave text primary key,
  valor text,
  actualizada_at timestamptz not null default now()
);
-- Sin políticas: nadie la lee con la llave pública; solo la service_role y las funciones de abajo.
alter table ajustes enable row level security;

create or replace function vigia(p_token text, p_aviso text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  esperado text := (select valor from ajustes where clave = 'vigia_token');
  r json;
begin
  if esperado is null or p_token is null or p_token <> esperado then
    raise exception 'vigia: token inválido';
  end if;
  if p_aviso is not null then
    insert into ajustes (clave, valor, actualizada_at) values ('vigia_ultimo_aviso', p_aviso, now())
    on conflict (clave) do update set valor = excluded.valor, actualizada_at = now();
  end if;
  select json_build_object(
    'visto_at',     (select max(visto_at) from worker_estado),
    'trabajos',     (select count(*) from trabajos where estado = 'pendiente'),
    'subidas',      (select count(*) from subidas where estado = 'en_nube'),
    'ultimo_aviso', (select valor from ajustes where clave = 'vigia_ultimo_aviso')
  ) into r;
  return r;
end $$;

revoke all on function vigia(text, text) from public;
grant execute on function vigia(text, text) to anon, authenticated;

-- ════════════ migrations/0005_publicacion_instagram.sql ════════════
-- 0005 · Publicación automática en Instagram (E1)
-- Programar en la app = OK de Eric para esa pieza, esa red y esa fecha. El worker publica a la hora
-- (publicando → publicada | fallida) y mide a 48 h y 7 días.
-- Correr en Supabase → SQL Editor. Se puede correr más de una vez.

alter table publicaciones add column if not exists texto text;        -- caption exacto
alter table publicaciones add column if not exists externo_id text;   -- id de la publicación en la red
alter table publicaciones add column if not exists error text;        -- último error (si falló)
alter table publicaciones add column if not exists intentos smallint not null default 0;

alter table publicaciones drop constraint if exists publicaciones_estado_check;
alter table publicaciones add constraint publicaciones_estado_check
  check (estado in ('programada','publicando','publicada','fallida','cancelada'));

create index if not exists publicaciones_pendientes on publicaciones (estado, programada_at);

do $$
begin
  alter publication supabase_realtime add table publicaciones;
exception when duplicate_object then null;
end $$;

-- ════════════ migrations/0006_tiktok.sql ════════════
-- 0006 · Publicación en TikTok (E3)
-- TikTok exige que, antes de publicar, la app muestre la cuenta, deje elegir la privacidad (sin valor por defecto),
-- las interacciones y la declaración de contenido comercial. Lo elegido se guarda por publicación.
-- El worker consulta la información de la cuenta (creator_info) y la deja en conexiones.datos para la app.
-- Correr en Supabase → SQL Editor. Se puede correr más de una vez.

alter table publicaciones add column if not exists opciones jsonb;  -- TikTok: privacy_level, disable_comment, disable_duet, disable_stitch, brand_content_toggle, brand_organic_toggle
alter table conexiones add column if not exists datos jsonb;        -- TikTok: cuenta, opciones de privacidad, límites (lo escribe el worker)
