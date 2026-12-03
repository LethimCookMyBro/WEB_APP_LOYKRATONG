// Static lighting is baked into vertex and instance attributes so the shaders stay cheap on integrated GPUs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOON_LIGHT_DIR } from './scene-env.js';

const SEED = 2569;
const ATLAS = 2048;
const CELL = {
  frond: [0, 0, 1024, 192], frondDry: [1024, 0, 1024, 192],
  banana: [0, 192, 1024, 256], person: [1024, 192, 128, 256],
  leafFine: [0, 448, 256, 256], leafHeart: [256, 448, 256, 256], leafFine2: [0, 704, 256, 256], leafBush: [256, 704, 256, 256],
  bamboo: [512, 448, 512, 512], shrub: [1024, 448, 256, 256], shrub2: [1280, 448, 256, 256],
  palmFar: [1536, 448, 256, 512], palmFar2: [1792, 448, 256, 512],
  treeFar: [0, 960, 512, 384], treeFar2: [512, 960, 512, 384], bambooFar: [1024, 960, 512, 512],
};
// hand or phone position in each person cell (px), where its candle or screen glows
const POSES = [
  { hand: [93, 92], light: 'candle' }, { hand: null }, { hand: [108, 234], light: 'candle' }, { hand: null },
  { hand: [82, 166], light: 'candle' }, { hand: null }, { hand: null }, { hand: [96, 70], light: 'phone' },
];

const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const rgb = (a, b, t) => `rgb(${Math.round(mix(a[0], b[0], t))},${Math.round(mix(a[1], b[1], t))},${Math.round(mix(a[2], b[2], t))})`;

const LEAF = { dark: [16, 30, 26], mid: [34, 56, 46], rim: [96, 124, 118] };

function canvas2d(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
const quadPts = (p0, c, p1, n = 8) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n; const s = 1 - t;
  return [s * s * p0[0] + 2 * s * t * c[0] + t * t * p1[0], s * s * p0[1] + 2 * s * t * c[1] + t * t * p1[1]];
});
function blade(g, pts, w0, w1) {
  const L = []; const R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = mix(w0, w1, i / (pts.length - 1)) / 2;
    L.push([pts[i][0] - (b[1] - a[1]) / d * w, pts[i][1] + (b[0] - a[0]) / d * w]);
    R.push([pts[i][0] + (b[1] - a[1]) / d * w, pts[i][1] - (b[0] - a[0]) / d * w]);
  }
  g.beginPath(); g.moveTo(L[0][0], L[0][1]);
  for (const p of L) g.lineTo(p[0], p[1]);
  for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath(); g.fill();
}

function paintFrond(g, spine, r, { reach, dry = false, sag = 0, density = 54 }) {
  const n = spine.length - 1;
  g.lineCap = 'round'; g.strokeStyle = dry ? '#4d4232' : '#33463a'; g.lineWidth = Math.max(1.5, reach * 0.07);
  g.beginPath(); spine.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  for (let i = 0; i < density; i++) {
    const t = 0.1 + 0.88 * (i + r() * 0.7) / density;
    const f = t * n; const k = Math.min(n - 1, Math.floor(f)); const a = spine[k]; const b = spine[k + 1];
    const p = [mix(a[0], b[0], f - k), mix(a[1], b[1], f - k)];
    const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const tx = (b[0] - a[0]) / dl; const ty = (b[1] - a[1]) / dl;
    for (const s of [-1, 1]) {
      if (r() < (dry ? 0.3 : 0.07)) continue;
      const len = reach * Math.pow(Math.sin(Math.PI * Math.min(0.96, 0.08 + t * 0.92)), 0.5) * (0.75 + r() * 0.32);
      const ang = (0.6 + r() * 0.28) * (dry ? 1.5 : 1) * s;
      const dx = tx * Math.cos(ang) - ty * Math.sin(ang); const dy = tx * Math.sin(ang) + ty * Math.cos(ang);
      const end = [p[0] + dx * len, p[1] + dy * len + sag * len * (dry ? 1.4 : 0.5)];
      const lit = clamp01(0.2 + r() * 0.4 + t * 0.2);
      const gr = g.createLinearGradient(p[0], p[1], end[0], end[1]);
      gr.addColorStop(0, dry ? '#3c3226' : rgb(LEAF.dark, LEAF.mid, lit * 0.6));
      gr.addColorStop(1, dry ? '#75644c' : rgb(LEAF.mid, LEAF.rim, lit));
      g.fillStyle = gr;
      blade(g, quadPts(p, [p[0] + dx * len * 0.5, p[1] + dy * len * 0.5], end, 6), Math.max(1.6, reach * 0.085), Math.max(0.8, reach * 0.016));
    }
  }
}

function paintBanana(g, [x, y, w, h], r) {
  const cy = y + h / 2; const hw = h / 2 - 8;
  const edge = (s) => Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return [x + 6 + t * (w - 12), cy + s * hw * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.42) * Math.min(1, t / 0.1)];
  });
  const top = edge(-1); const bot = edge(1);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#4a6248'); gr.addColorStop(0.45, '#263c29'); gr.addColorStop(0.55, '#213624'); gr.addColorStop(1, '#3b543d');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(top[0][0], cy);
  for (const p of top) g.lineTo(p[0], p[1]);
  for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(150,170,130,0.22)'; g.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) {
    const px = x + 20 + (i / 70) * (w - 40);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px, cy); g.lineTo(px + hw * 0.55, cy + s * hw); g.stroke(); }
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 18; i++) {
    const px = x + 60 + r() * (w - 140); const s = r() < 0.5 ? -1 : 1; const d = hw * (0.45 + r() * 0.5);
    g.lineWidth = 1.5 + r() * 3; g.beginPath(); g.moveTo(px + hw * 0.6, cy + s * (hw + 4)); g.lineTo(px + (hw - d) * 0.6, cy + s * (hw - d)); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#6c7a56'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 6, cy); g.lineTo(x + w - 10, cy); g.stroke();
}

function paintCluster(g, [x, y, s], r, kind) {
  const cx = x + s / 2; const cy = y + s / 2; const R = s * 0.46;
  const blobs = Array.from({ length: 7 }, () => [cx + (r() - 0.5) * s * 0.5, cy + (r() - 0.55) * s * 0.42, s * (0.13 + r() * 0.1)]);
  g.strokeStyle = '#1b231e'; g.lineCap = 'round';
  for (const b of blobs) { g.lineWidth = 2 + r() * 1.5; g.beginPath(); g.moveTo(cx + (r() - 0.5) * 20, y + s * 0.9); g.quadraticCurveTo(cx + (b[0] - cx) * 0.2, b[1] + s * 0.12, b[0], b[1]); g.stroke(); }
  const fine = kind !== 'heart';
  const n = fine ? (kind === 'bush' ? 520 : 380) : 110;
  for (let i = 0; i < n; i++) {
    const b = blobs[Math.floor(r() * blobs.length)];
    const a = r() * Math.PI * 2; const d = b[2] * Math.sqrt(r()) * 1.35;
    const px = b[0] + Math.cos(a) * d; const py = b[1] + Math.sin(a) * d * 0.85;
    const e = Math.hypot(px - cx, py - cy) / R;
    if (e > 1) continue;
    const lit = clamp01(0.25 + ((cx - px) * 0.45 + (cy - py)) / R * 0.4 + e * e * 0.35 + (r() - 0.5) * 0.4);
    g.fillStyle = rgb(LEAF.dark, LEAF.rim, lit * 0.85);
    g.save(); g.translate(px, py); g.rotate(r() * Math.PI * 2);
    if (fine) { g.beginPath(); g.ellipse(0, 0, kind === 'bush' ? 4.5 : 6, 2.6, 0, 0, Math.PI * 2); g.fill(); } else {
      g.beginPath(); g.moveTo(0, 9); g.bezierCurveTo(-11, 2, -8, -9, 0, -5); g.bezierCurveTo(8, -9, 11, 2, 0, 9); g.lineTo(0, 13); g.fill();
    }
    g.restore();
  }
}

function paintBamboo(g, [x, y, w, h], r) {
  const bx = x + w / 2; const by = y + h - 6;
  g.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const lean = (r() - 0.5) * 1.9;
    const len = h * (0.62 + r() * 0.34);
    const base = [bx + (r() - 0.5) * w * 0.12, by];
    const tip = [base[0] + Math.sin(lean) * w * 0.55, by - len * (0.75 + 0.25 * Math.cos(lean))];
    const ctrl = [base[0] + (tip[0] - base[0]) * 0.15, by - len * 0.65];
    const pts = quadPts(base, ctrl, tip, 16);
    g.strokeStyle = rgb([30, 44, 34], [70, 88, 70], r() * 0.6); g.lineWidth = 1.8 + r() * 1.6;
    g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    for (let k = 0; k < 32; k++) {
      const p = pts[5 + Math.floor(r() * 11)];
      const ang = (lean > 0 ? 0.3 : Math.PI - 0.3) + (r() - 0.5) * 2.2;
      const l = 16 + r() * 22;
      const end = [p[0] + Math.cos(ang) * l, p[1] + Math.sin(ang) * l * 0.6 + l * 0.45];
      g.fillStyle = rgb(LEAF.dark, LEAF.rim, clamp01(0.2 + r() * 0.5 + (by - p[1]) / h * 0.3));
      blade(g, quadPts(p, [p[0] + Math.cos(ang) * l * 0.5, p[1] + Math.sin(ang) * l * 0.3], end, 4), 4.5, 0.6);
    }
  }
}

