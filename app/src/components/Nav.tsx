"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useWorker } from "@/lib/datos";
import { useAcceso, salir } from "./Acceso";
import { ROLES, ROLES_CUENTA } from "@/lib/permisos";
const GRUPOS = [
  { nombre: "Tu día", items: [["/", "Hoy", "◫"]] },
  { nombre: "Clientes", items: [["/clientes", "Clientes", "◎"], ["/cuentas", "Cuentas y equipos", "◇"]] },
  { nombre: "Estrategia", items: [["/biblioteca", "Formatos y ganchos", "❖"]] },
  { nombre: "Contenido", items: [["/ideas", "Ideas", "✧"], ["/piezas", "Piezas", "▤"], ["/subir", "Subir archivos", "↑"]] },
  { nombre: "Distribución", items: [["/calendario", "Calendario", "▦"], ["/publicaciones", "Publicaciones", "↗"], ["/automatizaciones", "Automatizaciones", "⇄"]] },
  { nombre: "Análisis", items: [["/metricas", "Métricas", "▥"]] },
  { nombre: "Sistema", items: [["/en-vivo", "En vivo", "≋"], ["/ajustes", "Ajustes", "⚙"]] },
];
export function Nav({ children }: { children: ReactNode }) {
  const ruta = usePathname(), w = useWorker(), acceso = useAcceso();
  const [compacta, setCompacta] = useState(false), [abierto, setAbierto] = useState(false), [error, setError] = useState("");
  const [movil, setMovil] = useState(false);
  const menu = useRef<HTMLElement>(null), boton = useRef<HTMLButtonElement>(null), contenido = useRef<HTMLDivElement>(null);
  const activa = (href: string) => href === "/" ? ruta === "/" : ruta === href || ruta.startsWith(href + "/");
  // Las cuentas externas solo ven Clientes y la biblioteca (patrones globales y los suyos); el equipo de Capital Morgan ve todo.
  const soloCuentas = !acceso?.rol;
  const grupos = soloCuentas ? GRUPOS.filter(g => g.nombre === "Clientes" || g.nombre === "Estrategia") : GRUPOS.map(g => ({ ...g, items: g.items.filter(([href]) => href !== "/cuentas" || !!acceso?.cuentas?.length) }));
  const rolVisible = acceso?.rol ? ROLES[acceso.rol] : acceso?.cuentas?.length === 1 ? `${ROLES_CUENTA[acceso.cuentas[0].rol]} · ${acceso.cuentas[0].nombre}` : acceso?.cuentas?.length ? "Varias cuentas" : "";
  const grupo = GRUPOS.find(g => g.items.some(([href]) => activa(href)));
  const seccion = grupo?.items.find(([href]) => activa(href))?.[1] ?? "Content Manager";
  useEffect(() => { try { setCompacta(localStorage.getItem(`cm-nav-${acceso?.id}`) === "compacta"); } catch {} }, [acceso?.id]);
  useEffect(() => { const actualizar = () => { try { setCompacta(localStorage.getItem(`cm-nav-${acceso?.id}`) === "compacta"); } catch {} }; window.addEventListener("cm:navegacion", actualizar); return () => window.removeEventListener("cm:navegacion", actualizar); }, [acceso?.id]);
  useEffect(() => { setAbierto(false); }, [ruta]);
  useEffect(() => {
    const mq = matchMedia("(max-width: 1023px)");
    const sincronizar = () => { setMovil(mq.matches); if (!mq.matches && abierto) setAbierto(false); if (menu.current) menu.current.inert = mq.matches && !abierto; };
    sincronizar(); mq.addEventListener("change", sincronizar);
    if (abierto) { menu.current?.querySelector<HTMLElement>("a,button")?.focus(); document.body.style.overflow = "hidden"; if (contenido.current) contenido.current.inert = true; }
    const tecla = (e: KeyboardEvent) => {
      if (!abierto) return;
      if (e.key === "Escape") { setAbierto(false); boton.current?.focus(); }
      if (e.key === "Tab") {
        const items = menu.current?.querySelectorAll<HTMLElement>("a,button"); const primero = items?.[0], ultimo = items?.[items.length - 1];
        if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo?.focus(); }
        if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero?.focus(); }
      }
    };
    document.addEventListener("keydown", tecla);
    return () => { mq.removeEventListener("change", sincronizar); document.removeEventListener("keydown", tecla); document.body.style.overflow = ""; if (contenido.current) contenido.current.inert = false; };
  }, [abierto]);
  function cambiarMenu() {
    if (matchMedia("(max-width:1023px)").matches) setAbierto(!abierto);
    else { setCompacta(!compacta); try { localStorage.setItem(`cm-nav-${acceso?.id}`, compacta ? "expandida" : "compacta"); } catch {} }
  }
  return <div className={`app-shell ${compacta ? "nav-compacta" : ""} ${abierto ? "nav-abierta" : ""}`}>
    <a href="#contenido-principal" className="saltar">Saltar al contenido</a>
    {abierto && <button className="nav-fondo" tabIndex={-1} aria-label="Cerrar navegación" onClick={() => { setAbierto(false); boton.current?.focus(); }} />}
    <aside className="nav-lateral" ref={menu} id="navegacion">
      <Link href={soloCuentas ? "/clientes" : "/"} className="nav-marca" aria-label="Capital Morgan, inicio"><span className="marca-completa">CAPITAL MORGAN</span><span className="marca-corta" aria-hidden="true">CM</span><span className="nav-subtitulo">Content Manager</span></Link>
      <nav aria-label="Secciones">{grupos.map(g => <div className="nav-grupo" key={g.nombre}><p className="nav-rotulo">{g.nombre}</p>{g.items.map(([href, nombre, icono]) => <Link href={href} key={href} className="nav-enlace" title={nombre} aria-label={nombre} aria-current={activa(href) ? "page" : undefined}><span className="nav-icono" aria-hidden="true">{icono}</span><span className="nav-nombre">{nombre}</span></Link>)}</div>)}</nav>
      <div className="nav-pie">{!soloCuentas && <p className="nav-estado" title={w.visto ? `Último contacto: ${new Date(w.visto).toLocaleString("es-MX")}` : undefined}><span className={`punto-vivo ${w.enLinea ? "on" : ""}`} />{w.cargando ? "Comprobando conexión…" : w.enLinea ? "Procesamiento disponible" : "Sin conexión"}</p>}<Link href={soloCuentas ? "/cuentas" : "/ajustes?seccion=cuenta"} className="nav-cuenta"><span className="nav-avatar">{(acceso?.nombre || acceso?.correo || "CM").slice(0,2).toUpperCase()}</span><span className="nav-nombre">{acceso?.nombre || acceso?.correo}<small>{rolVisible}</small></span></Link><button className="nav-salir" title="Cerrar sesión" onClick={() => salir().catch(e => setError(e.message))}>Cerrar sesión</button>{error && <p role="alert">{error}</p>}</div>
    </aside>
    <div className="app-contenido" ref={contenido}><header className="app-cabecera"><button ref={boton} type="button" className="nav-boton" onClick={cambiarMenu} aria-controls="navegacion" aria-expanded={movil ? abierto : !compacta} aria-label="Abrir o reducir navegación">☰</button><p className="rotulo">{grupo?.nombre} / {seccion}{ruta.startsWith("/piezas/") || ruta.startsWith("/clientes/") || ruta.startsWith("/cuentas/") ? " / Ficha" : ""}</p><Link href={soloCuentas ? "/cuentas" : "/ajustes?seccion=cuenta"} className="app-mi-cuenta">Mi cuenta</Link></header><div id="contenido-principal" tabIndex={-1} className="app-pagina" key={ruta}>{children}</div></div>
  </div>;
}
