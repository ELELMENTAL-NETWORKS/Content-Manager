-- Content Manager · Tipo de cliente «freelancer». Solo esquema capital_morgan.
-- Requiere 0008. Ejecutar tras respaldo, con OK de Eric, ANTES de publicar la app que ofrece el tipo.
-- Solo amplía la lista de tipos permitidos: no cambia datos, políticas ni funciones.
begin;
alter table capital_morgan.clientes drop constraint if exists clientes_tipo_check;
alter table capital_morgan.clientes add constraint clientes_tipo_check
  check (tipo in ('empresa','marca_personal','freelancer','creador'));
notify pgrst, 'reload schema';
commit;
