// ============================================================
// Le cerveau : fonctions pures. Tout est recalculé depuis l'historique,
// donc corriger une réponse ou supprimer une séance corrige aussi la suite.
//
// db = { workouts, lifts, back: { 'AAAA-MM-JJ': 0..10 }, bodyweight, settings }
//
// Boucle : réponse du matin → une séance → la réponse du lendemain la juge.
// ============================================================

import { L } from './i18n.js';
import { dayKey, fromKey, addDays, clamp } from './lib.js';
import { move, hasMove, TRACKS, CARE, ROW_LEVELS, ROW_START, rowFormat, rowSegments, rowWatts, familyOf, kindOf, titleOf } from './moves.js';

const shift = (key, n) => dayKey(addDays(fromKey(key), n));
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const has = (v) => typeof v === 'number' && !Number.isNaN(v);
const isTraining = (w) => familyOf(w) !== 'care';

export const RED = 6;
export const AMBER = 4;
const CLIMB_LOADED = 4; // séances propres avant de changer de mouvement (avec charge)
const CLIMB_BODY = 3; // … au poids du corps, tout en haut de la fourchette

// ------------------------------------------------------------
// Dos : zone du jour et verdict d'une journée
// ------------------------------------------------------------

/** 'green' | 'amber' | 'red' | null (pas encore répondu) */
export function zoneOf(back, day) {
  const s = back[day];
  if (!has(s)) return null;
  if (s >= RED) return 'red';
  const prev = back[shift(day, -1)];
  if (s >= AMBER || (has(prev) && s - prev >= 2 && s >= 3)) return 'amber';
  return 'green';
}

function indexDays(workouts) {
  const map = new Map();
  for (const w of workouts) {
    const k = dayKey(w.date);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(w);
  }
  return map;
}
const trainedOn = (days, key) => (days.get(key) || []).some(isTraining);

/** Réponse qui suit une journée : le lendemain, ou le surlendemain s'il n'y a pas eu d'autre séance. */
export function answerAfter(db, day, days = indexDays(db.workouts)) {
  const d1 = shift(day, 1);
  if (has(db.back[d1])) return db.back[d1];
  const d2 = shift(day, 2);
  if (!trainedOn(days, d1) && has(db.back[d2])) return db.back[d2];
  return null;
}

/** 'ok' | 'meh' (un peu moins bien : on ne monte pas) | 'bad' | null (en attente ou inconnu) */
export function verdictOf(db, day, days = indexDays(db.workouts)) {
  const after = answerAfter(db, day, days);
  if (after == null) return null;
  const before = db.back[day];
  if (!has(before)) return after <= 2 ? 'ok' : null;
  if ((after - before >= 2 && after >= 3) || (after >= RED && before < RED)) return 'bad';
  return after > before && after >= AMBER ? 'meh' : 'ok';
}

// ------------------------------------------------------------
// Historique par mouvement
// ------------------------------------------------------------

