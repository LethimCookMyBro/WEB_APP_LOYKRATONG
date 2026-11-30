// thai-strokes.js — how to write a Thai letter, worked out from the font.
//
// There is no stroke-order dataset for Thai, so we render the letter in the
// looped (หัวกลม) font, thin it to its centre line (Zhang–Suen), turn that
// line into a small graph, and walk it the way Thai is taught:
//   • start at the round head (the small loop), go round it,
//   • then follow the body, always taking the smoothest way on,
//   • marks above / below (vowels, tone marks) are separate strokes, written
//     after the letter, top-to-bottom / left-to-right.
// The result is a list of strokes (polylines) in writing order. It is a
// guide, not an official stroke-order standard.

const FONT = "'Noto Sans Thai Looped','Noto Sans Thai',sans-serif";
/** The 100 x 100 lesson box: font size and baseline used everywhere. */
export const BOX = { fs: 58, base: 72 };
const cache = new Map();

/* ------------------------------------------------------------------ */
/* 1. Render + thin                                                    */
/* ------------------------------------------------------------------ */

/** Draw `text` left-aligned at x (so a prefix lands where it sits in the whole cluster). */
function renderMask(text, S, fs, base, x) {
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.font = `${fs}px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(text, x, base);
  const d = g.getImageData(0, 0, S, S).data;
  const m = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  return m;
}

function thin(m, W, H) {
  const P = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : m[y * W + x]);
  let changed = true;
  const del = [];
  while (changed) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      del.length = 0;
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          if (!m[y * W + x]) continue;
          const p2 = P(x, y - 1); const p3 = P(x + 1, y - 1); const p4 = P(x + 1, y); const p5 = P(x + 1, y + 1);
          const p6 = P(x, y + 1); const p7 = P(x - 1, y + 1); const p8 = P(x - 1, y); const p9 = P(x - 1, y - 1);
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2];
          let A = 0;
          for (let k = 0; k < 8; k++) if (!seq[k] && seq[k + 1]) A++;
          if (A !== 1) continue;
          if (step === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
          del.push(y * W + x);
        }
      }
      if (del.length) { changed = true; for (const i of del) m[i] = 0; }
    }
  }
  return m;
}

/* ------------------------------------------------------------------ */
/* 2. Skeleton -> graph                                                */
/* ------------------------------------------------------------------ */

const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

function buildGraph(sk, W, H) {
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sk[y * W + x] === 1;
  const nbrs = (i) => {
    const x = i % W; const y = (i / W) | 0; const out = [];
    for (const [dx, dy] of N8) if (on(x + dx, y + dy)) out.push((y + dy) * W + x + dx);
    return out;
  };
  // crossing number: 1 = end, 2 = line, >=3 = junction
  const cross = (i) => {
    const x = i % W; const y = (i / W) | 0;
    let c = 0;
    for (let k = 0; k < 8; k++) {
      const a = on(x + N8[k][0], y + N8[k][1]); const b = on(x + N8[(k + 1) % 8][0], y + N8[(k + 1) % 8][1]);
      if (!a && b) c++;
    }
    return c;
  };
  const pix = [];
  for (let i = 0; i < W * H; i++) if (sk[i]) pix.push(i);
  const kind = new Map();
  for (const i of pix) {
    const n = nbrs(i).length;
    const c = cross(i);
    kind.set(i, n <= 1 ? 'end' : c >= 3 ? 'junc' : 'line');
  }
  // merge touching junction pixels into one node
  const nodeOf = new Map(); const nodes = [];
  for (const i of pix) {
    if (kind.get(i) === 'line' || nodeOf.has(i)) continue;
    const id = nodes.length; const members = [i]; nodeOf.set(i, id);
    if (kind.get(i) === 'junc') {
      for (let k = 0; k < members.length; k++) {
        for (const q of nbrs(members[k])) if (kind.get(q) === 'junc' && !nodeOf.has(q)) { nodeOf.set(q, id); members.push(q); }
      }
    }
    const cx = members.reduce((a, p) => a + (p % W), 0) / members.length;
    const cy = members.reduce((a, p) => a + ((p / W) | 0), 0) / members.length;
    nodes.push({ id, members, x: cx, y: cy, kind: kind.get(i), edges: [] });
  }
  const edges = [];
  const used = new Set();
  const pt = (i) => [i % W, (i / W) | 0];
  for (const n of nodes) {
    for (const m0 of n.members) {
      for (const q of nbrs(m0)) {
        if (nodeOf.get(q) === n.id || used.has(q)) continue;
        if (nodeOf.has(q)) { // node right next to node
          const key = `${Math.min(n.id, nodeOf.get(q))}-${Math.max(n.id, nodeOf.get(q))}`;
          if (used.has(key)) continue; used.add(key);
          const e = { a: n.id, b: nodeOf.get(q), pts: [[n.x, n.y], [nodes[nodeOf.get(q)].x, nodes[nodeOf.get(q)].y]] };
          edges.push(e); continue;
        }
        const path = [pt(m0)]; let prev = m0; let cur = q; let end = null;
        const seen = new Set([m0]);
        for (let guard = 0; guard < W * H; guard++) {
          used.add(cur); seen.add(cur); path.push(pt(cur));
          const cand = nbrs(cur).filter((r) => r !== prev && !seen.has(r));
          const nodeHit = cand.find((r) => nodeOf.has(r) && !(nodeOf.get(r) === n.id && path.length < 4));
          if (nodeHit !== undefined) { end = nodeOf.get(nodeHit); path.push(pt(nodeHit)); break; }
          const free = cand.filter((r) => !used.has(r));
          if (!free.length) {
            // closed back onto our own start node, or a dead pixel
            if (nbrs(cur).some((r) => nodeOf.get(r) === n.id) && path.length > 4) { end = n.id; path.push([n.x, n.y]); }
            break;
          }
          // prefer the 4-neighbour (avoids cutting corners)
          free.sort((r1, r2) => (Math.abs((r1 % W) - (cur % W)) + Math.abs(((r1 / W) | 0) - ((cur / W) | 0))) - (Math.abs((r2 % W) - (cur % W)) + Math.abs(((r2 / W) | 0) - ((cur / W) | 0))));
          prev = cur; cur = free[0];
        }
        if (end === null) continue;
        path[0] = [n.x, n.y];
        edges.push({ a: n.id, b: end, pts: path });
      }
    }
  }
  // plain rings (no node at all): start at the left-most pixel
  const covered = new Set(); for (const n of nodes) n.members.forEach((m) => covered.add(m));
  for (const i of pix) {
    if (covered.has(i) || used.has(i)) continue;
    // walk the ring
    const ring = []; let prev = -1; let cur = i; const seen = new Set();
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur); used.add(cur); ring.push(pt(cur));
      const nx = nbrs(cur).filter((r) => r !== prev && !seen.has(r));
      prev = cur; cur = nx[0];
    }
    if (ring.length < 6) continue;
    const id = nodes.length;
    nodes.push({ id, members: [i], x: ring[0][0], y: ring[0][1], kind: 'junc', edges: [] });
    ring.push(ring[0]);
    edges.push({ a: id, b: id, pts: ring });
  }
  edges.forEach((e, k) => { e.id = k; e.len = polyLen(e.pts); nodes[e.a].edges.push(k); if (e.b !== e.a) nodes[e.b].edges.push(k); });
  return { nodes, edges };
}

const polyLen = (p) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** Drop short spurs that thinning leaves at corners. */
function prune(G, minLen) {
  for (let pass = 0; pass < 3; pass++) {
    let removed = false;
    for (const e of G.edges) {
      if (e.dead || e.a === e.b) continue;
      const na = G.nodes[e.a]; const nb = G.nodes[e.b];
      const live = (n) => n.edges.filter((k) => !G.edges[k].dead).length;
      const leafA = live(na) === 1; const leafB = live(nb) === 1;
      if (e.len < minLen && (leafA || leafB) && !(leafA && leafB)) { e.dead = true; removed = true; }
    }
    if (!removed) break;
  }
}

/* ------------------------------------------------------------------ */
/* 3. Walk the graph in writing order                                  */
/* ------------------------------------------------------------------ */

function dirAt(pts, fromEnd) {
  const n = pts.length; const k = Math.min(8, n - 1);
  const [a, b] = fromEnd ? [pts[n - 1 - k], pts[n - 1]] : [pts[0], pts[k]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
const oriented = (e, from) => (e.a === from ? e.pts : [...e.pts].reverse());

function walkComponent(G, compNodes, scale) {
  const live = (n) => G.nodes[n].edges.filter((k) => !G.edges[k].dead);
  const edgesIn = new Set(); compNodes.forEach((n) => live(n).forEach((k) => edgesIn.add(k)));
  if (!edgesIn.size) return [];
  const loops = [...edgesIn].map((k) => G.edges[k]).filter((e) => e.a === e.b);
  let start; let firstLoop = null;
  if (loops.length) {
    // the head: the smallest loop
    firstLoop = loops.sort((p, q) => p.len - q.len)[0];
    start = firstLoop.a;
  } else {
    // no loop: start at the end point nearest the top-left
    const ends = compNodes.filter((n) => live(n).length === 1);
    const pool = ends.length ? ends : compNodes;
    start = pool.sort((p, q) => (G.nodes[p].x + G.nodes[p].y * 0.35) - (G.nodes[q].x + G.nodes[q].y * 0.35))[0];
  }
  const usedE = new Set();
  const retraced = new Set();
  let lastEdge = null;
  const strokes = [];
  // number of unused edges reachable from node n
  const reach = (n, skip) => {
    const seenN = new Set([n]); const seenE = new Set(); const q = [n];
    while (q.length) {
      const x = q.pop();
      for (const k of live(x)) {
        if (!edgesIn.has(k) || usedE.has(k) || k === skip || seenE.has(k)) continue;
        seenE.add(k);
        const e = G.edges[k]; const o = e.a === x ? e.b : e.a;
        if (!seenN.has(o)) { seenN.add(o); q.push(o); }
      }
    }
    return seenE.size;
  };
  // an edge is a bridge if taking it strands edges we could still reach now
  const isBridge = (k) => {
    const e = G.edges[k]; if (e.a === e.b) return false;
    const from = cur; const to = e.a === from ? e.b : e.a;
    return reach(to, k) + 1 < reach(from, -1);
  };
  let cur = start; let stroke = []; let heading = null;
  const pushPts = (pts) => { if (!stroke.length) stroke.push(...pts); else stroke.push(...pts.slice(1)); };
  for (let guard = 0; guard < 200; guard++) {
    const opts = live(cur).filter((k) => edgesIn.has(k) && !usedE.has(k));
    if (!opts.length && lastEdge !== null && usedE.size < edgesIn.size) {
      // dead end: like a hand does, go back down a short stem we just drew
      const e = G.edges[lastEdge]; const back = e.a === cur ? e.b : e.a;
      const more = live(back).some((k) => edgesIn.has(k) && !usedE.has(k));
      if (more && e.len < 40 * scale && e.a !== e.b && !retraced.has(lastEdge)) {
        retraced.add(lastEdge);
        const pts = oriented(e, cur);
        pushPts(pts); heading = dirAt(pts, true); cur = back;
        continue;
      }
    }
    if (!opts.length) {
      if (stroke.length) strokes.push(stroke);
      stroke = []; heading = null;
      // jump to the nearest node that still has unused edges
      const rest = compNodes.filter((n) => live(n).some((k) => edgesIn.has(k) && !usedE.has(k)));
      if (!rest.length) break;
      lastEdge = null;
      const here = G.nodes[cur];
      cur = rest.sort((p, q) => Math.hypot(G.nodes[p].x - here.x, G.nodes[p].y - here.y) - Math.hypot(G.nodes[q].x - here.x, G.nodes[q].y - here.y))[0];
      continue;
    }
    let pick; let pts;
    if (firstLoop && !usedE.has(firstLoop.id) && opts.includes(firstLoop.id)) {
      pick = firstLoop.id;
      // go round the head in the direction that flows best into the body
      const body = opts.filter((k) => k !== pick).map((k) => G.edges[k]);
      pts = firstLoop.pts;
      if (body.length) {
        const out = dirAt(oriented(body.sort((p, q) => q.len - p.len)[0], cur), false);
        const fwd = dirAt(pts, true); const rev = dirAt([...pts].reverse(), true);
        if (rev[0] * out[0] + rev[1] * out[1] > fwd[0] * out[0] + fwd[1] * out[1]) pts = [...pts].reverse();
      }
    } else if (heading) {
      // keep the pen down: never take a bridge while another way exists
      // (Fleury), then take the smoothest continuation
      const safe = opts.filter((k) => !isBridge(k));
      const pool = safe.length ? safe : opts;
      let best = -Infinity;
      for (const k of pool) {
        const e = G.edges[k];
        let p = oriented(e, cur);
        if (e.a === e.b) { // a loop: go round it in the smoother direction
          const r = [...p].reverse();
          const dp = dirAt(p, false); const dr = dirAt(r, false);
          if (dr[0] * heading[0] + dr[1] * heading[1] > dp[0] * heading[0] + dp[1] * heading[1]) p = r;
        }
        const d = dirAt(p, false);
        const score = d[0] * heading[0] + d[1] * heading[1];
        if (score > best) { best = score; pick = k; pts = p; }
      }
    } else {
      pick = opts.sort((p, q) => G.edges[q].len - G.edges[p].len)[0];
      pts = oriented(G.edges[pick], cur);
    }
    usedE.add(pick); lastEdge = pick;
    pushPts(pts);
    heading = dirAt(pts, true);
    const e = G.edges[pick];
    cur = e.a === cur ? e.b : e.a;
    if (e.a === e.b) cur = e.a;
  }
  if (stroke.length) strokes.push(stroke);
  return strokes;
}

/* ------------------------------------------------------------------ */
/* 4. Smooth                                                           */
/* ------------------------------------------------------------------ */

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let idx = 0; let max = 0;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = L ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= eps) return [a, b];
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)];
}
function chaikin(pts, n = 2) {
  let p = pts;
  for (let k = 0; k < n; k++) {
    if (p.length < 3) return p;
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* Public                                                              */
/* ------------------------------------------------------------------ */

/**
 * Strokes for one Thai cluster (a letter with its vowel / tone marks), in a
 * 100 x 100 box where the letter is drawn at font-size BOX.fs with its baseline
 * at y = BOX.base, centred on x = 50 (the same box as the lesson SVG).
 * @returns {{x:number,y:number}[][]}  strokes in writing order
 */
export function thaiStrokes(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const S = 400; const k = S / 100;
  // centred like the lesson SVG (text-anchor: middle)
  const mg = document.createElement('canvas').getContext('2d');
  mg.font = `${BOX.fs * k}px ${FONT}`;
  const x0 = S / 2 - mg.measureText(ch).width / 2;
  const sk = thin(renderMask(ch, S, BOX.fs * k, BOX.base * k, x0), S, S);
  const G = buildGraph(sk, S, S);
  prune(G, 7 * k);
  // connected components of the graph
  const comp = new Array(G.nodes.length).fill(-1); const comps = [];
  G.nodes.forEach((n) => {
    if (comp[n.id] !== -1) return;
    const id = comps.length; const list = [n.id]; comp[n.id] = id;
    for (let i = 0; i < list.length; i++) {
      for (const e of G.nodes[list[i]].edges.map((q) => G.edges[q]).filter((q) => !q.dead)) {
        for (const o of [e.a, e.b]) if (comp[o] === -1) { comp[o] = id; list.push(o); }
      }
    }
    comps.push(list);
  });
  // small pieces that touch belong together (thinning can split a tiny ring)
  {
    const box = (list) => {
      const pts = [...new Set(list.flatMap((n) => G.nodes[n].edges))].filter((q) => !G.edges[q].dead).flatMap((q) => G.edges[q].pts);
      if (!pts.length) return null;
      const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    let merged = true;
    while (merged) {
      merged = false;
      outer: for (let i = 0; i < comps.length; i++) {
        for (let j = i + 1; j < comps.length; j++) {
          const a = box(comps[i]); const b = box(comps[j]);
          if (!a || !b) continue;
          const small = (r) => r[2] - r[0] < 12 * k && r[3] - r[1] < 12 * k;
          const pad = 0.9 * k;
          if (small(a) && small(b) && a[0] - pad <= b[2] && b[0] - pad <= a[2] && a[1] - pad <= b[3] && b[1] - pad <= a[3]) {
            comps[i] = comps[i].concat(comps[j]); comps.splice(j, 1); merged = true; break outer;
          }
        }
      }
    }
  }
  // writing order = typing order: consonant, then vowel marks, then tone
  // marks. Find which character each piece belongs to by rendering the
  // cluster one character at a time and seeing when the piece appears.
  const cps = [...ch];
  const prefixMasks = cps.map((_, i) => renderMask(cps.slice(0, i + 1).join(''), S, BOX.fs * k, BOX.base * k, x0));
  const inkNear = (m, x, y) => {
    for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) {
      const xx = Math.round(x + dx); const yy = Math.round(y + dy);
      if (xx >= 0 && yy >= 0 && xx < S && yy < S && m[yy * S + xx]) return true;
    }
    return false;
  };
  const info = comps.map((list) => {
    const es = new Set(); list.forEach((n) => G.nodes[n].edges.forEach((q) => { if (!G.edges[q].dead) es.add(q); }));
    const pts = [...es].flatMap((q) => G.edges[q].pts);
    const len = [...es].reduce((a, q) => a + G.edges[q].len, 0);
    let order = cps.length - 1;
    for (let i = 0; i < prefixMasks.length && pts.length; i++) {
      const hit = pts.filter(([x, y]) => inkNear(prefixMasks[i], x, y)).length / pts.length;
      if (hit > 0.6) { order = i; break; }
    }
    const ys = list.map((n) => G.nodes[n].y); const xs = list.map((n) => G.nodes[n].x);
    return { list, len, order, y: Math.min(...ys), x: Math.min(...xs) };
  }).filter((c) => c.len > 2 * k);
  // tone marks (่ ้ ๊ ๋ ์ ็) are written last and sit on top: the topmost piece
  // that is not the letter itself. Fonts move them when other marks follow,
  // so this beats the prefix match.
  const toneAt = cps.findIndex((c) => /[\u0E47-\u0E4C]/.test(c));
  if (toneAt > 0 && info.length > 1) {
    const mainIdx = info.reduce((m, c, i) => (c.order === 0 && (m < 0 || c.len > info[m].len) ? i : m), -1);
    const cand = info.filter((c, i) => i !== mainIdx).sort((p, q) => p.y - q.y)[0];
    for (const c of info) if (c !== cand && c.order === toneAt) c.order = toneAt < cps.length - 1 ? toneAt + 1 : toneAt - 0.5;
    if (cand) cand.order = toneAt;
  }
  // same character: bigger piece first for the letter itself, else top-to-bottom
  info.sort((a, b) => (a.order - b.order) || (a.order === 0 ? b.len - a.len : (a.y - b.y) || (a.x - b.x)));
  const strokes = [];
  for (const c of info) {
    // a tiny ring (the circle of ำ, ํ): one round stroke, starting at the top
    const cpts = [...new Set(c.list.flatMap((n) => G.nodes[n].edges))].filter((q) => !G.edges[q].dead).flatMap((q) => G.edges[q].pts);
    const bx = Math.max(...cpts.map((p) => p[0])) - Math.min(...cpts.map((p) => p[0]));
    const by = Math.max(...cpts.map((p) => p[1])) - Math.min(...cpts.map((p) => p[1]));
    const cx = cpts.reduce((a, p) => a + p[0], 0) / cpts.length; const cy = cpts.reduce((a, p) => a + p[1], 0) / cpts.length;
    const radii = cpts.map((p) => Math.hypot(p[0] - cx, p[1] - cy));
    const rm = radii.reduce((a, r) => a + r, 0) / (radii.length || 1);
    const ringLike = radii.length > 8 && rm > 1.2 * k && radii.filter((r) => r > rm * 0.6 && r < rm * 1.4).length / radii.length > 0.85
      && Math.min(...radii) > rm * 0.45 && bx / Math.max(1, by) > 0.6 && bx / Math.max(1, by) < 1.7;
    if (bx < 11 * k && by < 11 * k && ringLike) {
      const ang = (p) => (Math.atan2(p[1] - cy, p[0] - cx) + Math.PI * 2.5) % (Math.PI * 2); // 0 at the top
      const ring = [...cpts].sort((p, q) => ang(q) - ang(p)); // counter-clockwise from the top
      ring.push(ring[0]);
      strokes.push(chaikin(simplify(ring, 1.2), 2).map(([x, y]) => [x / k, y / k]));
      continue;
    }
    const parts = walkComponent(G, c.list, k).filter((st) => polyLen(st) >= 1.5 * k);
    // join pieces that start where the last one ended (small rings break up)
    const merged = [];
    for (const st of parts) {
      const last = merged[merged.length - 1];
      if (last) {
        const [ex, ey] = last[last.length - 1]; const [sx, sy] = st[0];
        if (Math.hypot(ex - sx, ey - sy) < 4 * k) { last.push(...st); continue; }
      }
      merged.push([...st]);
    }
    for (const st of merged) {
      if (polyLen(st) < 2.5 * k) continue;
      strokes.push(chaikin(simplify(st, 1.6), 2).map(([x, y]) => [x / k, y / k]));
    }
  }
  // only remember results made with the real font (not a fallback)
  try { if (!document.fonts || document.fonts.check(`${BOX.fs}px ${FONT}`, ch)) cache.set(ch, strokes); } catch { /* ignore */ }
  return strokes;
}
