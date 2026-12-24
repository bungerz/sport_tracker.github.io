// ============================================================
// Point d'entrée : rendu, actions, cycle de vie
// ============================================================

import { S, commit, persist, setRenderer, addWorkout, deleteWorkout, exportData, importData, resetAll } from './store.js';
import { render, feedback, toast, dayKey, fromKey, clamp } from './lib.js';
import { homeView, sheetView, todaysPlan } from './home.js';
import { startSession, sessionView, runAction, swapInRun, reviveSession, tick } from './session.js';
import { activities, move } from './moves.js';
import { careItems, zoneOf, buildLog } from './brain.js';
import { backColor, backWord } from './spine.js';
import { L, setLang, onLangChange } from './i18n.js';

const root = document.getElementById('app');
let lastSheet = '';
let lastPhase = '';

// ---------- Rendu ----------
function draw() {
  Object.assign(feedback.settings, { sound: S.settings.sound, haptics: S.settings.haptics, voice: S.settings.voice });
  const key = S.sheet ? `${S.sheet.type}|${S.sheet.id || ''}` : '';
  const phase = S.run ? `${S.run.phase}|${S.run.idx}` : 'home';
  const keep = {
    sheet: key && key === lastSheet ? root.querySelector('.sheet-body')?.scrollTop : null,
    body: phase === lastPhase ? root.querySelector('.r-body')?.scrollTop : 0
  };
  const focus = document.activeElement?.closest?.('[data-act]');
  const focusSel = focus && `[data-act="${CSS.escape(focus.dataset.act)}"]${focus.dataset.v != null ? `[data-v="${CSS.escape(focus.dataset.v)}"]` : ''}`;

  root.innerHTML = render(sessionView() || homeView()) + render(sheetView());
  document.body.classList.toggle('lock', !!S.run || !!S.sheet);
  root.classList.toggle('still', key === lastSheet);

  const body = root.querySelector('.sheet-body');
  if (body) {
    if (keep.sheet != null) body.scrollTop = keep.sheet;
    else if (S.sheet.type === 'history') body.scrollTop = body.scrollHeight; // aujourd'hui est à la base
  }
  const rb = root.querySelector('.r-body');
  if (rb && keep.body) rb.scrollTop = keep.body;
  if (key && key !== lastSheet) root.querySelector('.sheet header button')?.focus({ preventScroll: true });
  else if (focusSel) root.querySelector(focusSel)?.focus({ preventScroll: true });
  if (phase !== lastPhase && (phase === 'home' || lastPhase === 'home')) window.scrollTo(0, 0);
  lastSheet = key;
  lastPhase = phase;
  syncWakeLock(!!S.run);
  syncTicker();
}
setRenderer(draw);

