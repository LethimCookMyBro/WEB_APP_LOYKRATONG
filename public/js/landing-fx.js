// landing-fx.js: light effects when a krathong touches the projected river.
// Each particle's whole flight is a closed-form function of time, so one upload at spawn is all the CPU does for it.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const STRIDE = 24;
const SLOTS = 8;
const PER_SLOT = 160;
export const KIND = { GLOW: 0, SPARK: 1, STREAK: 2, PETAL: 3, FLAME: 4, LANTERN: 5, ARC: 6, BEAM: 7 };
const { GLOW, SPARK, STREAK, PETAL, FLAME, LANTERN, ARC, BEAM } = KIND;

const VERT = /* glsl */`
  attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE; attribute vec4 iF;
  uniform float uTime; uniform float uMirror; uniform float uGain; uniform vec2 uRes; uniform vec2 uFollow[${SLOTS}];
  varying vec3 vCol; varying vec2 vQ; varying vec2 vSeg; varying vec2 vKS;
  float gR; float gTh;
  // ANGLE's D3D11 path returns NaN for length() of a zero vector, which every point-like particle has
  float len3(vec3 v) { return sqrt(dot(v, v) + 1e-8); }
  vec3 at(float age, float wob) {
    float k = iC.y;
    float D = abs(k) > 1e-4 ? (1.0 - exp(-k * age)) / k : age;
    gR = max(iB.x + iB.z * D, 0.0);
    gTh = iB.y + iC.x * age;
    vec3 p = vec3(iA.x + gR * cos(gTh), max(iA.y + iB.w * D + 0.5 * iC.z * age * age, 0.05), iA.z + gR * sin(gTh));
    float s = iE.y * 40.0;
    p.xz += wob * vec2(sin(age * 1.7 + s), cos(age * 1.3 + s * 0.7));
    if (iE.z > 0.5) p.xz += uFollow[int(iE.z + 0.5) - 1];
    return p;
  }
  void main() {
    float age = uTime - iA.w;
    float life = iC.w;
    int kind = int(iE.x + 0.5);
    if (age < 0.0 || age > life || (uMirror > 0.5 && iF.w <= 0.0)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    float env = smoothstep(0.0, max(iF.x, 1e-3), age) * (1.0 - smoothstep(life - iF.y, life, age));
    // petals and beams spend the wobble slot on orientation spread and growth time
    float wob = (kind == ${PETAL} || kind == ${BEAM}) ? 0.0 : iF.z;
    vec3 P = at(age, wob);
    float r = gR; float th = gTh;
    vec3 A = P; vec3 B = P;
    if (kind == ${STREAK}) A = at(max(age - iE.w, 0.0), wob);
    else if (kind == ${PETAL}) { float o = th + iF.z * (iE.y - 0.5) * 6.2832; B = P + vec3(cos(o), 0.0, sin(o)) * iE.w; }
    else if (kind == ${FLAME} || kind == ${LANTERN}) B = P + vec3(0.0, iE.w, 0.0);
    else if (kind == ${ARC}) { vec3 tg = vec3(-sin(th), 0.0, cos(th)) * (0.5 * iE.w * r); A = P - tg; B = P + tg; }
    else if (kind == ${BEAM}) B = P + vec3(0.0, iE.w * smoothstep(0.0, max(iF.z, 1e-3), age), 0.0);
    bool upright = kind == ${FLAME} || kind == ${LANTERN} || kind == ${BEAM};
    float bias = upright ? 0.5 * iD.w + 0.2 : 0.5 * len3(A - B) + 0.5 * iD.w + 0.2;
    // ripples smear a reflection into a soft vertical glow, whatever shape cast it
    bool soft = uMirror > 0.5 && !upright;
    if (soft) { A = (A + B) * 0.5; B = A; }
    if (uMirror > 0.5) { A.y = -A.y; B.y = -B.y; }
    vec3 M = upright ? A : (A + B) * 0.5;
    // a reflection sits where the mirrored ray meets the water, so it hides behind whatever floats in front
    vec3 Dp = uMirror > 0.5 ? cameraPosition + (M - cameraPosition) * (cameraPosition.y / (cameraPosition.y - M.y)) : M;
    vec4 cA = projectionMatrix * viewMatrix * vec4(A, 1.0);
    vec4 cB = projectionMatrix * viewMatrix * vec4(B, 1.0);
    vec4 mvD = viewMatrix * vec4(Dp, 1.0);
    float sd = -(viewMatrix * vec4(M, 1.0)).z;
    if (cA.w < 0.2 || cB.w < 0.2 || sd < 0.2 || mvD.z > -0.2) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    vec2 h = uRes * 0.5;
    vec2 sA = cA.xy / cA.w * h; vec2 sB = cB.xy / cB.w * h;
    vec2 d = sB - sA; float L = sqrt(dot(d, d) + 1e-8);
    vec2 dir = L > 0.01 ? d / L : vec2(0.0, 1.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    float hw = 0.5 * iD.w * projectionMatrix[1][1] * h.y / sd;
    if (kind == ${BEAM}) hw *= 0.4 + 0.6 * env;
    float boost = min(1.0, hw / 1.2);
    hw = max(hw, 1.2);
    float along = position.y < 0.0 ? -hw : L + hw;
    vec2 S = sA + dir * along + nrm * (position.x * hw);
    if (uMirror > 0.5) { vec2 c = (sA + sB) * 0.5; S = c + (S - c) * (soft ? vec2(1.2, 3.4) : vec2(0.8, 2.6)); }
    vQ = vec2(position.x * hw, along);
    vSeg = vec2(L, hw);
    vKS = vec2(soft ? 0.0 : iE.x, iE.y);
    float s = iE.y * 40.0;
    float fx = 1.0;
    if (kind == ${SPARK}) fx = 0.55 + 0.45 * sin(age * (14.0 + iE.y * 16.0) + s);
    else if (kind == ${FLAME}) fx = (0.86 + 0.14 * sin(age * 13.0 + s) * sin(age * 7.3 + s)) * (1.0 + 2.0 * exp(-age * 4.0));
    else if (kind == ${LANTERN}) fx = 0.9 + 0.1 * sin(age * 5.0 + s);
    // mist hides the far water, not the sky
    float mist = iA.y < 10.0 ? 1.0 - 0.7 * smoothstep(90.0, 280.0, sd) : 1.0;
    vCol = iD.rgb * env * fx * boost * mist * uGain * (uMirror > 0.5 ? (soft ? 0.12 : 0.35) * iF.w : 1.0);
    mvD.xyz *= max(0.05, 1.0 - bias / len3(mvD.xyz));
    vec4 cD = projectionMatrix * mvD;
    gl_Position = vec4(S / h * cD.w, cD.z, cD.w);
  }`;

