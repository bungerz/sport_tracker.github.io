import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, walkDose, longWalk, strength, targetFor, history, rungOf, rowWatts, flareStep, pastFlares, today, mainOf, suspect, trialResult, newTrial, trialWeek, trialOver, care, fisher, walkDose as wd } from '../js/engine.js';
import { route, stones, DESTS, marksOf, markName, movesFor } from '../js/route.js';
import { TRACKS, MOVE_IDS, move, swapsFor, CARE, BREAKS } from '../js/moves.js';
import { clean, fromOld } from '../js/store.js';
import { hasGuide, guide, figOf } from '../js/guides.js';
import { frameAt, poseAt } from '../js/figures.js';
import { render, dayKey, addDays, fromKey } from '../js/lib.js';

const D = (n) => dayKey(addDays(new Date(2026, 2, 2, 12), n)); // D(0) = lundi 2 mars 2026
const at = (n) => new Date(`${D(n)}T18:00:00`).toISOString();
const DB = (o = {}) => ({ ...clean({ since: D(0) }), ...o });
const days = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [D(+k), { f }]));
const sets = (id, n, w, r, feel = 'ok') => Array.from({ length: n }, () => ({ id, w, r, feel }));
const lift = (n, s, x = {}) => ({ id: `s${n}`, date: at(n), kind: 'strength', min: 20, sets: s, ...x });
const go = (n, kind, min, x = {}) => ({ id: `${kind}${n}`, date: at(n), kind, min, ...x });

test('judge: one bad day only pauses, a pattern eases, "a bit" is compared with your usual', () => {
  assert.equal(judge(DB(), D(9)).state, 'go');
  assert.equal(judge(DB({ days: days({ 8: 2 }) }), D(9)).state, 'hold');
  assert.equal(judge(DB({ days: days({ 5: 2 }) }), D(9)).state, 'go');
  assert.equal(judge(DB({ days: days({ 5: 2, 8: 2 }) }), D(9)).state, 'ease');
  const week = { 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 0, 36: 0 };
  assert.equal(judge(DB({ days: days({ ...Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 2, 0])), ...week }) }), D(36)).state, 'hold');
  assert.equal(judge(DB({ days: days({ ...Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 2, 1])), ...week }) }), D(36)).state, 'go');
});

test('walking grows week by week, pauses, and eases', () => {
  const week = (w) => [0, 1, 3, 4].map((n) => go(w * 7 + n, 'walk', 15));
  assert.equal(walkDose(DB(), D(0)), 15);
  assert.equal(walkDose(DB({ log: week(0) }), D(7)), 18);
  assert.equal(walkDose(DB({ log: week(0).slice(0, 2) }), D(7)), 15);
  assert.equal(walkDose(DB({ log: week(0), days: days({ 5: 2 }) }), D(7)), 15);
  assert.equal(walkDose(DB({ log: week(0), days: days({ 3: 2, 5: 2 }) }), D(7)), 12);
});

test('walking every day never triggers a forced rest', () => {
  const log = [0, 1, 2, 3].map((n) => go(n, 'walk', 30));
  assert.equal(mainOf(DB({ log }), D(4), 'gym').kind, 'strength');
});

test('long weekend walk heads for the next marker, with a pack when it is time', () => {
  const log = [go(2, 'walk', 45), lift(1, [...sets('side_plank_knees', 1, 0, 30), ...sets('step_up', 2, 0, 10), ...sets('suitcase_carry', 1, 8, 30)])];
  const db = DB({ log });
  assert.equal(route(db).next.id, 'pack4');
  assert.deepEqual(longWalk(db, D(5)), { min: 45, kg: 2 });
  assert.equal(today(db, D(5)).items[0].long, true);
  assert.equal(today(db, D(3)).items[0].long, false);
});

