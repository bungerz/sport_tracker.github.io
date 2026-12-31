// ============================================================
// Séance plein écran, téléphone posé : la voix annonce, compte et enchaîne.
// Tous les minuteurs partent de l'heure réelle : justes même écran éteint.
// ============================================================

import { html, icon, fmtClock, feedback, toast, clamp, dayKey, uid } from './lib.js';
import { L } from './i18n.js';
import { S, commit, addEntry } from './store.js';
import { move, hasMove, insteadOf, kindName, snap, nudge } from './moves.js';
import { guide, durOf } from './guides.js';
import { figure, figureLesson } from './figures.js';
import { judge, session, short, stand, nextStep } from './engine.js';

const LEAD = 6, SWITCH = 6, now = () => Date.now();
const dec = (n) => String(n).replace('.', L(',', '.')), kg = (n) => `${dec(n)} kg`;
export const loadText = (m, w) => (!m.inc || !w ? '' : m.unit === '%' ? L(`pente ${dec(w)} %`, `${w}% slope`) : m.pair ? L(`2 haltères de ${kg(w)}`, `two ${kg(w)} dumbbells`) : kg(w));
const amount = (m, r) => (m.step ? `${dec(Math.round(r / 6) / 10)} min` : `${r}${m.timed ? ' s' : ''}`);
export const doseText = (it) => { const m = move(it.id); return `${it.sets > 1 ? `${it.sets} × ` : ''}${amount(m, it.r)}${m.sides ? L(' par côté', ' per side') : ''}`; };
/** Charge d'échauffement : la moitié, à un cran qui existe. */
const half = (m, w) => snap(m, w / 2);
const perRep = (m) => (m.hold ? m.hold + 3 : durOf(m.id));

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------

const base = (kind) => ({ kind, id: uid('s'), startedAt: now(), lastAt: now(), hurt: [], off: [], done: [], feel: {}, paused: false, ease: ['ease', 'flare'].includes(judge(S, S.day).state) });

function startMoves(plan) {
  feedback.unlock();
  S.run = { ...base(plan.type), letter: plan.letter, stage: plan.stage, i: 0, set: 1, side: 0, items: plan.items.map(({ id, sets, r, w, why, rest, fixed, part, warm, pair }) => ({ id, sets, r, w: w || 0, why, rest, fixed: !!fixed, part, warm: !!warm, ...(pair ? { pair } : {}) })) };
  ready(S.run);
}
export const startSession = () => startMoves(session(S, S.day));
/** Dix minutes au sol : le socle, deux fois. En crise, la routine du palier. */
export const startShort = (plan = short(S, S.day)) => startMoves(plan);
export function startWalk(min) {
  feedback.unlock();
  S.run = { ...base('walk'), phase: 'walk', goal: min, said: [], from: now(), gone: 0 };
  feedback.say(L(`C’est parti pour ${min} minutes.`, `Off you go for ${min} minutes.`));
}

const item = (r) => r.items?.[r.i];
/** L'autre geste de la paire, s'il est encore dans la séance. */
const mate = (r, it = item(r)) => (it?.pair ? r.items.find((x, j) => x !== it && x.pair === it.pair && !isOff(r, j)) : null);
/** Sorti de la séance : passé, ou douloureux (il ne revient pas non plus au deuxième tour). */
const isOff = (r, j) => !!r.off?.includes(j) || r.hurt.includes(r.items[j].id);
/** L'étape muscle se fait à son rythme : près de la limite, les dernières répétitions ralentissent. */
const ownPace = (r, it) => !S.set.count || (r.stage === 'muscle' && it.part === 'work');
const curId = (r) => (r.kind === 'walk' ? 'walk' : item(r)?.id);
const timer = (r, sec, from = now()) => { r.end = from + sec * 1000; r.total = sec; r.beep = 0; r.paused = false; };

// ------------------------------------------------------------
// Enchaînement d'une série : prêt → en place → côté A → (côté B) → repos
// ------------------------------------------------------------

