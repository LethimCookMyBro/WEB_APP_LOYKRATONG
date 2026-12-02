// A real 3D krathong (the same model as the big screen) for the phone UI:
// candle-lit, slowly turning and bobbing, recoloured live from `colors`.
// three.js loads lazily; until then (or without WebGL) a glow placeholder shows.
import { useEffect, useRef, useState } from 'react';

export function Krathong3D({ colors, size = 240, className = '', spin = 0.35, tilt = 0.42 }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let dead = false; let raf = 0; let visible = true;
    let cleanup = () => {};
    (async () => {
      try {
        const THREE = await import('three');
        const { hasWebGL } = await import('../public/js/scene-env.js');
        if (!hasWebGL()) throw new Error('no webgl');
        const { createKrathong, glowTexture } = await import('../public/js/krathong-model.js');
        if (dead) return;
        const canvas = canvasRef.current;
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
        // moonlight + warm fill + cool rim
        scene.add(new THREE.HemisphereLight(0xbfd0ff, 0x2a1a3a, 0.9));
        const key = new THREE.DirectionalLight(0xfff1d6, 1.3); key.position.set(2.5, 4, 3); scene.add(key);
        const rim = new THREE.DirectionalLight(0x8fa8ff, 1.1); rim.position.set(-3, 2, -3); scene.add(rim);
        const k = createKrathong({ colors, light: true, sign: false, smoke: 8 });
        scene.add(k.group);
        // soft candle glow behind the flower
        const haloM = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc66a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 });
        const halo = new THREE.Sprite(haloM); halo.scale.setScalar(3.2); halo.position.y = 0.7; scene.add(halo);
        const resize = () => {
          const w = canvas.clientWidth || size; const h = canvas.clientHeight || size;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.position.set(0, 1.9 + tilt * 2, 5.4);
          camera.lookAt(0, 0.62, 0);
          camera.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize); ro.observe(canvas);
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
        io.observe(canvas);
        const t0 = performance.now(); let last = t0;
        const frame = (now) => {
          raf = requestAnimationFrame(frame);
          if (!visible || document.hidden) { last = now; return; }
          const t = (now - t0) / 1000; const dt = Math.min(0.05, (now - last) / 1000); last = now;
          k.group.rotation.y = t * spin;
          k.group.position.y = Math.sin(t * 1.3) * 0.06;
          k.group.rotation.z = Math.sin(t * 0.9) * 0.035;
          k.update(t, dt);
          halo.material.opacity = 0.34 + Math.sin(t * 5.3) * 0.03;
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(frame);
        apiRef.current = { setColors: (c) => k.setColors(c) };
        setReady(true);
        cleanup = () => {
          cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
          k.dispose(); haloM.dispose(); renderer.dispose(); renderer.forceContextLoss?.();
        };
      } catch (e) {
        console.warn(e);
        if (!dead) setFailed(true);
      }
    })();
    return () => { dead = true; cleanup(); apiRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (colors) apiRef.current?.setColors(colors); }, [colors && JSON.stringify(colors)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={wrapRef} className={`lk-k3d ${ready ? 'is-ready' : ''} ${className}`} style={{ '--k3d': `${size}px` }} aria-hidden="true">
      <div className="lk-k3d-glow" />
      <div className="lk-k3d-water" />
      {!failed && <canvas ref={canvasRef} className="lk-k3d-canvas" />}
      {(failed || !ready) && <div className="lk-k3d-placeholder" />}
    </div>
  );
}
