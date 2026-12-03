// stage-projection.js — main projector view (3rd person / near-isometric river).
// Night river, opening ceremony, synchronised krathongs arriving from phones.
import * as THREE from 'three';
import {
  createRenderer, createWater, createSky, createLanterns, createSkyline, createFarLights,
  createFireflies, createTemple, floatPose, floatQuat, adaptivePixelRatio, prefersReducedMotion,
  glowTexture, nightEnvironment, MOON_LIGHT_DIR, PALETTE, createClock,
} from './scene-env.js';
import { createKrathong, HOST_COLORS, KRATHONG_TOP } from './krathong-model.js';
import { createFleet } from './krathong-fleet.js';
import { SignLayer } from './sign-labels.js';
import { getWish } from './language-data.js';
import { audio } from './audio.js';
import { assetFlags } from './assets.js';
import { svgIcon, svgMark } from './icons.js';

const params = new URLSearchParams(location.search);
const MAX_KRATHONGS = Number(params.get('max')) || 300;
const $ = (s) => document.querySelector(s);

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */
const canvas = $('#stage-canvas');
// Projectors are usually 1080p: render at 1x and let MSAA smooth the edges.
const env = createRenderer(canvas, { pixelRatio: Number(params.get('pr')) || 1, bloomStrength: 0.4, bloomScale: 0.4, msaa: Number(params.get('msaa') ?? 4) });
const { scene, camera, renderer } = env;
const reducedMotion = prefersReducedMotion();
const envMap = nightEnvironment(renderer);
scene.fog = new THREE.Fog(PALETTE.mist, 70, 280);
camera.fov = 40;
camera.position.set(0, 13, 30);
camera.lookAt(0, 0, -40);
camera.updateProjectionMatrix();

const water = createWater({ size: 900, segments: 128, fogNear: 70, fogFar: 270, rippleFadeRange: [45, 120] });
scene.add(water.mesh);
const sky = createSky({ radius: 620, stars: 420 });
scene.add(sky.group);
const lanterns = createLanterns({ count: 90 });
scene.add(lanterns.points);
const skyline = createSkyline({ z: -300, gap: [-52, 70] });
scene.add(skyline.group);
scene.add(createTemple({ x: 8, z: -282, width: 116, water }).mesh);
const fireflies = createFireflies({ count: 40, spread: 70, center: new THREE.Vector3(0, 0, -18), height: 4 });
scene.add(fireflies.points);

// a projector washes out blacks, so the ambient is lifted until midtones read from the back of the room
scene.add(new THREE.HemisphereLight(0x93a7c0, 0x121c1c, 1.3));
const moonLight = new THREE.DirectionalLight(0xdfe7f2, 1.2);
moonLight.position.copy(MOON_LIGHT_DIR).multiplyScalar(80);
scene.add(moonLight);

// River path (CatmullRomCurve3) from the pier to the horizon
const curve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 4), new THREE.Vector3(-1.5, 0, -4), new THREE.Vector3(2.5, 0, -15),
  new THREE.Vector3(-3, 0, -30), new THREE.Vector3(4, 0, -50), new THREE.Vector3(-4, 0, -77),
  new THREE.Vector3(3, 0, -110), new THREE.Vector3(-1, 0, -148), new THREE.Vector3(-3, 0, -195),
], false, 'catmullrom', 0.4);
const CURVE_LEN = curve.getLength();
const halfWidth = (u) => 15 + u * 22;

const _fp = new THREE.Vector3(); const _ft = new THREE.Vector3(); const _fn = new THREE.Vector3();
function frameAt(u) {
  const p = curve.getPointAt(Math.min(1, Math.max(0, u)), _fp);
  const tan = curve.getTangentAt(Math.min(1, Math.max(0, u)), _ft);
  const n = _fn.set(-tan.z, 0, tan.x).normalize();
  return { p, tan, n };
}

