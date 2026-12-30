// Parcours complets dans un vrai navigateur : node test/e2e.cjs [filtre]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(b); });
});

const NOW = new Date(2026, 2, 4, 9); // mercredi 4 mars 2026, 9 h
const iso = (n, h = 18) => { const d = new Date(NOW); d.setDate(d.getDate() + n); d.setHours(h); return d.toISOString(); };
const key = (n) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const DB = (x = {}) => ({ v: 1, ready: true, since: key(0), dest: 'mountain', base: { walk: 15 }, bw: 70, log: [], days: {}, seen: {}, set: { gym: true, home: true, rower: 'gym', place: 'gym', min: 10, rest: 60, voice: true, count: true, desk: true }, ...x });

const tests = {
  async 'first steps, then everything is still there after a reload'({ page, db }) {
    for (const v of ['dest|carry', null, 'walk|20', null, 'place|home', 'rower|none', null, null]) await page.click(v ? `[data-act=setup][data-v="${v}"]` : '.setup .go');
    await page.click('[data-act=answer][data-v="1"]');
    await page.reload();
    const d = await db();
    assert.deepEqual([d.ready, d.dest, d.base.walk, d.set.gym, d.set.rower, d.days[key(0)].f], [true, 'carry', 20, false, 'none', 1]);
    assert.equal(await page.locator('.said.f1').count(), 1);
  },

  async 'hands-free session: one tap per move, the voice counts and moves on'({ page, db, said, run }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=start]');
    let taps = 0;
    for (let i = 0; i < 60 && !(await page.locator('[data-act="r:save"]').count()); i++) {
      if (await page.locator('.run.ready').count()) { await page.click('[data-act="r:go"]'); taps += 1; }
      await run(20);
    }
    const spoken = await said(), moves = await page.locator('.recap li').count();
    assert.equal(taps, moves);
    for (const w of ['1', '2', 'Repos.', 'Change de côté.', 'Tiens.', 'Terminé. Bravo.']) assert.ok(spoken.some((s) => s.startsWith(w)), `voix : ${w}`);
    await page.click('[data-act="r:feel"][data-v$="|hard"] >> nth=0');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.equal(w.kind, 'strength');
    assert.equal(w.sets.length, moves * 2);
    assert.equal(w.sets.filter((s) => s.feel === 'hard').length, 2);
    assert.ok(w.sets.every((s) => s.r > 0));
    assert.equal(await page.locator('.leg.done').count(), 1);
  },

  async 'a set cut short only counts what was done; own-pace mode works'({ page, db, run }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=start]');
    await page.click('[data-act="r:go"]');
    await run(6.5);
    assert.equal(await page.locator('.run.count').count(), 1);
    await run(10);
    const n = Number(await page.textContent('#r-clock'));
    assert.ok(n >= 1 && n <= 4, String(n));
    await page.click('[data-act="r:pause"]');
    await run(30);
    assert.equal(Number(await page.textContent('#r-clock')), n);
    await page.click('[data-act="r:pause"]');
    for (let i = 0; i < 2 && !(await page.locator('.run.rest').count()); i++) { await page.click('[data-act="r:stop"]'); if (await page.locator('.run.switch').count()) { await run(7); await run(4); } }
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    assert.ok((await db()).log[0].sets[0].r <= n);
    await page.click('[data-v=settings]');
    await page.click('[data-act=toggle][data-v=count]');
    await page.click('.sheet header .ib');
    await page.click('[data-act=sheet][data-v=other]');
    await page.click('[data-act=force][data-v=care]');
    await page.click('[data-act=start]');
    await page.click('[data-act="r:go"]');
    await run(7);
    assert.equal(await page.locator('.run.free').count(), 1);
    await page.click('[data-act="r:stop"]');
    assert.equal(await page.locator('.run.rest').count(), 1);
  },

  async 'pain: the move is dropped, leg pain pauses training'({ page, db }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=start]');
    const first = await page.textContent('.r-body h1');
    await page.click('[data-act="r:pain"]');
    await page.click('[data-act="r:painHere"]');
    assert.notEqual(await page.textContent('.r-body h1'), first);
    await page.click('[data-act="r:pain"]');
    await page.click('[data-act="r:painLeg"]');
    await page.click('[data-act="r:save"]');
    assert.equal(await page.locator('.card.stop').count(), 1);
    assert.equal(await page.locator('.legs').count(), 0);
    assert.match(await page.textContent('.card.stop'), /15 ou le 112/);
    const d = await db();
    assert.equal(d.log[0].hurt.length, 2);
    await page.click('[data-act=resume]');
    assert.equal(await page.locator('.legs').count(), 1);
  },

  async 'closing the app mid-session: resume, or save what was done hours later'({ page, db, run, jump }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=start]');
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 12 && !(await page.locator('.run.rest').count()); i++) await run(10);
    await page.reload();
    assert.equal(await page.locator('.run').count(), 1);
    await jump(5 * 3600);
    await page.reload();
    assert.equal(await page.locator('.run.done').count(), 1);
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.equal(w.sets.length, 1);
    assert.ok(w.min < 10, `durée ${w.min}`);
  },

  async 'walk with the screen off lays a stone'({ page, db, jump, run }) {
    await page.click('[data-act=walk]');
    await jump(21 * 60);
    await run(1);
    await page.click('[data-act="r:end"]');
    await page.click('[data-act="r:save"]');
    assert.equal(await page.locator('.sheet.stone').count(), 1);
    assert.match(await page.textContent('.won'), /20 min/);
    await page.click('.sheet .go');
    const d = await db();
    assert.deepEqual([d.log[0].kind, d.log[0].min], ['walk', 21]);
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.stack li').count(), 1);
    // Le lendemain, le dos dit non : la pierre se retire
    await jump(24 * 3600);
    await page.reload();
    await page.click('[data-act=answer][data-v="2"]');
    await page.click('[data-act=after][data-v=day]');
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.stack li').count(), 0);
  },

  async 'flare: three stages, then back to the plan'({ page, db, jump }) {
    await page.click('[data-act=answer][data-v="2"]');
    await page.click('[data-act=after][data-v=flare]');
    assert.match(await page.textContent('.sign'), /1 sur 3/);
    for (const step of [2, 3]) {
      await jump(24 * 3600);
      await page.reload();
      await page.click('[data-act=answer][data-v="1"]');
      assert.match(await page.textContent('.sign'), new RegExp(`${step} sur 3`));
    }
    await jump(24 * 3600);
    await page.reload();
    await page.click('[data-act=answer][data-v="0"]');
    await page.click('[data-act=flareEnd]');
    const d = await db();
    assert.equal(d.flare, null);
    assert.deepEqual(d.flares, [{ from: key(0), to: key(3) }]);
  },

  async 'rower: intervals, watts by hand'({ page, db, run }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=sheet][data-v=other]');
    await page.click('[data-act=force][data-v=row]');
    await page.click('[data-act=start]');
    await page.click('[data-act="r:watts"][data-v="5"]');
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 40 && !(await page.locator('.run.done').count()); i++) await run(30);
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.deepEqual([w.kind, w.watts, w.full], ['row', 85, undefined]);
    assert.ok(w.min >= 8 && w.min <= 10, String(w.min));
  },

  async 'rower: live watts from a (simulated) PM5'({ page, db, run }) {
    await page.click('[data-act=open][data-v=main]');
    await page.click('[data-act=sheet][data-v=other]');
    await page.click('[data-act=force][data-v=row]');
    await page.click('[data-act=start]');
    await page.click('[data-act="r:erg"]');
    await page.waitForSelector('.fine.ok');
    await page.click('[data-act="r:go"]');
    await page.click('[data-act="r:segSkip"]');
    await page.evaluate(() => window.pm5(112, 19));
    await run(3);
    assert.equal(await page.textContent('#erg-w'), '112');
    await page.click('[data-act="r:end"]');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.deepEqual([w.watts, w.spm, w.full], [112, 19, false]);
  },

  async 'trial: started by hand, visible, finished with a verdict'({ page, db, jump }) {
    await page.click('[data-act=tab][data-v=route]');
    await page.click('[data-act=sheet][data-v=trial]');
    await page.click('[data-act=trialStart][data-v=swim]');
    assert.match(await page.textContent('.said.trial'), /semaine 1 sur 4/);
    await jump(29 * 24 * 3600);
    await page.reload();
    await page.click('[data-act=trialEnd][data-v=keep]');
    const d = await db();
    assert.deepEqual([d.trial, d.trials.length, d.trials[0].r.verdict], [null, 1, 'short']);
  },

  async 'swap and set aside a move, log, correct a day, delete'({ page, db }) {
    await page.click('[data-act=open][data-v=main]');
    const name = () => page.textContent('.leg.open .moves b >> nth=0'), a = await name();
    await page.click('.leg.open .moves button >> nth=0');
    await page.click('[data-act=swap] >> nth=0');
    const b = await name();
    assert.notEqual(a, b);
    await page.click('[data-act=start]');
    assert.equal(await page.textContent('.r-body h1'), b);
    await page.click('[data-act="r:quit"]');
    await page.click('.leg.open .moves button >> nth=0');
    await page.click('[data-act=skipMove]');
    assert.equal(Object.keys((await db()).skip).length, 1);
    await page.click('[data-act=open][data-v=walk]');
    await page.click('.leg.open [data-act=log]');
    await page.click('[data-act=logKind][data-v=hike]');
    await page.click(`[data-act=logDay][data-v="${key(-1)}"]`);
    await page.click('[data-act=logSave]');
    await page.click('.sheet.stone .go');
    await page.click('.days button >> nth=1');
    await page.click(`[data-act=dayF][data-v="${key(-1)}|1"]`);
    let d = await db();
    assert.deepEqual([d.log[0].kind, d.log[0].min, d.days[key(-1)].f], ['hike', 180, 1]);
    await page.click('.sheet [data-act=del]');
    d = await db();
    assert.equal(d.log.length, 0);
  },

  async 'data from the previous version is copied, and left where it was'({ page, db, raw }) {
    assert.equal(await page.locator('.setup').count(), 1);
    for (let i = 0; i < 3; i++) await page.click('.setup .go');
    assert.match(await page.textContent('.setup'), /2 séances retrouvées/);
    await page.click('.setup .go');
    const d = await db();
    assert.deepEqual([d.log.length, d.days[key(-3)].f, d.set.rest], [2, 2, 90]);
    assert.equal(JSON.parse(await raw('health_os_workouts_v10')).length, 2);
    assert.equal(await page.locator('.sheet.stone').count(), 0);
  },

  async 'export, erase, import; old and broken backups'({ page, db, dl }) {
    await page.click('[data-v=settings]');
    const file = await dl(() => page.click('[data-act=export]'));
    assert.match(file.name, /^cairn-2026-03-04\.json$/);
    await page.click('[data-act=wipe]');
    assert.equal((await db()).log.length, 0);
    for (let i = 0; i < 4; i++) await page.click('.setup .go');
    const load = async (text, says) => { await page.click('[data-v=settings]'); await page.setInputFiles('[data-input=import]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await page.locator('.toast.show', { hasText: says }).waitFor(); };
    await load(file.text, '1 séance');
    assert.equal((await db()).log.length, 1);
    await load('{"nope":1}', 'illisible');
    assert.equal((await db()).log.length, 1);
    await load(JSON.stringify({ version: 12, workouts: [{ id: 'a', date: iso(-2), kind: 'swim', type: 'SWIM', durationMin: 40 }, { id: 'b', date: iso(-5), kind: 'walk', durationMin: 22 }], back: { [key(-2)]: 5 } }), '2 séances');
    const d = await db();
    assert.deepEqual([d.log.length, d.days[key(-2)].f, d.dest], [2, 1, 'mountain']);
  },

  async 'calendar file downloads'({ page, dl }) {
    await page.click('[data-v=settings]');
    await page.click('[data-act=sheet][data-v=calendar]');
    await page.fill('[data-k="breaks|0"]', '11:15');
    const f = await dl(() => page.click('[data-act=calSave]'));
    assert.equal(f.name, 'cairn.ics');
    assert.match(f.text, /T111500/);
  },

  async 'works offline once visited'({ page, ctx }) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await ctx.setOffline(true);
    await page.reload();
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.m-full g[role=button]').count(), 15);
    assert.ok(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('600 20px "Barlow Condensed"'))));
  },

  async 'keyboard reaches the map, the summit asks for a new destination'({ page, db }) {
    await page.click('[data-act=tab][data-v=route]');
    await page.focus('.m-full g[data-v=summit_mountain]');
    await page.keyboard.press('Enter');
    await page.click('[data-act=own]');
    await page.click('.sheet.stone .go');
    await page.click('[data-act=dest][data-v=row]');
    assert.equal((await db()).dest, 'row');
  },

  async 'small phone, both languages: nothing overflows'({ page }) {
    const over = async (where) => {
      const bad = await page.evaluate(() => {
        const W = innerWidth, out = document.documentElement.scrollWidth > W ? ['page'] : [];
        for (const el of document.querySelectorAll('button, h1, h2, h3, p, li, input')) { const r = el.getBoundingClientRect(); if (r.width && !el.closest('svg') && (r.right > W + 1 || r.left < -1)) out.push(`${el.tagName}.${el.className} ${el.textContent.slice(0, 30)}`); }
        for (const el of document.querySelectorAll('button')) if (el.scrollWidth > el.clientWidth + 1) out.push(`coupé: ${el.textContent.slice(0, 30)}`);
        return out;
      });
      assert.deepEqual(bad, [], where);
    };
    for (const lang of ['fr', 'en']) {
      await page.click('[data-v=settings]');
      await page.click(`[data-act=lang][data-v=${lang}]`);
      await over(`${lang} settings`);
      await page.click('[data-act=sheet][data-v=calendar]');
      await over(`${lang} calendar`);
      await page.click('.sheet header .ib');
      await page.click('.sheet header .ib');
      for (const t of ['route', 'moves', 'today']) { await page.click(`[data-act=tab][data-v=${t}]`); await over(`${lang} ${t}`); }
      for (const v of ['walk', 'main', 'breaks']) { const b = page.locator(`[data-act=open][data-v=${v}]`); if (await b.count()) await b.click(); await over(`${lang} ${v}`); }
      await page.click('[data-act=open][data-v=main]');
      await page.click('[data-act=start]');
      await over(`${lang} ready`);
      await page.click('[data-act="r:go"]');
      await over(`${lang} lead`);
      await page.click('[data-act="r:pain"]');
      await over(`${lang} pain`);
      await page.click('[data-act="r:painNo"]');
      await page.click('[data-act="r:quit"]');
    }
  }
};

