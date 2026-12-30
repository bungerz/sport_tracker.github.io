// ============================================================
// La carte : un relief calculé, ses courbes de niveau, et le sentier
// dont chaque repère vient du carnet.
// ============================================================

import { html, raw } from './lib.js';
import { L } from './i18n.js';
import { markShort, destShort, bestOf } from './route.js';

const W = 400, H = 760, STEP = 10, TOP = 78, FOOT = 705;
const r1 = (v) => Math.round(v * 10) / 10;
const rng = (seed) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 3266489909) >>> 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
const SEED = { mountain: 11, carry: 42, row: 77, desk: 105 };
const memo = {};

/** Relie les morceaux de courbe (marching squares) puis les lisse. */
function contour(z, nx, ny, level) {
  const at = new Map(), pts = new Map();
  const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!at.has(p)) at.set(p, []); at.get(p).push(q); } };
  const cut = (i, j, vert) => {
    const k = (j * (nx + 1) + i) * 2 + (vert ? 1 : 0);
    if (!pts.has(k)) {
      const a = z[j][i], b = vert ? z[j + 1][i] : z[j][i + 1], t = (level - a) / (b - a);
      pts.set(k, vert ? [i * STEP, (j + t) * STEP] : [(i + t) * STEP, j * STEP]);
    }
    return k;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = (z[j][i] > level) | ((z[j][i + 1] > level) << 1) | ((z[j + 1][i + 1] > level) << 2) | ((z[j + 1][i] > level) << 3);
    if (!c || c === 15) continue;
    const n = () => cut(i, j, false), s = () => cut(i, j + 1, false), w = () => cut(i, j, true), e = () => cut(i + 1, j, true);
    if (c === 1 || c === 14) link(n(), w());
    else if (c === 2 || c === 13) link(n(), e());
    else if (c === 4 || c === 11) link(e(), s());
    else if (c === 8 || c === 7) link(s(), w());
    else if (c === 3 || c === 12) link(w(), e());
    else if (c === 6 || c === 9) link(n(), s());
    else if (c === 5) { link(n(), e()); link(s(), w()); } else { link(n(), w()); link(e(), s()); }
  }
  let d = '';
  const used = new Set();
  const walk = (from) => {
    const chain = [from];
    used.add(from);
    for (let k = from; ;) { const nx2 = at.get(k).find((q) => !used.has(q)); if (nx2 == null) break; used.add(nx2); chain.push(nx2); k = nx2; }
    if (chain.length < 6) return;
    const closed = at.get(chain[chain.length - 1]).includes(from), p = chain.map((k) => pts.get(k));
    if (closed) p.push(p[0], p[1]);
    d += `M${r1(p[0][0])} ${r1(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${r1(p[i][0])} ${r1(p[i][1])} ${r1((p[i][0] + p[i + 1][0]) / 2)} ${r1((p[i][1] + p[i + 1][1]) / 2)}`;
  };
  for (const [k, v] of at) if (v.length === 1 && !used.has(k)) walk(k);
  for (const k of at.keys()) if (!used.has(k)) walk(k);
  return d;
}

function terrain(dest) {
  if (memo[dest]) return memo[dest];
  const rnd = rng(SEED[dest] || 1), nx = W / STEP, ny = H / STEP;
  const bumps = Array.from({ length: 13 }, () => [rnd() * W, 60 + rnd() * (H - 60), 36 + rnd() * 70, (rnd() - 0.42) * 0.3]);
  const h = (x, y) => 0.95 * Math.exp(-(((x - 212) / 175) ** 2) - ((y - TOP + 14) / 300) ** 2) + 0.32 * (1 - y / H) + bumps.reduce((a, [bx, by, s, v]) => a + v * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * s * s)), 0);
  const z = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => h(i * STEP, j * STEP)));
  let thin = '', thick = '';
  for (let i = -4; i < 28; i++) { const d = contour(z, nx, ny, i * 0.055 + 0.001); if (i % 5 === 0) thick += d; else thin += d; }
  const wood = Array.from({ length: 5 }, () => [rnd() * W, 330 + rnd() * 400, 46 + rnd() * 50, 26 + rnd() * 30, rnd() * 60 - 30].map(r1));
  const side = rnd() < 0.5 ? 52 : 348;
  return (memo[dest] = { thin, thick, wood, lake: [side, 610], phase: rnd() * 6 });
}

