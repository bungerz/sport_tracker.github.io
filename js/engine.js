// ============================================================
// Le moteur : fonctions pures, recalculées depuis le carnet.
//
// db = { dest, log, days: { 'AAAA-MM-JJ': { f: 0|1|2, p? } }, flare, flares, trial, ... }
// f : « ton dos t'a empêché de faire quelque chose ? »  0 non · 1 un peu · 2 oui
//
// Principe : le plan avance au calendrier. Un mauvais matin suspend les hausses,
// seul un motif répété fait reculer, et aucun exercice n'est accusé sans essai.
// ============================================================

import { L } from './i18n.js';
import { dayKey, fromKey, addDays, startOfWeek, clamp } from './lib.js';
import { move, hasMove, TRACKS, CARE, rowFormat, rowSegments, isWalk, isEngine, isEffort, kindName } from './moves.js';
import { route, movesFor } from './route.js';

const shift = (k, n) => dayKey(addDays(fromKey(k), n));
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const dow = (k) => (fromKey(k).getDay() + 6) % 7; // lundi = 0
const fOf = (db, k) => db.days[k]?.f ?? null;
const byDay = (db) => { const m = new Map(); for (const w of db.log) { const k = dayKey(w.date); if (!m.has(k)) m.set(k, []); m.get(k).push(w); } return m; };
const roundTo = (v, s) => (s ? Math.round(v / s) * s : v);

// ------------------------------------------------------------
// Le juge
// ------------------------------------------------------------

/** 'go' on avance · 'hold' on ne monte pas · 'ease' on allège · 'flare' plan de crise */
export function judge(db, day) {
  if (db.flare) return { state: 'flare', why: '' };
  const last = Array.from({ length: 7 }, (_, i) => fOf(db, shift(day, -i)));
  const hits = last.filter((f) => f === 2).length, bits = last.filter((f) => f === 1).length;
  if ((db.flares || []).some((x) => x.to <= day && daysBetween(x.to, day) < 7)) return { state: 'ease', why: L('Première semaine après la crise : tout est allégé d’un cran.', 'First week after the flare: everything is one notch lighter.') };
  if (hits >= 2) return { state: 'ease', why: L('Ton dos t’a freiné plusieurs fois cette semaine : j’allège tout d’un cran, le temps que ça passe.', 'Your back held you up several times this week: I’m easing everything one notch until it settles.') };
  if (last.slice(0, 3).includes(2)) return { state: 'hold', why: L('Un mauvais jour, ça arrive. Je garde le plan, sans rien augmenter.', 'One bad day happens. I’m keeping the plan and raising nothing.') };
  // « Un peu » plus souvent que d'habitude
  const before = Array.from({ length: 28 }, (_, i) => fOf(db, shift(day, -7 - i))).filter((f) => f != null);
  const usual = before.length >= 10 ? before.filter((f) => f > 0).length / before.length : 0.25;
  if (bits >= 5 && bits / last.filter((f) => f != null).length > usual + 0.3) return { state: 'hold', why: L('Ton dos est plus présent que d’habitude : je n’augmente rien cette semaine.', 'Your back is more noticeable than usual: I’m raising nothing this week.') };
  return { state: 'go', why: '' };
}

// ------------------------------------------------------------
// Marche : la base. Cinq fois par semaine, un peu plus longue chaque semaine réussie
// ------------------------------------------------------------

const WALK = [8, 10, 12, 15, 18, 20, 22, 25, 28, 30, 35, 40, 45];
export const WEEK = { walk: 5, strength: 2, engine: 1 };

