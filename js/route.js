// ============================================================
// Destinations et repères. Un repère est une chose que le dos sait faire,
// prouvée par le carnet : c'est une pierre du cairn.
// ============================================================

import { T, L, resolve } from './i18n.js';
import { dayKey, fromKey, addDays } from './lib.js';
import { isWalk } from './moves.js';

const shift = (k, n) => dayKey(addDays(fromKey(k), n));

// dim : ce qui est mesuré. v : la valeur à atteindre. gym : demande des haltères.
const walk = (v) => ({ id: `walk${v}`, dim: 'walk', v });
const pack = (v) => ({ id: `pack${v}`, dim: 'pack', v });
const carry = (v) => ({ id: `carry${v}`, dim: 'carry', v, gym: true });
const squat = (v) => ({ id: `squat${v}`, dim: 'squat', v, gym: true });
const hinge = (v) => ({ id: `hinge${v}`, dim: 'hinge', v, gym: true });
const steps = (v) => ({ id: `steps${v}`, dim: 'steps', v });
const side = (v) => ({ id: `side${v}`, dim: 'side', v });
const row = (min, w) => ({ id: `row${min}_${w}`, dim: 'row', v: w, min, rower: true });
const breaks = (v) => ({ id: `breaks${v}`, dim: 'breaks', v });

const DEST = {
  mountain: {
    name: T('Une grande journée en montagne, sac au dos', 'A full mountain day with a pack'), short: T('La montagne', 'The mountain'),
    marks: [walk(20), side(30), walk(30), steps(20), carry(8), walk(45), pack(4), squat(10), walk(60), carry(12), pack(8), steps(30), walk(90), { id: 'half', dim: 'walk', v: 180 }, { id: 'summit_mountain', dim: 'trip', v: 300, kg: 6 }]
  },
  carry: {
    name: T('Tout porter sans y penser', 'Carry anything without a second thought'), short: T('Porter', 'Carrying'),
    marks: [walk(20), side(20), carry(8), squat(8), walk(30), hinge(6), carry(12), side(30), squat(14), hinge(10), carry(16), walk(45), squat(18), carry(20), { id: 'carry24', dim: 'carry', v: 24, gym: true }]
  },
  row: {
    name: T('Ramer 30 minutes, fort et serein', 'Row 30 minutes, strong and relaxed'), short: T('Le rameur', 'The rower'),
    marks: [walk(20), row(10, 70), side(20), row(18, 80), walk(30), carry(8), row(18, 90), hinge(6), side(30), row(18, 100), carry(12), row(28, 100), hinge(10), row(28, 110), row(28, 120)]
  },
  desk: {
    name: T('Rester assis, voyager, sans se raidir', 'Sit, travel and never stiffen up'), short: T('Le voyage', 'The journey'),
    marks: [walk(15), breaks(3), side(20), walk(20), breaks(10), walk(30), side(30), steps(20), carry(8), walk(45), breaks(16), carry(12), walk(60), { id: 'trip_desk', dim: 'self', v: 1 }]
  }
};

export const DESTS = Object.keys(DEST);
export const destName = (id) => resolve(DEST[id].name);
export const destShort = (id) => resolve(DEST[id].short);

export function marksOf(db) {
  const { gym = true, rower = 'gym' } = db.set || {};
  return DEST[db.dest || 'mountain'].marks.filter((m) => !(m.gym && !gym) && !(m.rower && rower === 'none'));
}

export function markName(m) {
  switch (m.dim) {
    case 'walk': return m.v >= 180 ? L('Une demi-journée à pied', 'Half a day on foot') : L(`Marcher ${m.v} min d’une traite`, `Walk ${m.v} min in one go`);
    case 'pack': return L(`Marcher 30 min avec ${m.v} kg`, `Walk 30 min with ${m.v} kg`);
    case 'carry': return L(`Porter ${m.v} kg d’une main`, `Carry ${m.v} kg in one hand`);
    case 'squat': return L(`Squat avec ${m.v} kg`, `Squat with ${m.v} kg`);
    case 'hinge': return L(`Soulever ${m.v} kg par main`, `Lift ${m.v} kg in each hand`);
    case 'steps': return L(`${m.v} montées sur banc par jambe`, `${m.v} bench step-ups per leg`);
    case 'side': return L(`Gainage latéral ${m.v} s`, `Side plank ${m.v} s`);
    case 'row': return L(`Ramer ${m.min + 2} min à ${m.v} W`, `Row ${m.min + 2} min at ${m.v} W`);
    case 'breaks': return L(`${m.v} pauses debout en une semaine`, `${m.v} standing breaks in a week`);
    case 'trip': return L('La grande journée en montagne', 'The full mountain day');
    default: return L('Un long voyage sans se raidir', 'A long journey without stiffening up');
  }
}