/** Points du sentier : le départ, puis un point par repère. */
function points(dest, n) {
  const { phase } = terrain(dest);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = 92 * (1 - t) ** 0.6 + 8;
    return i === n ? [212, TOP] : [r1(204 + a * Math.sin(phase + i * 1.18)), r1(FOOT - t * (FOOT - TOP))];
  });
}
const curve = (p) => {
  let d = `M${p[0]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, k = 0.19;
    d += `C${r1(b[0] + (c[0] - a[0]) * k)} ${r1(b[1] + (c[1] - a[1]) * k)} ${r1(c[0] - (e[0] - b[0]) * k)} ${r1(c[1] - (e[1] - b[1]) * k)} ${c}`;
  }
  return d;
};
/** Cairn dessiné à sa base (x, y). */
export const cairnAt = (x, y, k = 1) => raw(`<g transform="translate(${x} ${y}) scale(${k})" class="cairn"><path d="M-9 0c-1-4 3-6 9-6s10 2 9 6c-1 2-17 2-18 0z"/><path d="M-6-7c-1-3 2-5 6-5s7 2 6 5c-1 1.5-11 1.5-12 0z"/><path d="M-3.5-13c-.5-3 1-5 3.5-5s4 2 3.5 5c-.5 1-6.5 1-7 0z"/></g>`);

/**
 * mode 'full' : toute la carte, repères cliquables.
 * mode 'hero' : la fenêtre autour de là où on en est.
 */
export function mapView(db, rt, mode = 'full') {
  const dest = db.dest, t = terrain(dest), n = rt.total, P = points(dest, n), here = rt.next ? rt.marks.indexOf(rt.next) : n;
  const part = rt.next ? 0.34 + 0.42 * bestOf(db, rt.next).part : 0;
  const a = P[here], b = P[here + 1] || a, d = curve(P), full = mode === 'full';
  const y0 = full ? 0 : Math.round(Math.min(H - 262, Math.max(0, (a[1] + b[1]) / 2 - 118)));
  // Longueur parcourue : approchée segment par segment, suffisante pour le tracé
  const len = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) * 1.045), all = len.reduce((x, y) => x + y, 0);
  const done = len.slice(0, here).reduce((x, y) => x + y, 0) + (len[here] || 0) * part;
  const pos = rt.next ? [r1(a[0] + (b[0] - a[0]) * part), r1(a[1] + (b[1] - a[1]) * part)] : a;
  const labels = rt.marks.map((m, i) => {
    const [x, y] = P[i + 1], end = x < 204, isNext = m === rt.next, last = i === n - 1;
    const name = last ? destShort(dest) : markShort(m);
    const body = html`${m.got && !last ? cairnAt(x, y + 5, 0.95) : last ? raw(`<path class="peak ${m.got ? 'got' : ''}" d="M${x - 10} ${y + 6}L${x} ${y - 12}L${x + 10} ${y + 6}z"/>`) : isNext ? raw(`<path class="aim" d="M${x} ${y - 9}l9 9-9 9-9-9z"/>`) : raw(`<circle class="dot" cx="${x}" cy="${y}" r="4.5"/>`)}
      <text x="${last ? x : end ? x - 15 : x + 15}" y="${last ? y - 20 : y + 4.5}" text-anchor="${last ? 'middle' : end ? 'end' : 'start'}" class="${isNext ? 'on' : ''} ${last ? 'top' : ''}">${name}</text>`;
    return full ? html`<g role="button" tabindex="0" data-act="mark" data-v="${m.id}" aria-label="${m.name}${m.got ? L(', fait', ', done') : ''}"><circle cx="${x}" cy="${y}" r="21" fill="transparent"/>${body}</g>` : html`<g>${body}</g>`;
  });
  return html`<svg class="map m-${mode}" viewBox="0 ${y0} ${W} ${full ? H : 262}" preserveAspectRatio="xMidYMid slice" ${raw(full ? `role="group" aria-label="${L('Carte de ton itinéraire', 'Map of your route')}"` : 'aria-hidden="true"')}>
    ${raw(`<defs><linearGradient id="g-${mode}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBFBF7"/><stop offset=".45" stop-color="#F1F3E4"/><stop offset="1" stop-color="#DCE9D2"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g-${mode})"/>
    ${t.wood.map(([x, y, a1, b1, rot]) => `<ellipse class="wood" cx="${x}" cy="${y}" rx="${a1}" ry="${b1}" transform="rotate(${rot} ${x} ${y})"/>`).join('')}
    <path class="lake" d="M${t.lake[0] - 38} ${t.lake[1]}c4-16 22-13 36-19s36 2 37 17-14 14-27 20-49 1-46-18z"/>
    <path class="iso" d="${t.thin}"/><path class="iso main" d="${t.thick}"/>
    <path class="trail" d="${d}"/><path class="trail walked" d="${d}" pathLength="${r1(all)}" style="stroke-dasharray:${r1(done)} ${r1(all) + 20}"/>
    <circle class="start" cx="${P[0][0]}" cy="${P[0][1]}" r="4"/>`)}
    ${labels}
    ${raw(rt.next ? `<g class="me"><circle class="halo" cx="${pos[0]}" cy="${pos[1]}" r="12"/><circle cx="${pos[0]}" cy="${pos[1]}" r="6.5"/></g>` : '')}
  </svg>`;
}