const FRAG = /* glsl */`
  uniform float uTime;
  varying vec3 vCol; varying vec2 vQ; varying vec2 vSeg; varying vec2 vKS;
  void main() {
    float kind = vKS.x; float L = vSeg.x; float hw = vSeg.y;
    vec2 q = vQ;
    float a = 0.0; vec3 hot = vec3(0.0);
    if (kind < 1.5) {
      vec2 c = vec2(q.x, q.y - L * 0.5) / hw; float r2 = dot(c, c);
      float win = max(0.0, 1.0 - r2);
      if (kind < 0.5) a = (exp(-r2 * 6.0) + 0.25 * exp(-r2 * 2.0)) * win;
      else a = (1.6 * exp(-r2 * 30.0) + 0.3 * exp(-r2 * 5.0) + 0.45 * (exp(-abs(c.x) * 22.0 - abs(c.y) * 3.0) + exp(-abs(c.y) * 22.0 - abs(c.x) * 3.0))) * win;
    } else if (kind < 2.5 || (kind > 5.5 && kind < 6.5)) {
      float s = clamp(q.y, 0.0, L); vec2 e = vec2(q.x, q.y - s) / hw; float d2 = dot(e, e);
      float head = kind < 2.5 && L > 1.0 ? 0.15 + 0.85 * (s / L) * (s / L) : 1.0;
      a = exp(-d2 * 5.0) * max(0.0, 1.0 - d2) * head;
    } else if (kind < 3.5) {
      float u = q.y / max(L, 1.0);
      float w = hw * pow(max(sin(3.14159 * clamp(u, 0.0, 1.0)), 1e-4), 0.7) * (1.0 - 0.3 * u) + 0.5;
      float e = abs(q.x) / w;
      a = step(0.0, u) * step(u, 1.0) * (1.0 - smoothstep(0.72, 1.0, e)) * (0.3 + 0.7 * e * e) * (0.45 + 0.55 * u);
    } else if (kind < 4.5) {
      float u = q.y / max(L, 1.0);
      vec2 c = vec2(q.x / (hw * 0.38) * (1.0 + max(u - 0.3, 0.0) * 1.6), (u - 0.32) / 0.36);
      vec2 g = vec2(q.x, q.y - L * 0.3) / (hw + L * 0.5);
      a = exp(-dot(c, c) * 1.6) + 0.35 * exp(-dot(g, g) * 4.0) * max(0.0, 1.0 - dot(g, g));
      hot = vec3(1.0, 0.92, 0.75) * exp(-dot(c, c) * 5.0);
    } else if (kind < 5.5) {
      float u = q.y / max(L, 1.0); float x = abs(q.x) / hw;
      float half_ = 0.55 + 0.25 * u;
      float body = (1.0 - smoothstep(half_ - 0.07, half_, x)) * smoothstep(-0.03, 0.03, u) * (1.0 - smoothstep(0.93, 1.0, u));
      vec2 g = vec2(q.x / hw, (q.y - L * 0.45) / (L * 0.5 + hw));
      a = body * mix(1.0, 0.4, u) + 0.25 * exp(-dot(g, g) * 2.5) * max(0.0, 1.0 - dot(g, g) * 0.5);
      hot = vec3(1.0, 0.85, 0.6) * 2.0 * exp(-x * x * 40.0 - (u - 0.1) * (u - 0.1) * 120.0);
    } else {
      float u = q.y / max(L, 1.0); float x = q.x / hw;
      float along = smoothstep(0.0, 0.03, u) * (1.0 - smoothstep(0.3, 1.0, u)) * (0.5 + 0.5 * exp(-u * 5.0));
      a = exp(-x * x * 4.0) * max(0.0, 1.0 - x * x) * along * (0.85 + 0.15 * sin(u * 70.0 - uTime * 8.0 + vKS.y * 30.0));
      vec2 b = vec2(x, q.y / hw);
      a += 0.5 * exp(-dot(b, b) * 1.5) * max(0.0, 1.0 - dot(b, b) * 0.25);
    }
    gl_FragColor = vec4(vCol * a + hot * max(vCol.r, max(vCol.g, vCol.b)), 1.0);
  }`;

