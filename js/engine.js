// ============================================================
// Le moteur : fonctions pures, recalculées depuis le carnet.
//
// db = { since, train: [0, 2, 4], trip: { date, done? }, log, days: { 'AAAA-MM-JJ': { f: 0|1|2 } }, flare, flares, … }
// f : « ton dos t'a empêché de faire quelque chose ? »  0 non · 1 un peu · 2 oui
//
// Un seul programme : le socle dos à chaque séance, quatre exercices de muscle en
// alternant A et B, puis une fin qui dépend de l'étape (ski, tronc, muscle).
// Un mauvais jour suspend les hausses, seul un motif répété fait reculer.
// ============================================================

import { L } from './i18n.js';
import { dayKey, fromKey, addDays, startOfWeek, clamp } from './lib.js';
import { move, hasMove, SIDE, insteadOf, up, down, snap } from './moves.js';
import { isOuting } from './route.js';

const shift = (k, n) => dayKey(addDays(fromKey(k), n));
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const dow = (k) => (fromKey(k).getDay() + 6) % 7; // lundi = 0
const fOf = (db, k) => db.days[k]?.f ?? null;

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
  if (bits >= 5 && before.length >= 10 && bits / last.filter((f) => f != null).length > usual + 0.3) return { state: 'hold', why: L('Ton dos est plus présent que d’habitude : je n’augmente rien cette semaine.', 'Your back is more noticeable than usual: I’m raising nothing this week.') };
  return { state: 'go', why: '' };
}

// ------------------------------------------------------------
// Les trois étapes
// ------------------------------------------------------------

export const CORE_SESSIONS = 36, SKI_LEAD = 42, OUT_DAYS = 42;

/** Jours avec une séance complète depuis le début du programme, avant `day`. */
export const sessionDays = (db, day) => [...new Set(db.log.filter((w) => w.kind === 'strength').map((w) => dayKey(w.date)))].filter((k) => k >= db.since && k < day).sort();

/** { left, taper } dans les six semaines avant la sortie de ski, sinon null. */
export function skiPrep(db, day) {
  if (!db.trip || db.trip.done || day > db.trip.date || db.log.some((w) => isOuting(db, w) && dayKey(w.date) < day)) return null; // passée, ou déjà faite
  const left = daysBetween(day, db.trip.date);
  return left > SKI_LEAD ? null : { left, taper: left <= 7 };
}

export function stageOf(db, day) {
  if (skiPrep(db, day)) return 'ski';
  return sessionDays(db, day).length < CORE_SESSIONS ? 'core' : 'muscle';
}

/** Ce que ce jour demande : 'session', 'rest', ou autour du ski 'fresh', 'ski', 'after'. */
export function due(db, day) {
  const ski = skiPrep(db, day), done = sessionDays(db, day), last = done[done.length - 1];
  if (ski?.left === 0) return 'ski';
  if (ski && ski.left <= 2) return 'fresh';
  const eve = shift(day, -1);
  if (db.log.some((w) => w.kind === 'ski' && dayKey(w.date) === eve) || (db.trip && !db.trip.done && db.trip.date === eve)) return 'after';
  if (last && daysBetween(last, day) < 2) return 'rest'; // jamais deux soirs de suite
  // Une séance ratée glisse au lendemain ; une nouvelle semaine repart à zéro
  const monday = dayKey(startOfWeek(fromKey(day))), planned = db.train.filter((d) => d <= dow(day) && shift(monday, d) >= db.since).length;
  return done.filter((k) => k >= monday).length < planned ? 'session' : 'rest';
}
export function nextSession(db, day) {
  for (let n = 1; n <= 14; n++) if (due(db, shift(day, n)) === 'session') return shift(day, n);
  return null;
}

// ------------------------------------------------------------
// Charges et répétitions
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
const least = (e) => Math.min(...e.sets.map((s) => s.r));
const isEasy = (e) => e.sets.every((s) => s.feel === 'easy');
const stepOf = (m) => m.step || (m.timed ? 5 : 1);
const more = (m) => (m.step ? L('Deux minutes de plus que la dernière fois.', 'Two more minutes than last time.') : m.timed ? L('Quelques secondes de plus que la dernière fois.', 'A few seconds more than last time.') : L('Une répétition de plus que la dernière fois.', 'One more rep than last time.'));
function quality(m, e) {
  const [lo, hi] = m.reps, hard = e.sets.filter((s) => s.feel === 'hard').length;
  return { hard: hard > 0, struggled: !e.sets.length || e.sets.some((s) => s.r < lo) || hard >= Math.ceil(e.sets.length / 2), top: e.sets.length > 0 && !hard && e.sets.every((s) => s.r >= hi) };
}

