"use client";
// Opciones de publicación que TikTok exige mostrar antes de un Direct Post (lineamientos de Content Posting API):
// cuenta, privacidad SIN valor por defecto, interacciones apagadas por defecto (y bloqueadas si la cuenta las tiene
// desactivadas), declaración de contenido comercial y el aviso de consentimiento de música / contenido de marca.

export type CuentaTiktok = {
  nickname?: string; usuario?: string; avatar?: string; privacidad?: string[];
  sin_comentarios?: boolean; sin_duo?: boolean; sin_stitch?: boolean; max_segundos?: number | null; revisado_at?: string;
};
export type ElegidoTiktok = {
  privacy_level: string; comentarios: boolean; duo: boolean; stitch: boolean;
  comercial: boolean; tu_marca: boolean; de_marca: boolean;
};
export const TIKTOK_VACIO: ElegidoTiktok = { privacy_level: "", comentarios: false, duo: false, stitch: false, comercial: false, tu_marca: false, de_marca: false };

const PRIVACIDAD: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos", MUTUAL_FOLLOW_FRIENDS: "Amigos (se siguen mutuamente)",
  FOLLOWER_OF_CREATOR: "Seguidores", SELF_ONLY: "Solo yo",
};

/** Mensaje de error si lo elegido no cumple las reglas de TikTok; null si está bien. */
export function validarTiktok(e: ElegidoTiktok): string | null {
  if (!e.privacy_level) return "Elige quién puede ver el video en TikTok.";
  if (e.comercial && !e.tu_marca && !e.de_marca) return "Si el contenido es comercial, indica si promociona tu marca, la de un tercero o ambas.";
  if (e.de_marca && e.privacy_level === "SELF_ONLY") return "El contenido de marca no puede ser privado («Solo yo»).";
  return null;
}

/** Lo que se guarda en publicaciones.opciones y usa el worker. */
export function opcionesTiktok(e: ElegidoTiktok) {
  return {
    privacy_level: e.privacy_level, disable_comment: !e.comentarios, disable_duet: !e.duo, disable_stitch: !e.stitch,
    brand_organic_toggle: e.comercial && e.tu_marca, brand_content_toggle: e.comercial && e.de_marca,
  };
}

export function OpcionesTiktok({ cuenta, valor, cambiar }: { cuenta: CuentaTiktok | null; valor: ElegidoTiktok; cambiar: (v: ElegidoTiktok) => void }) {
  if (!cuenta?.privacidad?.length) {
    return <p className="suave" style={{ margin: 0, fontSize: 13 }}>Esperando los datos de tu cuenta de TikTok (el worker los consulta al arrancar y cada 30 min).</p>;
  }
  const set = (p: Partial<ElegidoTiktok>) => cambiar({ ...valor, ...p });
  const caja = (etiqueta: string, marcado: boolean, al: (v: boolean) => void, bloqueado = false, nota = "") => (
    <label style={{ display: "flex", gap: 8, alignItems: "center", opacity: bloqueado ? 0.5 : 1, fontSize: 14 }} title={nota}>
      <input type="checkbox" checked={marcado && !bloqueado} disabled={bloqueado} onChange={(e) => al(e.target.checked)} /> {etiqueta}{bloqueado && nota ? ` (${nota})` : ""}
    </label>
  );
  const etiquetaComercial = valor.de_marca ? "Colaboración pagada" : valor.tu_marca ? "Contenido promocional" : null;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div className="fila" style={{ gap: 10, alignItems: "center" }}>
        {cuenta.avatar && <img src={cuenta.avatar} alt="" width={32} height={32} style={{ borderRadius: "50%" }} />}
        <span style={{ fontSize: 14 }}>Se publicará en <strong>{cuenta.nickname}</strong>{cuenta.usuario ? ` (@${cuenta.usuario})` : ""}</span>
      </div>
      <label className="campo"><span className="rotulo">¿Quién puede ver este video?</span>
        <select required value={valor.privacy_level} onChange={(e) => set({ privacy_level: e.target.value })}>
          <option value="" disabled>Elige…</option>
          {cuenta.privacidad.map((p) => (
            <option key={p} value={p} disabled={p === "SELF_ONLY" && valor.de_marca}>
              {PRIVACIDAD[p] ?? p}{p === "SELF_ONLY" && valor.de_marca ? " (no disponible para contenido de marca)" : ""}
            </option>
          ))}
        </select>
      </label>
      <div style={{ display: "grid", gap: 6 }}>
        <span className="rotulo">Permitir a los usuarios</span>
        {caja("Comentar", valor.comentarios, (v) => set({ comentarios: v }), !!cuenta.sin_comentarios, "desactivado en tu cuenta")}
        {caja("Dúo", valor.duo, (v) => set({ duo: v }), !!cuenta.sin_duo, "desactivado en tu cuenta")}
        {caja("Stitch", valor.stitch, (v) => set({ stitch: v }), !!cuenta.sin_stitch, "desactivado en tu cuenta")}
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {caja("Divulgar contenido comercial (promociona una marca, producto o servicio)", valor.comercial, (v) => set({ comercial: v, ...(v ? {} : { tu_marca: false, de_marca: false }) }))}
        {valor.comercial && (
          <div style={{ display: "grid", gap: 6, paddingLeft: 24 }}>
            {caja("Tu marca: te promocionas a ti o a tu negocio", valor.tu_marca, (v) => set({ tu_marca: v }))}
            {caja("Contenido de marca: promocionas a un tercero", valor.de_marca, (v) => set({ de_marca: v, ...(v && valor.privacy_level === "SELF_ONLY" ? { privacy_level: "" } : {}) }))}
            {etiquetaComercial && <p className="suave" style={{ margin: 0, fontSize: 13 }}>Tu video se etiquetará como «{etiquetaComercial}».</p>}
          </div>
        )}
      </div>
      <p className="suave" style={{ margin: 0, fontSize: 12 }}>
        Al publicar, aceptas la{" "}
        {valor.de_marca && <><a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Política de contenido de marca</a> y la </>}
        <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">Confirmación de uso de música</a> de TikTok.
        {cuenta.max_segundos ? ` Duración máxima: ${Math.floor(cuenta.max_segundos / 60)} min.` : ""} Después de publicar, el video puede tardar unos minutos en aparecer en tu perfil.
      </p>
    </div>
  );
}
