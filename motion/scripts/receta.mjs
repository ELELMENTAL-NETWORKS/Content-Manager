// Comando único para trabajar con la receta del video (edicion.json). Ver src/receta/receta.ts.
//
//   node scripts/receta.mjs nueva   <id-pieza>                      crea proyectos/<id>/edicion.json (un tramo = todo el original)
//   node scripts/receta.mjs revisar <edicion.json>                  compila + revisión de choques → proyectos/<id>/qa/choques.md
//   node scripts/receta.mjs ver     <edicion.json> <seg> [<seg>…]   fotogramas sueltos (segundos de la línea FINAL) → trabajo/vista_<seg>.jpg
//   node scripts/receta.mjs render  <edicion.json> [salida.mp4] [--sin-normalizar]   revisa, renderiza una sola vez, deja la voz a −14 LUFS / −1 dBTP y el .srt al lado
//   node scripts/receta.mjs srt     <edicion.json> [salida.srt]     solo el .srt para YouTube (sin renderizar)
//
// `revisar` termina con código 1 si hay errores: `render` no arranca con textos encimados ni anclas rotas.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilar, revisarChoques, generarSrt } from "../src/receta/receta.ts";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const motion = path.resolve(aqui, "..");
const raiz = path.resolve(motion, "..");
const [cmd, arg1, ...resto] = process.argv.slice(2).filter((a) => !a.startsWith("--"));

const leer = (f) => JSON.parse(readFileSync(f, "utf8"));
const carpetaPieza = (receta) => path.dirname(path.resolve(receta));
const fmt = (t) => (t === undefined ? "—" : `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`);
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
// Rutas relativas a motion/: en Windows (shell) una ruta con espacios ("Capital Morgan") se parte.
const rel = (f) => path.relative(motion, f);

/**
 * Volumen al estándar del creador (perfil-creador.md y references/sonido-y-sfx.md): −14 LUFS integrados,
 * pico real −1 dBTP. Eric eligió en A/B (2026-12-18) NO usar loudnorm para corregir: cuando no le alcanza el
 * margen de pico cae a modo dinámico y aplana la voz. En su lugar: se mide con loudnorm, se aplica UNA ganancia
 * fija (`volume`) y un limitador (`alimiter`, sobremuestreado a 192 kHz) que solo recorta los golpes más fuertes.
 * Techo del limitador −2.5 dBFS: el AAC sube el pico real ~1 dB y el tope es −1 dBTP. La imagen se copia
 * tal cual (-c:v copy): tarda segundos. Reemplaza el archivo: queda UN solo video en entrega/.
 */
