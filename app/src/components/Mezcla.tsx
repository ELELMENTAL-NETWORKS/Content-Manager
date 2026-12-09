import { ETAPAS, type Etapa } from "@/lib/estrategia";

/** Balance TOFU/MOFU/BOFU contra la meta 60/30/10. Barras + números (no solo color). */
export function Mezcla({ cuenta, titulo }: { cuenta: Record<Etapa, number>; titulo: string }) {
  const total = cuenta.TOFU + cuenta.MOFU + cuenta.BOFU;
  return (
    <section className="caja">
      <div className="caja-cab"><h2 className="rotulo-fuerte">{titulo}</h2><span className="rotulo">Meta 60 / 30 / 10</span></div>
      <div className="caja-cuerpo" style={{ gap: 10 }}>
        {total === 0 && <p className="suave" style={{ margin: 0 }}>Aún no hay piezas con etapa en este periodo.</p>}
        {(Object.keys(ETAPAS) as Etapa[]).map((e) => {
          const pct = total ? Math.round((cuenta[e] / total) * 100) : 0;
          const meta = Math.round(ETAPAS[e].meta * 100);
          const fuera = total >= 3 && Math.abs(pct - meta) > 15;
          return (
            <div key={e} style={{ display: "grid", gridTemplateColumns: "56px 1fr 96px", gap: 10, alignItems: "center" }}>
              <span className={`chip chip-${e}`}>{e}</span>
              <span style={{ position: "relative", height: 10, background: "var(--paper-2)" }}>
                <span style={{ position: "absolute", inset: 0, width: `${pct}%`, background: "var(--ink)" }} />
                <span title={`Meta ${meta} %`} style={{ position: "absolute", top: -4, bottom: -4, left: `${meta}%`, width: 2, background: "var(--accent)" }} />
              </span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 12, textAlign: "right", color: fuera ? "var(--accent)" : undefined }}>
                {cuenta[e]} · {pct} %{fuera ? " !" : ""}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
