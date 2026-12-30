// ============================================================
// Point d'entrée : rendu, actions, cycle de vie
// ============================================================

import { S, commit, persist, setRenderer, addEntry, removeEntry, exportData, importData, resetAll } from './store.js';
import { render, feedback, toast, dayKey, fromKey, clamp } from './lib.js';
import { L, setLang, onLangChange } from './i18n.js';
import { todayView, routeView, movesView, setupView, sheetView, tabs } from './views.js';
import { startSession, startShort, startWalk, sessionView, runAction, revive, tick, beat } from './session.js';
import { mountFigures } from './figures.js';
import { stones, marksOf, anchorLoads } from './route.js';
import { today, session } from './engine.js';
import { kindName, LOGGABLE } from './moves.js';
import { buildIcs } from './calendar.js';

const root = document.getElementById('app');
let was = { sheet: '', view: '' };

// ---------- Rendu ----------
function draw() {
  Object.assign(feedback.settings, { sound: S.set.sound, haptics: S.set.haptics, voice: S.set.voice });
  if (!S.ready && !S.setup) S.setup = { step: 0, bw: S.bw, trip: S.trip?.date >= S.day ? S.trip.date : null, train: [...S.train] };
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
  if (changed) Object.assign(S, { day: dayKey(), after: false });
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
const setAnswer = (day, f) => { S.days[day] = { f }; };
function startFlare() {
  setAnswer(S.day, 2);
  S.flare = { since: S.day };
}

const actions = {
  tab(v) { if (S.tab === v) window.scrollTo({ top: 0, behavior: 'smooth' }); S.tab = v; commit(); },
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

  start(v) { if (v === 'short') startShort(); else if (v === 'flare') startShort(today(S, S.day).routine); else startSession(); commit(); },
  walk(v) { startWalk(Number(v)); commit(); },
  tripEnd() { S.trip.done = true; commit(); },

  sheet(v) {
    const [type, id, ctx] = v.split('|'), back = S.sheet && ['mark', 'settings'].includes(S.sheet.type) ? S.sheet : null;
    S.sheet = { type, id, ctx, back, ...(type === 'calendar' ? { at: '18:30' } : {}) };
    feedback.tap();
    commit();
  },
  mark(v) { S.sheet = { type: 'mark', id: v }; commit(); },
  close() { S.sheet = S.sheet?.back || null; commit(); },
  older() { S.sheet.n = (S.sheet.n || 40) + 60; commit(); },
  own(v) { if (S.own[v]) delete S.own[v]; else { S.own[v] = S.day; S.sheet = null; } commit(); },
  bw(v) { const o = S.setup || S; o.bw = clamp(o.bw + Number(v), 35, 250); if (!S.setup) anchorLoads(S); feedback.tap(); commit(); },
  train(v) { // trois soirs : un quatrième remplace le plus ancien choisi
    const n = Number(v), o = S.setup || S.sheet, list = o.train || [...S.train];
    o.train = list.includes(n) ? list.filter((x) => x !== n) : [...list, n].slice(-3);
    if (!S.setup && o.train.length === 3) S.train = [...o.train].sort();
    feedback.tap();
    commit();
  },
  skipMove(v) { if (S.skip[v]) delete S.skip[v]; else { S.skip[v] = true; toast(L('Mis de côté.', 'Set aside.')); } S.sheet = null; commit(); },

  log(v) { const [kind, min, day] = v.split('|'); S.sheet = { type: 'log', kind, min: Number(min), day: day || S.day }; commit(); },
  logKind(v) { S.sheet.kind = v; S.sheet.min = LOGGABLE.find(([k]) => k === v)[1]; commit(); },
  logSet(v) { S.sheet.min = clamp(S.sheet.min + Number(v.split('|')[1]), 5, 900); feedback.tap(); commit(); },
  logDay(v) { S.sheet.day = v; commit(); },
  logSave() {
    const { kind, min, day } = S.sheet;
    addEntry({ kind, min }, day === S.day ? new Date() : fromKey(day));
    S.sheet = null;
    toast(L(`${kindName(kind)} : noté.`, `${kindName(kind)}: logged.`), 'ok');
    commit();
  },
  del(v) { if (!confirm(L('Supprimer cette activité ?', 'Delete this activity?'))) return; removeEntry(v); commit(); },

  calSave() { save(new Blob([buildIcs({ train: S.train, at: S.sheet.at || '18:30', min: session(S, S.day).min, url: location.href.split(/[?#]/)[0] })], { type: 'text/calendar' }), 'cairn.ics'); toast(L('Ouvre le fichier pour l’ajouter à ton calendrier.', 'Open the file to add it to your calendar.'), 'ok'); },

  lang(v) { setLang(v); },
  toggle(k) { S.set[k] = !S.set[k]; commit(); if (S.set[k] && k === 'sound') feedback.tone(660, 0.2); if (S.set[k] && k === 'voice') feedback.say(L('Voix activée.', 'Voice on.')); },
  export() { save(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }), `cairn-${dayKey()}.json`); },
  wipe() { if (!confirm(L('Effacer toutes tes séances et tes pierres ? Exporte d’abord une sauvegarde.', 'Erase all your sessions and stones? Export a backup first.'))) return; resetAll(); commit(); },

  setup(v) {
    const u = S.setup;
    if (v === 'end') {
      Object.assign(S, { ready: true, bw: u.bw, base: { bw: u.bw }, train: [...u.train].sort(), trip: u.trip ? { date: u.trip } : null, since: S.day, setup: null, tab: 'today' });
      hush();
      feedback.success();
    } else u.step = Number(v);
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
  const { input } = e.target.dataset;
  // Pas de nouveau rendu ici : il fermerait le sélecteur de date, ou couperait la saisie au clavier
  if (input === 'logday') {
    const v = e.target.value;
    if (v && v <= S.day) { S.sheet.day = v; root.querySelectorAll('[data-act=logDay]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); }
    return;
  }
  if (input === 'trip') {
    const v = e.target.value >= S.day ? e.target.value : null;
    if (S.setup) S.setup.trip = v; else { S.trip = v ? { date: v } : null; persist(); }
    return;
  }
  if (input === 'at') { S.sheet.at = e.target.value; return; }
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
