-- Content Manager · Cuentas, clientes, brief y onboarding. Solo esquema capital_morgan.
-- Requiere 0007 (miembros, tiene_capacidad). Ejecutar tras respaldo, con OK de Eric.
-- No cambia Auth global, otros esquemas ni las políticas de las tablas existentes.
--
-- Modelo:
--   cuenta           → una persona, agencia o empresa que usa la herramienta (Capital Morgan es la cuenta principal).
--   miembros_cuenta  → su equipo: admin (todo dentro de su cuenta) u operador (llena briefs y marca onboarding).
--   clientes         → marcas a las que cada cuenta les hace contenido (puede ser ella misma).
--   superadmin       → el propietario de Content Manager (miembros.rol='propietario'): ve y administra todas las cuentas.
-- Aislamiento: nadie fuera de una cuenta ve sus clientes, briefs, enlaces ni equipo.
-- Las cuentas que no son Capital Morgan NO entran a piezas/ideas/publicaciones (esas siguen con la tabla miembros de 0007).
-- anon (cliente final sin cuenta) → solo con un enlace vigente: leer y llenar SU brief hasta enviarlo.
begin;
set local search_path = capital_morgan, pg_catalog;

-- ── Cuentas y su equipo ─────────────────────────────────────────────────────
create table capital_morgan.cuentas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  estado text not null default 'activa' check (estado in ('activa','suspendida')),
  plan text check (length(plan) <= 120),
  principal boolean not null default false,
  creada_por uuid references auth.users(id) on delete set null default auth.uid(),
  creada_at timestamptz not null default now()
);
create unique index cuenta_principal_cm on capital_morgan.cuentas((principal)) where principal;

create table capital_morgan.miembros_cuenta (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references capital_morgan.cuentas(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and length(email) <= 254),
  usuario_id uuid references auth.users(id) on delete cascade,
  nombre text not null default '' check (length(nombre) <= 100),
  rol text not null check (rol in ('admin','operador')),
  estado text not null default 'pendiente' check (estado in ('pendiente','activo','suspendido')),
  envio_estado text not null default 'pendiente' check (envio_estado in ('pendiente','solicitado','error')),
  enviada_at timestamptz,
  invitado_por uuid references auth.users(id) on delete set null,
  creado_at timestamptz not null default now(),
  aceptado_at timestamptz,
  unique (cuenta_id, email)
);
create unique index miembro_cuenta_usuario_cm on capital_morgan.miembros_cuenta(cuenta_id, usuario_id) where usuario_id is not null;
create index miembro_cuenta_email_cm on capital_morgan.miembros_cuenta(email) where estado = 'pendiente';

