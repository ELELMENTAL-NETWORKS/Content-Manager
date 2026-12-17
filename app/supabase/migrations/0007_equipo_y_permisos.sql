-- Content Manager únicamente. Ejecutar tras respaldo e inspección en Korsego.
-- No cambia Auth global, otros esquemas ni usuarios de otros productos.
begin;
set local search_path = capital_morgan, pg_catalog;

create table capital_morgan.miembros (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check (email = lower(trim(email))),
  nombre text not null default '' check (length(nombre) <= 100),
  rol text not null check (rol in ('propietario','administrador','editor','consulta')),
  estado text not null default 'activo' check (estado in ('activo','suspendido')),
  creado_at timestamptz not null default now()
);
create unique index un_propietario_cm on capital_morgan.miembros ((rol)) where rol = 'propietario';
-- El único admin previo se convierte en propietario. Abortamos ante ambigüedad.
do $$
begin
  if (select count(*) from capital_morgan.admins) <> 1 then
    raise exception 'Identificar explícitamente al propietario antes de migrar: admins debe contener exactamente una persona.';
  end if;
  insert into capital_morgan.miembros(id,email,rol)
    select u.id, lower(u.email), 'propietario' from auth.users u
    join capital_morgan.admins a on lower(a.email) = lower(u.email);
  if not exists(select 1 from capital_morgan.miembros where rol='propietario') then
    raise exception 'El propietario previo no tiene una identidad Auth. No se cambió el acceso.';
  end if;
end $$;

create table capital_morgan.invitaciones (
  id uuid primary key default gen_random_uuid(), email text not null check(email=lower(trim(email))),
  rol text not null check(rol in ('administrador','editor','consulta')),
  estado text not null default 'pendiente' check(estado in ('pendiente','aceptada','cancelada')),
  creada_por uuid not null references auth.users(id), creada_at timestamptz not null default now(),
  vence_at timestamptz not null default now()+interval '7 days',
  envio_estado text not null default 'pendiente' check(envio_estado in ('pendiente','solicitado','error')),
  enviada_at timestamptz, aceptada_at timestamptz
);
create unique index invitacion_pendiente_cm on capital_morgan.invitaciones(email) where estado='pendiente';
create table capital_morgan.auditoria_equipo (
  id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id) on delete set null,
  accion text not null, objetivo text not null, datos jsonb not null default '{}', creada_at timestamptz not null default now()
);

create or replace function capital_morgan.tiene_capacidad(p_capacidad text) returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select exists(select 1 from capital_morgan.miembros m where m.id=auth.uid() and m.estado='activo' and
    case p_capacidad when 'leer' then true when 'editar' then m.rol in ('propietario','administrador','editor')
      when 'aprobar' then m.rol='propietario' when 'equipo' then m.rol in ('propietario','administrador')
      when 'distribuir' then m.rol in ('propietario','administrador') else false end);
$$;
create or replace function capital_morgan.mi_acceso() returns table(nombre text,rol text)
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select m.nombre,m.rol from capital_morgan.miembros m where m.id=auth.uid() and m.estado='activo';
$$;
create or replace function capital_morgan.is_admin() returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select capital_morgan.tiene_capacidad('equipo');
$$;
create or replace function capital_morgan.estado_worker() returns table(visto_at timestamptz,url_local text,token text)
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select w.visto_at, w.url_local, case when capital_morgan.tiene_capacidad('aprobar') then w.token else null end
  from capital_morgan.worker_estado w where capital_morgan.tiene_capacidad('leer') limit 1;
$$;

alter table capital_morgan.aprobaciones add column actor_id uuid references auth.users(id) on delete set null;
alter table capital_morgan.notas_tramo add column actor_id uuid references auth.users(id) on delete set null default auth.uid();
alter table capital_morgan.mensajes add column actor_id uuid references auth.users(id) on delete set null default auth.uid();
alter table capital_morgan.trabajos add column creado_por uuid references auth.users(id) on delete set null;
alter table capital_morgan.trabajos add column origen text not null default 'sistema' check(origen in ('sistema','usuario'));