/* ---------- river banks ---------- */
function buildBanks() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x14231f, roughness: 1 });
  for (const side of [-1, 1]) {
    const pos = []; const idx = [];
    const N = 90; const rows = 6;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const { p, n } = frameAt(u);
      for (let r = 0; r < rows; r++) {
        const off = halfWidth(u) + (r === 0 ? 0 : Math.pow(r / (rows - 1), 1.6) * 160) + Math.sin(i * 1.7 + side) * 0.8;
        const y = r === 0 ? -0.2 : 0.35 + r * 0.4 + Math.sin(i * 0.9 + r) * 0.2;
        pos.push(p.x + n.x * off * side, y, p.z + n.z * off * side);
      }
    }
    // extend behind the camera
    for (let i = 0; i < N; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r; const b = a + rows;
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));
  }
  // near shore under the camera / around the pier
  const near = new THREE.Mesh(new THREE.PlaneGeometry(200, 40), mat);
  near.rotation.x = -Math.PI / 2; near.position.set(0, 0.3, 30);
  group.add(near);
  // trees (dark silhouettes)
  const treeGeo = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = treeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i);
      const k = 1 + Math.sin(x * 4.1 + y * 2.3) * 0.1 + Math.sin(z * 5.3 - y * 3.1) * 0.08;
      p.setXYZ(i, x * k, (y < 0 ? y * 0.55 : y * 0.9) * k, z * k);
    }
    treeGeo.computeVertexNormals();
  }
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 2, 5);
  const treeM = new THREE.MeshStandardMaterial({ color: 0x10201b, roughness: 1 });
  const trees = new THREE.InstancedMesh(treeGeo, treeM, 240);
  const trunks = new THREE.InstancedMesh(trunkGeo, treeM, 120);
  const d = new THREE.Object3D();
  for (let i = 0; i < 120; i++) {
    const u = 0.12 + Math.random() * 0.85; const side = i % 2 ? 1 : -1;
    const { p, n } = frameAt(u);
    const off = halfWidth(u) + 7 + Math.random() * 30;
    const s = 1.2 + Math.random() * 1.6 + u * 2;
    const x = p.x + n.x * off * side; const z = p.z + n.z * off * side;
    d.position.set(x, 2 + s * 0.8, z);
    d.scale.set(s, s * (1 + Math.random() * 0.5), s); d.rotation.set(0, Math.random() * 6, 0); d.updateMatrix();
    trees.setMatrixAt(i * 2, d.matrix);
    d.position.set(x + (Math.random() - 0.5) * s * 1.4, 2 + s * (0.3 + Math.random() * 0.5), z + (Math.random() - 0.5) * s * 1.4);
    d.scale.setScalar(s * (0.55 + Math.random() * 0.25)); d.rotation.set(0, Math.random() * 6, 0); d.updateMatrix();
    trees.setMatrixAt(i * 2 + 1, d.matrix);
    d.position.set(x, 1, z); d.scale.set(1, 1, 1); d.updateMatrix();
    trunks.setMatrixAt(i, d.matrix);
  }
  group.add(trees, trunks);
  return group;
}
scene.add(buildBanks());

/* ---------- bank lamps ---------- */
const bankLamps = [];
{
  const postM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9 });
  const postG = new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6);
  for (let i = 0; i < 18; i++) {
    const u = 0.02 + i * 0.045; const side = i % 2 ? 1 : -1;
    const { p, n } = frameAt(u);
    const off = halfWidth(u) + 1.2;
    const x = p.x + n.x * off * side; const z = p.z + n.z * off * side;
    const post = new THREE.Mesh(postG, postM); post.position.set(x, 1.3, z); scene.add(post);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xf2c48a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.2 }));
    glow.position.set(x, 2.55, z); glow.scale.setScalar(1.1);
    scene.add(glow);
    bankLamps.push({ x, z, glow });
  }
}

