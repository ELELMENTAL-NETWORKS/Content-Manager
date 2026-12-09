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
