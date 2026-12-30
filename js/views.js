// ============================================================
// Écrans : aujourd'hui, itinéraire, mouvements, premiers pas, feuilles
// ============================================================

import { html, raw, icon, dayKey, fromKey, addDays, fmtLong, fmtShort, fmtDayLabel, fmtDec } from './lib.js';
import { L, getLang, locale } from './i18n.js';
import { S, entriesOf, storageFailed } from './store.js';
import { move, slotOf, SLOTS, MOVE_IDS, swapsFor, kindName, LOGGABLE, isWalk, isEngine } from './moves.js';
import { guide } from './guides.js';
import { figure, figureLesson } from './figures.js';
import { route, DESTS, destName, bestOf, movesFor } from './route.js';
import { today, weekStats, WEEK, history, targetFor, judge, canRow, flareStep, pastFlares, daysBetween, suspect, trialWeek, trialOver, trialResult, trialText, SUSPECTS } from './engine.js';
import { mapView, cairnAt } from './map.js';
import { doseText, loadText } from './session.js';

const plural = (n, a, b) => `${n} ${n > 1 ? b : a}`;
const seg = (act, list, cur, label) => html`<div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => html`<button data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`)}</div>`;
const kg = (n) => `${fmtDec(n)} kg`;
const card = (cls, body) => html`<section class="card ${cls}">${body}</section>`;

/** Le plan du jour, avec les remplacements choisis. */
export function plan() {
  const t = today(S, S.day, { force: S.force });
  const main = t.items.find((i) => i.id === 'main');
  if (main?.items && !main.done && Object.keys(S.swaps).length) {
    const H = history(S), st = judge(S, S.day).state;
    main.items = main.items.map((it) => (S.swaps[it.id] ? { ...it, id: S.swaps[it.id], from: it.id, ...targetFor(S, H, S.swaps[it.id], st, S.day) } : it));
  }
  return t;
}

// ------------------------------------------------------------
// Aujourd'hui
// ------------------------------------------------------------

export function todayView() {
  const rt = route(S), t = plan(), next = rt.next, best = next && bestOf(S, next);
  const title = S.stop ? L('On s’arrête un moment', 'We stop for a while') : S.flare ? L('Au refuge, le temps que ça passe', 'At the hut until it settles') : next ? next.name : L('Tu y es arrivé', 'You made it');
  const sub = S.stop ? L('D’abord un avis, ensuite le sentier', 'Advice first, then the trail') : S.flare ? L(`Palier ${t.step} sur 3`, `Stage ${t.step} of 3`) : !next ? L('Choisis la prochaine destination', 'Pick the next destination') : best.v ? L(`Prochaine pierre. Ton meilleur : ${best.text}`, `Next stone. Your best: ${best.text}`) : L('Prochaine pierre', 'Next stone');
  return html`<main class="page today">
    <section class="hero">${mapView(S, rt, 'hero')}
      <header><p>${fmtLong(fromKey(S.day))}</p><button class="ib solid" data-act="sheet" data-v="settings" aria-label="${L('Réglages', 'Settings')}">${icon('gear')}</button></header>
      <button class="sign ${S.flare || S.stop ? 'blue' : ''}" data-act="${next ? 'mark' : 'sheet'}" data-v="${next ? next.id : 'dest'}"><span><b>${title}</b><small>${sub}</small></span></button></section>
    ${storageFailed() ? card('note warn', html`<p>${L('Ce navigateur refuse d’enregistrer : tes données seront perdues en fermant.', 'This browser won’t save: your data will be lost when you close it.')}</p>`) : ''}
    ${S.stop ? stopCard() : html`${askCard()}${S.flare ? flareCard(t) : trialCard()}${!S.flare && t.why && !S.after ? card('note', html`<p>${t.why}</p>`) : ''}${legs(t)}`}
    ${weekCard()}</main>`;
}

function stopCard() {
  return card('stop', html`<h2>${L('Entraînement en pause', 'Training is paused')}</h2>
    <p>${L('Une douleur qui descend dans la jambe, des fourmillements ou une faiblesse méritent l’avis d’un médecin ou d’un kiné avant de reprendre.', 'Pain running down the leg, tingling or weakness deserve a doctor’s or physio’s opinion before you go on.')}</p>
    <p class="urgent"><b>${L('Appelle le 15 ou le 112 tout de suite', 'Call 15 or 112 right away')}</b> ${L('si tu as du mal à uriner, si l’entrejambe est engourdi, ou si une jambe perd sa force d’un coup.', 'if you have trouble urinating, if your groin goes numb, or if a leg suddenly loses strength.')}</p>
    <button class="btn wide" data-act="resume">${L('J’ai eu le feu vert, on reprend', 'I got the all-clear, resume')}</button>`);
}

const ANSWERS = () => [[0, L('Non', 'No')], [1, L('Un peu', 'A bit')], [2, L('Oui', 'Yes')]];
const SAID = () => [L('Ton dos te laisse tranquille', 'Your back is quiet'), L('Ton dos se fait sentir', 'Your back is making itself felt'), L('Ton dos t’a freiné', 'Your back held you up')];
function askCard() {
  const f = S.days[S.day]?.f;
  if (f == null) return card('ask', html`<h2>${L('Depuis hier, ton dos t’a empêché de faire quelque chose ?', 'Since yesterday, has your back stopped you doing anything?')}</h2><div class="answers">${ANSWERS().map(([v, t]) => html`<button data-act="answer" data-v="${v}">${t}</button>`)}</div>`);
  if (S.after) return card('ask', html`<h2>${L('C’est plutôt…', 'Is it more like…')}</h2><div class="choices">
    <button data-act="after" data-v="day"><b>${L('Un mauvais jour', 'A bad day')}</b><span>${L('On garde le plan, sans rien augmenter.', 'We keep the plan and raise nothing.')}</span></button>
    <button data-act="after" data-v="flare"><b>${L('Une vraie crise', 'A proper flare-up')}</b><span>${L('On passe au plan de crise, palier par palier.', 'We switch to the flare plan, stage by stage.')}</span></button>
    <button data-act="after" data-v="leg"><b>${L('Ça descend dans la jambe', 'It runs down my leg')}</b><span>${L('Ou des fourmillements, une faiblesse.', 'Or tingling, or weakness.')}</span></button></div>`);
  return html`<button class="said f${f}" data-act="sheet" data-v="back"><i></i><span>${SAID()[f]}</span><em>${L('Changer', 'Change')}</em></button>`;
}

