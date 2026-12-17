import React from "react";
import { Composition } from "remotion";
import { FORMATOS, FPS } from "./marca";
import { ReelEditado, calcularMetadataReel, calcularMetadataReceta, ejemploReel } from "./compositions/ReelEditado";
import { BrollCarpetaAgentes, BrollFlujoAgentes, BrollAprobado } from "./compositions/BrollAgentes";
import { TituloGancho, LowerThird, DatoClave, CierreCTA, ListaPasos } from "./components/Graficos";

const v = FORMATOS.vertical;

export const RemotionRoot: React.FC = () => (
  <>
    {/* Maestra: la usa el agente editor-video con un props.json por pieza */}
    <Composition
      id="ReelEditado"
      component={ReelEditado}
      defaultProps={ejemploReel}
      calculateMetadata={calcularMetadataReel}
      fps={FPS}
      {...v}
      durationInFrames={300}
    />

    {/* Receta (edicion.json): la forma nueva. Se renderiza con --props=<ruta a edicion.json>; ver scripts/receta.mjs */}
    <Composition
      id="ReelReceta"
      component={ReelEditado}
      defaultProps={ejemploReel}
      calculateMetadata={calcularMetadataReceta}
      fps={FPS}
      {...v}
      durationInFrames={300}
    />

    {/* Piezas sueltas: para exportar como .mov/.webm con alfa y usarlas en otro editor (Premiere/CapCut) */}
    <Composition id="Gancho" component={TituloGancho} defaultProps={{ texto: "Lo que nadie te dice de invertir", resaltar: "invertir" }} fps={FPS} {...v} durationInFrames={90} />
    <Composition id="LowerThird" component={LowerThird} defaultProps={{}} fps={FPS} {...v} durationInFrames={120} />
    <Composition id="DatoClave" component={DatoClave} defaultProps={{ valor: 12, sufijo: "%", etiqueta: "Etiqueta del dato", tono: "acento" as const, fondoSolido: true }} fps={FPS} {...v} durationInFrames={90} />
    {/* B-roll animado de la pieza 2026-12-08_equipo-agentes-ia */}
    <Composition id="BrollCarpetaAgentes" component={BrollCarpetaAgentes} fps={FPS} {...v} durationInFrames={150} />
    <Composition id="BrollFlujoAgentes" component={BrollFlujoAgentes} fps={FPS} {...v} durationInFrames={210} />
    <Composition id="BrollAprobado" component={BrollAprobado} fps={FPS} {...v} durationInFrames={150} />
    <Composition id="CierreCTA" component={CierreCTA} defaultProps={{ cta: "Sígueme para más" }} fps={FPS} {...v} durationInFrames={90} />
    {/* Plantilla "Lista/pasos" (aprobada 2026-12-15): marco modular + rótulo en mono, sin ícono por rol */}
    <Composition
      id="ListaPasos"
      component={ListaPasos}
      defaultProps={{
        titulo: "EL EQUIPO",
        items: [{ texto: "Tendencias" }, { texto: "Guion" }, { texto: "Imágenes" }],
        apariciones: [0, 1, 2],
      }}
      fps={FPS}
      {...v}
      durationInFrames={120}
    />
  </>
);
