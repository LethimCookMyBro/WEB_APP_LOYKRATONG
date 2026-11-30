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