/** Répétitions attendues à la nouvelle charge, d'après la formule d'Epley : un petit cran ne fait pas tout recommencer du bas. */
function landing(m, w, r, to) {
  const [lo, hi] = m.reps;
  return m.timed || !to ? lo : clamp(Math.floor(((w * (1 + r / 30)) / to - 1) * 30), lo, hi);
}

/** Un geste qui a fait mal deux fois de suite sort six semaines ; un geste mis de côté, jusqu'à nouvel ordre. */
export function isOut(H, skip, id, day) {
  const two = (H[id] || []).filter((e) => e.day <= day).slice(-2);
  return !!skip?.[id] || (two.length === 2 && two.every((e) => e.hurt) && daysBetween(two[1].day, day) < OUT_DAYS);
}

/**
 * Étape muscle : une série dure est une série réussie, seules les répétitions décident.
 * On descend si le minimum n'est plus tenu, ou après trois séances dures sans progrès.
 */
function buildTarget(m, list, last, w, state) {
  const [lo, hi] = m.reps, min = least(last), by = stepOf(m);
  const lighter = down(m, w), higher = up(m, w), before = list[list.length - 2];
  const same = (e) => e?.sets.length > 0 && weightOf(e.sets) === w;
  if (!m.inc && min < lo) return { w, r: lo, change: 'hold', why: L(`Vise ${lo} répétitions propres, quitte à souffler au milieu.`, `Aim for ${lo} clean reps, even with a breath halfway.`) };
  if (min < lo - 2 * by || (min < lo && same(before) && least(before) < lo)) return { w: lighter, r: lo, change: 'down', why: L('Trop lourd pour l’instant : un cran de moins, même effort.', 'Too heavy for now: one notch less, same effort.') };
  if (state === 'hold') return { w, r: clamp(min, lo, hi), change: 'hold', why: L('Pareil que la dernière fois : on ne monte rien pour l’instant.', 'Same as last time: nothing goes up for now.') };
  if (min < lo) return { w, r: lo, change: 'hold', why: L(`Presque : même charge, vise ${lo} partout.`, `Nearly there: same load, aim for ${lo} on every set.`) };
  if (w < m.max && (min >= hi || isEasy(last))) return { w: higher, r: landing(m, w, min, higher), change: 'up', why: min >= hi ? L('Toutes les séries au maximum : on ajoute du poids.', 'Every set at the top: adding weight.') : L('C’était facile : on ajoute du poids.', 'That was easy: adding weight.') };
  const three = list.slice(-3);
  if (three.length === 3 && min < hi && w > m.min && three.every((e) => same(e) && quality(m, e).hard) && min <= least(three[0])) return { w: lighter, r: m.timed ? hi : landing(m, w, min, lighter), change: 'down', why: L('Trois séances dures sans progrès : un cran de moins et plus de répétitions, pour repartir.', 'Three hard sessions with no progress: one notch less and more reps, to get going again.') };
  if (min >= hi) return { w, r: hi, change: 'hold', why: L('Maîtrisé : ralentis le mouvement.', 'Mastered: slow the movement down.') };
  return { w, r: Math.min(hi, min + by), change: 'reps', why: more(m) };
}

