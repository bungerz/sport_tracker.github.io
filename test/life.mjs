// Outils communs aux tests : dates, carnets, et un programme suivi jour après jour.
import { today } from '../js/engine.js';
import { clean } from '../js/store.js';
import { dayKey, addDays } from '../js/lib.js';

const T0 = new Date(2027, 0, 4, 12); // D(0) = lundi 4 janvier 2027
export const D = (n) => dayKey(addDays(T0, n));
export const at = (n) => new Date(`${D(n)}T19:00:00`).toISOString();
export const DB = (o = {}) => ({ ...clean({ since: D(0), ready: true, train: [0, 2, 4] }), day: D(0), ...o });
export const days = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [D(+k), { f }]));
export const sets = (id, n, w, r, feel = 'ok') => Array.from({ length: n }, () => ({ id, w, r, feel }));
export const lift = (n, s = [], x = {}) => ({ id: `s${n}`, date: at(n), kind: 'strength', min: 33, sets: s, ...x });
export const go = (n, kind, min, x = {}) => ({ id: `${kind}${n}`, date: at(n), kind, min, ...x });

/**
 * Suit le programme proposé, et lui seul. Renvoie une ligne par jour : { n, key, t }.
 * back(n) : réponse du jour · miss(n) : séance ratée · feel(stage) : ressenti · each(n, db) : avant la journée.
 */
export function follow(db, len, { back = () => 0, miss = () => false, feel = (s) => (s === 'muscle' ? 'hard' : 'ok'), each = () => {}, from = 0 } = {}) {
  const out = [];
  for (let n = from; n < from + len; n++) {
    db.day = D(n);
    each(n, db);
    const f = back(n, db);
    if (f != null) db.days[D(n)] = { f };
    const t = today(db, D(n));
    out.push({ n, key: D(n), t });
    if (miss(n)) continue;
    if (t.kind === 'session') db.log.push(lift(n, t.plan.items.flatMap((i) => sets(i.id, i.sets, i.w, i.r, i.fixed ? undefined : feel(t.stage))), { plan: t.plan.letter, min: t.plan.min, ...(t.plan.state === 'ease' ? { ease: true } : {}) }));
    if (t.kind === 'ski') db.log.push(go(n, 'ski', 90));
  }
  return out;
}