/** Séances muscu/soin où chaque mouvement apparaît, de la plus ancienne à la plus récente. */
export function buildLog(db) {
  const days = indexDays(db.workouts);
  const byMove = {};
  const verdicts = new Map();
  const verdict = (k) => {
    if (!verdicts.has(k)) verdicts.set(k, verdictOf(db, k, days));
    return verdicts.get(k);
  };
  const add = (id, e) => { (byMove[id] = byMove[id] || []).push(e); };

  const chrono = [...db.workouts].sort((a, b) => new Date(a.date) - new Date(b.date));
  for (const w of chrono) {
    const day = dayKey(w.date);
    const groups = new Map();
    for (const s of w.sets || []) {
      if (s.alt || !s.exerciseId || !hasMove(s.exerciseId)) continue;
      if (!groups.has(s.exerciseId)) groups.set(s.exerciseId, []);
      groups.get(s.exerciseId).push(s);
    }
    for (const id of w.hurt || []) if (!groups.has(id) && hasMove(id) && id !== 'rower') groups.set(id, []);
    for (const [id, sets] of groups) {
      add(id, { day, sets, place: w.place || 'gym', family: familyOf(w), eased: !!w.eased, hurt: (w.hurt || []).includes(id), workoutId: w.id });
    }
    if (familyOf(w) === 'row') {
      add('rower', { day, sets: [], watts: Number(w.watts) || 0, level: w.level, feel: w.feel, complete: w.complete !== false, family: 'row', hurt: (w.hurt || []).includes('rower') });
    }
  }
  // Charges très anciennes, enregistrées avant que les séances ne contiennent leurs séries
  for (const [id, rows] of Object.entries(db.lifts || {})) {
    if (!hasMove(id) || !Array.isArray(rows)) continue;
    const known = new Set((byMove[id] || []).map((e) => e.day));
    const extra = new Map();
    for (const r of rows) {
      if (!r || !r.date || Number.isNaN(+new Date(r.date))) continue;
      const day = dayKey(r.date);
      if (known.has(day)) continue;
      if (!extra.has(day)) extra.set(day, []);
      extra.get(day).unshift(r);
    }
    for (const [day, sets] of extra) add(id, { day, sets, place: 'gym', family: 'gym', eased: false, hurt: false });
    if (extra.size) byMove[id].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  }

  // Montées de charge, puis suspects d'une journée qui a réveillé le dos
  for (const list of Object.values(byMove)) {
    list.forEach((e, i) => {
      e.verdict = verdict(e.day);
      e.weight = medianWeight(e.sets);
      const prev = list[i - 1];
      e.bumped = !!prev && prev.sets.length > 0 && e.weight > prev.weight;
    });
  }
  const suspects = new Map();
  for (const [id, list] of Object.entries(byMove)) {
    for (const e of list) {
      if (e.verdict !== 'bad' || e.family === 'care') continue;
      if (!suspects.has(e.day)) suspects.set(e.day, []);
      suspects.get(e.day).push({ id, e, cost: move(id).cost });
    }
  }
  for (const items of suspects.values()) {
    const top = Math.max(...items.map((x) => x.cost));
    for (const x of items) x.e.culprit = (top >= 1 && x.cost === top) || x.e.bumped;
  }
  return { byMove, days, verdict };
}

const medianWeight = (sets) => {
  const w = sets.map((s) => Number(s.weight) || 0).sort((a, b) => a - b);
  return w.length ? w[Math.floor((w.length - 1) / 2)] : 0;
};
const flared = (e) => e.hurt || (e.verdict === 'bad' && e.culprit);

function quality(m, e) {
  const [lo, hi] = m.reps;
  const hard = e.sets.filter((s) => s.feel === 'hard').length;
  const struggled = !e.sets.length || e.sets.some((s) => Number(s.reps) < lo) || hard >= Math.ceil(e.sets.length / 2);
  const top = e.sets.length > 0 && !hard && e.sets.every((s) => Number(s.reps) >= hi);
  return { struggled, top };
}

// ------------------------------------------------------------
// Échelles : quel barreau pour chaque famille ?
// ------------------------------------------------------------

export function rungOf(log, place, trackId) {
  const t = TRACKS[place][trackId];
  let rung = t.from, clean = 0, strikes = 0;
  const seen = t.moves
    .flatMap((id, i) => (log.byMove[id] || []).filter((e) => e.family === 'gym' && e.place === place).map((e) => ({ id, i, e })))
    .sort((a, b) => (a.e.day < b.e.day ? -1 : a.e.day > b.e.day ? 1 : a.i - b.i));
  for (const { id, i, e } of seen) {
    // Un remplacement plus dur ne fait monter que d'un barreau, et seulement s'il s'est bien passé
    if (i > rung && e.verdict === 'ok' && !e.eased && !e.hurt && !quality(move(id), e).struggled) { rung += 1; clean = 0; strikes = 0; continue; }
    if (i !== rung) continue;
    if (flared(e)) {
      clean = 0;
      strikes += 1;
      if (strikes >= 2 && rung > 0) { rung -= 1; strikes = 0; }
      continue;
    }
    if (e.verdict !== 'ok' || e.eased) continue;
    strikes = 0;
    const m = move(id);
    const q = quality(m, e);
    if (m.inc ? !q.struggled : q.top) clean += 1;
    if (clean >= (m.inc ? CLIMB_LOADED : CLIMB_BODY) && rung < t.moves.length - 1) { rung += 1; clean = 0; }
  }
  return rung;
}

