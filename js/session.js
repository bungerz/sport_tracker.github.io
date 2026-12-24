// ============================================================
// Mode séance plein écran : montrer le mouvement, compter, enchaîner.
// Minuteurs basés sur l'heure réelle : justes même écran verrouillé.
// ============================================================

import { html, raw, icon, fmtClock, fmtNum, uid, feedback, toast, clamp, dayKey } from './lib.js';
import { L } from './i18n.js';
import { S, commit, saveSession } from './store.js';
import { move, rowSegments, ROW_SPM, ROW_LEVELS, titleOf } from './moves.js';
import { afterSet, targetFor, buildLog, loadText } from './brain.js';
import { guide, figureHtml } from './guides.js';

const LEAD = 5;
const DEMO_TIMES = 3; // on montre la démo les 3 premières séances d'un mouvement
const now = () => Date.now();
const learning = (id) => (S.known[id] || 0) < DEMO_TIMES;

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------

export function startSession(plan, place) {
  feedback.unlock();
  const steps = plan.items.flatMap((it) =>
    Array.from({ length: it.sets }, (_, i) => ({ id: it.id, set: i + 1, sets: it.sets, reps: it.reps, weight: it.weight || 0, why: it.why, care: !!it.care, swapped: !!it.swapped })));
  S.run = {
    kind: plan.kind, place, eased: plan.zone !== 'green', zone: plan.zone, planned: !!plan.planned, steps, idx: 0, phase: 'work',
    done: [], hurt: [], startedAt: now(), lastAt: now(), sessionId: uid('s'), shown: []
  };
  if (plan.row) {
    S.run.row = { level: plan.row.level, label: plan.row.watts, segs: rowSegments(plan.row.format), seg: 0, segEnd: 0, paused: false, left: 0 };
    S.run.watts = ROW_LEVELS[plan.row.level][0];
    S.run.spm = ROW_SPM[0];
    S.run.phase = 'demo';
    if (!learning('rower')) beginRow(S.run);
  } else enterStep(S.run);
}

const step = (r) => r.steps[r.idx];
const curId = (r) => (r.row ? 'rower' : step(r)?.id);

/** Arrive sur la série courante : démo si le mouvement est encore nouveau. */
function enterStep(r, auto = false) {
  const s = step(r);
  if (!s) return finish(r);
  const g = guide(s.id), m = move(s.id);
  if (s.set === 1 && learning(s.id) && !r.shown.includes(s.id)) {
    r.phase = 'demo';
    feedback.say(`${m.name}. ${g?.plain || ''}`);
    return;
  }
  r.phase = 'work';
  if (m.timed && auto && s.set > 1) return startHold(r);
  const load = loadText(m, s.weight);
  feedback.say(`${s.set === 1 ? m.name : L('Série ', 'Set ') + s.set}. ${s.reps} ${m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps')}${m.sides ? L(' par côté', ' per side') : ''}${load ? L(', ', ', ') + load.replace('kg', 'kilos') : ''}.`);
}

function markShown(r, id) {
  if (r.shown.includes(id)) return;
  r.shown.push(id);
  S.known[id] = (S.known[id] || 0) + 1;
}

// ------------------------------------------------------------
// Tenues chronométrées
// ------------------------------------------------------------

function startHold(r) {
  const s = step(r), m = move(s.id);
  r.holds = m.sides
    ? [['lead', LEAD], ['a', s.reps], ['switch', LEAD], ['b', s.reps]]
    : [['lead', LEAD], ['a', s.reps]];
  r.hold = 0;
  r.phase = 'hold';
  r.end = now() + LEAD * 1000;
  r.total = LEAD;
  r.beep = 0;
  r.held = s.reps;
  feedback.say(L('En position.', 'Get into position.'));
}

