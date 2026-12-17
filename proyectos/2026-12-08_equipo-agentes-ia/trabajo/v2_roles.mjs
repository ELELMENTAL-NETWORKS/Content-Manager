function oldOutputToBruto(t) {
  const oldSegs = [
    { a: 0, b: 23.91, off: 0 },
    { a: 28.16, b: 28.36, off: -4.25 },
    { a: 28.36, b: 55.06, off: -4.25 },
    { a: 56.57, b: 56.72, off: -5.76 },
    { a: 56.72, b: 67.34, off: -5.76 },
    { a: 72.15, b: 72.3, off: -10.57 },
    { a: 72.3, b: 98.42, off: -10.57 },
  ];
  for (const s of oldSegs) {
    const outA = s.a + s.off, outB = s.b + s.off;
    if (t >= outA - 1e-6 && t <= outB + 1e-6) return t - s.off;
  }
  return null;
}
const pieces = [
  { id: "A", a: 0, b: 7.3, speed: 1 },
  { id: "B", a: 7.8, b: 15.5, speed: 1 },
  { id: "Z1", a: 15.5, b: 23.91, speed: 1.175 },
  { id: "Z2", a: 23.91, b: 27.46, speed: 1.175 },
  { id: "Z3", a: 28.36, b: 39.14, speed: 1.175 },
  { id: "C", a: 39.14, b: 55.06, speed: 1 },
  { id: "D", a: 56.72, b: 67.34, speed: 1 },
  { id: "E", a: 72.15, b: 72.3, speed: 1 },
  { id: "F", a: 72.3, b: 98.64, speed: 1 },
];
let cum = 0;
const withOut = pieces.map((p) => {
  const dur = (p.b - p.a) / p.speed;
  const outA = cum;
  cum += dur;
  return { ...p, outA, outB: cum };
});
function brutoToNew(t) {
  for (const p of withOut) {
    if (t >= p.a - 1e-6 && t <= p.b + 1e-6) return p.outA + (t - p.a) / p.speed;
  }
  return null;
}
const abs = [16.8, 20.3, 22.8, 24.15, 28.05, 31.65];
const items = ["TENDENCIAS", "GUION", "IMAGENES", "EDICION", "COPY", "PUBLICACION"];
const desdeNuevo = brutoToNew(oldOutputToBruto(16.8));
console.log("list desde nuevo:", desdeNuevo.toFixed(3));
abs.forEach((t, i) => {
  const b = oldOutputToBruto(t);
  const n = brutoToNew(b);
  console.log(items[i], t, "-> bruto", b.toFixed(3), "-> nuevo", n.toFixed(3), "-> apar relativo", (n - desdeNuevo).toFixed(3));
});
const hastaNuevo = brutoToNew(oldOutputToBruto(34.85));
console.log("list hasta nuevo:", hastaNuevo.toFixed(3));
