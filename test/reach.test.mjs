// En suivant le plan proposé, et lui seul, chaque destination doit être atteignable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { today } from '../js/engine.js';
import { route, DESTS } from '../js/route.js';
import { clean } from '../js/store.js';
import { dayKey, addDays } from '../js/lib.js';

const T0 = new Date(2026, 2, 2, 12);
for (const dest of DESTS) for (const gym of [true, false]) {
  test(`${dest}, ${gym ? 'gym' : 'home only'}: the plan leads to the last stone`, () => {
    const db = clean({ since: dayKey(T0), dest, set: { gym, home: true, rower: gym ? 'gym' : 'none', place: gym ? 'gym' : 'home' } });
    let d = 0, left = [];
    for (; d < 500; d++) {
      const date = addDays(T0, d), k = dayKey(date), log = (x) => db.log.push({ id: `${x.kind}${d}${db.log.length}`, date: date.toISOString(), ...x });
      db.days[k] = { f: 0 };
      if (d % 7 === 0) { left = route(db).marks.filter((m) => !m.got && m.dim !== 'self').map((m) => m.id); if (!left.length) break; }
      for (const i of today(db, k).items) {
        if (i.type === 'walk') { if (i.long || d % 7 !== 2) log({ kind: 'walk', min: i.min, kg: i.kg || 0 }); assert.ok(i.min <= 300, `${i.min} min`); }
        else if (i.type === 'strength') log({ kind: 'strength', min: i.min, sets: i.items.flatMap((it) => Array.from({ length: it.sets }, () => ({ id: it.id, w: it.w, r: it.r, feel: 'ok' }))) });
        else if (i.type === 'row') log({ kind: 'row', min: i.min, watts: i.watts, feel: 'ok' });
        else if (i.type === 'breaks') for (let n = 0; n < i.target; n++) log({ kind: 'break', min: 1 });
      }
    }
    console.log(`# ${dest} ${gym ? 'gym' : 'home'}: ${Math.round(d / 7)} weeks`);
    assert.deepEqual(left, []);
  });
}