function nextHold(r, skip) {
  // Tenue écourtée : on ne compte que les secondes réellement tenues
  if (skip && 'ab'.includes(r.holds[r.hold][0])) r.held = Math.min(r.held, Math.max(1, Math.round(r.total - (r.end - now()) / 1000)));
  r.hold += 1;
  const h = r.holds[r.hold];
  if (!h) {
    feedback.phase();
    if (step(r).care) return logSet(r, 'ok');
    r.phase = 'feel';
    feedback.say(L('Terminé. C’était comment ?', 'Done. How was it?'));
    return;
  }
  r.end = skip ? now() + h[1] * 1000 : Math.max(now(), r.end + h[1] * 1000);
  r.total = h[1];
  r.beep = 0;
  feedback.phase();
  feedback.say(h[0] === 'switch' ? L('Change de côté.', 'Switch sides.') : L('Tiens.', 'Hold.'));
}

// ------------------------------------------------------------
// Séries
// ------------------------------------------------------------

function logSet(r, feel) {
  const s = step(r);
  r.done.push({ exerciseId: s.id, setNum: s.set, weight: s.weight, reps: move(s.id).timed ? r.held || s.reps : s.reps, feel, at: r.idx, ...(s.care ? { care: true } : {}) });
  r.lastAt = now();
  feedback.buzz(25);
  feedback.tone(feel === 'hard' ? 392 : 587, 0.18);
  // La fin de ce mouvement s'ajuste à ce que tu viens de sentir
  if (!s.care) {
    const adj = afterSet(s.id, { weight: s.weight, reps: s.reps, feel });
    for (let i = r.idx + 1; i < r.steps.length && r.steps[i].id === s.id; i++) Object.assign(r.steps[i], adj);
  }
  r.idx += 1;
  if (!step(r)) return finish(r);
  rest(r, s.care ? 15 : S.settings.restSec);
}

function rest(r, sec) {
  r.phase = 'rest';
  r.end = now() + sec * 1000;
  r.total = sec;
  r.beep = 0;
  const n = step(r);
  if (n.set === 1) feedback.say(L(`Repos. Ensuite : ${move(n.id).name}.`, `Rest. Next: ${move(n.id).name}.`));
  else feedback.say(L('Repos.', 'Rest.'));
}

function finish(r) {
  r.phase = 'done';
  r.endedAt = r.endedAt || now();
  feedback.success();
  feedback.say(L('Séance terminée. Bravo.', 'Session complete. Well done.'));
}

// ------------------------------------------------------------
// Rameur
// ------------------------------------------------------------

function beginRow(r) {
  r.phase = 'row';
  r.row.segEnd = now() + r.row.segs[r.row.seg].sec * 1000;
  r.beep = 0;
  feedback.say(L('Échauffement : rame doucement, pieds posés sans les sangles.', 'Warm-up: row easy, feet resting without the straps.'));
}
function nextSeg(r, skip) {
  const w = r.row;
  if (w.segs[w.seg].type === 'work' && !skip) w.did = (w.did || 0) + 1;
  // App fermée longtemps : on ne déroule pas la séance toute seule
  const away = !skip && now() - w.segEnd > 300000;
  w.seg += 1;
  r.beep = 0;
  r.lastAt = now();
  const seg = w.segs[w.seg];
  if (!seg) { r.complete = w.did >= w.segs.filter((x) => x.type === 'work').length; return finish(r); }
  if (away) { w.paused = true; w.left = seg.sec; return; }
  w.segEnd = (skip || w.paused ? now() : w.segEnd) + seg.sec * 1000;
  if (w.paused) w.left = seg.sec;
  feedback.phase();
  feedback.say(seg.type === 'work'
    ? L(`Effort ${seg.round}. ${w.label.replace('–', ' à ')} watts. Pousse avec les jambes.`, `Effort ${seg.round}. ${w.label.replace('–', ' to ')} watts. Push with your legs.`)
    : L('Doucement. Relâche les épaules.', 'Easy. Relax your shoulders.'));
}

