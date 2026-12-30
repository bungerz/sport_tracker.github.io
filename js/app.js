// ============================================================
// Point d'entrée : rendu, actions, cycle de vie
// ============================================================

import { S, commit, persist, setRenderer, addEntry, removeEntry, exportData, importData, resetAll } from './store.js';
import { render, feedback, toast, dayKey, fromKey, addDays, clamp } from './lib.js';
import { L, setLang, onLangChange } from './i18n.js';
import { todayView, routeView, movesView, setupView, sheetView, tabs, plan } from './views.js';
import { startMoves, startRow, startWalk, startBreak, sessionView, runAction, revive, tick, beat } from './session.js';
import { mountFigures } from './figures.js';
import { stones, marksOf } from './route.js';
import { newTrial, trialResult, trialWeek } from './engine.js';
import { kindName, LOGGABLE } from './moves.js';
import { buildIcs } from './calendar.js';

const root = document.getElementById('app');
let was = { sheet: '', view: '' };

// ---------- Rendu ----------
function draw() {
  Object.assign(feedback.settings, { sound: S.set.sound, haptics: S.set.haptics, voice: S.set.voice });
  if (!S.ready && !S.setup) S.setup = { step: 0, dest: S.dest, walk: S.base.walk, gym: S.set.gym, home: S.set.home, rower: S.set.rower, bw: S.bw };
  if (S.ready && !S.run) celebrate();
  const sheet = S.sheet ? `${S.sheet.type}|${S.sheet.id || ''}` : '', view = S.run ? `run|${S.run.phase}|${S.run.i ?? ''}` : S.setup ? `setup|${S.setup.step}` : S.tab;
  const top = sheet && sheet === was.sheet ? root.querySelector('.sheet-body')?.scrollTop : 0;
  const el = document.activeElement?.closest?.('[data-act]'), sel = el && `[data-act="${CSS.escape(el.dataset.act)}"]${el.dataset.v != null ? `[data-v="${CSS.escape(el.dataset.v)}"]` : ''}`;
  const page = S.run ? sessionView() : S.setup ? setupView() : [{ today: todayView, route: routeView, moves: movesView }[S.tab](), tabs()];
  root.innerHTML = render(page) + render(sheetView());
  root.classList.toggle('still', sheet === was.sheet);
  document.body.classList.toggle('lock', !!S.run || !!S.sheet);
  const body = root.querySelector('.sheet-body');
  if (body && top) body.scrollTop = top;
  if (sheet && sheet !== was.sheet) root.querySelector('.sheet header button')?.focus({ preventScroll: true });
  else if (sel) root.querySelector(sel)?.focus({ preventScroll: true });
  if (view !== was.view) window.scrollTo(0, 0);
  was = { sheet, view };
  mountFigures(root, beat());
  syncWake(!!S.run);
  syncTicker();
}
setRenderer(draw);

/** Une pierre vient d'être posée : on la montre une fois. */
function celebrate() {
  const got = stones(S), fresh = Object.keys(got).filter((id) => !S.seen[id]);
  for (const m of marksOf(S)) if (!got[m.id]) delete S.seen[m.id];
  if (!fresh.length || S.sheet) return;
  fresh.forEach((id) => { S.seen[id] = 1; });
  S.sheet = { type: 'stone', ids: fresh };
  feedback.success();
  persist();
}
const hush = () => Object.keys(stones(S)).forEach((id) => { S.seen[id] = 1; });

// ---------- Écran allumé pendant une séance ----------
let wake = null;
async function syncWake(want) {
  try {
    if (want && !wake && 'wakeLock' in navigator && document.visibilityState === 'visible' && S.run?.kind !== 'walk') {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    } else if (!want && wake) { await wake.release(); wake = null; }
  } catch (e) { wake = null; }
}
let ticker = null;
function syncTicker() {
  if (S.run && !ticker) ticker = setInterval(() => { if (tick()) commit(); }, 250);
  else if (!S.run && ticker) { clearInterval(ticker); ticker = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return persist();
  const changed = S.day !== dayKey();
  if (changed) Object.assign(S, { day: dayKey(), force: null, swaps: {}, open: null, after: false });
  if (changed || S.run) { tick(); draw(); }
});

// ---------- Actions ----------
const save = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const setPlace = (o, v) => { o.gym = v !== 'home'; o.home = v !== 'gym'; };
const setAnswer = (day, f) => { S.days[day] = { f }; };
function startFlare() {
  setAnswer(S.day, 2);
  Object.assign(S, { flare: { since: S.day }, trial: null, force: null, open: null });
}

