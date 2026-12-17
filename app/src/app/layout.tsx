import type { Metadata } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/AppShell";
import { Preferencias } from "@/components/Preferencias";
import "./globals.css";

const display = localFont({ src: "../assets/SpaceGrotesk-Variable.ttf", variable: "--font-display", display: "swap" });
const body = localFont({ src: "../assets/Inter-Variable.ttf", variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Content Manager · Capital Morgan",
  description: "Orquestador de contenido de la marca personal de Eric Cuevas",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${display.variable} ${body.variable}`}>
      <body>
        <Preferencias><AppShell>{children}</AppShell></Preferencias>
      </body>
    </html>
  );
}