function pickMove(log, place, trackId, zone, skip) {
  const cap = zone === 'green' ? 3 : 1;
  const t = TRACKS[place][trackId];
  const rung = rungOf(log, place, trackId);
  const ok = (id) => move(id).cost <= cap && !skip[id];
  for (let i = rung; i >= 0; i--) if (ok(t.moves[i])) return t.moves[i];
  // rien en dessous : on n'accepte au-dessus qu'un mouvement aussi doux
  return t.moves.find((id, i) => i > rung && ok(id) && move(id).cost <= move(t.moves[rung]).cost) || null;
}

// ------------------------------------------------------------
// Charge et répétitions visées
// ------------------------------------------------------------

const roundTo = (v, step) => (step ? Math.round(v / step) * step : v);
export const loadText = (m, w) => (!m.inc || !w ? '' : m.pair ? L(`2 haltères de ${w} kg`, `two ${w} kg dumbbells`) : `${w} kg`);

export function targetFor(db, log, id, zone, day) {
  const m = move(id);
  const [lo, hi] = m.reps;
  const list = (log.byMove[id] || []).filter((e) => e.day <= day && (e.sets.length || e.hurt));
  const last = list[list.length - 1];
  // Jamais au-dessus de la charge utilisée, même si elle est sous le minimum habituel
  const lighter = (w) => Math.max(Math.min(w, m.min), Math.min(w - m.inc, roundTo(w * 0.9, m.inc)));

  if (!last) {
    const weight = m.inc ? clamp(roundTo((db.bodyweight || 78) * m.start, m.inc), m.min, m.max) : 0;
    return { weight, reps: lo, change: 'new', why: m.inc ? L('Premier essai : charge prudente, ajuste-la librement.', 'First try: a cautious load, adjust it freely.') : L('Premier essai : la qualité avant tout.', 'First try: quality comes first.') };
  }
  // Séance interrompue par la douleur avant la première série : on repart du poids précédent
  const ref = last.sets.length ? last : [...list].reverse().find((e) => e.sets.length);
  const w = ref ? ref.weight : clamp(roundTo((db.bodyweight || 78) * m.start, m.inc || 1), m.min, m.max);
  const base = m.inc ? w : 0;

  if (flared(last)) {
    return {
      weight: m.inc ? lighter(w) : 0, reps: lo, change: 'down',
      why: last.hurt ? L('Il t’a fait mal la dernière fois : on allège.', 'It hurt last time: going lighter.') : L('Ton dos s’est réveillé après la dernière fois : on allège.', 'Your back flared up after last time: going lighter.')
    };
  }
  if (daysBetween(last.day, day) >= 21) {
    return { weight: m.inc ? lighter(w) : 0, reps: lo, change: 'down', why: L('Plus de trois semaines sans lui : on reprend plus léger.', 'Over three weeks without it: restarting lighter.') };
  }
  const q = quality(m, last);
  if (q.struggled) {
    return { weight: m.inc ? Math.max(Math.min(w, m.min), w - m.inc) : 0, reps: lo, change: m.inc ? 'down' : 'hold', why: L('C’était dur la dernière fois : on retrouve une forme propre.', 'It was hard last time: getting clean form back.') };
  }
  if (zone !== 'green') return { weight: base, reps: lo, change: 'hold', why: L('Dos sensible : même charge, moins de répétitions.', 'Sensitive back: same load, fewer reps.') };
  if (q.top) {
    if (last.verdict !== 'ok') {
      return { weight: base, reps: hi, change: 'hold', why: last.verdict === null ? L('Prêt à monter, mais je n’ai pas eu ta réponse du lendemain.', 'Ready to go up, but I never got your next-morning answer.') : L('Prêt à monter, mais ton dos était moins bien le lendemain.', 'Ready to go up, but your back was worse the next day.') };
    }
    if (m.inc && w < m.max) return { weight: Math.min(m.max, w + m.inc), reps: lo, change: 'up', why: L('Toutes les séries réussies et dos tranquille le lendemain : on monte.', 'Every set done and a quiet back the next day: going up.') };
    return { weight: base, reps: hi, change: 'hold', why: L('Maîtrisé : ralentis le mouvement.', 'Mastered: slow the movement down.') };
  }
  const min = Math.min(...last.sets.map((s) => Number(s.reps) || lo));
  const reps = clamp(min + (m.timed ? 5 : 1), lo, hi);
  return { weight: base, reps, change: reps > min ? 'reps' : 'hold', why: m.timed ? L('Quelques secondes de plus que la dernière fois.', 'A few seconds more than last time.') : L('Une répétition de plus que la dernière fois.', 'One more rep than last time.') };
}