create table capital_morgan.auditoria_cuentas (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid references capital_morgan.cuentas(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  accion text not null, objetivo text not null, datos jsonb not null default '{}',
  creada_at timestamptz not null default now()
);

create function capital_morgan.es_superadmin() returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select exists(select 1 from capital_morgan.miembros m where m.id = auth.uid() and m.estado = 'activo' and m.rol = 'propietario');
$$;

-- Rol efectivo en una cuenta: 'admin' | 'operador' | null. El superadmin es admin en todas.
create function capital_morgan.rol_cuenta(p_cuenta uuid) returns text
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select case
    when capital_morgan.es_superadmin() and exists(select 1 from capital_morgan.cuentas where id = p_cuenta) then 'admin'
    else (select mc.rol from capital_morgan.miembros_cuenta mc join capital_morgan.cuentas c on c.id = mc.cuenta_id
          where mc.cuenta_id = p_cuenta and mc.usuario_id = auth.uid() and mc.estado = 'activo' and c.estado = 'activa')
  end;
$$;

-- leer / editar → admin u operador · admin → solo admin
create function capital_morgan.puede_cuenta(p_cuenta uuid, p_capacidad text) returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select coalesce(case p_capacidad when 'leer' then r in ('admin','operador') when 'editar' then r in ('admin','operador')
    when 'admin' then r = 'admin' else false end, false)
  from (select capital_morgan.rol_cuenta(p_cuenta) r) x;
$$;

create function capital_morgan.mis_cuentas() returns table(id uuid, nombre text, rol text, estado text, principal boolean)
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select c.id, c.nombre, 'admin'::text, c.estado, c.principal from capital_morgan.cuentas c where capital_morgan.es_superadmin()
  union all
  select c.id, c.nombre, mc.rol, c.estado, c.principal from capital_morgan.miembros_cuenta mc join capital_morgan.cuentas c on c.id = mc.cuenta_id
    where not capital_morgan.es_superadmin() and mc.usuario_id = auth.uid() and mc.estado = 'activo' and c.estado = 'activa';
$$;

-- Correo verificado de la sesión (nunca el que diga el JWT sin verificar).
create function capital_morgan.correo_verificado() returns text
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select lower(u.email) from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

-- Al entrar, las invitaciones pendientes a su correo verificado se activan.
create function capital_morgan.vincular_cuentas() returns int
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare correo text := capital_morgan.correo_verificado(); n int;
begin
  if correo is null then return 0; end if;
  update capital_morgan.miembros_cuenta set usuario_id = auth.uid(), estado = 'activo', aceptado_at = now()
    where email = correo and estado = 'pendiente' and usuario_id is null
      and not exists(select 1 from capital_morgan.miembros_cuenta o where o.cuenta_id = miembros_cuenta.cuenta_id and o.usuario_id = auth.uid());
  get diagnostics n = row_count;
  return n;
end $$;

-- Para la página /auth/invitacion: qué invitaciones tiene pendientes esta sesión (sin lanzar error).
create function capital_morgan.comprobar_invitaciones() returns jsonb
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select jsonb_build_object(
    'equipo', exists(select 1 from capital_morgan.invitaciones i where i.email = capital_morgan.correo_verificado() and i.estado = 'pendiente' and i.vence_at > now()),
    'cuentas', (select count(*) from capital_morgan.miembros_cuenta mc where mc.email = capital_morgan.correo_verificado() and mc.estado = 'pendiente'));
$$;

create function capital_morgan.crear_cuenta(p_nombre text, p_plan text default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare identificador uuid;
begin
  if not capital_morgan.es_superadmin() then raise exception 'Solo la administración de Content Manager crea cuentas.'; end if;
  if (select count(*) from capital_morgan.cuentas where creada_por = auth.uid() and creada_at > now() - interval '1 hour') >= 30 then
    raise exception 'Alcanzaste el límite de cuentas nuevas de esta hora.';
  end if;
  insert into capital_morgan.cuentas(nombre, plan) values (trim(p_nombre), nullif(trim(p_plan), '')) returning id into identificador;
  insert into capital_morgan.auditoria_cuentas(cuenta_id, actor_id, accion, objetivo) values (identificador, auth.uid(), 'crear_cuenta', trim(p_nombre));
  return identificador;
end $$;

-- Nombre: admin de la cuenta. Estado y plan: solo superadmin.
create function capital_morgan.actualizar_cuenta(p_cuenta uuid, p_nombre text, p_estado text default null, p_plan text default null) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare c capital_morgan.cuentas;
begin
  select * into c from capital_morgan.cuentas where id = p_cuenta for update;
  if not found or not capital_morgan.puede_cuenta(p_cuenta, 'admin') then raise exception 'Sin permiso.'; end if;
  -- null = sin cambio; '' en plan = quitarlo.
  if ((p_estado is not null and p_estado is distinct from c.estado) or (p_plan is not null and nullif(trim(p_plan), '') is distinct from c.plan))
     and not capital_morgan.es_superadmin() then
    raise exception 'Solo la administración de Content Manager cambia el estado o el plan.';
  end if;
  if c.principal and coalesce(p_estado, c.estado) <> 'activa' then raise exception 'La cuenta principal no se puede suspender.'; end if;
  update capital_morgan.cuentas set nombre = trim(p_nombre), estado = coalesce(p_estado, estado),
    plan = case when p_plan is null then plan else nullif(trim(p_plan), '') end where id = p_cuenta;
  insert into capital_morgan.auditoria_cuentas(cuenta_id, actor_id, accion, objetivo, datos)
    values (p_cuenta, auth.uid(), 'actualizar_cuenta', trim(p_nombre), jsonb_build_object('estado', coalesce(p_estado, c.estado)));
end $$;

-- La usa la Edge Function cm-equipo con el JWT de quien invita; el permiso se decide aquí.
create function capital_morgan.preparar_invitacion_cuenta(p_cuenta uuid, p_email text, p_rol text) returns uuid
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare correo text := lower(trim(p_email)); m capital_morgan.miembros_cuenta; identificador uuid;
begin
  if not capital_morgan.puede_cuenta(p_cuenta, 'admin') then raise exception 'Solo quien administra la cuenta puede invitar.'; end if;
  if p_rol not in ('admin','operador') or correo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(correo) > 254 then
    raise exception 'Correo o rol no válido.';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_cuenta::text || correo));
  if (select count(*) from capital_morgan.auditoria_cuentas where actor_id = auth.uid() and accion = 'invitar' and creada_at > now() - interval '1 hour') >= 20 then
    raise exception 'Alcanzaste el límite de invitaciones de esta hora.';
  end if;
  select * into m from capital_morgan.miembros_cuenta where cuenta_id = p_cuenta and email = correo for update;
  if found and m.estado <> 'pendiente' then raise exception 'Esta persona ya pertenece a la cuenta. Gestiona su acceso desde la lista.'; end if;
  if found and m.enviada_at > now() - interval '60 seconds' then raise exception 'Espera un minuto antes de reenviar.'; end if;
  if found then
    update capital_morgan.miembros_cuenta set rol = p_rol, envio_estado = 'pendiente', invitado_por = auth.uid() where id = m.id returning id into identificador;
  else
    insert into capital_morgan.miembros_cuenta(cuenta_id, email, rol, invitado_por) values (p_cuenta, correo, p_rol, auth.uid()) returning id into identificador;
  end if;
  insert into capital_morgan.auditoria_cuentas(cuenta_id, actor_id, accion, objetivo, datos) values (p_cuenta, auth.uid(), 'invitar', correo, jsonb_build_object('rol', p_rol));
  return identificador;