function flareCard(t) {
  const past = pastFlares(S), over = daysBetween(S.flare.since, S.day), step = flareStep(S, S.day);
  if (step >= 4) return card('note blue', html`<h2>${L('La crise a l’air passée', 'The flare seems to be over')}</h2><p>${L('On reprend le plan un cran plus bas qu’avant ?', 'Shall we pick the plan up one notch lower than before?')}</p><button class="btn wide" data-act="flareEnd">${L('Oui, on repart', 'Yes, back on the trail')}</button>`);
  const names = [L('Se calmer', 'Settle'), L('Rebouger', 'Move again'), L('Reprendre à moitié', 'Back to half')];
  const min = Math.min(...past), max = Math.max(...past);
  return card('note blue', html`<h2>${L(`Palier ${t.step} : ${names[t.step - 1].toLowerCase()}`, `Stage ${t.step}: ${names[t.step - 1].toLowerCase()}`)}</h2>
    <ol class="stages">${names.map((n, i) => html`<li class="${i + 1 < t.step ? 'past' : i + 1 === t.step ? 'on' : ''}">${n}</li>`)}</ol>
    <p>${past.length ? L(`Tes ${past.length > 1 ? `${past.length} crises notées ont duré ${min === max ? min : `${min} à ${max}`}` : `crise précédente a duré ${min}`} jours. `, `Your ${past.length > 1 ? `${past.length} logged flares lasted ${min === max ? min : `${min} to ${max}`}` : `last flare lasted ${min}`} days. `).replace('Tes crise', 'Ta crise') : ''}${L('Tu passes au palier suivant chaque jour où ton dos ne t’a pas arrêté. Bouger un peu aide plus que rester couché.', 'You move up a stage each day your back didn’t stop you. Moving a little helps more than lying down.')}</p>
    ${over >= 14 ? html`<p><b>${L('Déjà deux semaines : un médecin ou un kiné peut t’aider à en sortir.', 'Two weeks already: a doctor or physio can help you out of it.')}</b></p>` : ''}
    <button class="link" data-act="flareEnd">${L('C’est passé, reprendre le plan', 'It’s over, back to the plan')}</button>`);
}

function trialCard() {
  if (S.trial) {
    const k = kindName(S.trial.kind).toLowerCase(), w = trialWeek(S.trial, S.day);
    if (trialOver(S.trial, S.day)) {
      const r = trialResult(S, S.trial);
      return card('note', html`<h2>${L('L’essai est terminé', 'The trial is over')}</h2><p>${trialText(S.trial.kind, r)}</p><button class="btn wide" data-act="trialEnd" data-v="keep">${L('Compris, je garde l’activité', 'Got it, I’ll keep the activity')}</button>${r.verdict === 'yes' ? html`<button class="link" data-act="trialEnd" data-v="drop">${L('La mettre de côté six semaines', 'Set it aside for six weeks')}</button>` : ''}`);
    }
    if (w) return html`<button class="said trial" data-act="sheet" data-v="trial"><i></i><span>${L(`Essai, semaine ${w.n} sur 4 : ${w.on ? 'avec' : 'sans'} ${k}`, `Trial, week ${w.n} of 4: ${w.on ? 'with' : 'without'} ${k}`)}</span><em>${L('Voir', 'View')}</em></button>`;
    return '';
  }
  const s = suspect(S, S.day);
  return s ? card('note', html`<h2>${L(`${kindName(s.kind)} : simple hasard ?`, `${kindName(s.kind)}: just chance?`)}</h2><p>${L(`Lendemain plus difficile ${s.b1} fois sur ${s.n1}. Ça peut être le hasard. Quatre semaines, deux avec et deux sans, suffisent pour le savoir.`, `Harder next day ${s.b1} times out of ${s.n1}. It may be chance. Four weeks, two with and two without, will tell.`)}</p><button class="btn wide" data-act="trialStart" data-v="${s.kind}">${L('Faire l’essai', 'Run the trial')}</button><button class="link" data-act="trialNo" data-v="${s.kind}">${L('Non merci', 'No thanks')}</button>`) : '';
}