// ------------------------------------------------------------
// Enregistrement
// ------------------------------------------------------------

function save(r) {
  const minutes = clamp(Math.round(((r.endedAt || now()) - r.startedAt) / 60000), 1, 180);
  const base = { place: r.place, eased: r.eased, durationMin: minutes, sessionId: r.sessionId, ...(r.hurt.length ? { hurt: r.hurt } : {}), ...(r.planned ? { planned: true } : {}) };
  const date = new Date(r.startedAt);
  if (r.row) {
    saveSession({ ...base, type: 'CONCEPT2', kind: 'row', level: r.row.level, watts: r.watts, cadence: r.spm, feel: r.feel || 'ok', complete: !!r.complete }, date);
  } else {
    const care = r.kind === 'care' || r.kind === 'relief';
    const sets = r.done.filter((s) => care || !s.care).map(({ at, ...s }) => s);
    const volume = sets.reduce((a, s) => { const m = move(s.exerciseId); return a + (m.inc && !m.timed ? s.weight * s.reps * (m.pair ? 2 : 1) : 0); }, 0);
    saveSession({ ...base, type: care ? 'CORE_SHIELD' : 'WORK_GYM', kind: r.kind === 'care' ? 'floor' : r.kind, sets, volume }, date);
  }
  S.run = null;
  S.swaps = {};
  S.force = null;
  S.again = false;
  feedback.success();
  toast(L('Enregistré.', 'Saved.'), 'ok');
}

const worthSaving = (r) => r.done.length > 0 || r.hurt.length > 0 || !!(r.row && r.row.seg > 0);

/** Séance oubliée ouverte : on propose d'enregistrer ce qui a été fait. */
export function reviveSession() {
  const r = S.run;
  if (!r) return;
  if (!Array.isArray(r.steps) || !Array.isArray(r.done) || !Array.isArray(r.hurt) || !r.startedAt || r.steps.some((s) => !move(s.id))) { S.run = null; return; }
  if (now() - r.lastAt < 3 * 3600e3) return;
  if (!worthSaving(r)) { S.run = null; return; }
  r.phase = 'done';
  r.endedAt = r.lastAt;
}

// ------------------------------------------------------------
// Actions r:*
// ------------------------------------------------------------

export function swapInRun(from, to) {
  const r = S.run;
  if (!r || r.row) return;
  const t = targetFor(S, buildLog(S), to, r.zone, dayKey(r.startedAt));
  r.steps.slice(r.idx).filter((s) => s.id === from).forEach((s) => Object.assign(s, { id: to, reps: t.reps, weight: t.weight, why: t.why }));
  // renumérote : le nouveau mouvement repart à sa première série
  let n = 0;
  const mine = r.steps.slice(r.idx).filter((s) => s.id === to);
  mine.forEach((s) => { n += 1; s.set = n; s.sets = mine.length; });
  if (r.phase !== 'rest') enterStep(r);
}

