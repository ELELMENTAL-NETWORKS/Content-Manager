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
