// ============================================================
// État et stockage. Tout tient dans une clé, `cairn_v1`.
// Au premier lancement, les données de l'ancienne application (health_os_*)
// sont COPIÉES ; les anciennes clés restent intactes.
// ============================================================

import { dayKey, uid, clamp } from './lib.js';
import { hasMove, KIND_IDS } from './moves.js';

const KEY = 'cairn_v1', RUN = 'cairn_run_v1';
const read = (k, d) => { try { const r = localStorage.getItem(k); return r == null ? d : JSON.parse(r); } catch (e) { return d; } };
let failed = false;
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); failed = false; } catch (e) { failed = true; } };
export const storageFailed = () => failed;

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);
const isDay = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k);
const num = (v, lo, hi, d = 0) => (v != null && v !== '' && Number.isFinite(Number(v)) ? clamp(Number(v), lo, hi) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

// ------------------------------------------------------------
// Mise en forme sûre de tout ce qui entre
// ------------------------------------------------------------

const cleanSet = (s) => ({ id: String(s.id || ''), ...(s.name ? { name: String(s.name).slice(0, 80) } : {}), w: num(s.w, 0, 500), r: num(s.r, 0, 3600), ...(['easy', 'ok', 'hard'].includes(s.feel) ? { feel: s.feel } : {}) });
function cleanEntry(w) {
  if (!w || typeof w !== 'object' || !w.date || Number.isNaN(+new Date(w.date))) return null;
  const o = { id: w.id != null ? String(w.id) : uid('w'), date: new Date(w.date).toISOString(), kind: pick(w.kind, KIND_IDS, 'other'), min: num(w.min, 0, 1440) };
  if (w.sets) o.sets = arr(w.sets).filter((s) => s && typeof s === 'object').map(cleanSet);
  if (arr(w.hurt).length) o.hurt = arr(w.hurt).filter((x) => typeof x === 'string');
  for (const k of ['watts', 'spm', 'kg', 'km']) if (num(w[k], 0, 2000)) o[k] = num(w[k], 0, 2000);
  if (['easy', 'ok', 'hard'].includes(w.feel)) o.feel = w.feel;
  if (w.full === false) o.full = false;
  if (w.ease) o.ease = true;
  if (w.plan === 'A' || w.plan === 'B') o.plan = w.plan;
  for (const k of ['title', 'note']) if (typeof w[k] === 'string' && w[k]) o[k] = w[k].slice(0, 2000);
  return o;
}
const cleanDays = (d) => Object.fromEntries(Object.entries(obj(d)).filter(([k, v]) => isDay(k) && [0, 1, 2].includes(v?.f)).map(([k, v]) => [k, { f: v.f, ...(Number.isFinite(v.p) ? { p: num(v.p, 0, 10) } : {}) }]));
const SET = { voice: true, count: true, sound: true, haptics: true };
const cleanSettings = (s) => Object.fromEntries(Object.keys(SET).map((k) => [k, typeof s?.[k] === 'boolean' ? s[k] : SET[k]]));
const TRAIN = [0, 2, 4]; // lundi, mercredi, vendredi
/** Trois soirs différents, 0 = lundi. */
const cleanTrain = (t) => { const d = [...new Set(arr(t).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort(); return d.length === 3 ? d : [...TRAIN]; };
const flagMap = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([k, x]) => hasMove(k) && x).map(([k, x]) => [k, x]));
const dayMap = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([, x]) => isDay(x)));

export function clean(d) {
  const bw = num(d.bw, 35, 250, 75);
  return {
    // Un carnet d'avant le programme unique n'a pas de soirs : on repose les trois questions
    v: 2, since: isDay(d.since) ? d.since : dayKey(), ready: !!d.ready && Array.isArray(d.train),
    bw, base: { bw: num(d.base?.bw, 35, 250, bw) }, train: cleanTrain(d.train), trip: isDay(d.trip?.date) ? { date: d.trip.date, ...(d.trip.done ? { done: true } : {}) } : null,
    log: arr(d.log).map(cleanEntry).filter(Boolean), days: cleanDays(d.days), own: dayMap(d.own),
    flare: isDay(d.flare?.since) ? { since: d.flare.since } : null,
    flares: arr(d.flares).filter((x) => isDay(x?.from) && isDay(x?.to)).map(({ from, to }) => ({ from, to })),
    stop: isDay(d.stop?.since) ? { since: d.stop.since } : null,
    skip: flagMap(d.skip), known: flagMap(d.known), seen: obj(d.seen), set: cleanSettings(d.set), old: d.old && typeof d.old === 'object' ? d.old : undefined
  };
}

// ------------------------------------------------------------
// Ancienne application
// ------------------------------------------------------------

const OLD_KIND = { gym: 'strength', gym_a: 'strength', gym_b: 'strength', row: 'row', rower: 'row', care: 'care', floor: 'care', relief: 'care', desk: 'break', swim: 'swim', hike: 'hike', walk: 'walk' };
const OLD_TYPE = { WORK_GYM: 'strength', CONCEPT2: 'row', CORE_SHIELD: 'care', SWIM: 'swim', HIKE: 'hike' };