export function runAction(act, v) {
  const r = S.run;
  if (!r) return;
  const s = step(r);
  const m = s && move(s.id);
  switch (act) {
    case 'go': // la démo est comprise
      markShown(r, curId(r));
      if (r.row) beginRow(r);
      else { r.phase = 'work'; if (m.timed) startHold(r); }
      break;
    case 'knowIt': S.known[curId(r)] = 99; toast(L('Noté : je ne te le montrerai plus d’office.', 'Noted: I won’t show it by default any more.')); break;
    case 'hold': startHold(r); break;
    case 'holdSkip': nextHold(r, true); break;
    case 'holdStop': r.phase = 'work'; break;
    case 'w': s.weight = clamp(+(s.weight + Number(v) * m.inc).toFixed(1), 0, m.max); syncSets(r, 'weight'); feedback.tap(); break;
    case 'reps': s.reps = clamp(s.reps + Number(v) * (m.timed ? 5 : 1), m.timed ? 5 : 1, m.timed ? 180 : 40); syncSets(r, 'reps'); feedback.tap(); break;
    case 'feel': logSet(r, v); break;
    case 'restAdd': r.end = Math.max(r.end, now()) + 20000; r.total += 20; break;
    case 'restSkip':
      if (s.set === 1 && learning(s.id)) { markShown(r, s.id); r.phase = 'work'; } else enterStep(r, true);
      break;
    case 'undo': {
      const last = r.done.pop();
      if (!last) break;
      r.idx = last.at ?? Math.max(0, r.idx - 1);
      delete r.endedAt;
      r.phase = 'work';
      break;
    }
    case 'skip': {
      const id = s.id;
      while (step(r) && step(r).id === id) r.idx += 1;
      if (step(r)) enterStep(r); else finish(r);
      break;
    }
    case 'pain': r.back = r.phase; r.phase = 'pain'; if (r.row && !r.row.paused) togglePause(r); break;
    case 'painNo': r.phase = r.back === 'demo' && r.row ? 'demo' : r.back === 'hold' ? 'work' : r.back || 'work'; break;
    case 'painYes': {
      const id = curId(r);
      if (!r.hurt.includes(id)) r.hurt.push(id);
      if (r.row) { finish(r); break; }
      while (step(r) && step(r).id === id) r.idx += 1;
      if (step(r)) enterStep(r); else finish(r);
      break;
    }
    case 'painFlag':
      if (!r.hurt.includes(curId(r))) r.hurt.push(curId(r));
      S.flag = { since: dayKey() };
      finish(r);
      break;
    case 'pause': togglePause(r); feedback.tap(); break;
    case 'segSkip': nextSeg(r, true); break;
    case 'watts': r.watts = clamp(r.watts + Number(v), 20, 600); break;
    case 'spm': r.spm = clamp(r.spm + Number(v), 10, 40); break;
    case 'rowFeel': r.feel = v; break;
    case 'voice': S.settings.voice = !S.settings.voice; feedback.settings.voice = S.settings.voice; if (S.settings.voice) feedback.say(L('Voix activée.', 'Voice on.')); else globalThis.speechSynthesis?.cancel(); break;
    case 'quit':
      if (r.phase === 'done' || !worthSaving(r)) {
        if (confirm(L('Quitter sans enregistrer ?', 'Leave without saving?'))) S.run = null;
      } else { if (r.row && !r.row.paused) togglePause(r); finish(r); }
      break;
    case 'resume':
      delete r.endedAt;
      if (r.row) r.phase = 'row'; else enterStep(r);
      break;
    case 'save': save(r); break;
    default: return;
  }
  commit();
}
function syncSets(r, key) {
  const s = step(r);
  for (let i = r.idx + 1; i < r.steps.length && r.steps[i].id === s.id; i++) r.steps[i][key] = s[key];
}
function togglePause(r) {
  const w = r.row;
  if (r.phase === 'demo') return;
  if (w.paused) { w.segEnd = now() + w.left * 1000; w.paused = false; } else { w.left = Math.max(0, (w.segEnd - now()) / 1000); w.paused = true; }
}

// ------------------------------------------------------------
// Horloge (4×/s) : true si l'écran doit être redessiné
// ------------------------------------------------------------

const put = (id, txt) => { const el = document.getElementById(id); if (el && el.textContent !== txt) el.textContent = txt; };
const bar = (f) => { const el = document.getElementById('r-bar'); if (el) el.style.transform = `scaleX(${clamp(f, 0, 1)})`; };

