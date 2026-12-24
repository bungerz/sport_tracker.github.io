// Parcours complets dans un vrai navigateur, horloge simulée.
// Lancer : node test/e2e.cjs (nécessite playwright)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[f.split('.').pop()] || 'text/plain' }); r.end(d); });
});
const get = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);
const WORK = 'health_os_workouts_v10';

(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch();
  const errors = [];
  async function open({ store = {}, locale = 'fr-FR', sw = 'block', at = '2026-03-10T08:00:00', clock = true, size = { width: 390, height: 844 } } = {}) {
    const c = await b.newContext({ viewport: size, locale, serviceWorkers: sw });
    c.setDefaultTimeout(8000);
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());
    if (clock) await p.clock.install({ time: new Date(at) });
    await p.addInitScript((s) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, store);
    await p.goto(url);
    await p.waitForSelector('.page, .run');
    p.act = (a, v) => p.locator(`[data-act="${a}"]${v != null ? `[data-v="${v}"]` : ''}`).first().click();
    p.close1 = () => p.locator('.sheet > header [data-act=close]').click();
    p.phase = () => p.evaluate(() => document.querySelector('.run')?.className.match(/phase-(\w+)/)?.[1] || 'home');
    p.rate = async (n) => { await p.locator('[data-input=back]').fill(String(n)); await p.act('answer'); };
    p.noOverflow = async (tag) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.sheet-body,.r-body')].every((e) => e.scrollWidth <= e.clientWidth + 1)), `overflow ${tag}`);
    return p;
  }
  /** Déroule la séance jusqu'au bout. */
  async function play(p, feel = 'ok') {
    let demos = 0;
    for (let i = 0; i < 400; i++) {
      const ph = await p.phase();
      if (ph === 'done') return demos;
      if (ph === 'demo') { demos++; await p.act('r:go'); }
      else if (ph === 'work') await p.locator('.run .btn.main').click();
      else if (ph === 'feel') await p.act('r:feel', feel);
      else await p.clock.runFor(ph === 'row' ? 30000 : 10000);
    }
    throw new Error('session never ends');
  }

  const tests = {
    async 'full loop: demo, session, verdict, next day'() {
      const p = await open();
      await p.rate(2);
      assert.equal(await p.locator('[data-act=minutes][aria-pressed=true]').textContent(), '20 min');
      assert.ok(await p.locator('.moves .fig').count() >= 4);
      await p.act('start');
      assert.equal(await p.phase(), 'demo');
      assert.ok(await play(p) >= 1);
      await p.act('r:save');
      let w = await get(p, WORK);
      assert.equal(w.length, 1);
      assert.equal(w[0].kind, 'gym');
      assert.ok(w[0].sets.every((s) => s.reps > 0) && !w[0].sets.some((s) => s.care));
      assert.match(await p.textContent('.plan'), /C’est fait/);
      await p.clock.setSystemTime(new Date('2026-03-11T07:30:00'));
      await p.reload();
      await p.rate(5);
      assert.match(await p.textContent('.verdict'), /réveillé ton dos/);
      assert.match(await p.textContent('.plan h2'), /Soin du dos/);
    },
    async 'red day gives only gentle work; care session is hands-free'() {
      const p = await open({ locale: 'en-GB' });
      await p.rate(7);
      assert.match(await p.textContent('.plan h2'), /Easy day/);
      assert.equal(await p.locator('[data-v=other]').count(), 0);
      await p.act('start');
      await play(p);
      await p.act('r:save');
      assert.equal((await get(p, WORK))[0].kind, 'relief');
    },
    async 'pain stops the move and lightens it; leg symptoms stop training'() {
      const p = await open();
      await p.rate(1);
      await p.act('minutes', '10');
      await p.act('start');
      await p.act('r:go');
      const name = await p.textContent('.r-body h2');
      await p.act('r:pain');
      await p.act('r:painYes');
      assert.notEqual(await p.textContent('.r-body h2'), name);
      await p.act('r:go');
      await p.act('r:pain');
      await p.act('r:painFlag');
      await p.act('r:save');
      const w = (await get(p, WORK))[0];
      assert.equal(w.hurt.length, 2);
      assert.match(await p.textContent('.flag'), /Pas de séance/);
      await p.act('unflag');
      assert.equal(await p.locator('.flag').count(), 0);
    },
    async 'swap before and during a session'() {
      const p = await open();
      await p.rate(1);
      await p.act('guide', 'leg_press|plan');
      await p.act('swap', 'leg_press|sit_to_stand|plan');
      assert.ok(await p.locator('[data-v="sit_to_stand|plan"]').count());
      await p.act('minutes', '10');
      await p.act('start');
      await p.act('r:go');
      const id = (await p.locator('.r-fig').getAttribute('data-v')).split('|')[0];
      await p.act('guide', `${id}|run`);
      const to = (await p.locator('[data-act=swap]').first().getAttribute('data-v')).split('|')[1];
      await p.act('swap', `${id}|${to}|run`);
      await play(p);
      await p.act('r:save');
      assert.ok((await get(p, WORK))[0].sets.some((s) => s.exerciseId === to));
    },
    async 'rower: intervals, pause, level saved'() {
      const p = await open({ store: { health_os_known_moves_v1: { rower: 99 } } });
      await p.rate(1);
      await p.act('sheet', 'other');
      await p.act('force', 'row');
      await p.act('start');
      assert.equal(await p.phase(), 'row');
      await p.clock.runFor(5000);
      await p.act('r:pause');
      const a = await p.textContent('#r-clock');
      await p.clock.runFor(20000);
      assert.equal(await p.textContent('#r-clock'), a);
      await p.act('r:pause');
      await play(p);
      await p.act('r:watts', '5');
      await p.act('r:save');
      const w = (await get(p, WORK))[0];
      assert.deepEqual([w.kind, w.level, w.watts, w.complete], ['row', 1, 85, true]);
    },
    async 'reload mid-session resumes; very old session offers to save'() {
      const p = await open({ store: { health_os_known_moves_v1: { half_kneeling_stretch: 99, lat_pulldown: 99 } } });
      await p.rate(1);
      await p.act('minutes', '10');
      await p.act('start');
      if (await p.phase() === 'demo') await p.act('r:go');
      await p.act('r:feel', 'ok');
      await p.reload();
      assert.equal(await p.phase(), 'rest');
      await p.clock.setSystemTime(new Date('2026-03-10T19:00:00'));
      await p.reload();
      assert.equal(await p.phase(), 'done');
      await p.act('r:save');
      assert.ok((await get(p, WORK))[0].durationMin < 15);
    },
    async 'data from the previous version is kept'() {
      const p = await open({ store: {
        [WORK]: [{ id: 'old', type: 'WORK_GYM', kind: 'gym_a', title: 'Muscu A', date: '2026-03-07T18:00:00Z', durationMin: 33, sets: [{ exerciseId: 'chest_supported_db_row', name: 'Rowing', setNum: 1, weight: 17, reps: 10, feel: 'ok' }] }],
        health_os_lifts_v1: { leg_press: [{ date: '2026-03-05T18:00:00Z', weight: 85, reps: 10, set: 1 }] },
        health_os_bodyweight: '82', health_os_settings_v11: { theme: 'light', restSec: 90, voice: false, geminiKey: 'x', rowerLevel: 1 },
        health_os_active_session_v1: { kind: 'gym', workoutId: 'A', startedAt: +new Date('2026-03-08T18:00:00'), sessionId: 's1', done: [{ exerciseId: 'deadbug', setNum: 1, weight: 0, reps: 8, feel: 'ok' }] }
      } });
      assert.equal((await get(p, WORK)).length, 2);
      const s = await get(p, 'health_os_settings_v12');
      assert.deepEqual([s.restSec, s.voice, s.geminiKey], [90, false, undefined]);
      assert.equal(await get(p, 'health_os_bodyweight'), 82);
      assert.equal(await get(p, 'health_os_settings_v11'), null);
      await p.rate(1);
      await p.act('minutes', '35');
      await p.act('sheet', 'other');
      await p.act('force', 'gym');
      assert.match(await p.textContent('.plan'), /85 kg/);
      await p.act('sheet', 'history');
      await p.act('sheet', 'day:2026-03-07');
      assert.match(await p.textContent('.sheet'), /17 kg/);
      await p.act('delete', 'old');
      assert.equal((await get(p, WORK)).length, 1);
    },
    async 'log an activity, export then import'() {
      const p = await open();
      await p.rate(1);
      await p.act('sheet', 'other');
      await p.act('addKind', 'hike');
      await p.locator('form .btn.main').click();
      assert.equal((await get(p, WORK))[0].kind, 'hike');
      await p.act('sheet', 'settings');
      const [d] = await Promise.all([p.waitForEvent('download'), p.act('export')]);
      const file = await d.path();
      await p.act('wipe');
      assert.equal((await get(p, WORK)).length, 0);
      await p.act('sheet', 'settings');
      await p.locator('[data-input=import]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: fs.readFileSync(file) });
      await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).length === 1, WORK);
      assert.deepEqual(await get(p, 'health_os_back_v1'), { '2026-03-10': 1 });
    },
    async 'broken backups never damage the app; old numeric ids can be deleted'() {
      const p = await open({ store: { [WORK]: [{ id: 1700000000000, date: '2026-03-09T10:00:00Z', type: 'WORK_GYM', durationMin: 30 }] } });
      const load = async (data) => { await p.act('sheet', 'settings'); await p.locator('[data-input=import]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) }); await p.waitForTimeout(150); await p.close1(); };
      await load('not json');
      await load({ nope: 1 });
      assert.equal((await get(p, WORK)).length, 1);
      await p.act('sheet', 'day:2026-03-09').catch(async () => { await p.act('sheet', 'history'); await p.act('sheet', 'day:2026-03-09'); });
      await p.act('delete');
      assert.equal((await get(p, WORK)).length, 0);
      await p.close1();
      await load({ workouts: [{ id: 1, date: '2026-03-01', type: 'WORK_GYM', sets: 4, hurt: 'x', place: 'moon' }, { date: '2026-03-02', type: 'CONCEPT2', level: 99, sets: [null] }, null], settings: { skip: null, place: 'moon', minutes: 7 }, lifts: { leg_press: [null, 3] } });
      await p.rate(1);
      assert.equal((await get(p, WORK)).length, 2);
      await p.reload();
      await p.waitForSelector('.moves');
    },
    async 'skip shortens holds, undo returns to the right set, care day completes'() {
      const p = await open({ store: { [WORK]: [{ id: 'y', type: 'WORK_GYM', kind: 'gym', date: '2026-03-09T10:00:00', durationMin: 30, sets: [] }], health_os_settings_v11: { rower: 'none' }, health_os_known_moves_v1: { glute_bridge: 99, bird_dog: 99, side_plank_knees: 99 } } });
      await p.rate(1);
      await p.act('sheet', 'settings'); await p.act('rower', 'none'); await p.close1();
      assert.match(await p.textContent('.plan h2'), /Soin/);
      assert.equal(await p.locator('.evening').count(), 0);
      await p.act('start');
      await p.act('r:feel'); await p.act('r:restSkip'); // pont 1
      await p.act('r:skip').catch(() => {});
      for (let i = 0; i < 6 && !(await p.locator('[data-act="r:hold"]').count()); i++) { if (await p.phase() === 'rest') await p.act('r:restSkip'); else await p.act('r:feel'); }
      await p.act('r:hold');
      await p.act('r:holdSkip');
      assert.ok(Number(await p.textContent('#r-clock')) <= 30);
      await p.clock.runFor(10000);
      await p.act('r:holdSkip');
      assert.ok(Number(await p.textContent('#r-clock')) <= 5);
      await play(p);
      await p.act('r:save');
      const w = (await get(p, WORK))[0];
      assert.ok(w.sets.some((s) => s.exerciseId === 'side_plank_knees' && s.reps < 15));
      assert.match(await p.textContent('.plan'), /C’est fait/);
    },
    async 'skipping rowing efforts is not a complete row; leaving can resume'() {
      const p = await open({ store: { health_os_known_moves_v1: { rower: 99 } } });
      await p.rate(1);
      await p.act('sheet', 'other'); await p.act('force', 'row'); await p.act('start');
      await p.act('r:segSkip'); await p.act('r:quit');
      assert.equal(await p.phase(), 'done');
      await p.act('r:resume');
      assert.equal(await p.phase(), 'row');
      while (await p.phase() === 'row') await p.act('r:segSkip');
      await p.act('r:save');
      assert.equal((await get(p, WORK))[0].complete, false);
    },
    async 'small phone, both languages: every screen fits, every movement is illustrated'() {
      for (const locale of ['fr-FR', 'en-GB']) {
        const p = await open({ locale, size: { width: 320, height: 568 } });
        await p.noOverflow('ask');
        await p.rate(2);
        await p.noOverflow('home');
        for (const s of ['settings', 'history', 'other', 'library']) { await p.act('sheet', s); await p.noOverflow(s); if (s !== 'library') await p.close1(); }
        const ids = await p.locator('.tile').evaluateAll((l) => l.map((x) => x.dataset.v));
        assert.equal(ids.length, 27);
        for (const v of ids) {
          await p.locator(`.tile[data-v="${v}"]`).click();
          assert.ok(await p.locator('.sheet .fig .fg-limb').count() > 5, v);
          assert.ok((await p.textContent('.sheet .plain')).length > 10, v);
          await p.noOverflow(v);
          await p.close1();
        }
        await p.close1();
        await p.act('start');
        for (let i = 0; i < 12; i++) {
          await p.noOverflow(await p.phase());
          const cut = await p.evaluate(() => { const f = document.querySelector('.r-foot'); return f && f.getBoundingClientRect().bottom > innerHeight + 1; });
          assert.ok(!cut, 'footer cut');
          const ph = await p.phase();
          if (ph === 'demo') await p.act('r:go'); else if (ph === 'work') await p.locator('.run .btn.main').click(); else if (ph === 'feel') await p.act('r:feel', 'hard'); else if (ph === 'hold') await p.act('r:holdSkip'); else if (ph === 'rest') await p.act('r:restSkip'); else break;
        }
      }
    },
    async 'works offline after the first visit'() {
      const p = await open({ sw: 'allow', clock: false });
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.waitForFunction(async () => (await (await caches.open('health-os-v13')).keys()).length >= 19);
      await p.context().setOffline(true);
      await p.reload();
      await p.waitForSelector('.spine');
    }
  };

  let failed = 0;
  await Promise.all(Object.entries(tests).map(async ([name, fn]) => {
    const errs = errors.length;
    try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', String(e.stack).split('\n').slice(0, 9).join('\n     ')); }
  }));
  if (errors.length) { failed++; console.log('page errors:', [...new Set(errors)]); }
  await b.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
