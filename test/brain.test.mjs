import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneOf, verdictOf, buildLog, rungOf, targetFor, rowLevel, compose, insights, morningVerdict, afterSet, careItems } from '../js/brain.js';
import { TRACKS, move, swapsFor, MOVE_IDS } from '../js/moves.js';

const day = (n) => `2026-03-${String(n).padStart(2, '0')}`;
const at = (n) => new Date(2026, 2, n, 18).toISOString();
const sets = (id, n, weight, reps, feel = 'ok') => Array.from({ length: n }, () => ({ exerciseId: id, weight, reps, feel }));
const gym = (n, s, extra = {}) => ({ id: 'w' + n + Math.random(), type: 'WORK_GYM', kind: 'gym', date: at(n), sets: s, place: 'gym', ...extra });
const row = (n, watts, level, extra = {}) => ({ id: 'r' + n, type: 'CONCEPT2', kind: 'row', date: at(n), watts, level, ...extra });
const DB = (o = {}) => ({ workouts: [], lifts: {}, back: {}, bodyweight: 78, settings: { restSec: 60, rower: 'both' }, ...o });
const back = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [day(k), v]));

test('zones', () => {
  assert.equal(zoneOf({}, day(2)), null);
  assert.equal(zoneOf(back({ 2: 2 }), day(2)), 'green');
  assert.equal(zoneOf(back({ 1: 1, 2: 3 }), day(2)), 'amber');
  assert.equal(zoneOf(back({ 2: 4 }), day(2)), 'amber');
  assert.equal(zoneOf(back({ 2: 6 }), day(2)), 'red');
});

test('verdict: next morning, or the one after if no training between', () => {
  const w = [gym(5, sets('leg_press', 3, 60, 10))];
  assert.equal(verdictOf(DB({ workouts: w, back: back({ 5: 2, 6: 4 }) }), day(5)), 'bad');
  assert.equal(verdictOf(DB({ workouts: w, back: back({ 5: 2, 6: 3 }) }), day(5)), 'ok');
  assert.equal(verdictOf(DB({ workouts: w, back: back({ 5: 2, 7: 5 }) }), day(5)), 'bad');
  assert.equal(verdictOf(DB({ workouts: [...w, gym(6, [])], back: back({ 5: 2, 7: 5 }) }), day(5)), null);
  assert.equal(verdictOf(DB({ workouts: w, back: back({ 5: 0, 6: 2 }) }), day(5)), 'ok');
});

test('load goes up only when every set is done AND the back was quiet', () => {
  const w = [gym(5, sets('leg_press', 3, 60, 12))];
  const t = (b) => { const db = DB({ workouts: w, back: back(b) }); return targetFor(db, buildLog(db), 'leg_press', 'green', day(8)); };
  assert.deepEqual([t({ 5: 2, 6: 2 }).weight, t({ 5: 2, 6: 2 }).change], [65, 'up']);
  assert.deepEqual([t({ 5: 2 }).weight, t({ 5: 2 }).change], [60, 'hold']);
  assert.deepEqual([t({ 5: 2, 6: 5 }).weight, t({ 5: 2, 6: 5 }).change], [55, 'down']);
});

test('only likely causes step down after a flare', () => {
  const w = [gym(5, [...sets('goblet_squat', 3, 10, 12), ...sets('lat_pulldown', 3, 35, 12)])];
  const db = DB({ workouts: w, back: back({ 5: 1, 6: 5 }) });
  const log = buildLog(db);
  assert.equal(targetFor(db, log, 'goblet_squat', 'green', day(9)).change, 'down');
  assert.equal(targetFor(db, log, 'lat_pulldown', 'green', day(9)).change, 'hold');
  assert.deepEqual(morningVerdict(db, day(6)).suspects, [move('goblet_squat').name]);
});

test('long break and pain stop both lighten the load', () => {
  let db = DB({ workouts: [gym(1, sets('leg_press', 3, 100, 12))], back: back({ 1: 1, 2: 1 }) });
  assert.equal(targetFor(db, buildLog(db), 'leg_press', 'green', day(28)).weight, 90);
  db = DB({ workouts: [gym(1, sets('leg_press', 1, 100, 12), { hurt: ['leg_press'] })], back: back({ 1: 1, 2: 1 }) });
  assert.equal(targetFor(db, buildLog(db), 'leg_press', 'green', day(4)).change, 'down');
});