export function targetFor(db, H, id, state, day, hard = stageOf(db, day) === 'muscle') {
  const m = move(id), [lo, hi] = m.reps;
  const list = (H[id] || []).filter((e) => e.day <= day), last = list[list.length - 1];
  const first = m.first ?? (m.inc ? snap(m, (db.bw || 75) * m.start) : 0);
  if (!last) return { w: first, r: lo, change: 'new', why: m.inc ? L('Premier essai : charge légère, ajuste-la librement.', 'First try: a light load, adjust it freely.') : L('Premier essai : la qualité avant tout.', 'First try: quality comes first.') };
  const ref = last.sets.length ? last : [...list].reverse().find((e) => e.sets.length);
  const w = ref ? weightOf(ref.sets) : first, gap = daysBetween(last.day, day);
  const cut = (k) => (m.inc ? Math.max(Math.min(w, m.min), Math.min(down(m, w), snap(m, w * k))) : 0), lighter = cut(0.9);
  if (last.hurt) return { w: lighter, r: lo, change: 'down', why: L('Il t’a fait mal la dernière fois : on reprend plus léger.', 'It hurt last time: restarting lighter.') };
  if (gap >= 60) return { w: cut(0.65), r: lo, change: 'down', why: L('Longue pause : on repart nettement plus léger.', 'A long break: restarting much lighter.') };
  if (gap >= 21) return { w: lighter, r: lo, change: 'down', why: L('Plus de trois semaines sans lui : on reprend plus léger.', 'Over three weeks without it: restarting lighter.') };
  if (state === 'ease' || state === 'flare') return last.ease ? { w, r: lo, change: 'hold', why: L('Toujours allégé, le temps que ton dos se calme.', 'Still lighter while your back settles.') } : { w: lighter, r: lo, change: 'down', why: L('Semaine allégée : un cran de moins partout.', 'Easy week: one notch less everywhere.') };
  if (hard && !m.step && last.sets.length) return buildTarget(m, list, last, w, state);
  // Fourchette large et séries avec de la réserve : deux répétitions à la fois, et une de moins suffit pour monter
  const two = !!m.inc && !m.timed && hi - lo >= 7, peak = two ? hi - 1 : hi, q = quality({ ...m, reps: [lo, peak] }, last);
  if (q.struggled) return { w: m.inc ? down(m, w) : 0, r: m.step && last.sets.length ? clamp(least(last), lo, hi) : lo, change: m.inc ? 'down' : 'hold', why: L('C’était dur la dernière fois : on retrouve un geste propre.', 'It was hard last time: getting clean form back.') };
  const min = least(last);
  if (state === 'hold') return { w, r: clamp(min, lo, hi), change: 'hold', why: L('Pareil que la dernière fois : on ne monte rien pour l’instant.', 'Same as last time: nothing goes up for now.') };
  const r = clamp(min + (two ? 2 : stepOf(m)), lo, peak);
  if (m.inc && w < m.max && (q.top || isEasy(last))) return { w: up(m, w), r: m.step ? r : landing(m, w, min, up(m, w)), change: 'up', why: q.top ? L('Tout est passé : on monte d’un cran.', 'All done: up one notch.') : L('C’était facile : on monte d’un cran.', 'That was easy: up one notch.') };
  if (q.top) return { w, r: hi, change: 'hold', why: L('Maîtrisé : ralentis le mouvement.', 'Mastered: slow the movement down.') };
  return { w, r, change: r > min ? 'reps' : 'hold', why: r > min ? (r - min === 2 && two ? L('Deux répétitions de plus que la dernière fois.', 'Two more reps than last time.') : more(m)) : L('Pareil que la dernière fois.', 'Same as last time.') };
}

/** Gainage latéral : sur les pieds après trois séances propres à 35 s, retour aux genoux si ça fait mal deux fois. */
export function sideRung(H) {
  let rung = 0, clean = 0, hurts = 0;
  const seen = SIDE.flatMap((id, i) => (H[id] || []).map((e) => ({ i, e, m: move(id) }))).sort((a, b) => (a.e.day < b.e.day ? -1 : a.e.day > b.e.day ? 1 : 0));
  for (const { i, e, m } of seen) {
    const q = quality(m, e);
    if (i > rung && !e.hurt && !q.struggled) { rung = i; clean = 0; hurts = 0; continue; }
    if (i !== rung) continue;
    if (e.hurt) { clean = 0; hurts += 1; if (hurts >= 2 && rung > 0) { rung -= 1; hurts = 0; } continue; }
    hurts = 0;
    if (!e.ease && q.top) clean += 1;
    if (clean >= 3 && rung < SIDE.length - 1) { rung += 1; clean = 0; }
  }
  return SIDE[rung];
}

// ------------------------------------------------------------
// La séance
// ------------------------------------------------------------