create function capital_morgan.proteger_pieza() returns trigger
language plpgsql set search_path = pg_catalog, capital_morgan as $$
begin
  if current_user in ('postgres','supabase_admin','service_role') or auth.role()='service_role' then return new; end if;
  if capital_morgan.tiene_capacidad('aprobar') then return new; end if;
  if not capital_morgan.tiene_capacidad('editar') then raise exception 'Sin permiso para editar.'; end if;
  if (to_jsonb(new)-array['titulo','pilar','segmento','etapa','consciencia','tipo','guion_md','copy_md','actualizada_at'])
    is distinct from (to_jsonb(old)-array['titulo','pilar','segmento','etapa','consciencia','tipo','guion_md','copy_md','actualizada_at'])
    then raise exception 'Solo Eric puede cambiar aprobaciones y estados editoriales.'; end if;
  -- Cambiar el pilar no puede eludir un corte manual ya exigido.
  if old.pilar='Capital con criterio' and new.pilar is distinct from old.pilar then
    raise exception 'Solo Eric puede cambiar el pilar Capital con criterio.';
  end if;
  return new;
end $$;
create trigger cm_proteger_pieza before update on capital_morgan.piezas for each row execute function capital_morgan.proteger_pieza();

create function capital_morgan.actualizar_perfil(p_nombre text) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
begin
  if not capital_morgan.tiene_capacidad('leer') or length(trim(p_nombre)) not between 1 and 100 then raise exception 'Nombre no válido.'; end if;
  update capital_morgan.miembros set nombre=trim(p_nombre) where id=auth.uid();
end $$;
create function capital_morgan.comprobar_invitacion() returns uuid
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare invitacion uuid;
begin
  if auth.uid() is null then raise exception 'Necesitas iniciar sesión con el correo invitado.'; end if;
  select i.id into invitacion from capital_morgan.invitaciones i
    where i.email=lower(auth.jwt()->>'email') and i.estado='pendiente' and i.vence_at>now()
    and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null);
  if invitacion is null then raise exception 'No hay una invitación vigente para tu correo. Solicita una nueva.'; end if;
  return invitacion;
end $$;
create function capital_morgan.aceptar_invitacion() returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare i capital_morgan.invitaciones; identificador uuid;
begin
  identificador := capital_morgan.comprobar_invitacion();
  select * into i from capital_morgan.invitaciones where id=identificador for update;
  if i.estado<>'pendiente' or i.vence_at<=now() then raise exception 'La invitación ya no está disponible.'; end if;
  if exists(select 1 from capital_morgan.miembros where id=auth.uid() and rol='propietario') then raise exception 'Tu cuenta ya es propietaria.'; end if;
  insert into capital_morgan.miembros(id,email,rol) values(auth.uid(),i.email,i.rol)
    on conflict(id) do update set rol=excluded.rol,estado='activo',email=excluded.email;
  update capital_morgan.invitaciones set estado='aceptada',aceptada_at=now() where id=i.id;
  insert into capital_morgan.auditoria_equipo(actor_id,accion,objetivo) values(auth.uid(),'aceptar',i.email);
end $$;

-- Esta RPC también se usa desde la Edge Function con el JWT del administrador.
create function capital_morgan.preparar_invitacion(p_email text,p_rol text) returns uuid
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare identificador uuid; correo text:=lower(trim(p_email));
begin
  if not capital_morgan.tiene_capacidad('equipo') then raise exception 'Sin permiso para administrar equipo.'; end if;
  if p_rol not in ('administrador','editor','consulta') or correo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(correo)>254 then raise exception 'Correo o rol no válido.'; end if;
  -- Serializar reenvíos de un mismo correo y limitar solicitudes del administrador.
  perform pg_advisory_xact_lock(hashtext(correo));
  if exists(select 1 from capital_morgan.miembros where email=correo) then raise exception 'Esta persona ya pertenece al equipo. Gestiona su acceso desde la lista.'; end if;
  if exists(select 1 from capital_morgan.invitaciones where email=correo and estado='pendiente' and creada_at>now()-interval '60 seconds') then raise exception 'Espera un minuto antes de reenviar.'; end if;
  if (select count(*) from capital_morgan.auditoria_equipo where actor_id=auth.uid() and accion='invitar' and creada_at>now()-interval '1 hour')>=10 then raise exception 'Alcanzaste el límite de invitaciones de esta hora.'; end if;
  update capital_morgan.invitaciones set estado='cancelada' where email=correo and estado='pendiente';
  insert into capital_morgan.invitaciones(email,rol,creada_por) values(correo,p_rol,auth.uid()) returning id into identificador;
  insert into capital_morgan.auditoria_equipo(actor_id,accion,objetivo,datos) values(auth.uid(),'invitar',correo,jsonb_build_object('rol',p_rol));
  return identificador;