// ---------- Les étapes du jour ----------
function legs(t) {
  const todo = t.items.filter((i) => !i.done), open = t.items.find((i) => i.id === S.open && !i.done) || todo.find((i) => i.id !== 'breaks') || todo[0];
  return html`<section class="legs"><h2 class="cap">${todo.length ? L('L’étape du jour', 'Today’s stretch') : L('Étape terminée. À demain.', 'Stretch complete. See you tomorrow.')}</h2>
    <ol>${t.items.map((i) => html`<li class="leg ${i.done ? 'done' : ''} ${i === open ? 'open' : ''}">${i === open ? openLeg(i) : shutLeg(i)}</li>`)}</ol></section>`;
}
const legName = (i) => {
  if (i.id === 'walk') return i.long ? L('Longue marche', 'Long walk') : i.rounds > 1 ? L(`${i.rounds} petites marches`, `${i.rounds} short walks`) : L('Marcher', 'Walk');
  if (i.id === 'breaks') return L('Se lever', 'Stand up');
  if (i.done) return i.w ? kindName(i.w.kind) : L('Séance', 'Session');
  return { strength: kindName('strength'), row: kindName('row'), care: kindName('care'), engine: L('Endurance au choix', 'Endurance, your pick') }[i.type];
};
const legDose = (i) => {
  if (i.id === 'walk') return i.done && i.walked ? `${i.walked} min` : `${i.rounds > 1 ? `${i.rounds} × ` : ''}${i.min} min${i.kg ? `, ${i.kg} kg` : ''}`;
  if (i.id === 'breaks') return `${i.count} / ${i.target}`;
  if (i.type === 'row' && !i.done) return `${i.min} min, ${i.watts} W`;
  return i.min ? `${i.min} min` : '';
};
function shutLeg(i) {
  const inner = html`<b>${legName(i)}</b><span>${legDose(i)}</span>`;
  return i.done ? html`<div class="shut">${inner}${icon('check')}${i.id === 'main' ? html`<button class="link" data-act="sheet" data-v="other">${L('En faire plus', 'Do more')}</button>` : ''}</div>` : html`<button class="shut" data-act="open" data-v="${i.id}">${inner}${icon('down')}</button>`;
}
function openLeg(i) {
  const head = html`<header><h3>${legName(i)}</h3><span>${legDose(i)}</span></header>`;
  if (i.id === 'walk') return html`${head}<div class="walkrow"><p>${i.rounds > 1 ? `${L('Lentement, à plat.', 'Slowly, on the flat.')} ${i.count ? L(`Déjà ${i.count}.`, `${i.count} done.`) : ''}` : i.long ? L('Celle qui fait avancer le sentier. Prends ton temps.', 'The one that moves you up the trail. Take your time.') : L('La base de tout. En une ou plusieurs fois.', 'The base of everything. In one go or several.')}</p>${figure(i.kg ? 'pack_walk' : 'walk', 'anim', true)}</div>
    <button class="go" data-act="walk" data-v="${i.min}|${i.kg || 0}">${L('Partir', 'Set off')}</button><button class="link" data-act="log" data-v="walk|${i.min}|${i.kg || 0}">${L('Déjà fait, noter', 'Already done, log it')}</button>`;
  if (i.id === 'breaks') return html`${head}<p>${L('Une minute debout, quatre fois dans la journée. Ton dos aime changer de position.', 'One minute on your feet, four times a day. Your back likes changing position.')}</p><p class="pips" aria-hidden="true">${Array.from({ length: i.target }, (_, n) => html`<i class="${n < i.count ? 'on' : ''}"></i>`)}</p>
    <button class="go" data-act="break" data-v="${i.count}">${L('Une minute debout', 'One minute standing')}</button><button class="link" data-act="sheet" data-v="calendar">${L('Me le rappeler', 'Remind me')}</button>`;
  const both = S.set.gym && S.set.home, foot = html`<button class="link" data-act="sheet" data-v="other">${L('Autre chose', 'Something else')}</button>`;
  if (i.type === 'engine') return html`${head}<p>${i.why}</p><button class="go" data-act="sheet" data-v="other">${L('Choisir', 'Choose')}</button>`;
  if (i.type === 'row') return html`${head}<p>${i.why}</p><div class="walkrow wide">${figure('rower', 'anim')}</div><button class="go" data-act="start">${L('Commencer', 'Start')}</button>${foot}`;
  return html`${head}<p>${i.why || ''}</p>
    ${i.type === 'strength' && !S.flare ? html`<div class="opts">${seg('min', [[10, '10 min'], [20, '20 min'], [35, '35 min']], S.set.min, L('Durée', 'Length'))}${both ? seg('place', [['gym', L('Salle', 'Gym')], ['home', L('Maison', 'Home')]], S.set.place, L('Lieu', 'Place')) : ''}</div>` : ''}
    <ul class="moves">${i.items.map((it) => { const m = move(it.id); return html`<li><button data-act="sheet" data-v="guide|${it.id}|${i.type === 'strength' ? `today|${it.from || it.id}` : 'lib'}">${figure(it.id, 'b', true)}<b>${m.name}</b><span>${doseText(it)}${it.w ? html`<br>${loadText(m, it.w)}` : ''}</span></button></li>`; })}</ul>
    <button class="go" data-act="start">${L('Commencer', 'Start')}</button>${foot}`;
}

// ---------- La semaine : un petit cairn par jour ----------
const KIND_CLS = (w) => (isWalk(w) && w.kind !== 'hike' ? 'walk' : w.kind === 'strength' ? 'lift' : isEngine(w) ? 'engine' : w.kind === 'break' ? '' : 'care');
function weekCard() {
  const w = weekStats(S, S.day), initials = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], en = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return html`<section class="week"><h2 class="cap">${L('Ta semaine', 'Your week')}</h2><div class="days">${w.days.map((d, i) => {
    const kinds = [...new Set(d.ws.map(KIND_CLS))].filter(Boolean).sort((a, b) => 'engine,lift,walk,care'.indexOf(a) - 'engine,lift,walk,care'.indexOf(b)), names = [...new Set(d.ws.map((x) => kindName(x.kind)))].join(', ');
    return html`<button data-act="sheet" data-v="day|${d.key}" class="${d.key === S.day ? 'now' : ''}" ${raw(d.key > S.day ? 'disabled' : '')} aria-label="${fmtDayLabel(d.key)} : ${names || L('rien', 'nothing')}"><span class="pile">${kinds.map((k) => html`<i class="${k}"></i>`)}</span><b>${L(initials[i], en[i])}</b></button>`;
  })}</div>
    <ul class="counts"><li><i class="walk"></i>${kindName('walk')} <b>${w.walk}</b> / ${WEEK.walk}</li><li><i class="lift"></i>${kindName('strength')} <b>${w.strength}</b> / ${WEEK.strength}</li><li><i class="engine"></i>${L('Endurance', 'Endurance')} <b>${w.engine}</b> / ${WEEK.engine}</li></ul></section>`;
}

// ------------------------------------------------------------
// Itinéraire
// ------------------------------------------------------------

