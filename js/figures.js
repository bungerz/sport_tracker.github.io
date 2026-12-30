// ============================================================
// Figures vectorielles : un vrai corps dessiné à partir des poses,
// animé en JavaScript (longueur des membres constante, pieds plantés).
// La ligne jaune suit le dos : c'est elle qu'on garde longue et calme.
// ============================================================

import { html, raw, esc } from './lib.js';
import { resolve } from './i18n.js';
import { figOf, labelsOf, durOf } from './guides.js';

const r1 = (v) => Math.round(v * 10) / 10;
const mix = (a, b, t) => a + (b - a) * t;
const mixP = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;

// ------------------------------------------------------------
// Poses
// ------------------------------------------------------------

function full(fig, over = {}) {
  const P = { ...fig.a, ...over };
  if (!fig.a.s1) { P.s1 = P.n; P.s2 = P.n; } else { P.s1 = over.s1 || fig.a.s1; P.s2 = over.s2 || fig.a.s2; }
  if (!fig.a.q1) { P.q1 = P.p; P.q2 = P.p; } else { P.q1 = over.q1 || fig.a.q1; P.q2 = over.q2 || fig.a.q2; }
  if (fig.toe) [1, 2].forEach((i) => { if (fig.toe[i - 1]) P['t' + i] = [P['f' + i][0] + fig.toe[i - 1], P['f' + i][1]]; });
  return P;
}

/** L'autre côté fait le même geste. */
function mirror(A, B) {
  const M = { ...B };
  for (const k of ['e', 'w', 'k', 'f', 't']) {
    if (!A[k + 1] || !A[k + 2]) continue;
    M[k + 1] = add(A[k + 1], sub(B[k + 2], A[k + 2]));
    M[k + 2] = add(A[k + 2], sub(B[k + 1], A[k + 1]));
  }
  return M;
}
const swapSides = (P) => ({ ...P, e1: P.e2, e2: P.e1, w1: P.w2, w2: P.w1, k1: P.k2, k2: P.k1, f1: P.f2, f2: P.f1, t1: P.t2, t2: P.t1 });

const turn = (a, b, t) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
};

/** Deux os entre une racine et une extrémité : garde les longueurs, plante l'extrémité si elle ne bouge pas. */
function limb(rA, mA, eA, rB, mB, eB, root, t, flat) {
  if (flat) { const m = mixP(sub(mA, rA), sub(mB, rB), t); return [add(root, m), mixP(eA, eB, t)]; }
  const u1 = sub(mA, rA), u2 = sub(mB, rB), v1 = sub(eA, mA), v2 = sub(eB, mB);
  const l1 = mix(len(u1), len(u2), t), l2 = mix(len(v1), len(v2), t);
  if (len(sub(eA, eB)) < 4) { // extrémité plantée
    const end = mixP(eA, eB, t), d = sub(end, root), dist = Math.min(len(d), l1 + l2 - 0.01) || 0.01;
    const cross = (r, m, e) => (m[0] - r[0]) * (e[1] - r[1]) - (m[1] - r[1]) * (e[0] - r[0]);
    const side = (cross(rA, mA, eA) + cross(rB, mB, eB)) >= 0 ? 1 : -1;
    // Jambe tendue dans les deux poses : elle le reste
    if (len(sub(eA, rA)) / (len(u1) + len(v1)) > 0.97 && len(sub(eB, rB)) / (len(u2) + len(v2)) > 0.97) return [mixP(root, end, l1 / (l1 + l2)), end];
    const x = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const [dx, dy] = unit(d);
    return [[root[0] + dx * x + dy * h * side, root[1] + dy * x - dx * h * side], end];
  }
  const a = turn(Math.atan2(u1[1], u1[0]), Math.atan2(u2[1], u2[0]), t);
  const b = turn(Math.atan2(v1[1], v1[0]), Math.atan2(v2[1], v2[0]), t);
  const m = [root[0] + Math.cos(a) * l1, root[1] + Math.sin(a) * l1];
  return [m, [m[0] + Math.cos(b) * l2, m[1] + Math.sin(b) * l2]];
}

