// Calcula la línea de tiempo v2 (notas de Eric sobre el render 1) a partir de tiempos del BRUTO.
// No toca archivos; solo imprime los números para construir el pipeline de ffmpeg y el props.json v2.

// --- Piezas nuevas (tiempos del BRUTO, segundos) ---
// speed=1.175 en la zona de la lista de roles (nota 3)
const pieces = [
  { id: "A", a: 0, b: 7.3, speed: 1, src: "proxy" }, // antes del corte "de agentes" repetido
  // CORTE nota 1: 7.3 - 7.8
  { id: "B", a: 7.8, b: 15.5, speed: 1, src: "proxy" },
  { id: "Z1", a: 15.5, b: 23.91, speed: 1.175, src: "proxy" },
  { id: "Z2", a: 23.91, b: 27.46, speed: 1.175, src: "bruto" }, // restaurado (nota 3) + 0.2s pausa
  // CORTE resto de pausa: 27.46 - 28.36
  { id: "Z3", a: 28.36, b: 39.14, speed: 1.175, src: "proxy" },
  { id: "C", a: 39.14, b: 55.06, speed: 1, src: "proxy" },
  // CORTE nota 4: 55.06 - 56.72 (silencio leyendo guion, antes se dejaban 0.15s, ahora corte total)
  { id: "D", a: 56.72, b: 67.34, speed: 1, src: "proxy" },
  // CORTE existente (ya en v1): 67.34 - 72.15 (ahora se tapa con el Ken Burns, nota 5+6)
  { id: "E", a: 72.15, b: 72.3, speed: 1, src: "proxy" },
  { id: "F", a: 72.3, b: 98.64, speed: 1, src: "proxy" }, // resto, hasta el final real del proxy (88.07s)
];

let cum = 0;
const withOut = pieces.map((p) => {
  const dur = (p.b - p.a) / p.speed;
  const outA = cum;
  cum += dur;
  return { ...p, outA, outB: cum, dur };
});

console.log("=== Piezas (bruto -> output nuevo) ===");
for (const p of withOut) {
  console.log(`${p.id}: bruto[${p.a},${p.b}] speed=${p.speed} src=${p.src} -> out[${p.outA.toFixed(4)},${p.outB.toFixed(4)}] dur=${p.dur.toFixed(4)}`);
}
console.log("DURACION TOTAL NUEVA:", cum.toFixed(4));

// mapping bruto -> nuevo output (null si cae en un corte)
function brutoToNew(t) {
  for (const p of withOut) {
    if (t >= p.a && t <= p.b) {
      return p.outA + (t - p.a) / p.speed;
    }
  }
  return null;
}

// mapping ANTIGUO output (v1, post Fase1) -> bruto, usando los offsets de remap_captions.mjs
const oldSegs = [
  { a: 0, b: 23.91, off: 0 },
  { a: 28.16, b: 28.36, off: -4.25 },
  { a: 28.36, b: 55.06, off: -4.25 },
  { a: 56.57, b: 56.72, off: -5.76 },
  { a: 56.72, b: 67.34, off: -5.76 },
  { a: 72.15, b: 72.3, off: -10.57 },
  { a: 72.3, b: 98.42, off: -10.57 },
];
function oldOutputToBruto(t) {
  // t está en segundos de la línea de tiempo vieja (post Fase1, antes de estas 8 notas)
  for (const s of oldSegs) {
    const outA = s.a + s.off;
    const outB = s.b + s.off;
    if (t >= outA - 1e-6 && t <= outB + 1e-6) {
      return t - s.off;
    }
  }
  return null;
}

function convert(oldT) {
  const b = oldOutputToBruto(oldT);
  if (b == null) return { bruto: null, nuevo: null };
  return { bruto: b, nuevo: brutoToNew(b) };
}

console.log("\n=== Conversión de overlays/zooms/sfx/cta (old output -> bruto -> nuevo output) ===");
const puntos = {
  gancho: [0, 4.4],
  broll02: [10.6, 15.5],
  lowerThird_unAgente: [13.6, 15.5],
  lista_roles_desde: [16.8],
  lista_roles_items_abs: [16.8, 20.3, 22.8, 28.4, 32.3, 35.9], // desde + apariciones
  lista_roles_hasta: [34.85],
  zoom_gancho: [0, 2],
  zoom_contentmanager: [34.85, 50.81],
  broll05: [40.45, 47.05],
  lowerThird_decisiones: [47.05, 50.81],
  broll06: [59.24, 61.54],
  lista_metodo_desde: [66.93],
  lista_metodo_items_abs: [66.93, 73.43, 75.73],
  lista_metodo_hasta: [79.33],
  cta_desde: [79.33],
  sfx: [0, 0.3, 10.6, 13.6, 16.8, 20.3, 22.8, 24.15, 28.05, 31.65, 40.45, 59.24, 61.24, 66.93, 73.43, 75.73],
  fin_cta_vieja: [87.85],
};
for (const [k, arr] of Object.entries(puntos)) {
  const res = arr.map((t) => {
    const c = convert(t);
    return `${t}->bruto=${c.bruto?.toFixed(3)}->nuevo=${c.nuevo?.toFixed(3)}`;
  });
  console.log(k, ":", res.join(" | "));
}

console.log("\n=== Puntos de 'cortes' (seams reales para subtítulos) en nuevo output ===");
const cortesBruto = [7.3, 27.46, 55.06, 67.34];
console.log(cortesBruto.map((t) => brutoToNew(t).toFixed(3)).join(", "));

console.log("\n=== Ventana para ocultar subtítulo (nota 2), bruto 13.6-15.5 ===");
console.log(brutoToNew(13.6).toFixed(3), brutoToNew(15.5).toFixed(3));

console.log("\n=== Ventana Ken Burns (nota 6), antes de 'no' en bruto 74.12 ===");
const noStart = brutoToNew(74.12);
console.log("no empieza en nuevo:", noStart.toFixed(3), "-> overlay sugerido:", (noStart - 2.7).toFixed(3), "a", noStart.toFixed(3));
