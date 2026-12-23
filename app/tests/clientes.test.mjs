import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const ids = {
  propietario:'11111111-1111-4111-8111-111111111111', administrador:'22222222-2222-4222-8222-222222222222', editor:'33333333-3333-4333-8333-333333333333',
  consulta:'44444444-4444-4444-8444-444444444444', ajeno:'66666666-6666-4666-8666-666666666666',
  sol_admin:'77777777-7777-4777-8777-777777777777', sol_op:'88888888-8888-4888-8888-888888888888', sin_verificar:'99999999-9999-4999-8999-999999999999',
};
test('Cuentas, clientes, brief y onboarding con permisos reales', async t => {
  const db = new PGlite(); t.after(()=>db.close());
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    create function auth.role() returns text language sql stable as $$select auth.jwt()->>'role'$$;
    grant usage on schema auth to authenticated,anon,service_role;
    create schema capital_morgan;grant usage on schema capital_morgan to authenticated,anon,service_role;
    create publication supabase_realtime;set search_path=capital_morgan,public;`);
  const folder=new URL('../supabase/migrations/',import.meta.url);
  for(const file of (await readdir(folder)).filter(f=>/^000[1-6]_/.test(f)).sort()){
    const sql=(await readFile(new URL(file,folder),'utf8')).replace(/create extension if not exists pgcrypto;/gi,'').replaceAll('set search_path = public','set search_path = capital_morgan');
    await db.exec(sql);
  }
  const correo=n=>`${n.replace('_','-')}@example.com`;
  for(const [name,id] of Object.entries(ids)) await db.query(`insert into auth.users values($1,$2,${name==='sin_verificar'?'null':'now()'})`,[id,correo(name)]);
  await db.exec(`insert into capital_morgan.admins values('propietario@example.com');grant all on all tables in schema capital_morgan to authenticated,service_role;grant all on all sequences in schema capital_morgan to authenticated,service_role;`);
  await db.exec(await readFile(new URL('0007_equipo_y_permisos.sql',folder),'utf8'));
  await db.exec(`insert into capital_morgan.miembros(id,email,rol,nombre) values
    ('${ids.administrador}','administrador@example.com','administrador','Admin'),('${ids.editor}','editor@example.com','editor','Edi'),('${ids.consulta}','consulta@example.com','consulta','')`);
  await db.exec(`insert into capital_morgan.piezas(id,titulo) values('2026-12-18_pieza-cm','Pieza de Capital Morgan')`);
  await db.exec(await readFile(new URL('0008_clientes_brief_onboarding.sql',folder),'utf8'));
  await db.exec(await readFile(new URL('0009_tipo_freelancer.sql',folder),'utf8'));
  await db.exec(await readFile(new URL('0010_roadmap_cliente.sql',folder),'utf8'));
  await db.exec(await readFile(new URL('0011_brief_chat.sql',folder),'utf8'));
  await db.exec(await readFile(new URL('0012_onboarding_mensaje.sql',folder),'utf8'));
  await db.exec(await readFile(new URL('0013_biblioteca_formatos_ganchos.sql',folder),'utf8'));
  async function como(rol) { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify(rol && rol!=='anon'?{sub:ids[rol],role:'authenticated',email:correo(rol)}:{role:'anon'})]); if(rol==='anon') await db.exec('set role anon'); else if(rol) await db.exec('set role authenticated'); }
  const query=(sql,params=[])=>db.query(sql,params);
  const scalar=async(sql,params=[])=>Object.values((await query(sql,params)).rows[0])[0];
  const principal=await scalar(`select id from capital_morgan.cuentas where principal`);
  let sol, clienteSol, clienteCm, token;

  await t.test('Capital Morgan es la cuenta principal con su equipo actual',async()=>{
    await como('administrador');
    assert.deepEqual((await query(`select nombre,rol from capital_morgan.mis_cuentas()`)).rows,[{nombre:'Capital Morgan',rol:'admin'}]);
    await como('editor');assert.equal(await scalar(`select rol from capital_morgan.mis_cuentas()`),'operador');
    await como('consulta');assert.equal(await scalar(`select count(*)::int from capital_morgan.mis_cuentas()`),0);
  });
  await t.test('Solo el superadmin crea cuentas e invita a su primer admin',async()=>{
    await como('administrador');await assert.rejects(query(`select capital_morgan.crear_cuenta('Agencia Sol')`),/Solo la administración/);
    await como('propietario');sol=await scalar(`select capital_morgan.crear_cuenta('Agencia Sol','Plan 997')`);
    await query(`select capital_morgan.preparar_invitacion_cuenta($1,'Sol-Admin@example.com','admin')`,[sol]);
    await como('administrador');await assert.rejects(query(`select capital_morgan.preparar_invitacion_cuenta($1,'x@example.com','admin')`,[sol]),/Solo quien administra/);
    await como('sol_admin');
    assert.deepEqual(await scalar(`select capital_morgan.comprobar_invitaciones()`),{equipo:false,cuentas:1});
    assert.equal(await scalar(`select capital_morgan.vincular_cuentas()`),1);
    assert.deepEqual((await query(`select nombre,rol from capital_morgan.mis_cuentas()`)).rows,[{nombre:'Agencia Sol',rol:'admin'}]);
  });
  await t.test('El admin de la cuenta arma su equipo; un correo sin verificar no se vincula',async()=>{
    await como('sol_admin');
    await query(`select capital_morgan.preparar_invitacion_cuenta($1,'sol-op@example.com','operador')`,[sol]);
    await query(`select capital_morgan.preparar_invitacion_cuenta($1,'sin-verificar@example.com','operador')`,[sol]);
    await assert.rejects(query(`select capital_morgan.preparar_invitacion_cuenta($1,'sol-admin@example.com','operador')`,[sol]),/ya pertenece/);
    await assert.rejects(query(`select capital_morgan.preparar_invitacion_cuenta($1,'x@example.com','admin')`,[principal]),/Solo quien administra/);
    await como('sin_verificar');assert.equal(await scalar(`select capital_morgan.vincular_cuentas()`),0);
    await como('sol_op');assert.equal(await scalar(`select capital_morgan.vincular_cuentas()`),1);
    await assert.rejects(query(`select capital_morgan.preparar_invitacion_cuenta($1,'y@example.com','operador')`,[sol]),/Solo quien administra/);
    await como('sol_admin');
    const yo=await scalar(`select id from capital_morgan.miembros_cuenta where usuario_id=$1`,[ids.sol_admin]);
    await assert.rejects(query(`select capital_morgan.gestionar_miembro_cuenta($1,'rol','operador')`,[yo]),/propio acceso/);
    await como('propietario');await assert.rejects(query(`select capital_morgan.gestionar_miembro_cuenta($1,'rol','operador')`,[yo]),/al menos una persona administradora/);
    await como('sol_admin');await assert.rejects(query(`select capital_morgan.actualizar_cuenta($1,'Agencia Sol','suspendida')`,[sol]),/Solo la administración/);
    await query(`select capital_morgan.actualizar_cuenta($1,'Agencia Sol MX')`,[sol]);
    assert.equal(await scalar(`select plan from capital_morgan.cuentas where id=$1`,[sol]),'Plan 997');
  });
  await t.test('Cada cuenta ve solo lo suyo; el superadmin ve todo',async()=>{
    await como('sol_op');await assert.rejects(query(`insert into capital_morgan.clientes(cuenta_id,nombre,slug) values($1,'Café Norte','cafe-norte')`,[sol]),/row-level security/);
    await como('sol_admin');clienteSol=await scalar(`insert into capital_morgan.clientes(cuenta_id,nombre,slug,tipo) values($1,'Café Norte','cafe-norte','empresa') returning id`,[sol]);
    await assert.rejects(query(`insert into capital_morgan.clientes(cuenta_id,nombre,slug) values($1,'Intruso','intruso')`,[principal]),/row-level security/);
    await como('administrador');clienteCm=await scalar(`insert into capital_morgan.clientes(cuenta_id,nombre,slug) values($1,'Café Norte CM','cafe-norte') returning id`,[principal]);
    assert.equal(await scalar('select count(*)::int from capital_morgan.clientes'),1);
    assert.equal(await scalar('select count(*)::int from capital_morgan.cuentas'),1);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.miembros_cuenta where cuenta_id=$1`,[sol]),0);
    await assert.rejects(query(`select capital_morgan.marcar_paso_onboarding($1,'kickoff',true)`,[clienteSol]),/Sin permiso/);
    await como('sol_admin');
    assert.equal(await scalar('select count(*)::int from capital_morgan.clientes'),1);
    assert.equal(await scalar('select count(*)::int from capital_morgan.piezas'),0);
    await assert.rejects(query(`update capital_morgan.clientes set cuenta_id=$2 where id=$1`,[clienteSol,principal]),/row-level security|mover de cuenta/);
    await assert.rejects(query(`update capital_morgan.clientes set slug='otro' where id=$1`,[clienteSol]),/no se puede cambiar/);
    await assert.rejects(query(`update capital_morgan.clientes set onboarding='{"contrato":{"hecho":true}}' where id=$1`,[clienteSol]),/pasos de onboarding/);
    await como('propietario');
    assert.equal(await scalar('select count(*)::int from capital_morgan.clientes'),2);
    assert.equal(await scalar('select count(*)::int from capital_morgan.mis_cuentas()'),2);
  });
  await t.test('El operador llena y marca; aprueba el admin de esa cuenta, no Capital Morgan',async()=>{
    await como('sol_op');await query(`select capital_morgan.guardar_brief($1,'{"negocio_que":"Café de especialidad"}')`,[clienteSol]);
    await assert.rejects(query(`update capital_morgan.briefs set estado='aprobado' where cliente_id=$1`,[clienteSol]),/permission denied|row-level/);
    await assert.rejects(query(`select capital_morgan.guardar_brief($1,'{"Mala Clave":"x"}')`,[clienteSol]),/no válidas/);
    await query(`select capital_morgan.marcar_paso_onboarding($1,'kickoff',true)`,[clienteSol]);
    assert.equal(await scalar(`select onboarding->'kickoff'->>'por' from capital_morgan.clientes where id=$1`,[clienteSol]),'sol-op@example.com');
    // 0012: etapa «Tu mensaje»: punto de partida y plataforma de marca; un paso inventado sigue rechazado.
    await query(`select capital_morgan.marcar_paso_onboarding($1,'auditoria',true)`,[clienteSol]);await query(`select capital_morgan.marcar_paso_onboarding($1,'plataforma',true)`,[clienteSol]);
    assert.equal(await scalar(`select (onboarding->'plataforma'->>'hecho')::boolean from capital_morgan.clientes where id=$1`,[clienteSol]),true);
    await query(`select capital_morgan.marcar_paso_onboarding($1,'plataforma',false)`,[clienteSol]);
    assert.equal(await scalar(`select onboarding ? 'plataforma' from capital_morgan.clientes where id=$1`,[clienteSol]),false);
    await assert.rejects(query(`select capital_morgan.marcar_paso_onboarding($1,'inventado',true)`,[clienteSol]),/Paso no válido/);
    await assert.rejects(query(`select capital_morgan.cambiar_estado_brief($1,'aprobado')`,[clienteSol]),/Sin permiso/);
    await assert.rejects(query(`select capital_morgan.crear_enlace_cliente($1)`,[clienteSol]),/Sin permiso/);
    await como('administrador');await assert.rejects(query(`select capital_morgan.cambiar_estado_brief($1,'aprobado')`,[clienteSol]),/Sin permiso/);
    await como('sol_admin');await query(`select capital_morgan.cambiar_estado_brief($1,'aprobado')`,[clienteSol]);
    await como('sol_op');await assert.rejects(query(`select capital_morgan.guardar_brief($1,'{}')`,[clienteSol]),/ya está aprobado/);
    await como('propietario');await query(`select capital_morgan.cambiar_estado_brief($1,'borrador')`,[clienteSol]);
    await como('editor');await query(`select capital_morgan.guardar_brief($1,'{"negocio_que":"CM"}')`,[clienteCm]);
    await como('consulta');await assert.rejects(query(`select capital_morgan.guardar_brief($1,'{}')`,[clienteCm]),/Sin permiso/);
  });
  await t.test('El enlace se entrega una vez y la app nunca ve su hash',async()=>{
    await como('sol_admin');token=await scalar(`select capital_morgan.crear_enlace_cliente($1,30)`,[clienteSol]);
    assert.match(token,/^[0-9a-f]{64}$/);
    await assert.rejects(query('select token_hash from capital_morgan.enlaces_cliente'),/permission denied/);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.enlaces_cliente where estado='activo'`),1);
    await como('sol_op');assert.equal(await scalar(`select count(*)::int from capital_morgan.enlaces_cliente`),0);
  });
  await t.test('El cliente final llena solo con enlace vigente, y enviar bloquea',async()=>{
    await como('anon');
    await assert.rejects(query('select * from capital_morgan.clientes'),/permission denied/);
    await assert.rejects(query('select * from capital_morgan.cuentas'),/permission denied/);
    await assert.rejects(query(`select capital_morgan.guardar_brief($1,'{}')`,[clienteSol]),/permission denied/);
    await assert.rejects(query(`select capital_morgan.brief_publico($1)`,['0'.repeat(64)]),/no es válido/);
    const brief=await scalar(`select capital_morgan.brief_publico($1)`,[token]);
    assert.equal(brief.nombre,'Café Norte');assert.equal(brief.equipo,'Agencia Sol MX');assert.equal(brief.respuestas.negocio_que,'Café de especialidad');
    await query(`select capital_morgan.guardar_brief_publico($1,'{"negocio_que":"Café y pan"}',false)`,[token]);
    await assert.rejects(query(`select capital_morgan.guardar_brief_publico($1,$2,false)`,[token,JSON.stringify({x:'a'.repeat(100001)})]),/no válidas|check/);
    assert.equal(await scalar(`select capital_morgan.guardar_brief_publico($1,'{"negocio_que":"Café y pan"}',true)`,[token]),'enviado');
    await assert.rejects(query(`select capital_morgan.guardar_brief_publico($1,'{}',false)`,[token]),/ya fue enviado/);
    // 0010: el cliente ve su roadmap (qué pasos están hechos y cuándo), sin el nombre de quien los marcó.
    const visto=await scalar(`select capital_morgan.brief_publico($1)`,[token]);
    assert.equal(visto.onboarding.brief.hecho,true);assert.ok(visto.onboarding.brief.at);assert.equal(visto.onboarding.brief.por,undefined);
    await como('sol_admin');
    assert.equal(await scalar(`select onboarding->'brief'->>'por' from capital_morgan.clientes where id=$1`,[clienteSol]),'Cliente');
  });
  await t.test('Nuevo enlace revoca el anterior; baja o cuenta suspendida cortan todo',async()=>{
    await como('sol_admin');await query(`select capital_morgan.cambiar_estado_brief($1,'borrador')`,[clienteSol]);
    const t1=await scalar(`select capital_morgan.crear_enlace_cliente($1,7)`,[clienteSol]);const t2=await scalar(`select capital_morgan.crear_enlace_cliente($1,7)`,[clienteSol]);
    await como('anon');await assert.rejects(query(`select capital_morgan.brief_publico($1)`,[t1]),/no es válido/);
    assert.equal((await scalar(`select capital_morgan.brief_publico($1)`,[t2])).estado,'borrador');
    await como('propietario');
    await assert.rejects(query(`select capital_morgan.actualizar_cuenta($1,'Capital Morgan','suspendida')`,[principal]),/principal no se puede suspender/);
    await query(`select capital_morgan.actualizar_cuenta($1,'Agencia Sol MX','suspendida')`,[sol]);
    await como('anon');await assert.rejects(query(`select capital_morgan.brief_publico($1)`,[t2]),/no es válido/);
    await como('sol_admin');
    assert.equal(await scalar('select count(*)::int from capital_morgan.clientes'),0);
    assert.equal(await scalar('select count(*)::int from capital_morgan.mis_cuentas()'),0);
    await como('propietario');await query(`select capital_morgan.actualizar_cuenta($1,'Agencia Sol MX','activa')`,[sol]);
    await como('sol_admin');await query(`update capital_morgan.clientes set estado='baja' where id=$1`,[clienteSol]);
    await como('anon');await assert.rejects(query(`select capital_morgan.brief_publico($1)`,[t2]),/no es válido/);
  });
  await t.test('Quien no es de ninguna cuenta no ve nada',async()=>{
    await como('ajeno');
    for(const tabla of ['clientes','cuentas','miembros_cuenta','briefs']) assert.equal(await scalar(`select count(*)::int from capital_morgan.${tabla}`),0);
    await assert.rejects(query(`select capital_morgan.marcar_paso_onboarding($1,'kickoff',true)`,[clienteSol]),/Sin permiso/);
  });
  await t.test('El tipo freelancer se acepta y un tipo desconocido no (0009)',async()=>{
    await como('sol_admin');
    assert.ok(await scalar(`insert into capital_morgan.clientes(cuenta_id,nombre,slug,tipo) values($1,'Ana Freelance','ana-freelance','freelancer') returning id`,[sol]));
    await assert.rejects(query(`insert into capital_morgan.clientes(cuenta_id,nombre,slug,tipo) values($1,'Tipo raro','tipo-raro','agencia')`,[sol]),/clientes_tipo_check/);
  });
  await t.test('Chat del brief: solo con enlace vigente, con freno y sin editar tras enviar (0011)',async()=>{
    await como('sol_admin');
    const ana=await scalar(`select id from capital_morgan.clientes where slug='ana-freelance'`);
    const tk=await scalar(`select capital_morgan.crear_enlace_cliente($1,30)`,[ana]);
    await como('anon');
    await assert.rejects(query('select * from capital_morgan.brief_mensajes'),/permission denied/);
    await assert.rejects(query(`select capital_morgan.brief_chat_publico($1)`,['0'.repeat(64)]),/no es válido/);
    const vacio=await scalar(`select capital_morgan.brief_chat_publico($1)`,[tk]);
    assert.deepEqual(vacio.mensajes,[]);assert.equal(Number(vacio.gasto_usd),0);
    await query(`select capital_morgan.brief_chat_registrar($1,'Hola, vendo diseño','¡Qué bien! ¿Para quién diseñas?','anthropic/claude-sonnet-5.6',1200,80,0.0032)`,[tk]);
    await assert.rejects(query(`select capital_morgan.brief_chat_registrar($1,'otra','resp','m',1,1,0.001)`,[tk]),/muy rápido/);
    await assert.rejects(query(`select capital_morgan.brief_chat_registrar($1,'   ','resp','m',1,1,0)`,[tk]),/no válido/);
    const lleno=await scalar(`select capital_morgan.brief_chat_publico($1)`,[tk]);
    assert.deepEqual(lleno.mensajes.map(m=>m.rol),['cliente','ia']);assert.equal(Number(lleno.gasto_usd),0.0032);assert.equal(Number(lleno.mensajes_cliente),1);
    await como('sol_op');assert.equal(await scalar(`select count(*)::int from capital_morgan.brief_mensajes where cliente_id=$1`,[ana]),2);
    await assert.rejects(query(`insert into capital_morgan.brief_mensajes(cliente_id,rol,contenido) values($1,'ia','x')`,[ana]),/permission denied/);
    await como('ajeno');assert.equal(await scalar('select count(*)::int from capital_morgan.brief_mensajes'),0);
    await como('anon');await query(`select capital_morgan.guardar_brief_publico($1,'{"negocio_nombre":"Ana"}',true)`,[tk]);
    await query("select pg_sleep(2.1)");
    await assert.rejects(query(`select capital_morgan.brief_chat_registrar($1,'hola','resp','m',1,1,0)`,[tk]),/ya fue enviado/);
  });
  await t.test('Biblioteca: lo global lo ven todas las cuentas y lo cura Capital Morgan; lo privado, solo su cuenta (0013)',async()=>{
    await como('sol_op');
    assert.equal(await scalar(`select count(*)::int from capital_morgan.formatos where cuenta_id is null`),18);
    const aCamara=await scalar(`select id from capital_morgan.formatos where slug='a-camara' and cuenta_id is null`);
    await assert.rejects(query(`insert into capital_morgan.ganchos(patron,tipo) values('Nadie te dice que [X]','curiosidad')`),/row-level security/);
    await assert.rejects(query(`insert into capital_morgan.formatos(slug,nombre,que_es) values('nuevo','Nuevo','x')`),/row-level security/);
    const privado=await scalar(`insert into capital_morgan.ganchos(cuenta_id,patron,tipo,formato_id,verticales) values($1,'El error de [X] que frena [Y]','error',$2,'{Servicios}') returning id`,[sol,aCamara]);
    await assert.rejects(query(`update capital_morgan.ganchos set cuenta_id=null where id=$1`,[privado]),/row-level security|no se puede mover/);
    await assert.rejects(query(`insert into capital_morgan.ganchos(cuenta_id,patron,tipo,verticales) values($1,'Patrón raro','error','{Abogados}')`,[sol]),/check/);
    await assert.rejects(query(`insert into capital_morgan.ganchos(cuenta_id,patron,tipo) values($1,'Patrón raro','chisme')`,[sol]),/check/);
    await query(`delete from capital_morgan.ganchos where id=$1`,[privado]); // el operador no borra: lo privado lo borra el admin
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos where id=$1`,[privado]),1);
    await como('sol_admin');
    const camaraSol=await scalar(`insert into capital_morgan.formatos(cuenta_id,slug,nombre,que_es) values($1,'a-camara','A cámara (Sol)','Nuestra versión') returning id`,[sol]);
    await como('editor'); // operador de la cuenta principal: cura lo global
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos where id=$1`,[privado]),0);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.formatos where id=$1`,[camaraSol]),0);
    const global=await scalar(`insert into capital_morgan.ganchos(patron,tipo,etapa,formato_id) values('Nadie te dice que [X] hasta que [Y]','curiosidad','TOFU',$1) returning id`,[aCamara]);
    await assert.rejects(query(`insert into capital_morgan.ganchos(patron,tipo,formato_id) values('Global con formato ajeno','error',$1)`,[camaraSol]),/formatos globales o de su misma cuenta/);
    await query(`update capital_morgan.formatos set reglas='Probado' where id=$1`,[aCamara]);
    await como('sol_op');
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos`),2);
    await query(`update capital_morgan.ganchos set patron='Hackeado' where id=$1`,[global]);
    assert.equal(await scalar(`select patron from capital_morgan.ganchos where id=$1`,[global]),'Nadie te dice que [X] hasta que [Y]');
    await como('sol_admin');await query(`delete from capital_morgan.ganchos where id=$1`,[privado]);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos where id=$1`,[privado]),0);
    await como('ajeno');assert.equal(await scalar(`select count(*)::int from capital_morgan.formatos`),0);
    await como('consulta');assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos`),0);
    await como('anon');await assert.rejects(query('select * from capital_morgan.formatos'),/permission denied/);
    await como('propietario');assert.equal(await scalar(`select count(*)::int from capital_morgan.formatos`),19);
  });

  await t.test('Semilla del banco de ganchos: entra completa, con formato y fuente, y no se duplica',async()=>{
    await como(null);
    const semilla=await readFile(new URL('../supabase/semillas/ganchos_lote1.sql',import.meta.url),'utf8');
    const antes=await scalar(`select count(*)::int from capital_morgan.ganchos where cuenta_id is null`);
    await db.exec(semilla); await db.exec(semilla);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos where cuenta_id is null`),antes+15);
    assert.equal(await scalar(`select count(*)::int from capital_morgan.ganchos where cuenta_id is null and fuente_url like 'https://www.hooked.so/%' and (formato_id is null or estado<>'observado')`),0);
  });
});
