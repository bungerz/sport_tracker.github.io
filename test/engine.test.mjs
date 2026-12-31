import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, targetFor, history, isOut, sideRung, session, short, stand, due, today, stageOf, skiPrep, nextSession, letterOf, flareStep, pastFlares, protein, weekStats, longWalk, nextStep } from '../js/engine.js';
import { anchorLoads, route, stones, marksOf, markName, markShort, movesFor } from '../js/route.js';
import { MOVE_IDS, move, insteadOf, SIDE, PARTS, KIND_IDS, kindName, RACK, snap } from '../js/moves.js';
import { clean, fromOld } from '../js/store.js';
import { hasGuide, guide, figOf } from '../js/guides.js';
import { frameAt, poseAt } from '../js/figures.js';
import { render } from '../js/lib.js';
import { D, at, DB, days, sets, lift, go } from './life.mjs';

test('judge: one bad day only pauses, a pattern eases, "a bit" is compared with your usual', () => {
  assert.equal(judge(DB(), D(9)).state, 'go');
  assert.equal(judge(DB({ days: days({ 8: 2 }) }), D(9)).state, 'hold');
  assert.equal(judge(DB({ days: days({ 5: 2 }) }), D(9)).state, 'go');
  assert.equal(judge(DB({ days: days({ 5: 2, 8: 2 }) }), D(9)).state, 'ease');
  const week = { 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 0, 36: 0 };
  assert.equal(judge(DB({ days: days({ ...Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 2, 0])), ...week }) }), D(36)).state, 'hold');
  assert.equal(judge(DB({ days: days({ ...Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 2, 1])), ...week }) }), D(36)).state, 'go');
});

test('loads: up when every set is done, held after a bad day, one notch down in an easy week', () => {
  const t = (d, s = sets('leg_press', 3, 60, 12), x = {}) => { const db = DB({ log: [lift(5, s, x)], days: days(d) }); return targetFor(db, history(db), 'leg_press', judge(db, D(8)).state, D(8)); };
  assert.deepEqual([t({}).w, t({}).change], [65, 'up']);
  assert.deepEqual([t({ 7: 2 }).w, t({ 7: 2 }).change], [60, 'hold']);
  assert.deepEqual([t({ 6: 2, 7: 2 }).w, t({ 6: 2, 7: 2 }).change], [55, 'down']);
  assert.equal(t({ 6: 2, 7: 2 }, sets('leg_press', 3, 55, 10), { ease: true }).w, 55); // pas de double peine
  assert.equal(t({}, sets('leg_press', 3, 60, 12), { hurt: ['leg_press'] }).change, 'down');
  assert.equal(t({}, sets('leg_press', 3, 60, 12, 'hard')).change, 'down');
  assert.deepEqual([t({}, sets('leg_press', 3, 60, 10, 'easy')).w, t({ 7: 2 }, sets('leg_press', 3, 60, 10, 'easy')).w], [65, 60]);
});

test('muscle stage: hard sets count as good sets, only the reps decide', () => {
  const next = (log, state = 'go', id = 'leg_press') => { const db = DB({ log }), t = targetFor(db, history(db), id, state, D(20), true); return [t.w, t.r, t.change]; };
  const s = (n, w, r, feel = 'hard') => lift(n, sets('leg_press', 3, w, r, feel));
  assert.deepEqual(next([s(10, 80, 10)]), [80, 11, 'reps']); // dur mais réussi : on continue
  assert.deepEqual(next([s(10, 80, 12)]), [85, 10, 'up']);
  assert.deepEqual(next([s(10, 80, 11)], 'hold'), [80, 11, 'hold']);
  assert.deepEqual(next([s(10, 80, 9)]), [80, 10, 'hold']); // raté de peu : même charge
  assert.deepEqual(next([s(7, 80, 9), s(10, 80, 9)]), [75, 10, 'down']);
  assert.deepEqual(next([s(10, 80, 6)]), [75, 10, 'down']);
  assert.deepEqual(next([s(5, 80, 11), s(7, 80, 11), s(10, 80, 11)]), [75, 12, 'down']);
  assert.deepEqual(next([s(5, 80, 10), s(7, 80, 11), s(10, 80, 11)]), [80, 12, 'reps']);
  assert.equal(next([s(10, 80, 12)], 'ease')[2], 'down');
  assert.deepEqual(next([lift(10, sets('suitcase_carry', 2, 20, 30, 'hard'))], 'go', 'suitcase_carry'), [20, 35, 'reps']);
});

