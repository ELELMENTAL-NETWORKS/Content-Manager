-- Content Manager · Chat del brief con IA (etapa 2 de PLAN_BRIEF_CHAT.md). Solo esquema capital_morgan.
-- Requiere 0008. Ejecutar tras respaldo, con OK de Eric, ANTES de publicar la app que ofrece el chat.
-- Aditiva: una tabla nueva (brief_mensajes) y dos funciones públicas atadas al enlace del cliente, como las del formulario.
--
-- Seguridad:
-- · La app en Vercel NO usa la llave maestra de Supabase: guarda con estas funciones y el token del enlace.
-- · Quien tiene un enlace vigente solo puede leer y escribir el chat de SU brief, y solo mientras el brief está en borrador.
-- · Topes en la base (no se pueden saltar desde el navegador): 200 mensajes del cliente por brief y 1 mensaje cada 2 s.
--   El tope de gasto en dólares lo aplica además la ruta del servidor antes de llamar a la IA.
-- · El equipo lee la conversación (RLS por cuenta); nadie la edita ni la borra desde la app.
begin;

create table capital_morgan.brief_mensajes (
  id bigint generated always as identity primary key,
  cliente_id uuid not null references capital_morgan.clientes(id) on delete cascade,
  rol text not null check (rol in ('cliente', 'ia')),
  contenido text not null check (length(contenido) between 1 and 12000),
  modelo text check (modelo is null or length(modelo) <= 120),
  tokens_entrada integer check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_salida integer check (tokens_salida is null or tokens_salida >= 0),
  costo_usd numeric(12, 6) check (costo_usd is null or costo_usd >= 0),
  creado_at timestamptz not null default now()
);
create index brief_mensajes_cliente on capital_morgan.brief_mensajes (cliente_id, id);
alter table capital_morgan.brief_mensajes enable row level security;
create policy cm_brief_mensajes_leer on capital_morgan.brief_mensajes for select to authenticated
  using (capital_morgan.puede_cuenta(capital_morgan.cuenta_de_cliente(cliente_id), 'leer'));
revoke all on capital_morgan.brief_mensajes from public, anon, authenticated;
grant select on capital_morgan.brief_mensajes to authenticated;
grant all on capital_morgan.brief_mensajes to service_role;

-- Conversación del enlace + gasto acumulado (para el tope de la ruta).
create function capital_morgan.brief_chat_publico(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente; r jsonb;
begin
  e := capital_morgan.enlace_vigente(p_token);
  select jsonb_build_object(
      'mensajes', coalesce((select jsonb_agg(jsonb_build_object('rol', m.rol, 'contenido', m.contenido, 'creado_at', m.creado_at) order by m.id)
                            from (select * from capital_morgan.brief_mensajes where cliente_id = e.cliente_id order by id desc limit 400) m), '[]'::jsonb),
      'gasto_usd', coalesce((select sum(costo_usd) from capital_morgan.brief_mensajes where cliente_id = e.cliente_id), 0),
      'mensajes_cliente', (select count(*) from capital_morgan.brief_mensajes where cliente_id = e.cliente_id and rol = 'cliente'))
    into r;
  return r;
end $$;

-- Registra un intercambio completo (mensaje del cliente + respuesta de la IA) en una sola transacción.
create function capital_morgan.brief_chat_registrar(p_token text, p_cliente text, p_ia text, p_modelo text,
    p_tokens_entrada integer, p_tokens_salida integer, p_costo_usd numeric) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente; estado_brief text; ultimo timestamptz; n integer;
begin
  e := capital_morgan.enlace_vigente(p_token);
  select b.estado into estado_brief from capital_morgan.briefs b where b.cliente_id = e.cliente_id;
  if estado_brief is distinct from 'borrador' then raise exception 'Este brief ya fue enviado. Si necesitas cambiar algo, escríbele a tu equipo.'; end if;
  if p_cliente is null or length(btrim(p_cliente)) = 0 or length(p_cliente) > 4000 or p_ia is null or length(btrim(p_ia)) = 0 or length(p_ia) > 12000 then
    raise exception 'Mensaje no válido.';
  end if;
  select max(creado_at), count(*) filter (where rol = 'cliente') into ultimo, n from capital_morgan.brief_mensajes where cliente_id = e.cliente_id;
  if n >= 200 then raise exception 'Este chat alcanzó su límite de mensajes. Puedes seguir con el formulario.'; end if;
  if ultimo is not null and ultimo > now() - interval '2 seconds' then raise exception 'Vas muy rápido: espera un momento y vuelve a enviar.'; end if;
  insert into capital_morgan.brief_mensajes (cliente_id, rol, contenido) values (e.cliente_id, 'cliente', p_cliente);
  insert into capital_morgan.brief_mensajes (cliente_id, rol, contenido, modelo, tokens_entrada, tokens_salida, costo_usd)
    values (e.cliente_id, 'ia', p_ia, left(p_modelo, 120), greatest(p_tokens_entrada, 0), greatest(p_tokens_salida, 0), greatest(p_costo_usd, 0));
  update capital_morgan.enlaces_cliente set ultimo_uso_at = now() where id = e.id;
end $$;

revoke all on function capital_morgan.brief_chat_publico(text) from public, anon;
revoke all on function capital_morgan.brief_chat_registrar(text, text, text, text, integer, integer, numeric) from public, anon;
grant execute on function capital_morgan.brief_chat_publico(text) to anon, authenticated, service_role;
grant execute on function capital_morgan.brief_chat_registrar(text, text, text, text, integer, integer, numeric) to anon, authenticated, service_role;

do $$ begin
  alter publication supabase_realtime add table capital_morgan.brief_mensajes;
exception when duplicate_object or undefined_object then null; end $$;

notify pgrst, 'reload schema';
commit;
