# Publicación UX/UI · 16 de diciembre de 2026

**Incidencia corregida el 2026-12-17:** un push con el código antiguo de la app reemplazó el despliegue CLI de ayer. Se recuperó la versión aprobada y se integraron sus 105 archivos de app en GitHub, conservando los cambios recientes del editor/worker. Commit remoto `5884559a71417e6c09585c0b398acf882a136c1c`, despliegue automático `dpl_FEqPx9CFu1xfiB7NB6gGrJTq88yM`, ambos dominios verificados. También se incluyeron las tipografías y el respaldo PNG que estaban excluidos por reglas globales. Los historiales del subtree quedaron reconciliados sin modificar archivos ni forzar GitHub. Build, 13 pruebas y comprobaciones de animación, pausa y movimiento reducido en producción correctos. El apartado histórico «No se hizo commit ni push» más abajo describe únicamente la publicación inicial; ya está resuelto.

**Actualización posterior por petición de Eric:** se restauró en el login la M original de partículas extraída del sitio web. `MarcaAnimada.tsx` vuelve a cargar la escena local en iframe; el GLB y Three.js quedan sin usar. Build y comprobación de animación/pausa correctos, sin peticiones al GLB. Despliegue actualizado: `dpl_3Cd7BQdwZvLAddvLh3ZS5eAUwzNu`, `https://content-manager-789lrxzd4-ion-korsego.vercel.app`. Captura: [`implementacion/login-particulas-restaurada.png`](implementacion/login-particulas-restaurada.png).

El detalle siguiente documenta la entrega inicial previa a esa preferencia visual.

Publicado en https://contentmanager.capitalmorgan.com y el alias existente de Vercel. Despliegue: `dpl_HzrDBJdZnPzsB4LwxeLhyWaupz9T`, URL `https://content-manager-3l0e2l56z-ion-korsego.vercel.app`.

## Cambios

- Navegación lateral agrupada y adaptable, con modo compacto, menú móvil y acceso a Mi cuenta.
- Ajustes: Equipo, Cuenta, Preferencias y Conexiones. Roles propietario/administrador/editor/consulta. Invitaciones, suspensión de membresía y recuperación de contraseña mediante Supabase.
- Login en dos paneles y modelo GLB descargado por Eric. Three.js añade oscilación, flotación e interacción con el puntero. El archivo original contiene geometría y materiales, sin clips de animación. BLEND y USDZ son formatos de autoría/AR y permanecen en Descargas.
- Pausa manual, respeto de movimiento reducido, suspensión al ocultarse y respaldo visual si WebGL o el modelo fallan. Three y el modelo se cargan únicamente en las pantallas de acceso.
- Reorganización de piezas y su ficha, estados de consulta y formularios de los módulos según los archivos locales del plan.
- Las autorizaciones se validan con Auth.getUser, RPC y RLS. La cola conserva la identidad del autor. El worker revalida la membresía; las conversaciones de otros miembros solo tienen herramientas web y sus notas no ejecutan al editor sin revisión de Eric.

## Supabase y worker

- Sesión CLI autorizada por Eric; proyecto confirmado **Korsego** `huikoyqqjmbkmkngniwq`, esquema **capital_morgan**.
- Antes de migrar: 1 admin con identidad Auth, 0 trabajos en curso, 0 publicaciones programadas duplicadas. Respaldo privado: `content-manager/worker/respaldos/pre-ux-ui-0007-2026-12-17T05-27-38.743Z.json.gz`. No subirlo a git.
- `0007_equipo_y_permisos.sql` aplicada en una transacción mediante `supabase db query --file`; **ya está aplicada, no repetir**. Se usó el archivo explícito para evitar volver a ejecutar migraciones antiguas del esquema anterior.
- `cm-equipo` desplegada, estado ACTIVE y `verify_jwt=true`. La revisión automática rechazó la variante con `--no-verify-jwt`; se mantuvo habilitada la verificación de la puerta de Supabase y también la validación dentro de la función.
- El único propietario se conservó. Se verificó que las RPC privilegiadas no son ejecutables por anon. Las 4 piezas y 2 publicaciones se conservaron.
- Worker reiniciado una vez, identificando el proceso por el puerto 8787 y comprobando su lanzador padre. El lanzador existente lo levantó automáticamente. Su nuevo latido se verificó en Supabase.
- `supabase/verificacion-equipo.sql` comprueba propietario, RLS y latido dentro de `BEGIN READ ONLY` y termina en `ROLLBACK`. No crea sesiones, usuarios ni trabajos.

## Verificación

- `npm run build`: correcto, incluida la compilación remota de Vercel.
- `npm test`: 13 pruebas correctas: migración en PostgreSQL aislado, roles, suspensión, invitaciones, aprobaciones atómicas, publicación y autorización del worker.
- Navegador local: escritorio 1440 px y móvil 390 px sin desbordamiento; cuadros de la M distintos con movimiento, idénticos en pausa y con movimiento reducido. Respaldo visible al fallar la descarga del GLB. Sin errores JavaScript.
- Navegador en producción: `/login` 200, modelo GLB 200, animación y pausa verificadas comparando capturas del canvas; sin errores JavaScript. Ajustes redirige al login sin sesión, `/api/acceso` responde 401 y `cm-equipo` rechaza llamadas sin sesión con 401.
- Captura real: [`implementacion/produccion-login-3d.png`](implementacion/produccion-login-3d.png). Las capturas anteriores de pantallas internas corresponden a datos simulados, no a una sesión real del propietario.

## Límites y continuidad

No se enviaron correos, no se crearon miembros y no se cambiaron contraseñas para probar. La entrega de invitaciones/recuperación y el recorrido con una cuenta nueva requieren un destinatario real y dependen de las URLs permitidas y del proveedor de correo de Supabase. No se modificó la configuración global de Auth de los otros productos.

La primera compilación remota falló porque el empaquetado excluyó también `src/lib/supabase`. Se corrigió el paquete y la segunda compilación terminó correctamente antes de promoverla al dominio.

Se publicó con Vercel CLI desde una copia que excluye variables de entorno, secretos, dependencias locales, documentación y los demás proyectos. **No se hizo commit ni push** para preservar el trabajo previo sin mezclarlo. Integrar estos archivos locales antes del próximo despliegue automático desde GitHub.

La auditoría npm detectó 3 avisos altos existentes en la cadena transitiva `@vercel/oidc` / `@vercel/cli-config` / `zod` (GHSA-mrhx-c7xc-m3w5). No se ejecutó una actualización amplia de dependencias dentro de esta entrega de UX/UI.