// [mouvement, repos après la série]. Deux mouvements dans un même tableau s'alternent, au même endroit.
const REST = 60, HOP = 15, BIG = 90, TURN = 45;
const SKI = {
  A: [['leg_press', REST], ['lat_pulldown', REST], ['incline_db_bench_press', REST], ['seated_leg_curl', REST]],
  B: [['goblet_squat', REST], ['chest_supported_db_row', REST], ['seated_db_ohp', REST], ['hip_thrust', REST]]
};
// Après le ski : poitrine, dos, cuisses et hanches à neuf séries par semaine, quelle que soit l'alternance
const FULL = {
  A: [['leg_press', BIG], ['seated_leg_curl', REST], [['incline_db_bench_press', TURN], ['chest_supported_db_row', TURN]]],
  B: [['goblet_squat', BIG], ['lat_pulldown', REST], ['hip_thrust', BIG], ['db_bench_press', REST]]
};
const WORK = { ski: SKI, core: FULL, muscle: FULL };
/** Dans l'étape muscle, une série légère d'abord. */
const WARM = ['leg_press', 'db_rdl'];
const END = {
  ski: { n: 1, A: [['incline_walk', REST], ['one_leg_stand', REST]], B: [['incline_walk', REST], ['one_leg_stand', REST]] },
  core: { n: 2, A: [['suitcase_carry', REST]], B: [['suitcase_carry', REST]] },
  muscle: { n: 2, A: [['suitcase_carry', REST]], B: [[['db_lateral_raise', 20], ['db_curl', TURN]]] }
};

/** Repos avant l'exercice suivant : court après le socle et après le tapis, où l'on n'est pas à bout. */
export const restAfter = (it) => (it.fixed || move(it.id).step ? HOP : REST);
const setSeconds = (m, r) => (m.timed ? r : r * (m.hold ? m.hold + 3 : 3.6)) * (m.sides ? 2 : 1) + (m.sides ? 5 : 0);
/** Installation (rien à régler sans charge), séries, repos entre elles, puis le repos avant l'exercice suivant (sauf après le dernier). */
function seconds(items, i) {
  const it = items[i], m = move(it.id), s = setSeconds(m, it.r), last = i === items.length - 1;
  if (it.fixed) return s + restAfter(it);
  const first = it.pair && items[i + 1]?.pair === it.pair, second = it.pair && items[i - 1]?.pair === it.pair;
  // Le premier d'une paire est toujours suivi de son repos ; le second s'installe pendant ce temps
  return (m.inc && !second ? 35 : 10) + it.sets * s + (it.sets - (first ? 0 : 1)) * it.rest + (first || last ? 0 : restAfter(it)) + (it.warm ? 60 : 0);
}
const minutes = (items) => Math.max(1, Math.round(items.reduce((a, _, i) => a + seconds(items, i), 0) / 60));

/**
 * Ce qui suit la série `set` du geste `i` : { i, set, rest }, ou null à la fin.
 * off(j) : ce geste est sorti (douleur, passé). Dans une paire, on alterne ; si l'un sort, l'autre finit seul.
 */
export function nextStep(items, i, set, off = () => false) {
  const it = items[i], j = !it.pair ? -1 : items[i + 1]?.pair === it.pair ? i + 1 : items[i - 1]?.pair === it.pair ? i - 1 : -1;
  if (j >= 0 && !off(j)) {
    if (i < j) return { i: j, set, rest: it.rest };
    if (set < items[j].sets) return { i: j, set: set + 1, rest: it.rest };
  } else if (!off(i) && set < it.sets) return { i, set: set + 1, rest: it.pair ? REST : it.rest };
  let n = Math.max(i, j) + 1;
  while (n < items.length && off(n)) n += 1;
  return n < items.length ? { i: n, set: 1, rest: restAfter(it) } : null;
}

const CAP = 36;
/** Trop long : la fin cède ses tours, un par un, mais en garde toujours un, puis raccourcit ses tenues. Ni le socle ni le muscle ne bougent. */
function fit(items) {
  let out = items;
  while (minutes(out) > CAP && out.some((it) => it.part === 'end' && it.sets > 1)) out = out.map((it) => (it.part === 'end' && it.sets > 1 ? { ...it, sets: it.sets - 1 } : it));
  return minutes(out) <= CAP ? out : out.map((it) => { const m = move(it.id); return it.part === 'end' && m.timed && !m.step ? { ...it, r: Math.min(it.r, m.reps[0]) } : it; });
}

/** Le socle dos : quatre gestes, une série chacun. */
function base(db, H, day, state) {
  const ids = ['bird_dog', sideRung(H), 'deadbug', 'glute_bridge'].map((id) => [id, ...insteadOf(id)].find((x) => !isOut(H, db.skip, x, day))).filter(Boolean);
  if (ids.length < 2) ids.push('breathing_360');
  return ids.map((id) => ({ id, sets: 1, rest: HOP, fixed: true, part: 'core', ...targetFor(db, H, id, state, day, false) }));
}

