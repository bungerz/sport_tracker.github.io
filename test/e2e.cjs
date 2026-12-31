// Parcours complets dans un vrai navigateur : node test/e2e.cjs [filtre]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  if (q.url.split('?')[0] === '/index.html') { r.writeHead(308, { location: '/' }); return r.end(); } // comme Cloudflare Pages
  const f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(b); });
});

const NOW = new Date(2027, 0, 4, 18); // lundi 4 janvier 2027, 18 h
const SAT = new Date(2027, 0, 9, 10); // samedi, 10 h
const iso = (n, h = 19) => { const d = new Date(NOW); d.setDate(d.getDate() + n); d.setHours(h); return d.toISOString(); };
const key = (n) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const DB = (x = {}) => ({ v: 2, ready: true, since: key(0), train: [0, 2, 4], trip: { date: key(33) }, bw: 70, log: [], days: {}, seen: {}, set: { voice: true, count: true }, ...x });
const START = '[data-act=start]:not([data-v])';
/** Va au bout de la séance en touchant seulement « Je suis en place ». Renvoie le nombre de touches. */
async function through(page, run) {
  let taps = 0;
  for (let i = 0; i < 140 && !(await page.locator('[data-act="r:save"]').count()); i++) {
    if (await page.locator('.run.ready').count()) { await page.click('[data-act="r:go"]'); taps += 1; }
    await run(20);
  }
  return taps;
}
/** Passe les exercices jusqu'à celui-ci. */
async function skipTo(page, name) {
  for (let i = 0; i < 14 && (await page.textContent('.r-body h1')) !== name; i++) await page.evaluate(() => { const b = document.querySelector('[data-act="r:skip"],[data-act="r:swap"]'); b.dataset.act = 'r:skip'; b.click(); });
  assert.equal(await page.textContent('.r-body h1'), name);
}

