import * as THREE from 'three';
import { createWater, floatPose, floatQuat, nightEnvironment, prefersReducedMotion } from './scene-env.js';
import { createKrathong } from './krathong-model.js';

const PATCH = 2.5;
const DISTANCE = 6.9;
const TARGET = new THREE.Vector3(0, 0.2, 0.35);
const PAGE_MOON_DIR = new THREE.Vector3(0.45, 0.62, -0.65).normalize();

export function createHeroView(canvas, { colors, isHost = false, spin = 0.35, tilt = 0.42, reducedMotion = prefersReducedMotion() } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const pitch = 0.2 + tilt * 0.55;
  camera.position.set(0, Math.sin(pitch) * DISTANCE, Math.cos(pitch) * DISTANCE).add(TARGET);
  camera.lookAt(TARGET);

  scene.add(new THREE.HemisphereLight(0x9db0c8, 0x0b131b, 1.05));
  const moon = new THREE.DirectionalLight(0xe2e9f4, 1.9); moon.position.copy(PAGE_MOON_DIR).multiplyScalar(10); scene.add(moon);
  const fill = new THREE.DirectionalLight(0xa9bad0, 0.7); fill.position.set(-2.5, 3.5, 6); scene.add(fill);

  const water = createWater({ size: PATCH * 2, segments: 20, fogNear: 1e4, fogFar: 2e4, patchFadeRadius: PATCH, rippleFadeRange: [100, 200], moonPathStrength: 0.5 });
  water.uniforms.uCeremony.value = 1;
  water.uniforms.uDeep.value.set('#0C1723');
  water.uniforms.uSkyTop.value.set('#0F1C2A'); water.uniforms.uSkyHorizon.value.set('#16263A');
  water.uniforms.uMoonDir.value.set(0.3, 0.42, -1).normalize();
  water.uniforms.uMoonCol.value.multiplyScalar(0.45);
  scene.add(water.mesh);

  const k = createKrathong({ colors, isHost, sign: false, smoke: reducedMotion ? 0 : 6, envMap: nightEnvironment(renderer), reach: PATCH * 0.8 });
  scene.add(k.group);

  function resize() {
    const w = canvas.clientWidth || 300; const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) / camera.aspect));
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const hit = new THREE.Vector3();
  const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const onDown = (e) => {
    if (reducedMotion) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(surface, hit) && hit.length() < PATCH * 0.7) water.splash(hit.x, hit.z, { radius: 1.1, life: 1.8, strength: 0.9, wavelength: 0.16 });
  };
  canvas.addEventListener('pointerdown', onDown);

  const pose = { nx: 0, nz: 0 };
  const gain = reducedMotion ? 0.3 : 2.0;
  let raf = 0; let last = 0; let t = 0; let onScreen = true; let slow = 0; let frames = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000; last = now;
    const dt = Math.min(0.05, real);
    t += dt;
    water.update(t);
    const tw = t * water.motion;
    const g = k.group;
    if (!reducedMotion) g.position.set(Math.sin(t * 0.21) * 0.06 + Math.sin(t * 0.083) * 0.04, 0, Math.cos(t * 0.17) * 0.05);
    g.position.y = floatPose(pose, g.position.x, g.position.z, tw, dt, gain);
    floatQuat(g.quaternion, pose, 0.5 + (reducedMotion ? 0 : t * spin * 0.5 + Math.sin(t * 0.31) * 0.06));
    k.update(t, dt);
    renderer.render(scene, camera);
    if (real > 0.026) slow++;
    if (++frames >= 60) {
      if (slow > 40 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); renderer.setPixelRatio(dpr); resize(); }
      frames = 0; slow = 0;
    }
  }
  // programs link in parallel (KHR_parallel_shader_compile); the loop starts once they are ready, so no frame blocks on a link
  let compiled = false;
  const firstFrame = renderer.compileAsync(scene, camera).catch(() => {}).then(() => { compiled = true; sync(); });
  function sync() {
    const run = compiled && onScreen && !document.hidden;
    if (run && !raf) { last = performance.now(); frames = 0; slow = 0; raf = requestAnimationFrame(frame); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  sync();

  return {
    setColors(c) { if (c) k.setColors(c); },
    highlight(zone) { k.highlight(zone); },
    firstFrame,
    destroy() {
      compiled = false; cancelAnimationFrame(raf); raf = 0;
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('pointerdown', onDown);
      k.dispose(); water.mesh.geometry.dispose(); water.mesh.material.dispose();
      renderer.dispose(); renderer.forceContextLoss?.();
    },
  };
}