const P0 = { x: 0, y: 0.12, z: 0, t: 0, r: 0, th: 0, vr: 0, vy: 0, w: 0, k: 0, g: 0, life: 1, col: null, int: 1, size: 0.3, kind: GLOW, seed: 0, follow: 0, len: 0, fin: 0.1, fout: 0.4, wob: 0, refl: 0 };

function createLayer(capacity) {
  const data = new Float32Array(capacity * STRIDE);
  const buf = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  geo.instanceCount = capacity;
  const uniforms = {
    uTime: { value: 0 }, uGain: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
    uFollow: { value: Array.from({ length: SLOTS }, () => new THREE.Vector2()) },
  };
  const make = (mirror) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uMirror: { value: mirror } }, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    }));
    m.frustumCulled = false;
    m.visible = false;
    return m;
  };
  const mesh = make(0); const mirror = make(1);
  return {
    mesh, mirror, uniforms, capacity,
    set visible(v) { mesh.visible = v; mirror.visible = v; },
    write(i, q) {
      const p = { ...P0, ...q }; const o = i * STRIDE; const c = p.col;
      data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z; data[o + 3] = p.t;
      data[o + 4] = p.r; data[o + 5] = p.th; data[o + 6] = p.vr; data[o + 7] = p.vy;
      data[o + 8] = p.w; data[o + 9] = p.k; data[o + 10] = p.g; data[o + 11] = p.life;
      data[o + 12] = c.r * p.int; data[o + 13] = c.g * p.int; data[o + 14] = c.b * p.int; data[o + 15] = p.size;
      data[o + 16] = p.kind; data[o + 17] = p.seed; data[o + 18] = p.follow; data[o + 19] = p.len;
      data[o + 20] = p.fin; data[o + 21] = p.fout; data[o + 22] = p.wob; data[o + 23] = p.refl;
    },
    clear(from, to) { data.fill(0, from * STRIDE, to * STRIDE); },
    flush(from, to) { buf.addUpdateRange(from * STRIDE, (to - from) * STRIDE); buf.needsUpdate = true; },
  };
}

export function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const span = (rng, a, b) => a + (b - a) * rng();
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

const C = (hex) => new THREE.Color(hex);
const GOLD = C('#FFC46B'); const WHITE = C('#FFF0D6'); const WARM = C('#FF9A40');
const JASMINE = C('#FFF7EC'); const MARIGOLD = C('#FFA11C'); const ROSE = C('#FF7A98'); const CRIMSON = C('#FF4A38'); const IVORY = C('#FFEBCB');

const _hsl = { h: 0, s: 0, l: 0 };
/** A krathong colour as light: same hue, lifted so even dark jade reads on a projector, warmed toward candle gold. */
function lightOf(hex, fallback) {
  const c = new THREE.Color(hex || fallback);
  c.getHSL(_hsl, THREE.SRGBColorSpace);
  c.setHSL(_hsl.h, Math.min(0.85, Math.max(0.4, _hsl.s)), Math.min(0.8, Math.max(0.62, _hsl.l)), THREE.SRGBColorSpace);
  return c.lerp(GOLD, 0.25);
}
function paletteOf(colors = {}) {
  return {
    a: lightOf(colors.flower, '#E9A23B'), b: lightOf(colors.innerPetal, '#8DAA5B'), c: lightOf(colors.outerPetal, '#3E6B3A'),
    gold: GOLD, white: WHITE, warm: WARM, jasmine: JASMINE, marigold: MARIGOLD,
  };
}