const tests = {
  async 'three questions, then everything is still there after a reload'({ page, db }) {
    await page.click('[data-act=bw][data-v="1"]');
    await page.fill('[data-input=trip]', key(33));
    await page.locator('[data-input=trip]').blur();
    await page.click('[data-act=train][data-v="2"]');
    assert.equal(await page.locator('.setup .go').isDisabled(), true);
    await page.click('[data-act=train][data-v="3"]');
    await page.click('.setup .go');
    assert.match(await page.textContent('.setup'), /15 ou le 112/);
    await page.click('.setup .go');
    await page.click('[data-act=answer][data-v="1"]');
    await page.reload();
    const d = await db();
    assert.deepEqual([d.ready, d.bw, d.trip.date, d.train, d.days[key(0)].f], [true, 76, key(33), [0, 3, 4], 1]);
    assert.equal(await page.locator('.said.f1').count(), 1);
    assert.match(await page.textContent('.sign'), /Ski dans 33 jours/);
    assert.equal(await page.locator('.day').count(), 1); // une seule chose à faire
  },

  async 'hands-free session: one tap per move, the voice counts and moves on'({ page, db, said, run }) {
    await page.click(START);
    const taps = await through(page, run), spoken = await said();
    assert.equal(taps, 10); // socle 4, muscle 4, fin 2
    for (const w of ['1', '2', 'Repos.', 'Change de côté.', 'Tiens.', 'Marche.', 'Tapis en pente.', 'Terminé. Bravo.']) assert.ok(spoken.some((s) => s.startsWith(w)), `voix : ${w}`);
    assert.ok(spoken.some((s) => /8 minutes, pente 4 %/.test(s)), 'dose du tapis');
    assert.equal(await page.locator('.recap li').count(), 6); // le socle ne se note pas
    await page.click('[data-act="r:feel"][data-v="leg_press|hard"]');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0], of = (id) => w.sets.filter((s) => s.id === id);
    assert.deepEqual([w.kind, w.plan, w.sets.length], ['strength', 'A', 14]);
    assert.deepEqual([of('leg_press').map((s) => s.feel), of('incline_walk')[0].r, of('bird_dog')[0].feel], [['hard', 'hard'], 480, undefined]);
    assert.ok(w.min >= 25 && w.min <= 40, `durée ${w.min}`);
    assert.match(await page.textContent('.day'), /C’est fait/);
    assert.match(await page.textContent('.day'), /mercredi/);
    assert.match(await page.textContent('.week'), /1 \/ 3/);
  },

  async 'no time: ten minutes at home, the full session slides to the next day'({ page, db, run, jump }) {
    await page.click('[data-act=start][data-v=short]');
    assert.equal(await through(page, run), 8);
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.deepEqual([w.kind, w.sets.length], ['care', 8]);
    assert.ok(w.min >= 7 && w.min <= 13, `durée ${w.min}`);
    assert.match(await page.textContent('.day'), /demain/);
    assert.match(await page.textContent('.week'), /0 \/ 3/);
    await jump(24 * 3600);
    await page.reload();
    assert.match(await page.textContent('.day'), /Séance de ce soir/);
  },

  async 'stopping after the back base counts as ten minutes, not as a session'({ page, db, run }) {
    await page.click(START);
    for (let i = 0; i < 40 && (await page.locator('.run header span').textContent()) !== '5 / 10'; i++) { if (await page.locator('.run.ready').count()) await page.click('[data-act="r:go"]'); await run(20); }
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log.map((w) => [w.kind, w.sets.length]), [['care', 4]]);
  },

  async 'a set cut short only counts what was done; own-pace mode works'({ page, db, run }) {
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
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
    await page.click('[data-act="r:stop"]');
    assert.equal(await page.locator('.run.rest').count(), 1);
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.equal(w.kind, 'strength');
    assert.ok(w.sets[0].r <= n + 1 && w.sets[0].r > 0);
    await page.click('[data-v=settings]');
    await page.click('[data-act=toggle][data-v=count]');
    await page.click('.sheet header .ib');
    await page.click('.days button >> nth=0');
    await page.click('.sheet [data-act=del]');
    await page.click('.sheet header .ib');
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
    await page.click('[data-act="r:go"]');
    await run(7);
    assert.equal(await page.locator('.run.free').count(), 1);
    await page.click('[data-act="r:stop"]');
    assert.equal(await page.locator('.run.rest').count(), 1);
  },

  async 'machine taken: the app picks the replacement and its load'({ page, db, run }) {
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
    await page.click('[data-act="r:swap"]');
    assert.equal(await page.textContent('.r-body h1'), 'Goblet squat');
    await page.click('[data-act="r:swap"]');
    assert.equal(await page.textContent('.r-body h1'), 'Montée sur banc'); // jamais retour à la machine prise
    await page.click('[data-act="r:go"]');
    await run(90);
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    const s = (await db()).log[0].sets[0];
    assert.deepEqual([s.id, s.r > 0], ['step_up', true]);
  },

  async 'pain: the move is dropped, leg pain pauses training'({ page, db }) {
    await page.click('[data-act=start][data-v=short]');
    const first = await page.textContent('.r-body h1');
    await page.click('[data-act="r:pain"]');
    await page.click('[data-act="r:painHere"]');
    const seen = [];
    for (let i = 0; i < 10 && (await page.locator('.run.ready').count()); i++) { seen.push(await page.textContent('.r-body h1')); if (i === 5) break; await page.click('[data-act="r:skip"]'); }
    assert.ok(seen.length === 6 && !seen.includes(first), seen.join()); // pas de retour au deuxième tour
    await page.click('[data-act="r:pain"]');
    await page.click('[data-act="r:painLeg"]');
    await page.click('[data-act="r:save"]');
    assert.equal(await page.locator('.card.stop').count(), 1);
    assert.equal(await page.locator('.day').count(), 0);
    assert.match(await page.textContent('.card.stop'), /15 ou le 112/);
    assert.equal((await db()).log[0].hurt.length, 2);
    await page.click('[data-act=resume]');
    assert.equal(await page.locator('.day').count(), 1);
  },

  async 'closing the app mid-session: resume, or save what was done hours later'({ page, db, run, jump }) {
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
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

  async 'rest day: one card, an optional walk that runs with the screen off'({ page, db, jump, run }) {
    assert.match(await page.textContent('.day'), /Repos/);
    assert.equal(await page.locator('.day .go').count(), 0);
    await page.click('[data-act=walk]');
    await jump(21 * 60);
    await run(1);
    await page.click('[data-act="r:end"]');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.deepEqual([w.kind, w.min], ['walk', 21]);
    assert.match(await page.textContent('.day'), /21 min/);
  },

  async 'a stone waits for the next answer: laid when the back is fine, not when it paid for it'({ page, jump, run }) {
    await page.click(START);
    await page.click('[data-act="r:skip"]');
    assert.match(await page.textContent('.r-body h1'), /Gainage latéral/);
    await page.click('[data-act="r:reps"][data-v="1"]');
    await page.click('[data-act="r:go"]');
    await run(70);
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    assert.equal(await page.locator('.sheet.stone').count(), 0); // rien ce soir
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.stack li').count(), 0);
    assert.match(await page.textContent('.rows [data-v=side25]'), /à confirmer/);
    await page.click('.rows [data-v=side25]');
    assert.match(await page.textContent('.sheet.mark'), /prochaine réponse/);
    await page.click('.sheet header .ib');
    await jump(24 * 3600);
    await page.reload();
    await page.click('[data-act=answer][data-v="0"]');
    assert.match(await page.textContent('.sheet.stone'), /Gainage latéral 25 s/);
    await page.click('.sheet .go');
    await page.click('.said');
    await page.click('.sheet [data-act=answer][data-v="2"]');
    await page.click('[data-act=after][data-v=day]');
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.stack li').count(), 0);
  },

  async 'reps really done: corrected during the rest, and at the end'({ page, db, run }) {
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 12 && !(await page.locator('.run.rest').count()); i++) await run(5);
    assert.match(await page.textContent('.steppers'), /10\s*répétitions faites/);
    for (let i = 0; i < 3; i++) await page.click('[data-act="r:got"][data-v="0|-1"]');
    for (let i = 0; i < 40 && !(await page.locator('.run.ready').count()); i++) await run(5);
    await page.click('[data-act="r:quit"]');
    assert.match(await page.textContent('.recap .fix'), /7 · 10/);
    await page.click('.recap .fix');
    await page.click('[data-act="r:got"][data-v="1|-1"]');
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log[0].sets.map((s) => s.r), [7, 9]);
  },

  async 'core stage: press and row alternate, still one tap per move'({ page, db, said, run }) {
    assert.match(await page.textContent('.plan'), /Développé incliné et rowing buste appuyé/);
    await page.click(START);
    await skipTo(page, 'Développé incliné');
    assert.match(await page.textContent('.r-body'), /En alternance avec\s:\sRowing/);
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 12 && !(await page.locator('.run.rest').count()); i++) await run(5);
    assert.match(await page.textContent('.steppers'), /Développé incliné · répétitions faites/); // le suivant affiché est le rowing
    const taps = await through(page, run);
    assert.equal(taps, 2); // après le développé : rowing, valise
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log[0].sets.map((s) => s.id), ['incline_db_bench_press', 'chest_supported_db_row', 'incline_db_bench_press', 'chest_supported_db_row', 'suitcase_carry', 'suitcase_carry']);
    assert.ok((await said()).some((s) => /Rowing buste appuyé. Série 2/.test(s)));
  },

  async 'core stage: bench taken or pain inside the pair, the other move goes on'({ page, db, run }) {
    await page.click(START);
    await skipTo(page, 'Développé incliné');
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 30 && !(await page.locator('.run.ready').count()); i++) await run(5);
    assert.equal(await page.textContent('.r-body h1'), 'Rowing buste appuyé');
    await page.click('[data-act="r:swap"]'); // le développé est commencé : on le finit
    assert.equal(await page.textContent('.r-body h1'), 'Développé incliné');
    await page.click('[data-act="r:go"]');
    for (let i = 0; i < 30 && !(await page.locator('.run.ready').count()); i++) await run(5);
    assert.equal(await page.textContent('.r-body h1'), 'Tirage vertical');
    await page.click('[data-act="r:pain"]');
    await page.click('[data-act="r:painHere"]');
    assert.equal(await page.textContent('.r-body h1'), 'Marche de la valise');
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    const w = (await db()).log[0];
    assert.deepEqual([w.sets.map((s) => s.id), w.hurt], [['incline_db_bench_press', 'incline_db_bench_press'], ['lat_pulldown']]);
  },

  async 'core stage: a move swapped in the second round adds no set'({ page, db, raw, run }) { // développé, rowing, développé
    await page.click(START);
    await skipTo(page, 'Développé incliné');
    const done = async () => JSON.parse(await raw('cairn_run_v1')).done.length;
    for (let i = 0; i < 60 && await done() < 3; i++) { if (await page.locator('.run.ready').count()) await page.click('[data-act="r:go"]'); await run(5); }
    await page.click('[data-act="r:redo"]');
    await page.click('[data-act="r:swap"]');
    assert.equal(await page.textContent('.r-body h1'), 'Pompes inclinées');
    await through(page, run);
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log[0].sets.map((s) => s.id).slice(0, 4), ['incline_db_bench_press', 'chest_supported_db_row', 'incline_pushup', 'chest_supported_db_row']);
    assert.equal((await db()).log[0].sets.filter((s) => s.id === 'chest_supported_db_row').length, 2);
  },

  async 'muscle stage: the main lifts at your own pace, the rest hands-free'({ page, db, run }) {
    await page.click(START);
    await skipTo(page, 'Presse à cuisses');
    await page.click('[data-act="r:go"]');
    await run(7);
    assert.equal(await page.locator('.run.free').count(), 1);
    await run(120); // rien ne presse
    assert.equal(await page.locator('.run.free').count(), 1);
    await page.click('[data-act="r:stop"]');
    await page.click('[data-act="r:got"][data-v="0|-1"]');
    await run(97);
    assert.equal(await page.locator('.run.free').count(), 1); // 90 s de repos, puis la série suivante
    await page.click('[data-act="r:quit"]');
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log[0].sets.map((s) => s.r), [9]);
  },

  async 'weekend: the long walk is the thing to do, until it is done'({ page, db, jump, run }) {
    assert.match(await page.textContent('.day'), /La grande marche/);
    await page.click('.day .go');
    await jump(31 * 60);
    await run(1);
    await page.click('[data-act="r:end"]');
    await page.click('[data-act="r:save"]');
    assert.deepEqual((await db()).log.map((w) => [w.kind, w.min]), [['walk', 31]]);
    assert.equal(await page.locator('.day .go').count(), 0);
  },

  async 'ski: rest before, tips on the day, the outing ends the stage'({ page, db }) {
    assert.match(await page.textContent('.day'), /Bonne sortie/);
    await page.click('.day .go');
    await page.click('[data-act=logSave]');
    assert.match(await page.textContent('.sheet.stone'), /Étape terminée/);
    await page.click('.sheet .go');
    assert.match(await page.textContent('.day'), /Belle sortie/);
    assert.deepEqual((await db()).log.map((w) => [w.kind, w.min]), [['ski', 90]]);
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.phases .on').count(), 1);
  },

  async 'ski day gone by: asked once, then the programme goes on'({ page, db }) {
    await page.click('[data-act=tripEnd]');
    assert.equal((await db()).trip.done, true);
    assert.equal(await page.locator('[data-act=tripEnd]').count(), 0);
    assert.match(await page.textContent('.day'), /Séance de ce soir/);
    await page.click('[data-act=tab][data-v=route]');
    assert.match(await page.textContent('.phases .on'), /Tronc solide/);
    assert.equal(await page.locator('.m-full g[data-v=ski]').count(), 0);
  },

  async 'flare: three stages, then back to the plan'({ page, db, jump, run }) {
    await page.click('[data-act=answer][data-v="2"]');
    await page.click('[data-act=after][data-v=flare]');
    assert.match(await page.textContent('.sign'), /1 sur 3/);
    await page.click('[data-act=start][data-v=flare]');
    await through(page, run);
    await page.click('[data-act="r:save"]');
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
    assert.match(await page.textContent('.day'), /allégé/);
  },

  async 'set aside a move, log, correct a day, delete'({ page, db }) {
    await page.click('.day .moves button >> nth=0');
    await page.click('[data-act=skipMove]');
    assert.deepEqual(Object.keys((await db()).skip), ['leg_press']);
    assert.match(await page.textContent('.day .moves b >> nth=0'), /Goblet squat/);
    await page.click('.days button >> nth=0');
    await page.click('.sheet [data-act=log]');
    await page.click('[data-act=logKind][data-v=hike]');
    await page.click(`[data-act=logDay][data-v="${key(-1)}"]`);
    await page.click('[data-act=logSave]');
    await page.click('[data-act=tab][data-v=route]');
    await page.click(`.grid12 [data-v="day|${key(-1)}"]`);
    await page.click(`[data-act=dayF][data-v="${key(-1)}|1"]`);
    let d = await db();
    assert.deepEqual([d.log[0].kind, d.log[0].min, d.days[key(-1)].f], ['hike', 120, 1]);
    await page.click('.sheet [data-act=del]');
    d = await db();
    assert.equal(d.log.length, 0);
  },

  async 'settings: weight, ski day and evenings can change'({ page, db }) {
    await page.click('[data-v=settings]');
    await page.click('[data-act=bw][data-v="-1"]');
    await page.click('[data-act=train][data-v="4"]');
    assert.deepEqual((await db()).train, [0, 2, 4]); // tant qu'il en manque un, rien ne change
    await page.click('[data-act=train][data-v="5"]');
    await page.focus('[data-input=trip]');
    await page.keyboard.type('02122027');
    const d = await db();
    assert.deepEqual([d.bw, d.train, d.trip.date], [69, [0, 2, 5], await page.inputValue('[data-input=trip]')]);
    assert.match(d.trip.date, /^2027-(02-12|12-02)$/); // au clavier, la saisie va au bout
    await page.click('.sheet header .ib');
    assert.match(await page.textContent('.phases, .day'), /Séance de ce soir/);
  },

  async 'data from the previous version is copied, and left where it was'({ page, db, raw }) {
    assert.equal(await page.locator('.setup').count(), 1);
    await page.click('.setup .go');
    assert.match(await page.textContent('.setup'), /3 activités retrouvées/);
    await page.click('.setup .go');
    const d = await db();
    assert.deepEqual([d.log.length, d.days[key(-3)].f], [3, 2]);
    assert.equal(JSON.parse(await raw('health_os_workouts_v10')).length, 3);
    assert.equal(await page.locator('.sheet.stone').count(), 0);
    await page.click('[data-act=tab][data-v=route]');
    assert.match(await page.textContent('.entries'), /Rameur/); // l'ancien rameur reste lisible
  },

  async 'export, erase, import; old and broken backups'({ page, db, dl }) {
    await page.click('[data-v=settings]');
    const file = await dl(() => page.click('[data-act=export]'));
    assert.match(file.name, /^cairn-2027-01-04\.json$/);
    await page.click('[data-act=wipe]');
    assert.equal((await db()).log.length, 0);
    for (let i = 0; i < 2; i++) await page.click('.setup .go');
    const load = async (text, says) => { await page.click('[data-v=settings]'); await page.setInputFiles('[data-input=import]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await page.locator('.toast.show', { hasText: says }).waitFor(); };
    await load(file.text, '1 séance');
    let d = await db();
    assert.deepEqual([d.log.length, d.trip.date], [1, key(33)]);
    await load('{"nope":1}', 'illisible');
    assert.equal((await db()).log.length, 1);
    await load(JSON.stringify({ version: 12, workouts: [{ id: 'a', date: iso(-2), kind: 'swim', type: 'SWIM', durationMin: 40 }, { id: 'b', date: iso(-5), kind: 'walk', durationMin: 22 }], back: { [key(-2)]: 5 } }), '2 séances');
    d = await db();
    assert.deepEqual([d.log.length, d.days[key(-2)].f, d.trip.date, d.ready], [2, 1, key(33), true]);
  },

  async 'calendar file downloads'({ page, dl }) {
    await page.click('[data-v=settings]');
    await page.click('[data-act=sheet][data-v=calendar]');
    await page.fill('[data-input=at]', '20:15');
    await page.locator('[data-input=at]').blur();
    const f = await dl(() => page.click('[data-act=calSave]'));
    assert.equal(f.name, 'cairn.ics');
    assert.match(f.text, /T201500/);
  },

  async 'works offline once visited'({ page, ctx }) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await ctx.setOffline(true);
    await page.goto(new URL('/index.html', page.url()).href); // ancien raccourci
    assert.equal(await page.locator('.day').count(), 1);
    await page.goto(new URL('/', page.url()).href);
    await page.click('[data-act=tab][data-v=route]');
    assert.equal(await page.locator('.m-full g[role=button]').count(), 18);
    assert.ok(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('600 20px "Barlow Condensed"'))));
  },

  async 'keyboard reaches the map; the last stone keeps the programme going'({ page }) {
    await page.click('[data-act=tab][data-v=route]');
    await page.focus('.m-full g[data-v=carry16]');
    await page.keyboard.press('Enter');
    await page.click('[data-act=own]');
    assert.match(await page.textContent('.sheet.stone'), /Tu y es/);
    await page.click('.sheet.stone .go');
    await page.click('[data-act=tab][data-v=today]');
    assert.match(await page.textContent('.sign'), /Tu y es arrivé/);
    assert.equal(await page.locator('.day').count(), 1);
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
      await page.click('[data-act=tab][data-v=route]');
      await page.click('[data-act=sheet][data-v=food]');
      await over(`${lang} food`);
      await page.click('.sheet header .ib');
      for (const t of ['route', 'moves', 'today']) { await page.click(`[data-act=tab][data-v=${t}]`); await over(`${lang} ${t}`); }
      await page.click(START);
      await over(`${lang} ready`);
      await page.click('[data-act="r:go"]');
      await over(`${lang} lead`);
      await page.click('[data-act="r:pain"]');
      await over(`${lang} pain`);
      await page.click('[data-act="r:painNo"]');
      await page.click('[data-act="r:quit"]');
      await page.click(START);
      await skipTo(page, { fr: 'Développé incliné', en: 'Incline dumbbell press' }[lang]);
      await over(`${lang} two steppers`);
      await skipTo(page, { fr: 'Tapis en pente', en: 'Incline treadmill' }[lang]);
      await over(`${lang} treadmill`);
      await page.click('[data-act="r:quit"]');
    }
  },

  async 'small phone: the three questions fit'({ page }) {
    for (let i = 0; i < 2; i++) {
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('button, h1, p, input')].filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2; }).map((el) => el.textContent.slice(0, 30)).join()), '');
      await page.click('.setup .go');
    }
    assert.equal(await page.locator('.day').count(), 1);
  }
};