function ready(r) {
  const it = item(r);
  if (!it) return finish(r);
  r.phase = 'ready';
  const m = move(it.id), load = loadText(m, it.w).replace('kg', 'kilos'), n = m.step ? `${Math.round(it.r / 60)} minutes` : `${it.r} ${m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps')}`;
  feedback.say(`${m.name}. ${(S.known[it.id] || 0) < 2 ? guide(it.id)?.plain || '' : ''} ${n}${m.sides ? L(' par côté', ' per side') : ''}${load ? `, ${load}` : ''}.`);
}
function lead(r) {
  r.phase = 'lead';
  r.side = 0;
  r.got = [];
  timer(r, LEAD);
  const who = mate(r) ? `${move(item(r).id).name}. ` : '';
  feedback.say(r.set > 1 ? L(`${who}Série ${r.set}. En place.`, `${who}Set ${r.set}. Get set.`) : L('En place.', 'Get set.'));
}
function work(r, from) {
  const it = item(r), m = move(it.id);
  r.said = 0;
  if (m.timed) { r.phase = 'hold'; timer(r, it.r, from); feedback.phase(); feedback.say(m.moving ? L('Marche.', 'Walk.') : L('Tiens.', 'Hold.')); return; }
  feedback.phase();
  if (ownPace(r, it)) { r.phase = 'free'; feedback.say(L(`${it.r} répétitions, à ton rythme.`, `${it.r} reps, at your own pace.`)); return; }
  r.phase = 'count';
  timer(r, it.r * perRep(m), from);
}
function sideDone(r, got, from = now()) {
  const it = item(r), m = move(it.id);
  r.got.push(got);
  if (m.sides && r.side === 0) {
    r.side = 1;
    r.phase = 'switch';
    timer(r, SWITCH, from);
    feedback.phase();
    feedback.say(L('Change de côté.', 'Switch sides.'));
    return;
  }
  const n = Math.min(...r.got);
  if (n > 0) r.done.push({ id: it.id, w: it.w, r: n, i: r.i, set: r.set });
  r.fix = n > 0; // l'écran de repos propose de corriger cette série
  r.lastAt = now();
  feedback.buzz(40);
  if (r.set >= it.sets) S.known[it.id] = (S.known[it.id] || 0) + 1;
  next(r, from);
}
function next(r, from) {
  const to = nextStep(r.items, r.i, r.set, (j) => isOff(r, j));
  if (!to) { r.i = r.items.length; return finish(r); }
  const same = to.i === r.i;
  Object.assign(r, { i: to.i, set: to.set });
  rest(r, to.rest, from, same);
}
/** Le geste en cours sort de la séance, on passe à la suite. */
function drop(r) { r.off = [...(r.off || []), r.i]; next(r); if (r.phase === 'rest') ready(r); }
function rest(r, sec, from = now(), same = false) {
  r.phase = 'rest';
  timer(r, sec, from);
  feedback.tone(587, 0.2);
  feedback.say(!same ? L(`Repos. Ensuite : ${move(item(r).id).name}.`, `Rest. Next: ${move(item(r).id).name}.`) : L('Repos.', 'Rest.'));
}
function finish(r) {
  r.phase = 'done';
  r.endedAt = r.endedAt || now();
  if (r.kind === 'walk') r.min = Math.max(1, Math.round(walked(r) / 60));
  feedback.success();
  feedback.say(L('Terminé. Bravo.', 'Done. Well done.'));
}

// ---------- Marche ----------
const walked = (r) => r.gone + (r.paused || r.phase !== 'walk' ? 0 : (now() - r.from) / 1000);

// ------------------------------------------------------------
// Horloge, quatre fois par seconde. Renvoie vrai s'il faut redessiner.
// ------------------------------------------------------------