export function walkDose(db, day) {
  const start = db.base?.walk || 15, monday = startOfWeek(fromKey(day)), map = byDay(db);
  let i = Math.max(0, WALK.findLastIndex((v) => v <= start));
  let w = startOfWeek(fromKey(db.since || day));
  for (; w < monday; w = addDays(w, 7)) {
    const keys = Array.from({ length: 7 }, (_, n) => dayKey(addDays(w, n)));
    const good = keys.filter((k) => (map.get(k) || []).filter(isWalk).reduce((a, x) => a + x.min, 0) >= WALK[i] * 0.8).length;
    const { state } = judge({ ...db, flare: null }, keys[6]);
    if (state === 'ease') i = Math.max(0, i - 1);
    else if (state === 'go' && good >= 3) i = Math.min(WALK.length - 1, i + 1);
  }
  return WALK[i];
}

/** La longue marche du week-end : vers le prochain repère de marche ou de sac. */
export function longWalk(db, day) {
  const dose = walkDose(db, day), walks = db.log.filter((w) => isWalk(w) && dayKey(w.date) <= day);
  const best = Math.max(dose, ...walks.filter((w) => daysBetween(dayKey(w.date), day) <= 42).map((w) => w.min));
  const { state } = judge(db, day);
  const next = route(db).marks.find((m) => !m.got && ['walk', 'pack', 'trip'].includes(m.dim));
  let min = state === 'go' ? Math.max(best * 1.15, dose * 1.4) : Math.max(dose, best * 0.8), kg = 0;
  if (next?.dim === 'pack' && state === 'go') {
    const had = Math.max(0, ...walks.map((w) => w.kg || 0));
    kg = Math.min(next.v, had + 2);
    min = Math.max(30, Math.min(best, 45));
  } else if (next?.dim === 'walk') min = Math.min(min, Math.max(next.v, dose));
  else if (next?.dim === 'trip') { min = Math.min(min, next.v); if (state === 'go') kg = Math.min(next.kg, Math.max(0, ...walks.map((w) => w.kg || 0)) + 2); }
  else if (!next) min = Math.min(min, Math.max(60, dose * 1.4)); // plus de repère de marche : on entretient
  return { min: min > 100 ? roundTo(min, 15) : min >= 30 ? roundTo(min, 5) : Math.round(min), kg };
}

// ------------------------------------------------------------
// Renfo
// ------------------------------------------------------------

/** Pour chaque mouvement : ses séances, de la plus ancienne à la plus récente. */
export function history(db) {
  const out = {};
  for (const w of [...db.log].sort((a, b) => new Date(a.date) - new Date(b.date))) {
    const g = new Map();
    for (const s of w.sets || []) if (hasMove(s.id)) { if (!g.has(s.id)) g.set(s.id, []); g.get(s.id).push(s); }
    for (const id of w.hurt || []) if (!g.has(id) && hasMove(id)) g.set(id, []);
    for (const [id, sets] of g) (out[id] = out[id] || []).push({ day: dayKey(w.date), sets, kind: w.kind, ease: !!w.ease, hurt: (w.hurt || []).includes(id) });
  }
  return out;
}

const weightOf = (sets) => { const w = sets.map((s) => s.w || 0).sort((a, b) => a - b); return w.length ? w[Math.floor((w.length - 1) / 2)] : 0; };
function quality(m, e) {
  const [lo, hi] = m.reps, hard = e.sets.filter((s) => s.feel === 'hard').length;
  return { struggled: !e.sets.length || e.sets.some((s) => s.r < lo) || hard >= Math.ceil(e.sets.length / 2), top: e.sets.length > 0 && !hard && e.sets.every((s) => s.r >= hi) };
}

/** Barreau atteint dans une famille : on monte après des séances propres, on redescend si ça fait mal pendant. */
export function rungOf(H, track) {
  let rung = track.from, clean = 0, hurts = 0;
  const seen = track.moves.flatMap((id, i) => (H[id] || []).filter((e) => e.kind === 'strength').map((e) => ({ id, i, e }))).sort((a, b) => (a.e.day < b.e.day ? -1 : a.e.day > b.e.day ? 1 : 0));
  for (const { id, i, e } of seen) {
    const m = move(id), q = quality(m, e);
    if (i > rung && !e.hurt && !q.struggled) { rung = i; clean = 0; hurts = 0; continue; }
    if (i !== rung) continue;
    if (e.hurt) { clean = 0; hurts += 1; if (hurts >= 2 && rung > 0) { rung -= 1; hurts = 0; } continue; }
    hurts = 0;
    if (e.ease) continue;
    if (m.inc ? !q.struggled : q.top) clean += 1;
    if (clean >= (m.inc ? 6 : 3) && rung < track.moves.length - 1) { rung += 1; clean = 0; }
  }
  return rung;
}

