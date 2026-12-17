"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** Modelo local; Three y el GLB se descargan solo en las pantallas de acceso. */
export default function MarcaModelo({ detenido }: { detenido: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const control = useRef({ detenido, dibujar: () => {} });
  useEffect(() => { control.current.detenido = detenido; control.current.dibujar(); }, [detenido]);
  useEffect(() => {
    const elemento = host.current;
    if (!elemento) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); }
    catch { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor(0xfff7ec, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    elemento.appendChild(renderer.domElement);
    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const cuarto = new RoomEnvironment();
    const entorno = pmrem.fromScene(cuarto, 0.04);
    cuarto.dispose(); pmrem.dispose(); escena.environment = entorno.texture; escena.environmentIntensity = 0.5;
    escena.add(new THREE.HemisphereLight(0xfff7ec, 0x555566, 0.65));
    const luz = new THREE.DirectionalLight(0xffffff, 2); luz.position.set(-3, 5, 6); escena.add(luz);
    let modelo: THREE.Group | null = null, activo = true, contextoPerdido = false, cuadro = 0, tiempo = 0, anterior = 0, enVista = true;
    const puntero = new THREE.Vector2();
    function liberar(objeto: THREE.Object3D) {
      objeto.traverse(nodo => {
        if (!(nodo instanceof THREE.Mesh)) return;
        nodo.geometry.dispose();
        for (const material of Array.isArray(nodo.material) ? nodo.material : [nodo.material]) material.dispose();
      });
    }
    function dibujar(ahora = 0) {
      cancelAnimationFrame(cuadro); cuadro = 0;
      if (!activo || contextoPerdido || !modelo || document.hidden || !enVista) { anterior = 0; return; }
      const quieto = control.current.detenido;
      if (!quieto) {
        if (anterior && ahora) tiempo += Math.min((ahora - anterior) / 1000, 0.05);
        modelo.rotation.y = -0.18 + Math.sin(tiempo * 0.45) * 0.3 + puntero.x * 0.12;
        modelo.rotation.x = 0.08 + Math.sin(tiempo * 0.3) * 0.035 - puntero.y * 0.06;
        modelo.position.y = Math.sin(tiempo * 0.7) * 0.09;
      }
      anterior = quieto ? 0 : ahora;
      renderer.render(escena, camara);
      if (!quieto) cuadro = requestAnimationFrame(dibujar);
    }
    control.current.dibujar = dibujar;
    function ajustar() {
      const ancho = elemento!.clientWidth, alto = elemento!.clientHeight;
      if (!ancho || !alto) return;
      renderer.setSize(ancho, alto); camara.aspect = ancho / alto;
      const angulo = THREE.MathUtils.degToRad(camara.fov / 2);
      camara.position.set(0, 0.2, Math.max(2.55 / Math.tan(angulo), 4.2 / (Math.tan(angulo) * camara.aspect)));
      camara.lookAt(0, 0, 0); camara.updateProjectionMatrix(); dibujar();
    }
    const tamano = new ResizeObserver(ajustar); tamano.observe(elemento);
    const vista = new IntersectionObserver(([entrada]) => { enVista = entrada.isIntersecting; dibujar(); }); vista.observe(elemento);
    const mover = (evento: PointerEvent) => {
      const caja = elemento!.getBoundingClientRect();
      puntero.set((evento.clientX - caja.left) / caja.width * 2 - 1, (evento.clientY - caja.top) / caja.height * 2 - 1);
    };
    const salir = () => puntero.set(0, 0);
    const visibilidad = () => dibujar();
    const perdido = (evento: Event) => { evento.preventDefault(); contextoPerdido = true; cancelAnimationFrame(cuadro); elemento.dataset.listo = "false"; };
    elemento.addEventListener("pointermove", mover); elemento.addEventListener("pointerleave", salir);
    renderer.domElement.addEventListener("webglcontextlost", perdido);
    document.addEventListener("visibilitychange", visibilidad);
    ajustar();
    new GLTFLoader().load("/marca/capital-morgan-m.glb", gltf => {
      if (!activo) { liberar(gltf.scene); return; }
      const centro = new THREE.Box3().setFromObject(gltf.scene).getCenter(new THREE.Vector3());
      gltf.scene.position.sub(centro);
      gltf.scene.traverse(nodo => {
        if (!(nodo instanceof THREE.Mesh)) return;
        for (const material of Array.isArray(nodo.material) ? nodo.material : [nodo.material]) {
          if (material instanceof THREE.MeshStandardMaterial && material.name === "CM_Fiber") material.emissiveIntensity = 0.65;
        }
      });
      modelo = new THREE.Group(); modelo.add(gltf.scene); modelo.rotation.set(0.08, -0.18, 0);
      escena.add(modelo); ajustar(); elemento.dataset.listo = "true";
    }, undefined, () => { elemento.dataset.listo = "false"; });
    return () => {
      activo = false; cancelAnimationFrame(cuadro); control.current.dibujar = () => {};
      tamano.disconnect(); vista.disconnect(); document.removeEventListener("visibilitychange", visibilidad);
      elemento.removeEventListener("pointermove", mover); elemento.removeEventListener("pointerleave", salir);
      renderer.domElement.removeEventListener("webglcontextlost", perdido);
      if (modelo) liberar(modelo);
      entorno.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, []);
  return <div className="marca-modelo" ref={host} />;
}