/** Convertit les données de l'ancienne application (clés locales ou sauvegarde exportée). */
export function fromOld({ workouts, lifts, back, flag, bodyweight, weightLog, settings, known }) {
  const log = arr(workouts).filter((w) => w && w.date && !Number.isNaN(+new Date(w.date))).map((w) => cleanEntry({
    id: w.id, date: w.date, kind: OLD_KIND[w.kind] || OLD_TYPE[w.type] || 'other', min: w.durationMin, watts: w.watts, spm: w.cadence, feel: w.feel, full: w.complete,
    hurt: w.hurt, ease: w.eased, title: w.title, note: w.notes, km: w.distUnit === 'km' ? w.distance : w.distanceM ? w.distanceM / 1000 : 0,
    ...(w.sets ? { sets: arr(w.sets).map((s) => ({ id: s?.alt ? '' : s?.exerciseId, name: s?.alt || !hasMove(s?.exerciseId) ? s?.name || s?.exerciseId : '', w: s?.weight, r: s?.reps, feel: s?.feel })) } : {})
  }));
  // Charges notées avant que les séances ne contiennent leurs séries
  const has = new Set(log.flatMap((w) => arr(w.sets).map((s) => `${dayKey(w.date)}|${s.id}`))), extra = {};
  for (const [id, rows] of Object.entries(obj(lifts))) {
    for (const r of arr(rows)) {
      if (!r?.date || Number.isNaN(+new Date(r.date)) || !hasMove(id)) continue;
      const k = dayKey(r.date);
      if (!has.has(`${k}|${id}`)) (extra[k] = extra[k] || { date: r.date, sets: [] }).sets.push({ id, w: r.weight, r: r.reps, feel: r.feel });
    }
  }
  for (const [k, e] of Object.entries(extra)) {
    const host = log.find((w) => dayKey(w.date) === k && w.kind === 'strength');
    if (host) host.sets = [...arr(host.sets), ...e.sets.map(cleanSet)];
    else log.push(cleanEntry({ ...e, kind: 'strength', min: 0 }));
  }
  const days = {};
  for (const [k, p] of Object.entries(obj(back))) if (isDay(k) && Number.isFinite(p)) days[k] = { f: p >= 6 ? 2 : p >= 4 ? 1 : 0, p: clamp(p, 0, 10) };
  const s = obj(settings), all = [...log.map((w) => dayKey(w.date)), ...Object.keys(days)].sort();
  return clean({
    log, days, since: all[0], bw: bodyweight, stop: flag, skip: s.skip, known,
    set: { sound: s.sound, haptics: s.haptics, voice: s.voice }, old: { weightLog: arr(weightLog) }
  });
}

function boot() {
  const mine = read(KEY, null);
  if (mine) return clean(mine);
  const g = (k, d) => read(`health_os_${k}`, d);
  const old = { workouts: g('workouts_v10'), lifts: g('lifts_v1'), back: g('back_v1'), flag: g('flag_v1'), bodyweight: g('bodyweight'), weightLog: g('weight_log_v1'), settings: g('settings_v12') || g('settings_v11'), known: g('known_moves_v1') };
  const d = Object.values(old).some((v) => v != null) ? fromOld(old) : clean({});
  d.since = dayKey(); // le plan part d'aujourd'hui, l'historique reste
  return d;
}

export const S = Object.assign(boot(), { run: read(RUN, null), day: dayKey(), tab: 'today', sheet: null, setup: null, after: false });
const UI = ['run', 'day', 'tab', 'sheet', 'setup', 'after'];
export const data = () => Object.fromEntries(Object.entries(S).filter(([k]) => !UI.includes(k)));

export function persist() {
  S.log.sort((a, b) => (a.date < b.date ? 1 : -1));
  write(KEY, data());
  write(RUN, S.run);
}
let renderer = () => {};
export const setRenderer = (fn) => { renderer = fn; };
export function commit() { persist(); renderer(); }

export function addEntry(fields, date = new Date()) {
  const w = cleanEntry({ ...fields, date });
  S.log.unshift(w);
  return w;
}
export const removeEntry = (id) => { S.log = S.log.filter((w) => w.id !== id); };
export const entriesOf = (day) => S.log.filter((w) => dayKey(w.date) === day);

export const exportData = () => ({ app: 'cairn', exportedAt: new Date().toISOString(), ...data() });
/** Accepte une sauvegarde Cairn ou une sauvegarde de l'ancienne application. */
export function importData(d) {
  let next;
  if (d?.app === 'cairn' && Array.isArray(d.log)) next = clean(d);
  else if (Array.isArray(d) || Array.isArray(d?.workouts)) next = { ...fromOld(Array.isArray(d) ? { workouts: d } : d), ready: S.ready, train: S.train, trip: S.trip, since: dayKey() };
  else throw new Error('Unknown format');
  Object.assign(S, next, { run: null, sheet: null });
  return S.log.length;
}
export function resetAll() { Object.assign(S, clean({}), { run: null, sheet: null, setup: null, tab: 'today' }); }