const DAYS_BAD = { [key(-1)]: { f: 0 } };
const SEEDS = {
  'first steps, then everything is still there after a reload': null,
  'data from the previous version is copied, and left where it was': { old: { health_os_workouts_v10: [{ id: 1, date: iso(-3), kind: 'gym', type: 'WORK_GYM', durationMin: 30, sets: [{ exerciseId: 'leg_press', weight: 60, reps: 10, feel: 'ok' }] }, { id: 2, date: iso(-4), kind: 'walk', durationMin: 32 }], health_os_back_v1: { [key(-3)]: 7 }, health_os_settings_v12: { restSec: 90 } } },
  'export, erase, import; old and broken backups': { db: DB({ log: [{ id: 'z', date: iso(-1), kind: 'walk', min: 12 }], days: DAYS_BAD }) },
  'keyboard reaches the map, the summit asks for a new destination': { db: DB({ own: Object.fromEntries('walk20 side30 walk30 steps20 carry8 walk45 pack4 squat10 walk60 carry12 pack8 steps30 walk90 half'.split(' ').map((k) => [k, key(-9)])), seen: Object.fromEntries('walk20 side30 walk30 steps20 carry8 walk45 pack4 squat10 walk60 carry12 pack8 steps30 walk90 half'.split(' ').map((k) => [k, 1])) }) }
};