test('week: two strength sessions, one endurance, never strength two days running', () => {
  const log = [];
  const kinds = [];
  for (let n = 0; n < 14; n++) {
    const it = today(DB({ log }), D(n), { place: 'gym' }).items.find((x) => x.id === 'main');
    kinds.push(it.type);
    if (it.type !== 'care') log.push(go(n, it.type, 20, { sets: [] }));
  }
  for (const w of [kinds.slice(0, 7), kinds.slice(7)]) {
    assert.equal(w.filter((k) => k === 'strength').length, 2, kinds.join());
    assert.equal(w.filter((k) => k === 'row').length, 1, kinds.join());
  }
  kinds.forEach((k, i) => assert.ok(!(k === 'strength' && kinds[i + 1] === 'strength')));
});

test('a missed week does not pile up', () => {
  const w = today(DB(), D(6)).items.find((x) => x.id === 'main');
  assert.equal(w.type, 'strength');
});

test('loads: up when every set is done, held after a bad day, one notch down in an easy week', () => {
  const t = (d, s = sets('leg_press', 3, 60, 12), x = {}) => { const db = DB({ log: [lift(5, s, x)], days: days(d) }); return targetFor(db, history(db), 'leg_press', judge(db, D(8)).state, D(8)); };
  assert.deepEqual([t({}).w, t({}).change], [65, 'up']);
  assert.deepEqual([t({ 7: 2 }).w, t({ 7: 2 }).change], [60, 'hold']);
  assert.deepEqual([t({ 6: 2, 7: 2 }).w, t({ 6: 2, 7: 2 }).change], [55, 'down']);
  assert.equal(t({ 6: 2, 7: 2 }, sets('leg_press', 3, 55, 10), { ease: true }).w, 55); // pas de double peine
  assert.equal(t({}, sets('leg_press', 3, 60, 12), { hurt: ['leg_press'] }).change, 'down');
  assert.equal(t({}, sets('leg_press', 3, 60, 12, 'hard')).change, 'down');
});

test('families climb after clean sessions and step down only when the move itself hurts twice', () => {
  const T = TRACKS.home.side;
  const s = (n, x) => lift(n, sets('side_plank_knees', 2, 0, 35), x);
  assert.equal(rungOf(history(DB({ log: [s(1), s(3), s(5)] })), T), 1);
  const h = (n) => lift(n, sets('side_plank', 1, 0, 15), { hurt: ['side_plank'] });
  assert.equal(rungOf(history(DB({ log: [s(1), s(3), s(5), h(7)] })), T), 1);
  assert.equal(rungOf(history(DB({ log: [s(1), s(3), s(5), h(7), h(9)] })), T), 0);
});

test('strength sessions fit the time, vary, and train the next markers', () => {
  for (const place of ['gym', 'home']) for (const minutes of [10, 20, 35]) {
    const p = strength(DB(), { day: D(1), minutes, place });
    assert.ok(p.items.length >= 2 && p.min <= minutes + 2, `${place} ${minutes}: ${p.min}`);
    assert.equal(new Set(p.items.map((i) => i.slot)).size, p.items.length);
  }
  const db = DB({ log: [go(0, 'walk', 45)], own: { side30: D(0), steps20: D(0) } });
  assert.equal(route(db).next.id, 'carry8');
  assert.ok(strength(db, { day: D(1), minutes: 20 }).items.some((i) => i.id === 'suitcase_carry'));
  // Le goblet squat maîtrisé reste au programme tant que le repère de squat n'est pas posé
  const gob = Array.from({ length: 7 }, (_, i) => lift(i * 3, sets('goblet_squat', 2, 6, 10)));
  assert.equal(rungOf(history(DB({ log: gob })), TRACKS.gym.squat), 2);
  const near = DB({ log: [go(0, 'walk', 45), ...gob], own: { side30: D(0), steps20: D(0), carry8: D(0), pack4: D(0) } });
  assert.equal(route(near).next.id, 'squat10');
  assert.ok(strength(near, { day: D(22) }).items.some((i) => i.id === 'goblet_squat'));
  const eased = strength(DB(), { day: D(1), minutes: 35, state: 'ease' });
  assert.ok(eased.items.every((i) => move(i.id).cost <= 1));
});

