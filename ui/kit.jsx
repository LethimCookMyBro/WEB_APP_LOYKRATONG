// Shared pieces for the Astryx pages: styles, the night theme, toasts that
// plain JS modules can call, and a helper to mount plain-DOM widgets.
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import './night-theme.css';
import './app.css';

import { useEffect, useRef } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { useToast, ToastViewport } from '@astryxdesign/core/Toast';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

export function Root({ children }) {
  // pointer spotlight for .lk-spot cards (sets --mx/--my on the card under the pointer)
  useEffect(() => {
    const on = (e) => {
      const el = e.target?.closest?.('.lk-spot');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => window.removeEventListener('pointermove', on);
  }, []);
  return (
    <Theme theme={neutralTheme} mode="dark">
      <ToastViewport position="topEnd" maxVisible={2} inset={{ top: 64 }}>
        <div className="lk-root">{children}</div>
        <ToastBridge />
      </ToastViewport>
    </Theme>
  );
}

/* Toasts: the camera, writing pad and 3D modules are plain JS, so they get a
   function; it forwards to Astryx's toast once React has mounted. */
let showToastRef = null;
const pending = [];
function ToastBridge() {
  const show = useToast();
  useEffect(() => {
    showToastRef = show;
    pending.splice(0).forEach((a) => toast(...a));
    return () => { showToastRef = null; };
  }, [show]);
  return null;
}
export function toast(msg, type = '') {
  if (!showToastRef) { pending.push([msg, type]); return; }
  showToastRef({ body: msg, type: type === 'err' ? 'error' : 'info', isAutoHide: true, autoHideDuration: 2800 });
}

export const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };

/** Mount a plain-DOM widget (pattern view, etc.) into a div and re-run when deps change. */
export function Mount({ render, deps = [], className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    el.innerHTML = '';
    const cleanup = render(el);
    return () => { if (typeof cleanup === 'function') cleanup(); if (el) el.innerHTML = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <div ref={ref} className={className} />;
}

export const LotusLogo = ({ size = 28 }) => <img src="/assets/lotus.svg" alt="" width={size} height={size} className="lk-logo" />;

/* The night river behind every page: sky, stars, moon, rising lanterns, and
   water with floating candle lights. Pure CSS animation (transform/opacity
   only), so it stays cheap on phones. */
const LANTERNS = [
  { l: '8%', d: '-2s', s: 0.9, t: '19s' }, { l: '19%', d: '-11s', s: 0.6, t: '24s' }, { l: '31%', d: '-6s', s: 0.75, t: '21s' },
  { l: '68%', d: '-14s', s: 0.7, t: '23s' }, { l: '79%', d: '-4s', s: 1, t: '18s' }, { l: '91%', d: '-9s', s: 0.65, t: '26s' },
];
const LIGHTS = [
  { l: '6%', b: '9%', d: '-1s' }, { l: '17%', b: '15%', d: '-3s' }, { l: '29%', b: '6%', d: '-2s' }, { l: '43%', b: '12%', d: '-4s' },
  { l: '58%', b: '7%', d: '-1.5s' }, { l: '71%', b: '14%', d: '-3.5s' }, { l: '84%', b: '8%', d: '-2.5s' }, { l: '94%', b: '17%', d: '-0.5s' },
];
export function Scene() {
  return (
    <div className="lk-scene" aria-hidden="true">
      <div className="lk-stars" />
      <div className="lk-stars lk-stars-2" />
      <div className="lk-moon" />
      {LANTERNS.map((x, i) => <span key={i} className="lk-lantern" style={{ left: x.l, animationDelay: x.d, animationDuration: x.t, '--s': x.s }} />)}
      <div className="lk-water">
        <div className="lk-moonpath" />
        {LIGHTS.map((x, i) => <span key={i} className="lk-light" style={{ left: x.l, bottom: x.b, animationDelay: x.d }} />)}
      </div>
    </div>
  );
}
