// ============================================================
// État + persistance localStorage.
// Les clés historiques (health_os_*) sont conservées : aucune donnée perdue.
// ============================================================

import { familyOf, kindOf, ROW_LEVELS } from './moves.js';
import { dayKey, uid, clamp } from './lib.js';

const K = {
  workouts: 'health_os_workouts_v10',
  lifts: 'health_os_lifts_v1',
  back: 'health_os_back_v1',
  flag: 'health_os_flag_v1',
  bodyweight: 'health_os_bodyweight',
  weightLog: 'health_os_weight_log_v1',
  settings: 'health_os_settings_v12',
  known: 'health_os_known_moves_v1',
  active: 'health_os_session_v2'
};
const OLD = {
  settings: 'health_os_settings_v11',
  checkin: 'health_os_checkin_today',
  active: 'health_os_active_session_v1',
  gone: ['health_os_chat_v1', 'health_os_gemini_api_key', 'health_os_settings_v11', 'health_os_checkin_today', 'health_os_active_session_v1']
};

const read = (key, fallback) => {
  try { const r = localStorage.getItem(key); return r == null ? fallback : JSON.parse(r); } catch (e) { return fallback; }
};
let writeFailed = false;
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); writeFailed = false; } catch (e) { writeFailed = true; }
};
export const storageFailed = () => writeFailed;
const remove = (key) => { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);
const validSets = (l) => arr(l).filter((s) => s && typeof s === 'object')
  .map((s) => ({ ...s, weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 }));
/** Tout ce qui entre (stockage ou sauvegarde) est ramené à une forme sûre. */
const validWorkouts = (list) => arr(list).filter((w) => w && typeof w === 'object' && w.date && !Number.isNaN(+new Date(w.date))).map((w) => {
  const o = { ...w, id: w.id != null ? String(w.id) : uid('w'), durationMin: Number(w.durationMin) || 0 };
  if ('sets' in o) o.sets = validSets(o.sets);
  if ('hurt' in o) o.hurt = arr(o.hurt).filter((x) => typeof x === 'string');
  if ('watts' in o) o.watts = Number(o.watts) || 0;
  if ('level' in o && !(Number.isInteger(o.level) && o.level >= 0 && o.level < ROW_LEVELS.length)) delete o.level;
  if (o.place !== 'home') o.place = 'gym';
  return o;
});
const validLifts = (l) => Object.fromEntries(Object.entries(obj(l)).map(([k, v]) => [k, validSets(v)]));
const validBack = (b) => Object.fromEntries(Object.entries(obj(b))
  .filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(v)).map(([k, v]) => [k, clamp(Math.round(v), 0, 10)]));

const DEFAULTS = { minutes: 20, place: 'gym', rower: 'gym', restSec: 60, sound: true, haptics: true, voice: true, skip: Object.freeze({}), rowerLevel: 1 };
const pickSettings = (s) => {
  const out = {};
  for (const k of Object.keys(DEFAULTS)) if (typeof s?.[k] === typeof DEFAULTS[k]) out[k] = s[k];
  if (!['gym', 'home'].includes(out.place)) delete out.place;
  if (!['gym', 'home', 'both', 'none'].includes(out.rower)) delete out.rower;
  if (![10, 20, 35].includes(out.minutes)) delete out.minutes;
  if ('skip' in out) out.skip = { ...obj(out.skip) };
  return out;
};

export const S = {
  workouts: validWorkouts(read(K.workouts, [])),
  lifts: validLifts(read(K.lifts, {})),
  back: validBack(read(K.back, {})),
  flag: read(K.flag, null),
  bodyweight: Number(read(K.bodyweight, 78)) || 78,
  weightLog: arr(read(K.weightLog, [])),
  settings: { ...DEFAULTS, skip: {}, ...pickSettings(read(K.settings, null) || read(OLD.settings, null)) },
  known: obj(read(K.known, {})),
  run: read(K.active, null),
  // Écran seulement
  day: dayKey(),
  editBack: false,
  draftBack: null,
  force: null,
  swaps: {},
  again: false,
  sheet: null
};

