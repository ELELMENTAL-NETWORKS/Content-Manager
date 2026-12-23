"use client";
// Página pública: el cliente llena su brief sin cuenta, con el enlace /brief#<token>.
// El token va después de «#» para que no viaje al servidor ni quede en registros o en el «referer».
import { useCallback, useEffect, useRef, useState } from "react";
import { FormularioBrief } from "@/components/FormularioBrief";
import { ChatBrief } from "@/components/ChatBrief";
import { Roadmap } from "@/components/Roadmap";
import { avance, limpiar, TIPOS_CLIENTE, type EstadoBrief, type PasoHecho, type Respuestas, type TipoCliente } from "@/lib/brief";
import { supabase } from "@/lib/supabase/client";

type Datos = { nombre: string; equipo?: string; tipo: TipoCliente; estado: EstadoBrief; respuestas: Respuestas; enviado_at: string | null; vence_at: string;
  onboarding?: Record<string, Pick<PasoHecho, "hecho" | "at">> };
const mensajeError = (m: string) => /no es válido|venció|ya fue enviado|límite|no válidas/i.test(m) ? m : "No hubo conexión. Revisa tu internet e inténtalo de nuevo.";

export default function BriefPublico() {
  const [token, setToken] = useState<string | null>(null);
  const [datos, setDatos] = useState<Datos | null>(null), [valores, setValores] = useState<Respuestas>({});
  const [error, setError] = useState(""), [cargando, setCargando] = useState(true);
  const [guardado, setGuardado] = useState<"" | "guardando" | "guardado" | "error">(""), [sucio, setSucio] = useState(false);
  const [marcar, setMarcar] = useState(false), [enviando, setEnviando] = useState(false);
  const [chat, setChat] = useState(true), [vista, setVista] = useState<"chat" | "brief">("chat");
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null), valoresRef = useRef(valores); valoresRef.current = valores;

  useEffect(() => {
    const t = location.hash.slice(1).trim();
    setToken(t);
    if (!/^[0-9a-f]{64}$/.test(t)) { setError("Este enlace no es válido. Revisa que lo hayas copiado completo o pide uno nuevo a tu equipo."); setCargando(false); return; }
    supabase().rpc("brief_publico", { p_token: t }).then(({ data, error }: { data: Datos | null; error: { message: string } | null }) => {
      if (error || !data) setError(mensajeError(error?.message ?? ""));
      else { setDatos(data); setValores(data.respuestas ?? {}); }
      setCargando(false);
    });
  }, []);

  const guardar = useCallback(async (enviar = false) => {
    if (!token) return false;
    if (temporizador.current) clearTimeout(temporizador.current);
    setGuardado("guardando");
    const { data, error } = await supabase().rpc("guardar_brief_publico", { p_token: token, p_respuestas: limpiar(valoresRef.current), p_enviar: enviar });
    if (error) { setGuardado("error"); setError(mensajeError(error.message)); return false; }
    setGuardado("guardado"); setSucio(false); setError("");
    if (data === "enviado") setDatos(d => d && { ...d, estado: "enviado", enviado_at: new Date().toISOString(), onboarding: d.onboarding && { ...d.onboarding, brief: { hecho: true, at: new Date().toISOString() } } });
    return true;
  }, [token]);

  // Guardado automático 4 s después del último cambio.
  useEffect(() => {
    if (!sucio || datos?.estado !== "borrador") return;
    temporizador.current = setTimeout(() => { guardar(); }, 4000);
    return () => { if (temporizador.current) clearTimeout(temporizador.current); };
  }, [valores, sucio, datos?.estado, guardar]);
  useEffect(() => { if (!sucio) return; const aviso = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", aviso); return () => removeEventListener("beforeunload", aviso); }, [sucio]);

  async function enviar() {
    const { completo, faltan } = avance(valores);
    setVista("brief");
    if (!completo) { setMarcar(true); const campo = document.getElementById(`campo-${faltan[0].clave}`); if (campo) campo.focus(); else document.getElementById(`et-${faltan[0].clave}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (!confirm("¿Enviar tu brief? Después ya no podrás editarlo; si necesitas cambiar algo, escríbele a tu equipo.")) return;
    setEnviando(true); await guardar(true); setEnviando(false); scrollTo({ top: 0 });
  }

  const editable = datos?.estado === "borrador";
  const conChat = editable && chat && !!token;
  const { respondidas, total, faltan } = avance(valores);
  return <main className="marco brief-publico">
    <div><p className="rotulo">{datos?.equipo ? `${datos.equipo} · Brief de marca` : "Content Manager · Brief de marca"}</p><h1 className="titulo" style={{ marginTop: 12 }}>{datos ? datos.nombre : "Brief de marca"}</h1>
      {datos && <p className="suave">{TIPOS_CLIENTE[datos.tipo]} · Con esto te proponemos tu mensaje, tu estilo y tu calendario. Son unos 10 minutos y se guarda solo: puedes cerrar y volver con el mismo enlace hasta el {new Date(datos.vence_at).toLocaleDateString("es-MX", { day: "numeric", month: "long" })}.</p>}</div>
    {cargando && <div className="estado-consulta" role="status" aria-busy="true"><p>Cargando tu brief…</p></div>}
    {!cargando && !datos && <div className="estado-consulta estado-error" role="alert"><p>{error}</p></div>}
    {datos && <>
      {datos.estado !== "borrador" && <div className="aviso" role="status"><strong>¡Gracias! Recibimos tu brief{datos.enviado_at ? ` el ${new Date(datos.enviado_at).toLocaleDateString("es-MX", { day: "numeric", month: "long" })}` : ""}.</strong> Tu equipo lo revisará y te contactará para los siguientes pasos. Si necesitas cambiar algo, escríbeles directamente.</div>}
      {datos.onboarding && <section className="caja" aria-labelledby="tu-arranque"><div className="caja-cab"><h2 className="rotulo-fuerte" id="tu-arranque">Tu arranque con nosotros</h2></div><div className="caja-cuerpo"><Roadmap avance={datos.onboarding} modo="cliente" /></div></section>}
      {conChat && <div className="brief-vistas" role="tablist" aria-label="Chat o formulario">
        <button type="button" role="tab" aria-selected={vista === "chat"} onClick={() => setVista("chat")}>Chat</button>
        <button type="button" role="tab" aria-selected={vista === "brief"} onClick={() => setVista("brief")}>Mi brief · {respondidas}/{total}</button>
      </div>}
      <div className={conChat ? "brief-con-chat" : undefined} data-vista={vista}>
      {conChat && <div className="brief-col-chat"><ChatBrief token={token!} nombre={datos.nombre} equipo={datos.equipo}
        antesDeEnviar={async () => !sucio || await guardar()}
        alGuardar={r => { setValores(r); setSucio(false); setGuardado("guardado"); }}
        alNoDisponible={() => setChat(false)} /></div>}
      <div className={conChat ? "brief-col-form" : "stack-contenido"}>
        {editable && <p className="aviso" style={{ margin: 0 }}>Nunca escribas contraseñas aquí. Las preguntas con <span style={{ color: "var(--accent)" }}>*</span> son necesarias para enviar.</p>}
        <FormularioBrief valores={valores} cambiar={r => { setValores(r); setSucio(true); setGuardado(""); }} soloLectura={!editable} marcarFaltantes={marcar} />
        {editable && <div className="caja" style={{ position: "sticky", bottom: 0, zIndex: 2 }}><div className="caja-cuerpo" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", padding: "12px 20px" }}>
          <p className="ayuda" style={{ margin: 0 }} role="status" aria-live="polite">{respondidas}/{total} esenciales{faltan.length ? ` · faltan ${faltan.length} obligatorias` : ""} · {guardado === "guardando" ? "Guardando…" : guardado === "guardado" ? "Avance guardado" : guardado === "error" ? "No se guardó" : sucio ? "Cambios sin guardar" : "Todo guardado"}</p>
          <div className="fila"><button className="btn btn-chico btn-tenue" disabled={!sucio || guardado === "guardando"} onClick={() => guardar()}>Guardar avance</button><button className="btn btn-chico btn-primario" disabled={enviando} onClick={enviar}>{enviando ? "Enviando…" : "Enviar brief"}</button></div>
        </div></div>}
      </div>
      </div>
      {error && <p role="alert" style={{ color: "var(--accent)", margin: 0 }}>{error}</p>}
    </>}
  </main>;
}
