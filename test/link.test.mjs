import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStatus, parseStroke, paceToWatts } from '../js/erg.js';
import { buildIcs } from '../js/calendar.js';
import { clean } from '../js/store.js';
import { route, DESTS } from '../js/route.js';
import { mapView } from '../js/map.js';
import { render } from '../js/lib.js';

const view = (bytes) => new DataView(Uint8Array.from(bytes).buffer);

test('PM5 frames: stroke rate, heart rate, pace and stroke power', () => {
  // 0x0032 : temps(3) vitesse(2) cadence cœur allure(2) …
  const s = parseStatus(view([0, 0, 0, 0xac, 0x0d, 19, 255, 0x30, 0x34, 0, 0, 0, 0, 0, 0, 0, 0])); // 0x3430 = 13360 → 2:13,6
  assert.deepEqual([s.spm, s.hr], [19, 0]);
  assert.equal(s.watts, paceToWatts(133.6));
  assert.deepEqual(parseStroke(view([0, 0, 0, 0x7d, 0, 0, 0, 0x2a, 0, 0, 0, 0, 0, 0, 0])), { watts: 125, strokes: 42 });
  assert.equal(paceToWatts(120), 203); // 2:00/500 m, valeur de référence Concept2
  assert.equal(paceToWatts(0), 0);
});

test('calendar file: valid weekly events starting on the right day', () => {
  const ics = buildIcs({ breaks: ['10:30', '16:30'], train: [4, 1], at: '18:30', long: 5, url: 'https://example.org/' }, new Date(2026, 2, 4, 12)); // mercredi
  const lines = ics.split('\r\n');
  assert.equal(lines.filter((l) => l === 'BEGIN:VEVENT').length, 4);
  assert.equal(lines.filter((l) => l === 'END:VEVENT').length, 4);
  assert.ok(lines.includes('DTSTART:20260304T103000') && lines.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'));
  assert.ok(lines.includes('DTSTART:20260306T183000') && lines.includes('RRULE:FREQ=WEEKLY;BYDAY=TU,FR'));
  assert.ok(lines.includes('DTSTART:20260307T100000'));
  assert.ok(!/undefined|NaN/.test(ics));
  assert.equal(buildIcs({ breaks: [], train: [], at: '18:30', long: null }).match(/VEVENT/g), null);
});

test('map: drawn for every destination, at every stage', () => {
  for (const dest of DESTS) {
    const all = route(clean({ dest })).marks.map((m) => m.id);
    for (const n of [0, 1, all.length - 1, all.length]) {
      const db = clean({ dest, own: Object.fromEntries(all.slice(0, n).map((id) => [id, '2026-03-02'])) });
      for (const mode of ['full', 'hero']) assert.ok(!/NaN|undefined|Infinity/.test(render(mapView(db, route(db), mode))), `${dest} ${n} ${mode}`);
    }
  }
});
