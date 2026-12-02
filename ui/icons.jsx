// SVG icons for the UI (no emoji): Lucide line icons in gradient "icon
// tiles", proper flag drawings, and a lotus mark.
import {
  FlaskConical, BookOpen, HeartPulse, Smile, Trophy, PenLine, Sparkles,
} from 'lucide-react';

export const WISH_ICONS = {
  research_fast: { icon: FlaskConical, tone: 'violet' },
  study_well: { icon: BookOpen, tone: 'sky' },
  good_health: { icon: HeartPulse, tone: 'jade' },
  happiness: { icon: Smile, tone: 'gold' },
  success: { icon: Trophy, tone: 'lotus' },
  custom: { icon: PenLine, tone: 'gold' },
};

/** A rounded tile with a soft gradient and a line icon. */
export function IconTile({ icon: I = Sparkles, tone = 'gold', size = 48, className = '' }) {
  return (
    <span className={`lk-tile lk-tile-${tone} ${className}`} style={{ '--tile': `${size}px` }} aria-hidden="true">
      <I size={Math.round(size * 0.46)} strokeWidth={1.75} />
    </span>
  );
}

export function WishTile({ id, size }) {
  const w = WISH_ICONS[id] || WISH_ICONS.custom;
  return <IconTile icon={w.icon} tone={w.tone} size={size} />;
}

/* Flags drawn to their real proportions (3:2), inside a rounded frame. */
export function FlagTH({ size = 30 }) {
  return (
    <svg width={size * 1.5} height={size} viewBox="0 0 900 600" className="lk-flag-svg" aria-hidden="true">
      <rect width="900" height="600" fill="#A51931" />
      <rect y="100" width="900" height="400" fill="#F4F5F8" />
      <rect y="200" width="900" height="200" fill="#2D2A4A" />
    </svg>
  );
}
export function FlagJP({ size = 30 }) {
  return (
    <svg width={size * 1.5} height={size} viewBox="0 0 900 600" className="lk-flag-svg" aria-hidden="true">
      <rect width="900" height="600" fill="#F7F5F2" />
      <circle cx="450" cy="300" r="180" fill="#BC002D" />
    </svg>
  );
}

/* A small lotus mark (used where the 🪷 emoji used to be). */
export function LotusIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`lk-lotus ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="lkLotusG" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffd0dc" /><stop offset="1" stopColor="#ff7d9f" />
        </linearGradient>
      </defs>
      <path d="M12 4c1.9 2 2.8 4.1 2.8 6.3 0 2.6-1.3 4.6-2.8 5.7-1.5-1.1-2.8-3.1-2.8-5.7C9.2 8.1 10.1 6 12 4z" fill="url(#lkLotusG)" />
      <path d="M4.5 8.5c2.6.3 4.6 1.5 5.9 3.3 1 1.4 1.4 2.9 1.4 4.2-1.6.2-3.6-.2-5.2-1.6C5 13 4.4 10.9 4.5 8.5z" fill="url(#lkLotusG)" opacity=".9" />
      <path d="M19.5 8.5c-2.6.3-4.6 1.5-5.9 3.3-1 1.4-1.4 2.9-1.4 4.2 1.6.2 3.6-.2 5.2-1.6 1.6-1.4 2.2-3.5 2.1-5.9z" fill="url(#lkLotusG)" opacity=".9" />
      <path d="M3 16.5c3 1.9 6 2.8 9 2.8s6-.9 9-2.8c-1.2 2.4-4.6 4-9 4s-7.8-1.6-9-4z" fill="#3b9a5a" />
    </svg>
  );
}