export function routeView() {
  const rt = route(S), done = rt.marks.filter((m) => m.got).sort((a, b) => (a.got.day < b.got.day ? 1 : -1)), todo = rt.marks.filter((m) => !m.got), n = done.length;
  const past = pastFlares(S), log = S.log.slice(0, 8);
  return html`<main class="page route"><header class="top"><h1>${destName(S.dest)}</h1><button class="link" data-act="sheet" data-v="dest">${L('Changer', 'Change')}</button></header>
    <div class="fullmap">${mapView(S, rt, 'full')}</div>
    <section><h2>${L('Ton cairn', 'Your cairn')}</h2><p class="fine">${n ? L(`${plural(n, 'chose que ton dos sait faire', 'choses que ton dos sait faire')}, sur ${rt.total}.`, `${plural(n, 'thing your back can do', 'things your back can do')}, out of ${rt.total}.`) : L('Chaque chose que ton dos sait faire devient une pierre.', 'Each thing your back can do becomes a stone.')}</p>
      ${n ? html`<ol class="stack">${done.map((m, i) => html`<li style="--w:${Math.round(58 + (42 * (i + 1)) / n)}%"><button data-act="mark" data-v="${m.id}"><b>${m.name}</b><span>${fmtShort(fromKey(m.got.day))}</span></button></li>`)}</ol>` : ''}
      ${todo.length ? html`<h3>${L('À poser', 'Still to lay')}</h3><ul class="rows">${todo.map((m) => { const b = bestOf(S, m); return html`<li><button data-act="mark" data-v="${m.id}"><b>${m.name}</b><span>${b.text}</span>${icon('right')}</button></li>`; })}</ul>` : ''}</section>
    ${backSection(past)}
    <section><h2>${L('Essais', 'Trials')}</h2><p class="fine">${L('Un doute sur une activité ? Quatre semaines, deux avec et deux sans, valent mieux qu’une impression.', 'Unsure about an activity? Four weeks, two with and two without, beat a hunch.')}</p>
      ${S.trials.some((t) => !t.no) ? html`<ul class="results">${S.trials.filter((t) => !t.no).map((t) => html`<li>${trialText(t.kind, t.r)} <span>${fmtShort(fromKey(t.end))}</span></li>`)}</ul>` : ''}
      <button class="btn wide" data-act="sheet" data-v="trial">${S.trial ? L('Voir l’essai en cours', 'See the current trial') : L('Tester une activité', 'Test an activity')}</button></section>
    <section><h2>${L('Carnet', 'Log')}</h2>${log.length ? entryList(log) : html`<p class="fine">${L('Rien encore.', 'Nothing yet.')}</p>`}<div class="row two"><button class="btn" data-act="log" data-v="walk|30|0">${L('Ajouter', 'Add')}</button>${S.log.length > 8 ? html`<button class="btn" data-act="sheet" data-v="history">${L('Tout voir', 'See all')}</button>` : ''}</div></section></main>`;
}

/** Douze semaines de réponses : une colonne par semaine, une case par jour. */
function backSection(past) {
  const first = addDays(fromKey(S.day), -((fromKey(S.day).getDay() + 6) % 7) - 77), keys = Array.from({ length: 84 }, (_, i) => dayKey(addDays(first, i)));
  const word = (k) => [L('non', 'no'), L('un peu', 'a bit'), L('oui', 'yes')][S.days[k]?.f] || L('pas de réponse', 'no answer');
  const last = keys.filter((k) => k <= S.day).slice(-28).map((k) => S.days[k]?.f).filter((f) => f != null), hit = last.filter((f) => f === 2).length;
  return html`<section><h2>${L('Ton dos, douze semaines', 'Your back, twelve weeks')}</h2>
    <p class="fine">${last.length ? L(`Il t’a freiné ${plural(hit, 'jour', 'jours')} sur les ${last.length} derniers notés.`, `It held you up on ${plural(hit, 'day', 'days')} of the last ${last.length} rated.`) : L('Réponds à la question du jour et ce calendrier se remplit.', 'Answer the daily question and this calendar fills in.')}</p>
    <div class="grid12" role="group" aria-label="${L('Une case par jour, touche pour corriger', 'One square per day, tap to correct')}">${keys.map((k) => (k > S.day ? html`<span></span>` : html`<button class="f${S.days[k]?.f ?? 'x'}" data-act="sheet" data-v="day|${k}" title="${fmtShort(fromKey(k))} : ${word(k)}" aria-label="${fmtShort(fromKey(k))} : ${word(k)}"></button>`))}</div>
    <p class="scale"><span>${fmtShort(first)}</span><span>${L('aujourd’hui', 'today')}</span></p>
    <ul class="counts"><li><i class="f0"></i>${L('Rien', 'Nothing')}</li><li><i class="f1"></i>${L('Un peu', 'A bit')}</li><li><i class="f2"></i>${L('Freiné', 'Held up')}</li></ul>
    ${past.length ? html`<p class="fine">${past.length > 1 ? L(`${past.length} crises notées, de ${Math.min(...past)} à ${Math.max(...past)} jours.`, `${past.length} flares logged, ${Math.min(...past)} to ${Math.max(...past)} days.`) : L(`Une crise notée, ${past[0]} jours.`, `One flare logged, ${past[0]} days.`)}</p>` : ''}
    ${!S.flare && !S.stop ? html`<button class="btn wide" data-act="after" data-v="flare">${L('Je suis en pleine crise', 'I’m in a flare-up')}</button>` : ''}</section>`;
}

const entryText = (w) => [w.min ? `${w.min} min` : '', w.kg ? `${w.kg} kg` : '', w.watts ? `${w.watts} W` : '', w.km ? `${fmtDec(w.km)} km` : '', w.sets?.length && w.kind === 'strength' ? plural(w.sets.length, L('série', 'set'), L('séries', 'sets')) : ''].filter(Boolean).join(' · ');
const entryList = (list, day = true) => html`<ul class="entries">${list.map((w) => html`<li><i class="${KIND_CLS(w)}"></i><div><b>${w.kind === 'other' && w.title ? w.title : kindName(w.kind)}</b><span>${day ? `${fmtDayLabel(dayKey(w.date))} · ` : ''}${entryText(w)}</span>${w.note ? html`<p>${w.note}</p>` : ''}</div><button class="ib" data-act="del" data-v="${w.id}" aria-label="${L('Supprimer', 'Delete')}">${icon('trash')}</button></li>`)}</ul>`;

// ------------------------------------------------------------
// Mouvements
// ------------------------------------------------------------