/** Mouvements à travailler pour ce repère. */
export const movesFor = (m) => ({ carry: ['suitcase_carry'], squat: ['goblet_squat'], hinge: ['db_rdl', 'hip_thrust'], steps: ['step_up'], side: ['side_plank', 'side_plank_knees'] }[m.dim] || []);

/** Étiquette courte, pour la carte. */
export function markShort(m) {
  switch (m.dim) {
    case 'walk': return m.v >= 180 ? L('½ journée', 'Half day') : `${m.v} min`;
    case 'pack': return L(`Sac ${m.v} kg`, `Pack ${m.v} kg`);
    case 'carry': return L(`Porter ${m.v} kg`, `Carry ${m.v} kg`);
    case 'squat': return `Squat ${m.v} kg`;
    case 'hinge': return L(`Lever ${m.v} kg`, `Lift ${m.v} kg`);
    case 'steps': return L(`${m.v} montées`, `${m.v} step-ups`);
    case 'side': return L(`Gainage ${m.v} s`, `Plank ${m.v} s`);
    case 'row': return `${m.min + 2} min, ${m.v} W`;
    case 'breaks': return L(`${m.v} pauses`, `${m.v} breaks`);
    default: return '';
  }
}

/** Ce que cette séance vaut pour ce repère, dans son unité. Atteint quand la valeur est au moins m.v. */
function worth(m, w, week) {
  const top = (ids, val, ok) => Math.max(0, ...(w.sets || []).filter((s) => ids.includes(s.id) && !(w.hurt || []).includes(s.id) && ok(s)).map(val));
  switch (m.dim) {
    case 'walk': return isWalk(w) ? w.min : 0;
    case 'pack': return isWalk(w) && w.min >= 30 ? w.kg || 0 : 0;
    case 'trip': return isWalk(w) && (w.kg || 0) >= m.kg ? w.min : 0;
    case 'carry': return top(['suitcase_carry'], (s) => s.w, (s) => s.r >= 30);
    case 'squat': return top(['goblet_squat'], (s) => s.w, (s) => s.r >= 8);
    case 'hinge': return top(['db_rdl'], (s) => s.w, (s) => s.r >= 8);
    case 'steps': return (w.sets || []).filter((s) => s.id === 'step_up').reduce((a, s) => a + s.r, 0);
    case 'side': return top(['side_plank', 'side_plank_knees'], (s) => s.r, () => true);
    case 'row': return w.kind === 'row' && w.min >= m.min && w.full !== false ? w.watts || 0 : 0;
    case 'breaks': return w.kind === 'break' ? week(w) : 0;
    default: return 0;
  }
}
const UNIT = { walk: 'min', trip: 'min', pack: 'kg', carry: 'kg', squat: 'kg', hinge: 'kg', side: 's', row: 'W' };

/** Le dos a-t-il encaissé cette journée ? Faux seulement s'il a empêché de faire quelque chose juste après. */
export const held = (db, day) => ![1, 2].some((n) => db.days[shift(day, n)]?.f === 2 && (n === 1 || db.days[shift(day, 1)] == null));

const breakWeek = (db) => {
  const all = db.log.filter((w) => w.kind === 'break').map((w) => dayKey(w.date));
  return (w) => { const d = dayKey(w.date), from = shift(d, -6); return all.filter((k) => k >= from && k <= d).length; };
};

/** { idRepère: { day, w?, own? } } : prouvé par le carnet, ou déclaré à la main. */
export function stones(db) {
  const out = {}, week = breakWeek(db), log = [...db.log].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const m of marksOf(db)) {
    if (db.own?.[m.id]) { out[m.id] = { day: db.own[m.id], own: true }; continue; }
    const w = log.find((x) => worth(m, x, week) >= m.v && held(db, dayKey(x.date)));
    if (w) out[m.id] = { day: dayKey(w.date), w };
  }
  return out;
}

/** Meilleure valeur connue pour un repère, avec son texte. */
export function bestOf(db, m) {
  const week = breakWeek(db), v = Math.max(0, ...db.log.map((w) => worth(m, w, week)));
  return { v, part: m.v ? Math.min(1, v / m.v) : 0, text: v ? `${Math.round(v)} ${UNIT[m.dim] || ''}`.trim() : '' };
}

/** Repères dans l'ordre, avec ce qui est posé et le prochain à viser. */
export function route(db) {
  const got = stones(db), marks = marksOf(db).map((m) => ({ ...m, name: markName(m), got: got[m.id] || null }));
  const next = marks.find((m) => !m.got) || null;
  return { marks, next, laid: marks.filter((m) => m.got).length, total: marks.length };
}
