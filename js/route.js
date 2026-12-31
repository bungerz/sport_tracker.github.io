// ============================================================
// Le sentier : trois étapes, et des repères prouvés par le carnet.
// Chaque repère posé est une pierre du cairn.
// ============================================================

import { T, L, resolve } from './i18n.js';
import { dayKey, fromKey, addDays } from './lib.js';
import { move, snap } from './moves.js';

const shift = (k, n) => dayKey(addDays(fromKey(k), n));

// dim : ce qui est mesuré. v : la valeur à atteindre.
const sess = (v) => ({ id: `sess${v}`, dim: 'sess', v });
const side = (v) => ({ id: `side${v}`, dim: 'side', v });
const carry = (v) => ({ id: `carry${v}`, dim: 'carry', v });
/** Charge visée : une part du poids du corps, arrondie au cran de la machine ou à l'haltère le plus proche. */
const load = (move, part) => ({ id: `${move}_${Math.round(part * 100)}`, dim: 'load', move, part });

const STAGE = {
  ski: { name: T('Prêt pour le ski', 'Ready to ski'), marks: [sess(3), side(25), { id: 'slope6', dim: 'slope', v: 6 }, sess(12), { id: 'ski', dim: 'ski', v: 1, end: true }] },
  core: { name: T('Tronc solide', 'Solid core'), marks: [load('goblet_squat', 0.14), carry(12), load('lat_pulldown', 0.65), sess(24), carry(16), { ...sess(36), end: true }] },
  muscle: { name: T('Muscle', 'Muscle'), marks: [load('leg_press', 1.2), load('incline_db_bench_press', 0.25), load('lat_pulldown', 0.9), { id: 'lift12', dim: 'lift', v: 12 }, sess(60), load('leg_press', 1.6), { ...sess(100), end: true }] }
};
export const STAGES = Object.keys(STAGE);
export const stageName = (id) => resolve(STAGE[id].name);
const dayOf = (db) => db.day || dayKey();

/** Les repères, dans l'ordre. Ceux du ski disparaissent si la sortie est annulée ou passée sans eux. */
export function marksOf(db) {
  // Poids de référence figé : prendre du muscle ne doit pas faire reculer les repères
  const bw = db.base?.bw || db.bw || 75, trip = db.trip && !db.trip.done ? db.trip : null;
  return STAGES.flatMap((stage) => STAGE[stage].marks.map((m) => ({ ...m, stage })))
    .map((m) => { if (m.dim !== 'load') return m; return { ...m, v: snap(move(m.move), bw * m.part) }; })
    .filter((m) => (m.dim === 'ski' ? trip || proof(db, m) : m.dim === 'slope' ? (trip && dayOf(db) <= trip.date) || db.own?.[m.id] || proof(db, m) : true));
}

/** Une sortie de ski compte si elle a lieu au jour prévu, à deux jours près, ou après : un cours pris avant ne finit pas l'étape. */
export const isOuting = (db, w) => w.kind === 'ski' && (!db.trip || db.trip.done || dayKey(w.date) >= shift(db.trip.date, -2));

const each = (m) => (move(m.move).pair ? `2 × ${m.v} kg` : `${m.v} kg`);
export function markName(m) {
  switch (m.dim) {
    case 'sess': return L(`${m.v} séances`, `${m.v} sessions`);
    case 'side': return L(`Gainage latéral ${m.v} s`, `Side plank ${m.v} s`);
    case 'slope': return L(`12 min de tapis à ${m.v} %`, `12 min of treadmill at ${m.v}%`);
    case 'ski': return L('La sortie de ski de fond', 'The cross-country ski outing');
    case 'carry': return L(`Porter ${m.v} kg d’une main`, `Carry ${m.v} kg in one hand`);
    case 'lift': return L(`Soulever ${2 * m.v} kg du sol, le poids d’un enfant`, `Lift ${2 * m.v} kg off the floor, a child’s weight`);
    default: return `${move(m.move).name}, ${each(m)}`;
  }
}
/** Étiquette courte, pour la carte. */
export function markShort(m) {
  if (m.end) return stageName(m.stage);
  switch (m.dim) {
    case 'sess': return L(`${m.v} séances`, `${m.v} sessions`);
    case 'side': return L(`Gainage ${m.v} s`, `Plank ${m.v} s`);
    case 'slope': return L(`Pente ${m.v} %`, `${m.v}% slope`);
    case 'carry': return L(`Porter ${m.v} kg`, `Carry ${m.v} kg`);
    case 'lift': return L(`Soulever ${2 * m.v} kg`, `Lift ${2 * m.v} kg`);
    default: return `${{ lat_pulldown: L('Tirage', 'Pulldown'), leg_press: L('Presse', 'Leg press'), goblet_squat: 'Squat', incline_db_bench_press: L('Développé', 'Press') }[m.move]} ${m.v} kg`;
  }
}

/** Mouvements à travailler pour ce repère. */
export const movesFor = (m) => (m.move ? [m.move] : { carry: ['suitcase_carry'], lift: ['db_rdl'], side: ['side_plank', 'side_plank_knees'], slope: ['incline_walk'] }[m.dim] || []);