// ---------- Écran allumé pendant une séance ----------
let wakeLock = null;
async function syncWakeLock(want) {
  try {
    if (want && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { wakeLock = null; }
}

// ---------- Horloge ----------
let ticker = null;
function syncTicker() {
  if (S.run && !ticker) ticker = setInterval(() => { if (tick()) commit(); }, 250);
  else if (!S.run && ticker) { clearInterval(ticker); ticker = null; }
}

function rollDay() {
  if (S.day === dayKey()) return false;
  Object.assign(S, { day: dayKey(), editBack: false, draftBack: null, force: null, swaps: {}, again: false });
  return true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return persist();
  const changed = rollDay();
  if (changed || S.run) { tick(); draw(); }
});

// ---------- Actions ----------
const reset = () => { S.force = null; S.swaps = {}; };

const actions = {
  answer() {
    S.back[S.day] = Number(root.querySelector('[data-input="back"]')?.value ?? S.draftBack ?? 2);
    S.draftBack = null;
    S.editBack = false;
    reset();
    feedback.tap();
    commit();
  },
  editBack() { S.editBack = true; commit(); },
  setBack(v) {
    const [day, n] = v.split('|');
    if (S.back[day] === Number(n)) delete S.back[day]; else S.back[day] = Number(n);
    feedback.tap();
    commit();
  },
  flag() { S.flag = { since: S.day }; S.sheet = null; commit(); window.scrollTo(0, 0); },
  unflag() { S.flag = null; commit(); },
  unflagNow() { S.flag = null; commit(); },

  minutes(v) { S.settings.minutes = Number(v); feedback.tap(); commit(); },
  place(v) { S.settings.place = v; reset(); feedback.tap(); commit(); },

  start() {
    const plan = todaysPlan();
    if (!plan) return;
    startSession({ ...plan, planned: true }, S.settings.place);
    commit();
  },
  startCare() {
    startSession({ kind: 'care', zone: zoneOf(S.back, S.day) || 'green', items: careItems('floor', buildLog(S), S.day) }, S.settings.place);
    commit();
  },
  force(v) { S.force = v; S.swaps = {}; S.sheet = null; commit(); },
  againToday() { S.again = true; S.sheet = null; commit(); window.scrollTo(0, 0); },

  sheet(v) { S.sheet = { type: v }; commit(); },
  close() { S.sheet = S.sheet?.back || null; commit(); },
  moreDays() { S.sheet.days = (S.sheet.days || 45) + 60; commit(); },
  guide(v) {
    const [id, ctx] = v.split('|');
    const from = S.sheet?.type === 'library' ? S.sheet : null; // la croix ramène à la bibliothèque
    S.sheet = { type: 'guide', id, ctx: ctx || 'lib', back: from };
    feedback.tap();
    commit();
  },
  swap(v) {
    const [from, to, ctx] = v.split('|');
    if (ctx === 'run') swapInRun(from, to);
    else {
      const origin = Object.keys(S.swaps).find((k) => S.swaps[k] === from) || from;
      if (origin === to) delete S.swaps[origin]; else S.swaps[origin] = to;
    }
    S.sheet = null;
    toast(L(`Remplacé par : ${move(to).name}`, `Swapped for: ${move(to).name}`), 'ok');
    commit();
  },
  skipMove(v) {
    if (S.settings.skip[v]) delete S.settings.skip[v];
    else { S.settings.skip[v] = true; if (S.sheet?.type === 'guide') S.sheet = null; toast(L('Je ne te le proposerai plus.', 'I won’t suggest it any more.')); }
    S.swaps = {};
    commit();
  },
  addKind(v) { S.sheet.kind = v; commit(); },
  delete(v) {
    if (!confirm(L('Supprimer cette séance ?', 'Delete this session?'))) return;
    deleteWorkout(v);
    toast(L('Séance supprimée', 'Session deleted'));
    commit();
  },

  lang(v) { setLang(v); },
  rower(v) { S.settings.rower = v; commit(); },
  rest(v) { S.settings.restSec = Number(v); commit(); },
  toggle(k) {
    S.settings[k] = !S.settings[k];
    commit();
    if (!S.settings[k]) return;
    if (k === 'sound') feedback.tone(660, 0.2);
    if (k === 'voice') feedback.say(L('Voix activée.', 'Voice on.'));
    if (k === 'haptics') feedback.buzz(30);
  },
  bw(v) {
    S.bodyweight = clamp(Math.round((S.bodyweight + Number(v)) * 2) / 2, 35, 250);
    const today = S.day;
    S.weightLog = [...S.weightLog.filter((e) => e.date !== today), { date: today, kg: S.bodyweight }].sort((a, b) => (a.date < b.date ? -1 : 1));
    commit();
  },
  export() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }));
    a.download = `health-os-${dayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipe() {
    if (!confirm(L('Effacer toutes tes séances, charges et notes du matin ? Exporte d’abord une sauvegarde.', 'Erase all your sessions, loads and morning ratings? Export a backup first.'))) return;
    resetAll();
    S.sheet = null;
    commit();
  }
};

// ---------- Événements ----------
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  feedback.unlock();
  const act = el.dataset.act;
  if (act.startsWith('r:')) return runAction(act.slice(2), el.dataset.v);
  if (actions[act]) { e.preventDefault(); actions[act](el.dataset.v); }
});

root.addEventListener('input', (e) => {
  if (e.target.dataset.input !== 'back') return;
  const v = Number(e.target.value);
  S.draftBack = v; // pas de redessin : le doigt est encore sur le curseur
  document.getElementById('score').textContent = v;
  document.getElementById('score-word').textContent = backWord(v);
  e.target.setAttribute('aria-valuetext', `${v}, ${backWord(v)}`);
  e.target.closest('.ask').style.setProperty('--now', backColor(v));
});

root.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form="add"]');
  if (!form) return;
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  const a = activities().find((x) => x.id === (S.sheet.kind || 'swim'));
  const fields = { type: a.type, kind: a.id, title: a.name, durationMin: clamp(Number(data.minutes) || a.minutes, 1, 600), place: S.settings.place };
  if (data.watts) fields.watts = Number(data.watts);
  addWorkout(fields, !data.day || data.day === dayKey() ? new Date() : fromKey(data.day));
  S.sheet = null;
  toast(L(`${a.name} : noté.`, `${a.name}: logged.`), 'ok');
  commit();
});

root.addEventListener('change', async (e) => {
  if (e.target.dataset.input !== 'import') return;
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (S.workouts.length && !confirm(L('Remplacer les données de ce téléphone par cette sauvegarde ?', 'Replace the data on this phone with this backup?'))) { e.target.value = ''; return; }
    const before = structuredClone(exportData());
    let n;
    try {
      n = importData(data);
      commit();
    } catch (err) { // on remet tout comme avant
      importData(before);
      commit();
      throw err;
    }
    toast(L(`${n} séances importées`, `${n} sessions imported`), 'ok');
  } catch (err) {
    toast(L('Fichier illisible : rien n’a changé.', 'Unreadable file: nothing changed.'), 'err');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.sheet) actions.close();
});

onLangChange(() => commit());

// ---------- Démarrage ----------
reviveSession();
try { draw(); } catch (e) { S.run = null; S.sheet = null; draw(); } // une séance abîmée ne bloque jamais l'app
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