export function tick() {
  const r = S.run;
  if (!r) return false;
  let left, total, done;
  if (r.phase === 'rest' || r.phase === 'hold') {
    left = (r.end - now()) / 1000; total = r.total;
    done = () => { if (r.phase === 'hold') nextHold(r); else { feedback.phase(); enterStep(r, true); } };
  } else if (r.phase === 'row' && !r.row.paused) {
    left = (r.row.segEnd - now()) / 1000; total = r.row.segs[r.row.seg].sec;
    done = () => nextSeg(r);
  } else return false;
  if (left <= 0) { done(); return true; }
  const c = Math.ceil(left);
  if (c <= 3 && r.beep !== c) { r.beep = c; feedback.countdown(); }
  put('r-clock', r.phase === 'hold' ? String(c) : fmtClock(left));
  bar(1 - left / total);
  return false;
}

// ------------------------------------------------------------
// Vues
// ------------------------------------------------------------

const btn = (act, label, cls = '', v = '') => html`<button class="btn ${cls}" data-act="r:${act}" data-v="${v}">${label}</button>`;

function top(r) {
  const n = r.row ? r.row.segs.length : r.steps.length;
  const i = r.row ? r.row.seg : r.idx;
  return html`<header class="r-top">
    <button class="ib" data-act="r:quit" aria-label="${L('Terminer', 'Finish')}">${icon('x')}</button>
    <div class="r-prog" role="img" aria-label="${i} / ${n}">${Array.from({ length: n }, (_, k) => html`<i class="${k < i ? 'on' : k === i ? 'cur' : ''} ${!r.row && k > 0 && r.steps[k].set === 1 ? 'gap' : ''}"></i>`)}</div>
    <button class="ib ${S.settings.voice ? 'lit' : ''}" data-act="r:voice" aria-pressed="${String(!!S.settings.voice)}" aria-label="${L('Voix', 'Voice')}">${icon(S.settings.voice ? 'voice' : 'mute')}</button>
  </header>`;
}

/** Comment faire : la figure d'abord, puis trois ou quatre gestes. */
function lesson(id, { full = true } = {}) {
  const g = guide(id);
  if (!g) return '';
  return html`<div class="lesson">
    <p class="plain">${g.plain}</p>
    <p class="kit">${icon('dumbbell')}<span>${g.kit}</span></p>
    ${full ? html`<ol class="steps"><li>${g.setup}</li>${g.steps.map((x) => html`<li>${x}</li>`)}</ol>
    <p class="avoid"><b>${L('À éviter', 'Avoid')}</b> ${g.mistakes.join(' ')}</p>` : ''}
  </div>`;
}

const doseText = (s) => {
  const m = move(s.id);
  const load = loadText(m, s.weight);
  return `${s.reps} ${m.timed ? 's' : L('reps', 'reps')}${m.sides ? L(' par côté', ' per side') : ''}${load ? ` · ${load}` : ''}`;
};

function demoView(r) {
  const id = curId(r), m = move(id), s = step(r);
  return html`<div class="r-body scroll">
    <p class="eyebrow">${L('Nouveau mouvement', 'New movement')}</p>
    <h2>${m.name}</h2>
    ${figureHtml(id)}
    ${lesson(id)}
  </div>
  <footer class="r-foot">
    ${s ? html`<p class="r-dose">${s.sets} × ${doseText(s)}</p>` : ''}
    ${btn('go', m.timed ? L('Compris, lance le chrono', 'Got it, start the timer') : L('Compris, j’y vais', 'Got it, let’s go'), 'main')}
    <div class="r-links">${btn('knowIt', L('Je le connais', 'I know this one'), 'link')}${s ? btn('skip', L('Passer', 'Skip'), 'link') : ''}</div>
  </footer>`;
}

function workLinks(s, extra = '') {
  return html`<div class="r-links">
    <button class="btn link" data-act="guide" data-v="${s.id}|run">${L('Comment faire', 'How to')}</button>
    ${extra}
    ${btn('pain', L('Ça fait mal', 'It hurts'), 'link warn')}
  </div>`;
}

