# Remotion: motion graphics de la marca

- `npm run studio`: abre Remotion Studio en el navegador para previsualizar y ajustar.
- `src/marca.ts`: colores, fuentes y zona segura. **Único lugar** donde se cambia el look.
- `src/compositions/ReelEditado.tsx`: composición maestra. El agente `editor-video` la renderiza con un `props.json` por pieza:
  `npx remotion render ReelEditado ../proyectos/<id>/render/final_v1.mp4 --props=../proyectos/<id>/props.json`
- `src/components/`: `Subtitulos` (palabra activa resaltada), `TituloGancho`, `LowerThird`, `DatoClave`, `CierreCTA`.
- Piezas sueltas (Gancho, LowerThird, DatoClave, CierreCTA) para exportar y usar en otro editor.
- `scripts/transcribir.mjs`: transcripción local en español con whisper.cpp → `captions.json` con timestamps por palabra.

Licencia: Remotion es gratis para personas y empresas de hasta 3 empleados; arriba de eso requiere licencia de empresa (remotion.pro).