const ALL = 'sess3 side25 sess12 goblet_squat_14 carry12 lat_pulldown_65 sess24 sess36 leg_press_120 incline_db_bench_press_25 lat_pulldown_90 lift12 sess60 leg_press_160 sess100'.split(' ');
const PAST = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, date: iso(-2 * (n - i)), kind: 'strength', plan: 'B', min: 33, sets: [] }));
const SEEDS = {
  'core stage: press and row alternate, still one tap per move': { db: DB({ trip: null }) },
  'core stage: bench taken or pain inside the pair, the other move goes on': { db: DB({ trip: null }) },
  'core stage: a move swapped in the second round adds no set': { db: DB({ trip: null }) },
  'muscle stage: the main lifts at your own pace, the rest hands-free': { db: DB({ trip: null, since: key(-80), log: PAST(36), seen: { sess3: 1, sess12: 1, sess24: 1, sess36: 1 } }) },
  'weekend: the long walk is the thing to do, until it is done': { db: DB({ since: key(5) }) },
  'three questions, then everything is still there after a reload': null,
  'small phone: the three questions fit': null,
  'rest day: one card, an optional walk that runs with the screen off': { db: DB({ log: [{ id: 'y', date: iso(-1), kind: 'strength', min: 33, sets: [] }], since: key(-7) }) },
  'ski: rest before, tips on the day, the outing ends the stage': { db: DB({ since: key(-33), trip: { date: key(0) } }) },
  'ski day gone by: asked once, then the programme goes on': { db: DB({ since: key(-40), trip: { date: key(-3) } }) },
  'data from the previous version is copied, and left where it was': { old: { health_os_workouts_v10: [{ id: 1, date: iso(-3), kind: 'gym', type: 'WORK_GYM', durationMin: 30, sets: [{ exerciseId: 'leg_press', weight: 60, reps: 10, feel: 'ok' }] }, { id: 2, date: iso(-4), kind: 'walk', durationMin: 32 }, { id: 3, date: iso(-5), kind: 'row', type: 'CONCEPT2', durationMin: 18, watts: 90 }], health_os_back_v1: { [key(-3)]: 7 }, health_os_settings_v12: { restSec: 90 } } },
  'export, erase, import; old and broken backups': { db: DB({ log: [{ id: 'z', date: iso(-1), kind: 'walk', min: 12 }], days: { [key(-1)]: { f: 0 } } }) },
  'keyboard reaches the map; the last stone keeps the programme going': { db: DB({ trip: null, own: Object.fromEntries(ALL.map((k) => [k, key(-9)])), seen: Object.fromEntries(ALL.map((k) => [k, 1])) }) }
};

async function one(browser, name, fn, url) {
  // Horloge simulée sur de longues durées : sans animation, sinon chaque image est rejouée
  const long = /^(hands-free|core stage|muscle stage|no time|stopping|flare)/.test(name), small = name.startsWith('small'), real = name.startsWith('works offline');
  const ctx = await browser.newContext({ viewport: small ? { width: 320, height: 568 } : { width: 390, height: 844 }, locale: 'fr-FR', acceptDownloads: true, reducedMotion: long ? 'reduce' : 'no-preference', serviceWorkers: real ? 'allow' : 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  page.setDefaultTimeout(5000);
  const start = name.startsWith('weekend') ? SAT : NOW;
  let t = start.getTime();
  if (!real) await page.clock.install({ time: start });
  const seed = name in SEEDS ? SEEDS[name] : { db: DB() };
  await page.addInitScript((s) => {
    if (s && !sessionStorage.seeded) { sessionStorage.seeded = 1; if (s.db) localStorage.setItem('cairn_v1', JSON.stringify(s.db)); for (const k in s.old || {}) localStorage.setItem(k, JSON.stringify(s.old[k])); }
    window.said = [];
    if (window.speechSynthesis) speechSynthesis.speak = (u) => window.said.push(u.text);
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