/** Entre deux séries : on peut alléger, jamais charger. La charge ne monte qu'après l'avis du lendemain. */
export function afterSet(id, set) {
  const m = move(id);
  const [lo, hi] = m.reps;
  if (set.feel === 'hard') return { weight: m.inc ? Math.max(Math.min(set.weight, m.min), set.weight - m.inc) : 0, reps: Math.max(Math.min(set.reps, lo), set.reps - (m.timed ? 5 : 1)) };
  if (set.feel === 'easy') return { weight: set.weight, reps: Math.max(set.reps, Math.min(hi, set.reps + (m.timed ? 5 : 1))) };
  return { weight: set.weight, reps: set.reps };
}

// ------------------------------------------------------------
// Rameur
// ------------------------------------------------------------

export function rowLevel(db, log) {
  const top = ROW_LEVELS.length - 1;
  const seed = db.settings?.rowerLevel > 1 ? db.settings.rowerLevel + 2 : ROW_START;
  let lv = clamp(seed, 0, top), clean = 0;
  for (const e of log.byMove.rower || []) {
    if (!has(e.level)) continue;
    if (flared(e)) { lv = clamp(Math.min(lv, e.level) - 1, 0, top); clean = 0; continue; }
    if (e.verdict === 'ok' && e.complete && e.feel !== 'hard' && e.level >= lv && e.watts >= ROW_LEVELS[e.level][0]) {
      clean += 1;
      if (clean >= 2) { lv = Math.min(top, e.level + 1); clean = 0; }
    }
  }
  return lv;
}

// ------------------------------------------------------------
// Composer LA séance du jour
// ------------------------------------------------------------

const ORDER = ['pull', 'legs', 'push', 'hips', 'trunk', 'foot'];
const PRIORITY = ['legs', 'pull', 'trunk', 'push', 'hips', 'foot'];

export function setSeconds(m, reps) {
  const one = m.timed ? reps : reps * (4 + (m.hold || 0));
  return one * (m.sides ? 2 : 1);
}
const itemSeconds = (it, rest) => 30 + it.sets * (setSeconds(move(it.id), it.reps) + rest) - (it.last ? rest : 0);
export const canRow = (settings, place) => {
  const r = settings.rower || 'gym';
  return r === 'both' || r === place;
};

function lastDayOf(log, fam, day) {
  let best = null;
  for (const [k, ws] of log.days) if (k < day && ws.some((w) => familyOf(w) === fam) && (!best || k > best)) best = k;
  return best;
}