export function targetFor(db, H, id, state, day) {
  const m = move(id), [lo, hi] = m.reps;
  const list = (H[id] || []).filter((e) => e.day <= day), last = list[list.length - 1];
  const first = m.inc ? clamp(roundTo((db.bw || 75) * m.start, m.inc), m.min, m.max) : 0;
  if (!last) return { w: first, r: lo, change: 'new', why: m.inc ? L('Premier essai : charge légère, ajuste-la librement.', 'First try: a light load, adjust it freely.') : L('Premier essai : la qualité avant tout.', 'First try: quality comes first.') };
  const ref = last.sets.length ? last : [...list].reverse().find((e) => e.sets.length);
  const w = ref ? weightOf(ref.sets) : first;
  const lighter = m.inc ? Math.max(Math.min(w, m.min), Math.min(w - m.inc, roundTo(w * 0.9, m.inc))) : 0;
  if (last.hurt) return { w: lighter, r: lo, change: 'down', why: L('Il t’a fait mal la dernière fois : on reprend plus léger.', 'It hurt last time: restarting lighter.') };
  if (daysBetween(last.day, day) >= 21) return { w: lighter, r: lo, change: 'down', why: L('Plus de trois semaines sans lui : on reprend plus léger.', 'Over three weeks without it: restarting lighter.') };
  if (state === 'ease') return last.ease ? { w, r: lo, change: 'hold', why: L('Toujours allégé, le temps que ton dos se calme.', 'Still lighter while your back settles.') } : { w: lighter, r: lo, change: 'down', why: L('Semaine allégée : un cran de moins partout.', 'Easy week: one notch less everywhere.') };
  const q = quality(m, last);
  if (q.struggled) return { w: m.inc ? Math.max(Math.min(w, m.min), w - m.inc) : 0, r: lo, change: m.inc ? 'down' : 'hold', why: L('C’était dur la dernière fois : on retrouve un geste propre.', 'It was hard last time: getting clean form back.') };
  const min = Math.min(...last.sets.map((s) => s.r));
  if (state === 'hold') return { w, r: clamp(min, lo, hi), change: 'hold', why: L('Pareil que la dernière fois : on ne monte rien pour l’instant.', 'Same as last time: nothing goes up for now.') };
  if (q.top) {
    if (m.inc && w < m.max) return { w: Math.min(m.max, w + m.inc), r: lo, change: 'up', why: L('Toutes les séries réussies : on ajoute un peu de poids.', 'Every set done: adding a little weight.') };
    return { w, r: hi, change: 'hold', why: L('Maîtrisé : ralentis le mouvement.', 'Mastered: slow the movement down.') };
  }
  const r = clamp(min + (m.timed ? 5 : 1), lo, hi);
  return { w, r, change: r > min ? 'reps' : 'hold', why: m.timed ? L('Quelques secondes de plus que la dernière fois.', 'A few seconds more than last time.') : L('Une répétition de plus que la dernière fois.', 'One more rep than last time.') };
}

export const setSeconds = (m, r) => (m.timed ? r : r * (m.hold ? m.hold + 3 : 3.6)) * (m.sides ? 2 : 1) + (m.sides ? 5 : 0);
const ORDER = ['legs', 'pull', 'push', 'hips', 'carry', 'trunk', 'foot'];

