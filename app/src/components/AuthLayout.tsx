import type { ReactNode } from "react";
import Link from "next/link";
import { MarcaAnimada } from "./MarcaAnimada";
export function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="login-layout"><section className="login-arte" aria-label="Capital Morgan"><Link href="/login" className="rotulo-fuerte" style={{ textDecoration: "none" }}>Capital Morgan</Link><p className="login-lema">De la idea al plan.<br />Del plan a la acción.</p><MarcaAnimada /></section><section className="login-formulario"><div className="login-interior">{children}</div></section></main>;
}