test('dumbbells: the load follows the rack, odd loads included, and the jump never throws you straight back down', () => {
  const at = (id, w, r, feel = 'hard') => { const db = DB({ log: [lift(10, sets(id, 3, w, r, feel))] }); return targetFor(db, history(db), id, 'go', D(14), true); };
  for (const id of MOVE_IDS.map(move).filter((m) => m.db && !m.timed).map((m) => m.id)) {
    const m = move(id), hi = m.reps[1];
    // Dès la charge de départ (75 kg), et sans sauter un haltère. Plus bas, un kilo pèse trop : aucune fourchette n'y suffit
    for (const w of RACK.filter((x) => x >= snap(m, 75 * m.start) && x < m.max)) {
      const t = at(id, w, hi), real = Math.floor(((w * (1 + hi / 30)) / t.w - 1) * 30); // Epley
      assert.deepEqual([t.w, t.change], [RACK[RACK.indexOf(w) + 1], 'up'], `${id} ${w}`);
      assert.notEqual(at(id, t.w, real).change, 'down', `${id} ${w} > ${t.w} : ${real} répétitions`);
    }
  }
  assert.deepEqual([[13, 15], [13, 5], [12, 5], [9, 15]].map(([w, r]) => at('seated_db_ohp', w, r).w), [14, 12, 10, 10]);
  assert.deepEqual([[13, 15], [13, 5]].map(([w, r]) => at('goblet_squat', w, r).w), [14, 12]);
  assert.deepEqual([7, 8, 9, 10].map((w) => at('suitcase_carry', w, 40).w), [8, 9, 10, 12]);
  // Une série corrigée à 8 sur 12 ne fait pas monter la charge
  assert.deepEqual([at('leg_press', 100, 12).w, at('leg_press', 100, 8).w], [105, 100]);
});

test('easy stages: a wide range climbs two reps at a time, one in the muscle stage', () => {
  const at = (hard, r) => { const db = DB({ log: [lift(1, sets('goblet_squat', 2, 10, r))] }); return targetFor(db, history(db), 'goblet_squat', 'go', D(3), hard).r; };
  assert.deepEqual([at(false, 8), at(false, 12), at(true, 8), at(true, 14)], [10, 14, 9, 15]);
  assert.equal(at(false, 14), 8); // haltère suivant
});

test('a pair alternates; when one drops out, the other finishes alone', () => {
  const items = [{ id: 'leg_press', sets: 2, rest: 90 }, { id: 'incline_db_bench_press', sets: 3, rest: 45, pair: 'x' }, { id: 'chest_supported_db_row', sets: 3, rest: 45, pair: 'x' }, { id: 'suitcase_carry', sets: 1, rest: 60 }];
  const run = (offAt = {}) => { // offAt : { 'i.set': i } le geste i sort au moment de cette série
    const out = [], off = new Set();
    for (let at = { i: 0, set: 1 }; at;) {
      const k = `${at.i}.${at.set}`;
      if (k in offAt) off.add(offAt[k]); else out.push(k);
      assert.ok(out.length < 20);
      at = nextStep(items, at.i, at.set, (j) => off.has(j));
      if (at) out.push(`(${at.rest})`);
    }
    return out.join(' ');
  };
  assert.equal(run(), '0.1 (90) 0.2 (60) 1.1 (45) 2.1 (45) 1.2 (45) 2.2 (45) 1.3 (45) 2.3 (60) 3.1');
  assert.equal(run({ 1.1: 1 }), '0.1 (90) 0.2 (60) (45) 2.1 (60) 2.2 (60) 2.3 (60) 3.1');
  assert.equal(run({ 2.1: 2 }), '0.1 (90) 0.2 (60) 1.1 (45) (45) 1.2 (60) 1.3 (60) 3.1');
  assert.equal(run({ 1.2: 1 }), '0.1 (90) 0.2 (60) 1.1 (45) 2.1 (45) (45) 2.2 (60) 2.3 (60) 3.1');
  assert.equal(run({ 2.3: 2 }), '0.1 (90) 0.2 (60) 1.1 (45) 2.1 (45) 1.2 (45) 2.2 (45) 1.3 (45) (60) 3.1');
  // Un geste écarté sans remplaçant libre : plus de paire
  const db = DB({ skip: { chest_supported_db_row: true, lat_pulldown: true, prone_w: true } }), press = session(db, D(0)).items.find((i) => i.id === 'incline_db_bench_press');
  assert.deepEqual([press.pair, press.rest], [undefined, 60]);
});

