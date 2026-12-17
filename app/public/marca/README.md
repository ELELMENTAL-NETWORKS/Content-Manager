# M del login

La versión activa vuelve a ser la **M de partículas del sitio web**, por petición de Eric. `MarcaAnimada.tsx` carga `escena.html`, `escena.js`, `particulas.js` y `hero-m-points.bin` en un iframe local que libera sus recursos al desmontarse. Conserva pausa manual, suspensión al ocultarse y una imagen estática cuando se solicita movimiento reducido. No se carga Three.js ni el GLB en el login.

## Modelo alternativo conservado

`capital-morgan-m.glb` es el archivo `CapitalMorgan_M_3D.glb` descargado por Eric e integrado el 2026-12-16. Los archivos `.blend` y `.usdz.zip` son versiones de autoría y AR del modelo, conservadas en Descargas; no son necesarios para servir el login.

El GLB contiene un modelo, cinco materiales y ninguna pista de animación. `src/components/MarcaModelo.tsx` conserva la implementación alternativa con Three.js, actualmente sin usar.

`m-estatica.png` se utiliza como respaldo visual si WebGL o la descarga de partículas fallan.
