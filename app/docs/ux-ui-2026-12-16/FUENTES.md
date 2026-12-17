# Fuentes y uso de la maqueta

Revisión realizada el 16 de diciembre de 2026. La maqueta es documentación de diseño aislada, fuera de `src/` y `public/`. No cambia la aplicación ni se publica con una ruta de Next.js.

## Referencias

- Manual local: `avatar-branding/manual-de-marca/brandbook.html`, edición «Retícula».
- Sitio de referencia: https://capitalmorgan.com/.
- Login inspeccionado sin autenticación: https://contentmanager.capitalmorgan.com/login.
- `referencia/hero-points.js`: copia del archivo público https://capitalmorgan.com/hero-points.js, conservada sin cambios.
- `referencia/assets/hero-m-points.bin`: geometría original de https://capitalmorgan.com/assets/hero-m-points.bin.
- Fuentes tipográficas de demostración: https://capitalmorgan.com/assets/fonts/SpaceGrotesk-Variable.ttf y https://capitalmorgan.com/assets/fonts/Inter-Variable.ttf.
- `referencia/m.html`: contenedor local de demostración de la M original. No es un componente definitivo de React. La integración de producción deberá incluir alternativa estática y limpieza completa de recursos.

La maqueta utiliza los recursos del sitio de Capital Morgan únicamente para revisar la propuesta solicitada de su propia app. No añade GSAP ni dependencias a la app. Sus formularios no llaman a Auth ni a servicios de correo y no guardan datos.

## Abrir la propuesta

Abrir `propuesta.html` en el navegador permite recorrer la distribución. Para que la geometría de la M se cargue de forma fiable, servir esta carpeta con HTTP: los navegadores pueden bloquear `fetch` al abrir directamente un archivo `file:`.

Ejemplo desde la raíz del repositorio, usando Node ya instalado, sin instalar paquetes:

```powershell
node content-manager/app/docs/ux-ui-2026-12-16/servir.cjs
```

Después abrir `http://127.0.0.1:4317/propuesta.html`. El servidor solo escucha en la propia computadora; Ctrl+C lo detiene.

Pantallas: botones superiores Hoy, Pieza, Ajustes y Login + M. Se pueden revisar pestañas de ficha y ajustes, invitación simulada, recuperación de acceso, mostrar contraseña, menú compacto, menú móvil y pausa de movimiento. Los otros módulos del menú muestran un mensaje sobre su propuesta; no simulan pantallas completas que todavía no están diseñadas.

Los datos de tareas, roles, estados y contadores son demostración. No se ha leído el directorio real de usuarios. Las capturas del interior propuesto son maquetas; las del sitio y del login actual son inspecciones reales sin sesión.