export function chooseKind(db, log, { place, day, zone }) {
  if (zone === 'red') return { kind: 'relief', why: L('Ton dos fait mal : on le calme, rien de plus.', 'Your back hurts: we settle it, nothing more.') };
  const y = shift(day, -1);
  if (trainedOn(log.days, y) && verdictOf(db, y, log.days) === 'bad') {
    return { kind: 'care', why: L('La séance d’hier a réveillé ton dos : aujourd’hui, on le laisse récupérer.', 'Yesterday’s session woke your back up: today we let it recover.') };
  }
  if ([1, 2, 3].every((n) => trainedOn(log.days, shift(day, -n)))) {
    return { kind: 'care', why: L('Trois jours d’affilée : se reposer fait partie du plan.', 'Three days in a row: rest is part of the plan.') };
  }
  const row = canRow(db.settings, place);
  const lastGym = lastDayOf(log, 'gym', day);
  const lastRow = lastDayOf(log, 'row', day);
  const sinceGym = lastGym ? daysBetween(lastGym, day) : 99;
  const sinceRow = lastRow ? daysBetween(lastRow, day) : 99;
  if (sinceGym === 1) {
    return row
      ? { kind: 'row', why: L('Muscu hier : aujourd’hui, le rameur laisse tes muscles récupérer.', 'Strength yesterday: today, rowing lets your muscles recover.') }
      : { kind: 'care', why: L('Muscu hier : aujourd’hui, on récupère.', 'Strength yesterday: today, we recover.') };
  }
  if (row && sinceRow >= 4 && sinceGym < 3) return { kind: 'row', why: L('Ton cœur n’a pas travaillé depuis quelques jours.', 'Your heart hasn’t worked for a few days.') };
  if (sinceGym === 99) return { kind: 'gym', why: L('Première séance : on découvre les mouvements, sans forcer.', 'First session: we discover the movements, no forcing.') };
  return { kind: 'gym', why: L(`${sinceGym} jours depuis ta dernière muscu : tes muscles sont prêts.`, `${sinceGym} days since your last strength session: your muscles are ready.`) };
}

/** Un mouvement qui a fait mal disparaît des soins pendant deux semaines. */
const recentlyHurt = (log, id, day) => { const l = log?.byMove[id]; const e = l && l[l.length - 1]; return !!e && e.hurt && daysBetween(e.day, day) < 14; };

export function careItems(name, log, day) {
  const list = CARE[name].filter(([id]) => !recentlyHurt(log, id, day));
  if (list.length < CARE[name].length && !list.some(([id]) => id === 'breathing_360')) list.push(['breathing_360', 1, 90]);
  return list.map(([id, sets, reps]) => ({ id, sets, reps, weight: 0, change: 'fixed', care: true }));
}

const careSeconds = (items) => items.reduce((a, it) => a + 15 + it.sets * (setSeconds(move(it.id), it.reps) + 15), 0);
export const careMinutes = (db, day) => Math.round(careSeconds(careItems('floor', buildLog(db), day)) / 60);

/**
 * opts : { day, minutes: 10|20|35, place: 'gym'|'home', force: null|'gym'|'row'|'care' }
 * → { kind, zone, why, items, row?, minutes }
 */