test('legacy lifts without workout sets still drive the load', () => {
  const db = DB({ lifts: { leg_press: [{ date: at(3), weight: 80, reps: 11, set: 2 }, { date: at(3), weight: 80, reps: 10, set: 1 }] } });
  const t = targetFor(db, buildLog(db), 'leg_press', 'green', day(5));
  assert.deepEqual([t.weight, t.reps], [80, 11]);
});

test('ladder: climbs after clean sessions, drops after two flares', () => {
  const idx = (id) => TRACKS.gym.squat.moves.indexOf(id);
  const ws = [1, 4, 7, 10].map((n) => gym(n, sets('leg_press', 3, 60, 11)));
  const ok = back({ 1: 1, 2: 1, 4: 1, 5: 1, 7: 1, 8: 1, 10: 1, 11: 1 });
  assert.equal(rungOf(buildLog(DB({ workouts: ws, back: ok })), 'gym', 'squat'), idx('goblet_squat'));
  assert.equal(rungOf(buildLog(DB({ workouts: ws })), 'gym', 'squat'), idx('leg_press'));
  const bad = back({ 1: 1, 2: 5, 4: 1, 5: 5 });
  assert.equal(rungOf(buildLog(DB({ workouts: ws.slice(0, 2), back: bad })), 'gym', 'squat'), idx('sit_to_stand'));
});

test('rower level: two clean rows up, one flare down', () => {
  const lv = (ws, b) => { const db = DB({ workouts: ws, back: back(b) }); return rowLevel(db, buildLog(db)); };
  assert.equal(lv([], {}), 1);
  assert.equal(lv([row(1, 85, 1), row(4, 85, 1)], { 1: 1, 2: 1, 4: 1, 5: 1 }), 2);
  assert.equal(lv([row(1, 85, 1)], { 1: 1, 2: 4 }), 0);
  assert.equal(lv([row(1, 60, 1), row(4, 60, 1)], { 1: 1, 2: 1, 4: 1, 5: 1 }), 1);
});

test('compose: always fits the time, never empty, respects zones', () => {
  for (const place of ['gym', 'home']) for (const minutes of [10, 20, 35]) for (const s of [0, 4, 7]) {
    const p = compose(DB({ back: back({ 5: s }) }), { day: day(5), minutes, place, force: s === 7 ? 'gym' : null });
    assert.ok(p.items.length || p.row, `${place} ${minutes} ${s}`);
    if (s === 7) assert.equal(p.kind, 'relief');
    else assert.ok(p.minutes <= minutes, `${place} ${minutes}: ${p.minutes}`);
    if (s === 4) assert.ok(p.items.every((i) => move(i.id).cost <= 1));
  }
  assert.equal(compose(DB(), { day: day(5), minutes: 20, place: 'gym' }), null);
});

test('compose: 10-minute days rotate families', () => {
  const db = DB({ settings: { restSec: 60, rower: 'none' } });
  const seen = new Set();
  for (const n of [1, 3, 5, 7, 9]) {
    db.back[day(n)] = 1; db.back[day(n + 1)] = 1;
    const p = compose(db, { day: day(n), minutes: 10, place: 'gym' });
    assert.equal(p.kind, 'gym');
    p.items.forEach((i) => seen.add(i.slot));
    db.workouts.push(gym(n, p.items.flatMap((i) => sets(i.id, i.sets, i.weight, i.reps))));
  }
  assert.equal(seen.size, 6);
});

test('kind: strength → row → …, rest after three days, care after a flare', () => {
  const kind = (ws, b, n, extra) => compose(DB({ workouts: ws, back: back(b), ...extra }), { day: day(n), minutes: 20, place: 'gym' }).kind;
  const g = (n) => gym(n, sets('lat_pulldown', 2, 35, 10));
  assert.equal(kind([], { 5: 1 }, 5), 'gym');
  assert.equal(kind([g(4)], { 4: 1, 5: 1 }, 5), 'row');
  assert.equal(kind([g(4)], { 4: 1, 5: 1 }, 5, { settings: { rower: 'none' } }), 'care');
  assert.equal(kind([g(2), g(3), g(4)], { 5: 1 }, 5), 'care');
  assert.equal(kind([g(4)], { 4: 1, 5: 4 }, 5), 'care');
});