/** Compose la séance de renfo : les familles les moins récentes d'abord, en gardant celles du prochain repère. */
export function strength(db, { day, minutes = 20, place = 'gym', state = judge(db, day).state } = {}) {
  const H = history(db), skip = db.skip || {}, cap = state === 'ease' || state === 'flare' ? 1 : 3;
  const want = new Set(route(db).marks.filter((m) => !m.got).slice(0, 4).flatMap(movesFor));
  const slots = {};
  for (const t of Object.values(TRACKS[place])) {
    const rung = rungOf(H, t), ok = (id) => move(id).cost <= cap && !skip[id];
    const down = t.moves.slice(0, rung + 1).reverse().filter(ok);
    const id = down.find((x) => want.has(x)) || down[0]; // le geste du prochain repère passe avant l'échelon suivant
    if (!id) continue;
    const seen = t.moves.flatMap((x) => (H[x] || []).filter((e) => e.day < day && e.kind === 'strength').map((e) => e.day)).sort().pop() || '';
    (slots[t.slot] = slots[t.slot] || []).push({ id, seen, want: want.has(id) });
  }
  const latest = (s) => slots[s].map((x) => x.seen).sort().pop() || '';
  const order = Object.keys(slots).sort((a, b) => (slots[b].some((x) => x.want) - slots[a].some((x) => x.want)) || (latest(a) < latest(b) ? -1 : latest(a) > latest(b) ? 1 : ORDER.indexOf(a) - ORDER.indexOf(b)));
  const base = minutes >= 35 ? 3 : 2, rest = db.set?.rest || 60, items = [];
  // Le repère des montées compte le total d'une séance : il faut assez de séries pour l'atteindre
  const climb = state === 'go' ? route(db).marks.find((m) => !m.got && m.dim === 'steps')?.v || 0 : 0;
  let sec = 0;
  for (const s of order) {
    const aimed = slots[s].filter((x) => x.want), pick = (aimed.length ? aimed : slots[s]).sort((a, b) => (a.seen < b.seen ? -1 : a.seen > b.seen ? 1 : 0))[0];
    const sets = pick.id === 'step_up' ? Math.max(base, Math.ceil(climb / move('step_up').reps[1])) : base;
    const it = { id: pick.id, sets, slot: s, ...targetFor(db, H, pick.id, state, day) };
    const cost = 35 + sets * (setSeconds(move(it.id), it.r) + rest);
    if (items.length && sec + cost > minutes * 60 + 45) continue;
    sec += cost;
    items.push(it);
  }
  items.sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot));
  return { type: 'strength', items, min: Math.max(1, Math.round(sec / 60)), place, ease: state === 'ease' || state === 'flare' };
}

export function care(db, name, day) {
  const H = history(db), hurt = (id) => (H[id] || []).some((e) => e.hurt && daysBetween(e.day, day) < 14);
  let list = CARE[name].filter(([id]) => !hurt(id));
  if (!list.length) list = [['breathing_360', 1, 90]];
  const items = list.map(([id, sets, r]) => ({ id, sets, r, w: 0, fixed: true }));
  return { type: 'care', name, items, min: Math.round(items.reduce((a, it) => a + 15 + it.sets * (setSeconds(move(it.id), it.r) + 15), 0) / 60) };
}

// ------------------------------------------------------------
// Rameur : +5 W après deux séances propres
// ------------------------------------------------------------

export function rowWatts(db, day) {
  const rows = db.log.filter((w) => w.kind === 'row' && w.watts && dayKey(w.date) <= day).sort((a, b) => (a.date < b.date ? -1 : 1));
  const { state } = judge(db, day), last = rows[rows.length - 1];
  if (!last) return 80;
  if ((last.hurt || []).includes('rower')) return Math.max(50, roundTo(last.watts - 10, 5));
  if (state === 'ease' || state === 'flare') return Math.max(50, last.ease ? last.watts : roundTo(last.watts * 0.9, 5));
  const run = rows.slice(-2);
  const clean = run.length === 2 && run.every((r) => r.full !== false && r.feel !== 'hard' && !(r.hurt || []).length && r.watts >= last.watts);
  return clamp(state === 'go' && clean ? last.watts + 5 : roundTo(last.watts, 5), 50, 250);
}