/* ------------------------------------------------------------------ */
/* Participant landings: one family per arrival, dealt from a bag      */
/* ------------------------------------------------------------------ */
export const LANDING_FX = [
  {
    name: 'lotus',
    build(rng, pal, at) {
      const n = 6 + Math.floor(rng() * 4);
      const spin = (rng() < 0.5 ? -1 : 1) * span(rng, 0.05, 0.16);
      const rot = rng() * TAU; const sweep = rng() < 0.5 ? 1 : -1;
      const L1 = span(rng, 0.9, 1.25); const L2 = L1 * span(rng, 1.25, 1.5);
      const life = span(rng, 3.8, 4.8);
      for (let ring = 0; ring < 2; ring++) {
        const len = ring ? L2 : L1;
        for (let i = 0; i < n; i++) {
          const t = ring * 0.22 + ((sweep > 0 ? i : n - 1 - i) / n) * 0.4;
          at.emit({ kind: PETAL, t, th: rot + ((i + ring * 0.5) / n) * TAU, r: 0.25, vr: (ring ? 1.3 : 0.95) * 2.2, k: 2.2, w: spin, len, size: len * 0.55, col: ring ? pal.c : pal.b, int: ring ? 1.15 : 1.5, life: life - t, fin: 0.45, fout: 1.6 });
        }
      }
      at.emit({ kind: GLOW, y: 0.35, size: span(rng, 2.4, 3.2), col: pal.a, int: 1.3, life: 2.4, fin: 0.15, fout: 1.8 });
      const motes = 6 + Math.floor(rng() * 6);
      for (let i = 0; i < motes; i++) {
        const t = span(rng, 0.4, 1.4);
        at.emit({ kind: SPARK, t, y: 0.5, r: span(rng, 0.1, 0.7), th: rng() * TAU, w: spin * 4, vy: span(rng, 0.6, 1.2), size: 0.28, col: i % 2 ? pal.a : pal.gold, int: 1.8, life: span(rng, 1.6, 2.6), fin: 0.3, fout: 0.9 });
      }
      return at.effect(life + 0.3, { w: 0.9 });
    },
  },
  {
    name: 'candles',
    build(rng, pal, at) {
      const rings = rng() < 0.4 ? 2 : 1;
      const dir = rng() < 0.5 ? 1 : -1;
      const rot = rng() * TAU; const cadence = span(rng, 0.07, 0.13);
      const life = span(rng, 4.8, 6.2);
      const halo = rng() < 0.5 ? pal.a : pal.b;
      for (let ring = 0; ring < rings; ring++) {
        const n = ring ? 6 + Math.floor(rng() * 3) : 9 + Math.floor(rng() * 8);
        const R = ring ? span(rng, 1.6, 2.1) : span(rng, 2.8, 4.4);
        for (let i = 0; i < n; i++) {
          const t = 0.15 + ring * 0.5 + i * cadence;
          const seed = rng();
          const base = { t, seed, th: rot + dir * (i / n) * TAU + ring * 0.3, r: 1, vr: (R - 1) * 0.9, k: 0.9, w: dir * 0.06, life: life - t, fin: 0.25, fout: 1.4, wob: 0.05 };
          at.emit({ ...base, kind: FLAME, len: 0.42, size: 0.3, col: pal.warm, int: 2.2, refl: 0.8 });
          at.emit({ ...base, kind: GLOW, y: 0.3, size: 1.5, col: halo, int: 0.55 });
        }
      }
      return at.effect(life + 0.2, { w: 0.8 });
    },
  },
  {
    name: 'spiral',
    build(rng, pal, at) {
      const arms = 1 + Math.floor(rng() * 3);
      const per = [64, 40, 30][arms - 1];
      const w = (rng() < 0.5 ? -1 : 1) * span(rng, 2.6, 3.8);
      const R = span(rng, 0.9, 1.3); const vy = span(rng, 2.6, 3.6); const dur = span(rng, 1.3, 1.9);
      const rot = rng() * TAU;
      for (let arm = 0; arm < arms; arm++) {
        for (let i = 0; i < per; i++) {
          at.emit({ kind: STREAK, t: (i / per) * dur, y: 0.3, th: rot + (arm / arms) * TAU, r: R, vr: span(rng, 0.05, 0.3), w, vy: vy * span(rng, 0.85, 1.15), len: 0.14, size: span(rng, 0.1, 0.16), col: arm % 2 ? pal.a : pal.gold, int: 2.4, life: span(rng, 1.2, 1.7), fin: 0.05, fout: 0.7 });
        }
      }
      at.emit({ kind: GLOW, y: 0.2, size: 2.6, col: pal.a, int: 0.45, life: dur + 1, fin: 0.3, fout: 1 });
      return at.effect(dur + 2, { w: 0.7 });
    },
  },
  {
    name: 'petals',
    build(rng, pal, at) {
      const n = 34 + Math.floor(rng() * 22);
      const fan = span(rng, Math.PI, TAU); const aim = rng() * TAU;
      const reach = span(rng, 2.2, 3.6);
      const flowers = [pal.a, pal.jasmine, pal.marigold, pal.b];
      for (let i = 0; i < n; i++) {
        const k = 1.6;
        at.emit({ kind: PETAL, wob: 1, t: rng() * 0.25, y: 0.5, th: aim + (rng() - 0.5) * fan, r: 0.4, vr: reach * k * span(rng, 0.4, 1), k, vy: span(rng, 1.5, 3.2), g: -9, w: (rng() - 0.5) * 0.4, len: span(rng, 0.28, 0.42), size: span(rng, 0.18, 0.26), col: flowers[Math.floor(rng() * flowers.length)], int: span(rng, 0.9, 1.4), life: span(rng, 3.6, 5), fin: 0.1, fout: 1.5 });
      }
      at.emit({ kind: GLOW, y: 0.3, size: 2.6, col: pal.a, int: 0.6, life: 0.9, fin: 0.05, fout: 0.8 });
      return at.effect(5.2, { w: 0.5 });
    },
  },
  {
    name: 'lantern',
    build(rng, pal, at) {
      const body = pal.warm.clone().lerp(pal.a, 0.15);
      const life = span(rng, 6.5, 8); const size = span(rng, 0.62, 0.8);
      const fly = { stay: true, seed: rng(), y: 0.7, th: rng() * TAU, vr: span(rng, 0.2, 0.6), vy: span(rng, 1.1, 1.6), g: 0.08, wob: 0.18, life, fin: 0.6, fout: 2.2 };
      at.emit({ ...fly, kind: LANTERN, len: size * 1.25, size, col: body, int: 1.5, refl: 0.6 });
      at.emit({ ...fly, kind: GLOW, y: 1.1, size: 3.2, col: body, int: 0.45 });
      at.emit({ stay: true, kind: GLOW, y: 0.6, size: 1.6, col: pal.gold, int: 1.5, life: 0.8, fin: 0.05, fout: 0.7 });
      const embers = 10 + Math.floor(rng() * 7);
      for (let i = 0; i < embers; i++) {
        at.emit({ stay: true, kind: SPARK, t: span(rng, 0.2, 1.5), y: 0.6, r: 0.2, th: rng() * TAU, vr: 0.3, vy: span(rng, 0.6, 1.2), size: 0.12, col: pal.gold, int: 1.8, life: span(rng, 1, 2), fin: 0.1, fout: 0.6 });
      }
      return at.effect(life + 0.2, { w: 0.6 });
    },
  },
  {
    name: 'fountain',
    build(rng, pal, at) {
      const pulses = 1 + Math.floor(rng() * 3);
      const per = Math.floor(66 / pulses);
      const lift = span(rng, 6.5, 8.5); const reach = span(rng, 2.6, 4); const gap = span(rng, 0.32, 0.45);
      const g = -9; const k = 0.4; const y0 = 0.7;
      let end = 0;
      for (let p = 0; p < pulses; p++) {
        for (let i = 0; i < per; i++) {
          const t = p * gap; const th = ((i + rng() * 0.6) / per) * TAU + p * 0.7;
          const vy = lift * span(rng, 0.75, 1); const vr = reach * k * span(rng, 0.6, 1);
          const D = (s) => (1 - Math.exp(-k * s)) / k;
          let lo = vy / -g; let hi = 3;
          for (let j = 0; j < 24; j++) { const m = (lo + hi) / 2; if (y0 + vy * D(m) + 0.5 * g * m * m > 0.1) lo = m; else hi = m; }
          const col = i % 3 ? pal.a : pal.white;
          at.emit({ kind: STREAK, t, y: y0, th, vr, vy, k, g, len: 0.09, size: 0.11, col, int: 2.2, life: lo, fin: 0.03, fout: 0.15 });
          at.emit({ kind: SPARK, t: t + lo, y: 0.1, th, r: vr * D(lo), size: 0.35, col, int: 1.8, life: 0.5, fin: 0.02, fout: 0.45 });
          end = Math.max(end, t + lo + 0.5);
        }
      }
      at.emit({ kind: GLOW, y: 0.4, size: 2.4, col: pal.a, int: 0.6, life: end, fin: 0.1, fout: end * 0.6 });
      return at.effect(end + 0.2, { w: 0.7 });
    },
  },
];