test('unavailable moves are never proposed', () => {
  const db = DB({ back: back({ 5: 1 }), settings: { restSec: 60, rower: 'none', skip: { leg_press: true, lat_pulldown: true } } });
  const ids = compose(db, { day: day(5), minutes: 35, place: 'gym' }).items.map((i) => i.id);
  assert.ok(!ids.includes('leg_press') && !ids.includes('lat_pulldown') && ids.includes('sit_to_stand') && ids.includes('chest_supported_db_row'));
});

test('insights stay silent without data, then find the watt threshold', () => {
  assert.equal(insights(DB()).findings.length, 0);
  const ws = [], b = {};
  [[1, 90, 0], [3, 92, 0], [5, 95, 0], [7, 112, 1], [9, 115, 1], [11, 118, 1]].forEach(([n, w, bad]) => { ws.push(row(n, w, 1)); b[n] = 1; b[n + 1] = bad ? 4 : 1; });
  const r = insights(DB({ workouts: ws, back: back(b) }), day(13));
  assert.match(r.findings[0].text, /112 W/);
  assert.match(r.findings[0].text, /3 (fois sur|times out of) 3/);
});

test('between sets the load never goes up', () => {
  assert.equal(afterSet('leg_press', { weight: 60, reps: 10, feel: 'easy' }).weight, 60);
  assert.equal(afterSet('leg_press', { weight: 60, reps: 10, feel: 'hard' }).weight, 55);
});

test('every ladder move exists and can be swapped at home or gym', () => {
  for (const p of ['gym', 'home']) for (const t of Object.values(TRACKS[p])) for (const id of t.moves) {
    assert.ok(MOVE_IDS.includes(id), id);
    if (p === 'home') assert.equal(move(id).place, 'any');
  }
  assert.ok(swapsFor('leg_press', 'gym').includes('sit_to_stand'));
});

test('verdict: slightly worse is not quiet, entering red is always bad', () => {
  const v = (a, b) => verdictOf(DB({ workouts: [gym(5, [])], back: back({ 5: a, 6: b }) }), day(5));
  assert.deepEqual([v(4, 5), v(5, 6), v(2, 3), v(5, 4), v(7, 7)], ['meh', 'bad', 'ok', 'ok', 'ok']);
  const db = DB({ workouts: [gym(5, sets('leg_press', 3, 60, 12))], back: back({ 5: 4, 6: 5 }) });
  assert.equal(targetFor(db, buildLog(db), 'leg_press', 'green', day(9)).weight, 60);
});

test('lighter is never heavier, even below the usual minimum', () => {
  const db = DB({ workouts: [gym(5, sets('leg_press', 1, 10, 5), { hurt: ['leg_press'] })], back: back({ 5: 1, 6: 1 }) });
  assert.ok(targetFor(db, buildLog(db), 'leg_press', 'green', day(9)).weight <= 10);
  const a = afterSet('leg_press', { weight: 10, reps: 5, feel: 'hard' });
  assert.ok(a.weight <= 10 && a.reps <= 5);
});

test('one swap to a harder move does not skip the ladder', () => {
  const at0 = (b, feel) => rungOf(buildLog(DB({ workouts: [gym(5, sets('db_rdl', 3, 8, 8, feel))], back: back(b) })), 'gym', 'hinge');
  assert.equal(at0({}, 'ok'), 1);
  assert.equal(at0({ 5: 1, 6: 1 }, 'hard'), 1);
  assert.equal(at0({ 5: 1, 6: 1 }, 'ok'), 2);
});

test('a care move that hurt is left out for two weeks', () => {
  const db = DB({ workouts: [{ id: 'c', type: 'CORE_SHIELD', kind: 'floor', date: at(5), sets: [], hurt: ['bird_dog'] }] });
  const ids = (n) => careItems('floor', buildLog(db), day(n)).map((i) => i.id);
  assert.ok(!ids(6).includes('bird_dog') && ids(6).includes('breathing_360') && ids(25).includes('bird_dog'));
});
