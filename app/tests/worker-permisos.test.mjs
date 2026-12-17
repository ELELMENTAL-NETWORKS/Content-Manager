import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permisoTrabajo } from '../../worker/permisos.mjs';
const db = (rol, estado='activo', error=null) => ({ from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:rol?{rol,estado}:null,error})})})}) });
const trabajo={origen:'usuario',creado_por:'actor',tipo:'chat'};
test('Worker revalida suspensión, identidad y permisos antes de ejecutar',async()=>{
  for(const base of [db(null),db('editor','suspendido'),db('consulta'),db('propietario','activo',{message:'fallo'})]) await assert.rejects(permisoTrabajo(base,trabajo),/permiso/);
  await assert.rejects(permisoTrabajo(db('editor'),{...trabajo,creado_por:null}),/autor/);
  await assert.rejects(permisoTrabajo(db('editor'),{...trabajo,tipo:'avanzar'}),/aprobación/);
});
test('Worker separa conversación de equipo, notas y decisiones de Eric',async()=>{
  assert.deepEqual(await permisoTrabajo(db('editor'),trabajo),{lectura:true,nota:false});
  assert.deepEqual(await permisoTrabajo(db('administrador'),{...trabajo,tipo:'scout'}),{lectura:true,nota:false});
  assert.deepEqual(await permisoTrabajo(db('editor'),{...trabajo,tipo:'avanzar',payload:{nota_tramo:{texto:'Corregir'}}}),{lectura:false,nota:true});
  assert.deepEqual(await permisoTrabajo(db('propietario'),{...trabajo,tipo:'avanzar'}),{lectura:false,nota:false});
  assert.deepEqual(await permisoTrabajo(null,{tipo:'sync'}),{lectura:false,nota:false});
});