function paintPalm(g, [x, y, w, h], r, lean) {
  const base = [x + w / 2 - lean * w * 0.25, y + h - 4];
  const crown = [x + w / 2 + lean * w * 0.22, y + h * 0.3];
  const ctrl = [base[0] + lean * w * 0.05, y + h * 0.62];
  g.strokeStyle = '#2b2a26'; g.lineCap = 'round';
  quadPts(base, ctrl, crown, 12).reduce((a, b, i) => { g.lineWidth = mix(11, 6, i / 12); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); return b; });
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + r() * 0.3;
    const up = Math.sin(a); const reach = w * (0.32 + r() * 0.1);
    const tip = [crown[0] + Math.cos(a) * reach * 1.25, crown[1] - up * reach * 0.45 + reach * 0.55];
    const mid = [crown[0] + Math.cos(a) * reach * 0.6, crown[1] - up * reach * 0.5 - reach * 0.15];
    paintFrond(g, quadPts(crown, mid, tip, 8), r, { reach: reach * 0.34, sag: 0.5, density: 26, dry: i % 7 === 3 });
  }
}

function paintPerson(g, [x, y, w, h], pose, r) {
  const [sc, q] = canvas2d(w, h);
  q.fillStyle = '#000'; q.strokeStyle = '#000'; q.lineCap = 'round'; q.lineJoin = 'round';
  const limb = (pts, wd) => { q.lineWidth = wd; q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.stroke(); };
  const head = (cx, cy, rr = 12, bun = false) => { q.beginPath(); q.arc(cx, cy, rr, 0, Math.PI * 2); q.fill(); q.beginPath(); q.arc(cx - 3, cy - 2, rr + 1, Math.PI * 0.6, Math.PI * 1.9); q.fill(); if (bun) { q.beginPath(); q.arc(cx - 11, cy - 6, 7, 0, Math.PI * 2); q.fill(); } };
  const torso = (pts) => { q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.closePath(); q.fill(); };
  const stand = (ox, s, skirt, arms) => {
    q.save(); q.translate(ox, h - 4); q.scale(s, s); q.translate(-64, -252);
    head(66, 28, 12, skirt);
    limb([[64, 40], [64, 50]], 10);
    torso([[54, 50], [76, 50], [77, 70], [74, 124], [57, 124], [55, 72]]);
    if (skirt) torso([[56, 112], [76, 112], [82, 236], [52, 236]]);
    limb([[62, 124], [61, 186], [62, 244]], 13); limb([[70, 124], [73, 186], [70, 244]], 12);
    limb([[62, 246], [74, 247]], 7); limb([[70, 246], [82, 247]], 7);
    arms();
    q.restore();
  };
  const P = [
    () => stand(64, 1, false, () => { limb([[70, 56], [74, 92], [92, 90]], 9); limb([[60, 58], [62, 96], [84, 96]], 9); q.fillRect(89, 80, 5, 11); }),
    () => {
      head(74, 116, 12, true); limb([[72, 128], [70, 136]], 10);
      torso([[60, 136], [80, 136], [80, 160], [74, 214], [54, 214], [58, 160]]);
      torso([[50, 200], [76, 196], [98, 232], [96, 248], [44, 248]]);
      limb([[76, 142], [84, 172], [86, 146]], 8); limb([[68, 144], [78, 176], [84, 148]], 8);
    },
    () => {
      head(98, 154, 12, false); limb([[92, 164], [86, 170]], 10);
      torso([[78, 160], [96, 170], [66, 222], [46, 214]]);
      limb([[50, 222], [86, 232], [88, 248]], 14); limb([[46, 220], [40, 246], [70, 248]], 13);
      limb([[88, 172], [100, 206], [108, 232]], 8); limb([[82, 176], [96, 210], [104, 234]], 8);
      q.beginPath(); q.ellipse(108, 238, 10, 4, 0, 0, Math.PI * 2); q.fill();
    },
    () => stand(64, 1, true, () => { limb([[70, 56], [72, 92], [80, 104]], 9); limb([[60, 58], [62, 96], [76, 104]], 9); }),
    () => stand(64, 0.64, false, () => { limb([[70, 56], [76, 88], [92, 84]], 10); limb([[60, 58], [64, 94], [86, 92]], 10); q.fillRect(88, 72, 6, 14); }),
    () => {
      head(70, 128, 12, r() < 0.5); limb([[68, 140], [66, 148]], 10);
      torso([[56, 148], [76, 148], [76, 170], [72, 214], [52, 214], [54, 170]]);
      limb([[56, 212], [88, 214]], 15); limb([[88, 214], [92, 252]], 12);
      limb([[72, 154], [80, 186], [88, 206]], 8);
    },
    () => { stand(46, 0.97, true, () => { limb([[70, 56], [74, 96], [84, 104]], 9); }); stand(84, 1.03, false, () => { limb([[60, 58], [56, 96], [48, 104]], 9); limb([[70, 56], [72, 96], [74, 120]], 9); }); },
    () => stand(60, 1, r() < 0.5, () => { limb([[70, 56], [84, 74], [96, 64]], 9); limb([[60, 58], [70, 88], [92, 74]], 9); q.fillRect(93, 56, 6, 16); }),
  ];
  P[pose]();
  const tint = (color) => { const [c, t] = canvas2d(w, h); t.drawImage(sc, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, w, h); return [c, t]; };
  const cloth = [[38, 34, 46], [46, 30, 34], [30, 38, 50], [44, 40, 30]][pose % 4];
  const [base] = tint(`rgb(${cloth.join(',')})`);
  g.drawImage(base, x, y);
  const rim = (color, dx, dy) => { const [c, t] = tint(color); t.globalCompositeOperation = 'destination-out'; t.drawImage(sc, dx, dy); g.drawImage(c, x, y); };
  rim('rgba(250,180,105,0.95)', -7, 0);
  rim('rgba(150,172,205,0.7)', 4, 5);
}

