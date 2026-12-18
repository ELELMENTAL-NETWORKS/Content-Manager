import type { ReactNode } from "react";
import Link from "next/link";
import { MarcaAnimada } from "./MarcaAnimada";
export function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="login-layout"><section className="login-arte" aria-label="Capital Morgan"><Link href="/login" className="rotulo-fuerte" style={{ textDecoration: "none" }}>Capital Morgan</Link><p className="login-lema">Todo tu equipo de Marketing en un solo lugar</p><MarcaAnimada /></section><section className="login-formulario"><div className="login-interior">{children}</div></section></main>;
}