function blend(A, B, t, flat) {
  if (t <= 0) return A;
  if (t >= 1) return B;
  const P = {};
  for (const k of ['h', 'n', 'p', 's1', 's2', 'q1', 'q2']) P[k] = mixP(A[k], B[k], t);
  for (const i of [1, 2]) {
    [P['e' + i], P['w' + i]] = limb(A['s' + i], A['e' + i], A['w' + i], B['s' + i], B['e' + i], B['w' + i], P['s' + i], t, flat);
    [P['k' + i], P['f' + i]] = limb(A['q' + i], A['k' + i], A['f' + i], B['q' + i], B['k' + i], B['f' + i], P['q' + i], t);
    if (A['t' + i]) P['t' + i] = add(P['f' + i], mixP(sub(A['t' + i], A['f' + i]), sub(B['t' + i], B['f' + i]), t));
  }
  return P;
}

const smooth = (x) => x * x * (3 - 2 * x);
/** Départ, aller, tenue, retour. */
export function phaseAt(x) {
  if (x < 0.1) return 0;
  if (x < 0.42) return smooth((x - 0.1) / 0.32);
  if (x < 0.56) return 1;
  if (x < 0.92) return 1 - smooth((x - 0.56) / 0.36);
  return 0;
}

// Cycle de marche : contact, passage, puis l'autre jambe
const WALK = (() => {
  const c = { h: [103, 32], n: [101.5, 43], p: [100, 86], e1: [94, 63], w1: [91, 84], e2: [107, 63], w2: [115, 81], k1: [112, 107.5], f1: [120, 131], t1: [129, 128], k2: [98, 111], f2: [80, 128], t2: [87, 135] };
  const d = { h: [103, 30], n: [101.5, 41], p: [100, 84], e1: [100, 62], w1: [102, 83], e2: [101, 62], w2: [104, 83], k1: [103, 109], f1: [100, 134.5], t1: [109, 135], k2: [109, 107.5], f2: [92, 126], t2: [98, 133] };
  return [c, d, swapSides(c), swapSides(d)].map((P) => ({ ...P, s1: P.n, s2: P.n, q1: P.p, q2: P.p }));
})();

export function poseAt(fig, x) {
  x = ((x % 1) + 1) % 1;
  if (fig.walk) {
    const s = (x * 4) % 4, i = Math.floor(s), P = blend(WALK[i], WALK[(i + 1) % 4], s - i, true);
    const f = blend(WALK[i], WALK[(i + 1) % 4], s - i);
    for (const k of ['k1', 'k2', 'f1', 'f2', 't1', 't2']) P[k] = f[k];
    if (fig.carry) { P.e1 = [P.n[0] - 1, P.n[1] + 21]; P.w1 = [P.n[0], P.n[1] + 42]; }
    return P;
  }
  const A = full(fig), B = full(fig, fig.b);
  if (!fig.alt) return blend(A, B, phaseAt(x), fig.flat);
  const y = (x * 2) % 2;
  return blend(A, y < 1 ? B : mirror(A, B), phaseAt(y % 1), fig.flat);
}

// ------------------------------------------------------------
// Dessin du corps
// ------------------------------------------------------------

/** Membre galbé : deux rayons aux extrémités, un renflement au tiers. */
function tube(a, b, ra, rb, bulge = 0) {
  const d = unit(sub(b, a)), n = [-d[1], d[0]], m = mixP(a, b, 0.36), rm = mix(ra, rb, 0.36) + bulge;
  const L1 = add(a, mul(n, ra)), L2 = add(m, mul(n, rm)), L3 = add(b, mul(n, rb));
  const R1 = add(a, mul(n, -ra)), R2 = add(m, mul(n, -rm)), R3 = add(b, mul(n, -rb));
  return `M${pt(L1)}Q${pt(L2)} ${pt(L3)}A${r1(rb)} ${r1(rb)} 0 0 0 ${pt(R3)}Q${pt(R2)} ${pt(R1)}A${r1(ra)} ${r1(ra)} 0 0 0 ${pt(L1)}Z`;
}

