import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildIcs } from '../js/calendar.js';
import { route } from '../js/route.js';
import { mapView } from '../js/map.js';
import { render } from '../js/lib.js';
import { D, DB } from './life.mjs';

test('calendar file: one weekly event on the chosen evenings, with an alert before', () => {
  const lines = buildIcs({ train: [4, 0, 2], at: '18:30', min: 35, url: 'https://example.org/' }, new Date(2026, 2, 4, 12)).split('\r\n'); // mercredi
  assert.equal(lines.filter((l) => l === 'BEGIN:VEVENT').length, 1);
  for (const l of ['DTSTART:20260304T183000', 'DTEND:20260304T190500', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR', 'TRIGGER:-PT30M', 'END:VCALENDAR']) assert.ok(lines.includes(l), l);
  assert.ok(!/undefined|NaN/.test(lines.join()));
});

test('map: drawn at every point of the trail, with and without the ski stage', () => {
  for (const trip of [null, { date: D(33) }]) {
    const all = route(DB({ trip })).marks.map((m) => m.id);
    for (let n = 0; n <= all.length; n++) {
      const db = DB({ trip, own: Object.fromEntries(all.slice(0, n).map((id) => [id, D(0)])) });
      for (const mode of ['full', 'hero']) assert.ok(!/NaN|undefined|Infinity/.test(render(mapView(db, route(db), mode))), `${n} ${mode}`);
    }
  }
});

test('offline: the service worker lists every file the app loads', () => {
  const root = new URL('..', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8'), listed = [...sw.matchAll(/'\.\/js\/([^']+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, readdirSync(new URL('js', root)).sort());
});