/** Reduced motion: one slow glow per arrival, still shaped and coloured by the krathong's own seed. */
const CALM = {
  name: 'calm',
  build(rng, pal, at) {
    const life = span(rng, 6, 8);
    at.emit({ kind: GLOW, y: 0.3, size: span(rng, 3.2, 4.6), col: pal.a, int: 0.7, life, fin: 1.6, fout: 3 });
    const n = Math.floor(rng() * 4); const rot = rng() * TAU; const R = span(rng, 1.6, 2.4);
    const cols = [pal.b, pal.c, pal.gold];
    for (let i = 0; i < n; i++) {
      const t = 0.4 + i * 0.5;
      at.emit({ kind: GLOW, t, y: 0.35, r: R, th: rot + (i / n) * TAU, size: span(rng, 0.7, 1), col: cols[i % 3], int: 0.6, life: life - t, fin: 1.4, fout: 2.5 });
    }
    return at.effect(life + 0.2, { w: 0.4 });
  },
};

/* ------------------------------------------------------------------ */
/* Opening: a timeline of beats relative to the host's landing beat    */
/* ------------------------------------------------------------------ */
// x, z, burst height: flank shells stay clear of the banner until it fades about 8 s after the beat
const SHELLS = [
  [3.3, 'peony', -112, -270, 34, GOLD], [3.9, 'peony', 118, -276, 36, ROSE], [4.6, 'willow', -120, -290, 40, GOLD],
  [5.2, 'ring', 112, -262, 32, IVORY], [5.8, 'chrys', -105, -284, 38, ROSE], [6.4, 'peony', 122, -292, 40, GOLD],
  [7.1, 'willow', 108, -280, 44, GOLD], [7.6, 'peony', -118, -265, 30, CRIMSON], [8.3, 'chrys', -30, -296, 50, GOLD],
  [8.9, 'ring', 52, -288, 46, ROSE], [9.4, 'peony', -70, -276, 40, IVORY],
  [10.0, 'peony', -110, -272, 40, ROSE], [10.15, 'peony', 120, -270, 40, ROSE], [10.5, 'chrys', -50, -292, 50, GOLD],
  [10.65, 'chrys', 66, -292, 50, GOLD], [11.0, 'grand', 8, -300, 56, GOLD], [11.1, 'ring', 8, -298, 44, IVORY],
];
const SHELL = {
  peony: { n: 110, R: 28, k: 1.5, g: -3, life: 2.1, trail: 0.12, size: 1.6, int: 3.2 },
  chrys: { n: 130, R: 32, k: 1.3, g: -2.5, life: 2.5, trail: 0.35, size: 1.3, int: 3 },
  willow: { n: 90, R: 22, k: 1.9, g: -7, life: 3.4, trail: 0.7, size: 1.2, int: 2.4 },
  ring: { n: 80, R: 30, k: 1.5, g: -2, life: 2.1, trail: 0.12, size: 1.6, int: 3.4 },
  grand: { n: 170, R: 40, k: 1.6, g: -6, life: 3.8, trail: 0.6, size: 1.4, int: 2.8 },
};
const RING = { vr: 85, k: 0.42 };
const ringArrival = (d) => (d * RING.k < RING.vr * 0.97 ? -Math.log(1 - (d * RING.k) / RING.vr) / RING.k : 8 + d * 0.01);