async function one(browser, name, fn, url) {
  // Horloge simulée sur de longues durées : sans animation, sinon chaque image est rejouée
  const long = /^(hands-free|rower: intervals)/.test(name), small = name.startsWith('small'), real = name.startsWith('works offline');
  const ctx = await browser.newContext({ viewport: small ? { width: 320, height: 568 } : { width: 390, height: 844 }, locale: 'fr-FR', acceptDownloads: true, reducedMotion: long ? 'reduce' : 'no-preference', serviceWorkers: real ? 'allow' : 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  page.setDefaultTimeout(5000);
  let t = NOW.getTime();
  if (!real) await page.clock.install({ time: NOW });
  const seed = name in SEEDS ? SEEDS[name] : { db: DB() };
  await page.addInitScript((s) => {
    if (s && !sessionStorage.seeded) { sessionStorage.seeded = 1; if (s.db) localStorage.setItem('cairn_v1', JSON.stringify(s.db)); for (const k in s.old || {}) localStorage.setItem(k, JSON.stringify(s.old[k])); }
    window.said = [];
    if (window.speechSynthesis) speechSynthesis.speak = (u) => window.said.push(u.text);
    // Faux moniteur PM5 : mêmes identifiants et mêmes trames que la spécification
    const subs = {};
    const chr = (id) => ({ addEventListener: (_, f) => { subs[id] = f; }, startNotifications: async () => {} });
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: async (o) => { if (o.filters[0].namePrefix !== 'PM5') throw new Error('filtre'); return { addEventListener() {}, gatt: { disconnect() {}, connect: async () => ({ getPrimaryService: async (u) => { if (!u.startsWith('ce060030')) throw new Error(u); return { getCharacteristic: async (c) => chr(c.slice(4, 8)) }; } }) } }; } } });
    window.pm5 = (w, spm) => {
      const a = new DataView(new ArrayBuffer(17)), b = new DataView(new ArrayBuffer(15));
      a.setUint8(5, spm); a.setUint8(6, 255); a.setUint16(7, 14000, true); b.setUint16(3, w, true); b.setUint16(7, 5, true);
      subs['0032']({ target: { value: a } }); subs['0036']({ target: { value: b } });
    };
  }, seed);
  await page.goto(url);
  await page.waitForSelector('main');
  const raw = (k) => page.evaluate((x) => localStorage.getItem(x), k);
  try {
    await fn({
      page, ctx, raw, db: async () => JSON.parse(await raw('cairn_v1')), said: () => page.evaluate(() => window.said),
      run: async (s) => { t += s * 1000; await page.clock.runFor(s * 1000); },
      jump: async (s) => { for (let left = s; left > 0; left -= 864000) await page.clock.fastForward(Math.min(left, 864000) * 1000); },
      dl: async (go) => { const [d] = await Promise.all([page.waitForEvent('download'), go()]); return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), 'utf8') }; }
    });
    assert.deepEqual(errors, []);
    return [name, null];
  } catch (e) { return [name, `${e.message.split('\n').slice(0, 12).join('\n')}${errors.length ? `\n  page: ${errors.join(' | ')}` : ''}`]; } finally { await ctx.close(); }
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch(), url = `http://localhost:${server.address().port}/`;
  const todo = Object.entries(tests).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
  let bad = 0;
  const work = async () => { for (let n; (n = todo.shift());) { const [name, err] = await one(browser, ...n, url); console.log(err ? `ÉCHEC  ${name}\n  ${err}` : `ok     ${name}`); if (err) bad += 1; } };
  await Promise.all(Array.from({ length: 4 }, work));
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})();