const put = (id, t) => { const el = document.getElementById(id); if (el && el.textContent !== String(t)) el.textContent = t; };
/** Secondes seules, ou minutes au-delà d'une minute. */
const face = (left) => (left > 60 ? fmtClock(left) : Math.max(0, Math.ceil(left)));
const bar = (f) => { const el = document.getElementById('r-bar'); if (el) el.style.transform = `scaleX(${clamp(f, 0, 1)})`; };

export function tick() {
  const r = S.run;
  if (!r || r.paused) return false;
  if (r.phase === 'walk') {
    const s = walked(r), goal = r.goal * 60;
    put('r-clock', fmtClock(s));
    bar(s / goal);
    for (const [k, at, txt] of [['half', goal / 2, L('La moitié. Pense à faire demi-tour.', 'Halfway. Time to turn back.')], ['goal', goal, L('Objectif atteint.', 'Target reached.')]]) {
      if (s >= at && !r.said.includes(k)) { r.said.push(k); if (s < at + 60) { feedback.phase(); feedback.say(txt); } return true; }
    }
    return false;
  }
  if (!['lead', 'count', 'hold', 'switch', 'rest'].includes(r.phase)) return false;
  const left = (r.end - now()) / 1000, it = item(r), late = left < -8;
  if (left <= 0) {
    if (r.phase === 'lead' || r.phase === 'switch') { if (late) ready(r); else work(r); }
    else if (r.phase === 'rest') { if (r.set === 1 || late) ready(r); else lead(r); }
    else {
      const n = it.r;
      if (r.phase === 'count') feedback.say(String(n));
      sideDone(r, n, late ? now() : r.end);
    }
    return true;
  }
  const c = Math.ceil(left);
  if (r.phase === 'count') {
    const per = r.total / it.r, n = Math.min(it.r, Math.floor((r.total - left) / per));
    if (n > r.said) { r.said = n; feedback.tone(520, 0.08); feedback.say(it.r - n === 2 ? L(`${n}, encore deux`, `${n}, two more`) : String(n)); }
    put('r-clock', n);
  } else {
    if (c <= 3 && r.beep !== c) { r.beep = c; feedback.countdown(); }
    if (r.phase === 'hold' && c === Math.round(it.r / 2) && it.r >= 20 && r.said !== 'half') { r.said = 'half'; feedback.say(L('La moitié.', 'Halfway.')); }
    put('r-clock', face(left));
  }
  bar(1 - left / r.total);
  return false;
}
function pause(r) {
  if (r.phase === 'walk') {
    if (r.paused) { r.from = now(); r.paused = false; } else { r.gone = walked(r); r.paused = true; }
    return;
  }
  if (r.paused) { r.end = now() + r.left * 1000; r.paused = false; } else { r.left = Math.max(0.5, (r.end - now()) / 1000); r.paused = true; }
}
/** Cale la figure sur le compte ; fixe pendant la pause. */
export function beat() {
  const r = S.run;
  if (!r || r.phase !== 'count') return null;
  const left = r.paused ? r.left : (r.end - now()) / 1000;
  return { since: (r.total - left) * 1000, per: perRep(move(item(r).id)), frozen: r.paused };
}

// ------------------------------------------------------------
// Enregistrement et reprise
// ------------------------------------------------------------

const worth = (r) => r.done.length > 0 || r.hurt.length > 0 || (r.kind === 'walk' && walked(r) >= 60);

function save(r) {
  const date = new Date(r.startedAt), min = clamp(Math.round(((r.endedAt || now()) - r.startedAt) / 60000), 1, 240), hurt = r.hurt.length ? { hurt: r.hurt } : {};
  const ease = r.ease ? { ease: true } : {};
  // Une séance arrêtée après le socle compte comme dix minutes : la séance complète glisse
  const kind = r.kind === 'strength' && !r.done.some((s) => r.items[s.i].part === 'work') ? 'care' : r.kind;
  if (kind === 'walk') addEntry({ kind, min: r.min, ...hurt }, date);
  else addEntry({ kind, min, ...(kind === 'strength' ? { plan: r.letter } : {}), sets: r.done.map((s) => ({ id: s.id, w: s.w, r: s.r, ...(r.items[s.i].fixed ? {} : { feel: r.feel[s.id] || 'ok' }) })), ...hurt, ...ease }, date);
  S.run = null;
  globalThis.speechSynthesis?.cancel();
  toast(L(`${kindName(kind)} : enregistré.`, `${kindName(kind)}: saved.`), 'ok');
}