test('the long walk: grows when done, holds after a missed or bad week, short before the ski, restarts after a break', () => {
  const trip = { date: D(33) }, w = (n, min, kind = 'walk') => go(n, kind, min), min = (db, n) => longWalk({ day: D(n), ...db }, D(n)).min;
  const four = [w(5, 30), w(12, 40), w(19, 50)];
  assert.deepEqual([5, 12, 19, 26, 40].map((n) => min(DB({ trip, log: four }), n)), [30, 40, 50, 30, 45]);
  assert.deepEqual([5, 12, 19, 26].map((n) => min(DB({ trip: { date: D(40) }, log: four }), n)), [30, 40, 50, 60]);
  assert.deepEqual([12, 19, 26].map((n) => min(DB({ log: four }), n)), [40, 45, 45]); // sans ski : 45
  // Sortie en semaine : la semaine du ski reste légère, du lundi au vendredi
  for (const k of [28, 29, 30, 31, 32]) for (const n of [26, 28, k]) assert.equal(min(DB({ trip: { date: D(k) }, log: four }), n), 30, `ski ${D(k)}, le ${D(n)}`);
  assert.equal(min(DB({ trip, log: [w(5, 30)] }), 19), 40); // semaine sautée
  assert.equal(min(DB({ trip, log: [w(5, 20)] }), 12), 30); // trop courte
  assert.equal(min(DB({ trip, log: [w(5, 30)], days: days({ 5: 2, 6: 2 }) }), 12), 30);
  assert.equal(min(DB({ log: [w(5, 30)] }), 5 + 28), 30); // trois semaines sans elle
  assert.equal(min(DB({ log: four, flares: [{ from: D(15), to: D(17) }] }), 26), 30);
  assert.equal(longWalk(DB({ log: [w(2, 120, 'hike')] }), D(5)).done, true);
  // La séance due passe devant ; le lendemain, la marche
  const db = DB({ train: [0, 2, 5], log: [lift(0), lift(2)] });
  assert.equal(today(db, D(5)).kind, 'session');
  db.log.push(lift(5));
  assert.deepEqual([today(db, D(6)).long, today(db, D(6)).walk], [true, 30]);
  db.log.push(w(6, 31));
  assert.deepEqual([today(db, D(6)).long, today(db, D(6)).walk], [false, 15]);
});

test('treadmill: two more minutes up to twelve, then half a point of slope', () => {
  const next = (w, r, feel) => { const db = DB({ log: [lift(1, sets('incline_walk', 1, w, r, feel))] }), t = targetFor(db, history(db), 'incline_walk', 'go', D(3)); return [t.w, t.r]; };
  assert.deepEqual([next(4, 480, 'ok'), next(4, 720, 'ok'), next(6, 720, 'hard'), next(12, 720, 'ok')], [[4, 600], [4.5, 720], [5.5, 720], [12, 720]]);
});

test('side plank: on the feet after three clean sessions, back to the knees only when it hurts twice', () => {
  const s = (n) => lift(n, sets('side_plank_knees', 1, 0, 35)), h = (n) => lift(n, sets('side_plank', 1, 0, 15), { hurt: ['side_plank'] }), rung = (...log) => sideRung(history(DB({ log })));
  assert.equal(rung(), SIDE[0]);
  assert.equal(rung(s(1), s(3), s(5)), SIDE[1]);
  assert.equal(rung(s(1), s(3), s(5), h(7)), SIDE[1]);
  assert.equal(rung(s(1), s(3), s(5), h(7), h(9)), SIDE[0]);
});

