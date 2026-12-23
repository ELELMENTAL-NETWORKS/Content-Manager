-- Content Manager · Biblioteca: catálogo de formatos de video y banco de ganchos (PLAN_ONBOARDING_MARCA.md §3 y §4). Solo esquema capital_morgan.
-- Requiere 0008. Ejecutar tras respaldo, con OK de Eric, ANTES de publicar la app con la página /biblioteca.
-- Quién ve qué (Eric, 2026-12-23):
--   · cuenta_id null = patrón GLOBAL: lo ven todas las cuentas activas y solo lo edita el equipo de la cuenta principal (Capital Morgan) o el superadmin.
--   · cuenta_id = una cuenta: patrón PRIVADO de esa cuenta; nadie más lo ve.
-- Se guarda el PATRÓN, nunca el video de otro: la fuente es solo un enlace de referencia.
-- Los resultados por marca (usos y métricas) llegan con las etiquetas por pieza (§9 etapa 5-bis), en otra migración.
begin;

-- ¿La sesión cura los patrones globales? Equipo (admin u operador) de la cuenta principal, o superadmin.
create function capital_morgan.es_curador() returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select coalesce(capital_morgan.puede_cuenta((select id from capital_morgan.cuentas where principal), 'editar'), false);
$$;

-- ¿La sesión pertenece a alguna cuenta activa? (para leer lo global)
create function capital_morgan.en_alguna_cuenta() returns boolean
language sql stable security definer set search_path = pg_catalog, capital_morgan as $$
  select capital_morgan.es_superadmin() or exists(select 1 from capital_morgan.miembros_cuenta mc join capital_morgan.cuentas c on c.id = mc.cuenta_id
    where mc.usuario_id = auth.uid() and mc.estado = 'activo' and c.estado = 'activa');
$$;