end $$;

create function capital_morgan.gestionar_miembro_cuenta(p_id uuid, p_accion text, p_rol text default null) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare m capital_morgan.miembros_cuenta;
begin
  select * into m from capital_morgan.miembros_cuenta where id = p_id for update;
  if not found or not capital_morgan.puede_cuenta(m.cuenta_id, 'admin') then raise exception 'Sin permiso.'; end if;
  if m.usuario_id = auth.uid() then raise exception 'No puedes cambiar tu propio acceso.'; end if;
  perform pg_advisory_xact_lock(hashtext(m.cuenta_id::text));
  if p_accion = 'rol' and p_rol in ('admin','operador') then update capital_morgan.miembros_cuenta set rol = p_rol where id = p_id;
  elsif p_accion = 'suspender' and m.estado = 'activo' then update capital_morgan.miembros_cuenta set estado = 'suspendido' where id = p_id;
  elsif p_accion = 'reactivar' and m.estado = 'suspendido' then update capital_morgan.miembros_cuenta set estado = 'activo' where id = p_id;
  elsif p_accion = 'quitar' then delete from capital_morgan.miembros_cuenta where id = p_id;
  else raise exception 'Acción o rol no válido.'; end if;
  if not exists(select 1 from capital_morgan.miembros_cuenta where cuenta_id = m.cuenta_id and rol = 'admin' and estado in ('activo','pendiente')) then
    raise exception 'La cuenta debe conservar al menos una persona administradora.';
  end if;
  insert into capital_morgan.auditoria_cuentas(cuenta_id, actor_id, accion, objetivo, datos) values (m.cuenta_id, auth.uid(), p_accion, m.email, jsonb_build_object('rol', p_rol));
end $$;

create function capital_morgan.actualizar_perfil_cuenta(p_nombre text) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
begin
  if length(trim(p_nombre)) not between 1 and 100 then raise exception 'Nombre no válido.'; end if;
  update capital_morgan.miembros_cuenta set nombre = trim(p_nombre) where usuario_id = auth.uid();
end $$;