test('a move that hurts twice in a row is replaced for six weeks, by the app itself', () => {
  const once = DB({ log: [lift(1, [], { hurt: ['leg_press'], plan: 'B' })] }), twice = DB({ log: [lift(1, [], { hurt: ['leg_press'] }), lift(5, [], { hurt: ['leg_press'], plan: 'B' })] });
  const ids = (db, n) => session(db, D(n)).items.map((i) => i.id);
  assert.ok(ids(once, 7).includes('leg_press'));
  assert.ok(!ids(twice, 9).includes('leg_press') && ids(twice, 9).includes('goblet_squat'));
  assert.equal(isOut(history(twice), {}, 'leg_press', D(5 + 42)), false);
  // Machine prise : un remplaçant déjà absent de la séance, ou rien
  assert.equal(stand(DB(), D(0), 'leg_press', ['leg_press']).id, 'goblet_squat');
  assert.equal(stand(DB(), D(0), 'seated_leg_curl', ['seated_leg_curl', 'hip_thrust']), null);
});

test('the back base always keeps a side plank: the knee version stands in while the other is out', () => {
  const s = (n) => lift(n, sets('side_plank_knees', 1, 0, 35)), h = (n) => lift(n, [], { hurt: ['side_plank'] }), ids = (db, n) => session(db, D(n)).items.map((i) => i.id);
  const hurt = [s(1), s(3), s(5), h(7), h(9), s(11), s(13), s(15)];
  assert.equal(sideRung(history(DB({ log: hurt }))), 'side_plank'); // l'échelle remonte, mais le geste reste sorti
  assert.ok(ids(DB({ log: hurt }), 17).includes('side_plank_knees'));
  assert.ok(ids(DB({ log: hurt.slice(0, 3), skip: { side_plank: true } }), 7).includes('side_plank_knees'));
});

test('muscle stage: a bodyweight stand-in progresses on hard sets too', () => {
  const next = (r) => { const db = DB({ log: [lift(1, sets('incline_pushup', 3, 0, r, 'hard'))] }), t = targetFor(db, history(db), 'incline_pushup', 'go', D(3), true); return [t.w, t.r]; };
  assert.deepEqual([next(11), next(12), next(4)], [[0, 12], [0, 12], [0, 6]]);
});

test('every session: back base first, four muscle moves, A and B alternate', () => {
  const db = DB();
  const a = session(db, D(0));
  assert.equal(a.letter, 'A');
  assert.deepEqual(a.items.slice(0, 4).map((i) => i.id), ['bird_dog', 'side_plank_knees', 'deadbug', 'glute_bridge']);
  assert.equal(a.items.filter((i) => i.part === 'work').length, 4);
  db.log.push(lift(0, [], { plan: 'A' }));
  assert.equal(letterOf(db, D(2)), 'B');
  assert.ok(session(db, D(2)).items.some((i) => i.id === 'goblet_squat'));
  const s = short(db, D(2));
  assert.equal(s.items.length, 8);
  assert.ok(s.min >= 8 && s.min <= 12, `${s.min} min`);
  assert.ok(s.items.every((i) => i.fixed && move(i.id).part === 'core'));
});

test('easy week: two sets, one round of finisher, nothing that loads the back', () => {
  const p = session(DB({ days: days({ 1: 2, 2: 2 }) }), D(2));
  assert.equal(p.state, 'ease');
  assert.ok(p.items.every((i) => i.sets <= 2 && move(i.id).cost <= 1), JSON.stringify(p.items.map((i) => i.id)));
});

test('days: never two evenings in a row, a missed session slides, a new week starts clean', () => {
  assert.deepEqual([0, 1, 2].map((n) => due(DB(), D(n))), ['session', 'session', 'session']); // lundi raté : mardi, puis mercredi
  const db = DB({ log: [lift(1)] }); // faite mardi
  assert.deepEqual([2, 3, 4].map((n) => due(db, D(n))), ['rest', 'session', 'session']);
  assert.equal(due(DB({ log: [lift(4)] }), D(7)), 'session');
  assert.equal(due(DB({ log: [lift(0), lift(2), lift(4)] }), D(6)), 'rest');
  assert.equal(due(DB({ since: D(3) }), D(3)), 'rest'); // départ un jeudi : on n'exige pas lundi et mercredi
  assert.equal(nextSession(DB({ since: D(3) }), D(3)), D(4));
  assert.equal(today(DB({ log: [lift(0)] }), D(1)).early, false);
  assert.equal(today(DB({ since: D(3) }), D(3)).early, true);
  assert.equal(today(DB({ log: [lift(0), lift(2), lift(4)] }), D(6)).early, false); // dimanche : lundi appartient à la semaine suivante
});

