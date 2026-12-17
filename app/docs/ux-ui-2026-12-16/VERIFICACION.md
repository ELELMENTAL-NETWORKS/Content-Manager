# Verificación de la propuesta · 16/12/2026

## Inspección de referencias

- Navegador Chrome con contexto nuevo, sin sesión: sitio público y login publicado.
- Sitio: escritorio, móvil y preferencia de movimiento reducido. La versión WebGL se activó (`hero-3d`); no se registraron errores JavaScript en esa inspección.
- Login actual: escritorio 1440 × 1000 y móvil 390 × 844. En la captura móvil, ancho del documento = ancho de pantalla (390 px).
- No se inició sesión, no se accedió a credenciales y no se probaron operaciones contra datos autenticados.

## Maqueta aislada

Chrome, seis anchos: **320, 390, 768, 1024, 1440 y 1920 px**, altura de prueba de 1000 px. Se recorrieron Hoy, Pieza, Ajustes y Login: **24 combinaciones sin desbordamiento horizontal de página**. Las tablas y el recorrido conservan desplazamiento interno cuando lo necesitan.

Se detectó y corrigió el ancho mínimo del contenedor de Ajustes en móvil antes de repetir la verificación completa. Se ajustó también la separación de la M y el texto del login móvil.

Comprobaciones de interacción:

- Abrir diálogo de invitación y completar simulación, verificando el aviso de que no se creó cuenta ni se envió correo.
- Mostrar recuperación de acceso y completar simulación, verificando el aviso de que no se envió correo.
- Activar pausa y verificar el estado de movimiento de la maqueta.
- Abrir menú móvil, cerrarlo con Escape y verificar `aria-expanded`.
- Cambiar pestañas de pieza con flechas del teclado y verificar selección.
- Activar preferencia del navegador de movimiento reducido y cargar la vista de login.
- Verificar que la M obtiene su contexto WebGL (`hero-3d`).

Resultado de la última ejecución: **sin errores JavaScript ni respuestas HTTP de recursos con estado ≥400**. Registro legible por máquina: `evidencia/verificacion-maqueta.json`. Capturas de las cuatro vistas a 390 y 1440 px en la misma carpeta.

La copia `referencia/hero-points.js` coincide por SHA-256 con el recurso público descargado:

```text
B14547496E8CFA2C54A770CCB89E8946FA135A7473786F06B32E8FCD21C6B29E
```

## Alcance de estos resultados

Estas comprobaciones corresponden a la maqueta de diseño. No validan permisos reales, envío de correo, restauración de contraseña, publicación, migraciones ni integración con el worker. El plan incluye esas pruebas para la implementación posterior.

No se ejecutó build/typecheck de la app porque solo se añadieron documentación, recursos de referencia y una maqueta fuera de su código de producción. No se modificaron `src/`, migraciones ni worker en esta revisión. La modificación que ya existía en `worker/index.mjs` es ajena a este trabajo.