/** Séance restée ouverte : on reprend, ou on propose d'enregistrer ce qui a été fait. */
export function revive() {
  const r = S.run;
  if (!r) return;
  const ok = r.startedAt && Array.isArray(r.done) && Array.isArray(r.hurt) && (r.kind === 'walk' || (['strength', 'care'].includes(r.kind) && Array.isArray(r.items) && r.items.every((x) => hasMove(x.id))));
  if (!ok) { S.run = null; return; }
  const idle = now() - Math.max(r.lastAt, r.kind === 'walk' ? r.startedAt + r.goal * 60000 : 0);
  if (idle < 3 * 3600e3 || r.phase === 'done') return;
  if (r.kind === 'walk') { r.phase = 'done'; r.min = r.goal; return; }
  if (!worth(r)) { S.run = null; return; }
  r.phase = 'done';
  r.endedAt = r.lastAt;
}

// ------------------------------------------------------------
// Actions r:*
// ------------------------------------------------------------

export function runAction(act, v) {
  const r = S.run;
  if (!r) return;
  const it = item(r), m = it && move(it.id);
  switch (act) {
    case 'go': lead(r); break;
    case 'w': it.w = clamp(+(it.w + Number(v) * nudge(m)).toFixed(1), 0, m.max); feedback.tap(); break;
    case 'reps': it.r = clamp(it.r + Number(v) * (m.step ? 60 : m.timed ? 5 : 1), m.step ? 60 : m.timed ? 5 : 1, m.step ? 1800 : m.timed ? 180 : 40); feedback.tap(); break;
    case 'got': { // la voix a compté la série entière, la personne en a fait moins (ou plus)
      const [k, d] = v.split('|').map(Number), s = r.done[k];
      if (s) { s.r = clamp(s.r + d, 1, 60); feedback.tap(); }
      break;
    }
    case 'edit': r.edit = r.edit === v ? null : v; break;
    case 'min': r.min = clamp(r.min + Number(v), 1, 900); break;
    case 'pause': pause(r); feedback.tap(); break;
    case 'stop': { // série écourtée : on ne compte que ce qui a été fait
      const left = r.paused ? r.left : (r.end - now()) / 1000;
      if (r.phase === 'free') sideDone(r, it.r);
      else if (r.phase === 'hold') sideDone(r, Math.max(1, Math.round(r.total - left)));
      else if (r.phase === 'count') sideDone(r, Math.min(it.r, Math.floor((r.total - left) / (r.total / it.r))));
      else work(r);
      break;
    }
    case 'more': r.end = Math.max(r.end, now()) + 20000; r.total += 20; break;
    case 'skipRest': if (r.set === 1) ready(r); else lead(r); break;
    case 'redo': {
      const last = r.done.pop();
      if (!last) break;
      r.i = last.i;
      r.set = last.set;
      r.off = (r.off || []).filter((j) => j !== last.i);
      delete r.endedAt;
      ready(r);
      break;
    }
    case 'skip': drop(r); break;
    case 'swap': { // machine prise : l'app choisit le remplaçant
      r.busy = [...(r.busy || []), it.id]; // une machine déjà prise n'est pas reproposée
      const x = stand(S, S.day, it.id, [...r.busy, ...r.items.map((y) => y.id)]);
      if (!x) { drop(r); break; }
      const other = mate(r), j = other ? r.items.indexOf(other) : -1;
      Object.assign(it, x, { w: x.w || 0, warm: false });
      if (other) { // plus au même endroit : chacun finit de son côté, celui qui est commencé d'abord
        for (const y of [it, other]) { delete y.pair; y.rest = 60; }
        const did = r.set - 1; // tours déjà faits à deux : ils comptent pour celui qui attend son tour
        if (j > r.i) other.sets -= did;
        else if (r.set < other.sets) { it.sets -= did; r.i = j; r.set += 1; toast(L(`On finit d’abord : ${move(other.id).name}.`, `First we finish: ${move(other.id).name}.`)); }
      }
      ready(r);
      break;
    }
    case 'end': if (r.kind === 'walk') { r.gone = walked(r); r.paused = true; } finish(r); break;
    case 'pain': if (r.phase !== 'ready' && !r.paused && !['free', 'done'].includes(r.phase)) pause(r); r.back = r.phase; r.phase = 'pain'; globalThis.speechSynthesis?.cancel(); break;
    case 'painNo': r.phase = r.back; if (r.paused) pause(r); break;
    case 'painHere': {
      const id = curId(r);
      if (!r.hurt.includes(id)) r.hurt.push(id);
      r.paused = false;
      if (r.items) drop(r); else { if (r.kind === 'walk') r.phase = 'over'; finish(r); }
      break;
    }
    case 'painLeg':
      if (!r.hurt.includes(curId(r))) r.hurt.push(curId(r));
      S.stop = { since: dayKey() };
      if (r.kind === 'walk') r.phase = 'over';
      finish(r);
      break;
    case 'feel': { const [id, f] = v.split('|'); r.feel[id] = f; feedback.tap(); break; }
    case 'voice': S.set.voice = !S.set.voice; feedback.settings.voice = S.set.voice; if (S.set.voice) feedback.say(L('Voix activée.', 'Voice on.')); else globalThis.speechSynthesis?.cancel(); break;
    case 'quit':
      if (r.phase !== 'done' && worth(r)) { if (r.kind === 'walk') { r.gone = walked(r); r.paused = true; } finish(r); } else if (!worth(r) || confirm(L('Quitter sans enregistrer ?', 'Leave without saving?'))) { S.run = null; globalThis.speechSynthesis?.cancel(); }
      break;
    case 'resume':
      delete r.endedAt;
      if (r.kind === 'walk') { r.phase = 'walk'; r.from = now(); r.paused = false; } else ready(r);
      break;
    case 'save': save(r); break;
    default: return;
  }
  commit();
}