-- Capital Morgan se vuelve la cuenta principal y su equipo actual pasa a ella.
do $$
declare principal_id uuid; propietario uuid;
begin
  select id into propietario from capital_morgan.miembros where rol = 'propietario';
  insert into capital_morgan.cuentas(nombre, principal, creada_por) values ('Capital Morgan', true, propietario) returning id into principal_id;
  insert into capital_morgan.miembros_cuenta(cuenta_id, email, usuario_id, nombre, rol, estado, aceptado_at)
    select principal_id, m.email, m.id, m.nombre,
      case when m.rol in ('propietario','administrador') then 'admin' else 'operador' end,
      case when m.estado = 'activo' then 'activo' else 'suspendido' end, now()
    from capital_morgan.miembros m where m.rol in ('propietario','administrador','editor');
end $$;

-- ── Clientes ────────────────────────────────────────────────────────────────
create table capital_morgan.clientes (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references capital_morgan.cuentas(id) on delete restrict,
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  -- slug = carpeta de la marca (en Capital Morgan: content-manager/marcas/<slug>). Único dentro de cada cuenta.
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  tipo text not null default 'empresa' check (tipo in ('empresa','marca_personal','creador')),
  estado text not null default 'onboarding' check (estado in ('prospecto','onboarding','activo','pausado','baja')),
  contacto_nombre text check (length(contacto_nombre) <= 120),
  contacto_correo text check (contacto_correo is null or (contacto_correo = lower(trim(contacto_correo)) and length(contacto_correo) <= 254)),
  contacto_telefono text check (length(contacto_telefono) <= 40),
  plan text check (length(plan) <= 120),
  notas text check (length(notas) <= 5000),
  -- {"<paso>": {"hecho": true, "at": "...", "por": "<nombre>"}}; pasos válidos en marcar_paso_onboarding
  onboarding jsonb not null default '{}' check (jsonb_typeof(onboarding) = 'object'),
  creado_por uuid references auth.users(id) on delete set null default auth.uid(),
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now(),
  unique (cuenta_id, slug)
);
create index clientes_cuenta_cm on capital_morgan.clientes(cuenta_id);

create table capital_morgan.briefs (
  cliente_id uuid primary key references capital_morgan.clientes(id) on delete cascade,
  -- Respuestas por clave de campo (src/lib/brief.ts). Texto libre; tope de tamaño.
  respuestas jsonb not null default '{}' check (jsonb_typeof(respuestas) = 'object' and length(respuestas::text) <= 100000),
  estado text not null default 'borrador' check (estado in ('borrador','enviado','aprobado')),
  enviado_at timestamptz,
  aprobado_at timestamptz,
  aprobado_por uuid references auth.users(id) on delete set null,
  actualizado_por uuid references auth.users(id) on delete set null,
  actualizado_origen text not null default 'equipo' check (actualizado_origen in ('equipo','cliente')),
  actualizado_at timestamptz not null default now()
);

-- Enlace secreto para que el cliente llene su brief sin cuenta. Solo se guarda el hash del token.
create table capital_morgan.enlaces_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references capital_morgan.clientes(id) on delete cascade,
  token_hash text not null unique,
  estado text not null default 'activo' check (estado in ('activo','revocado')),
  vence_at timestamptz not null,
  usos int not null default 0,
  ultimo_uso_at timestamptz,
  creado_por uuid references auth.users(id) on delete set null,
  creado_at timestamptz not null default now()
);
create unique index enlace_activo_cm on capital_morgan.enlaces_cliente(cliente_id) where estado = 'activo';