/* ---------- pier (ท่าน้ำ) ---------- */
{
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3122, roughness: 0.85 });
  const pier = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 0.62), wood);
    plank.position.set(0, 0.55, 6.2 + i * 0.68);
    pier.add(plank);
  }
  for (const x of [-5.8, 5.8]) {
    for (const z of [6.0, 11.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.6, 8), wood);
      post.position.set(x, 0.3, z); pier.add(post);
    }
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xf2c48a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 }));
    lamp.position.set(x, 1.8, 6.0); lamp.scale.setScalar(1.2);
    pier.add(lamp);
  }
  scene.add(pier);
  const pierLight = new THREE.PointLight(0xf2c48a, 5, 18, 1.5);
  pierLight.position.set(0, 3, 7);
  scene.add(pierLight);
}

/* ------------------------------------------------------------------ */
/* Ceremony state                                                      */
/* ------------------------------------------------------------------ */
const clock = createClock();
let pushAt = -1;
const look = { ceremony: 0, target: 0, lanterns: 0.04, lanternsTarget: 0.04 };
function setCeremonyLook(opened, instant = false) {
  look.target = opened ? 1 : 0;
  look.lanternsTarget = opened ? 0.7 : 0.04;
  if (instant) { look.ceremony = look.target; look.lanterns = look.lanternsTarget; }
  $('#waiting').style.opacity = opened ? '0' : '1';
}
function applyLook(dt) {
  look.ceremony += (look.target - look.ceremony) * Math.min(1, dt * 0.35);
  look.lanterns += (look.lanternsTarget - look.lanterns) * Math.min(1, dt * 0.18);
  const c = look.ceremony;
  water.uniforms.uCeremony.value = c;
  sky.uniforms.uCeremony.value = c;
  lanterns.uniforms.uAmount.value = look.lanterns;
  lanterns.uniforms.uBright.value = 0.3 + 0.4 * c;
  renderer.toneMappingExposure = 0.94 + 0.12 * c;
  for (const b of bankLamps) b.glow.material.opacity = 0.16 + 0.12 * c;
}

/* ------------------------------------------------------------------ */
/* Krathong loop: everyone's krathong keeps drifting round, never vanishes */
/* ------------------------------------------------------------------ */
const loopCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 4.5), new THREE.Vector3(-7, 0, -3), new THREE.Vector3(-11, 0, -17),
  new THREE.Vector3(-11, 0, -34), new THREE.Vector3(-5, 0, -50), new THREE.Vector3(5, 0, -54),
  new THREE.Vector3(12, 0, -40), new THREE.Vector3(12, 0, -20), new THREE.Vector3(8, 0, -5),
], true, 'catmullrom', 0.5);
const LOOP_SAMPLES = 1024;
const loopP = new Float32Array(LOOP_SAMPLES * 2);
const loopT = new Float32Array(LOOP_SAMPLES * 2);
for (let i = 0; i < LOOP_SAMPLES; i++) {
  const p = loopCurve.getPointAt(i / LOOP_SAMPLES); const t = loopCurve.getTangentAt(i / LOOP_SAMPLES);
  loopP[i * 2] = p.x; loopP[i * 2 + 1] = p.z; loopT[i * 2] = t.x; loopT[i * 2 + 1] = t.z;
}
const loopOut = { x: 0, z: 0, tx: 0, tz: 0 };
function loopAt(u) {
  const f = (((u % 1) + 1) % 1) * LOOP_SAMPLES;
  const i = Math.floor(f); const j = (i + 1) % LOOP_SAMPLES; const k = f - i;
  loopOut.x = loopP[i * 2] + (loopP[j * 2] - loopP[i * 2]) * k;
  loopOut.z = loopP[i * 2 + 1] + (loopP[j * 2 + 1] - loopP[i * 2 + 1]) * k;
  loopOut.tx = loopT[i * 2] + (loopT[j * 2] - loopT[i * 2]) * k;
  loopOut.tz = loopT[i * 2 + 1] + (loopT[j * 2 + 1] - loopT[i * 2 + 1]) * k;
  return loopOut;
}
const LAP_SECONDS = Number(params.get('lap')) || 300; // one slow lap ≈ 5 minutes

// deterministic per-id numbers so every stage screen shows the same layout
function hash01(str, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}

