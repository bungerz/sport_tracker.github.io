// ============================================================
// Séance plein écran, téléphone posé : la voix annonce, compte et enchaîne.
// Tous les minuteurs partent de l'heure réelle : justes même écran éteint.
// ============================================================

import { html, raw, icon, fmtClock, feedback, toast, clamp, dayKey, uid } from './lib.js';
import { L } from './i18n.js';
import { S, commit, addEntry } from './store.js';
import { move, hasMove, rowSegments, ROW_SPM, kindName, BREAKS } from './moves.js';
import { guide, durOf } from './guides.js';
import { figure, figureLesson } from './figures.js';
import { judge } from './engine.js';
import { erg, canLink, linkErg } from './erg.js';

const LEAD = 6, SWITCH = 6, now = () => Date.now();
const kg = (n) => `${String(n).replace('.', L(',', '.'))} kg`;
export const loadText = (m, w) => (!m.inc || !w ? '' : m.pair ? L(`2 haltères de ${kg(w)}`, `two ${kg(w)} dumbbells`) : kg(w));
export const doseText = (it) => { const m = move(it.id); return `${it.sets > 1 ? `${it.sets} × ` : ''}${it.r}${m.timed ? ' s' : ''}${m.sides ? L(' par côté', ' per side') : ''}`; };
const perRep = (m) => (m.hold ? m.hold + 3 : durOf(m.id));

// ------------------------------------------------------------
// Démarrage
// ------------------------------------------------------------

const base = (kind) => ({ kind, id: uid('s'), startedAt: now(), lastAt: now(), hurt: [], done: [], feel: {}, paused: false, ease: ['ease', 'flare'].includes(judge(S, S.day).state) });

export function startMoves(plan, place) {
  feedback.unlock();
  S.run = { ...base(plan.type), place, i: 0, set: 1, side: 0, items: plan.items.map(({ id, sets, r, w, why, fixed, slot }) => ({ id, sets, r, w: w || 0, why, fixed: !!fixed, slot })) };
  ready(S.run);
}
export function startBreak(n) {
  const [id, r] = BREAKS[n % BREAKS.length];
  startMoves({ type: 'break', items: [{ id, sets: 1, r, w: 0, fixed: true }] }, S.set.place);
}
export function startRow(plan) {
  feedback.unlock();
  S.run = { ...base('row'), phase: 'ready', watts: plan.watts, spm: ROW_SPM[0], segs: rowSegments(plan.format), seg: 0, didWork: 0, live: { n: 0, w: 0, s: 0 } };
  feedback.say(L(`Rameur. ${plan.watts} watts.`, `Rower. ${plan.watts} watts.`));
}
export function startWalk(min, weight = 0) {
  feedback.unlock();
  S.run = { ...base('walk'), phase: 'walk', goal: min, kg: weight, said: [], from: now(), gone: 0 };
  feedback.say(weight ? L(`C’est parti : ${min} minutes avec ${weight} kilos.`, `Off you go: ${min} minutes with ${weight} kilos.`) : L(`C’est parti pour ${min} minutes.`, `Off you go for ${min} minutes.`));
}

const item = (r) => r.items?.[r.i];
const curId = (r) => (r.kind === 'row' ? 'rower' : r.kind === 'walk' ? (r.kg ? 'pack_walk' : 'walk') : item(r)?.id);
const timer = (r, sec, from = now()) => { r.end = from + sec * 1000; r.total = sec; r.beep = 0; r.paused = false; };

// ------------------------------------------------------------
// Enchaînement d'une série : prêt → en place → côté A → (côté B) → repos
// ------------------------------------------------------------

