"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AccesoProvider } from "./Acceso";
import { Nav } from "./Nav";
export function AppShell({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const publica = ["/login", "/auth", "/privacidad", "/terminos", "/tiktok/callback", "/brief"].some(p => ruta === p || ruta.startsWith(p + "/"));
  if (publica) return children;
  return <AccesoProvider><Nav>{children}</Nav></AccesoProvider>;
}