const fleet = createFleet(scene, MAX_KRATHONGS + 5, { envMap });
const signs = new SignLayer(document.body, camera, { refDistance: 30, minScale: 0.7, maxScale: 1.05, nearCount: 12, minTop: 0.3 });
const floating = [];
let count = 0;


/**
 * @param {object} data  spawn_krathong payload
 * @param {object} opt   { elapsed (seconds since it was launched), entry (effects), ceremony (host glide) }
 */
function spawnKrathong(data, opt = {}) {
  if (floating.some((f) => f.data.id === data.id)) return null;
  // make room: retire the oldest non-host krathong when full
  const live = floating.filter((f) => !f.retiring);
  if (live.length >= MAX_KRATHONGS) {
    const oldest = live.filter((f) => !f.isHost).sort((a, b) => a.bornAt - b.bornAt)[0];
    if (oldest) oldest.retiring = true; else return null;
  }
  const isHost = !!data.isHost;
  let slot = -1; let model = null;
  if (isHost) {
    model = createKrathong({ colors: data.colors, isHost: true, sign: false, smoke: 0, envMap });
    scene.add(model.group);
  } else {
    slot = fleet.alloc();
    if (slot < 0) return null;
    fleet.setColors(slot, data.colors);
  }
  const id = String(data.id);
  const speed = (1 / LAP_SECONDS) * (0.88 + hash01(id, 1) * 0.24);
  const elapsed = opt.elapsed || 0;
  const f = {
    data, slot, model, isHost, id,
    nx: 0, nz: 0,
    scale: isHost ? 1.5 : 1,
    speed,
    u0: hash01(id, 4) * 0.025,
    u: 0,
    lane: isHost ? 0 : (hash01(id, 2) - 0.5) * 9,
    push: 0,
    phase: hash01(id, 3) * 10,
    entry: opt.entry ? 0 : 1,
    retiring: false,
    retire: 1,
    bornAt: Date.now() - elapsed * 1000,
    born: performance.now() - elapsed * 1000, // local monotonic clock
  };
  floating.push(f);
  signs.add(id, {
    image: data.handwritingImageBase64 || null,
    name: data.displayName || (isHost ? 'ลอยกระทง · ロイクラトン' : ''),
    isHost,
  });
  f.u = loopU(f, performance.now());
  const p = loopAt(f.u);
  f.x = p.x; f.z = p.z;
  if (opt.entry) {
    if (document.hidden) f.entry = 1;
    else if (!reducedMotion) {
      water.splash(p.x, p.z, { radius: 3.4, life: 2.8, strength: 1, wavelength: 0.34 });
      water.splash(p.x, p.z, { radius: 6, life: 3.8, delay: 0.45, strength: 0.55, wavelength: 0.46 });
    }
    audio.chime();
  }
  return f;
}

/**
 * Position along the loop from wall-clock age only (frame-rate independent):
 * a quick glide out from the pier for the first seconds, then a slow drift.
 */
// reduced motion keeps the same glide distance (GAIN * T / 2) but spreads it over a slower, longer glide
const GLIDE_T = reducedMotion ? 18 : 6.5; const GLIDE_GAIN = 78 / GLIDE_T;
function loopU(f, nowMs) {
  const age = Math.max(0, (nowMs - f.born) / 1000);
  const a = Math.min(age, GLIDE_T);
  const glide = GLIDE_GAIN * (a - (a * a) / (2 * GLIDE_T));
  return f.u0 + f.speed * (age + glide);
}

function removeKrathong(f) {
  if (f.model) { scene.remove(f.model.group); f.model.dispose(); } else fleet.release(f.slot);
  signs.remove(f.id);
  floating.splice(floating.indexOf(f), 1);
}

const mat4 = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const posV = new THREE.Vector3();
const sclV = new THREE.Vector3();
const anchors = [];
const lampLights = [];
const ROCK = reducedMotion ? 0.4 : 1.8;