function ready(r) {
  const it = item(r);
  if (!it) return finish(r);
  r.phase = 'ready';
  const m = move(it.id), load = loadText(m, it.w).replace('kg', 'kilos');
  feedback.say(`${m.name}. ${(S.known[it.id] || 0) < 2 ? guide(it.id)?.plain || '' : ''} ${it.r} ${m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps')}${m.sides ? L(' par côté', ' per side') : ''}${load ? `, ${load}` : ''}.`);
}
function lead(r) {
  r.phase = 'lead';
  r.side = 0;
  r.got = [];
  timer(r, LEAD);
  feedback.say(r.set > 1 ? L(`Série ${r.set}. En place.`, `Set ${r.set}. Get set.`) : L('En place.', 'Get set.'));
}
function work(r, from) {
  const it = item(r), m = move(it.id);
  r.said = 0;
  if (m.timed) { r.phase = 'hold'; timer(r, it.r, from); feedback.phase(); feedback.say(it.id === 'suitcase_carry' ? L('Marche.', 'Walk.') : L('Tiens.', 'Hold.')); return; }
  feedback.phase();
  if (!S.set.count) { r.phase = 'free'; return; }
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
  r.lastAt = now();
  feedback.buzz(40);
  if (r.set < it.sets) { r.set += 1; rest(r, it.fixed ? 15 : S.set.rest, from); return; }
  S.known[it.id] = (S.known[it.id] || 0) + 1;
  next(r, from);
}
function next(r, from) {
  r.i += 1;
  r.set = 1;
  const it = item(r);
  if (!it) return finish(r);
  rest(r, it.fixed ? 15 : S.set.rest, from);
}
function rest(r, sec, from = now()) {
  r.phase = 'rest';
  timer(r, sec, from);
  feedback.tone(587, 0.2);
  feedback.say(r.set === 1 ? L(`Repos. Ensuite : ${move(item(r).id).name}.`, `Rest. Next: ${move(item(r).id).name}.`) : L('Repos.', 'Rest.'));
}
function finish(r) {
  r.phase = 'done';
  r.endedAt = r.endedAt || now();
  if (r.kind === 'break') { if (r.done.length || r.hurt.length) return save(r); S.run = null; return; }
  if (r.kind === 'walk') r.min = Math.max(1, Math.round(walked(r) / 60));
  if (r.kind === 'row' && r.live.n) { r.watts = Math.round(r.live.w / r.live.n); r.spm = Math.round(r.live.s / r.live.n) || r.spm; }
  feedback.success();
  feedback.say(L('Terminé. Bravo.', 'Done. Well done.'));
}

// ---------- Rameur ----------
function segment(r, from) {
  const seg = r.segs[r.seg];
  r.phase = 'row';
  timer(r, seg.sec, from);
  feedback.phase();
  feedback.say(seg.type === 'warm' ? L('Échauffement. Rame doucement, pousse avec les jambes.', 'Warm-up. Row easy, push with your legs.')
    : seg.type === 'work' ? L(`Effort ${seg.round}. ${r.watts} watts, dos long.`, `Effort ${seg.round}. ${r.watts} watts, long back.`) : L('Doucement. Relâche les épaules.', 'Easy. Relax your shoulders.'));
}
function nextSeg(r, skipped, from) {
  if (r.segs[r.seg].type === 'work' && !skipped) r.didWork += 1;
  r.seg += 1;
  r.lastAt = now();
  if (!r.segs[r.seg]) { r.full = r.didWork === r.segs.filter((s) => s.type === 'work').length; return finish(r); }
  segment(r, from);
}

// ---------- Marche ----------
const walked = (r) => r.gone + (r.paused || r.phase !== 'walk' ? 0 : (now() - r.from) / 1000);

// ------------------------------------------------------------
// Horloge, quatre fois par seconde. Renvoie vrai s'il faut redessiner.
// ------------------------------------------------------------

const put = (id, t) => { const el = document.getElementById(id); if (el && el.textContent !== String(t)) el.textContent = t; };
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
  if (!['lead', 'count', 'hold', 'switch', 'rest', 'row'].includes(r.phase)) return false;
  const left = (r.end - now()) / 1000, it = item(r), late = left < -8;
  if (r.phase === 'row' && r.segs[r.seg].type === 'work' && erg.state === 'on' && erg.watts) { r.live.n += 1; r.live.w += erg.watts; r.live.s += erg.spm; }
  if (left <= 0) {
    if (r.phase === 'row') { if (late) { nextSeg(r); if (r.phase === 'row') pause(r); } else nextSeg(r, false, r.end); }
    else if (r.phase === 'lead' || r.phase === 'switch') { if (late) ready(r); else work(r); }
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
    put('r-clock', r.phase === 'row' || (r.phase === 'rest' && left > 59) ? fmtClock(left) : c);
  }
  if (r.phase === 'row' && erg.state === 'on') { put('erg-w', erg.watts); put('erg-s', erg.spm); }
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

