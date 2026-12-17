# Propuesta UX/UI · Content Manager de Capital Morgan

**Fecha:** 16 de diciembre de 2026 · **Estado:** aprobado e implementado. Publicación y límites de verificación en [IMPLEMENTACION.md](IMPLEMENTACION.md).

Recomiendo conservar la identidad «Retícula», reorganizar los módulos en una barra lateral y hacer de Hoy el centro de decisiones. El login incorporaría la M 3D del sitio. Ajustes reuniría equipo, cuenta, preferencias y conexiones, con permisos reales por persona.

## 1. Qué se revisó y límites de la revisión

- Manual local: `avatar-branding/manual-de-marca/brandbook.html`.
- Sitio público [capitalmorgan.com](https://capitalmorgan.com/): inspección de HTML, CSS, JavaScript y navegador de escritorio/móvil, incluyendo movimiento reducido. Capturas en `evidencia/`.
- [Login publicado](https://contentmanager.capitalmorgan.com/login): comprobado en 1440 × 1000 y 390 × 844, sin iniciar sesión ni usar credenciales. No presentó desbordamiento horizontal en esa captura móvil.
- Código de los diez módulos, ficha de pieza, componentes compartidos, consultas, acciones, rutas de autenticación, rutas de medios/subidas y migraciones locales. Inspección puntual de la autorización del worker.
- La captura compartida por Eric confirma el problema de navegación y la jerarquía de la ficha.
- El interior autenticado se auditó mediante código y la captura proporcionada. **No se comprobó su comportamiento con una sesión real, datos actuales ni permisos de la base desplegada.** Eso forma parte de la validación posterior.
- `ESTADO.md` documenta la mudanza a Korsego y el esquema `capital_morgan`; el README y algunas instrucciones de pantalla están desactualizados. Las migraciones antiguas usan `public`: no deben ejecutarse tal cual en el proyecto compartido.

## 2. Hallazgos y prioridades

| Prioridad | Evidencia | Problema | Propuesta |
|---|---|---|---|
| Alta | `src/components/Nav.tsx` | Diez módulos en una sola navegación horizontal con `flex-wrap`; no hay agrupaciones por tarea. | Menú lateral agrupado, con texto visible y ubicación activa inequívoca. |
| Alta | `login/page.tsx`, `auth/callback/route.ts` | Login funcional pero sin identidad animada, recuperación ni establecimiento de contraseña. El callback termina siempre en `/`. | Login dividido y flujos completos de invitación y recuperación con destinos controlados. |
| Alta | Tabla `admins`, políticas `solo_admin`, `proxy.ts` | La sesión y el acceso a datos son controles distintos; no existe modelo de equipo ni roles. | Membresía activa por usuario y permisos en base, servidor y worker. Pantalla explícita para acceso no autorizado. |
| Alta | `lib/datos.ts`, `lib/acciones.ts`, páginas de formularios | Varias pantallas muestran datos vacíos durante carga; algunas escrituras no comprueban errores y algunos envíos admiten repetición. | Estados compartidos de carga/error/vacío, reintento y bloqueo del envío hasta conocer el resultado. |
| Alta | `piezas/[id]/page.tsx` y captura de Eric | Título largo, metadatos y recorrido compiten antes del trabajo principal. Las secciones se acumulan verticalmente. | Cabecera compacta, siguiente acción clara, video/guion principales y detalles por pestañas. |
| Media | `piezas/page.tsx`, `calendario/page.tsx`, `en-vivo/page.tsx` | Tablero con columnas mínimas de 220 px, calendario mínimo de 770 px y bitácora con columnas fijas. | Tablero/lista, agenda móvil y bitácora adaptable; desplazar solo regiones que lo necesitan. |
| Media | `globals.css` | La marca ya está bien encaminada, pero muchas etiquetas tienen 10–11 px, mayúsculas y espaciado amplio. Animaciones limitadas a hover y latido. | Texto operativo más legible, escala común de espaciado y movimiento funcional. |
| Media | `Nav.tsx`, `Etiquetas.tsx`, `conexiones/page.tsx` | «PC apagada» se deduce de falta de latido; puede ser red o proceso. Se muestran comandos y pasos técnicos antiguos. No se ve cierre de sesión. | «Comprobando», «Procesamiento disponible» o «Sin conexión», fecha del último contacto, ayuda administrativa y menú de cuenta. |
| Media | `metricas/page.tsx` | Las sumas convierten campos ausentes en cero. Falta visibilidad de errores/carga y de cobertura de cada medición. | Distinguir «sin dato» de cero, mostrar cobertura y origen/fecha de actualización. |

Las prioridades son criterio de revisión, no resultados de una prueba con usuarios ni una certificación de accesibilidad.

## 3. Arquitectura de navegación propuesta

Barra lateral clara de **248 px**, reducible a **76 px** en escritorio. Separadores punteados, iconos discretos y rótulos de grupo. Selección con fondo Carbon y marcador Scarlet, además de `aria-current`. La barra tendrá desplazamiento propio si la altura no alcanza.

```text
CAPITAL MORGAN / Content Manager

TU DÍA
  Hoy

CONTENIDO
  Ideas
  Piezas
  Subir archivos

DISTRIBUCIÓN
  Calendario
  Publicaciones
  Automatizaciones

ANÁLISIS
  Métricas

SISTEMA
  En vivo
  Ajustes

Estado del procesamiento
Mi cuenta / Cerrar sesión
```

- **Conexiones** pasa a **Ajustes → Conexiones**. Se conserva `/conexiones` como acceso compatible hacia su nueva ubicación.
- **En vivo** conserva el nombre; su subtítulo aclara «Actividad de los agentes» para evitar confundirlo con transmisiones.
- Cabecera superior ligera: ruta actual, acción contextual y cuenta. El acceso a Subir sigue disponible en Contenido y desde las piezas pendientes de grabación.
- En anchuras menores de aproximadamente **1024 px**, menú desplegable desde la izquierda, con Escape, control de foco y devolución del foco al botón de apertura. El corte se ajustará con pruebas reales.
- Preferencia de menú reducido guardada por persona/dispositivo. Los iconos aislados tendrán nombre accesible y tooltip también al recibir foco.

## 4. Dirección visual y animaciones

### Identidad

- Floral White `#FFF7EC`, Carbon Black `#1E1E1E`, Scarlet `#DD1515`, siguiendo la orientación 60/30/10 del manual, sin convertirla en una cuota rígida por pantalla.
- Space Grotesk en títulos; Inter en lectura y formularios; mono en metadatos breves. Texto principal de 14–16 px y etiquetas normalmente de 12 px o más, sujeto a contraste y legibilidad.
- Esquinas rectas, líneas punteadas, espacios de 8/16/24/32 px, superficies claras y bloques oscuros reservados para jerarquía y selección.
- Scarlet para acción principal y avisos relevantes; estado siempre acompañado por texto o icono. Verificar contrastes en cada combinación real.
- Títulos de pantallas de trabajo más contenidos que los del sitio; títulos largos pueden ocupar dos líneas sin desplazar toda la tarea.

### Qué se encontró en el sitio

La M no es un GIF ni un logo plano: `hero-points.js` utiliza WebGL2 y el archivo `assets/hero-m-points.bin`. Incluye ensamblaje de partículas, giro, transformación M ↔ orbe y reacción al puntero. El binario respondió con **713,260 bytes** en la consulta del 16/12/2026. Hay además animaciones GSAP de letras, trazado de rutas, indicadores, apariciones y controles magnéticos. El sitio permite pausar movimiento y respeta la preferencia del sistema.

### Adaptación propuesta

| Elemento | Tratamiento propuesto |
|---|---|
| Login | Dos mitades en escritorio: M centrada en el panel visual izquierdo; formulario en el derecho. En móvil, M compacta arriba y formulario inmediatamente debajo. |
| M | Reutilizar geometría y comportamiento originales como componente aislado; entrada de aproximadamente 1.6 s y giro suave. Pausar mediante control visible, pestaña oculta o pantalla no visible. |
| Menú lateral | Cambio de anchura/apertura de 180–240 ms; selección y foco inmediatos. |
| Vistas y paneles | Entrada breve de 160–220 ms con opacidad y desplazamiento de 6–10 px. Formularios disponibles desde el primer render. |
| Guardado, subida y agentes | Progreso real, confirmación legible y latido solo durante actividad comprobada. Nunca simular porcentajes de trabajo. |
| Recorrido de pieza | Destacar el paso actual y su responsable; transición corta cuando cambia el estado real. |
| Movimiento reducido | M estática, controles y contenido visibles. Aplicar preferencia del sistema o preferencia manual más restrictiva. |

Propongo reservar la animación expresiva para el acceso y usar movimiento breve durante el trabajo. El formulario no esperará a la M ni a una pantalla de carga. Las tareas de precisión conservarán controles estables.

**Implementación posterior de la M:** carga diferida, alternativa visual estática desde el primer render, densidad/calidad adaptable, límite de resolución y liberación de buffers, observadores y listeners al desmontar. La copia original necesita adaptación al ciclo de vida de React; no basta pegar el script global. Manejar ausencia/pérdida de WebGL y errores de descarga. Mantener los recursos en la app evita depender de cambios del sitio público. Confirmar diferencias de color entre CSS publicado y manual antes de fijar tokens: el manual local conserva la prioridad.

## 5. Cambios propuestos por módulo

| Pantalla | Cambio concreto | Resultado verificable |
|---|---|---|
| Hoy | Una bandeja priorizada: requiere decisión, bloqueado, trabajando y próximo a salir. Resumen pequeño y acceso directo a cada tarea. | Se distingue quién debe actuar y cuál es la siguiente acción sin recorrer varias secciones. |
| Ideas | Lista y conversación con espacio suficiente; en móvil alternar «Ideas / Conversación». Historial claro, estado en cola/trabajando/error y protección contra envíos duplicados. | Conversar y revisar propuestas sin perder el contexto; un fallo no se presenta como pedido exitoso. |
| Subir archivos | Flujo pieza → archivos → seguimiento. Mostrar tipos/tamaño admitidos, selección por teclado, progreso por archivo y reintento. | Se distingue archivo recibido, esperando procesamiento y edición iniciada; la nube no se confunde con la PC. |
| Piezas | Vista tablero y alternativa lista; búsqueda por título, filtros de estado/pilar/etapa y restablecimiento de filtros. | Una pieza es localizable aunque el tablero sea más ancho que la pantalla. |
| Ficha de pieza | Cabecera compacta, estado, siguiente paso y responsable; pestañas Resumen / Guion / Edición / Copy / Historial; estrategia en panel secundario. | La vista principal muestra la tarea y las notas; acciones de aprobación y descarte tienen contexto y resultado visible. |
| Calendario | Mes en escritorio, agenda en móvil, «sin fecha» como lista aparte y zona horaria explícita. | Consultar una salida desde móvil sin depender de una cuadrícula de 770 px. |
| Publicaciones | Programadas / Publicadas / Fallidas. Vista previa de cuenta, red, texto y hora antes de confirmar. Cancelación con resultado y reintento. | Se sabe qué se publicará y dónde. Evitar dobles programaciones mediante validación en servidor/base. |
| Métricas | Periodo y ventana claros; resumen por objetivo y tabla secundaria; campos faltantes diferenciados de ceros y cobertura visible. | Los totales no sugieren mediciones inexistentes. |
| Automatizaciones | Lista → configuración → vista previa → revisión. Separar «diseñada/lista» de «realmente activa en proveedor». | El estado refleja ejecución comprobada; activar o pausar exige el permiso correspondiente. |
| En vivo | Resumen humano del trabajo y errores; bitácora técnica expandible, filtros por pieza/agente, cola y última actualización. | Es posible detectar un trabajo detenido sin leer registros internos completos. |
| Conexiones | Dentro de Ajustes, separar redes de publicación e infraestructura; mostrar estado comprobado o «declarado manualmente». | «Conectada» no se interpreta como una prueba automática si solo cambió un selector. |

La ficha respetará las puertas actuales: Eric aprueba IDEA_OK, GUION_OK y CORTE_OK de Capital con criterio. El rediseño del menú no cambia estas reglas.

## 6. Nuevo módulo Ajustes

### Equipo

Lista con nombre, correo, rol y estado: invitación pendiente, activo, suspendido o vencido. Acciones según permiso: invitar, reenviar/cancelar invitación, cambiar rol y suspender acceso. Confirmación contextual y registro de quién hizo cada cambio. El propietario no podrá perder el acceso por su propia acción ni quedar el espacio sin propietario.

**Flujo:** invitar por correo → revisar rol → enviar → aceptar enlace → establecer contraseña si corresponde → activar membresía → entrar a Hoy. Un usuario ya registrado en el Supabase compartido acepta una nueva membresía con su cuenta existente: no se le obliga a reemplazar su contraseña.

La invitación será de un solo uso, con vencimiento validado y protección contra reenvíos repetidos. La lista debe distinguir «envío solicitado» de aceptación; no afirmar entrega del correo sin evidencia. Una revocación invalida el acceso a los datos aunque haya una sesión de Auth abierta.

### Mi cuenta y seguridad

- Nombre y datos básicos de la cuenta.
- Cambiar mi contraseña con confirmación y reautenticación cuando corresponda; mostrar/ocultar contraseña sin perder el foco.
- «Olvidé mi contraseña» en el login: solicitar correo → respuesta neutral → enlace válido → nueva contraseña → confirmación. Contemplar enlace vencido, usado, abierto desde otro navegador o callback incompleto.
- En Equipo, «Enviar recuperación» para un miembro elegible. Cada persona define su contraseña; el administrador no la ve ni la escribe por ella.
- Cierre de sesión visible y manejo de sesión vencida.
- Como Auth pertenece al proyecto Korsego compartido, cambiar la contraseña afecta a esa identidad en otros productos que usen la misma cuenta. Explicarlo en Mi cuenta. Suspender una membresía afecta solo a Content Manager.

### Preferencias

Movimiento según sistema / reducido, barra lateral expandida/reducida y zona horaria de visualización. Al programar, mostrar la zona efectiva de la hora elegida y conservar instantes de salida en UTC; verificar la compatibilidad con worker/calendario antes de habilitar esa preferencia.

### Conexiones

Trasladar la pantalla actual y simplificarla. Ayuda de instalación solo para administradores, coherente con el arranque automático que ya documenta `ESTADO.md`. No mostrar comandos `npm start` al equipo como solución general.

### Roles iniciales recomendados

| Capacidad | Propietario (Eric) | Administrador | Editor | Consulta |
|---|---|---|---|---|
| Ver piezas, calendario, publicaciones y métricas | Sí | Sí | Sí | Sí |
| Crear ideas, subir material, editar borradores y dejar notas | Sí | Sí | Sí | No |
| Aprobar las puertas reservadas a Eric | Sí | No | No | No |
| Programar, cancelar publicaciones y activar/pausar automatizaciones | Sí | Sí, respetando puertas | No | No |
| Administrar conexiones y equipo | Sí | Sí, sin otorgar propietario ni alterar a Eric | No | No |
| Preferencias y contraseña propias | Sí | Sí | Sí | Sí |

Esta matriz es parte de la propuesta a aprobar. La programación respetará las aprobaciones editoriales y las reglas actuales, incluida la ventana de veto. Cualquier delegación de esas aprobaciones necesita una decisión explícita de Eric.

## 7. Diseño técnico para que Ajustes funcione de verdad

1. Crear tablas de miembros/invitaciones/auditoría y preferencias bajo **`capital_morgan`**, vinculadas a `auth.users.id`. Separar estas preferencias de la tabla técnica `ajustes`, que ya contiene configuración del vigía.
2. Preparar migración incremental que conserve el acceso del propietario y los datos existentes; comprobar las funciones/políticas reales de Korsego antes de aplicarla. No reutilizar ciegamente el `search_path = public` de la migración inicial.
3. Permisos en RLS por operación y capacidad. Proteger columnas sensibles y transiciones de estados; una política general de editor sobre `piezas` permitiría saltarse puertas. Registrar identidad del actor con validación del lado de base/servidor.
4. Proponer una **Edge Function de Supabase** para las operaciones administrativas de Auth: validar sesión, membresía activa y capacidad antes de invitar. La app conserva su clave pública; la clave administrativa permanece en el entorno servidor de Supabase, respetando la decisión documentada de no ponerla en Vercel. [Documentación oficial de seguridad de funciones](https://supabase.com/docs/guides/functions/auth).
5. Tratar Auth y membresía como pasos separados, con estados recuperables si falla uno. Evitar enumeración o listado global de usuarios del proyecto compartido. Resolver internamente el caso de correo existente. La suspensión no borrará ni bloqueará globalmente al usuario en Korsego.
6. Usar los flujos soportados de invitación y recuperación; revisar plantillas, caducidad, límites y SMTP. El estado local menciona Resend pendiente: **su configuración efectiva no se verificó**, ni debe asumirse correo de equipo operativo. Revisar impacto en otros productos antes de tocar ajustes globales de Auth. [Invitación](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [contraseñas y recuperación](https://supabase.com/docs/guides/auth/passwords).
7. Adaptar callback, proxy y rutas de aceptar invitación/restablecer contraseña. Destinos internos permitidos explícitamente y mensajes comprensibles; los enlaces no pueden llevar a destinos arbitrarios.
8. Revisar `adminActual()` en `lib/r2.ts` y las rutas `/api/media` y `/api/subidas` para permitir leer o subir según rol. Revisar el token compartido del worker: no distribuir capacidades de escritura a usuarios de consulta. Migrar las llamadas locales a autorización por operación/identidad o a una pasarela autorizada, conservando la subida directa para quien pueda usarla.
9. Validar la autoridad de quien encola trabajos y de quien aprueba antes de que el worker actúe con su clave privilegiada. La UI oculta no protege una escritura directa a Supabase. Conservar eventos automáticos como identidad del sistema, diferenciada de una decisión de Eric.
10. Probar aislamiento entre miembros y entre proyectos de Korsego, incluyendo acceso revocado con sesión todavía abierta. [Guía oficial de RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 8. Orden de ejecución tras aprobar

| Fase | Entregable | Cierre verificable |
|---|---|---|
| 1. Base visual y navegación | Tokens, componentes compartidos, barra lateral, cabecera y estados comunes. | Diez módulos accesibles, rutas compatibles, escritorio/móvil y teclado funcionando. |
| 2. Login y marca | M aislada, formulario, recuperación y aceptación de invitaciones. | Formulario inmediato; movimiento reducido/sin WebGL; enlaces válidos y vencidos probados. |
| 3. Equipo y permisos | Ajustes, migración, función administrativa, autorización de medios/worker y auditoría. | Pruebas positivas y negativas por rol; propietario conserva acceso; sin afectar otros productos. |
| 4. Flujo de contenido | Hoy, Ideas, Subir, Piezas y ficha. | Idea → aprobación → guion → material → edición, con estados y permisos coherentes. |
| 5. Distribución y análisis | Calendario, Publicaciones, Métricas, Automatizaciones y Conexiones. | Previsualización, horarios, fallos y datos ausentes entendibles; llamadas repetidas controladas. |
| 6. Validación y entrega | Capturas, comprobaciones funcionales y técnicas, documentación y reversión. | Revisión final local/preview y despliegue conforme al alcance aprobado. |

Fases 2 y 3 se entregan coordinadas: no se habilita una invitación que no pueda completarse. Trabajar sobre los cambios existentes del repositorio, sin incluir modificaciones ajenas en los commits.

## 9. Criterios de aceptación

- Validar al menos 390, 768, 1024, 1440 y 1920 px; revisar reflujo a 320 px y zoom 200 %. Sin desbordamiento de página; tablas/tablero podrán tener región de desplazamiento identificada.
- Tabulación completa, foco visible, nombres accesibles, Escape y foco de paneles; objetivos táctiles principales de aproximadamente 44 px; avisos anunciados sin repetir toda la bitácora.
- Carga, vacío, error, éxito y pérdida de conexión diferenciados en cada módulo. Nunca presentar «sin datos» como conclusión de una consulta fallida.
- M con y sin WebGL, movimiento reducido, pausa manual, cambio de pestaña, navegación y regreso al login sin duplicar recursos. Medir coste en móvil antes de fijar calidad.
- Recuperación e invitación de extremo a extremo, incluso con cuenta existente, correo rechazado, enlace vencido y miembro suspendido. No usar personas reales sin autorización para las pruebas de correo.
- Cada rol intenta acciones permitidas y denegadas desde UI y llamadas directas, incluyendo escritura de estado, medios, token local y trabajos del worker.
- Probar IDEA_OK, GUION_OK, veto y CORTE_OK de Capital con criterio sin cambiar las puertas editoriales. Publicación de prueba sin salidas públicas involuntarias.
- Ejecutar `npm run typecheck` y `npm run build` durante la implementación; pruebas de navegador y de autorización proporcionales a esos cambios. La revisión actual solo añade documentos, evidencia y maqueta.
- Antes de una migración real: respaldo y prueba de restauración/retorno, orden de cambios compatible y validación del propietario. Si falla permisos o correo, mantener cerrada la incorporación de equipo.

## 10. Material para revisar y decisión solicitada

- **`propuesta.html`**: maqueta local navegable de Hoy, ficha de pieza, login y Ajustes. Los datos están marcados como demostración; sus controles no modifican la app ni envían correos.
- **`referencia/`**: recursos públicos del sitio para mostrar la M original en la maqueta; procedencia documentada en `FUENTES.md`.
- **`evidencia/`**: capturas de referencia y de la propuesta, incluyendo escritorio y móvil.

Se solicita aprobar o ajustar tres decisiones: **(1)** menú y agrupaciones, **(2)** login de dos mitades con M y movimiento moderado en la app, **(3)** Ajustes con la matriz de roles anterior. Aprobar este plan autoriza desarrollar y verificar ese alcance. No autoriza enviar invitaciones reales, cambiar contraseñas, publicar contenidos ni desplegar cambios globales de Auth sin que esas acciones estén incluidas expresamente.

La espera mantiene la interfaz actual. No detiene ningún proceso por cambios de esta revisión: no se han cambiado pantallas, usuarios, base de datos, worker ni producción.