// ------------------------------------------------------------
// Vues
// ------------------------------------------------------------

const step = (act, label, val, key = '') => html`<div class="stepper"><button data-act="r:${act}" data-v="${key}-1" aria-label="${label} −">${icon('minus')}</button><p><b>${val}</b><span>${label}</span></p><button data-act="r:${act}" data-v="${key}1" aria-label="${label} +">${icon('plus')}</button></div>`;
/** Répétitions vraiment faites pour la série k. Les tenues au chrono sont déjà justes. */
const gotStep = (r, k, label) => (r.done[k] && !move(r.done[k].id).timed ? step('got', label, r.done[k].r, `${k}|`) : '');
const pace = () => html`<div class="r-bar"><i id="r-bar"></i></div>`;
const painBtn = () => html`<button class="link pain" data-act="r:pain">${L('Ça fait mal', 'It hurts')}</button>`;

export function sessionView() {
  const r = S.run;
  if (!r) return null;
  const count = r.items ? `${Math.min(r.i + 1, r.items.length)} / ${r.items.length}` : '';
  const parts = { ready: readyView, lead: workView, count: workView, hold: workView, switch: workView, free: workView, rest: restView, walk: walkView, pain: painView, done: doneView };
  const [body, foot] = parts[r.phase](r);
  return html`<main class="run ${r.phase} ${r.kind}" aria-label="${L('Séance', 'Session')}">
    <header><button class="ib" data-act="r:quit" aria-label="${L('Quitter la séance', 'Leave the session')}">${icon('x')}</button><span>${count}</span>
      <button class="ib" data-act="r:voice" aria-pressed="${S.set.voice}" aria-label="${L('Voix', 'Voice')}">${icon(S.set.voice ? 'voice' : 'mute')}</button></header>
    <div class="r-body">${body}</div><footer>${foot}</footer></main>`;
}

