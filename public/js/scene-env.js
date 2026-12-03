import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const PALETTE = {
  midnight: '#090E19', river: '#142331', jade: '#254039', gold: '#D4B477', ivory: '#F5F0E6', mist: '#33465A',
};
export const MOON_DIR = new THREE.Vector3(-0.1554, 0.1149, -0.9811).normalize();
export const MOON_LIGHT_DIR = new THREE.Vector3(-0.35, 0.62, -0.7).normalize();
export const MAX_WATER_LIGHTS = 24;
export const MAX_RIPPLES = 10;

export const prefersReducedMotion = () => !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
export const ambientMotion = () => (prefersReducedMotion() ? 0.06 : 1);

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let glowTex = null;
export function glowTexture() {
  if (!glowTex) {
    glowTex = canvasTexture(128, 128, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(255,250,236,1)');
      r.addColorStop(0.18, 'rgba(255,232,190,0.7)');
      r.addColorStop(0.5, 'rgba(240,190,120,0.16)');
      r.addColorStop(1, 'rgba(230,170,90,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
  }
  return glowTex;
}

/** Tiny replacement for the deprecated THREE.Clock. */
export function createClock() {
  const start = performance.now();
  let last = start;
  return {
    elapsedTime: 0,
    getDelta() {
      const now = performance.now();
      const d = (now - last) / 1000;
      last = now;
      this.elapsedTime = (now - start) / 1000;
      return d;
    },
  };
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

const POST_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const DOWN_FRAG = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
  void main() {
    vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
            + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.25;
    float l = max(c.r, max(c.g, c.b));
    if (uThreshold > 0.0) c *= smoothstep(uThreshold - 0.15, uThreshold + 0.35, l);
    gl_FragColor = vec4(c, 1.0);
  }`;
const UP_FRAG = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
            + texture2D(tSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb) * 0.25;
    gl_FragColor = vec4(c, 1.0);
  }`;
const OUT_FRAG = /* glsl */`
  uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uStrength; varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uStrength, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // dark gradients band badly on projectors: dither after the transfer curve
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }`;

/**
 * Scene → one MSAA half-float target (resolved once) → small dual-filter bloom chain → tone-mapped output.
 * Replaces EffectComposer + UnrealBloomPass, which cloned the MSAA target, blended the bloom back into it
 * and ran the blur at half resolution whatever `scale` said.
 */
function createPost(renderer, { strength, scale, msaa, threshold = 0.95, levels = 5 }) {
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa });
  const mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const quad = new FullScreenQuad();
  const mat = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ uniforms, vertexShader: POST_VERT, fragmentShader, depthTest: false, depthWrite: false, ...extra });
  const down = mat(DOWN_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } }, { toneMapped: false });
  const up = mat(UP_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, { toneMapped: false, blending: THREE.AdditiveBlending });
  const out = mat(OUT_FRAG, { tScene: { value: sceneRT.texture }, tBloom: { value: mips[0].texture }, uStrength: { value: strength } });
  const pass = (m, src, dst) => {
    m.uniforms.tSrc.value = src.texture;
    m.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
    quad.material = m;
    renderer.setRenderTarget(dst);
    quad.render(renderer);
  };
  return {
    uniforms: out.uniforms, target: sceneRT,
    setSize(w, h) {
      sceneRT.setSize(w, h);
      let mw = Math.max(1, Math.round(w * scale)); let mh = Math.max(1, Math.round(h * scale));
      for (const m of mips) { m.setSize(mw, mh); mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); }
    },
    render(scene, camera) {
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      down.uniforms.uThreshold.value = threshold;
      pass(down, sceneRT, mips[0]);
      down.uniforms.uThreshold.value = 0;
      for (let i = 1; i < mips.length; i++) pass(down, mips[i - 1], mips[i]);
      for (let i = mips.length - 1; i > 0; i--) pass(up, mips[i], mips[i - 1]);
      quad.material = out;
      renderer.setRenderTarget(null);
      quad.render(renderer);
      renderer.autoClear = auto;
    },
  };
}

export function createRenderer(canvas, { pixelRatio = 2, bloom = true, bloomStrength = 0.36, bloomScale = 0.5, msaa = 4 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !bloom, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatio));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1200);
  const post = bloom ? createPost(renderer, { strength: bloomStrength, scale: bloomScale, msaa }) : null;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const pr = renderer.getPixelRatio();
    post?.setSize(Math.round(w * pr), Math.round(h * pr));
  }
  resize();
  return {
    renderer, scene, camera, post, resize,
    render() { if (post) post.render(scene, camera); else renderer.render(scene, camera); },
    /** Links the scene's programs in parallel (KHR_parallel_shader_compile) for the target the frame renders into,
     *  so the first frame does not block the main thread on shader links. */
    compile() {
      renderer.setRenderTarget(post ? post.target : null);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      return ready;
    },
  };
}

export function adaptivePixelRatio(renderer, resize, { min = 0.6, step = 0.15, fps = 45, every = 3 } = {}) {
  let acc = 0; let frames = 0;
  return {
    tick(dt) {
      acc += dt; frames++;
      if (acc < every) return;
      const pr = renderer.getPixelRatio();
      if (frames / acc < fps && pr > min) { renderer.setPixelRatio(Math.max(min, pr - step)); resize(); }
      acc = 0; frames = 0;
    },
  };
}