/** Une séance muscu restée ouverte dans l'ancienne version : on garde ce qui a été fait. */
(function adoptOldSession() {
  const r = read(OLD.active, null);
  if (!r || r.kind !== 'gym' || !arr(r.done).length) return;
  saveSession({
    kind: 'gym', type: 'WORK_GYM', place: 'gym', sets: r.done, sessionId: r.sessionId || uid('s'),
    durationMin: clamp(Math.round(((r.endedAt || Date.now()) - r.startedAt) / 60000) || 20, 1, 60)
  }, new Date(r.startedAt || Date.now()));
})();

export function persist() {
  S.workouts.sort((a, b) => new Date(b.date) - new Date(a.date));
  write(K.workouts, S.workouts);
  write(K.lifts, S.lifts);
  write(K.back, S.back);
  if (S.flag) write(K.flag, S.flag); else remove(K.flag);
  write(K.bodyweight, S.bodyweight);
  write(K.weightLog, S.weightLog);
  write(K.settings, S.settings);
  write(K.known, S.known);
  if (S.run) write(K.active, S.run); else remove(K.active);
}
persist();
if (!writeFailed) OLD.gone.forEach(remove);

let renderer = () => {};
export const setRenderer = (fn) => { renderer = fn; };
export function commit() { persist(); renderer(); }

export function addWorkout(fields, date = new Date()) {
  const w = { id: uid('w'), date: new Date(date).toISOString(), ...fields };
  S.workouts.unshift(w);
  return w;
}

/** Enregistre une séance et l'historique de charge par mouvement. */
export function saveSession(fields, date = new Date()) {
  const w = addWorkout(fields, date);
  for (const s of fields.sets || []) {
    if (s.alt || !s.exerciseId) continue;
    const list = (S.lifts[s.exerciseId] = arr(S.lifts[s.exerciseId]));
    list.unshift({ date: w.date, sessionId: fields.sessionId, set: s.setNum, weight: s.weight, reps: s.reps, feel: s.feel });
    list.length = Math.min(list.length, 300);
  }
  return w;
}

export function deleteWorkout(id) {
  const w = S.workouts.find((x) => x.id === id);
  if (!w) return;
  S.workouts = S.workouts.filter((x) => x.id !== id);
  // Sans ça, les charges d'une séance supprimée continueraient à guider la suite
  for (const k of Object.keys(S.lifts)) {
    S.lifts[k] = arr(S.lifts[k]).filter((r) => (w.sessionId ? r.sessionId !== w.sessionId : r.date !== w.date));
  }
}

export const dayWorkouts = (day) => S.workouts.filter((w) => dayKey(w.date) === day);
export const doneToday = () => dayWorkouts(S.day).filter((w) => familyOf(w) !== 'care' || kindOf(w) === 'relief' || w.planned);

export function exportData() {
  return {
    app: 'health-os', version: 12, exportedAt: new Date().toISOString(),
    workouts: S.workouts, lifts: S.lifts, back: S.back, flag: S.flag, bodyweight: S.bodyweight, weightLog: S.weightLog, settings: S.settings, known: S.known
  };
}

export function importData(data) {
  const list = Array.isArray(data) ? data : data?.workouts;
  if (!Array.isArray(list)) throw new Error('Unknown format');
  S.workouts = validWorkouts(list);
  if (!Array.isArray(data)) {
    S.lifts = validLifts(data.lifts);
    S.back = validBack(data.back);
    S.flag = data.flag && data.flag.since ? data.flag : null;
    if (Number(data.bodyweight)) S.bodyweight = clamp(Number(data.bodyweight), 35, 250);
    S.weightLog = arr(data.weightLog);
    S.settings = { ...S.settings, ...pickSettings(data.settings) };
    S.known = { ...S.known, ...obj(data.known) };
  }
  return S.workouts.length;
}

export function resetAll() {
  Object.assign(S, { workouts: [], lifts: {}, back: {}, flag: null, weightLog: [], known: {}, run: null, swaps: {}, force: null, again: false });
}