const stepper = (act, value, unit, label) => html`<div class="stepper">
  <button class="ib" data-act="r:${act}" data-v="-1" aria-label="${L('Moins', 'Less')} ${label}">${icon('minus')}</button>
  <p><b>${value}</b><span>${unit}</span></p>
  <button class="ib" data-act="r:${act}" data-v="1" aria-label="${L('Plus', 'More')} ${label}">${icon('plus')}</button>
</div>`;

const feelRow = (act = 'feel', cur = '') => html`<div class="feel">
  ${[['easy', L('Facile', 'Easy')], ['ok', L('Bien', 'Good')], ['hard', L('Dur', 'Hard')]].map(([v, l]) =>
    html`<button class="btn ${v === 'ok' && !cur ? 'main' : ''} ${cur === v ? 'main' : ''}" data-act="r:${act}" data-v="${v}">${l}</button>`)}
</div>`;

function workView(r) {
  const s = step(r), m = move(s.id);
  return html`<div class="r-body">
    <p class="eyebrow">${L('Série', 'Set')} ${s.set} / ${s.sets}</p>
    <h2>${m.name}</h2>
    <button class="r-fig" data-act="guide" data-v="${s.id}|run" aria-label="${L('Comment faire', 'How to')} : ${m.name}">${figureHtml(s.id, { compact: true })}</button>
    <p class="plain small">${guide(s.id)?.plain}</p>
    <div class="dials">
      ${s.care ? html`<div class="stepper fixed"><p><b>${s.reps}</b><span>${m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps')}</span></p></div>`
        : stepper('reps', s.reps, m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps'), L('répétitions', 'reps'))}
      ${m.inc ? stepper('w', fmtNumK(s.weight), m.pair ? L('kg par haltère', 'kg per dumbbell') : 'kg', 'kg') : ''}
    </div>
    ${m.sides || m.hold ? html`<p class="note">${[m.sides && L('de chaque côté', 'on each side'), m.hold && L(`tiens ${m.hold} s à chaque fois`, `hold ${m.hold} s each time`)].filter(Boolean).join(', ')}</p>` : ''}
  </div>
  <footer class="r-foot">
    ${m.timed ? btn('hold', L('Lancer le chrono', 'Start the timer'), 'main')
      : s.care ? btn('feel', L('C’est fait', 'Done'), 'main', 'ok')
      : html`<p class="r-dose">${L('Série finie ? C’était…', 'Set done? It was…')}</p>${feelRow()}`}
    ${workLinks(s, r.done.length ? btn('undo', L('Annuler', 'Undo'), 'link') : btn('skip', L('Passer', 'Skip'), 'link'))}
  </footer>`;
}
const fmtNumK = (n) => String(n).replace('.', L(',', '.'));

function holdView(r) {
  const s = step(r), m = move(s.id), h = r.holds[r.hold][0];
  const active = h === 'a' || h === 'b';
  const title = h === 'lead' ? L('En position', 'Get into position') : h === 'switch' ? L('Change de côté', 'Switch sides')
    : m.sides ? (h === 'a' ? L('Premier côté', 'First side') : L('Deuxième côté', 'Second side')) : L('Tiens', 'Hold');
  return html`<div class="r-body mid">
    <p class="eyebrow">${m.name}</p>
    <h2>${title}</h2>
    <div class="r-fig">${figureHtml(s.id, { compact: true })}</div>
    <p class="clock ${active ? '' : 'dim'}" id="r-clock">${Math.max(1, Math.ceil((r.end - now()) / 1000))}</p>
    <div class="r-bar"><i id="r-bar" style="transform:scaleX(${clamp(1 - (r.end - now()) / 1000 / r.total, 0, 1)})"></i></div>
  </div>
  <footer class="r-foot"><div class="feel two">${btn('holdStop', L('Arrêter', 'Stop'))}${btn('holdSkip', L('Passer', 'Skip'))}</div>${workLinks(s)}</footer>`;
}

function restView(r) {
  const s = step(r), m = move(s.id), fresh = s.set === 1;
  const teach = fresh && learning(s.id);
  return html`<div class="r-body ${teach ? 'scroll' : ''}">
    <div class="r-restline"><p class="clock mid" id="r-clock">${fmtClock((r.end - now()) / 1000)}</p>
      <div><b>${L('Repos', 'Rest')}</b><button class="btn link" data-act="r:restAdd">+20 s</button></div></div>
    <div class="r-bar"><i id="r-bar" style="transform:scaleX(${clamp(1 - (r.end - now()) / 1000 / r.total, 0, 1)})"></i></div>
    <p class="eyebrow">${fresh ? L('Ensuite', 'Next') : `${L('Ensuite, série', 'Next, set')} ${s.set} / ${s.sets}`}</p>
    <h2>${m.name}</h2>
    <p class="r-dose">${doseText(s)}</p>
    ${teach ? html`${figureHtml(s.id)}${lesson(s.id)}`
      : html`<button class="r-fig" data-act="guide" data-v="${s.id}|run" aria-label="${L('Comment faire', 'How to')} : ${m.name}">${figureHtml(s.id, { compact: true })}</button><p class="plain small">${guide(s.id)?.plain}</p>`}
  </div>
  <footer class="r-foot">${btn('restSkip', L('Je suis prêt·e', 'I’m ready'), 'main')}<div class="r-links">${btn('undo', L('Annuler la série', 'Undo last set'), 'link')}<button class="btn link" data-act="guide" data-v="${s.id}|run">${L('Comment faire', 'How to')}</button></div></footer>`;
}

function feelView(r) {
  return html`<div class="r-body mid"><p class="eyebrow">${move(step(r).id).name}</p><h2>${L('C’était comment ?', 'How was it?')}</h2></div>
  <footer class="r-foot">${feelRow()}${workLinks(step(r))}</footer>`;
}

function rowView(r) {
  const w = r.row, seg = w.segs[w.seg], work = seg.type === 'work';
  const left = w.paused ? w.left : (w.segEnd - now()) / 1000;
  const rounds = w.segs.filter((x) => x.type === 'work').length;
  return html`<div class="r-body mid ${work ? 'effort' : ''}">
    <p class="eyebrow">${work ? `${L('Effort', 'Effort')} ${seg.round} / ${rounds}` : seg.type === 'warm' ? L('Échauffement, pieds sans sangles', 'Warm-up, feet unstrapped') : L('Récupération', 'Recovery')}</p>
    <p class="clock ${work ? '' : 'dim'}" id="r-clock">${fmtClock(left)}</p>
    <div class="r-bar"><i id="r-bar" style="transform:scaleX(${clamp(1 - left / seg.sec, 0, 1)})"></i></div>
    <div class="dials flat">
      <p><b>${work ? w.label : L('doux', 'easy')}</b><span>${work ? 'watts' : L('sans forcer', 'no effort')}</span></p>
      <p><b>${work ? ROW_SPM.join('–') : '18'}</b><span>${L('coups / min', 'strokes / min')}</span></p>
    </div>
    <div class="r-fig">${figureHtml('rower', { compact: true })}</div>
    <p class="plain small">${work ? L('Jambes, puis buste, puis bras. Dos long.', 'Legs, then body, then arms. Long back.') : L('Relâche les épaules, respire.', 'Relax your shoulders, breathe.')}</p>
  </div>
  <footer class="r-foot"><div class="feel two">${btn('pause', w.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause'), w.paused ? 'main' : '')}${btn('segSkip', L('Passer', 'Skip'))}</div>
    <div class="r-links"><button class="btn link" data-act="guide" data-v="rower|run">${L('Comment faire', 'How to')}</button>${btn('pain', L('Ça fait mal', 'It hurts'), 'link warn')}</div></footer>`;
}

function painView(r) {
  return html`<div class="r-body mid">
    <h2>${L('On s’arrête un instant.', 'Let’s stop for a second.')}</h2>
    <p class="lead">${L('Une douleur vive pendant un mouvement n’est jamais à « traverser ». Je l’arrête maintenant et je l’allège la prochaine fois.', 'Sharp pain during a movement is never something to push through. I’ll stop it now and make it lighter next time.')}</p>
    <p class="lead">${L('La douleur descend dans la jambe, ou tu sens un engourdissement, une faiblesse ?', 'Is the pain going down your leg, or do you feel numbness or weakness?')}</p>
  </div>
  <footer class="r-foot stack">
    ${btn('painYes', r.row ? L('Non : arrêter le rameur', 'No: stop rowing') : L('Non : passer au mouvement suivant', 'No: move on to the next one'), 'main')}
    ${btn('painFlag', L('Oui : arrêter la séance', 'Yes: stop the session'), 'danger')}
    ${btn('painNo', L('Fausse alerte', 'False alarm'), 'link')}
  </footer>`;
}

const canResume = (r) => (r.row ? !!r.row.segs[r.row.seg] && !r.hurt.length : !!step(r)) && !S.flag;

function doneView(r) {
  const groups = [];
  for (const s of r.done) {
    const g = groups.find((x) => x.id === s.exerciseId);
    if (g) g.sets.push(s); else groups.push({ id: s.exerciseId, sets: [s] });
  }
  return html`<div class="r-body scroll">
    <p class="eyebrow">${titleOf(r)} · ${clamp(Math.round((r.endedAt - r.startedAt) / 60000), 1, 180)} min</p>
    <h2>${L('Bien joué. Le verdict tombe demain matin.', 'Well done. The verdict comes tomorrow morning.')}</h2>
    <p class="lead">${L('Dis-moi alors comment va ton dos : c’est ça qui décide de la suite.', 'Tell me how your back feels then: that’s what decides what comes next.')}</p>
    ${r.row ? html`<p class="eyebrow push">${L('Moyenne affichée sur le rameur', 'Average shown on the rower')}</p>
      <div class="dials">${html`<div class="stepper"><button class="ib" data-act="r:watts" data-v="-5" aria-label="-5 W">${icon('minus')}</button><p><b>${r.watts}</b><span>watts</span></p><button class="ib" data-act="r:watts" data-v="5" aria-label="+5 W">${icon('plus')}</button></div>`}
      ${stepper('spm', r.spm, L('coups / min', 'strokes / min'), 'spm')}</div>${feelRow('rowFeel', r.feel || 'ok')}`
      : html`<ul class="sum">${groups.map((g) => { const m = move(g.id); return html`<li><b>${m.name}</b><span>${g.sets.map((s) => `${s.reps}${m.timed ? ' s' : ''}${m.inc && s.weight ? ` × ${fmtNumK(s.weight)} kg` : ''}`).join('  ·  ')}</span>${r.hurt.includes(g.id) ? html`<em>${L('douloureux : sera allégé', 'painful: will be lighter')}</em>` : ''}</li>`; })}</ul>`}
  </div>
  <footer class="r-foot">${btn('save', L('Enregistrer', 'Save'), 'main')}<div class="r-links">${canResume(r) ? btn('resume', L('Reprendre la séance', 'Resume session'), 'link') : !r.row && r.done.length ? btn('undo', L('Reprendre la dernière série', 'Redo the last set'), 'link') : ''}${btn('quit', L('Ne pas garder', 'Discard'), 'link')}</div></footer>`;
}

export function sessionView() {
  const r = S.run;
  if (!r) return null;
  const view = { demo: demoView, work: workView, hold: holdView, rest: restView, feel: feelView, row: rowView, pain: painView, done: doneView }[r.phase] || workView;
  return html`<section class="run phase-${r.phase}">${r.phase === 'done' || r.phase === 'pain' ? '' : top(r)}${view(r)}</section>`;
}