function fireworks(ctx) {
  const { rng, emit } = ctx;
  const v = new THREE.Vector3(); const U = new THREE.Vector3(); const V = new THREE.Vector3(); const N = new THREE.Vector3(); const UP = new THREE.Vector3(0, 1, 0);
  for (const [at, type, x, z, h, col] of SHELLS) {
    const s = SHELL[type]; const rise = span(rng, 1.0, 1.2); const tb = at + rise;
    emit({ kind: STREAK, t: at, x, z, y: 2, vy: (h - 2 + 6 * rise * rise) / rise, g: -12, len: 0.25, size: 0.45, col: WARM, int: 1.6, life: rise, fin: 0.05, fout: 0.1, refl: 0.5 });
    emit({ kind: GLOW, t: tb, x, z, y: h, size: s.R * 0.7, col, int: 1.2, life: 0.5, fin: 0.02, fout: 0.45, refl: 0.6 });
    if (type === 'ring') {
      N.set(span(rng, -0.5, 0.5), span(rng, 0.1, 0.6), 1).normalize();
      U.crossVectors(UP, N).normalize(); V.crossVectors(N, U);
    }
    for (let i = 0; i < s.n; i++) {
      if (type === 'ring') v.copy(U).multiplyScalar(Math.cos((i / s.n) * TAU)).addScaledVector(V, Math.sin((i / s.n) * TAU));
      else { const y = rng() * 2 - 1; const a = rng() * TAU; const q = Math.sqrt(1 - y * y); v.set(Math.cos(a) * q, y, Math.sin(a) * q); }
      const speed = s.R * s.k * (type === 'ring' ? 1 : span(rng, 0.85, 1));
      const c = type === 'grand' && i % 4 === 0 ? WHITE : col;
      emit({ kind: STREAK, t: tb, x, z, y: h, th: Math.atan2(v.z, v.x), vr: Math.hypot(v.x, v.z) * speed, vy: v.y * speed, k: s.k, g: s.g, len: s.trail, size: s.size, col: c, int: s.int, life: s.life * span(rng, 0.85, 1.1), fin: 0.03, fout: s.life * 0.45 });
      if ((type === 'chrys' || type === 'grand') && i % 3 === 0) {
        emit({ kind: SPARK, t: tb + s.life * span(rng, 0.55, 0.8), x, z, y: h, th: Math.atan2(v.z, v.x), vr: Math.hypot(v.x, v.z) * speed, vy: v.y * speed, k: s.k * 3, g: s.g, size: 1.2, col: WHITE, int: 2.4, life: 0.5, fin: 0.02, fout: 0.4 });
      }
    }
  }
}

const GRAND_OPENING = {
  end: 14,
  light: (s) => (s < 0 ? 0.6 * smooth(-5.6, 0, s) : 3.2 * Math.min(1, 0.4 + s * 6) * (1 - smooth(3, 7.5, s))),
  beats: [
    { at: -5.6, name: 'gather', run({ rng, emit, host }) {
      emit({ host, kind: GLOW, t: 0.5, y: 0.5, size: 4.2, col: GOLD, int: 0.9, life: 5.4, fin: 4.5, fout: 0.4 });
      for (let i = 0; i < 140; i++) {
        const t = rng() * 2.5; const T = span(rng, 4.2, 5.55) - t; const k = -0.7;
        const D = (1 - Math.exp(-k * T)) / k; const r = span(rng, 8, 30); const y = span(rng, 0.15, 1.2);
        emit({ host, kind: SPARK, t, r, th: rng() * TAU, vr: (0.6 - r) / D, y, vy: (0.9 - y) / D, k, w: (rng() < 0.5 ? -1 : 1) * 0.35, size: 0.3, col: i % 3 ? GOLD : IVORY, int: 2.2, life: T, fin: 0.8, fout: 0.25 });
      }
    } },
    { at: 0, name: 'ignite', run({ emit, host }) {
      emit({ host, kind: GLOW, y: 0.8, size: 6, col: WHITE, int: 1.8, life: 1.1, fin: 0.04, fout: 1 });
      emit({ host, kind: GLOW, y: 0.5, size: 15, col: GOLD, int: 0.45, life: 2.5, fin: 0.05, fout: 2.2 });
      [[260, 0, 0.6, 3, GOLD], [180, 0.35, 0.45, 1.6, IVORY], [120, 0.7, 0.35, 1, GOLD]].forEach(([n, t, size, int, col], j) => {
        for (let i = 0; i < n; i++) {
          emit({ host, kind: ARC, t, y: 0.15, th: (i / n) * TAU, vr: RING.vr * (1 - j * 0.22), k: RING.k, len: (TAU / n) * 1.3, size, col, int, life: 4.2, fin: 0.05, fout: 2.5 });
        }
      });
    } },
    { at: 0, name: 'pillar', run({ rng, emit, host }) {
      emit({ host, kind: BEAM, y: 0.6, len: 150, wob: 0.8, size: 0.8, col: WHITE, int: 4, life: 7, fin: 0.05, fout: 3, refl: 0.6 });
      emit({ host, kind: BEAM, y: 0.6, len: 150, wob: 1.1, size: 3.2, col: GOLD, int: 1.8, life: 7.5, fin: 0.1, fout: 3.5, refl: 0.6 });
      emit({ host, kind: BEAM, y: 0.6, len: 150, wob: 1.4, size: 8, col: GOLD, int: 0.55, life: 8, fin: 0.2, fout: 4 });
      for (let i = 0; i < 200; i++) {
        emit({ host, kind: STREAK, t: (i / 200) * 5 + rng() * 0.05, y: 0.8, r: span(rng, 0.2, 1.2), th: rng() * TAU, w: (i % 2 ? 1 : -1) * 1.5, vy: span(rng, 9, 18), k: 0.15, len: 0.08, size: span(rng, 0.12, 0.2), col: i % 5 === 0 ? ROSE : i % 2 ? GOLD : WHITE, int: 3, life: span(rng, 2.5, 4), fin: 0.05, fout: 1.2 });
      }
    } },
    { at: 0, name: 'shore', run({ shore, hostAt }) { shore.ignite((p) => ringArrival(Math.hypot(p.x - hostAt.x, p.z - hostAt.z)), 0.3); } },
    { at: 0, name: 'fireworks', run: fireworks },
  ],
};

