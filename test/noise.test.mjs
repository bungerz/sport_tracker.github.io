// Le hasard ne doit pas piloter l'entraînement.
// On simule 12 semaines d'un dos sur lequel l'entraînement n'a AUCUN effet, avec les
// variations quotidiennes mesurées chez des personnes lombalgiques (écart-type ≈ 1,2 sur 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { today, judge, suspect, newTrial, trialResult } from '../js/engine.js';
import { clean } from '../js/store.js';
import { dayKey, addDays } from '../js/lib.js';

let seed = 7;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const D0 = new Date(2026, 2, 2, 12), D = (n) => dayKey(addDays(D0, n));

/** effect : points ajoutés le lendemain d'une séance de rameur. */
function life({ mean, sd = 1.2, rho = 0.3, effect = 0, n = 84, trial = null }) {
  const db = { ...clean({ since: D(0) }), trial };
  let x = 0, rowed = false, ease = 0, hold = 0, suspected = false;
  for (let d = 0; d < n; d++) {
    x = rho * x + Math.sqrt(1 - rho * rho) * sd * gauss();
    const p = mean + x + (rowed ? effect : 0);
    db.days[D(d)] = { f: p >= 5.5 ? 2 : p >= 3.5 ? 1 : 0 };
    rowed = false;
    const s = judge(db, D(d)).state;
    if (s === 'ease') ease += 1; else if (s === 'hold') hold += 1;
    if (!trial && suspect(db, D(d))?.kind) suspected = true;
    const date = addDays(D0, d).toISOString();
    let kind;
    if (trial) { const on = trial.order[Math.floor(d / 7)]; kind = on && d % 2 ? 'row' : d % 3 === 0 ? 'strength' : null; } else kind = today(db, D(d)).items.find((i) => i.id === 'main').type;
    if (kind && kind !== 'care') { db.log.push({ id: `m${d}`, date, kind, min: 20, sets: [], watts: kind === 'row' ? 80 : 0 }); rowed = kind === 'row'; }
    db.log.push({ id: `w${d}`, date, kind: 'walk', min: 20 });
  }
  return { ease: ease / n, hold: hold / n, suspected, verdict: trial && trialResult(db, trial).verdict };
}
const runs = (k, o) => Array.from({ length: k }, () => life(o));
const share = (list, fn) => list.filter(fn).length / list.length;
const mean = (list, f) => list.reduce((a, r) => a + r[f], 0) / list.length;

for (const m of [2, 3]) {
  test(`noise only, average pain ${m}: training is rarely slowed and suspicion is rare`, () => {
    const r = runs(60, { mean: m });
    const got = { ease: mean(r, 'ease'), hold: mean(r, 'hold'), suspected: share(r, (x) => x.suspected) };
    console.log(`# mean ${m}:`, JSON.stringify(got));
    assert.ok(got.ease < 0.05 && got.ease + got.hold < 0.25, JSON.stringify(got));
    assert.ok(got.suspected < 0.15, JSON.stringify(got));
  });
}

test('a four-week trial clears the innocent and catches a strong cause', () => {
  const T = () => newTrial('row', D(0), rnd());
  const wrong = share(Array.from({ length: 300 }, () => life({ mean: 3, n: 30, trial: T() })), (r) => r.verdict === 'yes');
  const right = share(Array.from({ length: 300 }, () => life({ mean: 3, effect: 2, n: 30, trial: T() })), (r) => r.verdict === 'yes');
  console.log('# trial: false alarm', wrong, 'detected', right);
  assert.ok(wrong < 0.12, String(wrong));
  assert.ok(right > 0.6, String(right));
});
