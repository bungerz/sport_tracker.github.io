// Le programme suivi jour après jour, puis malmené.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stageOf, session } from '../js/engine.js';
import { route } from '../js/route.js';
import { move } from '../js/moves.js';
import { D, DB, follow, go, lift, sets } from './life.mjs';

const CORE = ['bird_dog', 'deadbug', 'glute_bridge'];
const GROUP = { legs: ['leg_press', 'goblet_squat'], hips: ['seated_leg_curl', 'hip_thrust', 'db_rdl'], pull: ['lat_pulldown', 'chest_supported_db_row'], push: ['incline_db_bench_press', 'db_bench_press'] };
const sessions = (out) => out.filter((o) => o.t.kind === 'session');
const week = (out, w) => sessions(out).filter((o) => Math.floor(o.n / 7) === w);
/** Ce qui doit être vrai chaque jour, quoi qu'il arrive. */
function rules(db, out, done = db.log.filter((w) => w.kind === 'strength').map((w) => w.date.slice(0, 10))) {
  for (const { key, t } of sessions(out)) {
    const p = t.plan, ids = p.items.map((i) => i.id);
    assert.ok(p.min <= 36, `${key} : ${p.min} min`);
    assert.ok(ids.length >= 9 && p.items.some((i) => i.part === 'end'), `${key} fin`);
    assert.ok(CORE.every((id) => ids.includes(id)) && ids.some((id) => id.startsWith('side_plank')), `${key} socle`);
    assert.equal(new Set(ids).size, ids.length, key);
    assert.ok(p.items.every((i) => i.r > 0 && i.sets > 0 && i.w >= 0 && Number.isFinite(i.w) && i.w <= (move(i.id).max || 0)), key);
  }
  for (let i = 1; i < done.length; i++) assert.ok((new Date(done[i]) - new Date(done[i - 1])) / 864e5 >= 2, `deux soirs de suite : ${done[i]}`);
}

test('January to summer: three evenings a week, fresh for the ski day, then core, then muscle', () => {
  const db = DB({ trip: { date: D(33) } }), out = follow(db, 260), kind = (n) => out[n].t.kind;
  rules(db, out);
  for (let w = 0; w < 37; w++) assert.equal(week(out, w).length, w === 4 ? 2 : 3, `semaine ${w}`);
  assert.deepEqual([kind(31), kind(32), kind(33), kind(34)], ['fresh', 'fresh', 'ski', 'after']);
  assert.ok(week(out, 4).every((o) => o.t.plan.items.filter((i) => i.part === 'work').every((i) => i.sets === 1)));
  // Volume aux étapes tronc et muscle, une fois les premières semaines passées
  for (let w = 6; w < 37; w++) for (const [g, ids] of Object.entries(GROUP)) {
    const n = week(out, w).flatMap((o) => o.t.plan.items).filter((i) => ids.includes(i.id)).reduce((a, i) => a + i.sets, 0);
    assert.ok(n >= 9, `semaine ${w}, ${g} : ${n} séries`);
  }
  // Le soulevé de terre attend quatre semaines après le ski
  assert.ok(sessions(out).filter((o) => o.t.plan.items.some((i) => i.id === 'db_rdl')).every((o) => o.n >= 33 + 28));
  assert.ok(sessions(out).some((o) => o.t.plan.items.some((i) => i.id === 'db_rdl')));
  const stages = [...new Set(out.map((o) => o.t.stage))], first = (s) => out.find((o) => o.t.stage === s).key;
  assert.deepEqual(stages, ['ski', 'core', 'muscle']);
  assert.ok(first('muscle') >= '2027-03-22' && first('muscle') <= '2027-04-20', first('muscle'));
  assert.deepEqual(route(db).marks.filter((m) => !m.got).map((m) => m.id), []);
});

test('muscle stage, every set at its longest: still 36 minutes, with arms and carry', () => {
  for (const letter of ['A', 'B']) {
    const log = Array.from({ length: 37 }, (_, i) => lift(2 * i)), top = ['leg_press', 'seated_leg_curl', 'incline_db_bench_press', 'chest_supported_db_row', 'goblet_squat', 'lat_pulldown', 'db_rdl', 'db_bench_press', 'db_lateral_raise', 'db_curl', 'suitcase_carry', 'side_plank', 'bird_dog', 'deadbug', 'glute_bridge'];
    log[36] = lift(72, top.flatMap((id) => (move(id).part === 'work' ? sets(id, 3, id === 'leg_press' ? 100 : 20, move(id).reps[1] - 1, 'hard') : sets(id, 3, 20, move(id).reps[1]))), { plan: letter === 'A' ? 'B' : 'A' });
    const p = session(DB({ log }), D(74)), work = p.items.filter((i) => i.part === 'work'), end = p.items.filter((i) => i.part === 'end');
    assert.deepEqual([p.letter, p.stage], [letter, 'muscle']);
    assert.ok(work.every((i) => i.r === move(i.id).reps[1] && i.sets === 3), JSON.stringify(work.map((i) => [i.id, i.sets, i.r])));
    assert.ok(p.min <= 36, `${letter} : ${p.min} min`);
    assert.deepEqual(end.map((i) => i.id), letter === 'A' ? ['suitcase_carry'] : ['db_lateral_raise', 'db_curl']);
    assert.ok(end.every((i) => i.sets >= 1));
    assert.deepEqual(work.filter((i) => i.warm).map((i) => i.id), [letter === 'A' ? 'leg_press' : 'db_rdl']);
  }
});