/** Jusqu'où pousser une série, selon l'étape. */
const effort = (r) => (r.ease || r.stage === 'ski' ? L('Reste facile : garde 3 ou 4 répétitions en réserve.', 'Keep it easy: leave 3 or 4 reps in the tank.')
  : r.stage === 'core' ? L('Arrête la série avec 2 ou 3 répétitions en réserve.', 'Stop the set with 2 or 3 reps in the tank.') : L('Arrête la série quand il te reste 1 ou 2 répétitions propres.', 'Stop the set with 1 or 2 clean reps left.'));

function readyView(r) {
  const it = item(r), m = move(it.id), g = guide(it.id), fresh = (S.known[it.id] || 0) < 2;
  return [html`<h1>${m.name}</h1><p class="lead">${g.plain}</p>${figureLesson(it.id)}
    <div class="steppers">${step('reps', m.step ? 'minutes' : m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps'), m.step ? dec(Math.round(it.r / 6) / 10) : it.r)}${m.inc ? step('w', m.unit === '%' ? L('% de pente', '% slope') : m.pair ? L('kg chacun', 'kg each') : 'kg', dec(it.w)) : ''}</div>
    <p class="fine">${m.step ? '' : `${it.sets > 1 ? L(`${it.sets} séries`, `${it.sets} sets`) : L('1 série', '1 set')}${m.sides ? L(', des deux côtés', ', both sides') : ''}. `}${it.why || ''}</p>
    ${mate(r) ? html`<p class="tip">${L(`En alternance avec : ${move(mate(r).id).name}. Une série de l’un, une série de l’autre, au même endroit.`, `Alternating with: ${move(mate(r).id).name}. One set of each in turn, in the same spot.`)}</p>` : ''}
    ${it.warm ? html`<p class="tip">${L(`D’abord une série légère : 8 répétitions à ${kg(half(m, it.w))}.`, `First one light set: 8 reps at ${kg(half(m, it.w))}.`)}</p>` : ''}
    ${it.part === 'work' ? html`<p class="fine">${effort(r)}</p>` : ''}
    ${fresh ? html`<ul class="cues"><li>${g.setup}</li><li>${g.steps[0]}</li><li>${g.breathe}</li></ul>` : ''}`,
  html`<button class="go" data-act="r:go">${L('Je suis en place', 'I’m in place')}</button><div class="row"><button class="link" data-act="sheet" data-v="guide|${it.id}|run">${L('Fiche complète', 'Full guide')}</button>${!it.fixed && insteadOf(it.id).length ? html`<button class="link" data-act="r:swap">${L('Machine prise', 'Machine taken')}</button>` : html`<button class="link" data-act="r:skip">${L('Passer', 'Skip')}</button>`}${painBtn()}</div>`];
}