export function rowing(db, { day, minutes = 20 }) {
  const watts = rowWatts(db, day), next = route(db).marks.find((m) => !m.got && m.dim === 'row');
  const mins = next && next.min >= 28 && judge(db, day).state === 'go' ? 35 : minutes;
  const format = rowFormat(watts, mins);
  return { type: 'row', watts, format, min: Math.round(rowSegments(format).reduce((a, s) => a + s.sec, 0) / 60), ease: judge(db, day).state === 'ease' };
}
export const canRow = (db, place) => { const r = db.set?.rower || 'gym'; return r === 'both' || r === place; };

// ------------------------------------------------------------
// Crise : quelques paliers, franchis quand le dos le permet
// ------------------------------------------------------------

/** Palier du jour (1, 2, 3) ou 4 quand la crise est passée. */
export function flareStep(db, day) {
  let step = 1;
  for (let k = shift(db.flare.since, 1); k <= day; k = shift(k, 1)) {
    const f = fOf(db, k);
    if (f === 2) step = Math.max(1, step - 1);
    else if (f != null) step += 1;
    if (step >= 4) return 4;
  }
  return step;
}

/** Durée des crises passées, en jours (déclarées, ou lues dans les anciennes notes). */
export function pastFlares(db) {
  const out = (db.flares || []).map((x) => Math.max(1, daysBetween(x.from, x.to)));
  const keys = Object.keys(db.days).filter((k) => db.days[k].f === 2 && !(db.flares || []).some((x) => k >= x.from && k <= x.to) && !(db.flare && k >= db.flare.since)).sort();
  let from = null, to = null;
  const close = () => { if (from && daysBetween(from, to) >= 1) out.push(daysBetween(from, to) + 1); };
  for (const k of keys) { if (to && daysBetween(to, k) <= 2) to = k; else { close(); from = to = k; } }
  close();
  return out;
}

// ------------------------------------------------------------
// La journée
// ------------------------------------------------------------

export function weekStats(db, day) {
  const monday = dayKey(startOfWeek(fromKey(day))), map = byDay(db);
  const days = Array.from({ length: 7 }, (_, i) => { const key = shift(monday, i); return { key, ws: map.get(key) || [], f: fOf(db, key) }; });
  const count = (fn) => days.filter((d) => d.key <= day && d.ws.some(fn)).length;
  return { days, walk: count(isWalk), strength: count((w) => w.kind === 'strength'), engine: count(isEngine) };
}

/** Le gros morceau du jour : renfo, endurance, ou récupération. */
export function mainOf(db, day, place) {
  const map = byDay(db), did = (n, fn) => (map.get(shift(day, -n)) || []).some(fn);
  const week = weekStats(db, day), left = 7 - dow(day), test = db.trial && trialWeek(db.trial, day);
  const avoid = (k) => (db.avoid?.[k] && db.avoid[k] > day) || (test?.on === false && db.trial.kind === k);
  // Semaine « avec » : trois fois l'activité testée, sinon l'essai ne dirait rien
  const more = (k) => (test?.on && db.trial.kind === k ? 3 : 0);
  const isStrength = (w) => w.kind === 'strength';
  let since = 1;
  while (since < 30 && !did(since, isStrength)) since += 1;
  const goalS = Math.max(WEEK.strength, more('strength')), needS = goalS - week.strength, needE = Math.max(WEEK.engine, more('row')) - week.engine;
  if ([1, 2, 3].every((n) => did(n, isEffort))) return { kind: 'care', why: L('Trois jours d’effort de suite : aujourd’hui on récupère.', 'Three hard days in a row: today we recover.') };
  const engine = canRow(db, place) && !avoid('row') ? 'row' : null;
  if (needS > 0 && since >= 2 && !avoid('strength') && (since >= 3 || needE <= 0 || left <= needS * 2)) return { kind: 'strength', why: since >= 30 ? L('Première séance : on découvre les gestes, sans forcer.', 'First session: we discover the moves, no forcing.') : L(`Renfo ${week.strength + 1} sur ${goalS} cette semaine.`, `Strength ${week.strength + 1} of ${goalS} this week.`) };
  if (needE > 0) return engine ? { kind: 'row', why: L('L’endurance de la semaine. Natation, vélo ou rando comptent aussi.', 'This week’s endurance. A swim, a ride or a hike count too.') } : { kind: 'engine', why: L('Nage, vélo ou rando : ce qui te fait envie, sans forcer.', 'Swim, bike or hike: whatever you fancy, nothing hard.') };
  if (needS > 0 && since >= 2 && !avoid('strength')) return { kind: 'strength', why: L('Le dernier renfo de la semaine.', 'The last strength session of the week.') };
  return { kind: 'care', why: L('Rien de lourd aujourd’hui. Quelques minutes au sol suffisent.', 'Nothing heavy today. A few minutes on the floor is enough.') };
}