-- Cada cliente nace con su brief vacío.
create function capital_morgan.crear_brief_cliente() returns trigger
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
begin
  insert into capital_morgan.briefs(cliente_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger cm_crear_brief after insert on capital_morgan.clientes for each row execute function capital_morgan.crear_brief_cliente();

-- Cuenta y slug no cambian; el onboarding solo cambia por RPC.
create function capital_morgan.proteger_cliente() returns trigger
language plpgsql set search_path = pg_catalog, capital_morgan as $$
begin
  if current_user in ('postgres','supabase_admin','service_role') or auth.role() = 'service_role' then
    new.actualizado_at := now(); return new;
  end if;
  if new.cuenta_id is distinct from old.cuenta_id then raise exception 'Un cliente no se puede mover de cuenta.'; end if;
  if new.slug is distinct from old.slug then raise exception 'El identificador de la marca no se puede cambiar.'; end if;
  if (new.onboarding is distinct from old.onboarding or new.creado_por is distinct from old.creado_por or new.creado_at is distinct from old.creado_at)
     and current_setting('capital_morgan.rpc', true) is distinct from 'onboarding' then
    raise exception 'Usa los pasos de onboarding para cambiar el avance.';
  end if;
  new.actualizado_at := now();
  return new;
end $$;
create trigger cm_proteger_cliente before update on capital_morgan.clientes for each row execute function capital_morgan.proteger_cliente();

create function capital_morgan.cuenta_de_cliente(p_cliente uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select cuenta_id from capital_morgan.clientes where id = p_cliente;
$$;

create function capital_morgan.nombre_actor(p_cuenta uuid) returns text
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select coalesce(
    (select coalesce(nullif(nombre,''), email) from capital_morgan.miembros_cuenta where cuenta_id = p_cuenta and usuario_id = auth.uid()),
    (select coalesce(nullif(nombre,''), email) from capital_morgan.miembros where id = auth.uid()),
    'Equipo');
$$;

-- ── RPC del equipo de cada cuenta ───────────────────────────────────────────
create function capital_morgan.guardar_brief(p_cliente uuid, p_respuestas jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare b capital_morgan.briefs; cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'editar') then raise exception 'Sin permiso para editar el brief.'; end if;
  if jsonb_typeof(p_respuestas) <> 'object' or exists(select 1 from jsonb_object_keys(p_respuestas) k where k !~ '^[a-z0-9_]{1,40}$') then
    raise exception 'Respuestas no válidas.';
  end if;
  select * into b from capital_morgan.briefs where cliente_id = p_cliente for update;
  if not found then raise exception 'Cliente no encontrado.'; end if;
  if b.estado = 'aprobado' and not capital_morgan.puede_cuenta(cuenta, 'admin') then
    raise exception 'El brief ya está aprobado. Pide a un admin de tu cuenta que lo reabra.';
  end if;
  update capital_morgan.briefs set respuestas = p_respuestas, actualizado_por = auth.uid(), actualizado_origen = 'equipo', actualizado_at = now()
    where cliente_id = p_cliente;
end $$;

-- Aprueba o reabre el admin de la cuenta dueña del cliente (o el superadmin).
create function capital_morgan.cambiar_estado_brief(p_cliente uuid, p_estado text) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'admin') then raise exception 'Sin permiso para aprobar o reabrir el brief.'; end if;
  if p_estado not in ('borrador','aprobado') then raise exception 'Estado no válido.'; end if;
  update capital_morgan.briefs set estado = p_estado,
    aprobado_at = case when p_estado = 'aprobado' then now() end,
    aprobado_por = case when p_estado = 'aprobado' then auth.uid() end
    where cliente_id = p_cliente;
end $$;

create function capital_morgan.marcar_paso_onboarding(p_cliente uuid, p_paso text, p_hecho boolean) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'editar') then raise exception 'Sin permiso.'; end if;
  if p_paso not in ('contrato','kickoff','brief','accesos','recursos','estilo','muestra','calendario','primer_video') then
    raise exception 'Paso no válido.';
  end if;
  perform set_config('capital_morgan.rpc', 'onboarding', true);
  update capital_morgan.clientes set onboarding = case when p_hecho
      then onboarding || jsonb_build_object(p_paso, jsonb_build_object('hecho', true, 'at', now(), 'por', capital_morgan.nombre_actor(cuenta)))
      else onboarding - p_paso end
    where id = p_cliente;
  perform set_config('capital_morgan.rpc', '', true);
end $$;

