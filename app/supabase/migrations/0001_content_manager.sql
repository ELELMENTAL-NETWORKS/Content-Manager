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