/** Le soulevé de terre n'arrive qu'après quatre semaines hors ski sans que le dos ait arrêté la personne. */
function canHinge(db, day) {
  const from = db.trip && db.trip.date < day && db.trip.date > db.since ? db.trip.date : db.since;
  const calm = !Array.from({ length: 28 }, (_, i) => fOf(db, shift(day, -i))).includes(2);
  return stageOf(db, day) !== 'ski' && daysBetween(from, day) >= 28 && calm && !(db.flares || []).some((x) => daysBetween(x.to, day) < 28);
}

/** La lettre du jour : A et B alternent. */
export function letterOf(db, day) {
  const last = db.log.filter((w) => w.kind === 'strength' && w.plan && dayKey(w.date) < day && dayKey(w.date) >= db.since).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last?.plan === 'A' ? 'B' : 'A';
}

/** L'avis du juge, sans aucune hausse dans la dernière semaine avant le ski. */
function mood(db, day) {
  const j = judge(db, day), light = !!skiPrep(db, day)?.taper;
  return { ...j, light, state: light && j.state === 'go' ? 'hold' : j.state };
}

/** Remplaçant d'un geste pendant la séance (machine prise), ou null. */
export function stand(db, day, id, taken) {
  const H = history(db), { state } = mood(db, day), cap = state === 'ease' ? 1 : 3;
  const y = insteadOf(id).find((x) => move(x).cost <= cap && !isOut(H, db.skip, x, day) && !taken.includes(x));
  return y ? { id: y, ...targetFor(db, H, y, state, day) } : null;
}

export function session(db, day) {
  const H = history(db), stage = stageOf(db, day), letter = letterOf(db, day), { state, why, light } = mood(db, day);
  const soft = state === 'ease' || state === 'flare', cap = soft ? 1 : 3;
  const sets = light ? 1 : stage === 'ski' || soft || sessionDays(db, day).length < 12 ? 2 : 3;
  const items = base(db, H, day, state);
  const add = (ids, x) => { // le premier disponible
    const id = ids.find((y) => move(y).cost <= cap && !isOut(H, db.skip, y, day) && !items.some((it) => it.id === y));
    if (!id) return;
    const t = targetFor(db, H, id, state, day, stage === 'muscle');
    items.push({ id, fixed: false, ...x, ...t, ...(stage === 'muscle' && WARM.includes(id) && t.w > move(id).min ? { warm: true } : {}) });
  };
  const block = (list, x) => list.forEach((b, k) => {
    const two = Array.isArray(b[0]), from = items.length;
    for (const [id, rest] of two ? b : [b]) { const want = id === 'hip_thrust' && canHinge(db, day) ? 'db_rdl' : id; add([want, ...insteadOf(want)], { ...x, rest, ...(two ? { pair: `${x.part}${k}` } : {}) }); }
    if (two && items.length - from === 1) { const it = items[from]; delete it.pair; it.rest = REST; } // plus de partenaire
  });
  block(WORK[stage][letter], { sets, part: 'work' });
  block(END[stage][letter], { sets: soft || light ? 1 : END[stage].n, part: 'end' });
  const fitted = fit(items);
  return { type: 'strength', letter, stage, items: fitted, light, why, state, min: minutes(fitted) };
}

/** Pas le temps, ou pas la salle : le socle deux fois, au sol. */
export function short(db, day) {
  const one = base(db, history(db), day, mood(db, day).state), items = [...one, ...one.map((it) => ({ ...it }))];
  return { type: 'care', items, min: minutes(items) };
}

// ------------------------------------------------------------
// La grande marche du week-end
// ------------------------------------------------------------

const WALK = { from: 30, by: 10, ski: 60, steady: 45, slack: 5, gap: 21 };
const longest = (db, monday) => Math.max(0, ...db.log.filter((w) => ['walk', 'hike', 'ski'].includes(w.kind) && dayKey(w.date) >= monday && dayKey(w.date) <= shift(monday, 6)).map((w) => w.min));

/**
 * { min, done } pour la semaine de `day`. Elle s'allonge après une semaine où elle a été faite et où
 * le juge dit « go » ; elle repart du début après une crise ou trois semaines sans elle.
 * Jusqu'à 60 min avant le ski, 45 ensuite, courte dans la dernière semaine avant la sortie.
 */