export function movesView() {
  const names = SLOTS();
  return html`<main class="page lib"><header class="top"><h1>${L('Les mouvements', 'The moves')}</h1></header>
    ${Object.entries(names).map(([s, n]) => html`<section><h2>${n}</h2><ul class="moves big">${MOVE_IDS.filter((id) => slotOf(id) === s).map((id) => html`<li><button class="${S.skip[id] ? 'off' : ''}" data-act="sheet" data-v="guide|${id}|lib">${figure(id, 'b', true)}<b>${move(id).name}</b>${S.skip[id] ? html`<span>${L('mis de côté', 'set aside')}</span>` : ''}</button></li>`)}</ul></section>`)}</main>`;
}

// ------------------------------------------------------------
// Premiers pas
// ------------------------------------------------------------

export function setupView() {
  const u = S.setup, last = 3, n = S.log.length;
  const pages = [
    () => html`<h1>${L('Où veux-tu que ton dos te ramène ?', 'Where do you want your back to take you again?')}</h1><p class="lead">${L('Cairn découpe la route en repères. Chacun devient une pierre quand ton dos l’a fait.', 'Cairn splits the route into markers. Each one becomes a stone once your back has done it.')}</p>
      <div class="choices">${DESTS.map((d) => html`<button data-act="setup" data-v="dest|${d}" aria-pressed="${u.dest === d}"><b>${destName(d)}</b></button>`)}</div>`,
    () => html`<h1>${L('Combien de temps marches-tu sans que ton dos te gêne ?', 'How long can you walk before your back bothers you?')}</h1><p class="lead">${L('On part de là, et on rallonge un peu chaque semaine.', 'We start there and add a little each week.')}</p>
      <div class="choices grid">${[5, 10, 15, 20, 30, 45].map((m) => html`<button data-act="setup" data-v="walk|${m}" aria-pressed="${u.walk === m}"><b>${m} min${m === 45 ? L(' ou plus', ' or more') : ''}</b></button>`)}</div>`,
    () => html`<h1>${L('Qu’as-tu sous la main ?', 'What do you have at hand?')}</h1>
      <div class="field"><p>${L('Je m’entraîne', 'I train')}</p>${seg('setup', [['place|gym', L('En salle', 'At a gym')], ['place|home', L('Chez moi', 'At home')], ['place|both', L('Les deux', 'Both')]], `place|${u.gym && u.home ? 'both' : u.gym ? 'gym' : 'home'}`, L('Lieu', 'Place'))}</div>
      <div class="field"><p>${L('Un rameur ?', 'A rowing machine?')}</p>${seg('setup', [['rower|none', L('Non', 'No')], ['rower|gym', L('En salle', 'Gym')], ['rower|home', L('Chez moi', 'Home')], ['rower|both', L('Les deux', 'Both')]], `rower|${u.rower}`, L('Rameur', 'Rower'))}</div>
      <div class="field"><p>${L('Mon poids, pour choisir les premières charges', 'My weight, to pick the first loads')}</p><div class="stepper"><button data-act="setup" data-v="bw|-1" aria-label="−1 kg">${icon('minus')}</button><p><b>${fmtDec(u.bw)}</b><span>kg</span></p><button data-act="setup" data-v="bw|1" aria-label="+1 kg">${icon('plus')}</button></div></div>`,
    () => html`<h1>${L('Le pacte', 'The deal')}</h1><ul class="pact">
      <li><b>${L('Une question par jour.', 'One question a day.')}</b> ${L('Pas de note de douleur : juste si ton dos t’a freiné.', 'No pain score: just whether your back held you up.')}</li>
      <li><b>${L('Un mauvais jour ne casse rien.', 'One bad day breaks nothing.')}</b> ${L('On recule seulement si ça se répète.', 'We only step back if it keeps happening.')}</li>
      <li><b>${L('Un jour raté glisse.', 'A missed day slides.')}</b> ${L('La semaine se réorganise toute seule.', 'The week rearranges itself.')}</li></ul>
      <p class="urgent"><b>${L('Cairn n’est pas un avis médical.', 'Cairn is not medical advice.')}</b> ${L('Appelle le 15 ou le 112 tout de suite si tu as du mal à uriner, si l’entrejambe est engourdi ou si une jambe perd sa force.', 'Call 15 or 112 right away if you have trouble urinating, if your groin goes numb or if a leg loses its strength.')}</p>
      ${n ? html`<p class="fine">${L(`${plural(n, 'séance retrouvée', 'séances retrouvées')} sur ce téléphone : tes pierres déjà gagnées sont posées.`, `${plural(n, 'session', 'sessions')} found on this phone: the stones you already earned are laid.`)}</p>` : ''}`
  ];
  return html`<main class="setup"><header>${u.step ? html`<button class="ib" data-act="setup" data-v="step|${u.step - 1}" aria-label="${L('Retour', 'Back')}">${icon('left')}</button>` : html`<span class="brand">${raw('<svg viewBox="-12 -20 24 24" aria-hidden="true">')}${cairnAt(0, 0)}${raw('</svg>')}Cairn</span>`}
    <button class="link" data-act="lang" data-v="${getLang() === 'fr' ? 'en' : 'fr'}">${getLang() === 'fr' ? 'English' : 'Français'}</button></header>
    <div class="body">${pages[u.step]()}</div>
    <footer><button class="go" data-act="setup" data-v="${u.step === last ? 'end|1' : `step|${u.step + 1}`}">${u.step === last ? L('C’est parti', 'Let’s go') : L('Suivant', 'Next')}</button><p class="dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => html`<i class="${i === u.step ? 'on' : ''}"></i>`)}</p></footer></main>`;
}

// ------------------------------------------------------------
// Barre du bas
// ------------------------------------------------------------

export const tabs = () => html`<nav class="tabs" aria-label="${L('Navigation', 'Navigation')}">${[['today', 'sun', L('Aujourd’hui', 'Today')], ['route', 'mountain', L('Itinéraire', 'Route')], ['moves', 'book', L('Mouvements', 'Moves')]].map(([id, ic, t]) => html`<button data-act="tab" data-v="${id}" ${raw(S.tab === id ? 'aria-current="page"' : '')}>${icon(ic)}<span>${t}</span></button>`)}</nav>`;