-- Devuelve el token UNA sola vez; en la base solo queda su hash.
create function capital_morgan.crear_enlace_cliente(p_cliente uuid, p_dias int default 30) returns text
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare token text; cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'admin') then raise exception 'Sin permiso para crear enlaces.'; end if;
  if p_dias not between 1 and 90 then raise exception 'La vigencia debe ser de 1 a 90 días.'; end if;
  if not exists(select 1 from capital_morgan.clientes where id = p_cliente and estado <> 'baja') then raise exception 'Cliente no disponible.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_cliente::text));
  if (select count(*) from capital_morgan.enlaces_cliente where creado_por = auth.uid() and creado_at > now() - interval '1 hour') >= 20 then
    raise exception 'Alcanzaste el límite de enlaces de esta hora.';
  end if;
  update capital_morgan.enlaces_cliente set estado = 'revocado' where cliente_id = p_cliente and estado = 'activo';
  token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into capital_morgan.enlaces_cliente(cliente_id, token_hash, vence_at, creado_por)
    values (p_cliente, encode(sha256(convert_to(token, 'UTF8')), 'hex'), now() + make_interval(days => p_dias), auth.uid());
  return token;
end $$;

create function capital_morgan.revocar_enlace_cliente(p_cliente uuid) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'admin') then raise exception 'Sin permiso.'; end if;
  update capital_morgan.enlaces_cliente set estado = 'revocado' where cliente_id = p_cliente and estado = 'activo';
end $$;

-- ── RPC públicas (cliente final sin cuenta, con enlace) ──────────────────────
create function capital_morgan.enlace_vigente(p_token text) returns capital_morgan.enlaces_cliente
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Este enlace no es válido o ya venció. Pide uno nuevo a tu equipo.'; end if;
  select * into e from capital_morgan.enlaces_cliente
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and estado = 'activo' and vence_at > now()
    for update;
  if not found or exists(select 1 from capital_morgan.clientes c join capital_morgan.cuentas a on a.id = c.cuenta_id
                         where c.id = e.cliente_id and (c.estado = 'baja' or a.estado <> 'activa')) then
    raise exception 'Este enlace no es válido o ya venció. Pide uno nuevo a tu equipo.';
  end if;
  return e;
end $$;

