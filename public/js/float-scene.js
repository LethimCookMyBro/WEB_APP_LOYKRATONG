import * as THREE from 'three';
import {
  createRenderer, createWater, createSky, createSkyline, createTemple, createFireflies, createLanterns, createFarLights,
  floatPose, floatQuat, adaptivePixelRatio, prefersReducedMotion, nightEnvironment, MOON_LIGHT_DIR, PALETTE, createClock,
} from './scene-env.js';
import { createKrathong, preloadKrathongModel, KRATHONG_TOP } from './krathong-model.js';
import { createFleet } from './krathong-fleet.js';
import { SignLayer } from './sign-labels.js';

const REST = new THREE.Vector3(0, 0, 2);
const GLIDE = 30;
const GLIDE_SECONDS = 4.6;
const OTHERS = [
  [-7, -16, '#5B7F45', '#8DAA5B', '#3E6B3A', '#E9A23B'], [6, -22, '#254039', '#D98BA0', '#3E6B3A', '#EFE9DA'],
  [-3, -30, '#3E6B3A', '#E9A23B', '#254039', '#D9782D'], [11, -34, '#5B7F45', '#EFE9DA', '#3E6B3A', '#D98BA0'],
  [-13, -40, '#254039', '#8DAA5B', '#3E5BA9', '#E9A23B'], [3, -48, '#5B7F45', '#C9A55C', '#3E6B3A', '#E9A23B'],
  [-8, -58, '#3E6B3A', '#8DAA5B', '#254039', '#EFE9DA'], [15, -62, '#5B7F45', '#D98BA0', '#3E6B3A', '#D9782D'],
];
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export async function createFloatScene(canvas, opts = {}) {
  await preloadKrathongModel();
  const isMobile = matchMedia('(pointer: coarse)').matches;
  const reducedMotion = prefersReducedMotion();
  const env = createRenderer(canvas, { pixelRatio: isMobile ? 1.6 : 2, bloomStrength: 0.34, bloomScale: 0.5 });
  const { scene, camera } = env;
  // the setup is split into tasks so the page keeps painting while the context, environment and programs build
  const yieldTask = () => new Promise((r) => setTimeout(r));
  await yieldTask();
  const envMap = nightEnvironment(env.renderer);
  await yieldTask();
  scene.fog = new THREE.Fog(PALETTE.mist, 30, 120);
  const governor = adaptivePixelRatio(env.renderer, env.resize, { min: 1, step: 0.2, fps: 40 });

  const water = createWater({ size: 400, segments: 120, fogNear: 25, fogFar: 110, rippleFadeRange: [16, 55], moonPathStrength: 0.8 });
  water.uniforms.uCeremony.value = opts.opened ? 1 : 0.45;
  scene.add(water.mesh);
  const sky = createSky({ radius: 300, stars: 220 });
  scene.add(sky.group);
  scene.add(createSkyline({ z: -150, width: 420, height: 22, gap: [-19, 19] }).group);
  scene.add(createTemple({ x: 0, z: -140, width: 34, water, detail: 0.5 }).mesh);
  const fireflies = createFireflies({ count: 18, spread: 26, center: new THREE.Vector3(0, 0, -8), height: 2.5 });
  scene.add(fireflies.points);
  const far = createFarLights({
    count: 90, speed: 0.003, scale: 280, fadeNear: 40, fadeFar: 130, y: 0.2,
    place(alongUnit, laneSigned, out) { const z = -36 - alongUnit * 100; out.z = z; out.x = laneSigned * (10 - z * 0.35); },
  });
  scene.add(far.group);
  const lanterns = createLanterns({ count: 30, area: { x: 90, zNear: -50, zFar: -150 }, height: 46, scale: 1000 });
  lanterns.uniforms.uAmount.value = opts.opened ? 0.7 : 0.2;
  scene.add(lanterns.points);

  scene.add(new THREE.HemisphereLight(0x8fa3bd, 0x0c141c, 0.9));
  const moonLight = new THREE.DirectionalLight(0xdfe7f2, 1.3);
  moonLight.position.copy(MOON_LIGHT_DIR).multiplyScalar(50);
  scene.add(moonLight);

  const others = createFleet(scene, OTHERS.length, { envMap });
  const otherPose = OTHERS.map(([x, z, base, innerPetal, outerPetal, flower], i) => {
    others.setColors(others.alloc(), { base, innerPetal, outerPetal, flower });
    return { x, z, nx: 0, nz: 0, yaw: i * 1.7 };
  });

  const restCam = { pos: new THREE.Vector3(), pitch: 0 }; const farCam = { pos: new THREE.Vector3(), pitch: 0 };
  let cine = 0;
  function placeCamera() {
    const narrow = camera.aspect < 0.8;
    camera.fov = narrow ? 60 : 48;
    restCam.pos.set(0, narrow ? 4.2 : 3.8, narrow ? 7.2 : 6.6);
    restCam.pitch = -THREE.MathUtils.degToRad(camera.fov / 2 + 3);
    farCam.pos.set(0, restCam.pos.y * 0.6, restCam.pos.z - 2.4);
    farCam.pitch = -THREE.MathUtils.degToRad(narrow ? 13 : 9);
    camera.updateProjectionMatrix();
    aimCamera();
  }
  function aimCamera() {
    const e = smooth(cine);
    camera.position.lerpVectors(restCam.pos, farCam.pos, e);
    camera.rotation.set(restCam.pitch + (farCam.pitch - restCam.pitch) * e, 0, 0, 'YXZ');
  }
  placeCamera();

  // wish card as crisp HTML above the candle (not blurred by bloom)
  const signs = new SignLayer(opts.labelContainer || canvas.parentElement, camera, {
    className: opts.labelClass || 'mobile', refDistance: 7, minScale: 0.35, maxScale: 1.0,
  });
  let k = null;
  function setKrathong({ colors, signImage, signText, signSubText, isHost } = {}) {
    if (k) { scene.remove(k.group); k.dispose(); }
    k = createKrathong({ colors, isHost, sign: false, smoke: reducedMotion ? 0 : isMobile ? 6 : 10, envMap });
    signs.clear();
    const src = signImage ? (signImage.src || (signImage.toDataURL ? signImage.toDataURL() : null)) : null;
    signs.add('me', { image: src, name: [signText, signSubText].filter(Boolean).join(' · ') || opts.signName || '', isHost });
    k.group.position.copy(REST);
    scene.add(k.group);
    state = 'rest';
    launchT = 0; drag = 0;
    k.group.visible = true;
    k.setOpacity(1);
    return k;
  }
  let state = 'rest'; // rest | launching | gone
  let launchT = 0; let drag = 0; let dragTarget = 0; let launchSeconds = GLIDE_SECONDS; let exitFired = false; let wakeT = 0; let wakeSide = 1; let goneT = 0;
  let locked = !!opts.locked;
  let bounce = 0;
  setKrathong(opts);

  /* ---------- gestures ---------- */
  const el = opts.gestureElement || canvas;
  let startY = null; let lastY = 0; let lastT = 0; let vel = 0; let pointerId = null;
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const hit = new THREE.Vector3();
  const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function onDown(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!reducedMotion && ray.ray.intersectPlane(surface, hit) && hit.z > -40) water.splash(hit.x, hit.z, { radius: 1.4, life: 1.7, strength: 0.9, wavelength: 0.18 });
    if (state !== 'rest') return;
    pointerId = e.pointerId;
    startY = lastY = e.clientY; lastT = performance.now(); vel = 0;
    el.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    if (startY === null || e.pointerId !== pointerId) return;
    const now = performance.now();
    const dy = e.clientY - lastY;
    vel = 0.8 * vel + 0.2 * (dy / Math.max(1, now - lastT));
    lastY = e.clientY; lastT = now;
    const total = startY - e.clientY; // positive = up
    dragTarget = Math.max(0, Math.min(1, total / (el.clientHeight * 0.35)));
    if (locked) dragTarget *= 0.25;
  }
  function onUp(e) {
    if (startY === null || e.pointerId !== pointerId) return;
    const total = startY - e.clientY;
    startY = null;
    const fast = vel < -0.45;
    if (total > el.clientHeight * 0.12 || (fast && total > 30)) {
      if (locked) { bounce = 1; dragTarget = 0; opts.onLockedAttempt?.(); return; }
      launch(Math.min(1.6, Math.max(0.8, -vel * 1.2)));
    } else {
      dragTarget = 0;
    }
  }
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);

  function launch(power = 1) {
    if (state !== 'rest' || locked) return false;
    state = 'launching';
    launchT = 0; wakeT = 0; exitFired = false;
    launchSeconds = reducedMotion ? 0.6 : Math.min(5.2, Math.max(3.4, GLIDE_SECONDS / power));
    if (!reducedMotion) water.splash(k.group.position.x, k.group.position.z, { radius: 2.8, life: 2.6, strength: 1, wavelength: 0.3 });
    k.flash(0.45);
    opts.onLaunch?.();
    // safety net for slow devices (low FPS): always hand over within 7 s of real time
    const launchedK = k;
    setTimeout(() => {
      if (running && k === launchedK && state === 'launching' && !exitFired) {
        exitFired = true; state = 'gone'; goneT = 0; opts.onExit?.();
      }
    }, 7000);
    return true;
  }

  /* ---------- loop ---------- */
  const clock = createClock();
  let raf = 0; let running = true;
  const tmp = new THREE.Vector3(); const mat = new THREE.Matrix4(); const quat = new THREE.Quaternion(); const one = new THREE.Vector3(1, 1, 1);
  const pose = { nx: 0, nz: 0 };
  const rock = reducedMotion ? 0.4 : 1.9;
  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    water.update(t); sky.update(t); fireflies.update(t); far.update(t); lanterns.update(t);
    const tw = t * water.motion;
    for (let i = 0; i < otherPose.length; i++) {
      const o = otherPose[i];
      const x = o.x + (reducedMotion ? 0 : Math.sin(t * 0.05 + i) * 1.5);
      const y = floatPose(o, x, o.z, tw, dt, rock);
      others.setMatrix(i, mat.compose(tmp.set(x, y, o.z), floatQuat(quat, o, o.yaw + (reducedMotion ? 0 : t * 0.04)), one));
    }
    others.commit(t);
    if (k) {
      drag += (dragTarget - drag) * Math.min(1, dt * 10);
      if (bounce > 0) bounce = Math.max(0, bounce - dt * 2.2);
      const g = k.group;
      let alpha = 1; let signAlpha = 1;
      if (state === 'rest') {
        g.position.z = REST.z - drag * 1.6;
        g.position.x = Math.sin(bounce * Math.PI * 4) * 0.25 * bounce;
        cine = Math.max(0, cine - dt / 0.9);
      } else if (state === 'launching') {
        launchT += dt;
        const u = Math.min(1, launchT / launchSeconds);
        g.position.z = REST.z - drag * 1.6 - smooth(u) * (reducedMotion ? 0.3 : GLIDE);
        g.position.x = reducedMotion ? 0 : Math.sin(launchT * 0.8) * 0.6 * u;
        if (reducedMotion) alpha = 1 - smooth(u);
        else cine = Math.min(1, launchT / (launchSeconds * 0.8));
        signAlpha = reducedMotion ? alpha : 1 - smooth((u - 0.6) / 0.35);
        wakeT -= dt;
        if (!reducedMotion && wakeT <= 0 && u < 0.85) {
          wakeT = 0.26; wakeSide = -wakeSide;
          water.splash(g.position.x + wakeSide * 0.45, g.position.z + 0.8, { radius: 1.4 + u * 1.6, life: 2.3, strength: 0.85 - u * 0.4, wavelength: 0.2 + u * 0.12 });
        }
        if (!exitFired && u >= 1) {
          exitFired = true;
          state = 'gone'; goneT = 0;
          opts.onExit?.();
        }
      } else {
        goneT += dt;
        if (!reducedMotion) g.position.z -= dt * 0.3;
        alpha = reducedMotion ? 0 : 1 - smooth((goneT - 6) / 12);
        signAlpha = 0;
      }
      aimCamera();
      g.position.y = floatPose(pose, g.position.x, g.position.z, tw, dt, rock);
      floatQuat(g.quaternion, pose, Math.sin(t * 0.2) * 0.25).multiply(quat.setFromAxisAngle(tmp.set(1, 0, 0), -drag * 0.08));
      k.setOpacity(alpha);
      k.update(t, dt);
      g.visible = alpha > 0.005;
      camera.updateMatrixWorld();
      signs.update(signAlpha <= 0.005 ? [] : [{ id: 'me', x: g.position.x, y: g.position.y + KRATHONG_TOP + 0.3, z: g.position.z, alpha: signAlpha }]);
    }
    env.render();
    governor.tick(dt);
  }
  await env.compile();
  frame();

  const onResize = () => { env.resize(); placeCamera(); };
  window.addEventListener('resize', onResize);
  const ro = new ResizeObserver(onResize);
  ro.observe(canvas);

  return {
    get krathong() { return k; },
    setKrathong,
    setLocked(v) { locked = v; },
    launch,
    reset() { setKrathong({ colors: k?.colors, ...opts.lastKrathong }); },
    celebrate() {
      water.ceremonyRipple(REST.x, REST.z, reducedMotion ? 0.5 : 0.7);
      k?.flash();
      let v = water.uniforms.uCeremony.value;
      const id = setInterval(() => {
        v = Math.min(1, v + 0.03);
        water.uniforms.uCeremony.value = v; lanterns.uniforms.uAmount.value = 0.2 + 0.5 * v;
        if (v >= 1) clearInterval(id);
      }, 50);
    },
    setOpened(v) { water.uniforms.uCeremony.value = v ? 1 : 0.45; lanterns.uniforms.uAmount.value = v ? 0.7 : 0.2; },
    destroy() {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize); ro.disconnect();
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
      k?.dispose(); signs.dispose(); env.renderer.dispose();
    },
  };
}
