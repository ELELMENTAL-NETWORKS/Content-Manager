/* =====================================================================
   Capital Morgan — la M del hero en 3D, partículas con físicas WebGL2
   Datos: assets/hero-m-points.bin (muestreados en Blender sobre el modelo
   arquitectónico tech-inmobiliario-fibra en tools/sample-hero-points.py).
   Simulación por Transform Feedback (resorte amortiguado + campo curl +
   repulsión/arrastre 3D por rayo del puntero + morph M ↔ orbe 3D durante
   el giro rápido) y renderizado en retícula halftone de pantalla.
   ===================================================================== */
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const flat = document.getElementById('hero-art');
  if (!hero || !flat) return;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return;

  /* ---------- Shaders de simulación (Transform Feedback) ---------- */
  const VS_SIM = `#version 300 es
  in vec3 aPos; in vec3 aVel; in vec3 aHome; in vec3 aOrb; in vec3 aNrm;
  in float aMat; in vec4 aRnd; in float aU; in float aLane;
  uniform float uTime, uDt, uAssemble, uMorph, uMotion;
  uniform vec3 uPtrOrigin, uPtrDir, uPtrVel;
  uniform float uPtrActive, uPtrRadius, uPtrPush, uPtrDrag;
  out vec3 vNextPos;
  out vec3 vNextVel;

  vec3 flowField(vec3 p) {
    return vec3(
      sin(p.y * 2.1 + p.z * 1.7) * cos(p.z * 1.4 - p.x * 0.9),
      cos(p.z * 2.3 + p.x * 1.3) * sin(p.x * 1.6 + p.y * 1.1),
      sin(p.x * 1.9 - p.y * 2.2) * cos(p.y * 1.5 + p.z * 1.2)
    );
  }

  void main() {
    float seed = aRnd.w;
    float grip = smoothstep(seed * 0.45, seed * 0.45 + 0.55, uAssemble);
    float sm = smoothstep(seed * 0.22, seed * 0.22 + 0.78, uMorph);

    /* Rotación interna del orbe anillado durante la fase orbital */
    float orbAng = uTime * (aRnd.x > 0.0 ? 0.55 : -0.42) * uMotion;
    float oc = cos(orbAng), os = sin(orbAng);
    vec3 orbTarget = vec3(aOrb.x * oc - aOrb.z * os, aOrb.y, aOrb.x * os + aOrb.z * oc);

    /* Vida sutil constante sobre el modelo M y deriva del polvo ambiental */
    vec3 homeTarget = aHome;
    if (aMat > 2.5 && aMat < 3.5) {
      float rise = fract(seed * 3.7 + uTime * (0.045 + 0.045 * seed) * uMotion);
      homeTarget += vec3(
        sin(uTime * 0.7 + seed * 12.0) * 0.08 * uMotion,
        (rise - 0.5) * 0.75 * uMotion,
        cos(uTime * 0.6 + seed * 9.0) * 0.08 * uMotion
      );
    } else if (aMat < 8.5 && (aMat < 4.5 || aMat > 5.5)) {
      float ph = uTime * (1.25 + seed * 1.1) + dot(aHome, vec3(6.1, 4.7, 5.3));
      homeTarget += aNrm * (0.005 * sin(ph) * uMotion) + aRnd.xyz * (0.004 * cos(ph * 0.8) * uMotion);
    }

    vec3 target = mix(homeTarget, orbTarget, sm);
    if (grip < 0.999) {
      vec3 cloud = target + aRnd.xyz * (1.15 * (1.0 - grip)) + flowField(target * 2.0 + vec3(uTime * 0.4)) * (0.35 * (1.0 - grip));
      target = mix(cloud, target, grip);
    }

    if (uMotion < 0.5) {
      vNextPos = target;
      vNextVel = vec3(0.0);
      return;
    }

    vec3 pos = aPos;
    vec3 vel = aVel;
    vec3 pull = target - pos;
    float distToTarget = length(pull);

    /* Campo curl durante transiciones M ↔ orbe, ensamblaje o retorno tras el puntero */
    vec3 flow = flowField(pos * 1.9 + vec3(uTime * 0.38));
    float turb = 1.05 * sm * (1.0 - sm) + 0.25 * (1.0 - grip) + 0.22 * smoothstep(0.03, 0.35, distToTarget);
    float stiffness = mix(15.0, 28.0, grip) * (1.0 - 0.35 * sm * (1.0 - sm));
    vec3 acc = pull * stiffness + flow * turb;

    /* Interacción por rayo 3D del puntero: repulsión orgánica + turbulencia + arrastre */
    if (uPtrActive > 0.001 && aMat < 8.5) {
      vec3 toP = pos - uPtrOrigin;
      float proj = dot(toP, uPtrDir);
      vec3 closest = uPtrOrigin + uPtrDir * proj;
      vec3 away = pos - closest;
      float reach = length(away);
      float inf = exp(-(reach * reach) / (uPtrRadius * uPtrRadius)) * uPtrActive;
      vec3 pushDir = reach > 0.0001 ? away / reach : normalize(aRnd.xyz + vec3(0.001));
      vec3 jitter = flowField(pos * 4.2 + aRnd.xyz * 2.0 + vec3(uTime * 1.4));
      float pScale = 0.35 + 1.15 * seed;
      acc += pushDir * (uPtrPush * pScale * inf) + jitter * (3.4 * inf) + uPtrVel * (uPtrDrag * pScale * inf);
    }

    vel += acc * uDt;
    vel *= exp(-6.4 * uDt);
    float spd = length(vel);
    if (spd > 6.0) vel *= 6.0 / spd;
    pos += vel * uDt;

    vNextPos = pos;
    vNextVel = vel;
  }`;

  const FS_SIM = `#version 300 es
  precision lowp float; out vec4 o; void main() { o = vec4(0.0); }`;

  /* ---------- Shaders de renderizado (Halftone Dot-Matrix) ---------- */
  const VS_PTS = `#version 300 es
  in vec3 aPos; in vec3 aVel; in vec3 aNrm; in float aMat; in float aAo; in vec4 aRnd; in float aU; in float aLane;
  uniform mat4 uModel, uVP; uniform vec3 uLight; uniform vec2 uResPx;
  uniform float uTime, uAssemble, uCell, uAlpha, uDist, uPulse, uMotion, uMorph;
  out float vA; out float vHot; out float vScale;

  void main() {
    float seed = aRnd.w;
    float grip = smoothstep(seed * 0.45, seed * 0.45 + 0.55, uAssemble);
    float speed = length(aVel);
    float motion = clamp((speed - 0.12) * 0.58, 0.0, 0.95);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.4 + seed * 60.0) * uMotion;

    float inkStrength = 0.7;
    float pulse = 0.0;
    float alphaScale = 1.0;

    if (aMat > 8.5) {
      /* Sombra sutil en el plano base (se atenúa durante el morph al orbe) */
      inkStrength = 0.14 + 0.28 * aAo * aAo;
      alphaScale = 0.48 * (1.0 - smoothstep(0.02, 0.25, uMorph));
    } else if (aMat > 2.5 && aMat < 3.5) {
      /* Polvo orbital */
      inkStrength = 0.28 + seed * 0.25;
      alphaScale = 0.55;
      if (seed > 0.88) pulse = 0.45 * uPulse;
    } else if (aMat > 4.5 && aMat < 5.5) {
      /* Retícula ortogonal del plano base */
      inkStrength = 0.42;
      alphaScale = 0.58 * (1.0 - smoothstep(0.05, 0.35, uMorph));
    } else {
      vec3 wp = (uModel * vec4(aPos, 1.0)).xyz;
      vec3 localN = normalize(mix(aNrm, normalize(aPos + vec3(0.0001)), uMorph));
      vec3 n = normalize(mat3(uModel) * localN);
      vec3 viewDir = normalize(vec3(0.0, 0.0, uDist) - wp);
      if (dot(n, viewDir) < 0.0) n = -n;
      float lam = max(dot(n, uLight), 0.0);
      float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0) * 0.35;
      float light = clamp(0.22 + lam * 0.78 + rim, 0.0, 1.0);

      /* Sobre papel claro, los cantos y núcleos son tinta densa; aleación es clara y brillante */
      float base = aMat < 0.5 ? 0.72 : (aMat < 1.5 ? 0.96 : (aMat < 2.5 ? 0.30 : (aMat < 4.5 ? 1.0 : (aMat < 6.5 ? 0.90 : 0.82))));
      inkStrength = base * mix(1.08, 0.58, light * 0.65);
      inkStrength = mix(inkStrength, 1.0, (1.0 - aAo) * 0.55 * (1.0 - uMorph));
      inkStrength *= 0.78 + 0.28 * clamp(wp.z * 0.5 + 0.5, 0.0, 1.0);
      inkStrength = clamp(inkStrength * twinkle, aMat < 2.5 && aMat > 1.5 ? 0.16 : 0.34, 1.0);

      /* Fibra óptica viva + nodos tech */
      if (aLane > 0.5) {
        if (aLane > 198.5) {
          float beat = 0.5 + 0.5 * sin(uTime * 2.6 + aU * 6.283);
          pulse = mix(0.28, 0.92, beat * uPulse);
        } else {
          float ph = fract(aU * 1.45 - uTime * 0.28 + aLane * 0.273);
          float packet = (1.0 - smoothstep(0.0, 0.18, ph)) * smoothstep(0.0, 0.015, ph);
          pulse = max(0.20, uPulse * packet);
        }
      }
    }

    vec4 clip = uVP * uModel * vec4(aPos, 1.0);
    /* Cuantización a retícula halftone en espacio de pantalla (estilo dot-matrix) */
    vec2 px = (clip.xy / clip.w * 0.5 + 0.5) * uResPx;
    px = (floor(px / uCell) + 0.5) * uCell;
    clip.xy = (px / uResPx * 2.0 - 1.0) * clip.w;
    gl_Position = clip;
    gl_PointSize = uCell;

    vHot = clamp(max(pulse, motion * 1.05), 0.0, 1.0) * grip;
    vScale = clamp(max(inkStrength, max(motion, pulse)), 0.0, 1.0);
    vA = mix(0.42, 1.0, pow(inkStrength, 1.18)) * alphaScale * uAlpha * (0.25 + 0.75 * grip);
  }`;

  const FS_PTS = `#version 300 es
  precision mediump float;
  uniform vec3 uInk, uHot;
  uniform float uDotRatio;
  in float vA; in float vHot; in float vScale;
  out vec4 o;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float radius = 0.5 * uDotRatio * mix(0.68, 1.0, vScale);
    float disc = 1.0 - smoothstep(radius - 0.12, radius + 0.04, r);
    if (disc <= 0.001) discard;
    vec3 c = mix(uInk, uHot, vHot);
    float a = mix(vA, 1.0, vHot) * disc;
    o = vec4(c * a, a);
  }`;

  const VS_OCC = `#version 300 es
  in vec3 aPos;
  uniform mat4 uModel, uVP;
  void main() { gl_Position = uVP * uModel * vec4(aPos, 1.0); }`;
  const FS_OCC = `#version 300 es
  precision lowp float; out vec4 o; void main() { o = vec4(0.0); }`;

  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vs, fs, varyings) => {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    if (varyings) gl.transformFeedbackVaryings(p, varyings, gl.SEPARATE_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramParameter(p, gl.LINK_STATUS) ? '' : gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };

  let S, P, O;
  try {
    S = program(VS_SIM, FS_SIM, ['vNextPos', 'vNextVel']);
    P = program(VS_PTS, FS_PTS);
    O = program(VS_OCC, FS_OCC);
  } catch (e) { return; }

  /* Desde aquí la versión 3D sustituye al arte 2D del hero */
  canvas.className = 'dot-art hero-3d';
  canvas.setAttribute('aria-hidden', 'true');
  flat.after(canvas);
  root.classList.add('hero-3d');

  /* ---------- Matrices ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  };
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  const xformVec = (m, x, y, z) => [
    m[0] * x + m[4] * y + m[8] * z,
    m[1] * x + m[5] * y + m[9] * z,
    m[2] * x + m[6] * y + m[10] * z
  ];
  const DIST = 3.25, YAW = 0.28, PITCH = 0.17;
  const perspective = (tan, aspect, near, far, shiftY, shiftX = 0) => {
    const f = 1 / tan, nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, shiftX, shiftY, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  };

  /* ---------- Estado ---------- */
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const moving = () => root.dataset.motion !== 'off' && !reduceMQ.matches;
  const st = {
    n: 0, occN: 0, occType: 0, ready: false, ping: 0,
    assemble: moving() ? 0 : 1, alpha: moving() ? 0 : 1,
    t0: performance.now(), last: performance.now(), inView: true, raf: 0,
    ptrNdc: [0, 0], prevWorld: [0, 0, 0], ptrVelWorld: [0, 0, 0], ptrActive: 0, ptrGoal: 0,
    spin: 0, yaw: YAW, pitch: PITCH,
    W: 0, H: 0, dpr: 1, cell: 4.2, dist: DIST, tan: 0.3, shift: 0, shiftX: 0
  };
  const css = getComputedStyle(canvas);
  const rgb = (name, fb) => (css.getPropertyValue(name).trim() || fb).split(/[\s,]+/).map(v => +v / 255);
  const ink = rgb('--dot', '30 30 30'), hot = rgb('--dot-hot', '221 21 21');

  const simVAO = [gl.createVertexArray(), gl.createVertexArray()];
  const drawVAO = [gl.createVertexArray(), gl.createVertexArray()];
  const vaoO = gl.createVertexArray();
  const posVBO = [gl.createBuffer(), gl.createBuffer()];
  const velVBO = [gl.createBuffer(), gl.createBuffer()];
  const tf = gl.createTransformFeedback();

  function upload(buf) {
    const dv = new DataView(buf);
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'CMP2') throw new Error('formato');
    const n = dv.getUint32(4, true), nv = dv.getUint32(8, true), ni = dv.getUint32(12, true);
    let off = 20;
    const pos = new Int16Array(buf, off, n * 3); off += n * 6;
    const nrm = new Int8Array(buf, off, n * 3); off += n * 3;
    const mat = new Uint8Array(buf, off, n); off += n;
    off = (off + 1) & ~1;
    const uu = new Uint16Array(buf, off, n); off += n * 2;
    const lane = new Uint8Array(buf, off, n); off += n;
    off = (off + 3) & ~3;
    const opos = new Int16Array(buf, off, nv * 3); off += nv * 6;
    off = (off + 3) & ~3;
    const big = nv >= 65536;
    const idx = big ? new Uint32Array(buf, off, ni) : new Uint16Array(buf, off, ni);

    const DUST = 1100;
    const shIdx = [];
    for (let i = 0; i < n; i += 4) {
      if ((mat[i] & 7) !== 5) shIdx.push(i);
    }
    const SH = shIdx.length, N = n + DUST + SH;
    const P3 = new Float32Array(N * 3), ORB = new Float32Array(N * 3), N3 = new Float32Array(N * 3);
    const M = new Float32Array(N), AO = new Float32Array(N).fill(1), R = new Float32Array(N * 4), U = new Float32Array(N), LN = new Float32Array(N);

    for (let i = 0; i < n * 3; i++) { P3[i] = pos[i] / 32767; N3[i] = nrm[i] / 127; }
    for (let i = 0; i < n; i++) { M[i] = mat[i] & 7; AO[i] = (mat[i] >> 3) / 31; U[i] = uu[i] / 65535; LN[i] = lane[i]; }
    for (let i = n; i < n + DUST; i++) {
      P3[i * 3] = -1.35 + Math.random() * 2.70;
      P3[i * 3 + 1] = -0.68 + Math.random() * 1.36;
      P3[i * 3 + 2] = -0.58 + Math.random() * 1.16;
      M[i] = 3;
    }

    let floor = 1, top = -1;
    for (let i = 0; i < n; i++) { floor = Math.min(floor, P3[i * 3 + 1]); top = Math.max(top, P3[i * 3 + 1]); }
    const Ls = [-0.42, 1, 0.3], span = top - floor;
    for (let k = 0; k < SH; k++) {
      const i = shIdx[k], o = n + DUST + k, h = P3[i * 3 + 1] - floor, j = 0.012;
      P3[o * 3] = P3[i * 3] - Ls[0] * h + (Math.random() - 0.5) * j;
      P3[o * 3 + 1] = floor - 0.004;
      P3[o * 3 + 2] = P3[i * 3 + 2] - Ls[2] * h + (Math.random() - 0.5) * j;
      M[o] = 9; AO[o] = Math.max(0, 1 - h / (span * 0.62)) * 0.36;
    }

    for (let i = 0; i < N; i++) {
      let x, y, z, l;
      do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.01);
      const s = (0.35 + Math.random() * 0.65) / Math.sqrt(l);
      R[i * 4] = x * s; R[i * 4 + 1] = y * s * 0.6; R[i * 4 + 2] = z * s; R[i * 4 + 3] = Math.random();

      /* Destino del morph al hacer scroll: núcleo esférico + 5 anillos orbitales inclinados (como umohsg) */
      if (i % 5 < 2) {
        const phi = Math.acos(2 * Math.random() - 1), th = Math.random() * Math.PI * 2, rad = 0.44 * (0.65 + 0.35 * Math.cbrt(Math.random()));
        ORB[i * 3] = rad * Math.sin(phi) * Math.cos(th);
        ORB[i * 3 + 1] = rad * Math.cos(phi);
        ORB[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(th);
      } else {
        const ring = i % 5;
        const rad = 0.62 + ring * 0.065;
        const th = Math.random() * Math.PI * 2;
        const tilt = (ring - 2) * 0.38;
        const rx = rad * Math.cos(th), rz = rad * Math.sin(th);
        ORB[i * 3] = rx;
        ORB[i * 3 + 1] = rz * Math.sin(tilt);
        ORB[i * 3 + 2] = rz * Math.cos(tilt);
      }
    }

    /* Inicialización de estado ping-pong (partículas dispersas si hay intro) */
    const initPos = new Float32Array(N * 3);
    const initVel = new Float32Array(N * 3);
    if (moving()) {
      for (let i = 0; i < N; i++) {
        initPos[i * 3] = P3[i * 3] + R[i * 4] * 1.15;
        initPos[i * 3 + 1] = P3[i * 3 + 1] + R[i * 4 + 1] * 1.15;
        initPos[i * 3 + 2] = P3[i * 3 + 2] + R[i * 4 + 2] * 1.15;
      }
    } else {
      initPos.set(P3);
    }

    for (let k = 0; k < 2; k++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, posVBO[k]);
      gl.bufferData(gl.ARRAY_BUFFER, initPos, gl.DYNAMIC_COPY);
      gl.bindBuffer(gl.ARRAY_BUFFER, velVBO[k]);
      gl.bufferData(gl.ARRAY_BUFFER, initVel, gl.DYNAMIC_COPY);
    }

    const mkBuf = data => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    const bHome = mkBuf(P3), bOrb = mkBuf(ORB), bNrm = mkBuf(N3), bMat = mkBuf(M), bAo = mkBuf(AO), bRnd = mkBuf(R), bU = mkBuf(U), bLn = mkBuf(LN);
    const bindAttr = (prog, name, buf, size) => {
      const loc = gl.getAttribLocation(prog, name); if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };

    for (let k = 0; k < 2; k++) {
      gl.bindVertexArray(simVAO[k]);
      bindAttr(S.p, 'aPos', posVBO[k], 3);
      bindAttr(S.p, 'aVel', velVBO[k], 3);
      bindAttr(S.p, 'aHome', bHome, 3);
      bindAttr(S.p, 'aOrb', bOrb, 3);
      bindAttr(S.p, 'aNrm', bNrm, 3);
      bindAttr(S.p, 'aMat', bMat, 1);
      bindAttr(S.p, 'aRnd', bRnd, 4);
      bindAttr(S.p, 'aU', bU, 1);
      bindAttr(S.p, 'aLane', bLn, 1);

      gl.bindVertexArray(drawVAO[k]);
      bindAttr(P.p, 'aPos', posVBO[k], 3);
      bindAttr(P.p, 'aVel', velVBO[k], 3);
      bindAttr(P.p, 'aNrm', bNrm, 3);
      bindAttr(P.p, 'aMat', bMat, 1);
      bindAttr(P.p, 'aAo', bAo, 1);
      bindAttr(P.p, 'aRnd', bRnd, 4);
      bindAttr(P.p, 'aU', bU, 1);
      bindAttr(P.p, 'aLane', bLn, 1);
    }

    gl.bindVertexArray(vaoO);
    const OP = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) OP[i] = opos[i] / 32767;
    bindAttr(O.p, 'aPos', mkBuf(OP), 3);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    st.n = N; st.occN = ni; st.occType = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; st.ready = true;
  }

  /* ---------- Encuadre ---------- */
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    st.dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.25 : 1.5);
    st.W = r.width; st.H = r.height;
    canvas.width = Math.round(st.W * st.dpr); canvas.height = Math.round(st.H * st.dpr);
    const aspect = st.W / st.H, narrow = st.W < 700;
    const hw = narrow ? 1.15 : 1.50, hh = narrow ? 0.88 : 1.08;
    st.tan = Math.max(hw / aspect, hh) / st.dist;
    st.shift = narrow ? 0 : -0.22; st.shiftX = narrow ? 0 : -0.15;
    st.cell = (narrow ? 3.2 : 3.8) * st.dpr;
  }

  function frame(now) {
    st.raf = 0;
    if (!st.ready || !st.W) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - st.last) / 1000));
    st.last = now;
    const t = (now - st.t0) / 1000;
    const anim = moving();

    /* Giro continuo de 360°: lento mostrando la M / orbe y giro rápido en los cruces laterales donde cambia de forma */
    const curYaw = YAW + st.spin;
    const cPrev = Math.cos(curYaw);
    const s2 = Math.pow(Math.sin(curYaw), 2);
    const baseRate = cPrev >= 0 ? 0.14 : 0.22;
    if (anim && st.assemble > 0.85) st.spin += dt * (baseRate + 1.25 * s2 * s2);
    else if (!anim) st.spin = 0;

    st.yaw = YAW + st.spin;
    const cNow = Math.cos(st.yaw);
    const mRaw = anim ? Math.min(1, Math.max(0, (0.42 - cNow) / 0.84)) : 0;
    const morph = mRaw * mRaw * (3 - 2 * mRaw);

    const sp = Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight)));
    st.pitch = PITCH + sp * 0.12;
    st.ptrActive += (st.ptrGoal - st.ptrActive) * 0.16;

    const model = mul(rotX(st.pitch), rotY(st.yaw));
    const invModel = mul(rotY(-st.yaw), rotX(-st.pitch));
    const aspect = st.W / st.H;
    const narrow = st.W < 700;
    const shiftY = narrow ? 0 : -0.22;
    const proj = perspective(st.tan, aspect, 0.1, 50, shiftY, st.shiftX);
    const view = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -st.dist, 1]);
    const vp = mul(proj, view);

    /* Rayo 3D del puntero en espacio local del modelo giratorio (proj suma shiftX/Y * vz con vz < 0, por lo que ndc + shift) */
    const rx = (st.ptrNdc[0] + st.shiftX) * st.tan * aspect;
    const ry = (st.ptrNdc[1] + shiftY) * st.tan;
    const rl = Math.hypot(rx, ry, 1);
    const ptrOrigLocal = xformVec(invModel, 0, 0, st.dist);
    const ptrDirLocal = xformVec(invModel, rx / rl, ry / rl, -1 / rl);
    const wx = rx * st.dist, wy = ry * st.dist;
    if (st.ptrFirst) { st.prevWorld = [wx, wy, 0]; st.ptrFirst = false; }
    let vx = (wx - st.prevWorld[0]) / dt, vy = (wy - st.prevWorld[1]) / dt;
    const vmag = Math.hypot(vx, vy);
    if (vmag > 2.4) { vx *= 2.4 / vmag; vy *= 2.4 / vmag; }
    st.ptrVelWorld = [vx, vy, 0];
    st.prevWorld = [wx, wy, 0];
    const ptrVelLocal = xformVec(invModel, st.ptrVelWorld[0], st.ptrVelWorld[1], 0);

    /* 1. Paso de física en GPU con Transform Feedback */
    const ping = st.ping, pong = 1 - ping;
    gl.useProgram(S.p);
    gl.uniform1f(S.u.uTime, anim ? t : 0);
    gl.uniform1f(S.u.uDt, dt);
    gl.uniform1f(S.u.uAssemble, st.assemble);
    gl.uniform1f(S.u.uMorph, morph);
    gl.uniform1f(S.u.uMotion, anim ? 1 : 0);
    gl.uniform3fv(S.u.uPtrOrigin, ptrOrigLocal);
    gl.uniform3fv(S.u.uPtrDir, ptrDirLocal);
    gl.uniform3fv(S.u.uPtrVel, ptrVelLocal);
    gl.uniform1f(S.u.uPtrActive, anim ? st.ptrActive : 0);
    gl.uniform1f(S.u.uPtrRadius, 0.22);
    gl.uniform1f(S.u.uPtrPush, 6.2);
    gl.uniform1f(S.u.uPtrDrag, 4.6);

    gl.bindVertexArray(simVAO[ping]);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, posVBO[pong]);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, velVBO[pong]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, st.n);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    st.ping = pong;

    /* 2. Renderizado sobre el lienzo */
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    if (st.assemble > 0.96 && morph < 0.04) {
      gl.useProgram(O.p);
      gl.uniformMatrix4fv(O.u.uModel, false, model);
      gl.uniformMatrix4fv(O.u.uVP, false, vp);
      gl.colorMask(false, false, false, false);
      gl.depthMask(true);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 2);
      gl.bindVertexArray(vaoO);
      gl.drawElements(gl.TRIANGLES, st.occN, st.occType, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    gl.colorMask(true, true, true, true);
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(P.p);
    const u = P.u;
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniformMatrix4fv(u.uVP, false, vp);
    const L = [-0.35, 0.5, 0.8], ll = Math.hypot(...L);
    gl.uniform3f(u.uLight, L[0] / ll, L[1] / ll, L[2] / ll);
    gl.uniform2f(u.uResPx, canvas.width, canvas.height);
    gl.uniform1f(u.uTime, anim ? t : 0);
    gl.uniform1f(u.uAssemble, st.assemble);
    gl.uniform1f(u.uCell, st.cell);
    gl.uniform1f(u.uAlpha, st.alpha);
    gl.uniform1f(u.uDist, st.dist);
    gl.uniform1f(u.uPulse, anim ? 1 : 0);
    gl.uniform1f(u.uMotion, anim ? 1 : 0);
    gl.uniform1f(u.uMorph, morph);
    gl.uniform1f(u.uDotRatio, 0.84);
    gl.uniform3f(u.uInk, ink[0], ink[1], ink[2]);
    gl.uniform3f(u.uHot, hot[0], hot[1], hot[2]);
    gl.bindVertexArray(drawVAO[pong]);
    gl.drawArrays(gl.POINTS, 0, st.n);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    if (anim && st.inView && !document.hidden) st.raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(frame); } };

  /* ---------- Entrada: se ensambla cuando el splash se levanta ---------- */
  function intro() {
    if (!moving()) { st.assemble = 1; st.alpha = 1; kick(); return; }
    const start = performance.now(), DUR = 1600, delay = 150;
    const ease = x => 1 - Math.pow(1 - x, 3);
    const step = now => {
      const k = Math.min(1, Math.max(0, (now - start - delay) / DUR));
      st.assemble = ease(k); st.alpha = Math.min(1, k * 2.4);
      if (k < 1 && moving()) requestAnimationFrame(step); else { st.assemble = 1; st.alpha = 1; }
    };
    requestAnimationFrame(step);
    kick();
  }

  /* ---------- Eventos ---------- */
  new ResizeObserver(() => { resize(); kick(); }).observe(canvas);
  new IntersectionObserver(([e]) => { st.inView = e.isIntersecting; if (st.inView) kick(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  addEventListener('scroll', () => { if (!moving()) kick(); }, { passive: true });
  document.addEventListener('cm:motion', () => { if (!moving()) { st.assemble = 1; st.alpha = 1; } kick(); });
  reduceMQ.addEventListener?.('change', () => { if (!moving()) { st.assemble = 1; st.alpha = 1; } kick(); });

  hero.addEventListener('pointermove', e => {
    if (!fine.matches || !moving()) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (!st.ptrGoal) st.ptrFirst = true;
    st.ptrNdc = [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
    st.ptrGoal = 1;
  });
  hero.addEventListener('pointerleave', () => { st.ptrGoal = 0; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(st.raf); st.raf = 0; canvas.remove(); root.classList.remove('hero-3d', 'lista'); });

  fetch('./hero-m-points.bin')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(buf => {
      upload(buf); resize(); root.classList.add('lista');
      if (moving()) frame(performance.now());
      return window.cmSplash;
    })
    .then(intro)
    .catch(() => { canvas.remove(); root.classList.remove('hero-3d', 'lista'); });
})();