const actions = {
  tab(v) { if (S.tab === v) window.scrollTo({ top: 0, behavior: 'smooth' }); S.tab = v; commit(); },
  open(v) { S.open = v; feedback.tap(); commit(); },
  answer(v) { setAnswer(S.day, Number(v)); S.after = v === '2' && !S.flare && !S.stop; S.sheet = null; feedback.tap(); commit(); },
  dayF(v) { const [k, f] = v.split('|'); if (S.days[k]?.f === Number(f)) delete S.days[k]; else setAnswer(k, Number(f)); feedback.tap(); commit(); },
  after(v) {
    Object.assign(S, { after: false, sheet: null });
    if (v === 'flare') { startFlare(); S.tab = 'today'; }
    if (v === 'leg') { setAnswer(S.day, 2); S.stop = { since: S.day }; }
    commit();
    window.scrollTo(0, 0);
  },
  resume() { S.stop = null; commit(); },
  flareEnd() {
    if (S.flare.since < S.day) S.flares.push({ from: S.flare.since, to: S.day });
    S.flare = null;
    commit();
    toast(L('On repart doucement.', 'Back on the trail, gently.'), 'ok');
  },
  trialStart(v) { Object.assign(S, { trial: newTrial(v, S.day), sheet: null, tab: 'today' }); commit(); toast(L(`Essai lancé : ${kindName(v).toLowerCase()}, semaine 1 ${trialWeek(S.trial, S.day).on ? 'avec' : 'sans'}.`, `Trial started: ${kindName(v).toLowerCase()}, week 1 ${trialWeek(S.trial, S.day).on ? 'with' : 'without'}.`), 'ok'); },
  trialNo(v) { S.trials.unshift({ kind: v, end: S.day, r: { verdict: 'short', b1: 0, n1: 0, b2: 0, n2: 0 }, no: true }); commit(); },
  trialStop() { if (!confirm(L('Abandonner cet essai ?', 'Drop this trial?'))) return; Object.assign(S, { trial: null, sheet: null }); commit(); },
  trialEnd(v) {
    const { kind } = S.trial;
    S.trials.unshift({ kind, end: S.day, r: trialResult(S, S.trial) });
    if (v === 'drop') S.avoid[kind] = dayKey(addDays(fromKey(S.day), 42));
    S.trial = null;
    commit();
  },

  min(v) { S.set.min = Number(v); feedback.tap(); commit(); },
  place(v) { S.set.place = v; S.swaps = {}; feedback.tap(); commit(); },
  force(v) { Object.assign(S, { force: v, swaps: {}, sheet: null, open: 'main', tab: 'today' }); if (v === 'row' && S.set.rower !== 'both') S.set.place = S.set.rower; commit(); },
  start() { const m = plan().items.find((i) => i.id === 'main'); if (m.type === 'row') startRow(m); else startMoves(m, S.set.place); commit(); },
  walk(v) { const [m, w] = v.split('|').map(Number); startWalk(m, w); commit(); },
  break(v) { startBreak(Number(v)); commit(); },

  sheet(v) {
    const [type, id, ctx, from] = v.split('|');
    const back = S.sheet && ['mark', 'settings'].includes(S.sheet.type) ? S.sheet : null;
    S.sheet = { type, id, ctx, from, back, ...(type === 'calendar' ? { breaks: ['10:30', '14:30', '16:30'], train: [1, 4], at: '18:30', long: 5 } : {}) };
    feedback.tap();
    commit();
  },
  mark(v) { S.sheet = { type: 'mark', id: v }; commit(); },
  close() { S.sheet = S.sheet?.back || null; commit(); },
  older() { S.sheet.n = (S.sheet.n || 40) + 60; commit(); },
  own(v) { if (S.own[v]) delete S.own[v]; else { S.own[v] = S.day; S.sheet = null; } commit(); },
  dest(v) { S.dest = v; hush(); S.sheet = null; commit(); window.scrollTo(0, 0); },
  swap(v) { const [a, b] = v.split('|'); if (a === b) delete S.swaps[a]; else S.swaps[a] = b; S.sheet = null; commit(); },
  skipMove(v) { if (S.skip[v]) delete S.skip[v]; else { S.skip[v] = true; toast(L('Mis de côté.', 'Set aside.')); } S.swaps = {}; S.sheet = null; commit(); },

  log(v) { const [kind, min, w, day] = v.split('|'); S.sheet = { type: 'log', kind, min: Number(min), kg: Number(w), day: day || S.day }; commit(); },
  logKind(v) { S.sheet.kind = v; S.sheet.min = LOGGABLE.find(([k]) => k === v)[1]; commit(); },
  logSet(v) { const [k, d] = v.split('|'), s = S.sheet; s[k] = clamp((s[k] ?? (k === 'watts' ? 80 : 0)) + Number(d), k === 'min' ? 5 : 0, k === 'min' ? 900 : k === 'kg' ? 40 : 600); feedback.tap(); commit(); },
  logDay(v) { S.sheet.day = v; commit(); },
  logSave() {
    const s = S.sheet;
    addEntry({ kind: s.kind, min: s.min, ...(['walk', 'hike'].includes(s.kind) && s.kg ? { kg: s.kg } : {}), ...(s.kind === 'row' ? { watts: s.watts || 80 } : {}) }, s.day === S.day ? new Date() : fromKey(s.day));
    Object.assign(S, { sheet: null, force: null });
    toast(L(`${kindName(s.kind)} : noté.`, `${kindName(s.kind)}: logged.`), 'ok');
    commit();
  },
  del(v) { if (!confirm(L('Supprimer cette activité ?', 'Delete this activity?'))) return; removeEntry(v); commit(); },

  calDay(v) { const n = Number(v), t = S.sheet.train; S.sheet.train = t.includes(n) ? t.filter((x) => x !== n) : [...t, n]; commit(); },
  calLong(v) { S.sheet.long = v === '' ? null : Number(v); commit(); },
  calSave() { const { breaks, train, at, long } = S.sheet; save(new Blob([buildIcs({ breaks: breaks.filter(Boolean), train, at: at || '18:30', long, url: location.href.split(/[?#]/)[0] })], { type: 'text/calendar' }), 'cairn.ics'); toast(L('Ouvre le fichier pour l’ajouter à ton calendrier.', 'Open the file to add it to your calendar.'), 'ok'); },

  lang(v) { setLang(v); },
  where(v) { setPlace(S.set, v); if (v !== 'both') S.set.place = v; S.swaps = {}; commit(); },
  rower(v) { S.set.rower = v; commit(); },
  rest(v) { S.set.rest = Number(v); commit(); },
  toggle(k) { S.set[k] = !S.set[k]; commit(); if (S.set[k] && k === 'sound') feedback.tone(660, 0.2); if (S.set[k] && k === 'voice') feedback.say(L('Voix activée.', 'Voice on.')); },
  export() { save(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }), `cairn-${dayKey()}.json`); },
  wipe() { if (!confirm(L('Effacer toutes tes séances et tes pierres ? Exporte d’abord une sauvegarde.', 'Erase all your sessions and stones? Export a backup first.'))) return; resetAll(); commit(); },

  setup(v) {
    const [k, x] = v.split('|'), u = S.setup;
    if (k === 'step') u.step = Number(x);
    else if (k === 'place') setPlace(u, x);
    else if (k === 'bw') u.bw = clamp(u.bw + Number(x), 35, 250);
    else if (k === 'end') {
      Object.assign(S, { ready: true, dest: u.dest, base: { walk: u.walk }, bw: u.bw, since: S.day, setup: null, tab: 'today' });
      Object.assign(S.set, { gym: u.gym, home: u.home, rower: u.rower, place: u.gym ? (u.home ? S.set.place : 'gym') : 'home' });
      hush();
      feedback.success();
    } else u[k] = k === 'walk' ? Number(x) : x;
    commit();
  }
};

// ---------- Événements ----------
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  feedback.unlock();
  const { act, v } = el.dataset;
  if (act.startsWith('r:')) return runAction(act.slice(2), v);
  if (Object.hasOwn(actions, act)) { e.preventDefault(); actions[act](v); }
});
// Le contour de sélection ne sert qu'au clavier
addEventListener('pointerdown', () => document.body.classList.add('ptr'), true);
addEventListener('keydown', () => document.body.classList.remove('ptr'), true);
root.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-act]')) { e.preventDefault(); actions[e.target.dataset.act](e.target.dataset.v); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.sheet) actions.close(); });

root.addEventListener('change', async (e) => {
  const { input, k } = e.target.dataset;
  if (input === 'logday') { if (e.target.value && e.target.value <= S.day) actions.logDay(e.target.value); return; }
  if (input === 'cal') { const [a, i] = k.split('|'); if (i == null) S.sheet[a] = e.target.value; else S.sheet[a][i] = e.target.value; return; }
  if (input !== 'import') return;
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const next = JSON.parse(await file.text());
    if (S.log.length && !confirm(L('Remplacer les données de ce téléphone par cette sauvegarde ?', 'Replace the data on this phone with this backup?'))) { e.target.value = ''; return; }
    const before = structuredClone(exportData());
    let n;
    try { n = importData(next); hush(); commit(); } catch (err) { importData(before); commit(); throw err; }
    toast(L(`${n} ${n > 1 ? 'séances importées' : 'séance importée'}`, `${n} ${n > 1 ? 'sessions' : 'session'} imported`), 'ok');
  } catch (err) { toast(L('Fichier illisible : rien n’a changé.', 'Unreadable file: nothing changed.'), 'err'); }
});
onLangChange(() => commit());

// ---------- Démarrage ----------
revive();
try { draw(); } catch (e) { console.error(e); Object.assign(S, { run: null, sheet: null }); draw(); } // une séance abîmée ne bloque jamais l'app
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
