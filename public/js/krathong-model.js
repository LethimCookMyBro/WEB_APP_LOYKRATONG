import * as THREE from 'three';
import { assetFlags } from './assets.js';
import { glowTexture, waterNormalTexture, prefersReducedMotion } from './scene-env.js';

export { glowTexture };

export const DEFAULT_COLORS = {
  base: '#5B7F45', innerPetal: '#8DAA5B', outerPetal: '#3E6B3A', flower: '#E9A23B',
};
export const HOST_COLORS = {
  base: '#3B1216', innerPetal: '#E3CFA0', outerPetal: '#C9A55C', flower: '#F5F0E6',
};

export const FLAME_Y = 0.845;
export const KRATHONG_TOP = 1.06;
const FLAME = new THREE.Vector3(0, FLAME_Y, 0);
const CANDLE_RGB = new THREE.Vector3(1.0, 0.58, 0.24);
const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const texCache = {};
function texture(name) {
  if (!name) return null;
  if (texCache[name]) return texCache[name];
  const [w, h, draw, repeat, data] = TEXTURES[name];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, rng(name.length * 977 + 13));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(repeat, 1); }
  return (texCache[name] = t);
}
const shade = (g, x0, y0, x1, y1, stops) => {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, col]) => grad.addColorStop(at, col));
  g.fillStyle = grad;
};
const TEXTURES = {
  leaf: [256, 512, (g, w, h, rnd) => {
    g.fillStyle = '#cdcdc4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(255,248,200,${0.04 + rnd() * 0.07})` : `rgba(18,30,8,${0.04 + rnd() * 0.08})`;
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 18 + rnd() * 60, 8 + rnd() * 26, rnd() * 3, 0, TAU); g.fill();
    }
    const mid = w / 2;
    for (let y = -60; y < h + 80; y += 2 + rnd() * 1.8) {
      const strong = rnd() < 0.1;
      g.strokeStyle = strong ? `rgba(0,0,0,${0.16 + rnd() * 0.1})` : rnd() < 0.3 ? `rgba(255,255,238,${0.05 + rnd() * 0.08})` : `rgba(0,0,0,${0.05 + rnd() * 0.09})`;
      g.lineWidth = strong ? 1.4 : 0.5 + rnd() * 0.7;
      const rise = 46 + rnd() * 8;
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(mid + side * 4, y);
        g.quadraticCurveTo(mid + side * w * 0.22, y - rise * 0.2, mid + side * w * 0.5, y - rise);
        g.stroke();
      }
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(${90 + rnd() * 40},${70 + rnd() * 20},20,${0.08 + rnd() * 0.1})`;
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 5, rnd() * 3, 0, TAU); g.fill();
    }
    shade(g, 0, 0, 0, h, [[0, 'rgba(255,255,230,0.12)'], [0.5, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0.62)']]); g.fillRect(0, 0, w, h);
    for (const [a, b] of [[0, 1], [w, -1]]) {
      shade(g, a, 0, a + b * w * 0.12, 0, [[0, 'rgba(255,255,230,0.5)'], [0.5, 'rgba(255,255,230,0.12)'], [1, 'rgba(255,255,230,0)']]);
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(a + b * w * 0.1, 0); g.lineTo(a + b * w * 0.1, h); g.stroke();
    }
    shade(g, mid - 10, 0, mid + 10, 0, [[0, 'rgba(0,0,0,0)'], [0.3, 'rgba(0,0,0,0.32)'], [0.45, 'rgba(255,255,235,0.45)'], [0.6, 'rgba(255,255,235,0.3)'], [0.75, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(mid - 10, 0, 20, h);
  }],
  // roughness (green channel): waxy midrib and edges, slightly rougher between the veins
  leafRough: [128, 256, (g, w, h, rnd) => {
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const v = 165 + rnd() * 90;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 30, 4 + rnd() * 14, rnd() * 3, 0, TAU); g.fill();
    }
    for (let y = -30; y < h + 40; y += 1.5 + rnd() * 1.5) {
      g.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.15})`; g.lineWidth = 0.6;
      for (const side of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + side * w * 0.5, y - 24); g.stroke(); }
    }
    g.fillStyle = 'rgba(120,120,120,0.8)'; g.fillRect(w / 2 - 3, 0, 6, h);
    g.fillStyle = 'rgba(140,140,140,0.6)'; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
  }, 0, true],
  band: [256, 64, (g, w, h, rnd) => {
    g.fillStyle = '#bcbcbc'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 1.5 + rnd() * 2.5) {
      g.fillStyle = rnd() < 0.25 ? `rgba(255,255,255,${0.04 + rnd() * 0.1})` : `rgba(0,0,0,${0.04 + rnd() * 0.16})`;
      g.fillRect(x, 0, 0.8 + rnd() * 1.4, h);
    }
    for (const x of [40, 168]) {
      shade(g, x - 6, 0, x + 6, 0, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,0.4)'], [0.6, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
      g.fillRect(x - 6, 0, 12, h);
      g.fillStyle = 'rgba(255,240,205,0.95)'; g.beginPath(); g.arc(x + 7, h * 0.28, 1.8, 0, TAU); g.fill();
    }
    shade(g, 0, 0, 0, h, [[0, 'rgba(255,255,240,0.3)'], [0.16, 'rgba(255,255,240,0)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.62)']]);
    g.fillRect(0, 0, w, h);
  }, 5],
  trunkTop: [256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#D3D6B0'; g.fillRect(0, 0, w, h);
    for (let r = w / 2; r > 5; r -= 6 + rnd() * 7) {
      g.strokeStyle = `rgba(108,132,84,${0.16 + rnd() * 0.26})`; g.lineWidth = 1.2 + rnd() * 2.4;
      g.beginPath(); g.ellipse(w / 2 + (rnd() - 0.5) * 4, h / 2 + (rnd() - 0.5) * 4, r, r * (0.95 + rnd() * 0.08), rnd() * 3, 0, TAU); g.stroke();
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,110,70,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    const ao = g.createRadialGradient(w / 2, h / 2, w * 0.16, w / 2, h / 2, w * 0.5);
    ao.addColorStop(0, 'rgba(0,0,0,0.6)'); ao.addColorStop(0.75, 'rgba(0,0,0,0.3)'); ao.addColorStop(1, 'rgba(0,0,0,0.05)');
    g.fillStyle = ao; g.fillRect(0, 0, w, h);
  }],
  marigold: [128, 64, (g, w, h, rnd) => {
    g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2 + rnd() * 3) {
      g.fillStyle = rnd() < 0.3 ? `rgba(255,255,255,${0.06 + rnd() * 0.12})` : `rgba(0,0,0,${0.05 + rnd() * 0.2})`;
      g.fillRect(x, 0, 0.8 + rnd() * 1.6, h);
    }
    for (let x = 3; x < w; x += 6 + rnd() * 5) {
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath(); g.moveTo(x - 1.6, h); g.lineTo(x, h * 0.2); g.lineTo(x + 1.6, h); g.fill();
    }
    shade(g, 0, 0, 0, h, [[0, 'rgba(40,10,0,0.55)'], [0.35, 'rgba(0,0,0,0.12)'], [0.7, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,230,0.25)']]);
    g.fillRect(0, 0, w, h);
  }, 3],
};