/** Ce que cette séance vaut pour ce repère, dans son unité. Atteint quand la valeur est au moins m.v. */
function worth(m, w, rank, db) {
  const top = (ids, val, ok) => Math.max(0, ...(w.sets || []).filter((s) => ids.includes(s.id) && !(w.hurt || []).includes(s.id) && ok(s)).map(val));
  switch (m.dim) {
    case 'sess': return w.kind === 'strength' ? rank(w) : 0;
    case 'side': return top(['side_plank', 'side_plank_knees'], (s) => s.r, () => true);
    case 'slope': return top(['incline_walk'], (s) => s.w, (s) => s.r >= 700);
    case 'ski': return isOuting(db, w) ? 1 : 0;
    case 'carry': return top(['suitcase_carry'], (s) => s.w, (s) => s.r >= 30);
    case 'lift': return top(['db_rdl'], (s) => s.w, (s) => s.r >= 8);
    default: return top([m.move], (s) => s.w, (s) => s.r >= 8);
  }
}
const UNIT = { side: 's', slope: '%', carry: 'kg', lift: 'kg', load: 'kg' };

/**
 * Le dos a-t-il encaissé cette journée ? 'yes', 'no', ou 'wait' tant qu'on ne sait pas.
 * La première réponse des deux jours suivants décide ; sans réponse, c'est oui le troisième jour.
 */
export function held(db, day) {
  const f = [1, 2].map((n) => db.days[shift(day, n)]?.f).find((x) => x != null);
  return f != null ? (f === 2 ? 'no' : 'yes') : dayOf(db) >= shift(day, 3) ? 'yes' : 'wait';
}

/** Le programme repart de zéro à `since` : les anciennes séances restent au carnet sans poser de pierre. */
const mine = (db) => db.log.filter((w) => dayKey(w.date) >= (db.since || '')).sort((a, b) => (a.date < b.date ? -1 : 1));
function ranker(log) {
  const days = [...new Set(log.filter((w) => w.kind === 'strength').map((w) => dayKey(w.date)))]; // une séance par jour au plus
  return (w) => days.indexOf(dayKey(w.date)) + 1;
}
/** La première séance qui prouve ce repère, sinon la première qui attend le lendemain ({ w, wait }). Un compte de séances ne dépend pas du lendemain. */
function proof(db, m, log = mine(db), rank = ranker(log)) {
  let wait = null;
  for (const w of log) {
    if (worth(m, w, rank, db) < m.v) continue;
    const h = ['sess', 'ski'].includes(m.dim) ? 'yes' : held(db, dayKey(w.date));
    if (h === 'yes') return { w, wait: false };
    if (h === 'wait' && !wait) wait = { w, wait: true };
  }
  return wait;
}

/** { idRepère: { day, own?, wait? } } : prouvé par le carnet, déclaré à la main, ou fait mais à confirmer (wait). */
function marked(db) {
  const out = {}, log = mine(db), rank = ranker(log);
  for (const m of marksOf(db)) {
    if (db.own?.[m.id]) { out[m.id] = { day: db.own[m.id], own: true }; continue; }
    const p = proof(db, m, log, rank);
    if (p) out[m.id] = { day: dayKey(p.w.date), ...(p.wait ? { wait: true } : {}) };
  }
  return out;
}
/** Les pierres posées : celles que le lendemain a confirmées. */
export const stones = (db) => Object.fromEntries(Object.entries(marked(db)).filter(([, x]) => !x.wait));

/** Meilleure valeur connue pour un repère, avec son texte. */
export function bestOf(db, m) {
  const log = mine(db), rank = ranker(log), v = Math.max(0, ...log.map((w) => worth(m, w, rank, db)));
  return { v, part: m.v ? Math.min(1, v / m.v) : 0, text: v && m.dim !== 'ski' ? `${m.move && move(m.move).pair ? '2 × ' : ''}${String(m.dim === 'lift' ? 2 * v : v).replace('.', L(',', '.'))} ${UNIT[m.dim] || ''}`.trim() : '' };
}

/** Repères dans l'ordre : `got` posé, `wait` le jour où il a été fait s'il reste à confirmer. Le prochain à viser saute ceux qui attendent. */
export function route(db) {
  const all = marked(db), marks = marksOf(db).map((m) => { const x = all[m.id]; return { ...m, name: markName(m), got: x && !x.wait ? x : null, wait: x?.wait ? x.day : null }; });
  return { marks, next: marks.find((m) => !m.got && !m.wait) || marks.find((m) => !m.got) || null, laid: marks.filter((m) => m.got).length, total: marks.length };
}

/** Les repères de charge suivent le poids du corps tant qu'aucun n'est posé ; ensuite ils ne bougent plus. */
export function anchorLoads(db) {
  const got = marked(db);
  if (!marksOf(db).some((m) => m.dim === 'load' && got[m.id])) db.base = { bw: db.bw };
}