function updateKrathongs(t, dt) {
  const n = floating.length;
  // separation: push krathongs sideways when they get close
  for (let i = 0; i < n; i++) floating[i].push *= Math.max(0, 1 - dt * 0.15);
  for (let i = 0; i < n; i++) {
    const a = floating[i];
    for (let j = i + 1; j < n; j++) {
      const b = floating[j];
      const dx = a.x - b.x; const dz = a.z - b.z;
      const min = 1.6 * (a.scale + b.scale) + 0.6; // keep krathongs well apart
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const k = (min - Math.sqrt(d2)) / min * dt * 2.2;
        const side = (a.lane + a.push) >= (b.lane + b.push) ? 1 : -1;
        a.push += side * k; b.push -= side * k;
      }
    }
  }
  anchors.length = 0;
  const nowMs = performance.now();
  for (let i = floating.length - 1; i >= 0; i--) {
    const f = floating[i];
    f.u = loopU(f, nowMs);
    if (f.retiring) {
      f.retire -= dt / 2.5;
      if (f.retire <= 0) { removeKrathong(f); continue; }
    }
    f.entry = Math.min(1, f.entry + dt / 1.3);
    f.push = Math.max(-5, Math.min(5, f.push));
    const L = loopAt(f.u);
    const nx = -L.tz; const nz = L.tx; // normal (unnormalised tangent is ~unit)
    const lat = f.lane + f.push;
    const x = L.x + nx * lat; const z = L.z + nz * lat;
    f.x = x; f.z = z;
    const y = floatPose(f, x, z, t * water.motion, dt, ROCK) - (1 - f.entry) * 0.6;
    const pop = f.entry < 1 && !reducedMotion ? 1 + Math.sin(f.entry * Math.PI) * 0.25 : 1;
    const sc = f.scale * Math.min(1, f.entry * 1.4) * pop * Math.max(0, f.retire);
    floatQuat(quat, f, Math.atan2(L.tx, L.tz) + (reducedMotion ? 0 : Math.sin(t * 0.15 + f.phase) * 0.6));
    if (f.model) {
      f.model.group.position.set(x, y, z);
      f.model.group.quaternion.copy(quat);
      f.model.group.scale.setScalar(sc);
      f.model.update(t, dt);
    } else {
      fleet.setMatrix(f.slot, mat4.compose(posV.set(x, y, z), quat, sclV.set(sc, sc, sc)));
    }
    const vis = f.entry * Math.max(0, f.retire);
    anchors.push({ id: f.id, x, y: y + KRATHONG_TOP * f.scale + 0.2, z, alpha: vis < 1 ? vis : 1, scale: f.isHost ? 1.2 : 1 });
  }
  fleet.commit(t);
  signs.update(anchors);
  for (let i = 0; i < 6; i++) {
    const lamp = (lampLights[i] ||= { x: bankLamps[i].x, y: 0, z: bankLamps[i].z, w: 0 });
    lamp.w = 0.35 + 0.2 * look.ceremony;
  }
  water.setLights(lampLights);
}

const farLights = (() => {
  const N = 128; const U0 = 0.4; const U1 = 0.98;
  const lut = new Float32Array(N * 5);
  for (let i = 0; i < N; i++) {
    const u = U0 + (i / (N - 1)) * (U1 - U0);
    const { p, n } = frameAt(u);
    lut.set([p.x, p.z, n.x, n.z, halfWidth(u)], i * 5);
  }
  const lights = createFarLights({
    count: 170, speed: 0.004, scale: 560, fadeNear: 80, fadeFar: 300,
    place(alongUnit, laneSigned, out) {
      const o = Math.min(N - 1, Math.floor(alongUnit * N)) * 5;
      const off = laneSigned * lut[o + 4] * 0.7;
      out.x = lut[o] + lut[o + 2] * off; out.z = lut[o + 1] + lut[o + 3] * off;
    },
  });
  scene.add(lights.group);
  return { update(t) { lights.update(t); lights.uniforms.uAmount.value = 0.3 + 0.7 * look.ceremony; } };
})();