function workView(r) {
  const it = item(r), m = move(it.id), sides = m.sides ? [L('Premier côté', 'First side'), L('Autre côté', 'Other side')][r.side] : '';
  const wait = r.phase === 'lead' || r.phase === 'switch', left = r.paused ? r.left : (r.end - now()) / 1000;
  const big = r.phase === 'count' ? r.said || 0 : r.phase === 'free' ? it.r : face(left);
  const still = r.phase === 'hold' && !m.moving ? 'b' : wait && !m.timed ? 'a' : 'anim';
  return [html`<h1>${m.name}</h1><div class="stage">${figure(it.id, still)}</div>
    <p class="phase">${wait ? (r.phase === 'switch' ? L('Change de côté', 'Switch sides') : L('En place', 'Get set')) : r.phase === 'hold' ? (m.moving ? L('Marche', 'Walk') : L('Tiens', 'Hold')) : r.phase === 'free' ? L('À ton rythme', 'At your own pace') : L('Suis la voix', 'Follow the voice')}</p>
    <p class="clock"><b id="r-clock">${big}</b>${r.phase === 'count' ? html`<small>/ ${it.r}</small>` : ''}</p>
    <p class="fine">${[it.sets > 1 ? L(`Série ${r.set} sur ${it.sets}`, `Set ${r.set} of ${it.sets}`) : '', sides, loadText(m, it.w)].filter(Boolean).join(' · ')}</p>${pace()}`,
  html`<button class="${r.phase === 'free' ? 'go' : 'btn wide'}" data-act="r:stop">${wait ? L('Commencer tout de suite', 'Start right now') : r.phase === 'free' ? L('Série faite', 'Set done') : L('J’arrête la série ici', 'End this set here')}</button>
    <div class="row">${r.phase === 'free' ? '' : html`<button class="link" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button>`}${painBtn()}</div>`];
}

/** Ce qu'on corrige : le geste est nommé quand le suivant affiché n'est pas le même. */
const did = (r, k) => { const id = r.done[k]?.id, n = L('répétitions faites', 'reps done'); return id && id !== item(r).id ? `${move(id).name} · ${n}` : n; };
function restView(r) {
  const it = item(r), m = move(it.id), left = r.paused ? r.left : (r.end - now()) / 1000, same = r.set > 1, k = r.done.length - 1, fix = r.fix ? gotStep(r, k, did(r, k)) : '';
  return [html`<p class="phase">${L('Repos', 'Rest')}</p><p class="clock"><b id="r-clock">${face(left)}</b></p>${pace()}
    ${fix ? html`<div class="steppers">${fix}</div>` : ''}
    <section class="upnext"><div class="thumb">${figure(it.id, 'b', true)}</div><div><small>${same ? L(`Série ${r.set} sur ${it.sets}`, `Set ${r.set} of ${it.sets}`) : L('Ensuite', 'Next')}</small><h2>${m.name}</h2><p>${doseText({ ...it, sets: 1 })}${it.w ? ` · ${loadText(m, it.w)}` : ''}</p></div></section>
    ${same && m.inc ? html`<div class="steppers">${step('w', L('trop lourd, trop léger ?', 'too heavy, too light?'), kg(it.w))}</div>` : ''}`,
  html`<button class="btn wide" data-act="r:skipRest">${L('Je suis prêt', 'I’m ready')}</button><div class="row"><button class="link" data-act="r:more">+20 s</button><button class="link" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button><button class="link" data-act="r:redo">${L('Refaire', 'Redo')}</button>${painBtn()}</div>`];
}

function walkView(r) {
  const s = walked(r), over = s >= r.goal * 60;
  return [html`<div class="stage tall">${figure('walk')}</div><p class="phase">${over ? L('Objectif atteint, continue si tu veux', 'Target reached, go on if you like') : L(`Objectif ${r.goal} min`, `Target ${r.goal} min`)}</p>
    <p class="clock"><b id="r-clock">${fmtClock(s)}</b></p>${pace()}<p class="fine">${L('Tu peux ranger le téléphone : le temps continue écran éteint.', 'You can put the phone away: time keeps running with the screen off.')}</p>`,
  html`<button class="go" data-act="r:end">${L('Je suis arrivé', 'I’m back')}</button><div class="row"><button class="link" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button>${painBtn()}</div>`];
}
function painView(r) {
  const n = r.items ? move(curId(r)).name : kindName(r.kind);
  return [html`<h1>${L('Où est la douleur ?', 'Where does it hurt?')}</h1><div class="choices">
    <button data-act="r:painHere"><b>${L('Dans le dos, ou ailleurs sur place', 'In my back, or right where I’m working')}</b><span>${r.items ? L(`On arrête : ${n}. La suite continue sans lui.`, `We stop: ${n}. The rest goes on without it.`) : L('On s’arrête là et on garde ce qui est fait.', 'We stop here and keep what’s done.')}</span></button>
    <button data-act="r:painLeg"><b>${L('Elle descend dans la jambe, ou ça fourmille', 'It runs down my leg, or it tingles')}</b><span>${L('On arrête la séance et l’entraînement, le temps d’un avis.', 'We stop the session and training until you get advice.')}</span></button>
    <button data-act="r:painNo"><b>${L('Rien de tout ça, on continue', 'None of that, carry on')}</b><span>${L('Les muscles qui chauffent, c’est normal.', 'Burning muscles are normal.')}</span></button></div>`, ''];
}

