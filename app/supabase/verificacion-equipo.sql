-- Solo lectura. No crea usuarios, sesiones, invitaciones ni trabajos.
begin read only;
select set_config('request.jwt.claims',(select jsonb_build_object('sub',id,'email',email,'role','authenticated')::text from capital_morgan.miembros where rol='propietario'),true);
set local role authenticated;
do $$ begin
  if (select rol from capital_morgan.mi_acceso()) is distinct from 'propietario' then raise exception 'No se conserva el propietario.'; end if;
  if not capital_morgan.tiene_capacidad('equipo') or not capital_morgan.tiene_capacidad('aprobar') then raise exception 'Faltan permisos del propietario.'; end if;
  if (select count(*) from capital_morgan.piezas)<4 then raise exception 'Faltan piezas.'; end if;
  if not exists(select 1 from capital_morgan.estado_worker() where visto_at>now()-interval '2 minutes') then raise exception 'El worker no está conectado.'; end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  if exists(select 1 from capital_morgan.mi_acceso()) or exists(select 1 from capital_morgan.piezas) or capital_morgan.tiene_capacidad('equipo') then raise exception 'Una persona ajena tiene acceso.'; end if;
end $$;
rollback;
select 'Propietario, RLS y latido del worker verificados; ninguna escritura.' as resultado;