test('rower: +5 W after two clean sessions, softer when eased or painful', () => {
  const r = (n, watts, x = {}) => go(n, 'row', 18, { watts, ...x });
  assert.equal(rowWatts(DB(), D(9)), 80);
  assert.equal(rowWatts(DB({ log: [r(1, 80)] }), D(9)), 80);
  assert.equal(rowWatts(DB({ log: [r(1, 80), r(4, 80)] }), D(9)), 85);
  assert.equal(rowWatts(DB({ log: [r(1, 80), r(4, 80, { full: false })] }), D(9)), 80);
  assert.equal(rowWatts(DB({ log: [r(1, 80), r(4, 80, { hurt: ['rower'] })] }), D(9)), 70);
  assert.equal(rowWatts(DB({ log: [r(1, 100), r(4, 100)], days: days({ 7: 2, 8: 2 }) }), D(9)), 90);
});

test('flare: steps follow the answers, and the plan stays gentle', () => {
  const db = (d) => DB({ flare: { since: D(0) }, days: days({ 0: 2, ...d }) });
  assert.equal(flareStep(db({}), D(0)), 1);
  assert.equal(flareStep(db({ 1: 2 }), D(1)), 1);
  assert.equal(flareStep(db({ 1: 1 }), D(1)), 2);
  assert.equal(flareStep(db({ 1: 1, 2: 2 }), D(2)), 1);
  assert.equal(flareStep(db({ 1: 1, 2: 1 }), D(4)), 3);
  assert.equal(flareStep(db({ 1: 1, 2: 1, 3: 0 }), D(3)), 4);
  assert.equal(judge(DB({ flares: [{ from: D(0), to: D(4) }] }), D(6)).state, 'ease');
  assert.equal(judge(DB({ flares: [{ from: D(0), to: D(4) }] }), D(11)).state, 'go');
  const t = today(db({}), D(0));
  assert.equal(t.items[0].rounds, 3);
  assert.equal(t.items[1].name, 'relief');
  assert.deepEqual(pastFlares(DB({ flares: [{ from: D(0), to: D(4) }], days: days({ 20: 2, 21: 2, 23: 2, 40: 2 }) })), [4, 4]);
});

test('stones: proven by the log, refused if the back paid for it, or declared', () => {
  assert.ok(stones(DB({ log: [go(3, 'walk', 31)] })).walk30);
  assert.ok(!stones(DB({ log: [go(3, 'walk', 31)], days: days({ 4: 2 }) })).walk30);
  assert.ok(stones(DB({ log: [go(3, 'walk', 31)], days: days({ 4: 1 }) })).walk30);
  assert.equal(stones(DB({ own: { walk60: D(1) } })).walk60.own, true);
  assert.ok(stones(DB({ dest: 'desk', log: [0, 1, 2].map((n) => go(n, 'break', 1)) })).breaks3);
});

test('every destination has reachable, trainable, named markers', () => {
  const all = new Set([...Object.values(TRACKS.gym), ...Object.values(TRACKS.home)].flatMap((t) => t.moves));
  for (const dest of DESTS) {
    const ms = marksOf(DB({ dest }));
    assert.equal(new Set(ms.map((m) => m.id)).size, ms.length, dest);
    for (const m of ms) { assert.ok(markName(m)); for (const id of movesFor(m)) assert.ok(all.has(id)); }
    const home = marksOf(DB({ dest, set: { gym: false, rower: 'none' } }));
    assert.ok(home.length >= 4 && home.every((m) => !m.gym && !m.rower), dest);
  }
});

test('trials: random order, honest verdict', () => {
  assert.deepEqual(newTrial('row', D(0), 0.1).order, [true, false, false, true]);
  const t = newTrial('row', D(0), 0.1);
  assert.equal(trialWeek(t, D(8)).on, false);
  assert.equal(trialWeek(t, D(28)), null);
  assert.equal(trialOver(t, D(28)), false);
  assert.equal(trialOver(t, D(29)), true);
  const rows = [1, 3, 5, 22, 24, 26].map((n) => go(n, 'row', 18));
  const calm = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 0]));
  assert.equal(trialResult(DB({ log: rows, days: days(calm) }), t).verdict, 'no');
  assert.equal(trialResult(DB({ log: rows, days: days({ ...calm, 2: 1, 4: 2, 6: 1, 23: 1, 25: 2 }) }), t).verdict, 'yes');
  assert.equal(trialResult(DB({ log: [], days: {} }), t).verdict, 'short');
  assert.ok(Math.abs(fisher(3, 4, 1, 4) - 17 / 70) < 1e-9);
  // Semaine « sans » : le plan ne propose pas l'activité testée
  assert.notEqual(mainOf(DB({ trial: t, log: [lift(7, []), lift(9, [])] }), D(10), 'gym').kind, 'row');
});

