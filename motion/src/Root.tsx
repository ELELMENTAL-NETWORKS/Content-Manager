import React from "react";
import { Composition } from "remotion";
import { FORMATOS, FPS } from "./marca";
import { ReelEditado, calcularMetadataReel, ejemploReel } from "./compositions/ReelEditado";
import { TituloGancho, LowerThird, DatoClave, CierreCTA } from "./components/Graficos";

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

    {/* Piezas sueltas: para exportar como .mov/.webm con alfa y usarlas en otro editor (Premiere/CapCut) */}
    <Composition id="Gancho" component={TituloGancho} defaultProps={{ texto: "Lo que nadie te dice de invertir", resaltar: "invertir" }} fps={FPS} {...v} durationInFrames={90} />
    <Composition id="LowerThird" component={LowerThird} defaultProps={{}} fps={FPS} {...v} durationInFrames={120} />
    <Composition id="DatoClave" component={DatoClave} defaultProps={{ valor: 12, sufijo: "%", etiqueta: "Etiqueta del dato", tono: "acento" as const, fondoSolido: true }} fps={FPS} {...v} durationInFrames={90} />
    <Composition id="CierreCTA" component={CierreCTA} defaultProps={{ cta: "Sígueme para más" }} fps={FPS} {...v} durationInFrames={90} />
  </>
);