test('ten minutes at home close the evening, the full session slides', () => {
  const db = DB({ log: [go(0, 'care', 10, { sets: [] })] });
  assert.equal(today(db, D(0)).kind, 'done');
  assert.equal(today(db, D(1)).kind, 'session');
  assert.deepEqual([weekStats(db, D(1)).done, weekStats(db, D(1)).brief], [0, 1]);
});

test('ski: six weeks of preparation, a light last week, fresh legs, then the next stage', () => {
  const db = DB({ trip: { date: D(33) } });
  assert.equal(stageOf(DB({ trip: { date: D(60) } }), D(0)), 'core');
  assert.equal(stageOf(db, D(0)), 'ski');
  assert.deepEqual([skiPrep(db, D(25)).taper, skiPrep(db, D(26)).taper], [false, true]);
  assert.deepEqual([31, 32, 33, 34].map((n) => due(db, D(n))), ['fresh', 'fresh', 'ski', 'after']);
  assert.ok(session(db, D(28)).items.filter((i) => i.part === 'work').every((i) => i.sets === 1));
  assert.ok(session(db, D(0)).items.some((i) => i.id === 'incline_walk'));
  assert.equal(stageOf(db, D(34)), 'core');
  assert.equal(stageOf({ ...db, trip: { date: D(33), done: true } }, D(10)), 'core');
});

test('ski: a lesson taken early is not the outing; going a day early is', () => {
  const trip = { date: D(33) }, early = DB({ trip, log: [go(10, 'ski', 60)] }), eve = DB({ trip, log: [go(32, 'ski', 90)] });
  assert.ok(!stones(early).ski && stageOf(early, D(11)) === 'ski');
  assert.ok(stones(eve).ski && stageOf(eve, D(33)) === 'core');
  assert.equal(due(eve, D(33)), 'after');
  // Dernière semaine : même un remplaçant ne monte pas
  const db = DB({ trip, log: [lift(20, sets('goblet_squat', 2, 10, 15))] });
  assert.equal(stand(db, D(28), 'leg_press', ['leg_press']).w, 10);
  assert.equal(stand({ ...db, trip: null }, D(28), 'leg_press', ['leg_press']).w, 12);
});

test('a treadmill stone declared by hand survives the ski day', () => {
  const db = DB({ trip: { date: D(33) }, own: { slope6: D(5) } });
  for (const n of [33, 34, 60]) assert.ok(stones({ ...db, day: D(n) }).slope6, D(n));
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
  assert.deepEqual([t.kind, t.walk.rounds, t.routine.type], ['flare', 3, 'care']);
  assert.ok(t.routine.items.every((i) => i.fixed && move(i.id).cost === 0));
  assert.deepEqual(pastFlares(DB({ flares: [{ from: D(0), to: D(4) }], days: days({ 20: 2, 21: 2, 23: 2, 40: 2 }) })), [4, 4]);
});

test('stones: laid once the next answer is in, refused if the back paid for it; sessions count at once', () => {
  const carry = [lift(3, sets('suitcase_carry', 2, 12, 30))], at = (n, d = {}) => { const db = DB({ log: carry, days: days(d), day: D(n) }); return [!!stones(db).carry12, route(db).marks.find((m) => m.id === 'carry12').wait]; };
  assert.deepEqual([at(3), at(4), at(5)], [[false, D(3)], [false, D(3)], [false, D(3)]]);
  assert.deepEqual([at(4, { 4: 0 }), at(4, { 4: 1 }), at(4, { 4: 2 })], [[true, null], [true, null], [false, null]]);
  assert.deepEqual([at(5, { 5: 0 }), at(5, { 5: 2 }), at(6)], [[true, null], [false, null], [true, null]]); // le premier jour qui répond décide ; sinon, le troisième
  assert.equal(at(5, { 4: 0, 5: 2 })[0], true);
  // Ce qui attend n'est plus « à viser »
  const db = DB({ log: carry, day: D(3), own: { sess3: D(0), side25: D(0), goblet_squat_14: D(0) } });
  assert.notEqual(route(db).next.id, 'carry12');
  assert.ok(!stones(DB({ log: [lift(3, sets('suitcase_carry', 2, 12, 20))], day: D(9) })).carry12);
  assert.equal(stones(DB({ own: { carry16: D(1) } })).carry16.own, true);
  const three = [lift(0), lift(2), { ...lift(2), id: 'bis' }, lift(4)];
  assert.ok(stones(DB({ log: three, days: days({ 5: 2 }) })).sess3);
  assert.ok(!stones(DB({ log: three.slice(0, 3) })).sess3); // deux séances le même jour comptent une fois
  assert.ok(!stones(DB({ log: [lift(-3), lift(-2), lift(-1)] })).sess3); // avant le programme : au carnet, pas au cairn
});