function normalizarVolumen(video) {
  const OBJ = { I: -14, TP: -1, TECHO_DB: -2.5 };
  const filtro = `loudnorm=I=${OBJ.I}:TP=-1.5:LRA=11`; // solo para medir
  const techo = Math.pow(10, OBJ.TECHO_DB / 20).toFixed(3);
  const medir = (f) => {
    const m = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-vn", "-af", `${filtro}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
    const j = (m.stderr ?? "").match(/\{[^{}]*"input_i"[^{}]*\}/);
    return j ? JSON.parse(j[0]) : null;
  };
  const t0 = Date.now();
  const m = medir(video);
  if (!m) {
    console.error("No pude medir el volumen (¿el video no tiene audio?): se deja sin normalizar.");
    return;
  }
  const tmp = video.replace(/\.mp4$/i, "._normalizando.mp4");
  const aplicar = (g) => {
    const af = `aresample=192000,volume=${g.toFixed(2)}dB,alimiter=limit=${techo}:attack=5:release=50:level=0,aresample=48000`;
    return spawnSync("ffmpeg", ["-y", "-v", "error", "-i", video, "-map", "0", "-c:v", "copy", "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp], { stdio: "inherit" }).status === 0;
  };
  // El limitador le quita algo de volumen al recortar picos: si quedó corto, segunda pasada desde el original con lo que falta.
  let ganancia = OBJ.I - Number(m.input_i);
  let d = aplicar(ganancia) ? medir(tmp) : null;
  if (d && OBJ.I - Number(d.input_i) > 0.3) {
    ganancia += OBJ.I - Number(d.input_i);
    d = aplicar(ganancia) ? medir(tmp) : null;
  }
  if (!d) {
    rmSync(tmp, { force: true });
    console.error("ffmpeg falló al normalizar: se deja el render sin normalizar.");
    return;
  }
  renameSync(tmp, video);
  ganancia = ganancia.toFixed(2);
  console.log(`Volumen: ${m.input_i} → ${d?.input_i ?? "?"} LUFS (ganancia ${ganancia} dB), pico ${d?.input_tp ?? "?"} dBTP, dinámica ${m.input_lra} → ${d?.input_lra ?? "?"} LU (objetivo ${OBJ.I} LUFS / ≤${OBJ.TP} dBTP) en ${Math.round((Date.now() - t0) / 1000)} s`);
  if (d && Number(d.input_tp) > OBJ.TP) console.error(`Aviso: el pico quedó en ${d.input_tp} dBTP, arriba de ${OBJ.TP}. Baja TECHO_DB.`);
}

function revisar(archivo, { silencioso = false } = {}) {
  const receta = leer(archivo);
  const { props, problemas } = compilar(receta);
  const todos = [...problemas, ...(problemas.some((p) => p.nivel === "error") ? [] : revisarChoques(props))];
  const errores = todos.filter((p) => p.nivel === "error");
  const avisos = todos.filter((p) => p.nivel === "aviso");

  const md = [
    `# Revisión de choques · ${path.basename(carpetaPieza(archivo))}`,
    ``,
    `Receta: \`${path.relative(raiz, path.resolve(archivo))}\` · ${new Date().toISOString()}`,
    `Duración final: ${props.duracionSegundos.toFixed(1)} s${props.cta ? ` + cierre ${props.cta.segundos} s` : ""} · ${props.tramos.length} tramos · ${props.overlays.length} letreros/b-roll`,
    ``,
    `Veredicto: **${errores.length ? `NO SE RENDERIZA (${errores.length} error${errores.length > 1 ? "es" : ""})` : "LISTA PARA RENDER"}**${avisos.length ? ` · ${avisos.length} aviso${avisos.length > 1 ? "s" : ""}` : ""}`,
    ``,
  ];
  if (todos.length) {
    md.push(`| Nivel | Desde | Hasta | Qué pasa | Sugerencia |`, `|---|---|---|---|---|`);
    for (const p of todos) md.push(`| ${p.nivel} | ${fmt(p.desde)} | ${fmt(p.hasta)} | ${p.que} | ${p.sugerencia ?? ""} |`);
  }
  const qa = path.join(carpetaPieza(archivo), "qa");
  mkdirSync(qa, { recursive: true });
  writeFileSync(path.join(qa, "choques.md"), md.join("\n") + "\n");
  if (!silencioso) console.log(md.join("\n"));
  return { props, errores, avisos };
}

if (cmd === "nueva") {
  const id = arg1;
  if (!id) throw new Error("Uso: receta.mjs nueva <id-pieza>");
  const proxyMeta = path.join(motion, "public", "proyectos", id, "proxy.json");
  if (!existsSync(proxyMeta)) throw new Error(`Falta la copia ligera: corre antes  node scripts/proxy.mjs <bruto> ${id}`);
  const meta = leer(proxyMeta);
  const captionsPath = path.join(raiz, "proyectos", id, "trabajo", "captions.json");
  if (!existsSync(captionsPath)) throw new Error(`Falta la transcripción: ${captionsPath}`);
  const destino = path.join(raiz, "proyectos", id, "edicion.json");
  if (existsSync(destino)) throw new Error(`Ya existe ${destino}; edítala en lugar de crear otra`);
  const receta = {
    version: 1,
    formato: meta.alto >= meta.ancho ? "vertical" : "horizontal",
    fuente: meta.proxy,
    duracionFuente: meta.duracion,
    tramos: [{ desde: 0, hasta: meta.duracion }],
    correcciones: { Cloud: "Claude" },
    palabrasClave: [],
    overlays: [],
    zooms: [],
    sfx: [],
    musica: null,
    cta: null,
    ocultarSubtitulo: [],
    fundidoFinal: 0.5,
    transcripcion: leer(captionsPath),
  };
  writeFileSync(destino, JSON.stringify(receta, null, 2));
  console.log(`Receta creada: ${destino}`);
} else if (cmd === "revisar") {
  const { errores } = revisar(arg1);
  process.exit(errores.length ? 1 : 0);
} else if (cmd === "ver") {
  const { props } = revisar(arg1, { silencioso: true });
  const trabajo = path.join(carpetaPieza(arg1), "trabajo");
  mkdirSync(trabajo, { recursive: true });
  const propsTmp = path.join(trabajo, "_compilado.json");
  writeFileSync(propsTmp, JSON.stringify(props));
  for (const seg of resto.length ? resto : ["0"]) {
    const out = path.join(trabajo, `vista_${String(seg).replace(".", "_")}.jpg`);
    const frame = Math.round(Number(seg) * 30);
    const r = spawnSync(npx, ["remotion", "still", "ReelEditado", rel(out), `--props=${rel(propsTmp)}`, `--frame=${frame}`, "--log=error"], { cwd: motion, stdio: "inherit", shell: process.platform === "win32" });
    if (r.status !== 0) process.exit(r.status ?? 1);
    console.log(out);
  }
} else if (cmd === "render") {
  const { props, errores } = revisar(arg1);
  if (errores.length) {
    console.error("\nNo se renderiza: corrige los errores de arriba en la receta.");
    process.exit(1);
  }
  const pieza = carpetaPieza(arg1);
  const salida = path.resolve(resto[0] ?? path.join(pieza, "entrega", `${path.basename(pieza)}.mp4`));
  mkdirSync(path.dirname(salida), { recursive: true });
  const propsTmp = path.join(pieza, "trabajo", "_compilado.json");
  mkdirSync(path.dirname(propsTmp), { recursive: true });
  writeFileSync(propsTmp, JSON.stringify(props));
  const t0 = Date.now();
  const r = spawnSync(npx, ["remotion", "render", "ReelEditado", rel(salida), `--props=${rel(propsTmp)}`, "--log=error", "--timeout=120000"], { cwd: motion, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
  console.log(`Render listo en ${Math.round((Date.now() - t0) / 1000)} s: ${salida}`);
  if (!process.argv.includes("--sin-normalizar")) normalizarVolumen(salida);
  // El .srt sale de la misma receta: siempre coincide con este render.
  const srt = salida.replace(/\.mp4$/i, ".srt");
  writeFileSync(srt, generarSrt(props));
  console.log(`Subtítulos para YouTube: ${srt}`);
} else if (cmd === "srt") {
  const { props } = revisar(arg1, { silencioso: true });
  const pieza = carpetaPieza(arg1);
  const srt = path.resolve(resto[0] ?? path.join(pieza, "entrega", `${path.basename(pieza)}.srt`));
  mkdirSync(path.dirname(srt), { recursive: true });
  writeFileSync(srt, generarSrt(props));
  console.log(`Subtítulos para YouTube: ${srt}`);
} else {
  console.log("Uso: node scripts/receta.mjs nueva|revisar|ver|render … (ver cabecera del archivo)");
  process.exit(2);
}