// ------------------------------------------------------------
// Feuilles
// ------------------------------------------------------------

export function sheetView() {
  if (!S.sheet) return '';
  const f = { guide: guideSheet, mark: markSheet, stone: stoneSheet, settings: settingsSheet, dest: destSheet, other: otherSheet, log: logSheet, back: backSheet, day: daySheet, history: historySheet, calendar: calendarSheet, trial: trialSheet }[S.sheet.type];
  const [title, body] = f(S.sheet);
  return html`<div class="veil" data-act="close"></div><section class="sheet ${S.sheet.type}" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="ib" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></header><div class="sheet-body">${body}</div></section>`;
}

function guideSheet({ id, ctx, from }) {
  const m = move(id), g = guide(id), past = (history(S)[id] || []).filter((e) => e.sets.length).slice(-5).reverse(), swaps = ctx === 'today' ? swapsFor(id, S.set.place).filter((x) => !S.skip[x]) : [];
  return [m.name, html`<p class="lead">${g.plain}</p>${figureLesson(id)}
    <h3>${L('Installe-toi', 'Set up')}</h3><p>${g.setup}</p><h3>${L('Fais', 'Do')}</h3><ol class="steps">${g.steps.map((s) => html`<li>${s}</li>`)}</ol><p>${g.breathe}</p>
    <h3>${L('Évite', 'Avoid')}</h3><ul class="avoid">${g.mistakes.map((s) => html`<li>${s}</li>`)}</ul>${g.tip ? html`<p class="tip">${g.tip}</p>` : ''}
    ${g.muscles ? html`<p class="fine">${L('Travaille : ', 'Works: ')}${Array.isArray(g.muscles) ? g.muscles.join(', ') : g.muscles}${g.kit ? L('. Matériel : ', '. Kit: ') + g.kit : ''}</p>` : ''}
    ${past.length ? html`<h3>${L('Tes dernières fois', 'Your last times')}</h3><ul class="rows flat">${past.map((e) => html`<li><b>${fmtShort(fromKey(e.day))}</b><span>${e.sets.map((s) => s.r).join(' · ')}${m.timed ? ' s' : ''}${e.sets[0].w ? ` · ${kg(e.sets[0].w)}` : ''}</span></li>`)}</ul>` : ''}
    ${swaps.length ? html`<h3>${L('Remplacer aujourd’hui par', 'Swap today for')}</h3><ul class="moves">${swaps.map((x) => html`<li><button data-act="swap" data-v="${from || id}|${x}">${figure(x, 'b', true)}<b>${move(x).name}</b></button></li>`)}</ul>` : ''}
    ${slotOf(id) !== 'engine' && ctx !== 'run' ? html`<button class="btn wide" data-act="skipMove" data-v="${id}">${S.skip[id] ? L('Me le proposer à nouveau', 'Suggest it again') : L('Ne plus me le proposer', 'Stop suggesting it')}</button>` : ''}`];
}

function markSheet({ id }) {
  const rt = route(S), m = rt.marks.find((x) => x.id === id);
  if (!m) return ['', ''];
  const b = bestOf(S, m), g = m.got, ids = movesFor(m), last = m === rt.marks[rt.total - 1];
  const how = { walk: L('Une marche de cette durée, notée ici, suffit.', 'One logged walk of this length is enough.'), pack: L('Au moins 30 minutes, avec ce poids dans le sac.', 'At least 30 minutes with this weight in your pack.'), trip: L(`Au moins ${m.v / 60} heures de marche avec ${m.kg} kg ou plus.`, `At least ${m.v / 60} hours of walking with ${m.kg} kg or more.`), carry: L('30 secondes de marche par côté, en séance.', '30 seconds of walking per side, in a session.'), squat: L('8 répétitions propres, en séance.', '8 clean reps, in a session.'), hinge: L('8 répétitions de soulevé de terre roumain avec ce poids dans chaque main.', '8 Romanian deadlifts with this weight in each hand.'), steps: L('Le total d’une séance, par jambe.', 'The total of one session, per leg.'), side: L('Une tenue de chaque côté, sur les genoux ou les pieds.', 'One hold on each side, on knees or feet.'), row: L('La séance complète, à cette puissance en moyenne.', 'The full session, at this average power.'), breaks: L('Sur sept jours.', 'Over seven days.'), self: L('C’est toi qui le dis, après le voyage.', 'You tell me, after the trip.') }[m.dim];
  return [m.name, html`${g ? html`<p class="lead">${g.own ? L('Déclaré par toi le ', 'Declared by you on ') : L('Prouvé le ', 'Proven on ')}${fmtShort(fromKey(g.day))}.</p>` : html`<p class="lead">${how}</p><div class="meter"><i style="width:${Math.round(b.part * 100)}%"></i></div><p class="fine">${b.v ? L(`Ton meilleur : ${b.text}.`, `Your best: ${b.text}.`) : L('Pas encore essayé.', 'Not tried yet.')} ${L('La pierre se pose si ton dos ne t’a pas arrêté le lendemain.', 'The stone is laid if your back didn’t stop you the next day.')}</p>`}
    ${ids.length ? html`<ul class="moves">${ids.map((x) => html`<li><button data-act="sheet" data-v="guide|${x}|lib">${figure(x, 'b', true)}<b>${move(x).name}</b></button></li>`)}</ul>` : ''}
    ${!g ? html`<button class="btn wide" data-act="own" data-v="${m.id}">${last ? L('Je l’ai fait', 'I did it') : L('Je sais déjà le faire', 'I can already do this')}</button>` : g.own ? html`<button class="btn wide" data-act="own" data-v="${m.id}">${L('Finalement, non', 'Actually, no')}</button>` : ''}`];
}