export function longWalk(db, day) {
  const monday = (k) => dayKey(startOfWeek(fromKey(k))), now = monday(day), first = monday(db.since);
  const plan = (m, level) => { const ski = skiPrep(db, shift(m, 5)); return ski?.taper || skiPrep(db, m)?.taper ? { min: WALK.from, grow: false } : { min: Math.min(level, ski ? WALK.ski : WALK.steady), grow: true, top: ski ? WALK.ski : WALK.steady }; };
  let level = WALK.from, last = first;
  for (let m = first; m < now; m = shift(m, 7)) {
    const end = shift(m, 6), p = plan(m, level);
    if ((db.flares || []).some((x) => x.from <= end && x.to >= m)) { level = WALK.from; last = end; continue; }
    if (longest(db, m) >= p.min - WALK.slack) {
      last = end;
      if (p.grow && judge(db, end).state === 'go') level = Math.min(p.top, p.min + WALK.by);
    } else if (daysBetween(last, end) >= WALK.gap) level = WALK.from;
  }
  const { min } = plan(now, db.flare ? WALK.from : level);
  return { min, done: longest(db, now) >= min - WALK.slack };
}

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

const RELIEF = [['breathing_360', 90], ['half_kneeling_stretch', 30], ['glute_bridge', 8]];
function flareDay(db, day, ws) {
  const step = Math.min(3, flareStep(db, day)), H = history(db), rounds = ws.filter((w) => w.kind === 'walk').length;
  const [n, min] = [[3, 5], [2, 12], [1, 15]][step - 1];
  const items = step === 1 ? RELIEF.filter(([id]) => !isOut(H, db.skip, id, day)).map(([id, r]) => ({ id, sets: 1, r, w: 0, rest: HOP, fixed: true, part: 'core' })) : step === 2 ? base(db, H, day, 'ease') : short(db, day).items;
  return { step, walk: { min, rounds: n, count: Math.min(n, rounds), done: rounds >= n }, routine: { type: 'care', items, min: minutes(items), done: ws.some((w) => w.kind === 'care') } };
}

// ------------------------------------------------------------
// La journée : une seule chose à faire
// ------------------------------------------------------------

/** kind : 'flare' · 'done' · 'session' · 'rest' · 'fresh' · 'ski' · 'after' */
export function today(db, day) {
  const ws = db.log.filter((w) => dayKey(w.date) === day), stage = stageOf(db, day), next = nextSession(db, day);
  if (db.flare) return { kind: 'flare', stage, next, ...flareDay(db, day, ws) };
  const what = due(db, day), last = sessionDays(db, day).pop(), o = { stage, next, walked: ws.filter((w) => w.kind === 'walk' || w.kind === 'hike').reduce((a, w) => a + w.min, 0) };
  const w = ws.find((x) => x.kind === 'strength') || ws.find((x) => x.kind === 'ski') || (what === 'session' && ws.find((x) => x.kind === 'care'));
  if (w) return { ...o, kind: 'done', w };
  if (what === 'session') return { ...o, kind: 'session', plan: session(db, day) };
  // Un jour de repos sans séance la veille : avancer celle de la semaine reste possible
  const week = (k) => dayKey(startOfWeek(fromKey(k)));
  // Le week-end, la grande marche tant qu'elle n'est pas faite ; les autres jours de repos, la moitié
  const lw = longWalk(db, day), long = what === 'rest' && dow(day) >= 5 && !lw.done;
  return { ...o, kind: what, long, walk: long ? lw.min : Math.round(lw.min / 10) * 5, early: what === 'rest' && !(last && daysBetween(last, day) < 2) && !!next && week(next) === week(day) };
}

export function weekStats(db, day) {
  const monday = dayKey(startOfWeek(fromKey(day)));
  const days = Array.from({ length: 7 }, (_, i) => { const key = shift(monday, i); return { key, ws: db.log.filter((w) => dayKey(w.date) === key), f: fOf(db, key) }; });
  return { days, done: days.filter((d) => d.ws.some((w) => w.kind === 'strength')).length, brief: days.filter((d) => d.ws.some((w) => w.kind === 'care')).length, goal: db.train.length };
}

/** Repère de protéines, en grammes par jour : au-delà d'environ 1,6 g/kg, le gain est très faible. */
export const protein = (db) => Math.round(((db.bw || 75) * 1.6) / 10) * 10;
