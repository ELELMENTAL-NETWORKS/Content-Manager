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