function stoneSheet({ ids }) {
  const rt = route(S), ms = rt.marks.filter((m) => ids.includes(m.id)), end = !rt.next;
  return [end ? L('Tu y es', 'You made it') : ms.length > 1 ? L('Nouvelles pierres', 'New stones') : L('Nouvelle pierre', 'New stone'), html`<div class="drop">${raw(`<svg viewBox="-30 -40 60 48" aria-hidden="true">${''}`)}${cairnAt(0, 4, 2)}${raw('</svg>')}</div>${ms.map((m) => html`<p class="won">${m.name}</p>`)}
    <p class="fine center">${end ? L('Ton dos t’a ramené là où tu voulais. Où va-t-on maintenant ?', 'Your back took you where you wanted. Where next?') : L(`${rt.laid} sur ${rt.total}. La suite : ${rt.next.name.toLowerCase()}.`, `${rt.laid} of ${rt.total}. Next: ${rt.next.name.toLowerCase()}.`)}</p>
    <button class="go" data-act="${end ? 'sheet' : 'close'}" data-v="dest">${end ? L('Choisir une destination', 'Pick a destination') : L('Continuer', 'Carry on')}</button>`];
}

const destSheet = () => [L('Ta destination', 'Your destination'), html`<div class="choices">${DESTS.map((d) => { const x = route({ ...S, dest: d }); return html`<button data-act="dest" data-v="${d}" aria-pressed="${S.dest === d}"><b>${destName(d)}</b><span>${L(`${x.laid} pierres sur ${x.total}`, `${x.laid} stones of ${x.total}`)}</span></button>`; })}</div><p class="fine">${L('Tes pierres te suivent d’une destination à l’autre.', 'Your stones follow you from one destination to the next.')}</p>`];

function otherSheet() {
  return [L('Autre chose', 'Something else'), html`<div class="choices">
    <button data-act="force" data-v="strength"><b>${kindName('strength')}</b><span>${L('Composé pour toi, 10 à 35 minutes.', 'Built for you, 10 to 35 minutes.')}</span></button>
    ${canRow(S, S.set.place) || S.set.rower !== 'none' ? html`<button data-act="force" data-v="row"><b>${kindName('row')}</b><span>${L('Par blocs, aux watts du moment.', 'In blocks, at your current watts.')}</span></button>` : ''}
    <button data-act="force" data-v="care"><b>${kindName('care')}</b><span>${L('Quelques minutes au sol.', 'A few minutes on the floor.')}</span></button></div>
    <h3>${L('Noter ce que j’ai déjà fait', 'Log something I already did')}</h3><div class="chips">${LOGGABLE.map(([k, m]) => html`<button data-act="log" data-v="${k}|${m}|0">${kindName(k)}</button>`)}</div>`];
}

function logSheet(s) {
  const y = dayKey(addDays(fromKey(S.day), -1)), when = s.day || S.day;
  const st = (key, label, val, d) => html`<div class="stepper"><button data-act="logSet" data-v="${key}|${-d}" aria-label="${label} −">${icon('minus')}</button><p><b>${val}</b><span>${label}</span></p><button data-act="logSet" data-v="${key}|${d}" aria-label="${label} +">${icon('plus')}</button></div>`;
  return [L('Noter une activité', 'Log an activity'), html`<div class="chips">${LOGGABLE.map(([k]) => html`<button data-act="logKind" data-v="${k}" aria-pressed="${s.kind === k}">${kindName(k)}</button>`)}</div>
    <div class="steppers">${st('min', 'minutes', s.min, s.min >= 60 ? 15 : 5)}${['walk', 'hike'].includes(s.kind) ? st('kg', L('kg dans le sac', 'kg in the pack'), s.kg || 0, 1) : ''}${s.kind === 'row' ? st('watts', 'watts', s.watts || 80, 5) : ''}</div>
    <div class="field"><p>${L('Quand', 'When')}</p>${seg('logDay', [[S.day, L('Aujourd’hui', 'Today')], [y, L('Hier', 'Yesterday')]], when, L('Quand', 'When'))}<label class="date">${L('Autre jour', 'Another day')} <input type="date" data-input="logday" max="${S.day}" value="${when}"></label></div>
    <button class="go" data-act="logSave">${L('Enregistrer', 'Save')}</button>`];
}

const backSheet = () => [L('Ton dos aujourd’hui', 'Your back today'), html`<p>${L('Depuis hier, il t’a empêché de faire quelque chose ?', 'Since yesterday, has it stopped you doing anything?')}</p>${seg('answer', ANSWERS(), S.days[S.day]?.f, L('Réponse', 'Answer'))}
  <div class="choices gap">${S.flare ? '' : html`<button data-act="after" data-v="flare"><b>${L('Je suis en pleine crise', 'I’m in a flare-up')}</b><span>${L('Passer au plan de crise.', 'Switch to the flare plan.')}</span></button>`}<button data-act="after" data-v="leg"><b>${L('Ça descend dans la jambe', 'It runs down my leg')}</b><span>${L('Ou des fourmillements, une faiblesse.', 'Or tingling, or weakness.')}</span></button></div>`];

function daySheet({ id }) {
  const list = entriesOf(id);
  return [fmtDayLabel(id), html`<div class="field"><p>${L('Ton dos t’a freiné ce jour-là ?', 'Did your back hold you up that day?')}</p>${seg('dayF', ANSWERS().map(([v, t]) => [`${id}|${v}`, t]), `${id}|${S.days[id]?.f}`, L('Réponse', 'Answer'))}</div>
    ${list.length ? entryList(list, false) : html`<p class="fine">${L('Aucune activité notée.', 'No activity logged.')}</p>`}<button class="btn wide" data-act="log" data-v="walk|30|0|${id}">${L('Ajouter une activité', 'Add an activity')}</button>`];
}
const historySheet = (s) => [L('Carnet', 'Log'), html`${entryList(S.log.slice(0, s.n || 40))}${S.log.length > (s.n || 40) ? html`<button class="btn wide" data-act="older">${L('Plus ancien', 'Older')}</button>` : ''}`];

