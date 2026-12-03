import { useEffect, useRef, useState } from 'react';

export function Krathong3D({ colors, size = 240, className = '', spin = 0.35, tilt = 0.42, highlight = null }) {
  const canvasRef = useRef(null);
  const viewRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { hasWebGL } = await import('../public/js/scene-env.js');
        if (!hasWebGL()) throw new Error('no webgl');
        const { createHeroView } = await import('../public/js/krathong-hero.js');
        if (dead) return;
        viewRef.current = createHeroView(canvasRef.current, { colors, spin, tilt });
        viewRef.current.highlight(highlight);
        await viewRef.current.firstFrame;
        if (!dead) setReady(true);
      } catch (e) {
        console.warn(e);
        if (!dead) setFailed(true);
      }
    })();
    return () => { dead = true; viewRef.current?.destroy(); viewRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { viewRef.current?.setColors(colors); }, [colors && JSON.stringify(colors)]);
  useEffect(() => { viewRef.current?.highlight(highlight); }, [highlight, ready]);

  const live = ready && !failed;
  return (
    <div className={`lk-k3d ${live ? 'is-ready' : ''} ${className}`} style={{ '--k3d': `${size}px` }} aria-hidden="true">
      {!failed && <canvas ref={canvasRef} className="lk-k3d-canvas" />}
      <div className="lk-k3d-glow" />
    </div>
  );
}
