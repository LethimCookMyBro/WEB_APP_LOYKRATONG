// pattern-view.js — writing practice ("pattern view").
//  • Japanese: real stroke order from KanjiVG, animated stroke by stroke with
//    numbered strokes, on a 十字 practice grid.
//  • Thai: the pen path worked out from the looped (หัวกลม) font by
//    thai-strokes.js — start at the round head, follow the line, then vowel
//    and tone marks — drawn with a moving pen on 4-line paper. (No official
//    stroke-order dataset exists for Thai, so this is a guide.)
import { svgIcon } from './icons.js';
import { STROKES as BUNDLED } from './data/stroke-data-ja.js';
import { thaiStrokes, BOX } from './thai-strokes.js';

// bundled kana + wish kanji, extended at runtime from /api/strokes
const STROKES = { ...BUNDLED };
const requested = new Set();
async function fetchMissing(text) {
  const missing = [...new Set([...text])].filter((c) => /[\u3041-\u30ff\u3005\u4e00-\u9fff]/u.test(c) && !STROKES[c] && !requested.has(c));
  if (!missing.length) return false;
  missing.forEach((c) => requested.add(c));
  try {
    const res = await fetch('/api/strokes?c=' + encodeURIComponent(missing.join('')));
    if (!res.ok) return false;
    const data = await res.json();
    Object.assign(STROKES, data);
    return Object.keys(data).length > 0;
  } catch { return false; }
}

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};