/**
 * Les étapes du jour, dans l'ordre. Chacune : { id, type, min, done, … }
 * opts : { place, minutes, force } — force : 'strength' | 'row' | 'care' choisi par la personne.
 */
export function today(db, day, { place = db.set?.place || 'gym', minutes = db.set?.min || 20, force = null } = {}) {
  const ws = db.log.filter((w) => dayKey(w.date) === day), walked = ws.filter(isWalk).reduce((a, w) => a + w.min, 0);
  const breaks = { id: 'breaks', type: 'breaks', target: 4, count: ws.filter((w) => w.kind === 'break').length };
  breaks.done = breaks.count >= breaks.target;
  const desk = db.set?.desk !== false && dow(day) < 5 ? [breaks] : [];
  const j = judge(db, day);

  if (db.flare) {
    const step = Math.min(3, flareStep(db, day)), dose = walkDose(db, day), rounds = ws.filter(isWalk).length;
    const [n, min] = step === 1 ? [3, 5] : step === 2 ? [2, 12] : [1, Math.max(12, Math.round(dose * 0.75))];
    const c = care(db, step === 1 ? 'relief' : 'floor', day), items = [
      { id: 'walk', type: 'walk', min, rounds: n, count: Math.min(n, rounds), done: rounds >= n },
      { ...c, id: 'main', done: ws.some((w) => w.kind === 'care') }
    ];
    if (step === 3) items[1] = { ...strength(db, { day, minutes: 10, place, state: 'flare' }), id: 'main', done: ws.some((w) => w.kind === 'strength') };
    return { state: 'flare', step, why: '', items };
  }

  const wk = weekStats(db, day), long = dow(day) >= 5 && !wk.days.some((d) => dow(d.key) >= 5 && d.key < day && d.ws.some((w) => isWalk(w) && w.min >= walkDose(db, day) * 1.3)) ? longWalk(db, day) : null;
  const dose = long || { min: walkDose(db, day), kg: 0 };
  const walk = { id: 'walk', type: 'walk', ...dose, long: !!long, done: walked >= dose.min * 0.8 && walked > 0, walked };
  const effort = ws.find((w) => isEffort(w) || w.kind === 'care');
  const m = force ? { kind: force, why: L('Choisi par toi.', 'Your choice.') } : mainOf({ ...db, log: db.log.filter((w) => dayKey(w.date) !== day) }, day, place);
  const plan = m.kind === 'strength' ? strength(db, { day, minutes, place, state: j.state }) : m.kind === 'row' ? rowing(db, { day, minutes }) : m.kind === 'engine' ? { type: 'engine', min: 30 } : care(db, 'floor', day);
  const main = effort && !force ? { id: 'main', type: effort.kind, done: true, w: effort, min: effort.min } : { ...plan, id: 'main', why: m.why, done: false };
  return { ...j, items: [walk, main, ...desk] };
}

// ------------------------------------------------------------
// Soupçons et essais
// ------------------------------------------------------------

export const SUSPECTS = ['row', 'strength', 'swim', 'bike', 'hike'];

