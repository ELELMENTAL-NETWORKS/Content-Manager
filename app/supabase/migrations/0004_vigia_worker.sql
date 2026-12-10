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