create table capital_morgan.formatos (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid references capital_morgan.cuentas(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  que_es text not null check (length(trim(que_es)) between 1 and 600),
  exige text check (length(exige) <= 600),
  etapas text[] not null default '{}' check (etapas <@ array['TOFU','MOFU','BOFU']),
  verticales_principal text[] not null default '{}' check (verticales_principal <@ array['Influencer','Marca personal','Servicios','Inmobiliario','Turismo','Hospitalidad','Consumo','Infoproductor']),
  verticales_apoyo text[] not null default '{}' check (verticales_apoyo <@ array['Influencer','Marca personal','Servicios','Inmobiliario','Turismo','Hospitalidad','Consumo','Infoproductor']),
  formato_edicion text check (formato_edicion in ('gancho','vsl','largo','medio','vlog')),
  sin_cara boolean not null default false,   -- no aparece la cara de una persona real grabada
  con_ia boolean not null default false,     -- la imagen o la persona se generan con IA
  hoja_grabacion text check (length(hoja_grabacion) <= 3000),
  receta text check (length(receta) <= 3000),
  reglas text check (length(reglas) <= 2000),
  referencias jsonb not null default '[]' check (jsonb_typeof(referencias) = 'array' and length(referencias::text) <= 20000),
  activo boolean not null default true,
  orden int not null default 100,
  creado_por uuid references auth.users(id) on delete set null default auth.uid(),
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create unique index formatos_slug_por_cuenta on capital_morgan.formatos((coalesce(cuenta_id, '00000000-0000-0000-0000-000000000000'::uuid)), slug);

create table capital_morgan.ganchos (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid references capital_morgan.cuentas(id) on delete cascade,
  patron text not null check (length(trim(patron)) between 3 and 400),
  tipo text not null check (tipo in ('curiosidad','contradiccion','cifra','error','pregunta','historia','lista','promesa','prueba-visual')),
  verbal text check (length(verbal) <= 600),
  texto_pantalla text check (length(texto_pantalla) <= 200),
  visual text check (length(visual) <= 600),
  por_que text check (length(por_que) <= 600),
  fuente_url text check (fuente_url ~ '^https?://' and length(fuente_url) <= 500),
  fuente_cuenta text check (length(fuente_cuenta) <= 120),
  fuente_fecha date,
  fuente_metricas text check (length(fuente_metricas) <= 300),
  etapa text check (etapa in ('TOFU','MOFU','BOFU')),
  formato_id uuid references capital_morgan.formatos(id) on delete set null,
  verticales text[] not null default '{}' check (verticales <@ array['Influencer','Marca personal','Servicios','Inmobiliario','Turismo','Hospitalidad','Consumo','Infoproductor']),
  estado text not null default 'observado' check (estado in ('observado','probado','ganador','descartado')),
  creado_por uuid references auth.users(id) on delete set null default auth.uid(),
  creado_at timestamptz not null default now(),
  actualizado_at timestamptz not null default now()
);
create index ganchos_cuenta on capital_morgan.ganchos(cuenta_id);

-- Un patrón no cambia de dueño (global ↔ cuenta). Un gancho global solo puede apuntar a un formato global,
-- y uno privado, a un formato global o de su misma cuenta.
-- security definer: tiene que ver el formato aunque sea de otra cuenta, para rechazarlo.
create function capital_morgan.proteger_biblioteca() returns trigger
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare cuenta_formato uuid;
begin
  if tg_op = 'UPDATE' then
    if new.cuenta_id is distinct from old.cuenta_id then raise exception 'Un patrón no se puede mover entre global y una cuenta.'; end if;
    new.creado_por := old.creado_por; new.creado_at := old.creado_at;
  end if;
  if tg_table_name = 'ganchos' then  -- anidado: en formatos no existe new.formato_id
    if new.formato_id is not null then
      select cuenta_id into cuenta_formato from capital_morgan.formatos where id = new.formato_id;
      if cuenta_formato is not null and cuenta_formato is distinct from new.cuenta_id then
        raise exception 'El gancho solo puede usar formatos globales o de su misma cuenta.';
      end if;
    end if;
  end if;
  new.actualizado_at := now();
  return new;
end $$;
create trigger cm_proteger_formatos before insert or update on capital_morgan.formatos for each row execute function capital_morgan.proteger_biblioteca();
create trigger cm_proteger_ganchos before insert or update on capital_morgan.ganchos for each row execute function capital_morgan.proteger_biblioteca();

alter table capital_morgan.formatos enable row level security;
alter table capital_morgan.ganchos enable row level security;
-- Leer: lo global, si perteneces a alguna cuenta activa; lo privado, solo su cuenta.
create policy cm_formatos_leer on capital_morgan.formatos for select to authenticated
  using ((cuenta_id is null and capital_morgan.en_alguna_cuenta()) or capital_morgan.puede_cuenta(cuenta_id, 'leer'));
create policy cm_ganchos_leer on capital_morgan.ganchos for select to authenticated
  using ((cuenta_id is null and capital_morgan.en_alguna_cuenta()) or capital_morgan.puede_cuenta(cuenta_id, 'leer'));
-- Crear y editar: lo global, solo quien cura; lo privado, quien edita en esa cuenta.
create policy cm_formatos_crear on capital_morgan.formatos for insert to authenticated
  with check ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'));
create policy cm_formatos_editar on capital_morgan.formatos for update to authenticated
  using ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'))
  with check ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'));
create policy cm_ganchos_crear on capital_morgan.ganchos for insert to authenticated
  with check ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'));
create policy cm_ganchos_editar on capital_morgan.ganchos for update to authenticated
  using ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'))
  with check ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'editar'));
-- Borrar: lo global, solo quien cura; lo privado, solo el admin de la cuenta. (Un formato se retira con activo = false.)
create policy cm_ganchos_borrar on capital_morgan.ganchos for delete to authenticated
  using ((cuenta_id is null and capital_morgan.es_curador()) or capital_morgan.puede_cuenta(cuenta_id, 'admin'));