/** Probabilité d'un écart au moins aussi grand par pur hasard (test exact de Fisher, un côté). */
export function fisher(b1, n1, b2, n2) {
  const lf = [0];
  for (let i = 1; i <= n1 + n2; i++) lf[i] = lf[i - 1] + Math.log(i);
  const c = (n, k) => lf[n] - lf[k] - lf[n - k], K = b1 + b2;
  let p = 0;
  for (let x = b1; x <= Math.min(n1, K); x++) if (K - x <= n2) p += Math.exp(c(n1, x) + c(n2, K - x) - c(n1 + n2, K));
  return Math.min(1, p);
}

/** Lendemain plus difficile que la journée elle-même. */
function worse(db, day) {
  const a = fOf(db, day), b = fOf(db, shift(day, 1));
  return b == null ? null : b === 2 || (b === 1 && a === 0);
}

function tally(db, kind, keys) {
  const map = byDay(db), t = { b1: 0, n1: 0, b2: 0, n2: 0 };
  for (const k of keys) {
    const v = worse(db, k);
    if (v == null) continue;
    const on = (map.get(k) || []).some((w) => w.kind === kind);
    if (on) { t.n1 += 1; if (v) t.b1 += 1; } else { t.n2 += 1; if (v) t.b2 += 1; }
  }
  return t;
}

/** Une activité mérite-t-elle un essai ? On propose, on n'accuse pas. */
export function suspect(db, day) {
  if (db.trial || db.flare) return null;
  const keys = Array.from({ length: 70 }, (_, i) => shift(day, -1 - i));
  const list = SUSPECTS.filter((k) => !(db.trials || []).some((t) => t.kind === k && daysBetween(t.end, day) < 90)).map((kind) => ({ kind, ...tally(db, kind, keys) }))
    .filter((t) => t.n1 >= 5 && t.b1 >= 3 && t.n2 >= 10).map((t) => ({ ...t, p: fisher(t.b1, t.n1, t.b2, t.n2) })).filter((t) => t.p < 0.01).sort((a, b) => a.p - b.p);
  return list[0] || null;
}

/** Quatre semaines, deux avec et deux sans, dans un ordre tiré au sort. */
export const newTrial = (kind, start, rnd = Math.random()) => ({ kind, start, order: rnd < 0.5 ? [true, false, false, true] : [false, true, true, false] });
export function trialWeek(t, day) {
  const n = Math.floor(daysBetween(t.start, day) / 7);
  return n < 0 || n > 3 ? null : { n: n + 1, on: t.order[n], left: 28 - daysBetween(t.start, day) };
}
export const trialOver = (t, day) => daysBetween(t.start, day) >= 29;

export function trialResult(db, t) {
  const keys = Array.from({ length: 28 }, (_, i) => shift(t.start, i)), r = tally(db, t.kind, keys);
  if (r.n1 < 4 || r.n2 < 6) return { ...r, verdict: 'short' };
  const gap = r.b1 / r.n1 - r.b2 / r.n2;
  return { ...r, verdict: gap >= 0.3 && fisher(r.b1, r.n1, r.b2, r.n2) < 0.1 ? 'yes' : 'no' };
}
export const trialText = (kind, r) => {
  const n = kindName(kind).toLowerCase(), nums = L(`Lendemain plus difficile ${r.b1} fois sur ${r.n1} avec, ${r.b2} sur ${r.n2} sans.`, `Harder next day ${r.b1} times out of ${r.n1} with it, ${r.b2} out of ${r.n2} without.`);
  if (r.verdict === 'short') return L(`Pas assez de réponses pour conclure sur : ${n}.`, `Not enough answers to conclude on: ${n}.`);
  return r.verdict === 'yes' ? L(`Ça se confirme pour : ${n}. ${nums}`, `It holds up for: ${n}. ${nums}`) : L(`Rien de net contre : ${n}. ${nums}`, `Nothing clear against: ${n}. ${nums}`);
};