function meshGeometry(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function foldGeometry(halfCols, rows) {
  const pos = []; const uv = []; const idx = [];
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const half = Math.max(0.004, 0.44 * (v < 0.2 ? 0.9 + v * 0.5 : Math.pow(1 - (v - 0.2) / 0.8, 0.68)));
      for (let c = 0; c <= halfCols; c++) {
        const k = c / halfCols;
        pos.push(side * k * half, v, (1 - k) * half * 0.2 + v * v * 0.16 + k * k * half * 0.1);
        uv.push(0.5 + side * k * 0.5, v);
      }
    }
    const n = halfCols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < halfCols; c++) {
        const a = base + r * n + c; const b = a + 1; const d = a + n; const e = d + 1;
        if (side > 0) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e);
      }
    }
  }
  return meshGeometry(pos, uv, idx);
}

function marigoldGeometry(layers, seg, rad) {
  const pos = []; const uv = []; const idx = [];
  for (let l = 0; l < layers; l++) {
    const t = l / (layers - 1);
    const R = Math.cos(t * 1.5) * (1 - t * 0.1); const H = Math.sin(t * 1.5) * 0.95;
    const base = pos.length / 3;
    for (let r = 0; r <= rad; r++) {
      const k = r / rad;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * TAU;
        const ruffle = Math.sin(a * 9 + l * 1.7) * 0.55 + Math.sin(a * 16 + l * 2.9) * 0.3 + Math.sin(a * 23 + l * 0.7) * 0.15;
        const rr = R * (0.12 + 0.88 * k) * (1 + ruffle * 0.16 * k);
        pos.push(Math.cos(a + l * 0.9) * rr, H + 0.18 * (1 - k) * (1 - t * 0.5) + ruffle * 0.09 * k - 0.16 * k * k * (1 - t * 0.6), Math.sin(a + l * 0.9) * rr);
        uv.push(s / seg, k);
      }
    }
    const n = seg + 1;
    for (let r = 0; r < rad; r++) {
      for (let s = 0; s < seg; s++) {
        const a = base + r * n + s; const b = a + n; const c = a + 1; const d = b + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  return meshGeometry(pos, uv, idx);
}

function orchidGeometry(seg, rad) {
  const pos = [0, 0.05, 0]; const uv = [0.5, 0]; const idx = [];
  for (let r = 1; r <= rad; r++) {
    const k = r / rad;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * TAU;
      const lobe = Math.pow(Math.abs(Math.cos(a * 2.5)), 0.6);
      const lip = Math.exp(-Math.pow((a - Math.PI * 1.5) / 0.5, 2)) * 0.35;
      const rr = k * (0.32 + 0.68 * lobe + lip);
      pos.push(Math.cos(a) * rr, 0.05 + k * k * 0.22 + lip * k * 0.25, Math.sin(a) * rr);
      uv.push(s / seg, k);
    }
  }
  for (let s = 0; s < seg; s++) idx.push(0, 1 + ((s + 1) % seg), 1 + s);
  for (let r = 1; r < rad; r++) {
    for (let s = 0; s < seg; s++) {
      const a = 1 + (r - 1) * seg + s; const b = 1 + (r - 1) * seg + ((s + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  return meshGeometry(pos, uv, idx);
}

function candleGeometry(seg) {
  const pts = [[0.05, 0], [0.049, 0.42], [0.054, 0.49], [0.05, 0.522], [0.034, 0.528], [0.014, 0.516], [0, 0.512]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, seg);
  const p = g.attributes.position;
  const drips = [[0.4, 0.22], [2.3, 0.33], [3.6, 0.12], [5.1, 0.27]];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); const melt = Math.max(0, (y - 0.4) / 0.13);
    const a = Math.atan2(p.getZ(i), p.getX(i));
    let drip = 0;
    for (const [da, len] of drips) {
      const d = Math.atan2(Math.sin(a - da), Math.cos(a - da));
      drip += Math.exp(-d * d * 40) * THREE.MathUtils.smoothstep(y, 0.5 - len, 0.5 - len + 0.08) * (y < 0.5 ? 1 : 0);
    }
    const k = 1 + 0.16 * Math.sin(a * 2 + 1) * melt + drip * 0.14;
    p.setXYZ(i, p.getX(i) * k, y + 0.014 * Math.sin(a + 0.5) * melt, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

function budGeometry(seg) {
  return new THREE.LatheGeometry([[0, 0], [0.3, 0.25], [0.38, 0.8], [0.24, 1.4], [0, 1.75]].map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

const STICK = 0.6;
const geoCache = {};
const GEO = {
  fold: (hero) => (hero ? foldGeometry(5, 12) : foldGeometry(2, 3)),
  marigold: (hero) => (hero ? marigoldGeometry(8, 30, 2) : marigoldGeometry(3, 10, 1)),
  orchid: () => orchidGeometry(40, 3),
  raftSide: (hero) => new THREE.CylinderGeometry(1, 0.95, 0.4, hero ? 56 : 20, 1, true).translate(0, 0.08, 0),
  raftTop: (hero) => new THREE.CircleGeometry(1, hero ? 56 : 20).rotateX(-Math.PI / 2).translate(0, 0.28, 0),
  candle: (hero) => candleGeometry(hero ? 28 : 6),
  bud: (hero) => budGeometry(hero ? 8 : 5),
  stick: () => new THREE.CylinderGeometry(0.006, 0.007, STICK, 5).translate(0, STICK / 2, 0),
  wick: () => new THREE.CylinderGeometry(0.005, 0.005, 0.03, 4).translate(0, 0.015, 0),
  pin: () => new THREE.OctahedronGeometry(1, 0),
  flame: () => new THREE.PlaneGeometry(0.5, 0.62).translate(0, 0.19, 0),
  ember: () => new THREE.PlaneGeometry(0.11, 0.11),
  decal: () => new THREE.PlaneGeometry(2, 2),
};
function geometry(name, hero) {
  const key = `${name}:${hero ? 'hero' : 'fleet'}`;
  return geoCache[key] || (geoCache[key] = GEO[name](hero));
}

const _m = () => new THREE.Matrix4();
function place({ turn = 0, at = [0, 0, 0], lean = 0, roll = 0, twist = 0, scale = 1 }) {
  return _m().makeRotationY(turn)
    .multiply(_m().makeTranslation(at[0], at[1], at[2]))
    .multiply(_m().makeRotationX(lean)).multiply(_m().makeRotationZ(roll)).multiply(_m().makeRotationY(twist))
    .multiply(_m().makeScale(scale, scale, scale));
}

const LEAF = {
  kind: 'surface', map: 'leaf', roughMap: 'leafRough', roughness: 0.66, side: THREE.DoubleSide, trans: 0.8, spec: 0.5, env: 0.3, boost: 1.32,
  host: { roughness: 0.4, metalness: 0.78, env: 2.2, trans: 0, spec: 0.8, boost: 1.2 },
};
const GOLD_TONES = [[1, 1, 1], [1.05, 0.97, 0.84], [1.04, 0.9, 0.82], [1, 1.02, 0.98], [0.94, 0.9, 0.8]];

const partsCache = {};
const smokeFrom = new THREE.Vector3();
export function krathongParts(detail = 'hero') {
  if (partsCache[detail]) return partsCache[detail];
  const hero = detail === 'hero';
  const rand = rng(20251105);
  const jit = (amount) => (rand() - 0.5) * amount;
  const parts = [];
  const add = (name, geo, slot, material, matrices, extra = {}) => {
    if (!hero && extra.heroOnly) return;
    parts.push({ name, slot, material, matrices, geometry: geometry(geo, hero), tints: new Float32Array(matrices.length * 3).fill(1), ...extra });
  };
  const leafTints = (n) => {
    const t = new Float32Array(n * 3); const h = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = 0.84 + rand() * 0.28; const warm = jit(0.12);
      t.set([v * (1 + warm), v, v * (1 - warm * 0.6)], i * 3);
      const tone = GOLD_TONES[Math.floor(rand() * GOLD_TONES.length)]; const hv = 0.9 + rand() * 0.18;
      h.set([tone[0] * hv, tone[1] * hv, tone[2] * hv], i * 3);
    }
    return { tints: t, hostTints: h };
  };
  const curlSwayPairs = (n) => Float32Array.from({ length: n * 2 }, (_, i) => (i % 2 ? jit(1.4) : -0.5 + rand() * 1.3));
  const tier = ({ count, r, y, lean, scale, offset }) => Array.from({ length: count }, (_, i) => place({
    turn: offset + (i / count) * TAU + jit(0.04), at: [0, y + jit(0.012), -(r + (i % 2) * 0.02)], lean: -(lean + (i % 2) * 0.05 + jit(0.08)), roll: jit(0.07), twist: jit(0.1), scale: scale * (0.95 + rand() * 0.1),
  }));

  add('decal', 'decal', 'fixed', { kind: 'decal' }, [_m()]);
  add('raftSide', 'raftSide', 'base', { kind: 'surface', map: 'band', roughness: 0.9, env: 0.12, boost: 1.25, host: { roughness: 0.2, env: 1.2, boost: 1.1 } }, [_m()], { procedural: true });
  add('raftTop', 'raftTop', 'fixed', { kind: 'surface', map: 'trunkTop', roughness: 0.95, env: 0.05 }, [_m()], { color: '#8E9A72', hostColor: '#4A2E1C', procedural: true });

  const outer = tier({ count: 20, r: 0.9, y: 0.2, lean: 0.86, scale: 0.56, offset: 0 });
  const middle = tier({ count: 16, r: 0.74, y: 0.27, lean: 0.6, scale: 0.5, offset: 0.19 });
  const crown = tier({ count: 12, r: 0.57, y: 0.31, lean: 0.34, scale: 0.42, offset: 0.4 });
  const outerCurlSway = curlSwayPairs(outer.length); const middleCurlSway = curlSwayPairs(middle.length); const crownCurlSway = curlSwayPairs(crown.length);
  add('foldsOuter', 'fold', 'outerPetal', LEAF, [...outer, ...crown], { ...leafTints(outer.length + crown.length), curlSway: Float32Array.from([...outerCurlSway, ...crownCurlSway]), procedural: true });
  add('foldsInner', 'fold', 'innerPetal', LEAF, middle, { ...leafTints(middle.length), curlSway: middleCurlSway, procedural: true });

  const blooms = [];
  for (let i = 0; i < 7; i++) blooms.push(place({ turn: (i / 7) * TAU + 0.3 + jit(0.18), at: [0, 0.31 + rand() * 0.03, -(0.28 + rand() * 0.035)], lean: -(0.3 + rand() * 0.22), twist: rand() * TAU, scale: 0.16 + rand() * 0.025 }));
  for (let i = 0; i < 4; i++) blooms.push(place({ turn: (i / 4) * TAU + 0.9 + jit(0.3), at: [0, 0.37 + rand() * 0.02, -(0.14 + rand() * 0.02)], lean: -(0.12 + rand() * 0.15), twist: rand() * TAU, scale: 0.115 + rand() * 0.015 }));
  const bloomTints = new Float32Array(blooms.length * 3);
  for (let i = 0; i < blooms.length; i++) { const v = 0.78 + rand() * 0.34; const warm = jit(0.12); bloomTints.set([v, v * (1 - warm), v * (1 - warm * 2)], i * 3); }
  add('marigolds', 'marigold', 'flower', { kind: 'surface', map: 'marigold', roughness: 0.95, side: THREE.DoubleSide, trans: 0.6, spec: 0.15, env: 0.04, boost: 1.3, host: { roughness: 0.8, env: 0.2, boost: 1 } }, blooms, { tints: bloomTints, procedural: true });

  const orchids = [0.75, 2.85, 4.95].map((turn) => place({ turn: turn + jit(0.2), at: [0, 0.43 + rand() * 0.02, -(0.42 + rand() * 0.03)], lean: -(0.45 + rand() * 0.2), roll: jit(0.3), twist: rand() * TAU, scale: 0.13 + rand() * 0.015 }));
  add('orchids', 'orchid', 'flower', { kind: 'surface', roughness: 0.55, side: THREE.DoubleSide, trans: 0.9, spec: 0.35, pale: 0.42, env: 0.1, boost: 1.1 }, orchids, { procedural: true, heroOnly: true });

  const buds = [];
  for (const spray of [0.9, 3.6, 5.2]) {
    for (let i = 0; i < 3; i++) buds.push(place({ turn: spray + (i - 1) * 0.13 + jit(0.05), at: [0, 0.37 + rand() * 0.03, -(0.4 + rand() * 0.04)], lean: -(0.75 + rand() * 0.3), roll: (i - 1) * 0.35 + jit(0.2), scale: 0.042 + rand() * 0.01 }));
  }
  add('buds', 'bud', 'fixed', { kind: 'surface', roughness: 0.75, side: THREE.DoubleSide, trans: 0.35, env: 0.15, boost: 1 }, buds, { color: '#EFE9DA', procedural: true, heroOnly: true });

  add('candle', 'candle', 'fixed', { kind: 'surface', roughness: 0.42, side: THREE.DoubleSide, trans: 0.9, spec: 0.5, env: 0.3, boost: 1 }, [place({ at: [0, FLAME_Y - 0.525, 0], twist: 0.7 })], { color: '#F4EAD2' });
  add('wick', 'wick', 'fixed', { kind: 'surface', roughness: 1, boost: 1 }, [place({ at: [0, FLAME_Y - 0.012, 0] })], { color: '#1B1512', heroOnly: true });

  const sticks = Array.from({ length: 3 }, (_, i) => place({ turn: 2.2 + i * 0.75 + jit(0.3), at: [0, 0.3, -0.09], lean: -(0.17 + rand() * 0.1), roll: jit(0.12) }));
  add('incense', 'stick', 'fixed', { kind: 'surface', roughness: 0.95, boost: 1 }, sticks, { color: '#7A3F2B', heroOnly: true });
  const tips = sticks.map((m) => new THREE.Vector3(0, STICK, 0).applyMatrix4(m));
  add('embers', 'ember', 'fixed', { kind: 'ember' }, tips.map((p) => _m().makeTranslation(p.x, p.y, p.z)), { heroOnly: true });

  const allCurlSway = [...outerCurlSway, ...middleCurlSway, ...crownCurlSway];
  const pins = [...outer, ...middle, ...crown].map((m, i) => {
    const p = new THREE.Vector3(allCurlSway[i * 2 + 1] * 0.08, 1, 0.16 + allCurlSway[i * 2] * 0.22).applyMatrix4(m);
    return place({ at: [p.x, p.y, p.z], scale: 0.012 });
  });
  add('pins', 'pin', 'fixed', { kind: 'surface', roughness: 0.3, metalness: 1, env: 1.6, boost: 1 }, pins, { color: '#D4B477', heroOnly: true });

  add('flame', 'flame', 'fixed', { kind: 'flame' }, [_m().makeTranslation(0, FLAME_Y, 0)]);

  smokeFrom.set(0, 0, 0);
  for (const p of tips) smokeFrom.addScaledVector(p, 1 / tips.length);
  return (partsCache[detail] = parts);
}

function surfaceMaterial(def, ctx) {
  const p = { ...def, ...(ctx.isHost ? def.host : null) };
  const m = new THREE.MeshStandardMaterial({
    map: texture(p.map), roughnessMap: texture(p.roughMap), roughness: p.roughness, metalness: p.metalness || 0, side: p.side || THREE.FrontSide, envMap: ctx.envMap, envMapIntensity: p.env ?? 0.2,
  });
  const u = { uCandle: ctx.uCandle, uTrans: { value: p.trans || 0 }, uSpec: { value: p.spec || 0 }, uPale: { value: p.pale || 0 }, uLift: { value: 0 }, uBoost: { value: p.boost || 1.2 } };
  m.userData.uniforms = u;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCandle;\nattribute vec2 aCurlSway;\nvarying vec2 vCandle;\nvarying vec3 vCandleV;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        float kv = uv.y; float kk = abs(uv.x - 0.5) * 2.0; float curl = aCurlSway.x; float sway = aCurlSway.y;
        transformed.z += curl * kv * kv * 0.22 + curl * kk * kk * kv * 0.05;
        transformed.x += sway * kv * kv * 0.08;
        vec3 kTo = aCandle.xyz - transformed;
        float kLen = max(length(kTo), 1e-4);
        float kDist = kLen * aCandle.w;
        vec3 kDir = kTo / kLen;
        vCandle = vec2(dot(normalize(objectNormal), kDir), 1.0 / (1.0 + kDist * kDist * 5.0));
        #ifdef USE_INSTANCING
          kDir = mat3(instanceMatrix) * kDir;
        #endif
        vCandleV = normalize(mat3(modelViewMatrix) * kDir);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCandle;\nvarying vec3 vCandleV;\nuniform vec3 uCandle;\nuniform float uTrans;\nuniform float uSpec;\nuniform float uPale;\nuniform float uLift;\nuniform float uBoost;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(min(diffuseColor.rgb * uBoost, vec3(1.0)), vec3(1.0), uPale);')
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        float candleFacing = gl_FrontFacing ? vCandle.x : -vCandle.x;
        vec3 candleLight = uCandle * vCandle.y;
        totalEmissiveRadiance += diffuseColor.rgb * candleLight * clamp(candleFacing * 0.7 + 0.3, 0.0, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * candleLight * clamp(-candleFacing, 0.0, 1.0) * uTrans * 1.8;
        vec3 candleDir = normalize(vCandleV);
        vec3 candleHalf = normalize(candleDir + normalize(vViewPosition));
        float candleGloss = 1.0 - roughnessFactor;
        totalEmissiveRadiance += candleLight * pow(max(dot(normal, candleHalf), 0.0), 6.0 + 58.0 * candleGloss) * step(0.0, dot(normal, candleDir)) * uSpec * candleGloss;
        float candleRim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += diffuseColor.rgb * uLift * (0.4 + candleRim * candleRim);`);
  };
  m.customProgramCacheKey = () => 'krathong-surface';
  return m;
}

const BILLBOARD_VERT = /* glsl */`
  uniform float uFar;
  varying vec2 vUv; varying float vSeed;
  void main() {
    vUv = uv;
    vSeed = float(gl_InstanceID) * 7.31;
    mat4 m = modelMatrix * instanceMatrix;
    vec4 c = viewMatrix * (m * vec4(0.0, 0.0, 0.0, 1.0));
    float s = max(length(m[1].xyz), -c.z * uFar * step(1e-4, length(m[1].xyz)));
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    c.xyz += normalize(cross(up, vec3(0.0, 0.0, 1.0))) * position.x * s + up * position.y * s;
    gl_Position = projectionMatrix * c;
  }`;
const ADDITIVE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false };

function flameMaterial(ctx) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ctx.uTime, uGlow: ctx.uGlow, uFlash: ctx.uFlash, uOpacity: ctx.uOpacity, uFar: ctx.uFar },
    ...ADDITIVE,
    vertexShader: BILLBOARD_VERT,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uGlow; uniform float uFlash; uniform float uOpacity;
      varying vec2 vUv; varying float vSeed;
      void main() {
        vec2 p = vec2((vUv.x - 0.5) * 0.5, vUv.y * 0.62 - 0.12);
        float breathe = 1.0 + 0.05 * sin(uTime * 6.1 + vSeed) + 0.03 * sin(uTime * 9.7 + vSeed * 2.0);
        float y = p.y / (0.2 * breathe);
        float gust = sin(uTime * 1.3 + vSeed) * 0.6 + sin(uTime * 2.9 + vSeed * 0.7) * 0.4;
        float x = p.x - (gust * 0.012 + sin(uTime * 3.1 + vSeed) * 0.008 + sin(uTime * 7.3 + vSeed * 1.7) * 0.004) * y * y;
        float yc = clamp(y, 0.0, 1.0);
        float d = abs(x) / (0.083 * pow(yc, 0.5) * pow(1.0 - yc, 0.75) + 0.002);
        float inside = step(0.0, y) * step(y, 1.0);
        float body = smoothstep(1.0, 0.3, d) * inside;
        float core = smoothstep(0.75, 0.0, d) * smoothstep(1.0, 0.12, y) * inside;
        float foot = smoothstep(0.24, 0.0, y) * inside;
        vec3 col = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.72, 0.26), smoothstep(0.0, 0.7, core));
        col = mix(col, vec3(1.0, 0.95, 0.8), core * core);
        col = mix(col, vec3(0.18, 0.36, 1.0), foot * 0.6);
        vec3 rgb = col * body * (1.0 - foot * 0.5) * (1.3 + core * 1.7);
        vec2 g = vec2(p.x, p.y - 0.09);
        float edge = (1.0 - smoothstep(0.17, 0.25, abs(p.x))) * (1.0 - smoothstep(0.38, 0.5, p.y)) * smoothstep(-0.12, -0.04, p.y);
        rgb += vec3(1.0, 0.56, 0.22) * exp(-dot(g, g) * 60.0) * uGlow * edge * (1.0 + uFlash * 2.0);
        gl_FragColor = vec4(rgb * uOpacity * breathe, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function emberMaterial(ctx) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ctx.uTime, uOpacity: ctx.uOpacity, uFar: ctx.uFar },
    ...ADDITIVE,
    vertexShader: BILLBOARD_VERT,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uOpacity; varying vec2 vUv; varying float vSeed;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float pulse = 0.75 + 0.25 * sin(uTime * 1.9 + vSeed);
        vec3 rgb = vec3(1.0, 0.3, 0.07) * (exp(-r * r * 9.0) * 0.5 + exp(-r * r * 70.0) * 1.6) * pulse * (1.0 - smoothstep(0.7, 1.0, r));
        gl_FragColor = vec4(rgb * uOpacity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function decalMaterial(ctx) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ctx.uTime, uNormal: { value: waterNormalTexture() }, uCandle: ctx.uCandle, uOpacity: ctx.uOpacity, uReach: ctx.uReach },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    depthTest: false, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vQ; varying vec2 vXZ; varying float vMirror;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec3 c = m[3].xyz;
        float sc = length(m[0].xyz);
        vec2 toCam = cameraPosition.xz - c.xz;
        float dist = max(length(toCam), 1e-3);
        toCam /= dist;
        vQ = vec2(position.x * 1.9, mix(-1.9, 4.4, position.y * 0.5 + 0.5));
        vXZ = c.xz + (vec2(-toCam.y, toCam.x) * vQ.x + toCam * vQ.y) * sc;
        float flameY = ${FLAME_Y.toFixed(3)} * sc;
        vMirror = clamp(dist * flameY / (flameY + max(cameraPosition.y - c.y, 0.1)) / max(sc, 1e-4), 1.2, 3.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(vXZ.x, c.y + 0.02, vXZ.y, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform sampler2D uNormal; uniform vec3 uCandle; uniform float uOpacity; uniform float uReach;
      varying vec2 vQ; varying vec2 vXZ; varying float vMirror;
      void main() {
        float r = length(vQ);
        float shadow = (1.0 - smoothstep(0.8, 1.6, r)) * 0.5 + (1.0 - smoothstep(0.0, 1.05, r)) * 0.2;
        vec2 w = (texture2D(uNormal, vec2(vQ.x * 0.25, vQ.y * 2.4) + vXZ * 0.07 + uTime * vec2(0.012, -0.05)).xy * 2.0 - 1.0) * 3.0;
        float along = vQ.y - vMirror;
        float ahead = max(along, 0.0);
        float across = vQ.x + w.x * 0.03 * (1.0 + vQ.y);
        float streak = exp(-across * across * 36.0 / (1.0 + ahead * 0.4)) * smoothstep(-0.35, 0.0, along) * exp(-ahead * 1.25) * (1.0 - smoothstep(uReach * 0.6, uReach, vQ.y));
        float dashes = mix(1.0, smoothstep(-0.05, 0.4, w.y), smoothstep(0.0, 0.35, ahead));
        float pool = exp(-r * r * 1.3) * 0.05;
        vec3 warm = uCandle * (streak * dashes * 0.65 + pool);
        gl_FragColor = vec4(warm * uOpacity, shadow * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const MATERIAL = { surface: surfaceMaterial, flame: (def, ctx) => flameMaterial(ctx), ember: (def, ctx) => emberMaterial(ctx), decal: (def, ctx) => decalMaterial(ctx) };

const _inv = new THREE.Matrix4(); const _v = new THREE.Vector3(); const _col = new THREE.Color(); const _tmp = new THREE.Matrix4();

export function partContext({ isHost = false, glow = 0.35, far = 0, reach = 4.4, envMap = null, reducedMotion = prefersReducedMotion() } = {}) {
  return {
    isHost, envMap, uReach: { value: reach }, uTime: { value: 0 }, uCandle: { value: CANDLE_RGB.clone() }, uGlow: { value: glow }, uFlash: { value: 0 }, uOpacity: { value: 1 }, uFar: { value: far },
    tick(t, gain = 1.5, flash = 0) {
      const time = reducedMotion ? 0 : t;
      this.uTime.value = time;
      this.uFlash.value = flash;
      this.uCandle.value.copy(CANDLE_RGB).multiplyScalar(gain * (1 + 0.04 * Math.sin(time * 6.1) + 0.025 * Math.sin(time * 9.7)) * (1 + flash * 1.5));
    },
  };
}

export function instanceParts(parts, copies, ctx) {
  return parts.map((part) => {
    const n = part.matrices.length;
    const geo = new THREE.BufferGeometry();
    geo.setIndex(part.geometry.index);
    for (const k in part.geometry.attributes) geo.setAttribute(k, part.geometry.attributes[k]);
    if (part.material.kind === 'surface') {
      const cand = new Float32Array(n * copies * 4);
      for (let i = 0; i < n; i++) {
        _v.copy(FLAME).applyMatrix4(_inv.copy(part.matrices[i]).invert());
        const s = Math.hypot(part.matrices[i].elements[0], part.matrices[i].elements[1], part.matrices[i].elements[2]);
        for (let c = 0; c < copies; c++) cand.set([_v.x, _v.y, _v.z, s], (c * n + i) * 4);
      }
      geo.setAttribute('aCandle', new THREE.InstancedBufferAttribute(cand, 4));
      const curlSway = new Float32Array(n * copies * 2);
      if (part.curlSway) for (let c = 0; c < copies; c++) curlSway.set(part.curlSway, c * n * 2);
      geo.setAttribute('aCurlSway', new THREE.InstancedBufferAttribute(curlSway, 2));
    }
    const mesh = new THREE.InstancedMesh(geo, MATERIAL[part.material.kind](part.material, ctx), n * copies);
    mesh.name = part.name;
    mesh.frustumCulled = false;
    if (part.material.kind === 'decal') mesh.renderOrder = -1;
    if (part.material.kind === 'surface') { mesh.setColorAt(0, _col.set(0xffffff)); mesh.instanceColor.array.fill(1); }
    return { part, mesh, n };
  });
}

export function paintParts(entries, copy, colors, isHost = false) {
  for (const { part, mesh, n } of entries) {
    if (!mesh.instanceColor) continue;
    const tints = (isHost && part.hostTints) || part.tints;
    _col.set(part.slot === 'fixed' ? (isHost && part.hostColor) || part.color : colors[part.slot]);
    const a = mesh.instanceColor.array; const o = copy * n * 3;
    for (let i = 0; i < n; i++) { a[o + i * 3] = _col.r * tints[i * 3]; a[o + i * 3 + 1] = _col.g * tints[i * 3 + 1]; a[o + i * 3 + 2] = _col.b * tints[i * 3 + 2]; }
    mesh.instanceColor.needsUpdate = true;
  }
}

export function placeParts(entries, copy, world) {
  for (const { part, mesh, n } of entries) {
    for (let i = 0; i < n; i++) mesh.setMatrixAt(copy * n + i, world ? _tmp.multiplyMatrices(world, part.matrices[i]) : part.matrices[i]);
  }
}

/* ------------------------------------------------------------------ */
/* Optional GLB model                                                  */
/* ------------------------------------------------------------------ */
let glbTemplate = null;
let glbChecked = false;

/** Try /assets/models/krathong.glb once. Falls back to the procedural model. */
export async function preloadKrathongModel(url = '/assets/models/krathong.glb') {
  if (glbChecked) return !!glbTemplate;
  glbChecked = true;
  try {
    if (!(await assetFlags()).model) return false;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    glbTemplate = gltf.scene;
    // normalise size: fit radius ~1
    const box = new THREE.Box3().setFromObject(glbTemplate);
    const size = box.getSize(new THREE.Vector3());
    const s = 2 / Math.max(size.x, size.z);
    glbTemplate.scale.setScalar(s);
    glbTemplate.position.y = -box.min.y * s;
    return true;
  } catch (e) {
    console.warn('krathong.glb not loaded, using procedural model', e);
    glbTemplate = null;
    return false;
  }
}

function slotFor(name = '') {
  const n = name.toLowerCase();
  if (n.includes('inner')) return 'innerPetal';
  if (n.includes('outer')) return 'outerPetal';
  if (n.includes('flower')) return 'flower';
  if (n.includes('base')) return 'base';
  return null;
}

/* ------------------------------------------------------------------ */
/* Sign (wish handwriting) texture                                     */
/* ------------------------------------------------------------------ */

/** Builds a glowing sign: ink is recoloured to warm light on a soft dark card. */
export function makeSignTexture(image, { text = '', subText = '' } = {}) {
  const W = 512; const H = 356;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  // card
  const pad = 14;
  g.save();
  const r = 26;
  g.beginPath();
  g.roundRect ? g.roundRect(pad, pad, W - pad * 2, H - pad * 2, r) : g.rect(pad, pad, W - pad * 2, H - pad * 2);
  g.fillStyle = 'rgba(9,14,25,0.6)'; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(212,180,119,0.55)'; g.stroke();
  g.restore();
  const inner = { x: pad + 16, y: pad + 12, w: W - (pad + 16) * 2, h: H - (pad + 12) * 2 };
  if (image) {
    const tmp = document.createElement('canvas');
    tmp.width = inner.w; tmp.height = inner.h;
    const tg = tmp.getContext('2d');
    const iw = image.naturalWidth || image.width; const ih = image.naturalHeight || image.height;
    const s = Math.min(inner.w / iw, inner.h / ih);
    const dw = iw * s; const dh = ih * s;
    tg.drawImage(image, (inner.w - dw) / 2, (inner.h - dh) / 2, dw, dh);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = '#F5F0E6';
    tg.fillRect(0, 0, inner.w, inner.h);
    g.drawImage(tmp, inner.x, inner.y);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (!image && text) {
    const MAIN = '600 64px "Trirong", "Shippori Mincho", serif';
    const SUB = '500 40px "Shippori Mincho", "Trirong", serif';
    const write = () => {
      g.clearRect(inner.x, inner.y, inner.w, inner.h);
      g.fillStyle = 'rgba(9,14,25,0.6)'; g.fillRect(inner.x, inner.y, inner.w, inner.h);
      g.save();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#F5F0E6';
      g.font = MAIN;
      g.fillText(text, W / 2, subText ? H / 2 - 30 : H / 2, W - 60);
      if (subText) { g.font = SUB; g.fillText(subText, W / 2, H / 2 + 44, W - 60); }
      g.restore();
      tex.needsUpdate = true;
    };
    write();
    // the page's webfonts may still be loading: draw again once they are in (the fallback stays if they never come)
    document.fonts?.load && Promise.all([document.fonts.load(MAIN, text), subText ? document.fonts.load(SUB, subText) : null]).then(write, () => {});
  }
  return tex;
}

/* ------------------------------------------------------------------ */
/* Krathong factory                                                    */
/* ------------------------------------------------------------------ */

export function createKrathong(opts = {}) {
  const isHost = !!opts.isHost;
  const colors = { ...(isHost ? HOST_COLORS : DEFAULT_COLORS), ...(opts.colors || {}) };
  const group = new THREE.Group();
  group.name = 'krathong';
  const body = new THREE.Group();
  group.add(body);
  const disposables = [];
  const glbMaterials = {};

  const ctx = partContext({ isHost, glow: opts.glow ?? 0.35, envMap: opts.envMap || null, reach: opts.reach ?? 4.4 });
  let parts = krathongParts(opts.detail || 'hero');
  if (glbTemplate) {
    parts = parts.filter((p) => !p.procedural);
    const model = glbTemplate.clone(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      const slot = slotFor(o.material?.name) || slotFor(o.name);
      if (!slot) return;
      o.material = new THREE.MeshStandardMaterial({ color: colors[slot], roughness: 0.7, side: THREE.DoubleSide });
      (glbMaterials[slot] = glbMaterials[slot] || []).push(o.material);
      disposables.push(o.material);
    });
    body.add(model);
  }
  const entries = instanceParts(parts, 1, ctx);
  placeParts(entries, 0, null);
  paintParts(entries, 0, colors, isHost);
  for (const { mesh } of entries) { body.add(mesh); disposables.push(mesh.geometry, mesh.material); }

  const flameAnchor = new THREE.Object3D();
  flameAnchor.position.copy(FLAME);
  body.add(flameAnchor);

  const smokeCount = opts.smoke ?? 10;
  if (smokeCount > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(smokeCount * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: smokeCount * 2 }, (_, i) => (i % 2 ? Math.random() : (i / 2) / smokeCount)), 2));
    const sm = new THREE.ShaderMaterial({
      uniforms: { uTime: ctx.uTime, uOpacity: ctx.uOpacity, uOrigin: { value: smokeFrom }, uSize: { value: 55 * Math.min(window.devicePixelRatio || 1, 2) } },
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute vec2 aSeed; uniform float uTime; uniform float uSize; uniform vec3 uOrigin; varying float vA;
        void main(){ float k = fract(uTime * 0.14 + aSeed.x);
          vec3 p = uOrigin + vec3(sin(uTime * 0.5 + aSeed.y * 6.0 + k * 3.0) * 0.14 * k, k * 1.15, cos(uTime * 0.4 + aSeed.y * 4.0 + k * 2.5) * 0.1 * k);
          vA = sin(3.14159 * k) * (1.0 - k);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uSize * (0.4 + k) / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform float uOpacity; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.78, 0.8, 0.84), smoothstep(0.5, 0.0, d) * vA * 0.13 * uOpacity); }`,
    });
    const smoke = new THREE.Points(geo, sm);
    smoke.frustumCulled = false;
    disposables.push(geo, sm);
    body.add(smoke);
  }

  // wish sign (billboard sprite)
  const signM = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 1 });
  disposables.push(signM);
  const sign = new THREE.Sprite(signM);
  sign.scale.set(1.45, 1.01, 1);
  sign.position.y = KRATHONG_TOP + 0.8;
  sign.renderOrder = 10;
  group.add(sign);

  function setSign(image, textOpts) {
    if (signM.map) signM.map.dispose();
    signM.map = makeSignTexture(image, textOpts);
    signM.needsUpdate = true;
    sign.visible = true;
  }
  if (opts.sign !== false && (opts.signImage || opts.signText)) setSign(opts.signImage, { text: opts.signText, subText: opts.signSubText });
  else sign.visible = false;

  function setColors(next) {
    Object.assign(colors, next);
    paintParts(entries, 0, colors, isHost);
    for (const [slot, list] of Object.entries(glbMaterials)) for (const m of list) m.color.set(colors[slot]);
  }

  let flash = 0; let lifted = null; let pulse = 0;
  function update(time, dt) {
    if (flash > 0) flash = Math.max(0, flash - dt * 0.6);
    ctx.tick(time, 1.5, flash);
    pulse = Math.max(0, pulse - dt * 1.1);
    for (const { part, mesh } of entries) {
      const u = mesh.material.userData.uniforms;
      if (!u) continue;
      const target = part.slot === lifted ? 0.25 + pulse : 0;
      u.uLift.value += (target - u.uLift.value) * Math.min(1, dt * 8);
    }
  }
  update(0, 0);

  function setOpacity(a) {
    ctx.uOpacity.value = a;
    for (const { mesh } of entries) {
      if (!mesh.material.isMeshStandardMaterial) continue;
      mesh.material.transparent = a < 1;
      mesh.material.opacity = a;
    }
  }

  function dispose() {
    if (signM.map) signM.map.dispose();
    for (const d of disposables) d.dispose?.();
  }

  return {
    group, body, sign, flameAnchor, light: null, colors,
    setColors, setSign, update, setOpacity, dispose,
    flash(v = 1) { flash = v; },
    highlight(slot) { lifted = slot || null; pulse = slot ? 1 : 0; },
  };
}