const worth = (r) => r.done.length > 0 || r.hurt.length > 0 || (r.kind === 'row' && r.seg > 0) || (r.kind === 'walk' && walked(r) >= 60);

function save(r) {
  const date = new Date(r.startedAt), min = clamp(Math.round(((r.endedAt || now()) - r.startedAt) / 60000), 1, 240), hurt = r.hurt.length ? { hurt: r.hurt } : {};
  const ease = r.ease ? { ease: true } : {};
  if (r.kind === 'walk') addEntry({ kind: 'walk', min: r.min, kg: r.kg, ...hurt }, date);
  else if (r.kind === 'row') addEntry({ kind: 'row', min: Math.max(1, Math.round(r.segs.slice(0, r.seg).reduce((a, s) => a + s.sec, 0) / 60)), watts: r.watts, spm: r.spm, feel: r.feel.rower || 'ok', full: !!r.full, ...hurt, ...ease }, date);
  else addEntry({ kind: r.kind, min, place: r.place, sets: r.done.map((s) => ({ id: s.id, w: s.w, r: s.r, ...(r.items[s.i].fixed ? {} : { feel: r.feel[s.id] || 'ok' }) })), ...hurt, ...ease }, date);
  Object.assign(S, { run: null, swaps: {}, force: null, open: null });
  globalThis.speechSynthesis?.cancel();
  toast(L(`${kindName(r.kind)} : enregistré.`, `${kindName(r.kind)}: saved.`), 'ok');
}

/** Séance restée ouverte : on reprend, ou on propose d'enregistrer ce qui a été fait. */
export function revive() {
  const r = S.run;
  if (!r) return;
  const ok = r.startedAt && Array.isArray(r.done) && Array.isArray(r.hurt) && (r.kind === 'walk' || (r.kind === 'row' ? Array.isArray(r.segs) : Array.isArray(r.items) && r.items.every((x) => hasMove(x.id))));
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
    case 'go': if (r.kind === 'row') segment(r); else lead(r); break;
    case 'w': it.w = clamp(+(it.w + Number(v) * m.inc).toFixed(1), 0, m.max); feedback.tap(); break;
    case 'reps': it.r = clamp(it.r + Number(v) * (m.timed ? 5 : 1), m.timed ? 5 : 1, m.timed ? 180 : 40); feedback.tap(); break;
    case 'watts': r.watts = clamp(r.watts + Number(v), 20, 600); break;
    case 'spm': r.spm = clamp(r.spm + Number(v), 10, 40); break;
    case 'min': r.min = clamp(r.min + Number(v), 1, 900); break;
    case 'kg': r.kg = clamp(r.kg + Number(v), 0, 40); break;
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
      delete r.endedAt;
      ready(r);
      break;
    }
    case 'skip': next(r); if (r.phase === 'rest') ready(r); break;
    case 'segSkip': nextSeg(r, true); break;
    case 'end': if (r.kind === 'walk') { r.gone = walked(r); r.paused = true; } finish(r); break;
    case 'pain': if (r.phase !== 'ready' && !r.paused && !['free', 'done'].includes(r.phase)) pause(r); r.back = r.phase; r.phase = 'pain'; globalThis.speechSynthesis?.cancel(); break;
    case 'painNo': r.phase = r.back; if (r.paused) pause(r); break;
    case 'painHere': {
      const id = curId(r);
      if (!r.hurt.includes(id)) r.hurt.push(id);
      r.paused = false;
      if (r.items) { next(r); if (r.phase === 'rest') ready(r); } else { if (r.kind === 'walk') r.phase = 'over'; finish(r); }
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
    case 'erg': linkErg(() => commit()); return;
    case 'quit':
      if (r.phase !== 'done' && worth(r)) { if (r.kind === 'walk') { r.gone = walked(r); r.paused = true; } finish(r); } else if (!worth(r) || confirm(L('Quitter sans enregistrer ?', 'Leave without saving?'))) { S.run = null; globalThis.speechSynthesis?.cancel(); }
      break;
    case 'resume':
      delete r.endedAt;
      if (r.kind === 'walk') { r.phase = 'walk'; r.from = now(); r.paused = false; } else if (r.kind === 'row') segment(r); else ready(r);
      break;
    case 'save': save(r); break;
    default: return;
  }
  commit();
}