export function compose(db, opts) {
  const { day, minutes, place, force } = opts;
  const zone = zoneOf(db.back, day);
  if (!zone) return null;
  const log = buildLog(db);
  const auto = chooseKind(db, log, { place, day, zone });
  // Un jour rouge, le choix manuel ne contourne pas le repos
  const kind = zone === 'red' ? 'relief' : force || auto.kind;
  const why = zone !== 'red' && force && force !== auto.kind ? L('Séance choisie par toi.', 'You picked this session.') : auto.why;
  const rest = db.settings.restSec || 60;

  if (kind === 'relief' || kind === 'care') {
    const items = careItems(kind === 'relief' ? 'relief' : 'floor', log, day);
    return { kind, zone, why, items, minutes: Math.round(careSeconds(items) / 60) };
  }

  if (kind === 'row') {
    const base = rowLevel(db, log);
    const level = zone === 'amber' ? Math.max(0, base - 2) : base;
    const format = rowFormat(level, zone === 'amber' ? Math.min(20, minutes) : minutes);
    const sec = rowSegments(format).reduce((a, s) => a + s.sec, 0);
    return { kind, zone, why, items: [], row: { level, watts: rowWatts(level), format }, minutes: Math.round(sec / 60) };
  }

  // Muscu : les familles les moins récentes d'abord, tant que ça tient dans le temps
  const skip = db.settings.skip || {};
  const lastDone = {};
  const slots = {};
  for (const [tid, t] of Object.entries(TRACKS[place])) {
    const id = pickMove(log, place, tid, zone, skip);
    if (!id) continue;
    const seen = t.moves.flatMap((m) => (log.byMove[m] || []).filter((e) => e.family === 'gym' && e.day < day).map((e) => e.day)).sort().pop() || '';
    (slots[t.slot] = slots[t.slot] || []).push({ id, seen });
    if (!lastDone[t.slot] || seen > lastDone[t.slot]) lastDone[t.slot] = seen;
  }
  const order = PRIORITY.filter((s) => slots[s]).sort((a, b) =>
    (lastDone[a] || '') < (lastDone[b] || '') ? -1 : (lastDone[a] || '') > (lastDone[b] || '') ? 1 : 0);
  const sets = (minutes >= 35 ? 3 : 2) - (zone === 'amber' && minutes >= 35 ? 1 : 0);
  const prep = minutes >= 20 && !recentlyHurt(log, 'half_kneeling_stretch', day) ? [{ id: 'half_kneeling_stretch', sets: 1, reps: 30, weight: 0, change: 'fixed', care: true, prep: true }] : [];
  let sec = prep.reduce((a, it) => a + itemSeconds(it, 10), 0);
  const items = [];
  for (const slot of order) {
    const pick = slots[slot].sort((a, b) => (a.seen < b.seen ? -1 : a.seen > b.seen ? 1 : 0))[0];
    const it = { id: pick.id, sets, slot, ...targetFor(db, log, pick.id, zone, day) };
    const cost = itemSeconds(it, rest);
    if (items.length && sec + cost > minutes * 60) continue;
    sec += cost;
    items.push(it);
  }
  items.sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot));
  return { kind: 'gym', zone, why, items: [...prep, ...items], minutes: Math.round(sec / 60) };
}

// ------------------------------------------------------------
// Ce que l'app a appris : des comptes, jamais des promesses
// ------------------------------------------------------------

export const NEED = 5;