revoke all on capital_morgan.formatos, capital_morgan.ganchos from public, anon, authenticated;
grant select, insert, update on capital_morgan.formatos to authenticated;
grant select, insert, update, delete on capital_morgan.ganchos to authenticated;
grant all on capital_morgan.formatos, capital_morgan.ganchos to service_role;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as firma, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'capital_morgan' and p.proname in ('es_curador','en_alguna_cuenta','proteger_biblioteca') loop
    execute format('revoke all on function %s from public, anon', f.firma);
    if f.proname <> 'proteger_biblioteca' then execute format('grant execute on function %s to authenticated, service_role', f.firma); end if;
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array['formatos','ganchos'] loop
    begin execute format('alter publication supabase_realtime add table capital_morgan.%I', t);
    exception when duplicate_object or undefined_object then null; end;
  end loop;
end $$;

-- Semilla: los 18 formatos globales del plan (§3.1) con la matriz por vertical (§3.2). Es punto de partida: se ajusta con datos.
insert into capital_morgan.formatos(slug, nombre, que_es, exige, etapas, verticales_principal, verticales_apoyo, formato_edicion, sin_cara, con_ia, reglas, orden, creado_por) values
('a-camara', 'Hablar a cámara', 'La persona habla directo al lente.', 'Persona, fondo y luz.', '{TOFU,MOFU,BOFU}',
  '{Influencer,"Marca personal",Servicios,Infoproductor}', '{Inmobiliario,Turismo,Hospitalidad,Consumo}', 'medio', false, false, null, 10, null),
('accion-paralela', 'Acción paralela', 'La persona hace algo que no tiene que ver con lo que dice (cocina, maneja, entrena, se arregla) mientras habla de su tema.', 'Persona, una actividad visual y buen audio.', '{TOFU,MOFU}',
  '{Influencer,"Marca personal",Infoproductor}', '{Servicios,Hospitalidad,Consumo}', 'medio', false, false, null, 20, null),
('caminando', 'Caminando y hablando', 'La persona habla mientras camina por un lugar.', 'Persona, locación y estabilizador o gimbal.', '{TOFU,MOFU}',
  '{Inmobiliario,Turismo}', '{Influencer,"Marca personal",Hospitalidad,Infoproductor}', 'vlog', false, false, null, 30, null),
('entrevista', 'Entrevista o podcast', 'Clip de una conversación con otra persona.', '2 personas, 2 micrófonos y 1 o 2 cámaras.', '{MOFU,BOFU}',
  '{"Marca personal",Infoproductor}', '{Influencer,Servicios}', 'medio', false, false, null, 40, null),
('calle', 'Preguntas en la calle', 'Preguntas a desconocidos sobre el tema.', 'Persona, micrófono y permiso de los entrevistados.', '{TOFU}',
  '{Influencer}', '{"Marca personal",Turismo,Hospitalidad,Consumo,Infoproductor}', 'gancho', false, false, 'Solo con permiso de cada persona que aparece.', 50, null),
('pov', 'POV o actuado', 'Escena actuada o «POV: eres…».', 'Persona(s) y un guion actuado.', '{TOFU}',
  '{Influencer,Consumo}', '{"Marca personal",Servicios,Turismo,Hospitalidad}', 'gancho', false, false, null, 60, null),
('reaccion', 'Reacción', 'La persona comenta una noticia, un dato o una publicación (pantalla verde).', 'Persona y la fuente citada.', '{TOFU,MOFU}',
  '{Influencer,"Marca personal",Infoproductor}', '{Servicios}', 'medio', false, false, 'Se cita la fuente; nunca se reutiliza el video de otro dentro del nuestro.', 70, null),
('tutorial-pantalla', 'Tutorial en pantalla', 'Grabación de pantalla con voz.', 'Captura de pantalla y voz.', '{TOFU,MOFU}',
  '{Infoproductor}', '{"Marca personal",Servicios}', 'medio', true, false, 'Revisar que no se vean correos, contraseñas ni datos privados en la pantalla.', 80, null),
