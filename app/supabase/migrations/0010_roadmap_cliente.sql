-- Content Manager · El cliente ve su roadmap de onboarding desde su enlace. Solo esquema capital_morgan.
-- Requiere 0008. Ejecutar tras respaldo, con OK de Eric, ANTES de publicar la app que muestra el roadmap al cliente.
-- Solo reemplaza brief_publico para que además devuelva el avance del onboarding: qué pasos están hechos y cuándo.
-- No expone quién del equipo marcó cada paso. No cambia tablas, datos ni políticas; los permisos de la función se conservan.
begin;

create or replace function capital_morgan.brief_publico(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare e capital_morgan.enlaces_cliente; r jsonb;
begin
  e := capital_morgan.enlace_vigente(p_token);
  update capital_morgan.enlaces_cliente set ultimo_uso_at = now() where id = e.id;
  select jsonb_build_object('nombre', c.nombre, 'tipo', c.tipo, 'equipo', a.nombre, 'estado', b.estado, 'respuestas', b.respuestas,
      'enviado_at', b.enviado_at, 'vence_at', e.vence_at,
      'onboarding', (select coalesce(jsonb_object_agg(x.paso, jsonb_build_object('hecho', x.v->'hecho', 'at', x.v->'at')), '{}'::jsonb)
                     from jsonb_each(c.onboarding) as x(paso, v) where jsonb_typeof(x.v) = 'object'))
    into r from capital_morgan.clientes c join capital_morgan.briefs b on b.cliente_id = c.id join capital_morgan.cuentas a on a.id = c.cuenta_id
    where c.id = e.cliente_id;
  return r;
end $$;

notify pgrst, 'reload schema';
commit;