const FEELS = () => [['easy', L('Facile', 'Easy')], ['ok', L('Bien', 'Good')], ['hard', L('Dur', 'Hard')]];
const feels = (r, id) => html`<div class="seg" role="group" aria-label="${L('Ressenti', 'How it felt')}">${FEELS().map(([f, t]) => html`<button data-act="r:feel" data-v="${id}|${f}" aria-pressed="${(r.feel[id] || 'ok') === f}">${t}</button>`)}</div>`;

function doneView(r) {
  let body;
  if (r.kind === 'walk') body = html`<div class="steppers">${step('min', 'minutes', r.min)}</div>`;
  else {
    // Le socle ne se note pas : une ligne suffit, sauf s'il est toute la séance
    const all = [...new Set(r.done.map((s) => s.id))], rated = (id) => r.done.some((s) => s.id === id && !r.items[s.i].fixed), ids = all.some(rated) ? all.filter(rated) : all, rest = all.filter((id) => !ids.includes(id));
    body = html`${rest.length ? html`<p class="fine">${rest.map((id) => move(id).name).join(', ')}.</p>` : ''}<ul class="recap">${ids.map((id) => { const m = move(id), ss = r.done.filter((s) => s.id === id), sum = `${ss.map((s) => amount(m, s.r)).join(' · ')}${ss[0].w ? ` · ${loadText(m, ss[ss.length - 1].w)}` : ''}`; return html`<li><div class="thumb">${figure(id, 'b', true)}</div><div><b>${m.name}</b>${m.timed ? html`<span>${sum}</span>` : html`<button class="fix" data-act="r:edit" data-v="${id}" aria-expanded="${r.edit === id}">${sum}${icon('edit')}</button>`}${r.edit === id ? html`<div class="fixes">${ss.map((s, n) => gotStep(r, r.done.indexOf(s), ss.length > 1 ? L(`série ${n + 1}`, `set ${n + 1}`) : L('répétitions', 'reps')))}</div>` : ''}${r.items[ss[0].i].fixed ? '' : feels(r, id)}</div></li>`; })}</ul>`;
  }
  return [html`<h1>${L('C’est fait.', 'Done.')}</h1><p class="lead">${r.kind === 'strength' ? r.stage === 'muscle' ? L('C’était comment ? « Dur » est normal ici, tant que le geste reste propre. Touche les chiffres pour les corriger.', 'How was it? “Hard” is normal here, as long as your form stays clean. Tap the numbers to correct them.') : L('C’était comment ? Change seulement ce qui n’était pas « bien ». Touche les chiffres pour les corriger.', 'How was it? Only change what wasn’t “good”. Tap the numbers to correct them.') : r.kind === 'care' ? L('Ton dos te remercie.', 'Your back thanks you.') : L('Vérifie, puis enregistre.', 'Check, then save.')}</p>${body}
    ${r.hurt.length ? html`<p class="fine">${L('Douleur notée : ', 'Pain noted: ')}${r.hurt.map((id) => move(id)?.name).join(', ')}.</p>` : ''}`,
  html`<button class="go" data-act="r:save">${L('Enregistrer', 'Save')}</button><div class="row"><button class="link" data-act="r:resume">${L('Pas fini, reprendre', 'Not finished, resume')}</button></div>`];
}