function shoe(f, t, k, dir) {
  let v = t ? sub(t, f) : null;
  if (!v) { // pas de pointe donnée : à plat si le tibia est debout, sinon dans son prolongement
    const s = unit(sub(f, k));
    v = Math.abs(s[1]) > 0.75 && f[1] > 120 ? [9 * (dir || 1), 0] : mul(s, 8);
  }
  const u = unit(v), l = Math.max(9, len(v) + 2), n = [-u[1], u[0]];
  // la semelle est du côté opposé au tibia
  const down = (sub(k, f)[0] * n[0] + sub(k, f)[1] * n[1]) > 0 ? -1 : 1, o = mul(n, down);
  const at = (x, y) => add(f, add(mul(u, x), mul(o, y)));
  return `M${pt(at(-4, -2.5))}Q${pt(at(-5.5, 3))} ${pt(at(-4, 3.2))}L${pt(at(l - 1, 3.2))}Q${pt(at(l + 2.5, 2.6))} ${pt(at(l, -0.4))}Q${pt(at(l * 0.55, -1.6))} ${pt(at(3.6, -4))}Z`;
}

function sideBody(P, dir) {
  const up = unit(sub(P.n, P.p)), fr = mul([-up[1], up[0]], dir), T = len(sub(P.n, P.p));
  const at = (y, x) => add(P.p, add(mul(up, T * y), mul(fr, x)));
  // Cage thoracique en avant, creux lombaire discret
  const torso = `M${pt(at(1.08, 1))}Q${pt(at(1, 8.6))} ${pt(at(0.68, 8.6))}Q${pt(at(0.35, 7))} ${pt(at(0.05, 7.4))}L${pt(at(-0.02, -8))}Q${pt(at(0.28, -6))} ${pt(at(0.62, -7.6))}Q${pt(at(1, -8.4))} ${pt(at(1.08, -1.5))}Z`;
  const hips = `M${pt(at(0.24, 7.1))}Q${pt(at(-0.1, 8.4))} ${pt(at(-0.17, 3))}L${pt(at(-0.17, -3))}Q${pt(at(-0.12, -9.6))} ${pt(at(0.24, -6.5))}Z`;
  const back = `M${pt(at(1.02, -4.6))}Q${pt(at(0.86, -7))} ${pt(at(0.62, -6))}Q${pt(at(0.3, -4.2))} ${pt(at(0.02, -6.4))}`;
  return { torso, hips, back };
}

function frontBody(P) {
  const { s1, s2, q1, q2, n, p } = P;
  const w = (a, b, k) => add(a, mul(unit(sub(b, a)), -k));
  const S1 = w(s1, s2, 3), S2 = w(s2, s1, 3), Q1 = w(q1, q2, 3.5), Q2 = w(q2, q1, 3.5);
  const m1 = mixP(S1, Q1, 0.6), m2 = mixP(S2, Q2, 0.6), in1 = add(m1, mul(unit(sub(m2, m1)), 3)), in2 = add(m2, mul(unit(sub(m1, m2)), 3));
  const up = unit(sub(n, p));
  const torso = `M${pt(add(S1, mul(up, -1)))}Q${pt(add(s1, mul(up, 4)))} ${pt(add(n, mul(up, 2)))}Q${pt(add(s2, mul(up, 4)))} ${pt(add(S2, mul(up, -1)))}Q${pt(in2)} ${pt(Q2)}L${pt(Q1)}Q${pt(in1)} ${pt(S1)}Z`;
  const h1 = mixP(Q1, S1, 0.17), h2 = mixP(Q2, S2, 0.17);
  const hips = `M${pt(h1)}L${pt(h2)}Q${pt(add(Q2, mul(up, -5)))} ${pt(add(mixP(Q2, Q1, 0.2), mul(up, -6)))}L${pt(add(mixP(Q1, Q2, 0.2), mul(up, -6)))}Q${pt(add(Q1, mul(up, -5)))} ${pt(h1)}Z`;
  return { torso, hips, back: '' };
}