const envCache = new WeakMap();
export function nightEnvironment(renderer) {
  if (envCache.has(renderer)) return envCache.get(renderer);
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uTop: { value: new THREE.Color('#0E1016') }, uHorizon: { value: new THREE.Color('#3C3F44') }, uLow: { value: new THREE.Color('#1B1A18') } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uLow; varying vec3 vDir;
      void main(){ float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.6, y)) : mix(uHorizon, uLow, smoothstep(0.0, 0.25, -y));
        gl_FragColor = vec4(c * 3.0, 1.0); }`,
  })));
  const blob = (x, y, z, size, color, power) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(size, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z).normalize().multiplyScalar(18);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  blob(MOON_LIGHT_DIR.x, MOON_LIGHT_DIR.y, MOON_LIGHT_DIR.z, 4, PALETTE.ivory, 7);
  blob(0.15, 1, 0.1, 3.2, '#FFC98A', 5);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    blob(Math.cos(a), 0.12 + (i % 3) * 0.1, Math.sin(a), 2.4, i % 2 ? '#F2B872' : '#EFC48E', 5);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  envCache.set(renderer, tex);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Water                                                               */
/* ------------------------------------------------------------------ */

let waterNormalTex = null;
export function waterNormalTexture(size = 256) {
  if (waterNormalTex) return waterNormalTex;
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const waves = [];
  while (waves.length < 34) {
    const kx = Math.round((rnd() - 0.5) * 16); const ky = Math.round((rnd() - 0.5) * 16);
    if (!kx && !ky) continue;
    const k = Math.hypot(kx, ky);
    waves.push({ kx, ky, a: 1 / Math.pow(k, 1.25), ph: rnd() * Math.PI * 2 });
  }
  const data = new Uint8Array(size * size * 4);
  const TAU = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let dx = 0; let dy = 0;
      const u = x / size; const v = y / size;
      for (const w of waves) {
        const c = Math.cos(TAU * (w.kx * u + w.ky * v) + w.ph) * w.a * TAU;
        dx += c * w.kx; dy += c * w.ky;
      }
      const s = 0.045;
      let nx = -dx * s; let ny = -dy * s; let nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * size + x) * 4;
      data[i] = (nx * 0.5 + 0.5) * 255; data[i + 1] = (ny * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  waterNormalTex = tex;
  return tex;
}

const WAVE_GLSL = /* glsl */`
  float waveHeight(vec2 p, float waveTime) {
    return sin(p.x * 0.35 + waveTime * 0.9) * 0.05 + sin(p.y * 0.5 - waveTime * 1.1) * 0.04 + sin(p.x * 0.88 + p.y * 0.66 + waveTime * 1.4) * 0.028;
  }`;
export function waveHeight(x, z, waveTime) {
  return Math.sin(x * 0.35 + waveTime * 0.9) * 0.05 + Math.sin(z * 0.5 - waveTime * 1.1) * 0.04 + Math.sin(x * 0.88 + z * 0.66 + waveTime * 1.4) * 0.028;
}

const _n = new THREE.Vector3(); const _up = new THREE.Vector3(0, 1, 0); const _yaw = new THREE.Quaternion();
export function floatPose(state, x, z, waveTime, dt, gain = 1.7) {
  const e = 0.7;
  const sx = (waveHeight(x + e, z, waveTime) - waveHeight(x - e, z, waveTime)) / (2 * e);
  const sz = (waveHeight(x, z + e, waveTime) - waveHeight(x, z - e, waveTime)) / (2 * e);
  const k = Math.min(1, dt * 4);
  state.nx += (-sx * gain - state.nx) * k;
  state.nz += (-sz * gain - state.nz) * k;
  return waveHeight(x, z, waveTime);
}
export function floatQuat(out, state, yaw) {
  out.setFromUnitVectors(_up, _n.set(state.nx, 1, state.nz).normalize());
  return out.multiply(_yaw.setFromAxisAngle(_up, yaw));
}

export function createWater({ size = 600, segments = 96, fogNear = 40, fogFar = 220, patchFadeRadius = 0, rippleFadeRange = [30, 120], moonPathStrength = 1, motion = ambientMotion() } = {}) {
  const lights = Array.from({ length: MAX_WATER_LIGHTS }, () => new THREE.Vector4(0, -100, 0, 0));
  const rips = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -1e4, 0));
  const ripShape = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(1, 1, 1, 0));
  const uniforms = {
    uWaveTime: { value: 0 },
    uClock: { value: 0 },
    uNormal: { value: waterNormalTexture() },
    uMoonDir: { value: MOON_DIR.clone() },
    uMoonCol: { value: new THREE.Color('#E9E6DA') },
    uDeep: { value: new THREE.Color('#0A141E') },
    uSkyTop: { value: new THREE.Color('#101A2A') },
    uSkyHorizon: { value: new THREE.Color(PALETTE.mist) },
    uGold: { value: new THREE.Color(PALETTE.gold) },
    uCeremony: { value: 0 },
    uRip: { value: rips },
    uRipShape: { value: ripShape },
    uRipFade: { value: new THREE.Vector2(rippleFadeRange[0], rippleFadeRange[1]) },
    uMoonPath: { value: moonPathStrength },
    uLights: { value: lights },
    uLightCount: { value: 0 },
    uFogColor: { value: new THREE.Color(PALETTE.mist) },
    uFogNear: { value: fogNear },
    uFogFar: { value: fogFar },
    uWaveScale: { value: 1 },
    uPatch: { value: patchFadeRadius },
    uTemple: { value: new THREE.Vector4(0, 0, 0, 1) },
    uTempleMap: { value: null },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uWaveTime; uniform float uWaveScale;
      varying vec3 vWorld;
      ${WAVE_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += waveHeight(w.xz, uWaveTime) * uWaveScale;
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      #define MAXL ${MAX_WATER_LIGHTS}
      #define MAXR ${MAX_RIPPLES}
      uniform float uWaveTime; uniform float uClock; uniform sampler2D uNormal; uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform vec3 uDeep; uniform vec3 uSkyTop; uniform vec3 uSkyHorizon; uniform vec3 uGold;
      uniform float uCeremony; uniform vec4 uLights[MAXL]; uniform int uLightCount;
      uniform vec4 uRip[MAXR]; uniform vec4 uRipShape[MAXR]; uniform vec2 uRipFade; uniform float uMoonPath;
      uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uWaveScale; uniform float uPatch;
      uniform vec4 uTemple; uniform sampler2D uTempleMap;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float fd = distance(cameraPosition, vWorld);
        vec3 n1 = texture2D(uNormal, p * 0.045 + uWaveTime * vec2(0.011, 0.007)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormal, p * 0.11 + uWaveTime * vec2(-0.009, 0.013)).xyz * 2.0 - 1.0;
        vec2 slope = (n1.xy + n2.xy * 0.6) * 0.55 * uWaveScale;
        float crest = 0.0;
        float rNear = 1.0 - smoothstep(uRipFade.x, uRipFade.y, fd);
        if (rNear > 0.0) {
          for (int i = 0; i < MAXR; i++) {
            vec4 R = uRip[i]; vec4 S = uRipShape[i];
            float age = uClock - R.z;
            if (age <= 0.0 || age >= S.y) continue;
            vec2 d = p - R.xy;
            float dist = length(d);
            float lam = S.z * (1.0 + age * 0.2);
            float x = dist - S.x * age;
            if (abs(x) > lam * 2.2) continue;
            float life = 1.0 - age / S.y;
            float env = exp(-x * x / (lam * lam * 0.8)) * life * life * R.w * rNear * smoothstep(0.0, lam, dist);
            float ph = x * 6.2832 / lam;
            slope += d / max(dist, 1e-3) * cos(ph) * env * 0.45;
            float c = max(sin(ph), 0.0); c *= c; c *= c;
            crest += c * env;
          }
        }
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float f1 = 1.0 - ndv; float f2 = f1 * f1;
        float fres = 0.04 + 0.96 * f2 * f2 * f1;
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(R.y * 2.2, 0.0, 1.0));
        vec3 col = mix(uDeep, sky, clamp(fres * 1.15, 0.0, 1.0));
        vec3 Ng = normalize(vec3(slope.x * 0.7 + n2.x * 0.16, 1.0, slope.y + n2.y * 0.3));
        float md = max(dot(reflect(-V, Ng), uMoonDir), 0.0);
        float md16 = md * md; md16 *= md16; md16 *= md16; md16 *= md16;
        float md64 = md16 * md16; md64 *= md64;
        float md512 = md64 * md64; md512 *= md512; md512 *= md512;
        float glint = md512 * md512 * 0.75 * mix(0.3, 1.0, smoothstep(6.0, 40.0, fd));
        col += uMoonCol * ((md16 * 0.03 * smoothstep(8.0, 60.0, fd) + md64 * 0.07) * uMoonPath + md64 * 0.03 + glint);
        col += uMoonCol * crest * 0.2;
        vec3 warm = vec3(0.0);
        float breakup = 0.3 + 0.7 * smoothstep(-0.14, 0.2, slope.y + n2.y * 0.25);
        for (int i = 0; i < MAXL; i++) {
          if (i >= uLightCount) break;
          vec4 L = uLights[i];
          vec2 d = p - L.xz;
          float d2 = dot(d, d);
          if (d2 > 80.0) continue;
          vec2 toCam = normalize(cameraPosition.xz - L.xz);
          float along = dot(d, toCam);
          float across = dot(d, vec2(-toCam.y, toCam.x)) + slope.x * (0.9 + max(along, 0.0) * 0.35);
          float pool = exp(-d2 * 0.9) * 0.2;
          float streak = along > 0.0 ? exp(-across * across * 4.0 - along * 0.3) * 0.42 : 0.0;
          warm += (pool + streak) * breakup * L.w;
        }
        col += vec3(1.0, 0.64, 0.3) * warm;
        col *= mix(0.8, 1.0, uCeremony);
        col += uGold * uCeremony * 0.012;
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, fd));
        if (uTemple.z > 0.0 && V.z > 0.02) {
          // trace the reflected ray to the temple's billboard so the waves break its mirror image into streaks
          vec3 Rt = reflect(-V, normalize(vec3(slope.x * 0.4, 1.0, slope.y * 0.1)));
          float tt = (uTemple.y - vWorld.z) / Rt.z;
          vec2 tuv = vec2((vWorld.x + Rt.x * tt - uTemple.x) / (2.0 * uTemple.z) + 0.5, (vWorld.y + Rt.y * tt + 1.0) / uTemple.w);
          if (tt > 0.0 && tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
            vec4 tc = texture2D(uTempleMap, tuv, 2.5);
            col += tc.rgb * tc.a * fres * breakup * mix(0.7, 1.0, uCeremony);
          }
        }
        float alpha = uPatch > 0.0 ? 1.0 - smoothstep(uPatch * 0.2, uPatch * 0.8, length(p)) : 1.0;
        gl_FragColor = vec4(col, alpha * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  if (patchFadeRadius) {
    // Blended but kept in the opaque pass, so the krathong's water decal (which draws right after the water) lands on top of it.
    material.blending = THREE.CustomBlending;
    material.blendSrc = THREE.SrcAlphaFactor; material.blendDst = THREE.OneMinusSrcAlphaFactor;
    material.blendSrcAlpha = THREE.OneFactor; material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, segments, segments), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -2;
  mesh.name = 'water';
  let next = 0;
  function splash(x, z, { radius = 3, life = 2.4, delay = 0, strength = 1, wavelength = Math.min(1.1, Math.max(0.2, radius * 0.09)) } = {}) {
    rips[next].set(x, z, uniforms.uClock.value + delay, strength);
    ripShape[next].set(radius / life, life, wavelength, 0);
    next = (next + 1) % MAX_RIPPLES;
  }
  return {
    mesh, uniforms, motion, splash,
    setLights(list) {
      const n = Math.min(list.length, MAX_WATER_LIGHTS);
      for (let i = 0; i < n; i++) lights[i].set(list[i].x, list[i].y, list[i].z, list[i].w);
      uniforms.uLightCount.value = n;
    },
    ceremonyRipple(x, z, strength = 1) {
      splash(x, z, { radius: 15, life: 6.5, strength: 0.9 * strength, wavelength: 0.9 });
      splash(x, z, { radius: 22, life: 8, delay: 0.7, strength: 0.6 * strength, wavelength: 1.1 });
    },
    clearRipples() { for (const r of rips) r.z = -1e4; },
    update(clockSeconds) { uniforms.uClock.value = clockSeconds; uniforms.uWaveTime.value = clockSeconds * motion; },
  };
}

/* ------------------------------------------------------------------ */
/* Sky dome, stars, moon                                               */
/* ------------------------------------------------------------------ */
export function createSky({ radius = 600, stars = 500 } = {}) {
  const group = new THREE.Group();
  const uniforms = {
    uTop: { value: new THREE.Color('#070B14') },
    uMid: { value: new THREE.Color(PALETTE.river) },
    uHorizon: { value: new THREE.Color(PALETTE.mist) },
    uGlow: { value: new THREE.Color(PALETTE.gold) },
    uMoonDir: { value: MOON_DIR.clone() },
    uCeremony: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 24),
    new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: /* glsl */`uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uMoonDir; uniform float uCeremony; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float y = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.2, y));
          c = mix(c, uTop, smoothstep(0.12, 0.6, y));
          float m = max(dot(d, uMoonDir), 0.0);
          c += uHorizon * exp(-y * 28.0) * (0.18 + 0.25 * m * m);
          float toward = smoothstep(0.3, 1.0, -d.z / max(length(d.xz), 1e-4));
          c += uGlow * exp(-y * 15.0) * toward * (0.05 + 0.07 * uCeremony);
          float m8 = m * m; m8 *= m8; m8 *= m8;
          float m64 = m8 * m8; m64 *= m64; m64 *= m64;
          c += vec3(0.62, 0.68, 0.74) * (m8 * 0.03 + m64 * 0.07 + m64 * m64 * m64 * 0.1);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  group.add(dome);

  const pos = new Float32Array(stars * 3);
  const sz = new Float32Array(stars);
  const ph = new Float32Array(stars);
  for (let i = 0; i < stars; i++) {
    const theta = Math.random() * Math.PI * 2; const y = 0.1 + Math.pow(Math.random(), 0.8) * 0.88;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(theta) * r * radius * 0.95, y * radius * 0.95, Math.sin(theta) * r * radius * 0.95], i * 3);
    sz[i] = Math.random() < 0.05 ? 2.2 + Math.random() * 0.8 : 0.9 + Math.random() * 0.9;
    ph[i] = Math.random() * 10;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  sg.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const starU = { uTime: { value: 0 }, uPR: { value: Math.min(window.devicePixelRatio || 1, 2) } };
  const starPts = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: starU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float size; attribute float phase; uniform float uTime; uniform float uPR; varying float vA;
      void main(){ vA = (0.6 + 0.3 * sin(uTime * (0.15 + phase * 0.04) + phase * 6.0)) * smoothstep(0.08, 0.32, normalize(position).y);
        gl_PointSize = size * uPR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(0.92, 0.93, 0.95) * a * vA * 0.75, a * vA); }`,
  }));
  starPts.renderOrder = -9;
  group.add(starPts);

  const moonTex = canvasTexture(256, 256, (g) => {
    const r = g.createRadialGradient(112, 108, 10, 128, 128, 120);
    r.addColorStop(0, '#FBF8F0'); r.addColorStop(0.7, '#F1EBDD'); r.addColorStop(1, '#DDD5C2');
    g.fillStyle = r; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.fill();
    g.save(); g.clip(); g.filter = 'blur(7px)'; g.globalAlpha = 0.16; g.fillStyle = '#6F7783';
    [[92, 96, 30], [150, 78, 20], [158, 150, 34], [104, 172, 18], [70, 142, 13], [128, 122, 16]].forEach(([x, y, rr]) => { g.beginPath(); g.ellipse(x, y, rr, rr * 0.8, 0.5, 0, Math.PI * 2); g.fill(); });
    g.restore();
  });
  const moonPos = MOON_DIR.clone().multiplyScalar(radius * 0.8);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, depthWrite: false, fog: false, color: 0xffffff }));
  moon.scale.setScalar(radius * 0.036);
  moon.position.copy(moonPos);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xcfd8e2, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.16, fog: false }));
  halo.scale.setScalar(radius * 0.2);
  halo.position.copy(moonPos);
  group.add(halo, moon);

  const motion = ambientMotion();
  return {
    group, uniforms,
    update(t) { starU.uTime.value = t * motion; },
  };
}

/* ------------------------------------------------------------------ */
/* Sky lanterns (โคมลอย)                                               */
/* ------------------------------------------------------------------ */
export function createLanterns({ count = 90, area = { x: 260, zNear: -60, zFar: -330 }, height = 140, scale = 1100 } = {}) {
  const pos = new Float32Array(count * 3);
  const data = new Float32Array(count * 4); // speed, phase, size, order
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * area.x, Math.random() * height, area.zNear + Math.random() * (area.zFar - area.zNear)], i * 3);
    data.set([0.35 + Math.random() * 0.6, Math.random() * 100, 0.6 + Math.random() * 0.6, i / count], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('data', new THREE.BufferAttribute(data, 4));
  const uniforms = { uTime: { value: 0 }, uAmount: { value: 0.08 }, uBright: { value: 0.4 }, uHeight: { value: height }, uScale: { value: scale * Math.min(window.devicePixelRatio || 1, 2) } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: /* glsl */`
      attribute vec4 data; uniform float uTime; uniform float uAmount; uniform float uHeight; uniform float uScale;
      varying float vA;
      void main() {
        vec3 p = position;
        float y = mod(p.y + uTime * data.x, uHeight);
        p.y = y + 6.0;
        p.x += sin(uTime * 0.08 + data.y) * 6.0;
        p.z += cos(uTime * 0.06 + data.y) * 4.0;
        float visible = step(data.w, uAmount);
        vA = visible * smoothstep(0.0, 14.0, y) * (1.0 - smoothstep(uHeight * 0.6, uHeight, y)) * (0.92 + 0.08 * sin(uTime * 1.7 + data.y * 3.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = data.z * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uBright; varying float vA;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        vec2 q = abs(uv * vec2(1.3, 1.0)) - vec2(0.17, 0.23);
        float body = 1.0 - smoothstep(0.0, 0.05, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
        float flame = exp(-pow(length(uv - vec2(0.0, 0.17)) * 8.0, 2.0));
        vec3 col = vec3(0.95, 0.56, 0.24) * body * (0.35 + 0.75 * (uv.y + 0.3)) + vec3(1.0, 0.86, 0.6) * flame;
        float a = (body * 0.8 + flame) * vA * uBright;
        gl_FragColor = vec4(col * a, a);
      }`,
  }));
  pts.frustumCulled = false;
  const motion = ambientMotion();
  return { points: pts, uniforms, update(t) { uniforms.uTime.value = t * motion; } };
}

export function createFarLights({ count = 120, place, speed = 0.004, scale = 260, fadeNear = 60, fadeFar = 260, y = 0.25 }) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const laneSigned = new Float32Array(count);
  for (let i = 0; i < count; i++) { seed[i] = Math.random(); laneSigned[i] = Math.random() * 2 - 1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 }, uAmount: { value: 1 }, uScale: { value: scale * Math.min(window.devicePixelRatio || 1, 2) }, uFade: { value: new THREE.Vector2(fadeNear, fadeFar) },
  };
  const vert = (mirror) => /* glsl */`
    attribute float seed; uniform float uTime; uniform float uScale; uniform float uAmount; uniform vec2 uFade;
    varying float vA;
    void main() {
      vec3 p = position;
      ${mirror ? 'p.y = -p.y;' : ''}
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float flicker = 0.78 + 0.22 * sin(uTime * (2.3 + fract(seed * 13.7) * 2.8) + seed * 40.0);
      vA = step(fract(seed * 7.13), uAmount) * flicker * (1.0 - smoothstep(uFade.x, uFade.y, -mv.z) * 0.65);
      gl_PointSize = max(uScale / -mv.z, 3.0) * ${mirror ? '3.0' : '1.0'};
      gl_Position = projectionMatrix * mv;
    }`;
  const mat = (mirror, frag) => new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: vert(mirror), fragmentShader: frag,
  });
  const lightsPts = new THREE.Points(geo, mat(false, /* glsl */`varying float vA;
    void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-dot(q, q) * 16.0) * vA * 0.9; gl_FragColor = vec4(vec3(1.0, 0.7, 0.38) * a, a); }`));
  const streakPts = new THREE.Points(geo, mat(true, /* glsl */`varying float vA;
    void main(){ vec2 q = gl_PointCoord - 0.5; float a = exp(-q.x * q.x * 300.0) * exp(-abs(q.y) * 6.0) * smoothstep(0.5, 0.25, abs(q.y)) * vA * 0.3;
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a, a); }`));
  lightsPts.frustumCulled = false; streakPts.frustumCulled = false;
  const group = new THREE.Group();
  group.add(streakPts, lightsPts);
  const out = { x: 0, z: 0 };
  const motion = ambientMotion();
  return {
    group, uniforms,
    update(t) {
      const tm = t * motion;
      for (let i = 0; i < count; i++) {
        place((seed[i] + tm * speed * (0.6 + seed[i])) % 1, laneSigned[i], out);
        pos[i * 3] = out.x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = out.z;
      }
      geo.attributes.position.needsUpdate = true;
      uniforms.uTime.value = tm;
    },
  };
}

export function createSkyline({ width = 700, height = 60, z = -260, seed = 7, gap = null } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const layer = (color, lights, scale, hBias, span) => canvasTexture(2048, 256, (g) => {
    g.fillStyle = color;
    const base = 256;
    // tree line
    g.beginPath(); g.moveTo(0, base);
    for (let x = 0; x <= 2048; x += 12) g.lineTo(x, base - 40 * hBias - rnd() * 26 * hBias - Math.sin(x * 0.01) * 10);
    g.lineTo(2048, base); g.fill();
    // temples: chedi (bell) and prang (corn-cob)
    let x = 60 + rnd() * 100;
    while (x < 2000) {
      const h = (60 + rnd() * 110) * scale;
      const w = h * (0.35 + rnd() * 0.2);
      g.beginPath();
      if (rnd() < 0.55) {
        // chedi
        g.moveTo(x - w / 2, base - 30);
        g.lineTo(x - w / 2, base - h * 0.25);
        g.quadraticCurveTo(x - w / 2, base - h * 0.62, x - w * 0.12, base - h * 0.66);
        g.lineTo(x - w * 0.06, base - h);
        g.lineTo(x + w * 0.06, base - h);
        g.lineTo(x + w * 0.12, base - h * 0.66);
        g.quadraticCurveTo(x + w / 2, base - h * 0.62, x + w / 2, base - h * 0.25);
        g.lineTo(x + w / 2, base - 30);
      } else {
        // prang / roof with chofa
        g.moveTo(x - w * 0.7, base - 30);
        g.lineTo(x - w * 0.55, base - h * 0.45);
        g.lineTo(x - w * 0.2, base - h * 0.55);
        g.quadraticCurveTo(x - w * 0.1, base - h * 1.0, x, base - h * 1.05);
        g.quadraticCurveTo(x + w * 0.1, base - h * 1.0, x + w * 0.2, base - h * 0.55);
        g.lineTo(x + w * 0.55, base - h * 0.45);
        g.lineTo(x + w * 0.7, base - 30);
      }
      g.closePath();
      // leave the sky behind the floodlit temple clear
      const wx = (x / 2048 - 0.5) * span;
      if (!gap || wx < gap[0] || wx > gap[1]) g.fill();
      x += w + 40 + rnd() * 220;
    }
    if (lights) {
      for (let i = 0; i < 46; i++) {
        g.fillStyle = `rgba(${226 + rnd() * 20},${180 + rnd() * 30},${110 + rnd() * 30},${0.25 + rnd() * 0.45})`;
        g.fillRect(rnd() * 2048, base - 8 - rnd() * 34, 1.5 + rnd(), 1.5 + rnd());
      }
    }
  });
  const group = new THREE.Group();
  const plane = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false }));
  const far = plane(width * 1.3, height * 1.2, layer('#273848', false, 1.2, 1.6, width * 1.3 / 1.2));
  far.position.set(0, height * 0.6 - 2, z - 60);
  const near = plane(width, height, layer('#111D27', true, 1, 1, width));
  near.position.set(0, height * 0.5 - 1.5, z);
  const mist = plane(width * 1.6, height * 0.5, canvasTexture(4, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(51,70,90,0)'); grad.addColorStop(0.7, 'rgba(51,70,90,0.6)'); grad.addColorStop(0.92, 'rgba(51,70,90,1)'); grad.addColorStop(1, 'rgba(51,70,90,1)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  }));
  mist.position.set(0, height * 0.25 - 2, z + 6);
  far.renderOrder = -8; near.renderOrder = -7; mist.renderOrder = -6;
  group.add(far, near, mist);
  return { group };
}

function paintTemple(g, W, H) {
  const G = H - 44;
  const vgrad = (y0, y1, top, bottom) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, top); gr.addColorStop(1, bottom); return gr; };
  const metal = (x0, x1) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, '#7A4A1C'); gr.addColorStop(0.28, '#FFE3A3'); gr.addColorStop(0.5, '#F2BC62'); gr.addColorStop(0.85, '#A8692A'); gr.addColorStop(1, '#6A3F18');
    return gr;
  };
  const plaster = (y0, y1) => vgrad(y0, y1, '#C99C66', '#F7E2B8');
  const TRIM = '#FFD98C';

  function chedi(cx, base, s) {
    let y = base;
    const step = (w, h, fill, trim = true) => { g.fillStyle = fill; g.fillRect(cx - w / 2, y - h, w, h); if (trim) { g.fillStyle = TRIM; g.fillRect(cx - w / 2, y - h, w, Math.max(2, 4 * s)); } y -= h; };
    step(520 * s, 64 * s, plaster(y - 64 * s, y));
    step(430 * s, 52 * s, plaster(y - 52 * s, y));
    step(344 * s, 44 * s, plaster(y - 44 * s, y));
    if (s > 0.6) {
      const sw = 74 * s; const top = y;
      g.fillStyle = vgrad(top, base, '#B98A55', '#F2D6A6'); g.fillRect(cx - sw / 2, top, sw, base - top);
      g.fillStyle = 'rgba(110,70,34,0.55)';
      for (let yy = top + 7 * s; yy < base; yy += 9 * s) g.fillRect(cx - sw / 2, yy, sw, 2 * s);
      g.fillStyle = TRIM; g.fillRect(cx - sw / 2 - 8 * s, top, 8 * s, base - top); g.fillRect(cx + sw / 2, top, 8 * s, base - top);
    }
    for (const w of [292, 258, 224]) {
      const h = 22 * s; const ww = w * s;
      g.fillStyle = metal(cx - ww / 2, cx + ww / 2);
      g.beginPath(); g.roundRect(cx - ww / 2, y - h, ww, h, h / 2); g.fill();
      y -= h * 0.92;
    }
    const bw = 250 * s; const bh = 210 * s;
    g.fillStyle = metal(cx - bw / 2, cx + bw / 2);
    g.beginPath(); g.moveTo(cx - bw / 2, y);
    g.bezierCurveTo(cx - bw * 0.52, y - bh * 0.62, cx - bw * 0.24, y - bh * 0.9, cx - bw * 0.17, y - bh);
    g.lineTo(cx + bw * 0.17, y - bh);
    g.bezierCurveTo(cx + bw * 0.24, y - bh * 0.9, cx + bw * 0.52, y - bh * 0.62, cx + bw / 2, y);
    g.closePath(); g.fill();
    y -= bh;
    step(104 * s, 14 * s, metal(cx - 52 * s, cx + 52 * s));
    step(84 * s, 26 * s, '#5A3416', false);
    g.fillStyle = metal(cx - 42 * s, cx + 42 * s); g.fillRect(cx - 42 * s, y + 6 * s, 84 * s, 14 * s);
    step(104 * s, 12 * s, metal(cx - 52 * s, cx + 52 * s));
    const px = 64 * s; const ph = 34 * s;
    g.fillStyle = metal(cx - px / 2, cx + px / 2); g.fillRect(cx - px / 2, y - ph, px, ph);
    g.fillStyle = '#4A2A12';
    for (let i = 1; i < 6; i++) g.fillRect(cx - px / 2 + (px * i) / 6 - 1.5 * s, y - ph + 4 * s, 3 * s, ph - 8 * s);
    y -= ph;
    const rings = 13; const rh = 250 * s / rings;
    for (let i = 0; i < rings; i++) {
      const w0 = (66 - i * 3.6) * s; const w1 = (66 - (i + 1) * 3.6) * s;
      g.fillStyle = metal(cx - w0 / 2, cx + w0 / 2);
      g.beginPath(); g.moveTo(cx - w0 / 2, y); g.quadraticCurveTo(cx - w0 / 2 - 2 * s, y - rh * 0.5, cx - w1 / 2, y - rh); g.lineTo(cx + w1 / 2, y - rh); g.quadraticCurveTo(cx + w0 / 2 + 2 * s, y - rh * 0.5, cx + w0 / 2, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(70,38,14,0.75)'; g.fillRect(cx - w1 / 2, y - rh, w1, Math.max(1, 1.6 * s));
      y -= rh;
    }
    const pw = 18 * s; const plh = 120 * s;
    g.fillStyle = metal(cx - pw / 2, cx + pw / 2);
    g.beginPath(); g.moveTo(cx - pw / 2, y); g.quadraticCurveTo(cx - pw * 0.4, y - plh * 0.6, cx, y - plh); g.quadraticCurveTo(cx + pw * 0.4, y - plh * 0.6, cx + pw / 2, y); g.closePath(); g.fill();
    g.fillStyle = '#FFF3D2'; g.beginPath(); g.arc(cx, y - plh * 0.55, 4.5 * s, 0, Math.PI * 2); g.fill();
  }

  // one roof slope seen from the gable end: tile band under a gold bargeboard with ใบระกา teeth and a หางหงส์ curl
  function slope(x0, y0, x1, y1, s, curl) {
    const t = 22 * s;
    g.fillStyle = '#5E2016';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x1, y1 + t); g.lineTo(x0, y0 + t); g.closePath(); g.fill();
    g.fillStyle = '#2C4A3A';
    g.beginPath(); g.moveTo(x0, y0 + t * 0.62); g.lineTo(x1, y1 + t * 0.62); g.lineTo(x1, y1 + t); g.lineTo(x0, y0 + t); g.closePath(); g.fill();
    g.strokeStyle = TRIM; g.lineWidth = 5 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const len = Math.hypot(x1 - x0, y1 - y0); const ux = (x1 - x0) / len; const uy = (y1 - y0) / len;
    const nx = uy * Math.sign(x1 - x0); const ny = -Math.abs(ux);
    g.lineWidth = 2.6 * s;
    for (let d = 10 * s; d < len - 8 * s; d += 11 * s) {
      const bx = x0 + ux * d; const by = y0 + uy * d;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (nx * 7 + ux * 5) * s, by + (ny * 7 + uy * 5) * s); g.stroke();
    }
    if (curl) {
      const dir = Math.sign(x1 - x0);
      g.lineWidth = 5 * s;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(x1 + dir * 16 * s, y1 + 2 * s, x1 + dir * 14 * s, y1 - 16 * s); g.stroke();
    }
  }
  function chofa(x, y, s, lean = 1) {
    g.strokeStyle = TRIM; g.lineCap = 'round';
    g.lineWidth = 6 * s;
    g.beginPath(); g.moveTo(x, y + 4 * s); g.quadraticCurveTo(x - lean * 3 * s, y - 26 * s, x + lean * 4 * s, y - 40 * s); g.quadraticCurveTo(x + lean * 10 * s, y - 50 * s, x + lean * 20 * s, y - 44 * s); g.stroke();
  }

  function hall(cx, base, s) {
    const ww = 300 * s; const wh = 150 * s; const ph = 22 * s;
    g.fillStyle = plaster(base - ph, base); g.fillRect(cx - ww * 0.66, base - ph, ww * 1.32, ph);
    g.fillStyle = TRIM; g.fillRect(cx - ww * 0.66, base - ph, ww * 1.32, 3 * s);
    const wb = base - ph; const E = wb - wh;
    g.fillStyle = plaster(E, wb); g.fillRect(cx - ww / 2, E, ww, wh);
    const cols = 6;
    for (let i = 0; i < cols; i++) {
      const x = cx - ww / 2 + 8 * s + (i * (ww - 16 * s)) / (cols - 1);
      g.fillStyle = 'rgba(120,80,40,0.35)'; g.fillRect(x - 7 * s, E + 10 * s, 14 * s, wh - 10 * s);
      g.fillStyle = '#FBEBC8'; g.fillRect(x - 5 * s, E + 10 * s, 10 * s, wh - 10 * s);
      g.fillStyle = TRIM; g.fillRect(x - 8 * s, E + 8 * s, 16 * s, 8 * s);
    }
    const glow = (x, y, w, h) => {
      g.fillStyle = vgrad(y, y + h, '#FFE7B4', '#F3A64A');
      g.beginPath(); g.moveTo(x - w / 2, y + h); g.lineTo(x - w / 2, y + w * 0.5); g.quadraticCurveTo(x, y - w * 0.15, x + w / 2, y + w * 0.5); g.lineTo(x + w / 2, y + h); g.closePath(); g.fill();
      g.strokeStyle = TRIM; g.lineWidth = 3 * s; g.stroke();
    };
    glow(cx, wb - 96 * s, 48 * s, 96 * s);
    glow(cx - ww * 0.3, wb - 104 * s, 26 * s, 50 * s);
    glow(cx + ww * 0.3, wb - 104 * s, 26 * s, 50 * s);
    g.fillStyle = 'rgba(60,30,12,0.55)'; g.fillRect(cx - ww / 2, E, ww, 10 * s);
    // stepped side roofs (ลด) behind and below the main gable
    slope(cx - 128 * s, E - 112 * s, cx - 268 * s, E + 36 * s, s, true);
    slope(cx + 128 * s, E - 112 * s, cx + 268 * s, E + 36 * s, s, true);
    slope(cx - 96 * s, E - 176 * s, cx - 214 * s, E - 22 * s, s, true);
    slope(cx + 96 * s, E - 176 * s, cx + 214 * s, E - 22 * s, s, true);
    // rear tier (ซ้อน) rises above the front gable
    const A2 = E - 286 * s; const A1 = E - 236 * s; const hw = 168 * s;
    slope(cx, A2, cx - hw * 0.98, E - 30 * s, s, false);
    slope(cx, A2, cx + hw * 0.98, E - 30 * s, s, false);
    chofa(cx, A2, s, 1);
    // front gable (หน้าบัน): red field with gold carving
    g.fillStyle = '#6E1B16';
    g.beginPath(); g.moveTo(cx, A1 + 16 * s); g.lineTo(cx - hw + 14 * s, E + 4 * s); g.lineTo(cx + hw - 14 * s, E + 4 * s); g.closePath(); g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(255,212,136,0.9)'; g.lineWidth = 2.6 * s; g.lineCap = 'round';
    for (let row = 0; row < 9; row++) {
      const yy = E - 8 * s - row * 22 * s;
      for (let k = -8; k <= 8; k++) {
        const xx = cx + k * 20 * s + (row % 2) * 10 * s; const d = k < 0 ? -1 : 1;
        g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + d * 9 * s, yy - 4 * s, xx + d * 5 * s, yy - 13 * s); g.quadraticCurveTo(xx + d * 1 * s, yy - 10 * s, xx + d * 3 * s, yy - 7 * s); g.stroke();
      }
    }
    g.fillStyle = vgrad(E - 130 * s, E, '#FFEBB8', '#E8A852');
    g.beginPath(); g.ellipse(cx, E - 70 * s, 26 * s, 40 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6E1B16'; g.beginPath(); g.ellipse(cx, E - 70 * s, 12 * s, 22 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFE3A3'; g.beginPath(); g.ellipse(cx, E - 72 * s, 6 * s, 12 * s, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    slope(cx, A1, cx - hw, E + 8 * s, s, true);
    slope(cx, A1, cx + hw, E + 8 * s, s, true);
    chofa(cx, A1, s, -1);
  }

  // floodlit structures, back to front
  chedi(1024, G - 10, 1);
  chedi(1792, G - 4, 0.42);
  chedi(250, G - 4, 0.38);
  const cy = G - 58;
  g.fillStyle = plaster(cy, G); g.fillRect(120, cy, 1810, G - cy);
  g.fillStyle = 'rgba(120,80,40,0.4)';
  for (let x = 150; x < 1920; x += 34) g.fillRect(x, cy + 14, 3, G - cy - 14);
  for (let x = 162; x < 1910; x += 68) { g.fillStyle = vgrad(cy + 20, G - 8, '#FFE0A4', '#F0A048'); g.beginPath(); g.moveTo(x, G - 8); g.lineTo(x, cy + 30); g.quadraticCurveTo(x + 9, cy + 18, x + 18, cy + 30); g.lineTo(x + 18, G - 8); g.closePath(); g.fill(); }
  g.fillStyle = '#5E2016'; g.beginPath(); g.moveTo(100, cy + 6); g.lineTo(140, cy - 18); g.lineTo(1910, cy - 18); g.lineTo(1950, cy + 6); g.closePath(); g.fill();
  g.fillStyle = '#2C4A3A'; g.fillRect(100, cy, 1850, 6);
  g.fillStyle = TRIM; g.fillRect(140, cy - 20, 1770, 4);
  for (let x = 140; x <= 1910; x += 1770) { g.strokeStyle = TRIM; g.lineWidth = 4; g.beginPath(); g.moveTo(x, cy - 18); g.quadraticCurveTo(x - Math.sign(1000 - x) * 12, cy - 22, x - Math.sign(1000 - x) * 10, cy - 34); g.stroke(); }
  hall(610, G, 1);
  hall(1470, G, 0.8);
  // floodlights sit low, so the tops fall into shadow
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = vgrad(0, G, 'rgba(18,16,34,0.42)', 'rgba(18,16,34,0)'); g.fillRect(0, 0, W, G);
  g.fillStyle = vgrad(G - 260, G, 'rgba(255,196,120,0)', 'rgba(255,196,120,0.22)'); g.fillRect(0, G - 260, W, 260);
  g.globalCompositeOperation = 'source-over';
  // riverside wall with a row of lamps
  g.fillStyle = vgrad(G, H, '#2A2622', '#151A20'); g.fillRect(0, G, W, H - G);
  g.fillStyle = '#B88A4E'; g.fillRect(0, G, W, 3);
  for (let x = 40; x < W; x += 64) {
    const r = g.createRadialGradient(x, G - 6, 0, x, G - 6, 22);
    r.addColorStop(0, 'rgba(255,236,190,1)'); r.addColorStop(0.25, 'rgba(255,200,120,0.6)'); r.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = r; g.fillRect(x - 22, G - 28, 44, 44);
  }
  // mist settles on the far water
  g.fillStyle = vgrad(G - 40, H, 'rgba(51,70,90,0)', 'rgba(51,70,90,0.55)'); g.fillRect(0, G - 40, W, H - G + 40);
  // the floodlit compound lifts the haze around it
  g.globalCompositeOperation = 'destination-over';
  g.save(); g.translate(1024, G - 140); g.scale(1.3, 0.75);
  const halo = g.createRadialGradient(0, 0, 30, 0, 0, 760);
  halo.addColorStop(0, 'rgba(255,190,110,0.32)'); halo.addColorStop(0.45, 'rgba(240,160,90,0.1)'); halo.addColorStop(1, 'rgba(230,150,80,0)');
  g.fillStyle = halo; g.fillRect(-1024, -1400, 2048, 2800);
  g.restore();
  // feather the billboard's sides and top so no edge of the quad shows against the sky
  g.globalCompositeOperation = 'destination-in';
  const fx = g.createLinearGradient(0, 0, W, 0);
  fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(0.09, 'rgba(0,0,0,1)'); fx.addColorStop(0.91, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fx; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
}

/** The floodlit wat on the far bank: one painted billboard (the distance hides its flatness) that brightens with the ceremony and mirrors into the given water. */
export function createTemple({ x = 0, z = -285, width = 100, water = null, detail = 1 } = {}) {
  const map = canvasTexture(2048 * detail, 1024 * detail, (g) => { g.scale(detail, detail); paintTemple(g, 2048, 1024); });
  const height = width / 2;
  const uniforms = { uMap: { value: map }, uCeremony: water ? water.uniforms.uCeremony : { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uCeremony;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        gl_FragColor = vec4(c.rgb * mix(0.8, 1.1, uCeremony), c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.set(x, height / 2 - 1, z);
  mesh.renderOrder = -5;
  if (water) { water.uniforms.uTemple.value.set(x, z, width / 2, height); water.uniforms.uTempleMap.value = map; }
  return { mesh };
}

export function createFireflies({ count = 30, spread = 40, center = new THREE.Vector3(), height = 3 } = {}) {
  const pos = new Float32Array(count * 3);
  const ph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([center.x + (Math.random() - 0.5) * spread, 0.5 + Math.random() * height, center.z + (Math.random() - 0.5) * spread], i * 3);
    ph[i] = Math.random() * 20;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const uniforms = { uTime: { value: 0 }, uScale: { value: 40 * Math.min(window.devicePixelRatio || 1, 2) } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float phase; uniform float uTime; uniform float uScale; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uTime * 0.25 + phase) * 0.5; p.x += sin(uTime * 0.13 + phase * 2.0) * 1.2; p.z += cos(uTime * 0.11 + phase) * 0.9;
        float b = sin(uTime * 0.6 + phase * 3.0); vA = smoothstep(0.35, 1.0, b) * (0.85 + 0.15 * sin(uTime * 7.0 + phase));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(uScale / -mv.z, uScale * 0.1); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = exp(-d * d * 40.0) * vA * 0.75;
      gl_FragColor = vec4(vec3(0.86, 0.92, 0.5) * a, a); }`,
  }));
  const motion = ambientMotion();
  return { points: pts, update(t) { uniforms.uTime.value = t * motion; } };
}
