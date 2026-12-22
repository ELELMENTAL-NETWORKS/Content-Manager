"use client";
// Teléfono con lada: botón con bandera + lada que abre una lista buscable de países, y el número aparte.
// Las banderas son SVG (country-flag-icons): Windows no dibuja los emojis de bandera.
import { useEffect, useId, useRef, useState } from "react";
import * as Banderas from "country-flag-icons/react/3x2";
import { PAISES, separarTelefono, unirTelefono } from "@/lib/telefono";

function Bandera({ iso }: { iso: string }) {
  const B = (Banderas as Record<string, React.ComponentType<React.SVGProps<SVGSVGElement> & { title?: string }>>)[iso];
  return B ? <B className="bandera" aria-hidden="true" /> : null;
}

export function CampoTelefono({ etiqueta, valor, onChange, rotulo = false }: { etiqueta: string; valor: string; onChange: (v: string) => void; rotulo?: boolean }) {
  const inicial = separarTelefono(valor);
  const [iso, setIso] = useState(inicial.iso), [numero, setNumero] = useState(inicial.numero);
  const [abierto, setAbierto] = useState(false), [busca, setBusca] = useState(""), [activo, setActivo] = useState(0);
  const caja = useRef<HTMLDivElement>(null), boton = useRef<HTMLButtonElement>(null), buscador = useRef<HTMLInputElement>(null);
  const id = useId(), idLista = `${id}-paises`, idNumero = `${id}-numero`;
  const pais = PAISES.find(p => p.iso === iso) ?? PAISES[0];
  const q = busca.trim().toLowerCase().replace(/^\+/, "");
  const lista = q ? PAISES.filter(p => p.nombre.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").includes(q.normalize("NFD").replace(/\p{M}/gu, "")) || p.lada.startsWith(q) || p.iso.toLowerCase() === q) : PAISES;

  useEffect(() => {
    if (!abierto) return;
    buscador.current?.focus();
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);
  useEffect(() => { setActivo(0); }, [busca]);

  function elegir(nuevo: string) {
    setIso(nuevo); setAbierto(false); setBusca(""); onChange(unirTelefono(nuevo, numero)); boton.current?.focus();
  }
  function teclas(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAbierto(false); boton.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActivo(a => Math.min(a + 1, lista.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActivo(a => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (lista[activo]) elegir(lista[activo].iso); }
  }

  return <div className="campo">
    <label htmlFor={idNumero} className={rotulo ? "rotulo" : undefined}>{etiqueta}</label>
    <div className="telefono" ref={caja}>
      <button ref={boton} type="button" className="telefono-pais" aria-haspopup="listbox" aria-expanded={abierto} aria-controls={idLista} aria-label={`Lada: ${pais.nombre} +${pais.lada}. Cambiar país`} onClick={() => setAbierto(a => !a)}>
        <Bandera iso={pais.iso} /><span>+{pais.lada}</span><span aria-hidden="true" className="telefono-flecha">▾</span>
      </button>
      <input id={idNumero} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} pattern="[0-9 ]{6,20}" title="Solo números, de 6 a 15 dígitos" placeholder="10 dígitos" value={numero}
        onChange={e => { const n = e.target.value.replace(/[^\d ]/g, ""); setNumero(n); onChange(unirTelefono(iso, n)); }} />
      {abierto && <div className="telefono-menu" onKeyDown={teclas}>
        <input ref={buscador} type="search" aria-label="Buscar país o lada" placeholder="Busca país o lada" value={busca} onChange={e => setBusca(e.target.value)} aria-controls={idLista} aria-activedescendant={lista[activo] ? `${id}-${lista[activo].iso}` : undefined} />
        <ul id={idLista} role="listbox" aria-label="Países">
          {lista.map((p, i) => <li key={p.iso} id={`${id}-${p.iso}`} role="option" aria-selected={p.iso === iso} className={i === activo ? "activo" : undefined} onMouseEnter={() => setActivo(i)} onMouseDown={e => { e.preventDefault(); elegir(p.iso); }}>
            <Bandera iso={p.iso} /><span>{p.nombre}</span><span className="telefono-lada">+{p.lada}</span>
          </li>)}
          {!lista.length && <li className="ayuda" role="presentation">Sin resultados</li>}
        </ul>
      </div>}
    </div>
  </div>;
}