test('markers: unique, named, trainable; the ski ones leave with the trip', () => {
  const ids = (db) => marksOf(db).map((m) => m.id), trip = DB({ trip: { date: D(33) } });
  for (const db of [DB(), trip]) {
    assert.equal(new Set(ids(db)).size, ids(db).length);
    for (const m of marksOf(db)) { assert.ok(markName(m) && markShort(m) && /^[a-z0-9_]+$/i.test(m.id), m.id); for (const id of movesFor(m)) assert.ok(MOVE_IDS.includes(id)); }
  }
  assert.ok(ids(trip).includes('ski') && ids(trip).includes('slope6'));
  assert.ok(!ids(DB()).includes('ski') && !ids({ ...trip, trip: { date: D(33), done: true } }).includes('ski'));
  assert.equal(route(trip).next.id, 'sess3');
});

test('load markers follow body weight until one is laid', () => {
  const v = (db) => marksOf(db).find((m) => m.move === 'lat_pulldown').v, db = DB({ bw: 90 });
  anchorLoads(db);
  assert.equal(v(db), 60);
  db.log = [lift(0, sets('lat_pulldown', 3, 60, 10))];
  db.bw = 100;
  anchorLoads(db);
  assert.equal(v(db), 60);
  assert.equal(protein(db), 160);
});

test('every movement has a guide, a part, texts in both languages, and a figure without broken numbers', () => {
  for (const id of MOVE_IDS) {
    assert.ok(hasGuide(id) && PARTS()[move(id).part], id);
    const g = guide(id);
    assert.ok(g.plain && g.setup && g.steps.length >= 2 && g.mistakes.length, id);
    for (const x of [0, 0.2, 0.3, 0.5, 0.75]) assert.ok(!/NaN|undefined|Infinity/.test(render(frameAt(id, x))), `${id} ${x}`);
    for (const y of insteadOf(id)) assert.ok(MOVE_IDS.includes(y) && y !== id, `${id} > ${y}`);
  }
  assert.ok(KIND_IDS.every((k) => kindName(k)));
});

test('figures survive a frame stamped just before they were attached', () => {
  for (const id of ['walk', 'incline_walk', 'suitcase_carry', 'deadbug']) for (const x of [-0.001, -0.4, 0.999, 1]) {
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
    back: { [D(1)]: 2, [D(2)]: 4, [D(3)]: 7 }, bodyweight: 80, settings: { voice: false, skip: { db_rdl: true } }, known: { rower: 3, deadbug: 2 }
  });
  assert.equal(d.log.length, 4);
  assert.deepEqual([d.days[D(1)].f, d.days[D(2)].f, d.days[D(3)].f, d.days[D(3)].p], [0, 1, 2, 7]);
  const H = history(d);
  assert.deepEqual([H.leg_press.length, H.lat_pulldown.length], [1, 2]);
  assert.deepEqual([d.set.voice, d.bw, d.skip.db_rdl, d.known], [false, 80, true, { deadbug: 2 }]);
  const row = d.log.find((w) => w.kind === 'row');
  assert.deepEqual([row.watts, row.spm, row.min], [95, 19, 20]); // le rameur sort du programme, pas du carnet
});

test('broken data never breaks the app', () => {
  const d = clean({ log: [null, 3, { date: 'x' }, { date: at(1), kind: 'zzz', min: 'a', plan: 'Z', sets: [null, { r: 'b' }] }], days: { foo: 1, [D(1)]: { f: 9 }, [D(2)]: null }, ready: true, train: [0, 0, 9], trip: { date: 'demain' }, set: { voice: 3 }, base: null });
  assert.equal(d.log.length, 1);
  assert.deepEqual([d.train, d.trip, d.set.voice, d.log[0].plan, Object.keys(d.days).length], [[0, 2, 4], null, true, undefined, 0]);
  for (let n = 0; n < 10; n++) today(d, D(n));
  // Un carnet de la version à destinations repose les trois questions
  assert.equal(clean({ ready: true, dest: 'mountain' }).ready, false);
});