/** Gainage latéral : le corps nous fait face, allongé. */
function flankBody(P) {
  const up = unit(sub(P.n, P.p)), o = [-up[1], up[0]], T = len(sub(P.n, P.p));
  const at = (y, x) => add(P.p, add(mul(up, T * y), mul(o, x)));
  return {
    torso: `M${pt(at(1.06, 2))}Q${pt(at(1.02, 8.5))} ${pt(at(0.8, 8))}Q${pt(at(0.4, 5.6))} ${pt(at(0, 8))}L${pt(at(0, -8))}Q${pt(at(0.4, -5.6))} ${pt(at(0.8, -8))}Q${pt(at(1.02, -8.5))} ${pt(at(1.06, -2))}Z`,
    hips: `M${pt(at(0.2, 7))}Q${pt(at(-0.1, 9))} ${pt(at(-0.16, 3))}L${pt(at(-0.16, -3))}Q${pt(at(-0.1, -9))} ${pt(at(0.2, -7))}Z`,
    back: `M${pt(at(0.98, 0))}L${pt(at(0.04, 0))}`
  };
}

function headParts(P, dir, frontal) {
  const up = unit(sub(P.h, P.n)), fr = mul([-up[1], up[0]], dir || 1), c = P.h;
  const at = (y, x) => add(c, add(mul(up, y), mul(fr, x)));
  const neck = tube(add(P.n, mul(up, -1)), add(c, mul(up, -4)), 4, 3.4);
  if (frontal) {
    return {
      neck,
      skull: `M${pt(at(7.6, 0))}Q${pt(at(7.6, 6.8))} ${pt(at(0, 6.6))}Q${pt(at(-7, 5.6))} ${pt(at(-8, 0))}Q${pt(at(-7, -5.6))} ${pt(at(0, -6.6))}Q${pt(at(7.6, -6.8))} ${pt(at(7.6, 0))}Z`,
      hair: `M${pt(at(0.6, 6.9))}Q${pt(at(9.6, 8))} ${pt(at(9, 0))}Q${pt(at(9.6, -8))} ${pt(at(0.6, -6.9))}Q${pt(at(4.6, -4))} ${pt(at(4.2, 0))}Q${pt(at(4.6, 4))} ${pt(at(0.6, 6.9))}Z`
    };
  }
  return {
    neck,
    skull: `M${pt(at(7.6, 0))}Q${pt(at(7.4, 6.4))} ${pt(at(2, 6.6))}L${pt(at(-0.8, 8.6))}L${pt(at(-2, 6.9))}Q${pt(at(-6.6, 7.4))} ${pt(at(-7.2, 4))}Q${pt(at(-6.4, 0))} ${pt(at(-5, -3))}Q${pt(at(-2, -7))} ${pt(at(2, -7))}Q${pt(at(7.6, -6))} ${pt(at(7.6, 0))}Z`,
    hair: `M${pt(at(3.4, 6.7))}Q${pt(at(9.8, 6.4))} ${pt(at(8.8, -1))}Q${pt(at(8, -8.4))} ${pt(at(0, -8))}Q${pt(at(-4.6, -7.4))} ${pt(at(-4.4, -3.4))}Q${pt(at(-0.4, -3.6))} ${pt(at(-0.4, -0.6))}Q${pt(at(2, 0.4))} ${pt(at(2.4, 2.4))}Z`
  };
}

// Ordre de dessin : [clé, classe]. Les accessoires s'intercalent entre les couches.
const FAR = [['thigh2', 'skin'], ['shank2', 'skin'], ['short2', 'short'], ['shoe2', 'shoe'], ['arm2', 'skin'], ['fore2', 'skin'], ['sleeve2', 'shirt'], ['hand2', 'skin']];
const MID = [['neck', 'skin'], ['torso', 'shirt'], ['hips', 'short'], ['skull', 'skin'], ['hair', 'hair']];
const NEAR = [['thigh1', 'skin'], ['shank1', 'skin'], ['short1', 'short'], ['shoe1', 'shoe'], ['back', 'spine']];
const ARM = [['arm1', 'skin'], ['fore1', 'skin'], ['sleeve1', 'shirt'], ['hand1', 'skin']];