function paintAtlas() {
  const [c, g] = canvas2d(ATLAS, ATLAS);
  const r = mulberry(SEED);
  const inCell = ([x, y, w, h], paint) => { g.save(); g.beginPath(); g.rect(x + 2, y + 2, w - 4, h - 4); g.clip(); paint(); g.restore(); };
  const strip = (cell, dry) => { const [x, y, w, h] = cell; inCell(cell, () => paintFrond(g, [[x + 4, y + h / 2], [x + w - 6, y + h / 2]], r, { reach: h / 2 - 6, dry, density: 64 })); };
  strip(CELL.frond, false); strip(CELL.frondDry, true);
  inCell(CELL.banana, () => paintBanana(g, CELL.banana, r));
  for (let i = 0; i < 8; i++) { const [x, y, w, h] = CELL.person; paintPerson(g, [x + i * w, y, w, h], i, r); }
  for (const [k, kind] of [['leafFine', 'fine'], ['leafHeart', 'heart'], ['leafFine2', 'fine'], ['leafBush', 'bush']]) inCell(CELL[k], () => paintCluster(g, [CELL[k][0], CELL[k][1], 256], r, kind));
  inCell(CELL.bamboo, () => paintBamboo(g, CELL.bamboo, r));
  for (const k of ['shrub', 'shrub2']) {
    const [x, y, s] = CELL[k];
    inCell(CELL[k], () => { for (let i = 0; i < 5; i++) g.drawImage(c, CELL.leafBush[0], CELL.leafBush[1], 256, 256, x + i * 30 - 10 + r() * 20, y + 90 + (i % 2) * 20 - r() * 30, 120 + r() * 40, 140 + r() * 30); });
    g.clearRect(x, y + s - 8, s, 8);
  }
  inCell(CELL.palmFar, () => paintPalm(g, CELL.palmFar, r, 0.6)); inCell(CELL.palmFar2, () => paintPalm(g, CELL.palmFar2, r, -0.25));
  for (const [k, spread] of [['treeFar', 0.42], ['treeFar2', 0.3]]) inCell(CELL[k], () => {
    const [x, y, w, h] = CELL[k]; const bx = x + w / 2; const by = y + h - 4;
    g.strokeStyle = '#1e211e'; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { g.lineWidth = 14 - i; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + (i - 2.5) * 10, by - h * 0.3, bx + (i - 2.5) * w * spread * 0.32, by - h * 0.55); g.stroke(); }
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * (0.05 + r() * 0.9); const d = Math.sqrt(r());
      const px = bx - Math.cos(a) * w * spread * d; const py = by - h * 0.55 - Math.sin(a) * h * 0.38 * d;
      const s = 90 + r() * 70; g.filter = `brightness(${(0.65 + (1 - d) * 0.1 + Math.sin(a) * 0.35 + (bx - px) / w * 0.3).toFixed(2)})`;
      g.drawImage(c, (i % 2 ? CELL.leafFine : CELL.leafFine2)[0], CELL.leafFine[1] + (i % 2 ? 0 : 256), 256, 256, px - s / 2, py - s / 2, s, s * 0.8);
    }
    g.filter = 'none';
  });
  { const [x, y, w, h] = CELL.bambooFar; g.drawImage(c, ...CELL.bamboo, x, y, w, h); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

/** One storey-high bay per style: top half colour (walls in grey for vertex tint, window interiors as light), bottom half window mask. */
function paintFacade() {
  const [c, g] = canvas2d(1024, 512);
  const r = mulberry(SEED + 1);
  const win = (x0, sx, y0, w, h, kind) => {
    g.fillStyle = '#fff'; g.fillRect(x0 + sx, 256 + y0, w, h);
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#ffe9c6'); gr.addColorStop(0.5, '#e8b47a'); gr.addColorStop(1, '#8a5a34');
    g.fillStyle = gr; g.fillRect(x0 + sx, y0, w, h);
    g.fillStyle = 'rgba(60,30,20,0.55)'; g.fillRect(x0 + sx, y0, w * (0.12 + r() * 0.2), h);
    g.fillStyle = 'rgba(40,24,16,0.5)'; g.fillRect(x0 + sx + w * 0.55, y0 + h * 0.62, w * 0.35, h * 0.38);
    if (kind === 'grille') for (let i = 1; i < 6; i++) { const bx = x0 + sx + (w * i) / 6 - 2; g.fillStyle = '#3a3a3a'; g.fillRect(bx, y0, 4, h); g.fillStyle = '#000'; g.fillRect(bx, 256 + y0, 4, h); }
  };
  for (let s = 0; s < 4; s++) {
    const x0 = s * 256;
    g.fillStyle = s === 2 ? '#c9c4b8' : '#b5ab9e'; g.fillRect(x0, 0, 256, 256);
    g.fillStyle = '#000'; g.fillRect(x0, 256, 256, 256);
    if (s === 2) {
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,85,70,${0.04 + r() * 0.08})`; g.fillRect(x0 + r() * 256, r() * 200, 8 + r() * 40, 30 + r() * 120); }
      g.fillStyle = '#8f877a'; g.fillRect(x0, 0, 256, 10);
    } else {
      for (let bx = 0; bx < 256; bx += 16) { g.fillStyle = `rgba(${40 + r() * 30},${30 + r() * 20},20,${0.15 + r() * 0.2})`; g.fillRect(x0 + bx, 0, 16, 256); g.fillStyle = 'rgba(20,14,10,0.6)'; g.fillRect(x0 + bx, 0, 2, 256); }
      g.fillStyle = 'rgba(30,20,14,0.6)'; g.fillRect(x0, 246, 256, 10);
    }
    if (s === 0) { g.fillStyle = '#5a4636'; g.fillRect(x0 + 34, 58, 32, 120); g.fillRect(x0 + 190, 58, 32, 120); win(x0, 70, 62, 116, 112); }
    if (s === 1) { g.fillStyle = '#5a4636'; g.fillRect(x0 + 14, 22, 18, 228); g.fillRect(x0 + 224, 22, 18, 228); win(x0, 34, 26, 188, 224); }
    if (s === 2) { win(x0, 62, 46, 132, 104, 'grille'); g.fillStyle = '#7d766a'; g.fillRect(x0 + 54, 150, 148, 8); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

const FOG_VERT = 'vFogDepth = -mv.z;';
const FOG_FRAG = 'float fogF = smoothstep(fogNear, fogFar, vFogDepth);';
const BOB = 'sin(uTime * 1.3 + c.x * 0.7 + c.z * 0.4) * 0.035';
const HASH = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }';

function sharedUniforms() {
  return {
    uTime: { value: 0 }, uCeremony: { value: 0 }, uAmount: { value: 0 }, uWindows: { value: 0.5 },
    uCool: { value: new THREE.Vector3(0.44, 0.52, 0.7) }, uWarm: { value: new THREE.Vector3(1.0, 0.56, 0.26) },
  };
}
const withFog = (u, extra) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u, ...extra });

function solidMaterial(U, facade) {
  return new THREE.ShaderMaterial({
    uniforms: withFog(U, { uFacade: { value: facade } }), fog: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute vec4 aLit; uniform float uTime;
      varying vec3 vColor; varying vec4 vLit; varying vec2 vUv; varying float vFogDepth;
      void main() {
        vec4 w = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w; vec3 c = instanceMatrix[3].xyz; w.y += ${BOB};
        #endif
        vec4 mv = modelViewMatrix * w;
        vColor = aColor; vLit = aLit; vUv = uv;
        gl_Position = projectionMatrix * mv; ${FOG_VERT}
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uFacade; uniform vec3 uCool; uniform vec3 uWarm; uniform float uCeremony; uniform float uWindows;
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
      varying vec3 vColor; varying vec4 vLit; varying vec2 vUv; varying float vFogDepth;
      ${HASH}
      void main() {
        vec3 alb = vColor; float m = 0.0; vec3 inside = vec3(0.0);
        if (vUv.x >= 0.0) {
          float style = floor(vLit.w);
          vec2 g = vec2(vUv.x * 0.25, vUv.y * 0.5);
          vec2 dx = dFdx(g); vec2 dy = dFdy(g);
          vec2 f = vec2((style + fract(vUv.x)) * 0.25, fract(vUv.y) * 0.5);
          vec3 tc = textureGrad(uFacade, f + vec2(0.0, 0.5), dx, dy).rgb;
          m = textureGrad(uFacade, f, dx, dy).r;
          alb *= mix(tc, vec3(0.06), m);
          inside = tc;
        }
        vec3 col = alb * (uCool * vLit.x + uWarm * (vLit.y + vLit.z * uCeremony));
        vec3 glow = vec3(0.0);
        if (m > 0.0) {
          vec2 cell = floor(vUv) + fract(vLit.w) * 97.0;
          float h = hash(cell);
          float lit = clamp((uWindows - h) * 20.0, 0.0, 1.0);
          float k = hash(cell.yx + 3.1);
          vec3 wc = k < 0.7 ? vec3(1.0, 0.6, 0.28) : (k < 0.9 ? vec3(1.0, 0.82, 0.58) : vec3(1.0, 0.4, 0.26));
          glow = wc * inside * lit * m * 1.25;
        }
        ${FOG_FRAG}
        gl_FragColor = vec4(mix(col, fogColor, fogF) + glow * (1.0 - fogF * 0.75), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function cardMaterial(U, atlas, strip) {
  const m = new THREE.ShaderMaterial({
    uniforms: withFog(U, { uAtlas: { value: atlas } }), fog: true, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute vec4 aRect; attribute vec4 aLit; attribute vec4 aShape; uniform float uTime;
      varying vec2 vUv; varying vec4 vLit; varying float vFogDepth;
      void main() {
        vec3 p = position;
        vec3 c = instanceMatrix[3].xyz;
        float ph = aLit.w * 6.283 + c.x * 0.13 + c.z * 0.07;
        ${strip ? `
        p.y += aShape.x * p.x - aShape.y * p.x * p.x;
        float sw = sin(uTime * (0.7 + aShape.z * 0.4) + ph) * aShape.z * p.x * p.x;
        p.y += sw; p.z += sw * 0.6;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);` : `
        vec4 w;
        if (aShape.w > 0.5) {
          vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
          float sx = length(instanceMatrix[0].xyz); float sy = length(instanceMatrix[1].xyz);
          float top = p.y + 0.5;
          w = modelMatrix * vec4(c + right * (p.x * sx + sin(uTime * 0.6 + ph) * aShape.z * top * top) + vec3(0.0, p.y * sy, 0.0), 1.0);
        } else {
          p.x += sin(uTime * 0.8 + ph) * aShape.z;
          w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        }`}
        vec4 mv = viewMatrix * w;
        vUv = aRect.xy + uv * aRect.zw; vLit = aLit;
        gl_Position = projectionMatrix * mv; ${FOG_VERT}
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uAtlas; uniform vec3 uCool; uniform vec3 uWarm; uniform float uCeremony;
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
      varying vec2 vUv; varying vec4 vLit; varying float vFogDepth;
      void main() {
        vec4 t = texture2D(uAtlas, vUv);
        vec2 px = vUv * ${ATLAS}.0;
        float lod = max(0.0, 0.5 * log2(max(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))), 1e-6)));
        float a = t.a * (1.0 + lod * 0.28);
        a = (a - 0.5) / max(fwidth(a), 1e-4) + 0.5;
        if (a <= 0.0) discard;
        vec3 col = t.rgb * (uCool * vLit.x + uWarm * (vLit.y + vLit.z * uCeremony));
        ${FOG_FRAG}
        gl_FragColor = vec4(mix(col, fogColor, fogF), clamp(a, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return m;
}

function pointsMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec3 aC; uniform float uTime; uniform float uAmount;
      varying vec3 vC; varying float vA;
      void main() {
        vec3 c = position;
        if (aP.y > 0.5) c.y += ${BOB};
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float on = smoothstep(aP.w - 0.05, aP.w, uAmount);
        float fl = 0.84 + 0.16 * sin(uTime * (6.0 + aP.z * 5.0) + aP.z * 40.0) * sin(uTime * (2.3 + aP.z) + aP.z * 9.0);
        vA = on * fl * (1.0 - smoothstep(70.0, 280.0, -mv.z) * 0.55);
        vC = aC;
        gl_PointSize = clamp(aP.x * 740.0 / -mv.z, 1.6, 48.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5; float d = dot(q, q);
        float a = (exp(-d * 90.0) + exp(-d * 14.0) * 0.22) * vA;
        gl_FragColor = vec4(vC * a, a);
      }`,
  });
}

function streakMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 aC; attribute vec2 aG; uniform float uAmount;
      varying vec2 vUv; varying vec3 vC; varying float vPh;
      void main() {
        vUv = uv; vPh = aG.y;
        vC = aC * smoothstep(aG.x - 0.05, aG.x, uAmount);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vUv; varying vec3 vC; varying float vPh;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float band = 0.45 + 0.55 * sin(vUv.y * 34.0 + uTime * 1.7 + vPh) * sin(vUv.y * 13.0 - uTime * 0.9 + vPh * 2.0);
        float a = exp(-x * x * 5.0) * pow(clamp(vUv.y, 0.0, 1.0), 1.4) * max(band, 0.0);
        gl_FragColor = vec4(vC * a, a);
      }`,
  });
}

function lanternMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: withFog(U), fog: true,
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute float aGate; uniform float uAmount; uniform float uTime;
      varying vec3 vC; varying float vFogDepth;
      void main() {
        vec3 c = instanceMatrix[3].xyz;
        float on = smoothstep(aGate - 0.05, aGate, uAmount);
        float body = step(0.5, aColor.r);
        vC = mix(aColor * 0.05, instanceColor * mix(0.1, 1.0 + 0.08 * sin(uTime * 3.0 + c.x * 5.0), on), body);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv; ${FOG_VERT}
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
      varying vec3 vC; varying float vFogDepth;
      void main() {
        ${FOG_FRAG}
        gl_FragColor = vec4(mix(vC, fogColor, fogF * 0.6), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function tubeGeometry(pts, r0, r1, radial = 6) {
  const pos = []; const nor = []; const idx = []; const uv = [];
  const ref = new THREE.Vector3(1, 0, 0); const t = new THREE.Vector3(); const b1 = new THREE.Vector3(); const b2 = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    b1.crossVectors(t, Math.abs(t.x) > 0.9 ? b2.set(0, 1, 0) : ref).normalize(); b2.crossVectors(t, b1);
    const rr = mix(r0, r1, i / (pts.length - 1));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a);
      const nx = b1.x * c + b2.x * s; const ny = b1.y * c + b2.y * s; const nz = b1.z * c + b2.z * s;
      pos.push(pts[i].x + nx * rr, pts[i].y + ny * rr, pts[i].z + nz * rr); nor.push(nx, ny, nz); uv.push(-1, -1);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j; const b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const curvePts = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const s = 1 - t; return new THREE.Vector3().copy(a).multiplyScalar(s * s).addScaledVector(c, 2 * s * t).addScaledVector(b, t * t); });

function panel(points, normal, uvs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => normal), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
  g.setIndex(points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
  return g;
}
function plainBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.attributes.uv.array.fill(-1);
  return g;
}

function stripGeometry(seg = 10) {
  const pos = []; const uv = []; const idx = [];
  for (let i = 0; i <= seg; i++) {
    const x = i / seg;
    for (const z of [-0.5, 0, 0.5]) { pos.push(x, Math.abs(z) * 0.18, z); uv.push(x, z + 0.5); }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

function krathongGeometry() {
  const parts = [];
  const add = (geo, color, m) => { if (m) geo.applyMatrix4(m); geo.deleteAttribute('normal'); geo.attributes.uv.array.fill(-1); const c = new THREE.Color(color); geo.setAttribute('aColor', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3)); parts.push(geo); };
  const M = new THREE.Matrix4();
  add(new THREE.CylinderGeometry(0.24, 0.2, 0.1, 10), '#5b6b3a', M.makeTranslation(0, 0.02, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.ConeGeometry(0.06, 0.18, 4), i % 2 ? '#3e6b3a' : '#8daa5b', new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.17, 0.12, Math.sin(a) * 0.17).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), 0.5)));
  }
  add(new THREE.SphereGeometry(0.08, 6, 4), '#e9a23b', M.makeTranslation(0, 0.14, 0));
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 4), '#f5f0e6', M.makeTranslation(0, 0.24, 0));
  const g = mergeGeometries(parts);
  const lit = new Float32Array(g.attributes.position.count * 4);
  for (let i = 0; i < g.attributes.position.count; i++) lit.set([0.7, 1.3 + g.attributes.position.getY(i) * 3, 0, 0], i * 4);
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 4));
  return g;
}

function boatGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2; const y = p.getY(i); const z = p.getZ(i);
    const end = Math.pow(Math.abs(x), 3);
    p.setXYZ(i, x / 2, y + end * 0.5 + (y > 0 ? 0 : 0.1), z * (1 - end * 0.92) * (y > 0 ? 1 : 0.55));
  }
  g.computeVertexNormals();
  g.attributes.uv.array.fill(-1);
  return g;
}

/**
 * @param {{ frameAt: (u: number) => { p: THREE.Vector3, tan: THREE.Vector3, n: THREE.Vector3 }, halfWidth: (u: number) => number, camera: THREE.PerspectiveCamera, reducedMotion: boolean }} opts  camera in its resting pose
 * @returns {{ group: THREE.Group, lights: { x: number, z: number }[], update: (t: number, ceremony: number) => void }}
 */
export function createRiverside({ frameAt, halfWidth, camera, reducedMotion }) {
  const r = mulberry(SEED);
  let LEN = 0;
  { let prev = frameAt(0).p.clone(); for (let i = 1; i <= 100; i++) { const p = frameAt(i / 100).p; LEN += p.distanceTo(prev); prev = p.clone(); } }
  const f0 = { p: frameAt(0).p.clone(), tan: frameAt(0).tan.clone() };
  // world position of a bank point; u < 0 continues the river straight back past the pier
  function bank(u, side, offset) {
    let px; let pz; let nx; let nz;
    if (u < 0) { px = f0.p.x + f0.tan.x * u * LEN; pz = f0.p.z + f0.tan.z * u * LEN; nx = -f0.tan.z; nz = f0.tan.x; } else { const f = frameAt(u); px = f.p.x; pz = f.p.z; nx = f.n.x; nz = f.n.z; }
    const l = Math.hypot(nx, nz); nx = (nx / l) * side; nz = (nz / l) * side;
    const d = halfWidth(Math.max(0, u)) + offset;
    return { x: px + nx * d, z: pz + nz * d, ox: nx, oz: nz };
  }
  const groundY = (o) => (o < 0 ? -0.5 : o < 0.3 ? mix(-0.5, 0.58, o / 0.3) : o < 3 ? 0.58 + (o - 0.3) * 0.02 : 0.64 + Math.min(1.9, (o - 3) * 0.022));

  // fractions of the stage view the town keeps clear: no lights behind the HUD corners, nothing tall over the temple
  const NO_LIGHT = [[0.02, 0.55, 0.39, 1], [0.66, 0.74, 1, 1], [0, 0, 0.21, 0.16], [0.83, 0, 1, 0.23]];
  const NO_TALL = [[0.38, 0, 0.665, 0.315]];
  camera.updateMatrixWorld();
  const sv = new THREE.Vector3();
  const hits = (rects, x, y, z) => {
    sv.set(x, y, z).project(camera);
    const sx = (sv.x + 1) / 2; const sy = (1 - sv.y) / 2;
    return rects.some(([x0, y0, x1, y1]) => sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1);
  };
  // rough top height and crown radius per tall kind, for the temple rule
  const TALL = { palm: (s) => [s + 1, 4.5], raintree: (s) => [8.4 * s, 7.5 * s], house: () => [9.5, 5], raft: () => [6, 3.5], shop: () => [6.6, 2.5], bamboo: (s) => [s, s * 0.45], fartree: (s) => [s, s * 0.45] };
  const PLACEMENTS = [];
  const put = (kind, u, side, offset, scale, rotation = 0, seed = r()) => {
    if (TALL[kind]) {
      const [h, rad] = TALL[kind](scale);
      const top = bank(u, side, kind === 'palm' ? offset - rotation * (2 + scale * 0.25) : offset);
      if ([-rad, 0, rad].some((dx) => hits(NO_TALL, top.x + dx, h, top.z))) return;
    }
    PLACEMENTS.push({ kind, u, side, offset, scale, rotation, seed });
  };
  const du = (units) => units / LEN;
  const quietAt = (u, side) => { const a = bank(u, side, 1); return u < 0.07 || hits(NO_LIGHT, a.x, 0.6, a.z) || hits(NO_LIGHT, a.x, 3, a.z); };
  for (const side of [-1, 1]) {
    let u = 0.012 + r() * 0.01;
    while (u < 0.99) {
      const quiet = quietAt(u + du(4), side);
      if (quiet || r() < 0.24) {
        if (r() < (quiet ? 0.3 : 0.6)) put('palm', u + du(1.5), side, 0.5 + r() * 1.5, 8.5 + r() * 4, 0.5 + r() * 0.6);
        put('banana', u + du(3.5), side, 2.5 + r() * 2, 0.75 + r() * 0.3);
        if (r() < 0.6) put('banana', u + du(5.5), side, 4 + r() * 3, 0.8 + r() * 0.3);
        put('shrub', u + du(2.5), side, 1 + r(), 1.1 + r() * 0.6);
        if (!quiet) {
          const n = Math.floor(r() * 4);
          for (let i = 0; i < n; i++) put('person', u + du(3 + i * 0.8), side, 0.3 + r() * 0.5, 1.6 + r() * 0.15, 0, r());
          if (n) put('krathong', u + du(3.5), side, -0.9 - r() * (u < 0.3 ? 1.3 : 2.5), 1, r() * 6);
        }
        u += du(7 + r() * 3);
        continue;
      }
      // the stage krathongs can drift right up to the banks until u ~ 0.3, so nothing sits far out on the water before that
      const loopZone = u < 0.3;
      const raft = !loopZone && u < 0.6 && r() < 0.3;
      const w = raft ? 5 + r() * 1.5 : 6 + r() * 3.5;
      put(raft ? 'raft' : 'house', u + du(w / 2), side, raft ? -4.2 : 0.6 + r() * 2.2, w, r() < 0.6 ? 0 : 1);
      if (u < 0.6 && r() < 0.75) {
        const lu = u + du(raft ? w + 1 : r() < 0.5 ? 1 : w - 1);
        put('steps', lu, side, 0, 2 + r());
        const n = 1 + Math.floor(r() * 3.2);
        for (let i = 0; i < n; i++) put('person', lu + du((i - n / 2) * 0.9 + r() * 0.4), side, 0.35 + r() * 0.4, 1.62 + r() * 0.15, 0, r());
        for (let i = 0; i < 1 + Math.floor(r() * 3); i++) put('krathong', lu + du((r() - 0.5) * 4), side, -0.8 - r() * (loopZone ? 1.4 : 3), 1, r() * 6);
      }
      if (r() < 0.3) put('boat', u + du(w * 0.5 + 3), side, loopZone ? -1.05 : -1.3 - r() * 0.6, 4.5 + r() * 2);
      if (r() < 0.3) put('palm', u + du(w + 0.8), side, 0.6 + r() * 1.2, 8 + r() * 4, 0.5 + r() * 0.5);
      u += du(w + 1 + r() * 3);
    }
    put('raintree', 0.035 + r() * 0.02, side, 8 + r() * 3, 1.25 + r() * 0.15, r() * 6);
    u = 0.08 + r() * 0.02;
    while (u < 0.99) {
      const pick = r();
      if (pick < 0.3 && u > 0.14) { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) put('shop', u + du(i * 4.2 + 2.1), side, 10 + r() * 0.3, 4.2, 0); u += du(n * 4.2 + 3); }
      else if (pick < 0.72) { put('raintree', u + du(4), side, 11 + r() * 9, 0.75 + r() * 0.4, r() * 6); u += du(10 + r() * 6); }
      else if (pick < 0.86 && u > 0.3) { put('bamboo', u + du(2), side, 10 + r() * 6, 6 + r() * 2.5); u += du(5); }
      else { put('palm', u + du(2), side, 9 + r() * 8, 10 + r() * 4, (r() - 0.5) * 0.4); u += du(5); }
    }
    for (let i = 0; i < 70; i++) put('fartree', 0.12 + r() * 0.9, side, 18 + Math.pow(r(), 0.7) * 60, 9 + r() * 7);
  }

  const warm = [];
  const placeOf = (row) => { const b = bank(row.u, row.side, row.offset); return { ...b, y: groundY(row.offset) }; };

  const U = sharedUniforms();
  const atlas = paintAtlas(); const facade = paintFacade();
  const group = new THREE.Group(); group.name = 'riverside';
  const solids = [];
  const cards = { quad: [], strip: [] };
  const points = [];
  const streaks = [];
  const lanterns = [];
  const krathongs = [];
  const reflect = [];
  const cam = camera.position.clone();
  const L = MOON_LIGHT_DIR;
  const gate = (u, s) => 0.08 + 0.86 * clamp01(u * 0.8 + s * 0.2);

  const vA = new THREE.Vector3(); const vB = new THREE.Vector3(); const vN = new THREE.Vector3();
  const M = new THREE.Matrix4(); const Q = new THREE.Quaternion(); const E = new THREE.Euler();
  const coolAt = (n) => 0.45 + 0.25 * n.y + 0.55 * Math.max(0, n.dot(L));
  function warmAt(x, y, z, n, out) {
    out[0] = 0; out[1] = 0;
    for (const w of warm) {
      const dx = w.x - x; const dy = w.y - y; const dz = w.z - z; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > w.r * w.r) continue;
      const d = Math.sqrt(d2) || 1; const f = (1 - d2 / (w.r * w.r)) ** 2;
      const lam = n ? 0.12 + 0.88 * Math.max(0, (n.x * dx + n.y * dy + n.z * dz) / d) : 1;
      out[w.cer ? 1 : 0] += w.i * f * lam;
    }
    return out;
  }
  const wtmp = [0, 0];
  function solid(geo, albedo, { style = -1, seed = 0, matrix = null, cool = 1, vary = 0.12, warm = 1 } = {}) {
    if (matrix) geo.applyMatrix4(matrix);
    if (style < 0) geo.attributes.uv.array.fill(-1);
    const p = geo.attributes.position; const n = geo.attributes.normal; const count = p.count;
    const col = new Float32Array(count * 3); const lit = new Float32Array(count * 4);
    const c = new THREE.Color(albedo); const k = 1 - vary / 2 + r() * vary;
    for (let i = 0; i < count; i++) {
      vN.fromBufferAttribute(n, i);
      warmAt(p.getX(i), p.getY(i), p.getZ(i), vN, wtmp);
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
      lit.set([coolAt(vN) * cool, wtmp[0] * warm, wtmp[1] * warm, style < 0 ? 0 : style + seed * 0.999], i * 4);
    }
    geo.deleteAttribute('normal');
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aLit', new THREE.BufferAttribute(lit, 4));
    solids.push(geo);
  }
  // local frame at a bank point: X along the bank, Y up, Z toward the river
  function frameM(b, y, yaw = 0) {
    vA.set(-b.oz, 0, b.ox);
    M.makeBasis(vA, vB.set(0, 1, 0), vN.set(-b.ox, 0, -b.oz)).setPosition(b.x, y, b.z);
    if (yaw) M.multiply(new THREE.Matrix4().makeRotationY(yaw));
    return M.clone();
  }
  const local = (F, x, y, z, out = new THREE.Vector3()) => out.set(x, y, z).applyMatrix4(F);

  function cardLight(pos, normal, inner = 1) {
    warmAt(pos.x, pos.y, pos.z, null, wtmp);
    const toCam = vA.subVectors(cam, pos).normalize();
    const rim = 1 - Math.abs(normal.dot(toCam));
    return [(0.4 + 0.25 * Math.max(0, normal.y) + 0.45 * Math.max(0, normal.dot(L)) + 0.15 * rim * rim) * inner * (0.8 + r() * 0.4), wtmp[0] * 0.8, wtmp[1] * 0.8];
  }

  // lights first: every builder bakes against the full list
  for (const row of PLACEMENTS) {
    const b = placeOf(row);
    if (row.kind === 'house' || row.kind === 'raft' || row.kind === 'shop') {
      const F = frameM(b, 0);
      const front = row.kind === 'shop' ? 0.6 : row.kind === 'raft' ? 2.2 : 1.6;
      const fy = row.kind === 'raft' ? 0.35 : row.kind === 'shop' ? b.y + 0.15 : b.y + 1.3;
      const p = local(F, 0, fy + 1.4, front);
      warm.push({ x: p.x, y: p.y, z: p.z, r: row.kind === 'shop' ? 6 : 5.5, i: 0.75, cer: false, u: row.u });
      if (row.kind !== 'shop') warm.push({ x: p.x, y: p.y + 0.6, z: p.z, r: 6, i: 0.6, cer: true, u: row.u });
    } else if (row.kind === 'person' && POSES[Math.floor(row.seed * 8)].light === 'candle') {
      warm.push({ x: b.x, y: b.y + 0.8, z: b.z, r: 1.6, i: 0.8, cer: false, u: row.u });
    } else if (row.kind === 'krathong') {
      warm.push({ x: b.x, y: 0.3, z: b.z, r: 1.4, i: 0.6, cer: false, u: row.u });
    }
  }

  const BUILD = {
    house(row, b, raft = false) {
      const R = mulberry(Math.floor(row.seed * 1e9));
      const W = row.scale; const D = raft ? 3 : 4.2 + R() * 1.6; const storeys = !raft && R() < 0.3 ? 2 : 1;
      const H = storeys * 2.6; const VD = raft ? 1.2 : 1.6;
      const fy = raft ? 0.35 : b.y + 1.1 + R() * 0.5;
      const F = frameM(b, 0);
      const wood = ['#6b4a33', '#5a3d2a', '#7a5638', '#4d3b2c'][Math.floor(R() * 4)];
      const paint = R() < 0.25 ? ['#6f7d72', '#7c6f5c', '#5f6f7d'][Math.floor(R() * 3)] : wood;
      const roofC = ['#3d2b25', '#2e3236', '#463a30', '#29302c', '#4a2f27'][Math.floor(R() * 5)];
      const seed = R();
      const box = (w, h, d, x, y, z, color, rx = 0, rz = 0, warm = 1) => solid(plainBox(w, h, d), color, { warm, matrix: F.clone().multiply(new THREE.Matrix4().compose(vA.set(x, y, z), Q.setFromEuler(E.set(rx, 0, rz, 'XYZ')), vB.set(1, 1, 1))) });
      const wall = (x0, z0, x1, z1, y0, y1, nx, nz, style) => {
        const a = local(F, x0, y0, z0, new THREE.Vector3()); const b2 = local(F, x1, y0, z1, new THREE.Vector3());
        const c = local(F, x1, y1, z1, new THREE.Vector3()); const d = local(F, x0, y1, z0, new THREE.Vector3());
        const n = vN.set(nx, 0, nz).transformDirection(F);
        const len = Math.hypot(x1 - x0, z1 - z0) / 2.2; const v0 = (y0 - fy) / 2.6; const v1 = (y1 - fy) / 2.6;
        solid(panel([a.toArray(), b2.toArray(), c.toArray(), d.toArray()], n.toArray(), [[0, v0], [len, v0], [len, v1], [0, v1]]), paint, { style, seed });
      };
      if (raft) box(W + 1.2, 0.35, D + VD + 0.6, 0, 0.05, -D / 2 + VD / 2, '#3d3a2e');
      else for (let x = -W / 2 + 0.2; x <= W / 2; x += 2.2) for (const z of [-D + 0.2, -0.1, VD - 0.15]) box(0.16, fy + 1, 0.16, x, fy / 2 - 0.5, z, '#3a2a1e');
      box(W + 0.3, 0.16, D + VD + 0.1, 0, fy - 0.08, -D / 2 + VD / 2, '#4a3526');
      const ridgeAlong = row.rotation === 0;
      wall(-W / 2, 0, W / 2, 0, fy, fy + H, 0, 1, R() < 0.5 ? 1 : 0);
      wall(W / 2, -D, -W / 2, -D, fy, fy + H, 0, -1, 3);
      wall(-W / 2, -D, -W / 2, 0, fy, fy + H, -1, 0, ridgeAlong ? 0 : 3);
      wall(W / 2, 0, W / 2, -D, fy, fy + H, 1, 0, ridgeAlong ? 0 : 3);
      const pitch = 0.72 + R() * 0.12; const oh = 0.55; const top = fy + H;
      const span = ridgeAlong ? D : W; const len = (ridgeAlong ? W : D) + oh * 2;
      const rise = (span / 2) * Math.tan(pitch); const slope = (span / 2 + oh) / Math.cos(pitch);
      for (const s of [-1, 1]) {
        const cx = (s * (span / 2 + oh)) / 2; const cy = top + rise - ((span / 2 + oh) / 2) * Math.tan(pitch);
        if (ridgeAlong) box(len, 0.12, slope, 0, cy, -D / 2 + cx, roofC, s * pitch, 0, 0.2);
        else box(slope, 0.12, len, cx, cy, -D / 2, roofC, 0, -s * pitch, 0.2);
      }
      const gab = (x, z, nx, nz, ax, az) => {
        const p0 = local(F, x - ax * span / 2, top, z - az * span / 2, new THREE.Vector3()); const p1 = local(F, x + ax * span / 2, top, z + az * span / 2, new THREE.Vector3());
        const p2 = local(F, x, top + rise, z, new THREE.Vector3()); const n = vN.set(nx, 0, nz).transformDirection(F);
        solid(panel([p0.toArray(), p1.toArray(), p2.toArray()], n.toArray(), [[0, H / 2.6], [span / 2.2, H / 2.6], [span / 4.4, (H + rise) / 2.6]]), paint, { style: 3, seed });
        if (!raft || R() < 0.5) for (const s of [-1, 1]) box(0.08, 1.1, 0.1, x + ax * s * 0.28, top + rise + 0.32, z + az * s * 0.28, roofC, az * s * 0.6, -ax * s * 0.6);
      };
      if (ridgeAlong) { gab(-W / 2 - 0.02, -D / 2, -1, 0, 0, 1); gab(W / 2 + 0.02, -D / 2, 1, 0, 0, 1); } else { gab(0, 0.02, 0, 1, 1, 0); gab(0, -D - 0.02, 0, -1, 1, 0); }
      box(W, 0.07, 0.07, 0, fy + 0.85, VD - 0.1, '#5a4030'); box(W, 0.05, 0.05, 0, fy + 0.45, VD - 0.1, '#5a4030');
      const vy = Math.min(top - 0.1, fy + 2.4);
      box(W + 0.4, 0.08, VD + 0.5, 0, vy - 0.18, VD / 2 + 0.1, roofC, 0.2, 0);
      for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) box(0.12, vy - fy, 0.12, x, (vy + fy) / 2, VD - 0.1, '#3a2a1e');
      const eave = vy - 0.36; const ez = VD + 0.3;
      const nb = Math.floor(W / 0.34);
      for (let i = 0; i <= nb; i++) {
        const t = i / nb; const p = local(F, -W / 2 + t * W, eave - Math.sin(Math.PI * t) * 0.22, ez);
        const k = R();
        points.push({ x: p.x, y: p.y, z: p.z, size: 0.09, bob: 0, phase: R(), gate: R() < 0.25 ? 0 : gate(row.u, R()), c: k < 0.6 ? [1.6, 1.15, 0.62] : [[1.8, 0.4, 0.3], [0.5, 1.3, 0.5], [0.5, 0.7, 1.8], [1.8, 1.1, 0.3]][Math.floor(k * 10) % 4] });
      }
      const nl = 2 + Math.floor(R() * 3);
      for (let i = 0; i < nl; i++) {
        const p = local(F, -W / 2 + ((i + 0.5) / nl) * W, eave - 0.45, ez - 0.25);
        const c = [[2.2, 0.9, 0.35], [2.2, 0.5, 0.3], [2.1, 1.5, 0.8]][Math.floor(R() * 3)];
        const gt = gate(row.u, R());
        lanterns.push({ x: p.x, y: p.y, z: p.z, s: 0.9 + R() * 0.3, c, gate: gt });
        points.push({ x: p.x, y: p.y, z: p.z, size: 0.55, bob: 0, phase: R(), gate: gt, c: c.map((v) => v * 0.35) });
        // a reflection starts where the water does, below the light or at the waterline in front of it
        const s = local(F, -W / 2 + ((i + 0.5) / nl) * W, 0, Math.max(ez - 0.25, row.offset + 0.3));
        if (row.u < 0.75) streaks.push({ x: s.x, z: s.z, h: p.y, w: 0.6, c: c.map((v) => v * 0.45), gate: gt });
      }
      const wp = local(F, 0, fy + 1.2, Math.max(VD + 0.6, row.offset + 0.4));
      if (row.u < 0.8) streaks.push({ x: wp.x, z: wp.z, h: fy + 1.2, w: W * 0.45, c: [0.9, 0.5, 0.2], gate: 0 });
      reflect.push({ x: wp.x, z: wp.z, u: row.u, side: row.side });
      if (raft) { const p0 = local(F, 0, 0.45, -D - 0.6); const p1 = local(F, 0, groundY(1), -D - 3.2); vB.subVectors(p1, p0); solid(plainBox(1, 0.1, vB.length()), '#4a3526', { matrix: new THREE.Matrix4().lookAt(p0, p1, vA.set(0, 1, 0)).setPosition(vA.addVectors(p0, p1).multiplyScalar(0.5)) }); }
    },
    raft(row, b) { BUILD.house(row, b, true); },
    shop(row, b) {
      const R = mulberry(Math.floor(row.seed * 1e9));
      const W = row.scale; const D = 9; const fy = b.y + 0.15; const H = 2.6 * 2;
      const F = frameM(b, 0); const seed = R();
      const paint = ['#7d7462', '#67716a', '#706774', '#82705a', '#616d75'][Math.floor(R() * 5)];
      const wall = (x0, z0, x1, z1, y0, y1, nx, nz, style, c = paint) => {
        const p = [local(F, x0, y0, z0, new THREE.Vector3()), local(F, x1, y0, z1, new THREE.Vector3()), local(F, x1, y1, z1, new THREE.Vector3()), local(F, x0, y1, z0, new THREE.Vector3())];
        const len = Math.hypot(x1 - x0, z1 - z0) / 2.1; const v0 = (y0 - fy) / 2.6; const v1 = (y1 - fy) / 2.6;
        solid(panel(p.map((q) => q.toArray()), vN.set(nx, 0, nz).transformDirection(F).toArray(), [[0, v0], [len, v0], [len, v1], [0, v1]]), c, { style, seed });
      };
      wall(-W / 2, 0, W / 2, 0, fy, fy + 2.6, 0, 1, 1);
      wall(-W / 2, 0, W / 2, 0, fy + 2.6, fy + H, 0, 1, 2);
      wall(W / 2, 0, W / 2, -D, fy, fy + H + 0.6, 1, 0, 3); wall(-W / 2, -D, -W / 2, 0, fy, fy + H + 0.6, -1, 0, 3);
      const box = (w, h, d, x, y, z, color, rx = 0) => solid(plainBox(w, h, d), color, { matrix: F.clone().multiply(new THREE.Matrix4().compose(vA.set(x, y, z), Q.setFromEuler(E.set(rx, 0, 0, 'XYZ')), vB.set(1, 1, 1))) });
      box(W + 0.05, 0.6, 0.25, 0, fy + H + 0.3, 0, paint);
      box(W + 0.05, 0.1, D, 0, fy + H + 0.2, -D / 2, '#3d3b38', 0.06);
      box(W, 0.08, 1.4, 0, fy + 2.55, 0.7, '#4a4743', 0.12);
      box(W, 0.06, 0.06, 0, fy + 3.6, 0.95, '#3a3a3a'); box(W, 0.6, 0.08, 0, fy + 2.95, 0.95, '#2d2c2a');
      if (R() < 0.5) {
        const nb = Math.floor(W / 0.36);
        for (let i = 0; i <= nb; i++) { const t = i / nb; const p = local(F, -W / 2 + t * W, fy + 2.45 - Math.sin(Math.PI * t) * 0.16, 1.4); points.push({ x: p.x, y: p.y, z: p.z, size: 0.08, bob: 0, phase: R(), gate: gate(row.u, R()), c: [1.6, 1.15, 0.62] }); }
      }
    },
    steps(row, b) {
      const F = frameM(b, 0);
      for (let i = 0; i < 5; i++) solid(plainBox(row.scale, 0.22, 0.42), '#6d665a', { matrix: F.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.47 - i * 0.24, 0.1 + i * 0.36)) });
    },
    palm(row, b) {
      const R = mulberry(Math.floor(row.seed * 1e9));
      const h = row.scale; const lean = row.rotation * (2 + h * 0.25);
      const F = frameM(b, b.y - 0.1, (R() - 0.5) * 0.8);
      const base = local(F, 0, 0, 0, new THREE.Vector3()); const ctrl = local(F, 0, h * 0.55, lean * 0.15, new THREE.Vector3()); const top = local(F, 0, h, lean, new THREE.Vector3());
      solid(tubeGeometry(curvePts(base, ctrl, top, 9), 0.26, 0.15, 6), '#4b443b');
      for (let i = 0; i < 4; i++) solid(new THREE.SphereGeometry(0.16, 6, 4), '#3b3a24', { matrix: new THREE.Matrix4().makeTranslation(top.x + Math.cos(i * 1.7) * 0.25, top.y - 0.35, top.z + Math.sin(i * 1.7) * 0.25) });
      const nf = 15 + Math.floor(R() * 5);
      for (let i = 0; i < nf; i++) {
        const dry = i >= nf - 2; const yaw = (i / nf) * Math.PI * 2 + R() * 0.4;
        const pitch = dry ? -1.1 - R() * 0.3 : mix(0.75, -0.35, (i % 3) / 2) + (R() - 0.5) * 0.25;
        const L0 = h * (0.4 + R() * 0.08) * (dry ? 0.8 : 1);
        Q.setFromEuler(E.set(0, yaw, pitch, 'YZX'));
        const m = new THREE.Matrix4().compose(top, Q, vB.set(L0, L0, L0 * 0.36));
        const dir = vA.set(1, 0, 0).applyQuaternion(Q);
        const mid = vB.copy(top).addScaledVector(dir, L0 * 0.5);
        const n = vN.set(dir.x, 0.6, dir.z).normalize();
        cards.strip.push({ m, rect: dry ? CELL.frondDry : CELL.frond, lit: cardLight(mid, n), shape: [dry ? 0 : 0.25, dry ? 0.2 : 0.55 + R() * 0.2, reducedMotion ? 0 : 0.06, 0] });
      }
    },
    banana(row, b) {
      const R = mulberry(Math.floor(row.seed * 1e9));
      const stems = 2 + Math.floor(R() * 3);
      for (let s = 0; s < stems; s++) {
        const F = frameM(b, b.y, 0); const ox = (R() - 0.5) * 1.6; const oz = (R() - 0.5) * 1.4;
        const hgt = (1.4 + R() * 1.2) * row.scale;
        const base = local(F, ox, 0, oz, new THREE.Vector3()); const top = local(F, ox + (R() - 0.5) * 0.3, hgt, oz, new THREE.Vector3());
        solid(tubeGeometry(curvePts(base, vA.lerpVectors(base, top, 0.5), top, 3), 0.16, 0.1, 5), '#3d4a30');
        const nl = 5 + Math.floor(R() * 3);
        for (let i = 0; i < nl; i++) {
          const yaw = (i / nl) * Math.PI * 2 + R(); const pitch = 0.5 + R() * 0.6; const L0 = (1.8 + R() * 0.9) * row.scale;
          Q.setFromEuler(E.set(0, yaw, pitch, 'YZX'));
          const m = new THREE.Matrix4().compose(top, Q, vB.set(L0, L0, L0 * 0.34));
          const dir = vA.set(1, 0, 0).applyQuaternion(Q);
          cards.strip.push({ m, rect: CELL.banana, lit: cardLight(vB.copy(top).addScaledVector(dir, L0 * 0.5), vN.set(dir.x, 0.7, dir.z).normalize()), shape: [0.1, 0.55 + R() * 0.3, reducedMotion ? 0 : 0.05, 0] });
        }
      }
    },
    raintree(row, b) {
      const R = mulberry(Math.floor(row.seed * 1e9));
      const s = row.scale; const F = frameM(b, b.y - 0.1, row.rotation);
      const fork = new THREE.Vector3(); local(F, 0, 2.4 * s, 0, fork);
      solid(tubeGeometry(curvePts(local(F, 0, 0, 0, new THREE.Vector3()), local(F, 0.2, 1.2 * s, 0, new THREE.Vector3()), fork, 3), 0.55 * s, 0.4 * s, 7), '#3a3530');
      const Rc = (6 + R() * 2.5) * s; const Hc = 2.6 * s; const cy = 5.6 * s;
      const limbs = 5 + Math.floor(R() * 2);
      for (let i = 0; i < limbs; i++) {
        const a = (i / limbs) * Math.PI * 2 + R() * 0.5; const d = Rc * (0.45 + R() * 0.3);
        const end = local(F, Math.cos(a) * d, cy - 0.6 * s + R() * s, Math.sin(a) * d, new THREE.Vector3());
        const mid = local(F, Math.cos(a) * d * 0.35, 3.6 * s, Math.sin(a) * d * 0.35, new THREE.Vector3());
        solid(tubeGeometry(curvePts(fork, mid, end, 5), 0.32 * s, 0.07 * s, 5), '#34302b');
      }
      const center = local(F, 0, cy, 0, new THREE.Vector3());
      const nCards = Math.round(34 * s);
      const kind = R() < 0.5 ? CELL.leafFine : R() < 0.5 ? CELL.leafFine2 : CELL.leafHeart;
      for (let i = 0; i < nCards; i++) {
        const a = R() * Math.PI * 2; const el = Math.acos(mix(1, -0.25, Math.pow(R(), 0.8)));
        const inner = 0.75 + R() * 0.3;
        const lx = Math.cos(a) * Math.sin(el) * Rc * inner; const ly = Math.cos(el) * Hc * inner; const lz = Math.sin(a) * Math.sin(el) * Rc * inner;
        const pos = local(F, lx, cy + ly - 0.4 * s, lz, new THREE.Vector3());
        const n = vN.set(lx / Rc, (ly / Hc) * 1.3, lz / Rc).transformDirection(F).normalize();
        const face = vA.copy(n).addScaledVector(vB.subVectors(cam, pos).normalize(), 0.7).normalize();
        Q.setFromUnitVectors(vB.set(0, 0, 1), face).multiply(new THREE.Quaternion().setFromAxisAngle(vB.set(0, 0, 1), R() * 6.28));
        const sz = (2.7 + R() * 1.3) * s;
        cards.quad.push({ m: new THREE.Matrix4().compose(pos, Q, vB.set(sz, sz, sz)), rect: kind, lit: cardLight(pos, n, 0.75 + 0.3 * (pos.y - center.y + Hc) / (2 * Hc)), shape: [0, 0, reducedMotion ? 0 : 0.05, 0] });
      }
    },
    bamboo(row, b) {
      const h = row.scale;
      const pos = new THREE.Vector3(b.x, b.y + h / 2 - 0.2, b.z);
      cards.quad.push({ m: new THREE.Matrix4().compose(pos, Q.identity(), vB.set(h, h, 1)), rect: CELL.bamboo, lit: cardLight(pos, vN.set(0, 0.3, 1).normalize()), shape: [0, 0, reducedMotion ? 0 : 0.18, 1] });
    },
    shrub(row, b) {
      const h = row.scale;
      const pos = new THREE.Vector3(b.x, b.y + h / 2 - 0.15, b.z);
      cards.quad.push({ m: new THREE.Matrix4().compose(pos, Q.identity(), vB.set(h * 1.6, h, 1)), rect: row.seed < 0.5 ? CELL.shrub : CELL.shrub2, lit: cardLight(pos, vN.set(0, 0.5, 1).normalize()), shape: [0, 0, 0, 1], flip: row.seed > 0.75 });
    },
    fartree(row, b) {
      const k = Math.floor(row.seed * 5); const cell = [CELL.palmFar, CELL.palmFar2, CELL.treeFar, CELL.treeFar2, CELL.bambooFar][k];
      const h = row.scale * (k < 2 ? 1.1 : 0.9); const w = h * (cell[2] / cell[3]) * (k < 2 ? 1 : 1.4);
      const pos = new THREE.Vector3(b.x, b.y + h / 2 - 0.3, b.z);
      cards.quad.push({ m: new THREE.Matrix4().compose(pos, Q.identity(), vB.set(w, h, 1)), rect: cell, lit: cardLight(pos, vN.set(0, 0.4, 1).normalize(), 0.8), shape: [0, 0, 0, 1], flip: row.seed * 10 % 1 > 0.5 });
    },
    person(row, b) {
      const pose = Math.floor(row.seed * 8);
      const h = row.scale; const pos = new THREE.Vector3(b.x, b.y + h / 2 - (pose === 5 ? 0.42 : 0.02), b.z);
      const flip = row.side > 0;
      cards.quad.push({ m: new THREE.Matrix4().compose(pos, Q.identity(), vB.set(h / 2, h, 1)), rect: [CELL.person[0] + pose * 128, CELL.person[1], 128, 256], lit: cardLight(pos, vN.set(0, 0.2, 1).normalize()).map((v, i) => (i ? v * 1.4 : v)), shape: [0, 0, 0, 1], flip });
      const P = POSES[pose];
      if (P.hand) {
        const hx = (P.hand[0] / 128 - 0.5) * (h / 2) * (flip ? -1 : 1); const hy = (0.5 - P.hand[1] / 256) * h;
        const phone = P.light === 'phone';
        points.push({ x: pos.x + hx, y: pos.y + hy, z: pos.z + 0.02, size: phone ? 0.1 : 0.12, bob: 0, phase: r(), gate: 0, c: phone ? [0.8, 0.95, 1.3] : [2.2, 1.3, 0.5] });
      }
    },
    krathong(row, b) {
      const pos = new THREE.Vector3(b.x, 0.02, b.z);
      krathongs.push(new THREE.Matrix4().compose(pos, Q.setFromAxisAngle(vA.set(0, 1, 0), row.rotation), vB.set(1, 1, 1)));
      points.push({ x: pos.x, y: 0.33, z: pos.z, size: 0.14, bob: 1, phase: r(), gate: 0, c: [2.4, 1.4, 0.55] });
      streaks.push({ x: pos.x, z: pos.z, h: 0.6, w: 0.4, c: [1.1, 0.6, 0.24], gate: 0 });
    },
    boat(row, b) {
      const F = frameM(b, 0.02, 0);
      solid(boatGeometry(), '#3b2f25', { matrix: F.multiply(new THREE.Matrix4().makeScale(row.scale, 0.45, 1.1)) });
    },
  };
  for (const row of PLACEMENTS) BUILD[row.kind](row, placeOf(row));

  {
    const OFF = [0, 0.3, 1.6, 3, 7, 14, 28, 55, 100, 170];
    const ALB = ['#262521', '#4a463d', '#3c3930', '#262c22', '#20281e', '#1d241c', '#1a211a', '#181f19', '#171d18', '#161b17'];
    const N = 300; const U0 = -0.12;
    for (const side of [-1, 1]) {
      const pos = []; const nor = []; const uv = []; const idx = [];
      for (let i = 0; i <= N; i++) {
        const u = U0 + (i / N) * (1 - U0);
        for (let k = 0; k < OFF.length; k++) {
          const b = bank(u, side, OFF[k]);
          const y = groundY(OFF[k]) + (k > 3 ? Math.sin(i * 0.7 + k * 1.3) * 0.15 + Math.sin(i * 0.13 + k) * 0.3 : 0);
          pos.push(b.x, y, b.z); nor.push(0, 1, 0); uv.push(-1, -1);
        }
      }
      const K = OFF.length;
      for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k; const c = a + K; if (side > 0) idx.push(a, c, a + 1, c, c + 1, a + 1); else idx.push(a, a + 1, c, c, a + 1, c + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      g.computeVertexNormals();
      const p = g.attributes.position; const n = g.attributes.normal;
      const col = new Float32Array(p.count * 3); const lit = new Float32Array(p.count * 4); const c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const k = i % K; vN.fromBufferAttribute(n, i); if (vN.y < 0) vN.negate();
        c.set(ALB[k]).multiplyScalar(0.85 + r() * 0.3);
        warmAt(p.getX(i), p.getY(i), p.getZ(i), vN, wtmp);
        col.set([c.r, c.g, c.b], i * 3); lit.set([coolAt(vN), wtmp[0], wtmp[1], 0], i * 4);
      }
      g.deleteAttribute('normal');
      g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aLit', new THREE.BufferAttribute(lit, 4));
      solids.push(g);
    }
  }

  const solidMat = solidMaterial(U, facade);
  const town = new THREE.Mesh(mergeGeometries(solids), solidMat); town.name = 'riverside-solids';
  group.add(town);

  const cardMesh = (list, geo, strip) => {
    const mesh = new THREE.InstancedMesh(geo, cardMaterial(U, atlas, strip), list.length);
    const rect = new Float32Array(list.length * 4); const lit = new Float32Array(list.length * 4); const shape = new Float32Array(list.length * 4);
    list.forEach((c, i) => {
      mesh.setMatrixAt(i, c.m);
      const [x, y, w, h] = c.rect;
      rect.set(c.flip ? [(x + w) / ATLAS, 1 - (y + h) / ATLAS, -w / ATLAS, h / ATLAS] : [x / ATLAS, 1 - (y + h) / ATLAS, w / ATLAS, h / ATLAS], i * 4);
      lit.set([c.lit[0], c.lit[1], c.lit[2], r()], i * 4); shape.set(c.shape, i * 4);
    });
    geo.setAttribute('aRect', new THREE.InstancedBufferAttribute(rect, 4)); geo.setAttribute('aLit', new THREE.InstancedBufferAttribute(lit, 4)); geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 4));
    mesh.frustumCulled = false;
    return mesh;
  };
  group.add(cardMesh(cards.quad, new THREE.PlaneGeometry(1, 1), false), cardMesh(cards.strip, stripGeometry(), true));

  const kMesh = new THREE.InstancedMesh(krathongGeometry(), solidMaterial(U, facade), krathongs.length);
  krathongs.forEach((m, i) => kMesh.setMatrixAt(i, m)); kMesh.frustumCulled = false;
  group.add(kMesh);

  {
    const lg = mergeGeometries([new THREE.SphereGeometry(0.2, 10, 7).scale(1, 1.25, 1), new THREE.CylinderGeometry(0.09, 0.09, 0.08, 6).translate(0, 0.27, 0), new THREE.CylinderGeometry(0.004, 0.004, 0.5, 3).translate(0, 0.55, 0)].map((g, i) => {
      g.deleteAttribute('normal'); g.deleteAttribute('uv');
      g.setAttribute('aColor', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(i ? 0.1 : 1), 3)); return g;
    }));
    const mesh = new THREE.InstancedMesh(lg, lanternMaterial(U), lanterns.length);
    const gates = new Float32Array(lanterns.length);
    lanterns.forEach((l, i) => { mesh.setMatrixAt(i, M.compose(vA.set(l.x, l.y, l.z), Q.identity(), vB.setScalar(l.s))); mesh.setColorAt(i, new THREE.Color(...l.c)); gates[i] = l.gate; });
    lg.setAttribute('aGate', new THREE.InstancedBufferAttribute(gates, 1));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(points.flatMap((p) => [p.size, p.bob, p.phase, p.gate]), 4));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(points.flatMap((p) => p.c), 3));
    const pts = new THREE.Points(g, pointsMaterial(U)); pts.frustumCulled = false;
    group.add(pts);
  }
  {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const mesh = new THREE.InstancedMesh(geo, streakMaterial(U), streaks.length);
    const c = new Float32Array(streaks.length * 3); const gt = new Float32Array(streaks.length * 2);
    streaks.forEach((s, i) => {
      const yaw = Math.atan2(cam.x - s.x, cam.z - s.z);
      mesh.setMatrixAt(i, M.compose(vA.set(s.x, 0.13, s.z), Q.setFromAxisAngle(vB.set(0, 1, 0), yaw), vB.set(s.w, 1, 2.5 + s.h * 2.2)));
      c.set(s.c, i * 3); gt.set([s.gate, r() * 20], i * 2);
    });
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); geo.setAttribute('aG', new THREE.InstancedBufferAttribute(gt, 2));
    mesh.frustumCulled = false; mesh.renderOrder = 1;
    group.add(mesh);
  }

  // the stage reflects six lights in the water shader: the first waterfront houses in view on each bank
  const lights = [-1, 1].flatMap((side) => reflect.filter((l) => l.side === side && l.u > 0.07).sort((a, b) => a.u - b.u).slice(0, 3));

  return {
    group, lights,
    update(t, ceremony) {
      U.uTime.value = reducedMotion ? 0 : t;
      U.uCeremony.value = ceremony;
      U.uAmount.value = ceremony * 1.04;
      U.uWindows.value = 0.42 + 0.4 * ceremony;
    },
  };
}