function trialSheet() {
  if (S.trial) {
    const w = trialWeek(S.trial, S.day);
    return [L(`Essai : ${kindName(S.trial.kind).toLowerCase()}`, `Trial: ${kindName(S.trial.kind).toLowerCase()}`), html`<ol class="weeks">${S.trial.order.map((on, i) => html`<li class="${w && i + 1 === w.n ? 'on' : ''}"><b>${L('Sem.', 'Week')} ${i + 1}</b><span>${on ? L('avec', 'with') : L('sans', 'without')}</span></li>`)}</ol>
      <p>${L('Les semaines « avec », fais-la au moins deux fois, trois si tu peux. Les semaines « sans », pas du tout. Réponds chaque jour à la question : c’est elle qui tranche.', 'In “with” weeks, do it at least twice, three times if you can. In “without” weeks, not at all. Answer the question every day: that’s what decides.')}</p>
      <button class="btn wide" data-act="trialStop">${L('Abandonner l’essai', 'Drop the trial')}</button>`];
  }
  return [L('Tester une activité', 'Test an activity'), html`<p>${L('Quatre semaines, deux avec et deux sans, dans un ordre tiré au sort. À la fin, je compare les lendemains et je te dis si l’écart dépasse le hasard.', 'Four weeks, two with and two without, in random order. At the end I compare the days after and tell you whether the gap is more than chance.')}</p>
    <div class="choices">${SUSPECTS.map((k) => html`<button data-act="trialStart" data-v="${k}"><b>${kindName(k)}</b></button>`)}</div>`];
}

function calendarSheet() {
  const c = S.sheet, names = Array.from({ length: 7 }, (_, i) => new Date(2026, 5, 1 + i).toLocaleDateString(locale(), { weekday: 'short' }).replace('.', ''));
  return [L('Rappels', 'Reminders'), html`<p>${L('Cairn n’a pas de serveur, donc pas de notifications. Ton calendrier, lui, sait te prévenir : choisis, puis ouvre le fichier.', 'Cairn has no server, so no notifications. Your calendar can remind you: choose, then open the file.')}</p>
    <div class="field"><p>${L('Pauses debout, du lundi au vendredi', 'Standing breaks, Monday to Friday')}</p><div class="times">${c.breaks.map((t, i) => html`<input type="time" data-input="cal" data-k="breaks|${i}" value="${t}" aria-label="${L('Pause', 'Break')} ${i + 1}">`)}</div></div>
    <div class="field"><p>${L('Jours de renfo', 'Strength days')}</p><div class="chips">${names.map((n, i) => html`<button data-act="calDay" data-v="${i}" aria-pressed="${c.train.includes(i)}">${n}</button>`)}</div><input type="time" data-input="cal" data-k="at" value="${c.at}" aria-label="${L('Heure du renfo', 'Strength time')}"></div>
    <div class="field"><p>${L('Longue marche', 'Long walk')}</p>${seg('calLong', [['5', names[5]], ['6', names[6]], ['', L('Aucune', 'None')]], c.long ?? '', L('Longue marche', 'Long walk'))}</div>
    <button class="go" data-act="calSave">${L('Créer le fichier', 'Create the file')}</button><p class="fine">${L('Pour changer d’avis : supprime les événements « Cairn » dans ton calendrier, ou importe un nouveau fichier.', 'Changed your mind? Delete the events in your calendar, or import a new file.')}</p>`];
}

function settingsSheet() {
  const s = S.set, tg = (k, t, d) => html`<button class="toggle" data-act="toggle" data-v="${k}" role="switch" aria-checked="${s[k]}"><span><b>${t}</b>${d ? html`<small>${d}</small>` : ''}</span><i></i></button>`;
  return [L('Réglages', 'Settings'), html`
    <div class="field"><p>${L('Langue', 'Language')}</p>${seg('lang', [['fr', 'Français'], ['en', 'English']], getLang(), L('Langue', 'Language'))}</div>
    <div class="field"><p>${L('Je m’entraîne', 'I train')}</p>${seg('where', [['gym', L('En salle', 'At a gym')], ['home', L('Chez moi', 'At home')], ['both', L('Les deux', 'Both')]], s.gym && s.home ? 'both' : s.gym ? 'gym' : 'home', L('Lieu', 'Place'))}</div>
    <div class="field"><p>${L('Rameur', 'Rower')}</p>${seg('rower', [['none', L('Non', 'No')], ['gym', L('Salle', 'Gym')], ['home', L('Maison', 'Home')], ['both', L('Les deux', 'Both')]], s.rower, L('Rameur', 'Rower'))}</div>
    <div class="field"><p>${L('Repos entre les séries', 'Rest between sets')}</p>${seg('rest', [[45, '45 s'], [60, '60 s'], [90, '90 s']], s.rest, L('Repos', 'Rest'))}</div>
    ${tg('voice', L('Voix', 'Voice'), L('Annonce, compte et enchaîne.', 'Announces, counts and moves on.'))}${tg('count', L('Compter mes répétitions', 'Count my reps'), L('Sinon, tu touches « série faite ».', 'Otherwise you tap “set done”.'))}${tg('sound', L('Sons', 'Sounds'))}${tg('haptics', L('Vibrations', 'Vibration'))}${tg('desk', L('Pauses debout en semaine', 'Standing breaks on weekdays'))}
    <button class="btn wide" data-act="sheet" data-v="calendar">${L('Rappels dans mon calendrier', 'Reminders in my calendar')}</button>
    <h3>${L('Mes données', 'My data')}</h3><p class="fine">${L('Tout reste sur ce téléphone. Exporte de temps en temps.', 'Everything stays on this phone. Export now and then.')}</p>
    <div class="row two"><button class="btn" data-act="export">${L('Exporter', 'Export')}</button><label class="btn">${L('Importer', 'Import')}<input type="file" accept="application/json,.json" data-input="import"></label></div>
    <button class="link danger" data-act="wipe">${L('Tout effacer', 'Erase everything')}</button>
    <p class="fine">${L('Cairn ne remplace pas un médecin ni un kiné. Polices Barlow, licence OFL.', 'Cairn does not replace a doctor or physio. Barlow fonts, OFL licence.')}</p>`];
}