const dot = (c, r) => `M${r1(c[0] - r)} ${r1(c[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

function bodyPaths(P, fig) {
  const front = !!fig.a?.s1, flank = fig.dir === 0 && !front, dir = fig.dir || 1;
  const B = front ? frontBody(P) : flank ? flankBody(P) : sideBody(P, dir);
  const H = headParts(P, dir, front || flank);
  const D = { ...B, neck: H.neck, skull: H.skull, hair: H.hair };
  for (const i of [1, 2]) {
    const s = P['s' + i], e = P['e' + i], w = P['w' + i], q = P['q' + i], k = P['k' + i], f = P['f' + i];
    D['thigh' + i] = tube(q, k, 7.2, 4.9, 0.5);
    D['short' + i] = tube(q, mixP(q, k, 0.58), 7.9, 6.9, 0.4);
    D['shank' + i] = tube(k, f, 4.7, 2.9, 1.5);
    D['shoe' + i] = front && len(sub(k, q)) < 14 ? `M${pt([f[0] - 4.5, 135])}Q${pt([f[0] - 4.5, f[1] - 5])} ${pt([f[0], f[1] - 5])}Q${pt([f[0] + 4.5, f[1] - 5])} ${pt([f[0] + 4.5, 135])}Q${pt([f[0] + 4.5, 138])} ${pt([f[0], 138])}Q${pt([f[0] - 4.5, 138])} ${pt([f[0] - 4.5, 135])}Z`
      : front ? tube([f[0], f[1] - 2], [f[0] + (i === 1 ? -2 : 2), f[1] + 5], 3.4, 3.4) : shoe(f, P['t' + i], k, dir);
    D['arm' + i] = tube(s, e, 4.7, 3.7, 0.5);
    D['sleeve' + i] = tube(s, mixP(s, e, 0.5), 5.6, 5, 0.2);
    D['fore' + i] = tube(e, w, 3.7, 2.5, 0.9);
    D['hand' + i] = dot(w, 3.1);
  }
  return D;
}

// ------------------------------------------------------------
// Accessoires
// ------------------------------------------------------------

const BEHIND = new Set(['floor', 'line', 'rect', 'circle', 'cable', 'seat', 'above', 'arrow']);
const shiftOf = (pr, P) => (pr.at ? add(P[pr.at], [pr.dx || 0, pr.dy || 0]) : pr.a);

function propSvg(pr, i, P, x) {
  const g = (inner) => `<g data-p="${i}" transform="translate(${pt(shiftOf(pr, P))})">${inner}</g>`;
  switch (pr.t) {
    case 'floor': return '<path class="f-floor" d="M4 138.700H196"/>';
    case 'line': return `<line class="f-kit ${pr.cls || ''}" x1="${pr.a[0]}" y1="${pr.a[1]}" x2="${pr.b[0]}" y2="${pr.b[1]}" stroke-width="${pr.w || 3}"/>`;
    case 'rect': return `<rect class="f-box" x="${pr.x}" y="${pr.y}" width="${pr.w}" height="${pr.h}" rx="2.5"/>`;
    case 'circle': return `<circle class="f-wheel" cx="${pr.c[0]}" cy="${pr.c[1]}" r="${pr.r}"/><circle class="f-kitfill" cx="${pr.c[0]}" cy="${pr.c[1]}" r="3"/>`;
    case 'pad': return g('<circle class="f-pad" r="5"/>');
    case 'db': {
      const plate = '<rect class="f-iron" x="-10.5" y="-5" width="5.5" height="10" rx="1.8"/><rect class="f-iron" x="5" y="-5" width="5.5" height="10" rx="1.8"/><path class="f-bar" d="M-6 0H6"/>';
      return g(`<g transform="${pr.v ? 'rotate(90)' : ''}${pr.big ? 'scale(1.35)' : ''}">${plate}</g>`);
    }
    case 'bar': return g('<path class="f-bar thick" d="M-11 0H11"/>');
    case 'seat': return g('<rect class="f-box" x="-11" y="3" width="22" height="5" rx="2.5"/>');
    case 'plate': return g('<path class="f-plate" d="M-6 -17L14 11"/>');
    case 'cable': return `<line data-p="${i}" class="f-cable" x1="${pr.from[0]}" y1="${pr.from[1]}" x2="${r1(P[pr.to][0])}" y2="${r1(P[pr.to][1])}"/>`;
    case 'belly': return `<ellipse data-p="${i}" class="f-belly" cx="${pr.c[0]}" cy="${pr.c[1]}" rx="${r1(mix(pr.a[0], pr.b[0], phaseAt(x)))}" ry="${r1(mix(pr.a[1], pr.b[1], phaseAt(x)))}"/>`;
    case 'arrow': { const [x, y] = pr.a, z = pr.b[1]; return `<path class="f-arrow" d="M${x} ${y}V${z}M${x - 4} ${z + 5}L${x} ${z}L${x + 4} ${z + 5}"/>`; }
    case 'above': { // médaillon « vu d'en haut » : allongé, bras en W
      const l = (d, w, c) => `<path class="f-top ${c}" d="${d}" stroke-width="${w}"/>`;
      return `<g><rect class="f-inset" x="92" y="6" width="102" height="80" rx="6"/><text class="f-text" x="126" y="20">${esc(resolve(pr.label))}</text>${l('M146 50L166 46M146 50L166 54', 6.5, 'skin')}${l('M166 46L186 44M166 54L186 56', 5, 'skin')}${l('M143 50L156 47.500M143 50L156 52.5', 8, 'short')}${l('M118 44L114 31L99 32M118 56L114 69L99 68', 5, 'skin')}${l('M120 50H142', 14, 'shirt')}<circle class="f-hair" cx="107" cy="50" r="7"/></g>`;
    }
    default: return '';
  }
}

// ------------------------------------------------------------
// Assemblage
// ------------------------------------------------------------

function draw(fig, x, tight) {
  const P = poseAt(fig, x), D = bodyPaths(P, fig);
  const L = (list, far) => list.map(([k, c]) => `<path data-b="${k}" class="f-${c}${far ? ' far' : ''}" d="${D[k] || ''}"/>`).join('');
  const props = fig.props.filter((p) => !(tight && p.t === 'above')).map((p) => ({ p, s: propSvg(p, fig.props.indexOf(p), P, x) }));
  const layer = (fn) => props.filter(({ p }) => fn(p)).map((o) => o.s).join('');
  const behind = (p) => BEHIND.has(p.t) || (p.t === 'pad' && p.a);
  const out = layer(behind) + L(FAR, !fig.a?.s1) + layer((p) => p.at === 'w2') + L(MID) + L(NEAR) + layer((p) => !behind(p) && p.at !== 'w2') + L(ARM);
  // Tapis en pente : le sol s'incline, le corps reste d'aplomb
  return fig.slope ? `<g transform="translate(0 ${r1(100 * Math.tan((fig.slope * Math.PI) / 180) - 6)}) skewY(${-fig.slope})">${out}</g>` : out;
}

const BOX = '0 0 200 145';
/** Cadrage serré pour les vignettes : la figure remplit la case. */
function crop(fig) {
  const Ps = fig.walk ? WALK : [0, 0.2, 0.3, 0.5, 0.75].map((x) => poseAt(fig, x));
  const xs = [], ys = [];
  for (const P of Ps) for (const k in P) if (P[k]) { xs.push(P[k][0]); ys.push(P[k][1]); }
  const x0 = Math.max(0, Math.min(...xs) - 16), x1 = Math.min(200, Math.max(...xs) + 16), y0 = Math.max(0, Math.min(...ys) - 14);
  const size = Math.max(x1 - x0, 142 - y0, 96), cx = (x0 + x1) / 2;
  return `${r1(cx - size / 2)} ${r1(142 - size + (size - (142 - y0)) * 0.3)} ${r1(size)} ${r1(size)}`;
}
const mean = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Figure seule. mode : 'anim', 'a' (départ) ou 'b' (arrivée). */
export function figure(id, mode = 'anim', tight = false) {
  const fig = figOf(id);
  if (!fig) return '';
  const still = mode !== 'anim' || mean();
  return raw(`<svg class="fig" viewBox="${tight ? crop(fig) : BOX}" aria-hidden="true" ${still ? '' : `data-fig="${id}"`}>${draw(fig, mode === 'a' ? 0 : still && !fig.walk ? (fig.alt ? 0.25 : 0.5) : 0, tight)}</svg>`);
}

/** Figure avec ses deux temps nommés, synchronisés au mouvement. */
export function figureLesson(id) {
  const [a, b] = labelsOf(id);
  if (mean()) return html`<div class="fig-pair">${[['a', 1, a], ['b', 2, b]].map(([m, n, t]) => html`<figure>${figure(id, m)}<figcaption><i>${n}</i>${t}</figcaption></figure>`)}</div>`;
  return html`<div class="fig-lesson" data-phase="1">${figure(id)}<p class="fig-steps"><span><i>1</i>${a}</span><span><i>2</i>${b}</span></p></div>`;
}

// ------------------------------------------------------------
// Animation : une seule horloge, uniquement pour les figures visibles
// ------------------------------------------------------------

let live = [], raf = 0, seen = null, last = 0;

function update(o, now) {
  const { fig, el } = o, x = (Math.max(0, now - o.t0) / 1000 / o.dur) % (fig.alt ? 2 : 1);
  const P = poseAt(fig, fig.alt ? x / 2 : x), D = bodyPaths(P, fig);
  for (const [k, n] of o.body) if (D[k]) n.setAttribute('d', D[k]);
  for (const [pr, n] of o.props) {
    if (pr.t === 'cable') { n.setAttribute('x2', r1(P[pr.to][0])); n.setAttribute('y2', r1(P[pr.to][1])); }
    else if (pr.t === 'belly') { const t = phaseAt(x); n.setAttribute('rx', r1(mix(pr.a[0], pr.b[0], t))); n.setAttribute('ry', r1(mix(pr.a[1], pr.b[1], t))); }
    else if (pr.at) n.setAttribute('transform', `translate(${pt(shiftOf(pr, P))})`);
  }
  if (o.lesson) { const ph = x % 1 > 0.26 && x % 1 < 0.74 ? '2' : '1'; if (o.lesson.dataset.phase !== ph) o.lesson.dataset.phase = ph; }
  if (o.ground) o.ground.setAttribute('stroke-dashoffset', r1((x * 80) % 80));
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  if (now - last < 30) return;
  last = now;
  for (const o of live) if (o.on && !o.frozen) update(o, now);
}

/**
 * À appeler après chaque rendu : (ré)attache les figures présentes dans la page.
 * beat : { since, per, frozen } cale la figure sur le compte des répétitions.
 */
export function mountFigures(root, beat = null) {
  seen?.disconnect();
  const old = new Map(live.map((o) => [o.id, o.t0]));
  const start = performance.now();
  seen = 'IntersectionObserver' in globalThis ? new IntersectionObserver((es) => es.forEach((e) => { const o = live.find((l) => l.el === e.target); if (o) o.on = e.isIntersecting; })) : null;
  live = [...root.querySelectorAll('svg[data-fig]')].map((el) => {
    const id = el.dataset.fig, fig = figOf(id);
    const o = {
      id, el, fig, on: !seen, t0: beat ? start - beat.since : old.get(id) ?? start, dur: beat?.per || durOf(id), frozen: !!beat?.frozen,
      body: [...el.querySelectorAll('[data-b]')].map((n) => [n.dataset.b, n]),
      props: [...el.querySelectorAll('[data-p]')].map((n) => [fig.props[Number(n.dataset.p)], n]),
      lesson: el.closest('.fig-lesson'), ground: fig.walk ? el.querySelector('.f-floor') : null
    };
    if (o.ground) o.ground.setAttribute('stroke-dasharray', '22 5 9 4');
    if (o.frozen) update(o, start);
    seen?.observe(el);
    return o;
  });
  if (live.length && !raf) raf = requestAnimationFrame(loop);
  if (!live.length && raf) { cancelAnimationFrame(raf); raf = 0; }
}

/** Une image fixe à l'instant x du mouvement (0 à 1). */
export const frameAt = (id, x) => raw(`<svg class="fig" viewBox="${BOX}" aria-hidden="true">${draw(figOf(id), x)}</svg>`);