// ------------------------------------------------------------
// Vues
// ------------------------------------------------------------

const step = (act, label, val, d = 1) => html`<div class="stepper"><button data-act="r:${act}" data-v="${-d}" aria-label="${label} −">${icon('minus')}</button><p><b>${val}</b><span>${label}</span></p><button data-act="r:${act}" data-v="${d}" aria-label="${label} +">${icon('plus')}</button></div>`;
const pace = () => html`<div class="r-bar"><i id="r-bar"></i></div>`;
const painBtn = () => html`<button class="link pain" data-act="r:pain">${L('Ça fait mal', 'It hurts')}</button>`;

export function sessionView() {
  const r = S.run;
  if (!r) return null;
  const count = r.items ? `${Math.min(r.i + 1, r.items.length)} / ${r.items.length}` : r.kind === 'row' ? `${Math.min(r.seg + 1, r.segs.length)} / ${r.segs.length}` : '';
  const parts = { ready: r.kind === 'row' ? rowReady : readyView, lead: workView, count: workView, hold: workView, switch: workView, free: workView, rest: restView, row: rowView, walk: walkView, pain: painView, done: doneView };
  const [body, foot] = parts[r.phase](r);
  return html`<main class="run ${r.phase} ${r.kind}" aria-label="${L('Séance', 'Session')}">
    <header><button class="ib" data-act="r:quit" aria-label="${L('Quitter la séance', 'Leave the session')}">${icon('x')}</button><span>${count}</span>
      <button class="ib" data-act="r:voice" aria-pressed="${S.set.voice}" aria-label="${L('Voix', 'Voice')}">${icon(S.set.voice ? 'voice' : 'mute')}</button></header>
    <div class="r-body">${body}</div><footer>${foot}</footer></main>`;
}

function readyView(r) {
  const it = item(r), m = move(it.id), g = guide(it.id), fresh = (S.known[it.id] || 0) < 2;
  return [html`<h1>${m.name}</h1><p class="lead">${g.plain}</p>${figureLesson(it.id)}
    <div class="steppers">${step('reps', m.timed ? L('secondes', 'seconds') : L('répétitions', 'reps'), it.r)}${m.inc ? step('w', m.pair ? L('kg chacun', 'kg each') : 'kg', String(it.w).replace('.', L(',', '.'))) : ''}</div>
    <p class="fine">${it.sets > 1 ? L(`${it.sets} séries`, `${it.sets} sets`) : L('1 série', '1 set')}${m.sides ? L(', des deux côtés', ', both sides') : ''}. ${it.why || ''}</p>
    ${fresh ? html`<ul class="cues"><li>${g.setup}</li><li>${g.steps[0]}</li><li>${g.breathe}</li></ul>` : ''}`,
  html`<button class="go" data-act="r:go">${L('Je suis en place', 'I’m in place')}</button><div class="row"><button class="link" data-act="sheet" data-v="guide|${it.id}|run">${L('Fiche complète', 'Full guide')}</button>${r.kind === 'break' ? '' : html`<button class="link" data-act="r:skip">${L('Passer', 'Skip')}</button>`}${painBtn()}</div>`];
}

