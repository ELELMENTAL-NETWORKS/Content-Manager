"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWorker } from "@/lib/datos";

const SECCIONES = [
  { href: "/", nombre: "Hoy" },
  { href: "/ideas", nombre: "Ideas" },
  { href: "/subir", nombre: "Subir" },
  { href: "/en-vivo", nombre: "En vivo" },
  { href: "/piezas", nombre: "Piezas" },
  { href: "/calendario", nombre: "Calendario" },
  { href: "/publicaciones", nombre: "Publicaciones" },
  { href: "/metricas", nombre: "Métricas" },
  { href: "/automatizaciones", nombre: "Automatizaciones" },
  { href: "/conexiones", nombre: "Conexiones" },
];

export function Nav() {
  const ruta = usePathname();
  const w = useWorker();
  if (ruta.startsWith("/login") || ruta.startsWith("/privacidad") || ruta.startsWith("/terminos") || ruta.startsWith("/tiktok/callback")) return null;
  return (
    <header style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", padding: "12px clamp(16px, 3.5vw, 48px)", borderBottom: "1px dashed var(--dash)" }}>
      <Link href="/" style={{ display: "flex", alignItems: "baseline", gap: 12, textDecoration: "none" }}>
        <span style={{ fontFamily: "var(--mono)", fontWeight: 700, fontSize: 13, letterSpacing: ".28em" }}>CAPITAL MORGAN</span>
        <span className="rotulo">/ Content Manager</span>
      </Link>
      <nav aria-label="Secciones" style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
        {SECCIONES.map((s) => {
          const activa = s.href === "/" ? ruta === "/" : ruta.startsWith(s.href);
          return (
            <Link key={s.href} href={s.href} aria-current={activa ? "page" : undefined}
              style={{ padding: "12px 12px", textDecoration: "none", fontFamily: "var(--mono)", fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", borderBottom: `2px solid ${activa ? "var(--accent)" : "transparent"}` }}>
              {s.nombre}
            </Link>
          );
        })}
      </nav>
      <span className="rotulo" title={w.visto ? `Último latido: ${new Date(w.visto).toLocaleString("es-MX")}` : "El worker nunca se ha conectado"} style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span className={`punto-vivo ${w.enLinea ? "on" : ""}`} style={{ background: w.enLinea ? "var(--accent)" : "var(--dash)" }} />
        {w.enLinea ? "PC en línea" : "PC apagada"}
      </span>
    </header>
  );
}