/* ------------------------------------------------------------------ */
/* HUD                                                                 */
/* ------------------------------------------------------------------ */
function setCount(n) {
  count = n;
  $('#count').textContent = String(n);
}

function feed(data) {
  const wish = getWish(data.selectedWishId);
  const learnTh = data.languageMode === 'JP_TO_TH';
  const name = data.displayName || (data.isHost ? 'พิธีกร · 司会' : 'ผู้ร่วมงาน · 参加者');
  const wishTx = wish ? (learnTh ? wish.th : wish.ja) : (data.customWish || '');
  const el = document.createElement('div');
  el.className = 'feed-item';
  const mark = document.createElement('span'); mark.innerHTML = svgMark(30);
  const box = document.createElement('div'); box.style.minWidth = '0';
  const n = document.createElement('div'); n.className = 'n'; n.textContent = name;
  const w = document.createElement('div'); w.className = 'w'; w.textContent = wishTx;
  box.append(n, w);
  el.append(mark.firstElementChild, box);
  const list = $('#feed');
  list.appendChild(el);
  while (list.children.length > 4) list.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 14000);
}

function refreshQr(url) {
  $('#qrImg').src = '/qr.svg?t=' + Date.now();
  if (url) $('#qrUrl').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function showLesson(lesson) {
  const box = $('#lesson');
  const w = lesson && getWish(lesson.wishId);
  if (!w) { box.classList.remove('on'); return; }
  box.innerHTML = '';
  const make = (cls, text, tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const cat = make('cat', `${w.category.th} · ${w.category.ja}`);
  cat.insertAdjacentHTML('afterbegin', svgIcon(w.id, 28));
  box.append(cat);
  const cols = make('cols', '');
  const th = make('col', '');
  th.append(make('lbl', 'ภาษาไทย · タイ語'), make('tx th', w.th), make('rd', w.thPhonetic));
  const ja = make('col', '');
  ja.append(make('lbl', 'ภาษาญี่ปุ่น · 日本語'), make('tx ja', w.ja), make('kn ja', w.jaKana), make('rd', w.romaji));
  cols.append(th, ja);
  box.append(cols, make('en', w.en));
  box.classList.add('on');
}

let bannerTimer = 0;
function showBanner() {
  const b = $('#banner');
  b.classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('on'), 8000);
}

/* ------------------------------------------------------------------ */
/* Ceremony                                                            */
/* ------------------------------------------------------------------ */
let opened = false;
function openCeremony(hostData) {
  opened = true;
  $('#waiting').style.opacity = '0';
  const f = spawnKrathong({ ...hostData, isHost: true }, { entry: true, ceremony: true });
  if (f) { pushAt = clock.elapsedTime; hostAt.set(f.x, 0, f.z); }
  setTimeout(() => {
    const pos = f ? { x: f.x, z: f.z } : { x: 0, z: -12 };
    f?.model?.flash();
    if (!document.hidden) water.ceremonyRipple(pos.x, pos.z, reducedMotion ? 0.5 : 1);
    setCeremonyLook(true);
    showBanner();
    audio.fanfare();
    setTimeout(() => audio.setMode('festival'), 1800);
  }, 5600);
  feed({ ...hostData, isHost: true });
}

/* ------------------------------------------------------------------ */
/* Socket                                                              */
/* ------------------------------------------------------------------ */
const socket = window.io ? window.io({ transports: ['websocket', 'polling'] }) : null;
if (socket) {
  socket.on('connect', () => socket.emit('join', { role: 'stage' }));
  socket.on('river_snapshot', (snap) => {
    // full resync (also after reconnect)
    for (const f of [...floating]) removeKrathong(f);
    opened = snap.opened || snap.opening;
    setCeremonyLook(snap.opened, true);
    if (snap.opened && audioStarted) audio.setMode('festival');
    refreshQr(snap.joinUrl);
    showLesson(snap.lesson);
    const now = snap.now || Date.now();
    if (snap.hostKrathong && snap.opened) {
      spawnKrathong(snap.hostKrathong, { elapsed: (now - snap.hostKrathong.receivedAt) / 1000 + 30 });
    } else if (snap.opening && snap.hostKrathong) {
      openCeremony(snap.hostKrathong);
    }
    for (const k of snap.krathongs || []) spawnKrathong(k, { elapsed: (now - k.receivedAt) / 1000 });
  });
  socket.on('ceremony_open', ({ krathong }) => openCeremony(krathong));
  socket.on('ceremony_state', (s) => {
    if (s.opened) { if (!look.target) setCeremonyLook(true); }
    else if (!s.opening && opened) { opened = false; setCeremonyLook(false); if (audioStarted) audio.setMode('calm'); }
  });
  socket.on('spawn_krathong', (k) => { spawnKrathong(k, { entry: true }); feed(k); });
  socket.on('stats', (s) => setCount(s.floated));
  socket.on('remove_krathong', ({ id }) => { const f = floating.find((x) => x.id === id); if (f) { f.retiring = true; f.retire = Math.min(f.retire, 0.4); } });
  socket.on('river_clear', () => floating.forEach((f) => { if (!f.isHost) f.retiring = true; }));
  socket.on('river_reset', () => { floating.forEach((f) => { f.retiring = true; }); opened = false; setCeremonyLook(false); if (audioStarted) audio.setMode('calm'); showLesson(null); });
  audio.onMusicFail = () => socket.emit('bgm_failed');
  socket.on('bgm_changed', async () => { await audio.reloadBgm(); if (audioStarted) audio.setMode(look.target ? 'festival' : 'calm'); });
  socket.on('lesson', showLesson);
  socket.on('join_url', ({ url }) => refreshQr(url));
  socket.on('stage_control', ({ action, value }) => {
    if (action === 'qr_big') $('#qr').classList.add('big');
    if (action === 'qr_small') $('#qr').classList.remove('big');
    if (action === 'music_off') audio.setVolume(0);
    if (action === 'music_on') audio.setVolume(0.8);
    if (action === 'volume' && typeof value === 'number') audio.setVolume(value);
    if (action === 'labels_all') signs.setMode('auto');
    if (action === 'labels_near') signs.setMode('near');
    if (action === 'labels_off') signs.setMode('off');
  });
} else {
  refreshQr('');
}

/* ------------------------------------------------------------------ */
/* Start overlay, keyboard, demo mode                                  */
/* ------------------------------------------------------------------ */
let audioStarted = false;
async function start() {
  $('#start').hidden = true;
  try { await audio.init(); await audio.reloadBgm(); audioStarted = true; audio.setMode(look.target ? 'festival' : 'calm'); } catch (e) { console.warn(e); }
  try { await document.documentElement.requestFullscreen?.(); } catch { /* user can press F */ }
}
$('#start').addEventListener('click', start);
if (new URLSearchParams(location.search).get('autostart') === '1') $('#start').hidden = true;

let demoTimer = 0;
const DEMO_NAMES = ['ทานากะ', 'ซาโต้', 'ソムチャイ', 'プロイ', 'ยามาดะ', 'ナッタポン', 'ซากุระ', 'シリポーン'];
const DEMO_COLORS = [['#5B7F45', '#8DAA5B', '#3E6B3A', '#E9A23B'], ['#254039', '#D98BA0', '#3E6B3A', '#EFE9DA'], ['#3E6B3A', '#E9A23B', '#254039', '#D9782D'], ['#5B7F45', '#EFE9DA', '#3E5BA9', '#D98BA0'], ['#254039', '#C9A55C', '#8DAA5B', '#9E2B25']];
function demoKrathong(i) {
  const c = DEMO_COLORS[i % DEMO_COLORS.length];
  const wishIds = ['research_fast', 'study_well', 'good_health', 'happiness', 'success'];
  return {
    id: `demo_${Date.now()}_${i}`, isHost: false, languageMode: i % 2 ? 'JP_TO_TH' : 'TH_TO_JP', selectedWishId: wishIds[i % 5],
    colors: { base: c[0], innerPetal: c[1], outerPetal: c[2], flower: c[3] },
    handwritingImageBase64: null, displayName: DEMO_NAMES[i % DEMO_NAMES.length], receivedAt: Date.now(),
  };
}
function toggleDemo() {
  if (demoTimer) { clearInterval(demoTimer); demoTimer = 0; return; }
  if (!opened) openCeremony({ id: `demo_host_${Date.now()}`, isHost: true, colors: HOST_COLORS, displayName: 'ลอยกระทง', handwritingImageBase64: null });
  let i = 0;
  demoTimer = setInterval(() => { const k = demoKrathong(i++); spawnKrathong(k, { entry: true }); feed(k); setCount(count + 1); }, Number(params.get('demoMs')) || 2600);
}
if (new URLSearchParams(location.search).get('demo') === '1') {
  const begin = () => setTimeout(toggleDemo, 500);
  if (socket) socket.once('river_snapshot', begin); else begin();
}

let cursorTimer = 0;
window.addEventListener('mousemove', () => {
  document.body.classList.add('show-cursor');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.remove('show-cursor'), 2500);
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  if (k === 'm') audio.setVolume(audio.volume > 0 ? 0 : 0.8);
  if (k === 'q') $('#qr').classList.toggle('big');
  if (k === 'h') $('#hud').hidden = !$('#hud').hidden;
  if (k === 'd') toggleDemo();
  if (k === 'l') signs.setMode({ auto: 'all', all: 'near', near: 'off', off: 'auto' }[signs.mode] || 'auto');
});

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */
const governor = adaptivePixelRatio(renderer, env.resize, { min: 0.6, step: 0.15, fps: 45 });