export function insights(db, today = dayKey()) {
  const log = buildLog(db);
  const judged = [];
  for (const [day, ws] of log.days) {
    const v = log.verdict(day);
    if (!v || v === 'meh' || !ws.some(isTraining)) continue;
    const tags = new Map();
    let watts = null;
    for (const w of ws.filter(isTraining)) {
      const fam = familyOf(w);
      if (fam === 'row') { tags.set('rower', move('rower').name); if (w.watts) watts = Number(w.watts); }
      else if (fam === 'gym') (w.sets || []).forEach((s) => { const m = !s.alt && move(s.exerciseId); if (m) tags.set(m.id, m.name); });
      else if (kindOf(w) !== 'other') tags.set(fam, titleOf(w));
    }
    judged.push({ day, bad: v === 'bad', tags, watts });
  }
  const out = [];
  if (judged.length < NEED) return { judged: judged.length, findings: out };

  // Seuil de puissance au rameur
  const rows = judged.filter((d) => d.watts);
  let best = null;
  for (const t of [...new Set(rows.map((d) => d.watts))].sort((a, b) => a - b)) {
    const hi = rows.filter((d) => d.watts >= t), lo = rows.filter((d) => d.watts < t);
    if (hi.length < 3 || lo.length < 3) continue;
    const bh = hi.filter((d) => d.bad).length, bl = lo.filter((d) => d.bad).length;
    const gap = bh / hi.length - bl / lo.length;
    if (bh >= 2 && gap >= 0.4 && (!best || gap > best.gap)) best = { t, gap, bh, nh: hi.length, bl, nl: lo.length };
  }
  if (best) out.push({ tone: 'bad', id: 'rower', text: L(
    `Rameur à ${best.t} W ou plus : dos moins bien le lendemain ${best.bh} fois sur ${best.nh}. En dessous : ${best.bl} sur ${best.nl}.`,
    `Rowing at ${best.t} W or more: back worse the next day ${best.bh} times out of ${best.nh}. Below that: ${best.bl} out of ${best.nl}.`) });

  // Mouvements suspects / tranquilles
  const names = new Map(judged.flatMap((d) => [...d.tags]));
  const stats = [...names].map(([id, name]) => {
    const w = judged.filter((d) => d.tags.has(id)), wo = judged.filter((d) => !d.tags.has(id));
    const b = w.filter((d) => d.bad).length, bo = wo.filter((d) => d.bad).length;
    return { id, name, n: w.length, b, no: wo.length, bo, gap: wo.length ? b / w.length - bo / wo.length : 0 };
  });
  stats.filter((s) => s.n >= 4 && s.b >= 2 && s.no >= 3 && s.gap >= 0.3 && !(best && s.id === 'rower'))
    .sort((a, b) => b.gap - a.gap).slice(0, 2)
    .forEach((s) => out.push({ tone: 'bad', id: s.id, text: L(
      `${s.name} : dos moins bien le lendemain ${s.b} fois sur ${s.n}, contre ${s.bo} sur ${s.no} sans.`,
      `${s.name}: back worse the next day ${s.b} times out of ${s.n}, versus ${s.bo} out of ${s.no} without it.`) }));
  const calm = stats.filter((s) => s.n >= 5 && s.b === 0).sort((a, b) => b.n - a.n)[0];
  if (calm) out.push({ tone: 'ok', id: calm.id, text: L(`${calm.name} : ${calm.n} fois, jamais de réveil du dos.`, `${calm.name}: ${calm.n} times, never woke your back up.`) });

  // Tendance sur deux semaines
  const mean = (from, to) => {
    const v = [];
    for (let i = from; i < to; i++) { const s = db.back[shift(today, -i)]; if (has(s)) v.push(s); }
    return v.length >= 7 ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const now = mean(0, 14), before = mean(14, 28);
  if (now != null && before != null && Math.abs(now - before) >= 0.5) {
    const f = (x) => x.toLocaleString(L('fr-FR', 'en-GB'), { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    out.push({ tone: now < before ? 'ok' : 'bad', text: L(
      `Dos à ${f(now)} en moyenne sur deux semaines, contre ${f(before)} les deux précédentes.`,
      `Back at ${f(now)} on average over two weeks, versus ${f(before)} the two before.`) });
  }
  return { judged: judged.length, findings: out };
}

/** Phrase du matin : ce que la réponse d'aujourd'hui dit de la dernière séance. */
export function morningVerdict(db, day) {
  const log = buildLog(db);
  for (const n of [1, 2]) {
    const d = shift(day, -n);
    if (!trainedOn(log.days, d)) continue;
    const v = log.verdict(d);
    if (!v || (n === 2 && has(db.back[shift(day, -1)]))) return null;
    const names = Object.entries(log.byMove).filter(([, l]) => l.some((e) => e.day === d && e.culprit)).map(([id]) => move(id).name);
    return { verdict: v, day: d, before: db.back[d], after: db.back[day], suspects: names };
  }
  return null;
}