test('the ski stage keeps its own exercises, sets and rests', () => {
  const db = DB({ trip: { date: D(33) } }), of = (n) => session(db, D(n)).items.filter((i) => i.part !== 'core').map((i) => [i.id, i.sets, i.rest, i.pair]);
  assert.deepEqual(of(0), [['leg_press', 2, 60], ['lat_pulldown', 2, 60], ['incline_db_bench_press', 2, 60], ['seated_leg_curl', 2, 60], ['incline_walk', 1, 60], ['one_leg_stand', 1, 60]].map((x) => [...x, undefined]));
  db.log.push(lift(0, [], { plan: 'A' }));
  assert.deepEqual(of(2).map((x) => x[0]), ['goblet_squat', 'chest_supported_db_row', 'seated_db_ohp', 'hip_thrust', 'incline_walk', 'one_leg_stand']);
});

test('without a ski trip, the trail still leads to the last stone', () => {
  const db = DB(), out = follow(db, 300);
  rules(db, out);
  assert.equal(out[0].t.stage, 'core');
  assert.ok(week(out, 0).every((o) => o.t.plan.items.every((i) => i.sets <= 2)));
  assert.equal(route(db).next, null);
});

test('one session a week: no pile-up, loads never jump, the programme waits', () => {
  const db = DB({ trip: { date: D(33) } }), out = follow(db, 180, { miss: (n) => n % 7 !== 3 });
  rules(db, out);
  assert.equal(db.log.filter((w) => w.kind === 'strength').length, 25);
  assert.equal(stageOf(db, D(180)), 'core');
});

test('three missed weeks: lighter restart, same trail', () => {
  const db = DB(), out = follow(db, 60, { miss: (n) => n >= 21 && n < 42 }), press = (n) => sessions(out).filter((o) => o.n >= n).flatMap((o) => o.t.plan.items).find((i) => i.id === 'leg_press').w;
  rules(db, out);
  assert.ok(press(42) < press(18), `${press(18)} > ${press(42)}`);
  assert.equal(out[42].t.kind, 'session');
});

test('a back that is often noticeable: training goes on, and still progresses', () => {
  const db = DB(), out = follow(db, 120, { back: (n) => (n % 2 ? 1 : 0) });
  rules(db, out);
  assert.equal(sessions(out).length, 52);
  assert.ok(route(db).laid >= 6, `${route(db).laid} pierres`);
});

test('a back that stops the person every week: nothing climbs, nothing heavy, the base stays', () => {
  const db = DB(), out = follow(db, 90, { back: (n) => (n % 3 === 0 ? 2 : 1) }), late = sessions(out).slice(-6);
  rules(db, out);
  assert.ok(late.every((o) => o.t.plan.items.every((i) => i.sets <= 2 && move(i.id).cost <= 1)));
});

test('flare in the ski week, then back a notch lower; the outing can move or be cancelled', () => {
  const db = DB({ trip: { date: D(33) } });
  follow(db, 29);
  db.flare = { since: D(29) };
  const out = follow(db, 3, { from: 29, back: (n) => (n === 29 ? 2 : 1) });
  assert.ok(out.every((o) => o.t.kind === 'flare'));
  db.flares.push({ from: D(29), to: D(32) });
  db.flare = null;
  db.trip = { date: D(47) }; // reportée de deux semaines
  const more = follow(db, 20, { from: 32 });
  rules(db, more);
  assert.equal(more[0].t.stage, 'ski');
  assert.equal(sessions(more)[0].t.plan.state, 'ease');
  assert.equal(more.find((o) => o.n === 47).t.kind, 'ski');
  const off = DB({ trip: { date: D(33) } });
  follow(off, 20);
  off.trip.done = true;
  assert.equal(stageOf(off, D(20)), 'core');
  assert.ok(!route(off).marks.some((m) => m.dim === 'ski'));
});

test('rowing already in the log never comes back in the programme', () => {
  const db = DB({ log: [go(-3, 'row', 20, { watts: 90 })] });
  assert.ok(sessions(follow(db, 60)).every((o) => o.t.plan.items.every((i) => i.id !== 'rower')));
});
