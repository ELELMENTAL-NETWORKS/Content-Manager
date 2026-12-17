import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const ids = { propietario:'11111111-1111-4111-8111-111111111111', administrador:'22222222-2222-4222-8222-222222222222', editor:'33333333-3333-4333-8333-333333333333', consulta:'44444444-4444-4444-8444-444444444444', invitado:'55555555-5555-4555-8555-555555555555', ajeno:'66666666-6666-4666-8666-666666666666' };
test('Migración y permisos reales de Content Manager en PostgreSQL aislado', async t => {
  const db = new PGlite(); t.after(()=>db.close());
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
    grant usage on schema auth to authenticated,anon,service_role;
    create schema capital_morgan;grant usage on schema capital_morgan to authenticated,anon,service_role;
    create schema otro_producto;create table otro_producto.testigo(dato text);insert into otro_producto.testigo values('intacto');
    create publication supabase_realtime;set search_path=capital_morgan,public;`);
  const folder=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(folder)).filter(f=>/^000[1-6]_/.test(f)).sort()){
    const sql=(await readFile(new URL(file,folder),'utf8')).replace(/create extension if not exists pgcrypto;/gi,'').replaceAll('set search_path = public','set search_path = capital_morgan');
    await db.exec(sql);
  }
  for(const [name,id] of Object.entries(ids)) await db.query(`insert into auth.users values($1,$2,now())`,[id,`${name}@example.com`]);
  await db.exec(`insert into capital_morgan.admins values('propietario@example.com');grant all on all tables in schema capital_morgan to authenticated,service_role;grant all on all sequences in schema capital_morgan to authenticated,service_role;`);
  await db.exec(await readFile(new URL('0007_equipo_y_permisos.sql',folder),'utf8'));
  await db.exec(`insert into capital_morgan.miembros(id,email,rol) values
    ('${ids.administrador}','administrador@example.com','administrador'),('${ids.editor}','editor@example.com','editor'),('${ids.consulta}','consulta@example.com','consulta');
    insert into capital_morgan.piezas(id,titulo,estado,pilar,ganchos,render_nube) values('guion','Guion pendiente','GUION','IA aplicada','[{"id":"A","texto":"Gancho"}]','renders/guion/final.mp4'),('capital','Corte manual','REVISION','Capital con criterio','[]','renders/capital/final.mp4');
    insert into capital_morgan.worker_estado(id,token) values('pc-eric','token-de-prueba');`);
  async function como(rol) { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify(rol?{sub:ids[rol],role:'authenticated',email:`${rol}@example.com`}:{})]); if(rol) await db.exec('set role authenticated'); }
  const query=(sql,params=[])=>db.query(sql,params);
  const scalar=async(sql,params=[])=>Object.values((await query(sql,params)).rows[0])[0];
  await t.test('La migración conserva al propietario y no toca otros productos',async()=>{
    await como('propietario');assert.equal(await scalar('select rol from capital_morgan.mi_acceso()'),'propietario');
    await como(null);assert.equal(await scalar('select dato from otro_producto.testigo'),'intacto');
  });
  await t.test('Editor lee y edita clasificación; no aprueba ni suplanta decisiones',async()=>{
    await como('editor');assert.equal(await scalar('select count(*)::int from capital_morgan.piezas'),2);
    await query(`update capital_morgan.piezas set tipo='tutorial' where id='guion'`);
    await assert.rejects(query(`update capital_morgan.piezas set estado='GUION_OK' where id='guion'`),/Solo Eric/);
    await assert.rejects(query(`update capital_morgan.piezas set pilar='IA aplicada' where id='capital'`),/Solo Eric/);
    await assert.rejects(query(`insert into capital_morgan.aprobaciones(pieza_id,puerta,decision) values('guion','GUION_OK','aprobado')`),/row-level security/);
    await assert.rejects(query(`select capital_morgan.accion_editorial('aprobar_guion','guion','{"gancho":"A"}')`),/permiso/);
    await assert.rejects(query(`insert into capital_morgan.trabajos(tipo,payload) values('avanzar','{"puerta":"GUION_OK"}')`),/row-level security/);
    await assert.rejects(query(`select capital_morgan.encolar_trabajo('avanzar','guion',null,'{}')`),/decisión editorial/);
  });
  await t.test('Consulta y editor no reciben el token de escritura local',async()=>{
    for(const rol of ['consulta','editor']){await como(rol);assert.equal(await scalar('select token from capital_morgan.estado_worker()'),null);assert.equal(await scalar('select count(*)::int from capital_morgan.worker_estado'),0);}
    await como('consulta');await assert.rejects(query(`select capital_morgan.encolar_trabajo('scout',null,null,'{}')`),/Sin permiso/);
    await como('propietario');assert.equal(await scalar('select token from capital_morgan.estado_worker()'),'token-de-prueba');
  });
  await t.test('Las notas del editor se registran con identidad sin convertirse en aprobación',async()=>{
    await como('editor');await query(`select capital_morgan.accion_editorial('nota','guion','{"comentario":"Corregir texto","tramo":"00:02"}')`);
    assert.equal(await scalar('select actor_id from capital_morgan.notas_tramo limit 1'),ids.editor);
    assert.equal(await scalar('select origen from capital_morgan.trabajos limit 1'),'usuario');
    assert.equal(await scalar('select count(*)::int from capital_morgan.aprobaciones'),0);
  });
  await t.test('Los permisos de administración no conceden propiedad ni aprobación',async()=>{
    await como('administrador');await assert.rejects(query('select capital_morgan.gestionar_miembro($1,\'rol\',\'propietario\')',[ids.editor]),/no válido/);
    await assert.rejects(query('select capital_morgan.gestionar_miembro($1,\'suspender\')',[ids.propietario]),/modificar/);
    await assert.rejects(query(`update capital_morgan.piezas set estado='GUION_OK' where id='guion'`),/Solo Eric/);
  });
  await t.test('Una invitación exige la identidad correcta y solo puede aceptarse una vez',async()=>{
    await como('administrador');await query(`select capital_morgan.preparar_invitacion('invitado@example.com','editor')`);
    await assert.rejects(query(`select capital_morgan.preparar_invitacion('invitado@example.com','editor')`),/un minuto/);
    await como('ajeno');await assert.rejects(query('select capital_morgan.aceptar_invitacion()'),/vigente/);
    await como('invitado');await query('select capital_morgan.aceptar_invitacion()');assert.equal(await scalar('select rol from capital_morgan.mi_acceso()'),'editor');
    await assert.rejects(query('select capital_morgan.aceptar_invitacion()'),/vigente/);
  });
  await t.test('Suspender la membresía revoca el acceso aunque la sesión continúe',async()=>{
    await como('administrador');await query('select capital_morgan.gestionar_miembro($1,\'suspender\')',[ids.invitado]);
    await como('invitado');assert.equal(await scalar('select count(*)::int from capital_morgan.piezas'),0);assert.equal((await query('select * from capital_morgan.mi_acceso()')).rows.length,0);
    await assert.rejects(query(`select capital_morgan.encolar_trabajo('scout',null,null,'{}')`),/Sin permiso/);
  });
  await t.test('Aprobación atómica: un fallo no crea decisiones ni trabajos y el éxito no se duplica',async()=>{
    await como('propietario');const antes=await scalar('select count(*)::int from capital_morgan.trabajos');
    await assert.rejects(query(`select capital_morgan.accion_editorial('aprobar_guion','guion','{"gancho":"inexistente"}')`),/gancho/);
    assert.equal(await scalar('select count(*)::int from capital_morgan.trabajos'),antes);
    await query(`select capital_morgan.accion_editorial('aprobar_guion','guion','{"gancho":"A"}')`);
    assert.equal(await scalar(`select estado::text from capital_morgan.piezas where id='guion'`),'GUION_OK');
    assert.equal(await scalar(`select actor_id from capital_morgan.aprobaciones where puerta='GUION_OK'`),ids.propietario);
    await assert.rejects(query(`select capital_morgan.accion_editorial('aprobar_guion','guion','{"gancho":"A"}')`),/no espera/);
    assert.equal(await scalar('select count(*)::int from capital_morgan.trabajos'),antes+1);
  });
  await t.test('Publicar requiere aprobación, render y ventana de revisión',async()=>{
    await como('administrador');await assert.rejects(query(`insert into capital_morgan.publicaciones(pieza_id,red,programada_at) values('capital','IG',now()+interval '2 days')`),/aprobada/);
    await como(null);await query(`update capital_morgan.piezas set estado='COPY_OK' where id='guion'`);
    await como('administrador');await assert.rejects(query(`insert into capital_morgan.publicaciones(pieza_id,red,programada_at) values('guion','IG',now()+interval '1 hour')`),/24 horas/);
    await query(`insert into capital_morgan.publicaciones(pieza_id,red,programada_at) values('guion','IG',now()+interval '2 days')`);
    await assert.rejects(query(`insert into capital_morgan.publicaciones(pieza_id,red,programada_at) values('guion','IG',now()+interval '3 days')`),/unique/);
  });
  await t.test('No miembros y anon no pueden leer datos ni llamar RPC privilegiadas',async()=>{
    await como('ajeno');assert.equal(await scalar('select count(*)::int from capital_morgan.piezas'),0);
    await assert.rejects(query(`select capital_morgan.preparar_invitacion('otro@example.com','editor')`),/Sin permiso/);
    await db.exec('reset role;set role anon');await assert.rejects(query('select capital_morgan.mi_acceso()'),/permission denied/);
  });
});
