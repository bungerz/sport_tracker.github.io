// Le hasard ne doit pas piloter l'entraînement.
// On simule 12 semaines d'un dos sur lequel l'entraînement n'a AUCUN effet, avec les
// variations quotidiennes mesurées chez des personnes lombalgiques (écart-type ≈ 1,2 sur 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../js/engine.js';
import { D, DB, follow } from './life.mjs';

let seed = 7;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

function life(mean, sd = 1.2, rho = 0.3, n = 84) {
  const db = DB();
  let x = 0;
  const out = follow(db, n, { back: () => { x = rho * x + Math.sqrt(1 - rho * rho) * sd * gauss(); const p = mean + x; return p >= 5.5 ? 2 : p >= 3.5 ? 1 : 0; } });
  const states = out.map((o) => judge(db, D(o.n)).state);
  return { ease: states.filter((s) => s === 'ease').length / n, hold: states.filter((s) => s === 'hold').length / n, done: out.filter((o) => o.t.kind === 'session').length };
}

for (const m of [2, 3]) {
  test(`noise only, average pain ${m}: training is rarely slowed, never stopped`, () => {
    const r = Array.from({ length: 60 }, () => life(m)), avg = (f) => r.reduce((a, x) => a + x[f], 0) / r.length;
    console.log(`# mean ${m}:`, JSON.stringify({ ease: avg('ease'), hold: avg('hold') }));
    assert.ok(avg('ease') < 0.05 && avg('ease') + avg('hold') < 0.25);
    assert.ok(r.every((x) => x.done === 36));
  });
}