const camPos = new THREE.Vector3(); const camLook = new THREE.Vector3();
const pushPos = new THREE.Vector3(); const pushLook = new THREE.Vector3(); const hostAt = new THREE.Vector3(0, 0, 0);
const PUSH = { in: 4.5, hold: 8.5, out: 5 };
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
function aimCamera(t, dt) {
  camPos.set(reducedMotion ? 0 : Math.sin(t * 0.05) * 1.2, 13 + (reducedMotion ? 0 : Math.sin(t * 0.07) * 0.3), 30);
  camLook.set(0, 0, -40);
  if (pushAt >= 0 && !reducedMotion) {
    const s = t - pushAt;
    const w = smooth(s / PUSH.in) * (1 - smooth((s - PUSH.hold) / PUSH.out)) * 0.86;
    const host = floating.find((f) => f.isHost);
    if (host) hostAt.lerp(pushLook.set(host.x, 0, host.z), Math.min(1, dt * 1.5));
    camPos.lerp(pushPos.set(hostAt.x * 0.5, 5.4, hostAt.z + 15), w);
    camLook.lerp(pushLook.set(hostAt.x, 0.8, hostAt.z - 4), w);
    if (s > PUSH.hold + PUSH.out) pushAt = -1;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.updateMatrixWorld();
}

// A hidden tab gets no frames, so fades and arrivals queue up. On return, converge at once instead of
// playing the backlog: finish every retiring krathong, snap long-overdue arrivals, drop stale ripples.
function converge() {
  const now = performance.now();
  for (const f of [...floating]) {
    if (f.retiring) removeKrathong(f);
    else if (f.entry < 1 && now - f.born > 1500) f.entry = 1;
  }
  water.clearRipples();
  clock.getDelta();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) converge(); });

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  water.update(t); sky.update(t); lanterns.update(t); fireflies.update(t);
  applyLook(dt);
  farLights.update(t);
  aimCamera(t, dt);
  updateKrathongs(t, dt);
  env.render();
  governor.tick(dt);
}
frame();
window.addEventListener('resize', env.resize);
window.__stage = { spawnKrathong, openCeremony, floating, toggleDemo, renderer, signs, env, scene, water, sky, fleet, converge };
assetFlags(); // warm the optional-asset lookup