test('every movement has a guide, texts in both languages, and a figure without broken numbers', () => {
  for (const id of MOVE_IDS) {
    assert.ok(hasGuide(id), id);
    const g = guide(id);
    assert.ok(g.plain && g.setup && g.steps.length >= 2 && g.mistakes.length, id);
    for (const x of [0, 0.2, 0.3, 0.5, 0.75]) assert.ok(!/NaN|undefined|Infinity/.test(render(frameAt(id, x))), `${id} ${x}`);
  }
  for (const [id] of [...CARE.floor, ...CARE.relief, ...BREAKS]) assert.ok(move(id));
  for (const id of ['goblet_squat', 'lat_pulldown']) assert.ok(swapsFor(id, 'gym').length);
});

test('figures survive a frame stamped just before they were attached', () => {
  for (const id of ['walk', 'pack_walk', 'suitcase_carry', 'rower', 'deadbug']) for (const x of [-0.001, -0.4, 0.999, 1]) {
    for (const p of Object.values(poseAt(figOf(id), x))) if (p) assert.ok(p.every(Number.isFinite), `${id} ${x}`);
  }
});

test('old data is converted without losing sessions, loads or ratings', () => {
  const d = fromOld({
    workouts: [
      { id: 4, date: at(1), type: 'SWIM', durationMin: 38, notes: 'crawl' },
      { id: 'a', date: at(2), kind: 'gym', type: 'WORK_GYM', durationMin: 35, sets: [{ exerciseId: 'leg_press', weight: 60, reps: 12, feel: 'ok' }, { exerciseId: 'x', alt: true, name: 'Autre', weight: 5, reps: 10 }] },
      { id: 'b', date: at(3), kind: 'row', type: 'CONCEPT2', durationMin: 20, watts: 95, cadence: 19, complete: true }, { date: 'nope' }, null
    ],
    lifts: { lat_pulldown: [{ date: at(2), weight: 40, reps: 10 }, { date: at(-9), weight: 35, reps: 10 }], leg_press: [{ date: at(2), weight: 60, reps: 12 }] },
    back: { [D(1)]: 2, [D(2)]: 4, [D(3)]: 7 }, bodyweight: 80, settings: { restSec: 90, rower: 'home', skip: { db_rdl: true } }, known: { rower: 3 }
  });
  assert.equal(d.log.length, 4);
  assert.deepEqual([d.days[D(1)].f, d.days[D(2)].f, d.days[D(3)].f, d.days[D(3)].p], [0, 1, 2, 7]);
  const H = history(d);
  assert.deepEqual([H.leg_press.length, H.lat_pulldown.length], [1, 2]);
  assert.deepEqual([d.set.rest, d.set.rower, d.bw, d.skip.db_rdl, d.known.rower], [90, 'home', 80, true, 3]);
  assert.equal(rowWatts(d, D(5)), 95);
});

test('broken data never breaks the app', () => {
  const d = clean({ log: [null, 3, { date: 'x' }, { date: at(1), kind: 'zzz', min: 'a', sets: [null, { r: 'b' }] }], days: { foo: 1, [D(1)]: { f: 9 }, [D(2)]: null }, dest: 'moon', set: { min: 3, rower: 4 }, trial: { kind: 'row' }, base: null });
  assert.equal(d.log.length, 1);
  assert.deepEqual([d.dest, d.set.min, d.set.rower, d.trial, Object.keys(d.days).length], ['mountain', 20, 'gym', null, 0]);
  for (let n = 0; n < 10; n++) today(d, D(n));
});