const CALM_OPENING = {
  end: 13,
  light: (s) => (s < 0 ? 0 : 1.5 * smooth(0, 3, s) * (1 - smooth(6, 12, s))),
  beats: [
    { at: 0, name: 'glow', run({ emit, host }) {
      emit({ host, kind: BEAM, y: 0.6, len: 150, size: 0.8, col: WHITE, int: 2, life: 12, fin: 2.5, fout: 5 });
      emit({ host, kind: BEAM, y: 0.6, len: 150, size: 4, col: GOLD, int: 0.6, life: 12, fin: 2.5, fout: 5 });
      emit({ host, kind: GLOW, y: 0.4, size: 12, col: GOLD, int: 0.5, life: 12, fin: 3, fout: 5 });
    } },
    { at: 0, name: 'shore', run({ shore, hostAt }) { shore.ignite((p) => 0.8 + Math.hypot(p.x - hostAt.x, p.z - hostAt.z) * 0.01, 3.5); } },
  ],
};

/* ------------------------------------------------------------------ */
/* Floating candles along both banks, lit by the opening               */
/* ------------------------------------------------------------------ */
function createShore(layer, bankAt) {
  const spots = [];
  const rng = mulberry32(2569);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 64; i++) spots.push({ ...bankAt(0.005 + ((i + rng() * 0.9) / 64) * 0.78, side, span(rng, -0.6, 1.8)), seed: rng(), size: span(rng, 0.8, 1.2) });
  }
  function write(t0, fin) {
    spots.forEach((p, i) => {
      const base = { x: p.x, z: p.z, t: t0(p), seed: p.seed, life: 1e9, fin, fout: 0, wob: 0.04 };
      layer.write(i * 2, { ...base, kind: FLAME, len: 0.5 * p.size, size: 0.38 * p.size, col: WARM, int: 2.4 * p.size, refl: 0.7 });
      layer.write(i * 2 + 1, { ...base, kind: GLOW, y: 0.35, size: 2.2, col: GOLD, int: 0.35 });
    });
    layer.flush(0, spots.length * 2);
  }
  // already lit, so a stage that reloads after the opening shows them as soon as the ceremony look is on
  write(() => -1e4, 0.3);
  return {
    count: spots.length * 2,
    ignite(delay, fin) { const t = layer.uniforms.uTime.value; write((p) => t + delay(p), fin); },
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */
export function createLandingFx({ scene, water, renderer, reducedMotion = false, bankAt }) {
  const group = new THREE.Group();
  group.name = 'landing-fx';
  scene.add(group);
  const parts = createLayer(SLOTS * PER_SLOT);
  const show = createLayer(4096);
  const shoreLayer = createLayer(256);
  const layers = [parts, show, shoreLayer];
  for (const l of layers) group.add(l.mirror, l.mesh);
  const shore = createShore(shoreLayer, bankAt);
  shoreLayer.uniforms.uTime.value = 0;

  const res = new THREE.Vector2();
  const live = new Array(SLOTS).fill(null);
  const slotLights = Array.from({ length: SLOTS }, () => ({ x: 0, y: 0, z: 0, w: 0, t0: 0 }));
  const lights = [];
  let now = 0;
  const dealt = []; let fallbacks = 0;

  let bag = []; let last = -1;
  function deal() {
    if (!bag.length) {
      bag = LANDING_FX.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.at(-1) === last) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    last = bag.pop();
    return LANDING_FX[last];
  }

  function land(f, seed) {
    const slot = live.indexOf(null);
    if (slot < 0) { fallbacks++; return false; }
    const fam = reducedMotion ? CALM : deal();
    const x0 = f.x; const z0 = f.z; const t0 = now;
    const base = slot * PER_SLOT; let n = 0;
    const follow = parts.uniforms.uFollow.value[slot].set(0, 0);
    const L = slotLights[slot]; L.t0 = t0;
    const rng = mulberry32(Math.floor(seed * 4294967296));
    const at = {
      emit(p) {
        if (n >= PER_SLOT) return;
        parts.write(base + n++, { ...p, x: x0, z: z0, t: t0 + (p.t || 0), seed: p.seed ?? rng(), follow: p.stay ? 0 : slot + 1 });
      },
      effect(dur, glow) {
        parts.clear(base + n, base + PER_SLOT);
        parts.flush(base, base + PER_SLOT);
        return {
          update(dt, t) {
            if (t > t0 + dur) return false;
            follow.set(f.x - x0, f.z - z0);
            const s = (t - t0) / dur;
            L.x = glow.stay ? x0 : f.x; L.z = glow.stay ? z0 : f.z;
            L.w = glow.w * smooth(0, 0.08, s) * (1 - smooth(0.5, 1, s));
            return true;
          },
          dispose() { live[slot] = null; L.w = 0; },
        };
      },
    };
    live[slot] = fam.build(rng, paletteOf(f.data?.colors), at);
    dealt.push(fam.name); if (dealt.length > 40) dealt.shift();
    return true;
  }

  const opening = (() => {
    const plan = reducedMotion ? CALM_OPENING : GRAND_OPENING;
    const light = { x: 0, y: 0, z: 0, w: 0 };
    let state = 'idle'; let host = null; let beatAt = 0; let next = 0; let n = 0;
    const hx = { x: 0, z: 0 }; const hostAt = { x: 0, z: 0 };
    const follow = show.uniforms.uFollow.value[0];
    let rng = Math.random;
    const emit = (p) => {
      if (n >= show.capacity) return;
      show.write(n++, { ...p, x: p.host ? hx.x : p.x, z: p.host ? hx.z : p.z, t: beatAt + p.at + (p.t || 0), seed: p.seed ?? rng(), follow: p.host ? 1 : 0 });
    };
    return {
      light,
      get state() { return state; },
      get used() { return n; },
      start(f, seed, delay) {
        if (document.hidden) return;
        host = f; hx.x = f ? f.x : 0; hx.z = f ? f.z : -12;
        beatAt = now + delay; next = 0; n = 0; rng = mulberry32(Math.floor(seed * 4294967296));
        follow.set(0, 0);
        show.clear(0, show.capacity);
        state = 'playing';
      },
      update(t) {
        if (state !== 'playing') return;
        if (host) follow.set(host.x - hx.x, host.z - hx.z);
        hostAt.x = hx.x + follow.x; hostAt.z = hx.z + follow.y;
        const from = n;
        while (next < plan.beats.length && beatAt + plan.beats[next].at <= t) {
          const beat = plan.beats[next++];
          // a hidden tab gets no frames: skip a beat that is long overdue instead of playing the backlog
          if (t - (beatAt + beat.at) > 1.5) continue;
          beat.run({ rng, host: true, hostAt, shore, emit: (p) => emit({ ...p, at: beat.at }) });
        }
        if (n > from) show.flush(from, n);
        const s = t - beatAt;
        light.x = hostAt.x; light.z = hostAt.z; light.w = plan.light(s);
        if (s > plan.end) { state = 'idle'; light.w = 0; }
      },
    };
  })();

  function update(t, dt, baseLights) {
    now = t;
    renderer.getDrawingBufferSize(res);
    for (const l of layers) { l.uniforms.uTime.value = t; l.uniforms.uRes.value.copy(res); }
    let any = false;
    for (let i = 0; i < SLOTS; i++) {
      if (!live[i]) continue;
      if (live[i].update(dt, t)) any = true; else live[i].dispose();
    }
    parts.visible = any;
    opening.update(t);
    show.visible = opening.state === 'playing';
    const gain = smooth(0, 0.3, water.uniforms.uCeremony.value);
    shoreLayer.uniforms.uGain.value = gain;
    shoreLayer.visible = gain > 0.001;
    lights.length = 0;
    for (const l of baseLights) lights.push(l);
    if (opening.light.w > 0.001) lights.push(opening.light);
    // every water light costs a pass over the water pixels near it, so only the two newest landings light the river
    let a = null; let b = null;
    for (const l of slotLights) {
      if (l.w <= 0.001) continue;
      if (!a || l.t0 > a.t0) { b = a; a = l; } else if (!b || l.t0 > b.t0) b = l;
    }
    if (a) lights.push(a);
    if (b) lights.push(b);
    water.setLights(lights);
  }

  group.userData.stats = () => ({ active: live.filter(Boolean).length, dealt: [...dealt], fallbacks, opening: opening.state, showUsed: opening.used });
  return {
    land,
    /** Starts the opening timeline; its landing beat falls `delay` seconds from now. */
    open(f, seed, delay) { opening.start(f, seed, delay); },
    get opening() { return opening.state === 'playing'; },
    update,
  };
}
