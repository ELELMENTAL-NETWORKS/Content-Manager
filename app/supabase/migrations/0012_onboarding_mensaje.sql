-- Content Manager · Roadmap de onboarding con la etapa «Tu mensaje» (PLAN_ONBOARDING_MARCA.md §1). Solo esquema capital_morgan.
-- Requiere 0008. Ejecutar tras respaldo, con OK de Eric, ANTES de publicar la app con el roadmap de 5 etapas:
-- si la app sale primero, marcar «Punto de partida» o «Plataforma de marca» falla con «Paso no válido» (lo demás sigue funcionando).
-- Solo reemplaza marcar_paso_onboarding para aceptar dos pasos nuevos: auditoria (punto de partida) y plataforma (plataforma de marca).
-- No cambia tablas, datos ni políticas; los permisos de la función se conservan. Los pasos ya marcados no se tocan.
begin;

create or replace function capital_morgan.marcar_paso_onboarding(p_cliente uuid, p_paso text, p_hecho boolean) returns void
language plpgsql security definer set search_path = pg_catalog, capital_morgan as $$
declare cuenta uuid := capital_morgan.cuenta_de_cliente(p_cliente);
begin
  if cuenta is null or not capital_morgan.puede_cuenta(cuenta, 'editar') then raise exception 'Sin permiso.'; end if;
  if p_paso not in ('contrato','kickoff','brief','accesos','auditoria','plataforma','recursos','estilo','muestra','calendario','primer_video') then
    raise exception 'Paso no válido.';
  end if;
  perform set_config('capital_morgan.rpc', 'onboarding', true);
  update capital_morgan.clientes set onboarding = case when p_hecho
      then onboarding || jsonb_build_object(p_paso, jsonb_build_object('hecho', true, 'at', now(), 'por', capital_morgan.nombre_actor(cuenta)))
      else onboarding - p_paso end
    where id = p_cliente;
  perform set_config('capital_morgan.rpc', '', true);
end $$;

commit;