('recorrido', 'Recorrido o experiencia', 'Mostrar un lugar como si el espectador estuviera ahí.', 'Locación, tomas de recorrido y sonido ambiente.', '{TOFU,BOFU}',
  '{Inmobiliario,Turismo,Hospitalidad}', '{Influencer}', 'vlog', false, false, null, 90, null),
('detras-camaras', 'Detrás de cámaras o proceso', 'Cómo se hace, el día a día.', 'Acceso al proceso.', '{MOFU,BOFU}',
  '{Influencer,Servicios,Inmobiliario,Hospitalidad,Consumo}', '{"Marca personal",Turismo,Infoproductor}', 'vlog', false, false, null, 100, null),
('ugc-resena', 'Reseña estilo UGC', 'Uso real del producto, unboxing, «lo probé».', 'Producto y una persona (cliente o creador).', '{MOFU,BOFU}',
  '{Consumo}', '{Influencer,Turismo,Hospitalidad}', 'gancho', false, false, 'Si lo hace un creador pagado, se declara como colaboración.', 110, null),
('antes-despues', 'Antes y después', 'Transformación visible.', 'Material real del antes y del después.', '{BOFU}',
  '{Servicios,Inmobiliario,Consumo}', '{Influencer,"Marca personal",Hospitalidad,Infoproductor}', 'gancho', false, false, 'Solo con material real y permiso por escrito. Nunca se recrea con IA.', 120, null),
('testimonio', 'Testimonio', 'Un cliente real cuenta su experiencia.', 'Cliente real y su permiso por escrito.', '{BOFU}',
  '{"Marca personal",Servicios,Inmobiliario,Turismo,Hospitalidad,Consumo,Infoproductor}', '{}', 'medio', false, false, 'Solo clientes reales con permiso por escrito. Nunca con actores ni con IA. Cifras con fuente.', 130, null),
('voz-broll', 'Voz en off con b-roll', 'Imágenes de apoyo con una voz narrando, sin cara.', 'B-roll y voz (real o clonada).', '{TOFU,MOFU}',
  '{Inmobiliario,Turismo,Hospitalidad}', '{Influencer,"Marca personal",Servicios,Consumo,Infoproductor}', 'medio', true, false, 'Si la voz es clonada, aplica la regla del clon IA (consentimiento firmado).', 140, null),
('texto-musica', 'Texto y música', 'Video sin voz: texto en pantalla sobre imágenes.', 'B-roll o fondo y texto.', '{TOFU}',
  '{Turismo,Hospitalidad}', '{Influencer,Inmobiliario,Consumo}', 'gancho', true, false, null, 150, null),
('clon-ia', 'Clon IA de la persona', 'Video generado con la cara y la voz clonadas de la persona real.', 'Muestras de la persona y consentimiento firmado.', '{TOFU,MOFU}',
  '{}', '{"Marca personal",Servicios,Infoproductor}', 'medio', false, true, 'Solo con consentimiento firmado de la persona clonada (voz e imagen), guardado en su ficha. Se etiqueta como contenido hecho con IA según cada red. Nunca para testimonios, casos ni antes y después.', 160, null),
('avatar-ia', 'Avatar IA', 'Presentador generado que no es una persona real.', 'Herramienta de avatar.', '{TOFU,MOFU}',
  '{}', '{Servicios,Inmobiliario,Turismo,Consumo}', 'medio', false, true, 'Nunca se presenta como cliente, empleado o persona real. Se etiqueta como contenido hecho con IA. Nunca para testimonios.', 170, null),
('video-ia', 'Video IA sin personas', 'Escenas, producto o lugares generados con IA (por ejemplo, un render animado de un desarrollo).', 'Herramienta de video IA y referencias visuales.', '{TOFU}',
  '{Inmobiliario}', '{Turismo,Hospitalidad,Consumo}', 'gancho', true, true, 'Se marca como imagen ilustrativa. No promete acabados, fechas ni resultados que el cliente no haya confirmado.', 180, null);

commit;