function workView(r) {
  const it = item(r), m = move(it.id), sides = m.sides ? [L('Premier côté', 'First side'), L('Autre côté', 'Other side')][r.side] : '';
  const wait = r.phase === 'lead' || r.phase === 'switch', left = Math.max(0, Math.ceil(r.paused ? r.left : (r.end - now()) / 1000));
  const big = r.phase === 'count' ? r.said || 0 : r.phase === 'free' ? it.r : left;
  const still = r.phase === 'hold' && it.id !== 'suitcase_carry' ? 'b' : wait && !m.timed ? 'a' : 'anim';
  return [html`<h1>${m.name}</h1><div class="stage">${figure(it.id, still)}</div>
    <p class="phase">${wait ? (r.phase === 'switch' ? L('Change de côté', 'Switch sides') : L('En place', 'Get set')) : r.phase === 'hold' ? (it.id === 'suitcase_carry' ? L('Marche', 'Walk') : L('Tiens', 'Hold')) : r.phase === 'free' ? L('À ton rythme', 'At your own pace') : L('Suis la voix', 'Follow the voice')}</p>
    <p class="clock"><b id="r-clock">${big}</b>${r.phase === 'count' ? html`<small>/ ${it.r}</small>` : ''}</p>
    <p class="fine">${[it.sets > 1 ? L(`Série ${r.set} sur ${it.sets}`, `Set ${r.set} of ${it.sets}`) : '', sides, loadText(m, it.w)].filter(Boolean).join(' · ')}</p>${pace()}`,
  html`<button class="${r.phase === 'free' ? 'go' : 'btn wide'}" data-act="r:stop">${wait ? L('Commencer tout de suite', 'Start right now') : r.phase === 'free' ? L('Série faite', 'Set done') : L('J’arrête la série ici', 'End this set here')}</button>
    <div class="row">${r.phase === 'free' ? '' : html`<button class="link" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button>`}${painBtn()}</div>`];
}

function restView(r) {
  const it = item(r), m = move(it.id), left = Math.max(0, Math.ceil(r.paused ? r.left : (r.end - now()) / 1000)), same = r.set > 1;
  return [html`<p class="phase">${L('Repos', 'Rest')}</p><p class="clock"><b id="r-clock">${left > 59 ? fmtClock(left) : left}</b></p>${pace()}
    <section class="upnext"><div class="thumb">${figure(it.id, 'b', true)}</div><div><small>${same ? L(`Série ${r.set} sur ${it.sets}`, `Set ${r.set} of ${it.sets}`) : L('Ensuite', 'Next')}</small><h2>${m.name}</h2><p>${doseText({ ...it, sets: 1 })}${it.w ? ` · ${loadText(m, it.w)}` : ''}</p></div></section>
    ${same && m.inc ? html`<div class="steppers">${step('w', L('trop lourd, trop léger ?', 'too heavy, too light?'), kg(it.w))}</div>` : ''}`,
  html`<button class="btn wide" data-act="r:skipRest">${L('Je suis prêt', 'I’m ready')}</button><div class="row"><button class="link" data-act="r:more">+20 s</button><button class="link" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button><button class="link" data-act="r:redo">${L('Refaire', 'Redo')}</button>${painBtn()}</div>`];
}

const ergBtn = () => (!canLink() ? '' : erg.state === 'on' ? html`<p class="fine ok">${icon('check')} ${L('Moniteur connecté : watts en direct.', 'Monitor linked: live watts.')}</p>`
  : html`<button class="btn wide" data-act="r:erg" ${raw(erg.state === 'linking' ? 'disabled' : '')}>${erg.state === 'linking' ? L('Recherche du moniteur…', 'Looking for the monitor…') : L('Connecter le moniteur PM5', 'Link the PM5 monitor')}</button>${erg.state === 'failed' || erg.state === 'lost' ? html`<p class="fine">${L('Connexion perdue. Sur le PM5 : Menu, puis Connecter. La séance marche aussi sans.', 'Link lost. On the PM5: Menu, then Connect. The session also works without it.')}</p>` : ''}`);

