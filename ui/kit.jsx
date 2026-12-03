import './app.css';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './icons.jsx';

let toasts = [];
let seq = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

export function toast(msg, type = '') {
  const id = ++seq;
  toasts = [...toasts.slice(-1), { id, msg, type }];
  emit();
  setTimeout(() => {
    toasts = toasts.map((x) => (x.id === id ? { ...x, out: true } : x)); emit();
    setTimeout(() => { toasts = toasts.filter((x) => x.id !== id); emit(); }, 220);
  }, type === 'err' ? 4200 : 3000);
}

function Toasts({ align }) {
  const list = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div className={`toasts ${align === 'start' ? 'start' : ''}`} role="status" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} className={`toast ${x.type === 'err' ? 'err' : ''} ${x.out ? 'out' : ''}`}>
          <Icon name={x.type === 'err' ? 'alert' : 'info'} size={18} />
          <span>{x.msg}</span>
        </div>
      ))}
    </div>
  );
}

export function Root({ children, toastAlign }) {
  return <>{children}<Toasts align={toastAlign} /></>;
}

export const vibrate = (p) => navigator.vibrate?.(p);
export const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Button({ children, variant, size, icon, iconEnd, block, busy, className = '', type = 'button', ...rest }) {
  const cls = ['btn', variant && `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', !children && 'btn-icon', className].filter(Boolean).join(' ');
  const s = size === 'sm' ? 18 : 20;
  return (
    <button type={type} className={cls} aria-busy={busy || undefined} {...rest}>
      {icon && <Icon name={icon} size={s} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={s} />}
    </button>
  );
}

export function TextField({ label, hideLabel, msg, tone, multiline, className = '', inputClass = '', onEnter, ...rest }) {
  const id = useId();
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field-label'}>{label}</label>
      <Tag id={id} className={`input ${inputClass}`} aria-describedby={msg ? `${id}-m` : undefined} aria-invalid={tone === 'err' || undefined}
        onKeyDown={onEnter ? (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); } } : undefined}
        {...rest} />
      {msg && <div id={`${id}-m`} className={`field-msg ${tone || ''}`}>{msg}</div>}
    </div>
  );
}

export function Segmented({ label, value, onChange, options, fill, className = '' }) {
  const keys = (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    const next = options[(i + d + options.length) % options.length];
    onChange(next.value);
    e.currentTarget.querySelectorAll('[role=radio]')[options.indexOf(next)]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={`seg ${fill ? 'fill' : ''} ${className}`} onKeyDown={keys}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} tabIndex={value === o.value || (value == null && o === options[0]) ? 0 : -1}
          onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

function useDialog(open) {
  const ref = useRef(null);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    if (open) {
      setShown(true);
      d.classList.remove('closing');
      if (!d.open) { d.showModal(); if (d.tabIndex === -1) d.focus(); }
      return undefined;
    }
    if (!d.open) return undefined;
    d.classList.add('closing');
    const id = setTimeout(() => { d.close(); d.classList.remove('closing'); setShown(false); }, 190);
    return () => clearTimeout(id);
  }, [open]);
  return [ref, shown];
}

export function Sheet({ open, onClose, label, closeLabel, children, footer, className = '' }) {
  const [ref, shown] = useDialog(open);
  return (
    <dialog ref={ref} className={`sheet ${className}`} aria-label={label} tabIndex={-1}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-head">
        <span className="sheet-grab" />
        <Button variant="quiet" icon="close" aria-label={closeLabel} className="sheet-x" onClick={onClose} />
      </div>
      <div className="sheet-body">{shown && children}</div>
      {footer && shown && <div className="sheet-foot">{footer}</div>}
    </dialog>
  );
}

export function Confirm({ open, title, body, action, cancel, onAction, onClose }) {
  const [ref] = useDialog(open);
  const hid = useId();
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={hid}
      onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id={hid}>{title}</h2>
      <p>{body}</p>
      <div className="dialog-actions">
        <Button variant="quiet" onClick={onClose} autoFocus>{cancel}</Button>
        <Button variant="danger" onClick={onAction}>{action}</Button>
      </div>
    </dialog>
  );
}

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

// the path stops 12% below the horizon so its glints never run beside the welcome's title stack
const MOON_PATH = [[1.2, 3, 0.34], [2.6, 4, 0.3], [4.4, 5, 0.27], [6.6, 6.5, 0.24], [9.2, 8, 0.21], [12.4, 9.5, 0.18]];
const FAR_LIGHTS = [[11, 1.1], [27, 2.3], [46, 0.7], [62, 3.4], [93, 1.7]];
const below = (depth) => `calc(var(--hz) + ${depth}%)`;
export function Backdrop({ scene = false }) {
  return (
    <div className={`backdrop ${scene ? 'is-scene' : ''}`} aria-hidden="true">
      <div className="bd-scene">
        <div className="bd-sky" />
        <div className="bd-moon" />
        <svg className="bd-hills" viewBox="0 0 400 40">
          <path d="M0 40V29c22-3 38-9 62-9 20 0 30 6 46 6 8 0 12-3 17-3V12l2-2 2 2v7c2 0 3 1 3 3 4 0 6 4 10 4 18 0 30-10 54-10 26 0 38 9 62 9 20 0 32-7 52-7 26 0 40 6 90 9v15z" />
        </svg>
        <div className="bd-river">
          {MOON_PATH.map(([depth, width, alpha], i) => (
            <span key={`m${i}`} className="bd-glint" style={{ top: below(depth), width: `${width}%`, opacity: alpha, animationDelay: `${-i * 0.9}s` }} />
          ))}
          {FAR_LIGHTS.map(([left, depth], i) => (
            <i key={`l${i}`} style={{ left: `${left}%`, top: below(depth), animationDelay: `${-i * 7}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