end $$;
create function capital_morgan.gestionar_miembro(p_id uuid,p_accion text,p_rol text default null) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare m capital_morgan.miembros;
begin
  if not capital_morgan.tiene_capacidad('equipo') then raise exception 'Sin permiso.'; end if;
  select * into m from capital_morgan.miembros where id=p_id for update;
  if not found or m.rol='propietario' or m.id=auth.uid() then raise exception 'No puedes modificar esta cuenta.'; end if;
  if p_accion='rol' and p_rol in ('administrador','editor','consulta') then update capital_morgan.miembros set rol=p_rol where id=p_id;
  elsif p_accion in ('suspender','reactivar') then update capital_morgan.miembros set estado=case when p_accion='suspender' then 'suspendido' else 'activo' end where id=p_id;
  else raise exception 'Acción o rol no válido.'; end if;
  insert into capital_morgan.auditoria_equipo(actor_id,accion,objetivo,datos) values(auth.uid(),p_accion,m.email,jsonb_build_object('rol',p_rol));
end $$;
create function capital_morgan.cancelar_invitacion(p_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
begin
  if not capital_morgan.tiene_capacidad('equipo') then raise exception 'Sin permiso.'; end if;
  update capital_morgan.invitaciones set estado='cancelada' where id=p_id and estado='pendiente';
  insert into capital_morgan.auditoria_equipo(actor_id,accion,objetivo) values(auth.uid(),'cancelar_invitacion',p_id::text);
end $$;

-- Cola de conversación: los clientes nunca escriben directamente trabajos privilegiados.
create function capital_morgan.encolar_trabajo(p_tipo text,p_pieza text default null,p_hilo uuid default null,p_payload jsonb default '{}') returns uuid
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare identificador uuid;
begin
  if not capital_morgan.tiene_capacidad('editar') then raise exception 'Sin permiso para pedir trabajo.'; end if;
  if p_tipo not in ('chat','scout') then raise exception 'Esta acción debe registrarse mediante una decisión editorial.'; end if;
  if p_tipo='chat' and not exists(select 1 from capital_morgan.hilos where id=p_hilo) then raise exception 'La conversación no existe.'; end if;
  if exists(select 1 from capital_morgan.trabajos where creado_por=auth.uid() and tipo=p_tipo and estado in ('pendiente','en_curso') and hilo_id is not distinct from p_hilo) then raise exception 'Ya hay una solicitud pendiente. Espera su resultado.'; end if;
  if (p_payload-'etapa')<>'{}'::jsonb or (p_payload->>'etapa' is not null and p_payload->>'etapa' not in ('TOFU','MOFU','BOFU')) then raise exception 'Solicitud no válida.'; end if;
  insert into capital_morgan.trabajos(tipo,hilo_id,payload,creado_por,origen) values(p_tipo,p_hilo,p_payload,auth.uid(),'usuario') returning id into identificador;
  return identificador;
end $$;

create function capital_morgan.accion_editorial(p_accion text,p_pieza text default null,p_datos jsonb default '{}') returns text
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare p capital_morgan.piezas; i capital_morgan.ideas; identificador text:=p_pieza;
  puerta text; decision text:='aprobado'; comentario text:=nullif(trim(p_datos->>'comentario'),'');
  carga jsonb:='{}'; autor_nombre text; previo text;
begin
  if not capital_morgan.tiene_capacidad(case when p_accion='nota' then 'editar' else 'aprobar' end) then raise exception 'No tienes permiso para esta decisión.'; end if;
  if p_accion='elegir_idea' then
    select * into i from capital_morgan.ideas where id=(p_datos->>'idea')::uuid for update;
    if not found or i.estado<>'propuesta' then raise exception 'La idea ya se decidió o no está disponible.'; end if;
    identificador:=to_char(now() at time zone 'America/Mexico_City','YYYY-MM-DD')||'_pieza-'||left(gen_random_uuid()::text,8);
    insert into capital_morgan.piezas(id,titulo,estado,ruta,formato,pilar,etapa,consciencia,tipo,siguiente_paso,espera_a)
      values(identificador,i.titulo,'IDEA_OK','A',i.formato,i.pilar,i.etapa,i.consciencia,i.tipo,'El guionista escribe el guion','guionista');
    update capital_morgan.ideas set estado='elegida',pieza_id=identificador where id=i.id;
    puerta:='IDEA_OK'; carga:=jsonb_build_object('puerta',puerta,'idea_id',i.id);
  else
    select * into p from capital_morgan.piezas where id=p_pieza for update;
    if not found then raise exception 'La pieza no existe.'; end if;
    case p_accion
      when 'aprobar_idea' then
        if p.estado<>'IDEA' then raise exception 'La pieza no espera aprobación de idea.'; end if;
        update capital_morgan.piezas set estado='IDEA_OK',siguiente_paso='El guionista escribe el guion',espera_a='guionista' where id=p.id;
        puerta:='IDEA_OK'; carga:=jsonb_build_object('puerta',puerta);
      when 'aprobar_guion' then
        if p.estado<>'GUION' then raise exception 'La pieza no espera aprobación de guion.'; end if;
        if p_datos->>'gancho' is not null and not exists(select 1 from jsonb_array_elements(p.ganchos) g where g->>'id'=p_datos->>'gancho') then raise exception 'El gancho no pertenece al guion.'; end if;
        update capital_morgan.piezas set estado='GUION_OK',gancho_elegido=p_datos->>'gancho',siguiente_paso='Graba y sube el material',espera_a='Eric' where id=p.id;
        puerta:='GUION_OK'; carga:=jsonb_build_object('puerta',puerta,'gancho',p_datos->>'gancho');
      when 'aprobar_corte' then
        if p.estado<>'REVISION' or p.pilar is distinct from 'Capital con criterio' or p.vetada then raise exception 'La pieza no espera esta aprobación de corte.'; end if;
        update capital_morgan.piezas set estado='CORTE_OK',siguiente_paso='Copy y programación',espera_a='copy-publicacion' where id=p.id;
        puerta:='CORTE_OK'; carga:=jsonb_build_object('puerta',puerta);
      when 'cambios' then
        if p.estado not in ('IDEA','GUION') or comentario is null then raise exception 'La pieza no admite estos cambios.'; end if;
        puerta:=case when p.estado='IDEA' then 'IDEA_OK' else 'GUION_OK' end; decision:='cambios'; carga:=jsonb_build_object('cambios',comentario);
        update capital_morgan.piezas set siguiente_paso='El agente corrige con tus comentarios',espera_a='guionista' where id=p.id;
      when 'cambios_corte' then
        if p.estado<>'REVISION' or comentario is null then raise exception 'La pieza no admite estos cambios.'; end if;
        puerta:='CORTE_OK'; decision:='cambios'; carga:=jsonb_build_object('cambios_corte',comentario);
      when 'veto' then
        if p.estado not in ('REVISION','CORTE_OK','COPY_OK','PROGRAMADO') or comentario is null then raise exception 'La pieza no se puede vetar en este estado.'; end if;
        puerta:='VETO'; decision:='veto'; carga:=jsonb_build_object('veto',comentario);
        update capital_morgan.piezas set vetada=true,estado='REVISION',siguiente_paso='Vetada: el editor revisa tu nota',espera_a='editor-video' where id=p.id;
        update capital_morgan.publicaciones set estado='cancelada' where pieza_id=p.id and estado='programada';
      when 'reanudar' then
        if not p.vetada then raise exception 'La pieza no está vetada.'; end if;
        puerta:='VETO'; decision:='reanudar'; carga:='{"reanudar":true}'; update capital_morgan.piezas set vetada=false where id=p.id;
      when 'nota' then
        if comentario is null then raise exception 'Escribe la nota.'; end if;
        insert into capital_morgan.notas_tramo(pieza_id,tramo,texto,actor_id) values(p.id,coalesce(nullif(p_datos->>'tramo',''),'general'),comentario,auth.uid());
        carga:=jsonb_build_object('nota_tramo',jsonb_build_object('tramo',p_datos->>'tramo','texto',comentario));
      when 'descartar' then
        if p.estado in ('PUBLICADO','MEDIDO','DESCARTADA') or comentario is null then raise exception 'No se puede descartar la pieza en este estado.'; end if;
        puerta:='DESCARTE'; decision:='veto'; comentario:='['||p.estado::text||'] '||comentario;
        update capital_morgan.piezas set estado='DESCARTADA',siguiente_paso=comentario,espera_a=null where id=p.id;
        update capital_morgan.trabajos set estado='error',terminada_at=now(),resultado='{"cancelado":"pieza descartada"}' where pieza_id=p.id and estado='pendiente';
        update capital_morgan.publicaciones set estado='cancelada' where pieza_id=p.id and estado='programada';
      when 'recuperar' then
        if p.estado<>'DESCARTADA' then raise exception 'La pieza no está descartada.'; end if;
        select substring(a.comentario from '^\[([A-Z_]+)\]') into previo from capital_morgan.aprobaciones a where a.pieza_id=p.id and a.puerta='DESCARTE' order by a.creada_at desc limit 1;
        previo:=coalesce(previo,'IDEA'); puerta:='RECUPERAR'; decision:='reanudar'; comentario:='Vuelve a '||previo;
        update capital_morgan.piezas set estado=previo::capital_morgan.estado_pieza,siguiente_paso='Recuperada: revisa el siguiente paso',espera_a='Eric' where id=p.id;
      else raise exception 'Acción no válida.';
    end case;
  end if;
  if puerta is not null then
    select coalesce(nullif(nombre,''),email) into autor_nombre from capital_morgan.miembros where id=auth.uid();
    insert into capital_morgan.aprobaciones(pieza_id,puerta,decision,comentario,autor,actor_id) values(identificador,puerta,decision,comentario,autor_nombre,auth.uid());
  end if;
  if p_accion not in ('descartar','recuperar') then insert into capital_morgan.trabajos(tipo,pieza_id,payload,creado_por,origen) values('avanzar',identificador,carga,auth.uid(),'usuario'); end if;
  return case when p_accion='recuperar' then previo else identificador end;
end $$;

-- Quitar el acceso general previo antes de introducir permisos por operación.
do $$ declare t text; begin
  foreach t in array array['piezas','ideas','aprobaciones','notas_tramo','hilos','mensajes','trabajos','eventos','worker_estado','publicaciones','metricas','conexiones','campanas_dm','interacciones_dm','subidas'] loop
    execute format('drop policy if exists solo_admin on capital_morgan.%I',t);
    execute format('create policy cm_leer on capital_morgan.%I for select to authenticated using(capital_morgan.tiene_capacidad(''leer''))',t);
  end loop;
end $$;
drop policy cm_leer on capital_morgan.worker_estado;
create policy cm_worker_propietario on capital_morgan.worker_estado for select to authenticated using(capital_morgan.tiene_capacidad('aprobar'));
drop policy cm_leer on capital_morgan.conexiones;
create policy cm_conexiones on capital_morgan.conexiones for all to authenticated using(capital_morgan.tiene_capacidad('equipo')) with check(capital_morgan.tiene_capacidad('equipo'));
create policy cm_editar_piezas on capital_morgan.piezas for update to authenticated using(capital_morgan.tiene_capacidad('editar')) with check(capital_morgan.tiene_capacidad('editar'));
create policy cm_crear_piezas on capital_morgan.piezas for insert to authenticated with check(capital_morgan.tiene_capacidad('aprobar'));
create policy cm_ideas_insert on capital_morgan.ideas for insert to authenticated with check(capital_morgan.tiene_capacidad('editar') and estado='propuesta');
create policy cm_ideas_update on capital_morgan.ideas for update to authenticated using(capital_morgan.tiene_capacidad('aprobar')) with check(capital_morgan.tiene_capacidad('aprobar'));
create policy cm_hilos on capital_morgan.hilos for insert to authenticated with check(capital_morgan.tiene_capacidad('editar'));
create policy cm_mensajes on capital_morgan.mensajes for insert to authenticated with check(capital_morgan.tiene_capacidad('editar') and rol='eric' and actor_id=auth.uid());
create policy cm_subidas on capital_morgan.subidas for insert to authenticated with check(capital_morgan.tiene_capacidad('editar') and estado='subiendo');
-- El cambio de subidas se restringe con trigger a estado/error, nunca clave/pieza.
create policy cm_subidas_update on capital_morgan.subidas for update to authenticated using(capital_morgan.tiene_capacidad('editar')) with check(capital_morgan.tiene_capacidad('editar'));
create function capital_morgan.proteger_subida() returns trigger language plpgsql set search_path=pg_catalog,capital_morgan as $$ begin
  if auth.role()='service_role' or (auth.role() is null and auth.uid() is null) then return new; end if;
  if new.estado not in ('en_nube','error') or (to_jsonb(new)-array['estado','error']) is distinct from (to_jsonb(old)-array['estado','error']) then raise exception 'Cambio de subida no permitido.'; end if;
  return new;
end $$;
create trigger cm_proteger_subida before update on capital_morgan.subidas for each row execute function capital_morgan.proteger_subida();
create policy cm_metricas on capital_morgan.metricas for all to authenticated using(capital_morgan.tiene_capacidad('distribuir')) with check(capital_morgan.tiene_capacidad('distribuir'));
create policy cm_publicaciones_insert on capital_morgan.publicaciones for insert to authenticated with check(capital_morgan.tiene_capacidad('distribuir'));
create policy cm_publicaciones_update on capital_morgan.publicaciones for update to authenticated using(capital_morgan.tiene_capacidad('distribuir')) with check(capital_morgan.tiene_capacidad('distribuir'));
create policy cm_campanas on capital_morgan.campanas_dm for all to authenticated using(capital_morgan.tiene_capacidad('distribuir')) with check(capital_morgan.tiene_capacidad('distribuir'));

alter table capital_morgan.miembros enable row level security;
alter table capital_morgan.invitaciones enable row level security;
alter table capital_morgan.auditoria_equipo enable row level security;
create policy cm_miembros on capital_morgan.miembros for select to authenticated using(id=auth.uid() or capital_morgan.tiene_capacidad('equipo'));
create policy cm_invitaciones on capital_morgan.invitaciones for select to authenticated using(capital_morgan.tiene_capacidad('equipo'));
create policy cm_auditoria on capital_morgan.auditoria_equipo for select to authenticated using(capital_morgan.tiene_capacidad('equipo'));
grant select on capital_morgan.miembros,capital_morgan.invitaciones,capital_morgan.auditoria_equipo to authenticated;
grant all on capital_morgan.miembros,capital_morgan.invitaciones,capital_morgan.auditoria_equipo to service_role;
-- Las funciones SECURITY DEFINER no deben ser ejecutables por anon/PUBLIC.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='capital_morgan' and p.proname in ('tiene_capacidad','mi_acceso','estado_worker','actualizar_perfil','comprobar_invitacion','aceptar_invitacion','preparar_invitacion','gestionar_miembro','cancelar_invitacion','encolar_trabajo','accion_editorial') loop
    execute format('revoke all on function %s from public,anon',f.firma);
    execute format('grant execute on function %s to authenticated,service_role',f.firma);
  end loop;
end $$;
notify pgrst,'reload schema';
-- Limitar también los envíos de recuperación solicitados por un administrador.
create function capital_morgan.registrar_recuperacion(p_id uuid) returns void
language plpgsql security definer set search_path=pg_catalog,capital_morgan as $$
begin
  if not capital_morgan.tiene_capacidad('equipo') or not exists(select 1 from capital_morgan.miembros where id=p_id and estado='activo' and rol<>'propietario') then raise exception 'Miembro no disponible.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_id::text));
  if exists(select 1 from capital_morgan.auditoria_equipo where accion='recuperacion' and objetivo=p_id::text and creada_at>now()-interval '60 seconds') then raise exception 'Espera un minuto antes de volver a enviar.'; end if;
  insert into capital_morgan.auditoria_equipo(actor_id,accion,objetivo) values(auth.uid(),'recuperacion',p_id::text);
end $$;
revoke all on function capital_morgan.registrar_recuperacion(uuid) from public,anon;
grant execute on function capital_morgan.registrar_recuperacion(uuid) to authenticated,service_role;

-- Protecciones de publicación se aplican también a llamadas directas a la API.
create unique index cm_una_salida_pendiente on capital_morgan.publicaciones(pieza_id,red) where estado='programada';
create function capital_morgan.proteger_publicacion() returns trigger
language plpgsql set search_path=pg_catalog,capital_morgan as $$
declare p capital_morgan.piezas;
begin
  if current_user in ('postgres','supabase_admin','service_role') or auth.role()='service_role' then return new; end if;
  if not capital_morgan.tiene_capacidad('distribuir') then raise exception 'Sin permiso para publicar.'; end if;
  if TG_OP='UPDATE' then
    if old.estado<>'programada' or new.estado<>'cancelada' or (to_jsonb(new)-'estado') is distinct from (to_jsonb(old)-'estado') then raise exception 'Solo puedes cancelar publicaciones pendientes.'; end if;
    return new;
  end if;
  select * into p from capital_morgan.piezas where id=new.pieza_id for update;
  if p.id is null or p.vetada or p.estado not in ('CORTE_OK','COPY_OK','PROGRAMADO','PUBLICADO','MEDIDO') then raise exception 'La pieza no está aprobada para publicar.'; end if;
  if new.estado='programada' then
    if p.render_nube is null or new.programada_at is null or new.programada_at<now()+interval '24 hours' then raise exception 'Se necesita un render final y al menos 24 horas para revisar la salida.'; end if;
  elsif new.estado<>'publicada' then raise exception 'Estado de publicación no permitido.'; end if;
  if p.pilar='Capital con criterio' and not exists(select 1 from capital_morgan.aprobaciones where pieza_id=p.id and puerta='CORTE_OK' and decision='aprobado' and autor<>'auto') then raise exception 'Falta la aprobación de corte de Eric.'; end if;
  return new;
end $$;
create trigger cm_proteger_publicacion before insert or update on capital_morgan.publicaciones for each row execute function capital_morgan.proteger_publicacion();

-- La fecha de la pieza y su salida no pueden quedar a medias al programar/cancelar.
create function capital_morgan.reflejar_salida() returns trigger
language plpgsql security definer set search_path=pg_catalog,capital_morgan as $$
begin
  if new.estado='programada' then
    update capital_morgan.piezas set estado='PROGRAMADO',salida_at=(select min(programada_at) from capital_morgan.publicaciones where pieza_id=new.pieza_id and estado='programada') where id=new.pieza_id and estado in ('CORTE_OK','COPY_OK','PROGRAMADO');
  elsif new.estado='publicada' then
    update capital_morgan.piezas set estado='PUBLICADO' where id=new.pieza_id and estado in ('CORTE_OK','COPY_OK','PROGRAMADO');
  elsif new.estado='cancelada' and not exists(select 1 from capital_morgan.publicaciones where pieza_id=new.pieza_id and estado in ('programada','publicando')) then
    update capital_morgan.piezas set estado='COPY_OK',salida_at=null where id=new.pieza_id and estado='PROGRAMADO';
  end if;
  return new;
end $$;
revoke all on function capital_morgan.reflejar_salida() from public,anon,authenticated;
create trigger cm_reflejar_salida after insert or update on capital_morgan.publicaciones for each row execute function capital_morgan.reflejar_salida();

alter table capital_morgan.trabajos add column solicitud uuid unique;
create function capital_morgan.enviar_mensaje(p_hilo uuid,p_texto text,p_etapa text,p_solicitud uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,capital_morgan as $$
declare hilo uuid:=p_hilo; existente uuid;
begin
  if not capital_morgan.tiene_capacidad('editar') then raise exception 'Sin permiso para conversar.'; end if;
  if p_solicitud is null or length(trim(p_texto)) not between 1 and 20000 or (p_etapa is not null and p_etapa not in ('TOFU','MOFU','BOFU')) then raise exception 'Mensaje no válido.'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select hilo_id into existente from capital_morgan.trabajos where solicitud=p_solicitud and creado_por=auth.uid();
  if existente is not null then return existente; end if;
  if hilo is null then insert into capital_morgan.hilos(titulo) values(left(trim(p_texto),60)) returning id into hilo;
  elsif not exists(select 1 from capital_morgan.hilos where id=hilo) then raise exception 'La conversación ya no existe.'; end if;
  if exists(select 1 from capital_morgan.trabajos where hilo_id=hilo and estado in ('pendiente','en_curso')) then raise exception 'Ya hay una respuesta en proceso en esta conversación.'; end if;
  insert into capital_morgan.mensajes(hilo_id,rol,contenido,actor_id) values(hilo,'eric',trim(p_texto),auth.uid());
  insert into capital_morgan.trabajos(tipo,hilo_id,payload,creado_por,origen,solicitud) values('chat',hilo,jsonb_build_object('etapa',p_etapa),auth.uid(),'usuario',p_solicitud);
  return hilo;
end $$;
revoke all on function capital_morgan.enviar_mensaje(uuid,text,text,uuid) from public,anon;
grant execute on function capital_morgan.enviar_mensaje(uuid,text,text,uuid) to authenticated,service_role;
commit;