function rowReady(r) {
  const g = guide('rower'), w = r.segs.filter((s) => s.type === 'work');
  return [html`<h1>${move('rower').name}</h1><p class="lead">${g.plain}</p>${figureLesson('rower')}
    <div class="steppers">${step('watts', 'watts', r.watts, 5)}</div>
    <p class="fine">${L(`Échauffement ${r.segs[0].sec / 60} min, puis ${w.length} × ${w[0].sec / 60} min à ${r.watts} W, 18 à 20 coups par minute.`, `Warm-up ${r.segs[0].sec / 60} min, then ${w.length} × ${w[0].sec / 60} min at ${r.watts} W, 18 to 20 strokes a minute.`)}</p>${ergBtn()}`,
  html`<button class="go" data-act="r:go">${L('Je suis en place', 'I’m in place')}</button><div class="row"><button class="link" data-act="sheet" data-v="guide|rower|run">${L('Fiche complète', 'Full guide')}</button>${painBtn()}</div>`];
}
function rowView(r) {
  const s = r.segs[r.seg], left = Math.max(0, Math.ceil(r.paused ? r.left : (r.end - now()) / 1000)), n = r.segs.filter((x) => x.type === 'work').length, nxt = r.segs[r.seg + 1];
  return [html`<div class="stage">${figure('rower')}</div><p class="phase">${{ warm: L('Échauffement', 'Warm-up'), work: L(`Effort ${s.round} sur ${n}`, `Effort ${s.round} of ${n}`), rest: L('Doucement', 'Easy') }[s.type]}</p>
    <p class="clock"><b id="r-clock">${fmtClock(left)}</b></p>${pace()}
    ${erg.state === 'on' ? html`<p class="live"><b id="erg-w">${erg.watts}</b> W <b id="erg-s">${erg.spm}</b> ${L('coups/min', 'strokes/min')}</p>` : ''}
    <p class="aimline">${s.type === 'work' ? L(`Vise ${r.watts} W, 18 à 20 coups par minute`, `Aim for ${r.watts} W, 18 to 20 strokes a minute`) : L('Léger, sans compter les watts', 'Light, forget the watts')}</p>
    <p class="fine">${nxt ? L(`Ensuite : ${nxt.type === 'work' ? 'effort' : 'repos'} ${fmtClock(nxt.sec)}`, `Next: ${nxt.type === 'work' ? 'effort' : 'easy'} ${fmtClock(nxt.sec)}`) : L('Dernier bloc', 'Last block')}</p>`,
  html`<button class="btn wide" data-act="r:pause">${r.paused ? L('Reprendre', 'Resume') : L('Pause', 'Pause')}</button><div class="row"><button class="link" data-act="r:segSkip">${L('Bloc suivant', 'Next block')}</button><button class="link" data-act="r:end">${L('Terminer', 'Finish')}</button>${painBtn()}</div>`];
}
function walkView(r) {
  const s = walked(r), over = s >= r.goal * 60;
  return [html`<div class="stage tall">${figure(r.kg ? 'pack_walk' : 'walk')}</div><p class="phase">${over ? L('Objectif atteint, continue si tu veux', 'Target reached, go on if you like') : L(`Objectif ${r.goal} min${r.kg ? `, ${r.kg} kg` : ''}`, `Target ${r.goal} min${r.kg ? `, ${r.kg} kg` : ''}`)}</p>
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
  if (r.kind === 'walk') body = html`<div class="steppers">${step('min', L('minutes', 'minutes'), r.min)}${step('kg', L('kg dans le sac', 'kg in the pack'), r.kg)}</div>`;
  else if (r.kind === 'row') body = html`<div class="steppers">${step('watts', L('watts en moyenne', 'average watts'), r.watts, 5)}${step('spm', L('coups par minute', 'strokes a minute'), r.spm)}</div>${feels(r, 'rower')}`;
  else {
    const ids = [...new Set(r.done.map((s) => s.id))];
    body = html`<ul class="recap">${ids.map((id) => { const m = move(id), ss = r.done.filter((s) => s.id === id); return html`<li><div class="thumb">${figure(id, 'b', true)}</div><div><b>${m.name}</b><span>${ss.map((s) => `${s.r}${m.timed ? ' s' : ''}`).join(' · ')}${ss[0].w ? ` · ${kg(ss[ss.length - 1].w)}` : ''}</span>${r.kind === 'strength' ? feels(r, id) : ''}</div></li>`; })}</ul>`;
  }
  return [html`<h1>${L('C’est fait.', 'Done.')}</h1><p class="lead">${r.kind === 'strength' ? L('C’était comment ? Change seulement ce qui n’était pas « bien ».', 'How was it? Only change what wasn’t “good”.') : r.kind === 'care' ? L('Ton dos te remercie.', 'Your back thanks you.') : L('Vérifie, puis enregistre.', 'Check, then save.')}</p>${body}
    ${r.hurt.length ? html`<p class="fine">${L('Douleur notée : ', 'Pain noted: ')}${r.hurt.map((id) => move(id)?.name).join(', ')}.</p>` : ''}`,
  html`<button class="go" data-act="r:save">${L('Enregistrer', 'Save')}</button><div class="row"><button class="link" data-act="r:resume">${L('Pas fini, reprendre', 'Not finished, resume')}</button></div>`];
}