create function capital_morgan.brief_publico(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente; r jsonb;
begin
  e := capital_morgan.enlace_vigente(p_token);
  update capital_morgan.enlaces_cliente set ultimo_uso_at = now() where id = e.id;
  select jsonb_build_object('nombre', c.nombre, 'tipo', c.tipo, 'equipo', a.nombre, 'estado', b.estado, 'respuestas', b.respuestas,
      'enviado_at', b.enviado_at, 'vence_at', e.vence_at)
    into r from capital_morgan.clientes c join capital_morgan.briefs b on b.cliente_id = c.id join capital_morgan.cuentas a on a.id = c.cuenta_id
    where c.id = e.cliente_id;
  return r;
end $$;

create function capital_morgan.guardar_brief_publico(p_token text, p_respuestas jsonb, p_enviar boolean default false) returns text
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente; b capital_morgan.briefs;
begin
  e := capital_morgan.enlace_vigente(p_token);
  if e.usos >= 500 then raise exception 'Este enlace alcanzó su límite de guardados. Pide uno nuevo a tu equipo.'; end if;
  if p_respuestas is null or jsonb_typeof(p_respuestas) <> 'object' or length(p_respuestas::text) > 100000
     or exists(select 1 from jsonb_object_keys(p_respuestas) k where k !~ '^[a-z0-9_]{1,40}$') then
    raise exception 'Respuestas no válidas.';
  end if;
  select * into b from capital_morgan.briefs where cliente_id = e.cliente_id for update;
  if b.estado <> 'borrador' then raise exception 'Este brief ya fue enviado. Si necesitas cambiar algo, escríbele a tu equipo.'; end if;
  update capital_morgan.enlaces_cliente set usos = usos + 1, ultimo_uso_at = now() where id = e.id;
  update capital_morgan.briefs set respuestas = p_respuestas, actualizado_por = null, actualizado_origen = 'cliente', actualizado_at = now(),
      estado = case when p_enviar then 'enviado' else 'borrador' end,
      enviado_at = case when p_enviar then now() else enviado_at end
    where cliente_id = e.cliente_id;
  if p_enviar then
    perform set_config('capital_morgan.rpc', 'onboarding', true);
    update capital_morgan.clientes set onboarding = onboarding || jsonb_build_object('brief', jsonb_build_object('hecho', true, 'at', now(), 'por', 'Cliente'))
      where id = e.cliente_id;
    perform set_config('capital_morgan.rpc', '', true);
  end if;
  return case when p_enviar then 'enviado' else 'borrador' end;
end $$;

-- ── Seguridad por fila: todo se decide por cuenta ───────────────────────────
alter table capital_morgan.cuentas enable row level security;
alter table capital_morgan.miembros_cuenta enable row level security;
alter table capital_morgan.auditoria_cuentas enable row level security;
alter table capital_morgan.clientes enable row level security;
alter table capital_morgan.briefs enable row level security;
alter table capital_morgan.enlaces_cliente enable row level security;
create policy cm_cuentas_leer on capital_morgan.cuentas for select to authenticated using (capital_morgan.puede_cuenta(id, 'leer'));
create policy cm_miembros_cuenta_leer on capital_morgan.miembros_cuenta for select to authenticated using (usuario_id = auth.uid() or capital_morgan.puede_cuenta(cuenta_id, 'leer'));
create policy cm_auditoria_cuentas_leer on capital_morgan.auditoria_cuentas for select to authenticated using (capital_morgan.puede_cuenta(cuenta_id, 'admin'));
create policy cm_clientes_leer on capital_morgan.clientes for select to authenticated using (capital_morgan.puede_cuenta(cuenta_id, 'leer'));
create policy cm_clientes_crear on capital_morgan.clientes for insert to authenticated with check (capital_morgan.puede_cuenta(cuenta_id, 'admin'));
create policy cm_clientes_editar on capital_morgan.clientes for update to authenticated using (capital_morgan.puede_cuenta(cuenta_id, 'admin')) with check (capital_morgan.puede_cuenta(cuenta_id, 'admin'));
create policy cm_briefs_leer on capital_morgan.briefs for select to authenticated using (capital_morgan.puede_cuenta(capital_morgan.cuenta_de_cliente(cliente_id), 'leer'));
create policy cm_enlaces_leer on capital_morgan.enlaces_cliente for select to authenticated using (capital_morgan.puede_cuenta(capital_morgan.cuenta_de_cliente(cliente_id), 'admin'));
revoke all on capital_morgan.cuentas, capital_morgan.miembros_cuenta, capital_morgan.auditoria_cuentas,
  capital_morgan.clientes, capital_morgan.briefs, capital_morgan.enlaces_cliente from public, anon, authenticated;
grant select on capital_morgan.cuentas, capital_morgan.miembros_cuenta, capital_morgan.auditoria_cuentas, capital_morgan.briefs to authenticated;
grant select, insert, update on capital_morgan.clientes to authenticated;
-- El hash del token no sale a la app.
grant select (id, cliente_id, estado, vence_at, usos, ultimo_uso_at, creado_por, creado_at) on capital_morgan.enlaces_cliente to authenticated;
grant all on capital_morgan.cuentas, capital_morgan.miembros_cuenta, capital_morgan.auditoria_cuentas,
  capital_morgan.clientes, capital_morgan.briefs, capital_morgan.enlaces_cliente to service_role;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as firma, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'capital_morgan' and p.proname in ('es_superadmin','rol_cuenta','puede_cuenta','mis_cuentas','correo_verificado','vincular_cuentas',
      'comprobar_invitaciones','crear_cuenta','actualizar_cuenta','preparar_invitacion_cuenta','gestionar_miembro_cuenta','actualizar_perfil_cuenta',
      'crear_brief_cliente','proteger_cliente','cuenta_de_cliente','nombre_actor','guardar_brief','cambiar_estado_brief','marcar_paso_onboarding',
      'crear_enlace_cliente','revocar_enlace_cliente','enlace_vigente','brief_publico','guardar_brief_publico') loop
    execute format('revoke all on function %s from public, anon', f.firma);
    if f.proname in ('brief_publico','guardar_brief_publico') then
      execute format('grant execute on function %s to anon, authenticated, service_role', f.firma);
    elsif f.proname not in ('crear_brief_cliente','proteger_cliente','enlace_vigente','correo_verificado') then
      execute format('grant execute on function %s to authenticated, service_role', f.firma);
    end if;
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array['cuentas','miembros_cuenta','clientes','briefs','enlaces_cliente'] loop
    begin execute format('alter publication supabase_realtime add table capital_morgan.%I', t);
    exception when duplicate_object or undefined_object then null; end;
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
