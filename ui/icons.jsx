import { ICONS, MARK, markStroke } from '../public/js/icons.js';

const base = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };

export function Icon({ name, size = 20, className = '' }) {
  return <svg {...base} className={`i ${className}`} width={size} height={size} viewBox="0 0 24 24" strokeWidth="1.5" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />;
}

export function Mark({ size = 32, className = '' }) {
  return <svg {...base} className={`mark ${className}`} width={size} height={size} viewBox="0 0 32 32" strokeWidth={markStroke(size)} dangerouslySetInnerHTML={{ __html: MARK }} />;
}

export function Wordmark({ size = 28, stacked = false }) {
  return (
    <span className={`wordmark ${stacked ? 'stacked' : ''}`}>
      <Mark size={size} />
      <span className="wm-text">
        <span className="wm-th" lang="th">ลอยกระทง</span>
        <span className="wm-ja" lang="ja">ロイクラトン</span>
      </span>
    </span>
  );
}