export function graphemes(text) {
  if (window.Intl && Intl.Segmenter) {
    return [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  }
  return text.match(/[฀-๿][ัิ-ฺ็-๎]*|./gsu) || [];
}


/* ------------------------------------------------------------------ */
/* Drawing polylines with a moving pen                                 */
/* ------------------------------------------------------------------ */
const toD = (pts) => 'M' + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L');

/**
 * Animate `paths` one after another (stroke-dashoffset) with a pen dot that
 * follows the line. Returns a stop() function.
 */
function animatePaths(paths, pen, { speed = 1, unitsPerSec = 60, gap = 220, done } = {}) {
  let raf = 0; let stopped = false;
  const lens = paths.map((p) => p.getTotalLength());
  paths.forEach((p, i) => { p.style.transition = 'none'; p.style.strokeDasharray = `${lens[i]} ${lens[i]}`; p.style.strokeDashoffset = String(lens[i]); p.setAttribute('opacity', 1); });
  let i = 0; let t0 = performance.now() + 150;
  const tick = (now) => {
    if (stopped) return;
    if (i >= paths.length) { pen?.setAttribute('opacity', 0); done?.(); return; }
    const dur = Math.max(350, (lens[i] / unitsPerSec) * 1000) / speed;
    const f = Math.min(1, Math.max(0, (now - t0) / dur));
    const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; // ease in-out
    paths[i].style.strokeDashoffset = String(lens[i] * (1 - e));
    if (pen) {
      const q = paths[i].getPointAtLength(lens[i] * e);
      pen.setAttribute('cx', q.x); pen.setAttribute('cy', q.y); pen.setAttribute('opacity', 1);
    }
    if (f >= 1) { i++; t0 = now + gap / speed; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

/* ------------------------------------------------------------------ */
/* Japanese                                                            */
/* ------------------------------------------------------------------ */
function jaCell(ch, size) {
  const cell = document.createElement('div');
  cell.className = 'pcell' + (size === 'lg' ? ' lg' : '');
  const svg = el('svg', { viewBox: '0 0 109 109', 'aria-label': ch });
  cell.appendChild(svg);
  // practice grid
  el('line', { x1: 54.5, y1: 4, x2: 54.5, y2: 105, stroke: '#e6c9a8', 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }, svg);
  el('line', { x1: 4, y1: 54.5, x2: 105, y2: 54.5, stroke: '#e6c9a8', 'stroke-width': 0.8, 'stroke-dasharray': '3 3' }, svg);
  const data = STROKES[ch];
  const strokes = [];
  if (!data) {
    const t = el('text', { x: 54.5, y: 80, 'text-anchor': 'middle', 'font-size': 72, fill: '#3a2b1b', 'font-family': "'Klee One','Noto Sans JP',serif" }, svg);
    t.textContent = ch;
    return { cell, strokes };
  }
  // ghost (dashed) strokes for tracing
  data.s.forEach((d) => el('path', { d, fill: 'none', stroke: '#d8c8b2', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '1 6.5' }, svg));
  const ink = el('g', {}, svg);
  const nums = el('g', {}, svg);
  data.s.forEach((d, i) => {
    const p = el('path', { d, fill: 'none', stroke: '#2b2118', 'stroke-width': 4.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ink);
    const n = data.n[i];
    let label = null;
    if (n) {
      label = el('text', { x: n[0], y: n[1], 'font-size': 9, fill: '#C4532F', 'font-weight': 700, 'font-family': 'system-ui,sans-serif', opacity: 0 }, nums);
      label.textContent = String(i + 1);
    }
    strokes.push({ path: p, label });
  });
  return { cell, strokes };
}

function renderJapanese(container, text, { size }) {
  const grid = document.createElement('div');
  grid.className = 'pattern-grid';
  container.appendChild(grid);
  const all = [];
  for (const ch of [...text]) {
    if (ch === ' ' || ch === '　') {
      const gap = document.createElement('div');
      gap.style.width = '100%'; gap.style.height = '0';
      grid.appendChild(gap);
      continue;
    }
    const { cell, strokes } = jaCell(ch, size);
    grid.appendChild(cell);
    all.push(...strokes);
  }
  let timers = [];
  function prepare() {
    all.forEach(({ path, label }) => {
      const len = path.getTotalLength();
      path.style.transition = 'none';
      path.style.strokeDasharray = `${len} ${len}`;
      path.style.strokeDashoffset = String(len);
      path.style.stroke = '#C4532F';
      if (label) label.setAttribute('opacity', 0);
    });
  }
  function play(speed = 1) {
    timers.forEach(clearTimeout); timers = [];
    prepare();
    let tAcc = 120;
    all.forEach(({ path, label }) => {
      const len = path.getTotalLength();
      const dur = Math.max(220, len * 9) / speed;
      timers.push(setTimeout(() => {
        path.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,.1,.4,1)`;
        path.style.strokeDashoffset = '0';
        if (label) label.setAttribute('opacity', 1);
        timers.push(setTimeout(() => { path.style.transition += ', stroke 400ms'; path.style.stroke = '#2b2118'; }, dur));
      }, tAcc));
      tAcc += dur + 90 / speed;
    });
    return tAcc;
  }
  function showAll() {
    timers.forEach(clearTimeout); timers = [];
    all.forEach(({ path, label }) => {
      path.style.transition = 'none'; path.style.strokeDasharray = 'none'; path.style.strokeDashoffset = '0';
      path.style.stroke = '#2b2118'; if (label) label.setAttribute('opacity', 1);
    });
  }
  return { play, showAll, stop() { timers.forEach(clearTimeout); }, strokeCount: all.length };
}

/* ------------------------------------------------------------------ */
/* Thai                                                                */
/* ------------------------------------------------------------------ */
function renderThai(container, text) {
  const wrap = document.createElement('div');
  wrap.className = 'pattern-line';
  container.appendChild(wrap);
  const fs = 72; const H = 132; const X0 = 12;
  const lines = { top: 22, xTop: 50, base: 92, bottom: 116 };
  const svg = el('svg', { viewBox: `0 0 400 ${H}`, height: H });
  wrap.appendChild(svg);
  const font = "'Noto Sans Thai Looped','Noto Sans Thai',sans-serif";
  const clusters = graphemes(text);
  let ink = []; let pen = null; let stopAnim = () => {};

  function layout() {
    stopAnim();
    svg.innerHTML = '';
    const g = document.createElement('canvas').getContext('2d');
    g.font = `${fs}px ${font}`;
    const w = Math.max(200, g.measureText(text).width + X0 * 2);
    svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
    svg.setAttribute('width', Math.round(w));
    Object.entries(lines).forEach(([k, y]) => el('line', {
      x1: 0, x2: w, y1: y, y2: y, stroke: k === 'base' ? '#e0b98f' : '#efdcc4', 'stroke-width': k === 'base' ? 1.2 : 0.8,
      'stroke-dasharray': k === 'base' ? '' : '4 4',
    }, svg));
    const ghost = el('text', { x: X0, y: lines.base, 'font-size': fs, 'font-family': font, fill: '#ece2d2' }, svg);
    ghost.textContent = text;
    // each cluster's pen path, moved from its 100-box to its place in the line
    const s = fs / BOX.fs;
    const g50 = document.createElement('canvas').getContext('2d');
    g50.font = `${BOX.fs}px ${font}`;
    let prefix = '';
    const starts = el('g', {}, svg);
    const inkG = el('g', {}, svg);
    ink = [];
    for (const c of clusters) {
      const left = X0 + g.measureText(prefix).width;
      const w50 = g50.measureText(c).width;
      for (const st of thaiStrokes(c)) {
        const pts = st.map(([x, y]) => [left + (x - (50 - w50 / 2)) * s, lines.base + (y - BOX.base) * s]);
        el('circle', { cx: pts[0][0], cy: pts[0][1], r: 3.2, fill: '#2fa86b', opacity: 0.85 }, starts);
        ink.push(el('path', { d: toD(pts), fill: 'none', stroke: '#C4532F', 'stroke-width': 4.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0 }, inkG));
      }
      prefix += c;
    }
    pen = el('circle', { r: 5, fill: '#C4532F', stroke: '#fff', 'stroke-width': 1.5, opacity: 0 }, svg);
  }
  layout();
  if (document.fonts) document.fonts.ready.then(() => { if (svg.isConnected) layout(); });

  function play(speed = 1) {
    stopAnim();
    stopAnim = animatePaths(ink, pen, { speed, unitsPerSec: 110, gap: 160, done: () => ink.forEach((p) => { p.style.transition = 'stroke .5s'; p.style.stroke = '#2b2118'; }) });
    ink.forEach((p) => { p.style.stroke = '#C4532F'; });
  }
  function showAll() {
    stopAnim();
    ink.forEach((p) => { p.style.transition = 'none'; p.style.strokeDasharray = 'none'; p.style.strokeDashoffset = '0'; p.style.stroke = '#2b2118'; p.setAttribute('opacity', 1); });
    pen?.setAttribute('opacity', 0);
  }
  return { play, showAll, stop() { stopAnim(); }, strokeCount: ink.length };
}

/**
 * Render a practice pattern into `container`.
 * @param {HTMLElement} container
 * @param {{text:string, script:'ja'|'th', size?:'md'|'lg', autoplay?:boolean, labels?:object}} opts
 */
export function renderPattern(container, { text, script, size = 'md', autoplay = true, labels = {} }) {
  container.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'pattern';
  container.appendChild(box);
  const ctrl = script === 'ja' ? renderJapanese(box, text, { size }) : renderThai(box, text);
  const controls = document.createElement('div');
  controls.className = 'pattern-controls';
  const mk = (label, fn, cls = 'btn btn-sm') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.innerHTML = label; b.onclick = fn;
    controls.appendChild(b); return b;
  };
  mk(`${svgIcon('play', 18)}${labels.play || 'Play'}`, () => ctrl.play(1));
  mk(`${svgIcon('slow', 18)}${labels.slow || 'Slow'}`, () => ctrl.play(0.45));
  mk(`${svgIcon('eye', 18)}${labels.all || 'All'}`, () => ctrl.showAll(), 'btn btn-sm btn-quiet');
  box.appendChild(controls);
  if (autoplay) setTimeout(() => ctrl.play(1), 250);
  if (script === 'ja') {
    // get real stroke order for characters we do not ship, then re-render once
    fetchMissing(text).then((got) => {
      if (got && box.isConnected) { ctrl.stop(); renderPattern(container, { text, script, size, autoplay, labels }); }
    });
  }
  return ctrl;
}

/* ------------------------------------------------------------------ */
/* One big character, for the on-screen writing pad                    */
/* ------------------------------------------------------------------ */

const THAI_FONT = "'Noto Sans Thai Looped','Noto Sans Thai',sans-serif";
const JA_FONT = "'Klee One','Noto Sans JP',serif";

/**
 * Draw one character (Japanese) or one Thai cluster into `svg` as a lesson:
 * a light grey letter to trace, red stroke-order numbers (Japanese), and a
 * play() animation that writes the letter in red and then fades back.
 * @returns {{play(speed?:number):void, stop():void, setGuide(on:boolean):void}}
 */
export function charLesson(svg, ch, script, { onUpdate } = {}) {
  let timers = [];
  let guideOn = true;
  let anim = [];      // elements animated by play()
  let ghost = null;   // layer hidden by setGuide(false)
  let pen = null;     // moving pen dot (Thai)
  let stopPen = () => {};
  const stop = () => { timers.forEach(clearTimeout); timers = []; stopPen(); pen?.setAttribute('opacity', 0); };

  function build() {
    stop();
    svg.innerHTML = '';
    anim = [];
    if (script === 'ja') {
      svg.setAttribute('viewBox', '0 0 109 109');
      const grid = el('g', { stroke: '#e6c9a8', 'stroke-width': 0.6, 'stroke-dasharray': '2.5 2.5' }, svg);
      el('line', { x1: 54.5, y1: 3, x2: 54.5, y2: 106 }, grid);
      el('line', { x1: 3, y1: 54.5, x2: 106, y2: 54.5 }, grid);
      ghost = el('g', {}, svg);
      const data = STROKES[ch];
      if (!data) {
        const tx = el('text', { x: 54.5, y: 84, 'text-anchor': 'middle', 'font-size': 80, fill: '#e2d5c2', 'font-family': JA_FONT }, ghost);
        tx.textContent = ch;
        return;
      }
      data.s.forEach((d) => el('path', { d, fill: 'none', stroke: '#e4d8c6', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ghost));
      const ink = el('g', {}, svg);
      data.s.forEach((d) => anim.push(el('path', { d, fill: 'none', stroke: '#C4532F', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0 }, ink)));
      const nums = el('g', {}, ghost);
      data.n.forEach((p, i) => {
        if (!p) return;
        el('circle', { cx: p[0] + 2.2, cy: p[1] - 2.8, r: 4.2, fill: '#fff6ef', opacity: 0.9 }, nums);
        const tx = el('text', { x: p[0] + 2.2, y: p[1] - 0.2, 'text-anchor': 'middle', 'font-size': 7.2, fill: '#d13a2e', 'font-weight': 700, 'font-family': 'system-ui,sans-serif' }, nums);
        tx.textContent = String(i + 1);
      });
    } else {
      svg.setAttribute('viewBox', '0 0 100 100');
      const { fs, base } = BOX;
      let xh = 30; // x-height, measured below when the font is ready
      try {
        const g = document.createElement('canvas').getContext('2d');
        g.font = `${fs}px ${THAI_FONT}`;
        const m = g.measureText('ก');
        if (m.actualBoundingBoxAscent) xh = m.actualBoundingBoxAscent;
      } catch { /* keep the estimate */ }
      const lines = { top: base - xh - 18, xTop: base - xh, base, bottom: base + 16 };
      Object.entries(lines).forEach(([k, y]) => el('line', {
        x1: 2, x2: 98, y1: y, y2: y, stroke: k === 'base' ? '#e0b98f' : '#efdcc4', 'stroke-width': k === 'base' ? 0.9 : 0.6,
        'stroke-dasharray': k === 'base' ? '' : '2.5 2.5',
      }, svg));
      ghost = el('g', {}, svg);
      const gt = el('text', { x: 50, y: base, 'text-anchor': 'middle', 'font-size': fs, fill: '#ebe1d1', 'font-family': THAI_FONT }, ghost);
      gt.textContent = ch;
      const strokes = thaiStrokes(ch);
      // the centre line to trace, and where each stroke starts
      strokes.forEach((st) => el('path', { d: toD(st), fill: 'none', stroke: '#c9b79d', 'stroke-width': 0.8, 'stroke-dasharray': '1.6 1.8', 'stroke-linecap': 'round' }, ghost));
      const inkG = el('g', {}, svg);
      strokes.forEach((st) => anim.push(el('path', { d: toD(st), fill: 'none', stroke: '#C4532F', 'stroke-width': 4.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0 }, inkG)));
      strokes.forEach((st, i) => {
        const [x, y] = st[0];
        el('circle', { cx: x, cy: y, r: 3.4, fill: '#2fa86b' }, ghost);
        if (strokes.length > 1) {
          el('circle', { cx: x + 4.2, cy: y - 4.2, r: 3.6, fill: '#fff6ef', opacity: 0.95 }, ghost);
          const tx = el('text', { x: x + 4.2, y: y - 1.8, 'text-anchor': 'middle', 'font-size': 6.4, fill: '#d13a2e', 'font-weight': 700, 'font-family': 'system-ui,sans-serif' }, ghost);
          tx.textContent = String(i + 1);
        }
      });
      pen = el('circle', { r: 3.2, fill: '#C4532F', stroke: '#fff', 'stroke-width': 1, opacity: 0 }, svg);
    }
    ghost.style.transition = 'opacity .25s';
    ghost.style.opacity = guideOn ? '1' : '0';
  }

  function play(speed = 1) {
    stop();
    if (!anim.length) return;
    if (script === 'ja') {
      let tAcc = 80;
      anim.forEach((p) => {
        const len = p.getTotalLength();
        p.style.transition = 'none';
        p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = String(len);
        p.setAttribute('opacity', 1);
      });
      anim.forEach((p) => {
        const len = p.getTotalLength();
        const dur = Math.max(260, len * 10) / speed;
        timers.push(setTimeout(() => { p.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,.1,.4,1)`; p.style.strokeDashoffset = '0'; }, tAcc));
        tAcc += dur + 120 / speed;
      });
      timers.push(setTimeout(() => anim.forEach((p) => { p.style.transition = 'opacity .8s'; p.setAttribute('opacity', 0); }), tAcc + 700));
    } else {
      stopPen = animatePaths(anim, pen, {
        speed, unitsPerSec: 38, gap: 260,
        done: () => timers.push(setTimeout(() => anim.forEach((p) => { p.style.transition = 'opacity .8s'; p.setAttribute('opacity', 0); }), 900)),
      });
    }
  }

  build();
  if (script === 'ja' && !STROKES[ch]) {
    fetchMissing(ch).then((got) => { if (got && svg.isConnected) { build(); onUpdate?.(); } });
  }
  if (script === 'th' && document.fonts) document.fonts.ready.then(() => { if (svg.isConnected) build(); });
  return {
    play,
    stop() { stop(); anim.forEach((p) => p.setAttribute('opacity', 0)); },
    setGuide(on) { guideOn = on; if (ghost) ghost.style.opacity = on ? '1' : '0'; },
  };
}
