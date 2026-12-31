// ============================================================
// Écrans : aujourd'hui, itinéraire, mouvements, premiers pas, feuilles
// ============================================================

import { html, raw, icon, dayKey, fromKey, addDays, fmtLong, fmtShort, fmtDayLabel, fmtDec } from './lib.js';
import { L, getLang, locale } from './i18n.js';
import { S, entriesOf, storageFailed } from './store.js';
import { move, PARTS, MOVE_IDS, kindName, LOGGABLE } from './moves.js';
import { guide } from './guides.js';
import { figure, figureLesson } from './figures.js';
import { route, STAGES, stageName, bestOf, movesFor, isOuting } from './route.js';
import { today, due, weekStats, stageOf, sessionDays, CORE_SESSIONS, protein, skiPrep, history, flareStep, pastFlares, daysBetween } from './engine.js';
import { mapView, cairnAt } from './map.js';
import { doseText, loadText } from './session.js';

const plural = (n, a, b) => `${n} ${n > 1 ? b : a}`;
const seg = (act, list, cur, label) => html`<div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => html`<button data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`)}</div>`;
const card = (cls, body) => html`<section class="card ${cls}">${body}</section>`;
const dayName = (k) => (k === dayKey(addDays(fromKey(S.day), 1)) ? L('demain', 'tomorrow') : fromKey(k).toLocaleDateString(locale(), { weekday: 'long' }));

// ------------------------------------------------------------
// Aujourd'hui
// ------------------------------------------------------------

export function todayView() {
  const rt = route(S), next = rt.next, best = next && bestOf(S, next), ski = skiPrep(S, S.day);
  const title = S.stop ? L('On s’arrête un moment', 'We stop for a while') : S.flare ? L('Au refuge, le temps que ça passe', 'At the hut until it settles') : next ? next.name : L('Tu y es arrivé', 'You made it');
  const sub = S.stop ? L('D’abord un avis, ensuite le sentier', 'Advice first, then the trail') : S.flare ? L(`Palier ${Math.min(3, flareStep(S, S.day))} sur 3`, `Stage ${Math.min(3, flareStep(S, S.day))} of 3`)
    : ski ? (ski.left ? L(`Prochaine pierre. Ski dans ${plural(ski.left, 'jour', 'jours')}`, `Next stone. Skiing in ${plural(ski.left, 'day', 'days')}`) : L('C’est aujourd’hui', 'It’s today')) : !next ? L('Continue, ça se garde en bougeant', 'Keep going, you keep it by moving') : next.wait ? L('Fait. À confirmer à ta prochaine réponse', 'Done. To be confirmed by your next answer') : best.v ? L(`Prochaine pierre. Ton meilleur : ${best.text}`, `Next stone. Your best: ${best.text}`) : L('Prochaine pierre', 'Next stone');
  return html`<main class="page today">
    <section class="hero">${mapView(S, rt, 'hero')}
      <header><p>${fmtLong(fromKey(S.day))}</p><button class="ib solid" data-act="sheet" data-v="settings" aria-label="${L('Réglages', 'Settings')}">${icon('gear')}</button></header>
      <button class="sign ${S.flare || S.stop ? 'blue' : ''}" data-act="${next ? 'mark' : 'tab'}" data-v="${next ? next.id : 'route'}"><span><b>${title}</b><small>${sub}</small></span></button></section>
    ${storageFailed() ? card('note warn', html`<p>${L('Ce navigateur refuse d’enregistrer : tes données seront perdues en fermant.', 'This browser won’t save: your data will be lost when you close it.')}</p>`) : ''}
    ${S.stop ? stopCard() : html`${askCard()}${S.after ? '' : html`${tripOver()}${dayCard(today(S, S.day))}`}`}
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
  const past = pastFlares(S), over = daysBetween(S.flare.since, S.day), step = flareStep(S, S.day), ski = skiPrep(S, S.day);
  if (step >= 4) return card('note blue', html`<h2>${L('La crise a l’air passée', 'The flare seems to be over')}</h2><p>${L('On reprend le plan un cran plus bas qu’avant ?', 'Shall we pick the plan up one notch lower than before?')}</p><button class="btn wide" data-act="flareEnd">${L('Oui, on repart', 'Yes, back on the trail')}</button>`);
  const names = [L('Se calmer', 'Settle'), L('Rebouger', 'Move again'), L('Reprendre à moitié', 'Back to half')];
  const min = Math.min(...past), max = Math.max(...past);
  return card('note blue', html`<h2>${L(`Palier ${t.step} : ${names[t.step - 1].toLowerCase()}`, `Stage ${t.step}: ${names[t.step - 1].toLowerCase()}`)}</h2>
    <ol class="stages">${names.map((n, i) => html`<li class="${i + 1 < t.step ? 'past' : i + 1 === t.step ? 'on' : ''}">${n}</li>`)}</ol>
    <p>${past.length ? L(`Tes ${past.length > 1 ? `${past.length} crises notées ont duré ${min === max ? min : `${min} à ${max}`}` : `crise précédente a duré ${min}`} jours. `, `Your ${past.length > 1 ? `${past.length} logged flares lasted ${min === max ? min : `${min} to ${max}`}` : `last flare lasted ${min}`} days. `).replace('Tes crise', 'Ta crise') : ''}${L('Tu passes au palier suivant chaque jour où ton dos ne t’a pas arrêté. Bouger un peu aide plus que rester couché.', 'You move up a stage each day your back didn’t stop you. Moving a little helps more than lying down.')}</p>
    ${ski && ski.left <= 10 ? html`<p><b>${L('Le ski est proche. Si la crise dure encore ce jour-là, reporte la sortie.', 'The ski day is close. If the flare is still here then, postpone the outing.')}</b></p>` : ''}
    ${over >= 14 ? html`<p><b>${L('Déjà deux semaines : un médecin ou un kiné peut t’aider à en sortir.', 'Two weeks already: a doctor or physio can help you out of it.')}</b></p>` : ''}
    <button class="link" data-act="flareEnd">${L('C’est passé, reprendre le plan', 'It’s over, back to the plan')}</button>`);
}

// ---------- La seule chose du jour ----------

const thumbs = (items) => html`<ul class="moves">${items.map((it) => { const m = move(it.id); return html`<li><button data-act="sheet" data-v="guide|${it.id}">${figure(it.id, 'b', true)}<b>${m.name}</b><span>${doseText(it)}${it.w ? html`<br>${loadText(m, it.w)}` : ''}</span></button></li>`; })}</ul>`;
const head = (title, dose = '') => html`<header><h2>${title}</h2>${dose ? html`<span>${dose}</span>` : ''}</header>`;
const walkBtn = (min) => html`<button class="btn wide" data-act="walk" data-v="${min}">${L(`Marcher ${min} min, si tu veux`, `Walk ${min} min, if you like`)}</button>`;
const early = () => html`<button class="link" data-act="start">${L('Avancer la séance à ce soir', 'Do the session tonight instead')}</button>`;
const SKI_TIPS = () => [
  L('Deux fois 45 minutes, avec une vraie pause au milieu.', 'Two times 45 minutes, with a proper break in between.'),
  L('Reste sur une piste verte, dans les traces. Une heure de cours fait gagner beaucoup.', 'Stay on an easy trail, in the tracks. One hour with an instructor helps a lot.'),
  L('Garde le dos long quand tu pousses sur les bâtons : plie les chevilles et les hanches.', 'Keep your back long as you push on the poles: bend at the ankles and hips.'),
  L('Relève-toi et marche un peu toutes les dix minutes.', 'Stand tall and walk a little every ten minutes.'),
  L('Arrête-toi avant d’être vidé : on se fait mal fatigué.', 'Stop before you are drained: people get hurt when tired.')];
const tips = () => html`<ul class="cues">${SKI_TIPS().map((x) => html`<li>${x}</li>`)}</ul>`;

/** Un repère atteint aujourd'hui : la pierre attend la réponse de demain. */
function waitText() {
  const ms = route(S).marks.filter((m) => m.wait === S.day);
  return ms.length ? html`<p class="fine">${L('À confirmer demain : ', 'To be confirmed tomorrow: ')}${ms.map((m) => m.name).join(', ')}. ${L('La pierre se pose si ton dos ne t’arrête pas.', 'The stone is laid if your back doesn’t stop you.')}</p>` : '';
}

function dayCard(t) {
  const nextText = t.next ? L(`Prochaine séance : ${dayName(t.next)}.`, `Next session: ${dayName(t.next)}.`) : '';
  if (t.kind === 'flare') return html`${flareCard(t)}${flareStep(S, S.day) >= 4 ? '' : flareDay(t)}`;
  if (t.kind === 'session') return sessionCard(t.plan);
  if (t.kind === 'done') return card('day', html`${head(L('C’est fait', 'Done for today'), t.w.min ? `${t.w.min} min` : '')}<p>${t.w.kind === 'care' ? L('Le socle est tenu. La séance complète glisse.', 'The base is kept up. The full session slides.') : t.w.kind === 'ski' ? L('Belle sortie. Demain, repos ou marche douce.', 'Nice outing. Tomorrow, rest or an easy walk.') : L('Le muscle se construit pendant le repos.', 'Muscle is built while you rest.')} ${nextText}</p>${waitText()}`);
  if (t.kind === 'fresh') return card('day', html`${head(L('Repos avant le ski', 'Rest before skiing'))}<p>${L('Arrive avec des jambes fraîches. Une petite marche si tu veux, rien d’autre.', 'Arrive with fresh legs. A short walk if you like, nothing else.')}</p>${t.walked ? '' : walkBtn(15)}<h3>${L('Le jour J', 'On the day')}</h3>${tips()}`);
  if (t.kind === 'ski') return card('day', html`${head(L('Bonne sortie', 'Enjoy your outing'))}${tips()}<button class="go" data-act="log" data-v="ski|90">${L('Noter ma sortie', 'Log my outing')}</button>`);
  if (t.long) return card('day', html`${head(L('La grande marche', 'The long walk'), `${t.walk} min`)}<p>${L('Une fois ce week-end, à une allure où tu peux encore parler.', 'Once this weekend, at a pace where you can still talk.')} ${nextText}</p>
    ${t.walked ? html`<p class="fine">${L(`Marche notée : ${t.walked} min.`, `Walk logged: ${t.walked} min.`)}</p>` : ''}<button class="go" data-act="walk" data-v="${t.walk}">${L('Partir', 'Set off')}</button>${t.early ? early() : ''}`);
  return card('day', html`${head(L('Repos', 'Rest'))}<p>${t.kind === 'after' ? L('Lendemain de ski : laisse les jambes et le dos récupérer.', 'The day after skiing: let your legs and back recover.') : ''} ${nextText}</p>
    ${t.walked ? html`<p class="fine">${L(`Marche notée : ${t.walked} min.`, `Walk logged: ${t.walked} min.`)}</p>` : walkBtn(t.walk)}${t.early ? early() : ''}`);
}

function sessionCard(p) {
  const part = (k) => p.items.filter((it) => it.part === k), names = (list) => list.map((it) => move(it.id).name).join(', '), P = PARTS(), core = part('core'), work = part('work'), end = part('end'), duo = work.filter((it) => it.pair);
  const aim = p.light ? L('Dernière ligne droite avant le ski : une seule série, pour arriver frais.', 'Last stretch before skiing: one set only, to arrive fresh.')
    : { ski: L('Séries faciles : garde 3 ou 4 répétitions en réserve.', 'Easy sets: leave 3 or 4 reps in the tank.'), core: L('Garde 2 ou 3 répétitions en réserve à chaque série.', 'Leave 2 or 3 reps in the tank on every set.'), muscle: L('Séries dures mais propres : garde 1 ou 2 répétitions en réserve.', 'Hard but clean sets: leave 1 or 2 reps in the tank.') }[p.stage];
  return card('day', html`${head(L('Séance de ce soir', 'Tonight’s session'), `${p.min} min`)}<p>${p.why || aim}</p>
    <button class="go" data-act="start">${L('Commencer', 'Start')}</button>
    <button class="btn wide" data-act="start" data-v="short">${L('Pas le temps : 10 minutes à la maison', 'No time: 10 minutes at home')}</button>
    <ol class="plan"><li><h3>${P.core}</h3><p>${names(core)}</p></li><li><h3>${P.work}</h3>${thumbs(work)}${duo.length === 2 ? html`<p class="fine">${L(`${names([duo[0]])} et ${names([duo[1]]).toLowerCase()} : une série de chaque, en alternance, au même banc.`, `${names([duo[0]])} and ${names([duo[1]]).toLowerCase()}: one set of each in turn, at the same bench.`)}</p>` : ''}</li>${end.length ? html`<li><h3>${P.end}</h3><p>${end.map((it) => `${move(it.id).name}, ${doseText(it)}${it.w ? `, ${loadText(move(it.id), it.w)}` : ''}`).join('. ')}.</p></li>` : ''}</ol>`);
}

function flareDay(t) {
  const { walk: w, routine: r } = t;
  return card('day', html`${head(w.rounds > 1 ? L(`${w.rounds} petites marches`, `${w.rounds} short walks`) : L('Une marche', 'One walk'), w.rounds > 1 ? `${w.count} / ${w.rounds}` : `${w.min} min`)}
    ${w.done ? html`<p>${L('Fait.', 'Done.')}</p>` : html`<p>${L(`${w.min} minutes, lentement, à plat.`, `${w.min} minutes, slowly, on the flat.`)}</p><button class="go" data-act="walk" data-v="${w.min}">${L('Partir', 'Set off')}</button>`}
    ${head(kindName('care'), `${r.min} min`)}${r.done ? html`<p>${L('Fait.', 'Done.')}</p>` : html`<p>${[...new Set(r.items.map((it) => move(it.id).name))].join(', ')}</p><button class="btn wide" data-act="start" data-v="flare">${L('Commencer', 'Start')}</button>`}`);
}

/** Le ski est passé sans rien au carnet : on demande une fois, puis le plan continue. */
function tripOver() {
  if (!S.trip || S.trip.done || S.day <= S.trip.date || S.log.some((w) => isOuting(S, w))) return '';
  return card('note', html`<h2>${L('Alors, ce ski de fond ?', 'So, how was the skiing?')}</h2><button class="btn wide" data-act="log" data-v="ski|90|${S.trip.date}">${L('Noter ma sortie', 'Log my outing')}</button><button class="link" data-act="tripEnd">${L('Je n’y suis pas allé', 'I didn’t go')}</button>`);
}

// ---------- La semaine : un petit cairn par jour ----------
const KIND_CLS = (w) => ({ walk: 'walk', hike: 'walk', strength: 'lift', care: 'care', break: '' })[w.kind] ?? 'engine';
function weekCard() {
  const w = weekStats(S, S.day), initials = L('LMMJVSD', 'MTWTFSS'), order = ['engine', 'lift', 'walk', 'care'];
  return html`<section class="week"><h2 class="cap">${L('Ta semaine', 'Your week')} <b>${w.done} / ${w.goal}</b></h2><div class="days">${w.days.map((d, i) => {
    const kinds = [...new Set(d.ws.map(KIND_CLS))].filter(Boolean).sort((a, b) => order.indexOf(a) - order.indexOf(b)), names = [...new Set(d.ws.map((x) => kindName(x.kind)))].join(', '), planned = S.train.includes(i) && !kinds.length && d.key >= S.day && !S.flare && !S.stop && ['session', 'rest'].includes(due(S, d.key));
    return html`<button data-act="sheet" data-v="day|${d.key}" class="${d.key === S.day ? 'now' : ''}" ${raw(d.key > S.day ? 'disabled' : '')} aria-label="${fmtDayLabel(d.key)} : ${names || (planned ? L('séance prévue', 'session planned') : L('rien', 'nothing'))}"><span class="pile">${planned ? html`<i class="due"></i>` : kinds.map((k) => html`<i class="${k}"></i>`)}</span><b>${initials[i]}</b></button>`;
  })}</div></section>`;
}

const foodSheet = () => [L('Manger pour le muscle', 'Eating for muscle'), html`<p class="lead">${L(`Vise environ ${protein(S)} g de protéines par jour, en trois ou quatre repas.`, `Aim for about ${protein(S)} g of protein a day, over three or four meals.`)}</p>
  <p>${L('C’est 1,6 g par kilo de poids. Au-delà, le gain devient très faible.', 'That is 1.6 g per kilo of body weight. Beyond that, the gain becomes very small.')}</p>
  <h3>${L('Des ordres de grandeur', 'Rough amounts')}</h3><ul class="rows flat">${[
    [L('Poulet ou poisson, 120 g cuit', 'Chicken or fish, 120 g cooked'), 30], [L('Thon, une petite boîte', 'Tuna, a small can'), 25], [L('Skyr ou fromage blanc, 250 g', 'Skyr or quark, 250 g'), 22],
    [L('Lentilles cuites, une grosse assiette', 'Cooked lentils, a large plate'), 20], [L('Tofu ferme, 150 g', 'Firm tofu, 150 g'), 20], [L('Deux œufs', 'Two eggs'), 13]].map(([n, g]) => html`<li><b>${n}</b><span>${L(`${g} g environ`, `about ${g} g`)}</span></li>`)}</ul>
  <p>${L('Mange aussi à ta faim, et dors : le muscle se construit entre les séances.', 'Eat enough overall, and sleep: muscle is built between sessions.')}</p>
  <p class="fine">${L('Si tu as une maladie des reins, demande d’abord à ton médecin.', 'If you have kidney disease, ask your doctor first.')}</p>`];

// ------------------------------------------------------------
// Itinéraire
// ------------------------------------------------------------

export function routeView() {
  const rt = route(S), done = rt.marks.filter((m) => m.got).sort((a, b) => (a.got.day < b.got.day ? 1 : -1)), todo = rt.marks.filter((m) => !m.got), n = done.length;
  const past = pastFlares(S), log = S.log.slice(0, 6);
  return html`<main class="page route"><header class="top"><h1>${L('Ton sentier', 'Your trail')}</h1></header>
    <div class="fullmap">${mapView(S, rt, 'full')}</div>
    ${stagesCard()}
    <section><h2>${L('Ton cairn', 'Your cairn')}</h2><p class="fine">${n ? L(`${plural(n, 'pierre posée', 'pierres posées')} sur ${rt.total}.`, `${plural(n, 'stone laid', 'stones laid')} out of ${rt.total}.`) : L('Chaque chose que ton corps sait faire devient une pierre.', 'Each thing your body can do becomes a stone.')}</p>
      ${n ? html`<ol class="stack">${done.map((m, i) => html`<li style="--w:${Math.round(58 + (42 * (i + 1)) / n)}%"><button data-act="mark" data-v="${m.id}"><b>${m.name}</b><span>${fmtShort(fromKey(m.got.day))}</span></button></li>`)}</ol>` : ''}
      ${todo.length ? html`<h3>${L('À poser', 'Still to lay')}</h3><ul class="rows">${todo.map((m) => html`<li><button data-act="mark" data-v="${m.id}"><b>${m.name}</b><span>${m.wait ? L('à confirmer', 'to be confirmed') : bestOf(S, m).text}</span>${icon('right')}</button></li>`)}</ul>` : ''}</section>
    <section><h2>${L('Manger', 'Eating')}</h2><button class="btn wide" data-act="sheet" data-v="food">${L(`Protéines : environ ${protein(S)} g par jour`, `Protein: about ${protein(S)} g a day`)}</button></section>
    ${backSection(past)}
    <section><h2>${L('Carnet', 'Log')}</h2>${log.length ? entryList(log) : html`<p class="fine">${L('Rien encore.', 'Nothing yet.')}</p>`}<div class="row two"><button class="btn" data-act="log" data-v="walk|30">${L('Ajouter', 'Add')}</button>${S.log.length > 6 ? html`<button class="btn" data-act="sheet" data-v="history">${L('Tout voir', 'See all')}</button>` : ''}</div></section></main>`;
}

/** Les trois étapes du programme, et où on en est. */
function stagesCard() {
  const cur = stageOf(S, S.day), n = sessionDays(S, dayKey(addDays(fromKey(S.day), 1))).length, ski = skiPrep(S, S.day), at = STAGES.indexOf(cur), hasSki = ski || (S.trip && S.trip.date > S.day);
  const text = {
    ski: !hasSki && S.trip ? L(`Sortie du ${fmtShort(fromKey(S.trip.date))}, c’est derrière toi.`, `Outing on ${fmtShort(fromKey(S.trip.date))}, behind you.`) : hasSki ? L(`Jusqu’au ${fmtShort(fromKey(S.trip.date))}. Séries faciles, puis tapis en pente et équilibre.`, `Until ${fmtShort(fromKey(S.trip.date))}. Easy sets, then incline treadmill and balance.`) : L('Pas de sortie prévue. Ajoute une date dans les réglages.', 'No outing planned. Add a date in settings.'),
    core: L(`Jusqu’à ${CORE_SESSIONS} séances, tu en as ${n}. Trois séries, et porter une charge d’une main.`, `Up to ${CORE_SESSIONS} sessions, you have ${n}. Three sets, and carrying a load in one hand.`),
    muscle: L('Trois séries dures mais propres, à ton rythme. Les charges montent, le socle dos reste.', 'Three hard but clean sets, at your own pace. Loads go up, the back base stays.')
  };
  return html`<ol class="phases">${STAGES.map((s, i) => html`<li class="${s === cur ? 'on' : i < at ? 'past' : ''}"><b>${stageName(s)}</b><span>${text[s]}</span></li>`)}</ol>`;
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
  return html`<main class="page lib"><header class="top"><h1>${L('Les mouvements', 'The moves')}</h1></header>
    ${Object.entries(PARTS()).map(([p, n]) => html`<section><h2>${n}</h2><ul class="moves big">${MOVE_IDS.filter((id) => move(id).part === p).map((id) => html`<li><button class="${S.skip[id] ? 'off' : ''}" data-act="sheet" data-v="guide|${id}">${figure(id, 'b', true)}<b>${move(id).name}</b>${S.skip[id] ? html`<span>${L('mis de côté', 'set aside')}</span>` : ''}</button></li>`)}</ul></section>`)}</main>`;
}

// ------------------------------------------------------------
// Premiers pas
// ------------------------------------------------------------

const weekdays = () => Array.from({ length: 7 }, (_, i) => new Date(2026, 5, 1 + i).toLocaleDateString(locale(), { weekday: 'short' }).replace('.', ''));
const weightField = (bw) => html`<div class="field"><p>${L('Ton poids', 'Your weight')}</p><div class="stepper"><button data-act="bw" data-v="-1" aria-label="−1 kg">${icon('minus')}</button><p><b>${fmtDec(bw)}</b><span>kg</span></p><button data-act="bw" data-v="1" aria-label="+1 kg">${icon('plus')}</button></div></div>`;
const tripField = (date) => html`<div class="field"><p>${L('Une sortie de ski de fond ? Quel jour ?', 'A cross-country ski outing? Which day?')}</p><input type="date" data-input="trip" min="${S.day}" value="${date || ''}" aria-label="${L('Date de la sortie de ski', 'Ski outing date')}"><p class="fine">${L('Laisse vide s’il n’y en a pas.', 'Leave empty if there is none.')}</p></div>`;
const trainField = (days) => html`<div class="field"><p>${L('Tes trois soirs de séance', 'Your three session evenings')}</p><div class="week-pick">${weekdays().map((n, i) => html`<button data-act="train" data-v="${i}" aria-pressed="${days.includes(i)}">${n}</button>`)}</div><p class="fine">${days.length < 3 ? L(`Encore ${3 - days.length} à choisir.`, `${3 - days.length} more to pick.`) : L('Garde un jour de repos entre deux si tu peux.', 'Keep a rest day in between if you can.')}</p></div>`;

export function setupView() {
  const u = S.setup, n = S.log.length, ok = u.train.length === 3;
  const pages = [
    () => html`<h1>${L('Trois questions, et le programme est prêt', 'Three questions, and your programme is ready')}</h1><p class="lead">${L('Trois soirs par semaine, environ 35 minutes, en salle. Cairn décide du reste.', 'Three evenings a week, about 35 minutes, at the gym. Cairn decides the rest.')}</p>
      ${weightField(u.bw)}${tripField(u.trip)}${trainField(u.train)}`,
    () => html`<h1>${L('Le pacte', 'The deal')}</h1><ul class="pact">
      <li><b>${L('Le socle dos, à chaque séance.', 'The back base, every session.')}</b> ${L('Cinq minutes, même quand tu n’as plus mal. C’est ce qui aide à éviter que ça revienne.', 'Five minutes, even once it no longer hurts. That is what helps keep it away.')}</li>
      <li><b>${L('Pas le temps ? Dix minutes.', 'No time? Ten minutes.')}</b> ${L('À la maison, au sol. Une séance ratée glisse, tu n’as rien à rattraper.', 'At home, on the floor. A missed session slides, there is nothing to catch up.')}</li>
      <li><b>${L('Une question par jour.', 'One question a day.')}</b> ${L('Ton dos t’a freiné ? Le programme s’ajuste tout seul.', 'Did your back hold you up? The programme adjusts by itself.')}</li></ul>
      <p class="urgent"><b>${L('Cairn n’est pas un avis médical.', 'Cairn is not medical advice.')}</b> ${L('Appelle le 15 ou le 112 tout de suite si tu as du mal à uriner, si l’entrejambe est engourdi ou si une jambe perd sa force.', 'Call 15 or 112 right away if you have trouble urinating, if your groin goes numb or if a leg loses its strength.')}</p>
      ${n ? html`<p class="fine">${L(`${plural(n, 'activité retrouvée', 'activités retrouvées')} sur ce téléphone : ton carnet et tes charges sont gardés.`, `${plural(n, 'activity', 'activities')} found on this phone: your log and loads are kept.`)}</p>` : ''}`
  ];
  return html`<main class="setup"><header>${u.step ? html`<button class="ib" data-act="setup" data-v="0" aria-label="${L('Retour', 'Back')}">${icon('left')}</button>` : html`<span class="brand">${raw('<svg viewBox="-12 -20 24 24" aria-hidden="true">')}${cairnAt(0, 0)}${raw('</svg>')}Cairn</span>`}
    <button class="link" data-act="lang" data-v="${getLang() === 'fr' ? 'en' : 'fr'}">${getLang() === 'fr' ? 'English' : 'Français'}</button></header>
    <div class="body">${pages[u.step]()}</div>
    <footer><button class="go" data-act="setup" data-v="${u.step ? 'end' : 1}" ${raw(ok ? '' : 'disabled')}>${u.step ? L('C’est parti', 'Let’s go') : L('Suivant', 'Next')}</button></footer></main>`;
}

// ------------------------------------------------------------
// Barre du bas
// ------------------------------------------------------------

export const tabs = () => html`<nav class="tabs" aria-label="${L('Navigation', 'Navigation')}">${[['today', 'sun', L('Aujourd’hui', 'Today')], ['route', 'mountain', L('Sentier', 'Trail')], ['moves', 'book', L('Mouvements', 'Moves')]].map(([id, ic, t]) => html`<button data-act="tab" data-v="${id}" ${raw(S.tab === id ? 'aria-current="page"' : '')}>${icon(ic)}<span>${t}</span></button>`)}</nav>`;

// ------------------------------------------------------------
// Feuilles
// ------------------------------------------------------------

export function sheetView() {
  if (!S.sheet) return '';
  const f = { guide: guideSheet, mark: markSheet, stone: stoneSheet, settings: settingsSheet, food: foodSheet, log: logSheet, back: backSheet, day: daySheet, history: historySheet, calendar: calendarSheet }[S.sheet.type];
  const [title, body] = f(S.sheet);
  return html`<div class="veil" data-act="close"></div><section class="sheet ${S.sheet.type}" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2><button class="ib" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></header><div class="sheet-body">${body}</div></section>`;
}

function guideSheet({ id, ctx }) {
  const m = move(id), g = guide(id), past = (history(S)[id] || []).filter((e) => e.sets.length).slice(-5).reverse();
  return [m.name, html`<p class="lead">${g.plain}</p>${figureLesson(id)}
    <h3>${L('Installe-toi', 'Set up')}</h3><p>${g.setup}</p><h3>${L('Fais', 'Do')}</h3><ol class="steps">${g.steps.map((s) => html`<li>${s}</li>`)}</ol><p>${g.breathe}</p>
    <h3>${L('Évite', 'Avoid')}</h3><ul class="avoid">${g.mistakes.map((s) => html`<li>${s}</li>`)}</ul>${g.tip ? html`<p class="tip">${g.tip}</p>` : ''}
    ${g.muscles ? html`<p class="fine">${L('Travaille : ', 'Works: ')}${Array.isArray(g.muscles) ? g.muscles.join(', ') : g.muscles}${g.kit ? L('. Matériel : ', '. Kit: ') + g.kit : ''}</p>` : ''}
    ${past.length ? html`<h3>${L('Tes dernières fois', 'Your last times')}</h3><ul class="rows flat">${past.map((e) => html`<li><b>${fmtShort(fromKey(e.day))}</b><span>${e.sets.map((s) => doseText({ id, sets: 1, r: s.r }).split(' par ')[0]).join(' · ')}${e.sets[0].w ? ` · ${loadText(m, e.sets[0].w)}` : ''}</span></li>`)}</ul>` : ''}
    ${m.part !== 'care' && ctx !== 'run' ? html`<button class="btn wide" data-act="skipMove" data-v="${id}">${S.skip[id] ? L('Me le proposer à nouveau', 'Suggest it again') : L('Ne plus me le proposer', 'Stop suggesting it')}</button>` : ''}`];
}

function markSheet({ id }) {
  const rt = route(S), m = rt.marks.find((x) => x.id === id);
  if (!m) return ['', ''];
  const b = bestOf(S, m), g = m.got, ids = movesFor(m);
  const how = { sess: L('Une par jour au plus. Dix minutes à la maison gardent le rythme, sans compter ici.', 'One a day at most. Ten minutes at home keep the rhythm but don’t count here.'), side: L('Une tenue de chaque côté, sur les genoux ou les pieds.', 'One hold on each side, on knees or feet.'), slope: L('Le bloc entier de 12 minutes, en fin de séance.', 'The full 12-minute block, at the end of a session.'), ski: L('Note ta sortie le jour même ou après.', 'Log your outing on the day or after.'), carry: L('30 secondes de marche par côté, en séance.', '30 seconds of walking per side, in a session.'), lift: L('8 répétitions de soulevé de terre roumain, la moitié dans chaque main. Montre d’abord le geste à un kiné.', '8 Romanian deadlifts, half in each hand. Show the move to a physio first.'), load: L('8 répétitions propres avec cette charge.', '8 clean reps with this load.') }[m.dim];
  return [m.name, html`${g ? html`<p class="lead">${g.own ? L('Déclaré par toi le ', 'Declared by you on ') : L('Prouvé le ', 'Proven on ')}${fmtShort(fromKey(g.day))}.</p>` : html`<p class="lead">${m.wait ? L(`Fait le ${fmtShort(fromKey(m.wait))}. La pierre se pose à ta prochaine réponse, si ton dos ne t’a pas arrêté.`, `Done on ${fmtShort(fromKey(m.wait))}. The stone is laid with your next answer, if your back didn’t stop you.`) : how}</p><div class="meter"><i style="width:${Math.round(b.part * 100)}%"></i></div><p class="fine">${b.v ? L(`Ton meilleur : ${b.text}.`, `Your best: ${b.text}.`) : L('Pas encore essayé.', 'Not tried yet.')} ${m.wait || ['sess', 'ski'].includes(m.dim) ? '' : L('La pierre se pose si ton dos ne t’a pas arrêté le lendemain.', 'The stone is laid if your back didn’t stop you the next day.')}</p>`}
    ${ids.length ? html`<ul class="moves">${ids.map((x) => html`<li><button data-act="sheet" data-v="guide|${x}">${figure(x, 'b', true)}<b>${move(x).name}</b></button></li>`)}</ul>` : ''}
    ${['sess', 'ski'].includes(m.dim) || (g && !g.own) ? '' : html`<button class="btn wide" data-act="own" data-v="${m.id}">${g ? L('Finalement, non', 'Actually, no') : L('Je sais déjà le faire', 'I can already do this')}</button>`}`];
}

function stoneSheet({ ids }) {
  const rt = route(S), ms = rt.marks.filter((m) => ids.includes(m.id)), end = !rt.next, turn = ms.find((m) => m.end);
  return [end ? L('Tu y es', 'You made it') : turn ? L('Étape terminée', 'Stage complete') : ms.length > 1 ? L('Nouvelles pierres', 'New stones') : L('Nouvelle pierre', 'New stone'), html`<div class="drop">${raw('<svg viewBox="-30 -40 60 48" aria-hidden="true">')}${cairnAt(0, 4, 2)}${raw('</svg>')}</div>${ms.map((m) => html`<p class="won">${m.name}</p>`)}
    <p class="fine center">${end ? L('Tout le sentier est derrière toi. On continue pareil : c’est en continuant que ça tient.', 'The whole trail is behind you. Keep going the same way: that is what makes it last.') : turn ? { ski: L('Place au tronc solide : une série de plus, et porter une charge d’une main.', 'Now for a solid core: one more set, and carrying a load in one hand.'), core: L('Place au muscle : les séries deviennent dures, toujours propres.', 'Now for muscle: sets get hard, still clean.') }[turn.stage] : L(`${rt.laid} sur ${rt.total}. La suite : ${rt.next.name.toLowerCase()}.`, `${rt.laid} of ${rt.total}. Next: ${rt.next.name.toLowerCase()}.`)}</p>
    <button class="go" data-act="close">${L('Continuer', 'Carry on')}</button>`];
}

function logSheet(s) {
  const y = dayKey(addDays(fromKey(S.day), -1)), when = s.day || S.day;
  const st = (key, label, val, d) => html`<div class="stepper"><button data-act="logSet" data-v="${key}|${-d}" aria-label="${label} −">${icon('minus')}</button><p><b>${val}</b><span>${label}</span></p><button data-act="logSet" data-v="${key}|${d}" aria-label="${label} +">${icon('plus')}</button></div>`;
  return [L('Noter une activité', 'Log an activity'), html`<div class="chips">${LOGGABLE.map(([k]) => html`<button data-act="logKind" data-v="${k}" aria-pressed="${s.kind === k}">${kindName(k)}</button>`)}</div>
    <div class="steppers">${st('min', 'minutes', s.min, s.min >= 60 ? 15 : 5)}</div>
    <div class="field"><p>${L('Quand', 'When')}</p>${seg('logDay', [[S.day, L('Aujourd’hui', 'Today')], [y, L('Hier', 'Yesterday')]], when, L('Quand', 'When'))}<label class="date">${L('Autre jour', 'Another day')} <input type="date" data-input="logday" max="${S.day}" value="${when}"></label></div>
    <button class="go" data-act="logSave">${L('Enregistrer', 'Save')}</button>`];
}

const backSheet = () => [L('Ton dos aujourd’hui', 'Your back today'), html`<p>${L('Depuis hier, il t’a empêché de faire quelque chose ?', 'Since yesterday, has it stopped you doing anything?')}</p>${seg('answer', ANSWERS(), S.days[S.day]?.f, L('Réponse', 'Answer'))}
  <div class="choices gap">${S.flare ? '' : html`<button data-act="after" data-v="flare"><b>${L('Je suis en pleine crise', 'I’m in a flare-up')}</b><span>${L('Passer au plan de crise.', 'Switch to the flare plan.')}</span></button>`}<button data-act="after" data-v="leg"><b>${L('Ça descend dans la jambe', 'It runs down my leg')}</b><span>${L('Ou des fourmillements, une faiblesse.', 'Or tingling, or weakness.')}</span></button></div>`];

function daySheet({ id }) {
  const list = entriesOf(id);
  return [fmtDayLabel(id), html`<div class="field"><p>${L('Ton dos t’a freiné ce jour-là ?', 'Did your back hold you up that day?')}</p>${seg('dayF', ANSWERS().map(([v, t]) => [`${id}|${v}`, t]), `${id}|${S.days[id]?.f}`, L('Réponse', 'Answer'))}</div>
    ${list.length ? entryList(list, false) : html`<p class="fine">${L('Aucune activité notée.', 'No activity logged.')}</p>`}<button class="btn wide" data-act="log" data-v="walk|30|${id}">${L('Ajouter une activité', 'Add an activity')}</button>`];
}
const historySheet = (s) => [L('Carnet', 'Log'), html`${entryList(S.log.slice(0, s.n || 40))}${S.log.length > (s.n || 40) ? html`<button class="btn wide" data-act="older">${L('Plus ancien', 'Older')}</button>` : ''}`];

function calendarSheet({ at }) {
  const days = S.train.map((i) => weekdays()[i]).join(', ');
  return [L('Rappels', 'Reminders'), html`<p>${L(`Cairn n’a pas de serveur, donc pas de notifications. Ton calendrier, lui, peut te prévenir une demi-heure avant : ${days}.`, `Cairn has no server, so no notifications. Your calendar can remind you half an hour before: ${days}.`)}</p>
    <div class="field"><p>${L('Heure de la séance', 'Session time')}</p><input type="time" data-input="at" value="${at}" aria-label="${L('Heure de la séance', 'Session time')}"></div>
    <button class="go" data-act="calSave">${L('Créer le fichier', 'Create the file')}</button><p class="fine">${L('Ouvre ensuite le fichier pour l’ajouter. Pour changer d’avis, supprime « Séance Cairn » dans ton calendrier.', 'Then open the file to add it. Changed your mind? Delete “Cairn session” in your calendar.')}</p>`];
}

function settingsSheet() {
  const s = S.set, tg = (k, t, d) => html`<button class="toggle" data-act="toggle" data-v="${k}" role="switch" aria-checked="${s[k]}"><span><b>${t}</b>${d ? html`<small>${d}</small>` : ''}</span><i></i></button>`;
  return [L('Réglages', 'Settings'), html`
    <div class="field"><p>${L('Langue', 'Language')}</p>${seg('lang', [['fr', 'Français'], ['en', 'English']], getLang(), L('Langue', 'Language'))}</div>
    ${weightField(S.bw)}${tripField(S.trip && !S.trip.done && S.trip.date >= S.day ? S.trip.date : '')}${trainField(S.sheet.train || S.train)}
    ${tg('voice', L('Voix', 'Voice'), L('Annonce, compte et enchaîne.', 'Announces, counts and moves on.'))}${tg('count', L('Compter mes répétitions', 'Count my reps'), L('Sinon, tu touches « série faite ». À l’étape muscle, les gros exercices se font toujours à ton rythme.', 'Otherwise you tap “set done”. In the muscle stage, the main lifts are always at your own pace.'))}${tg('sound', L('Sons', 'Sounds'))}${tg('haptics', L('Vibrations', 'Vibration'))}
    <button class="btn wide" data-act="sheet" data-v="calendar">${L('Rappels dans mon calendrier', 'Reminders in my calendar')}</button>
    <h3>${L('Mes données', 'My data')}</h3><p class="fine">${L('Tout reste sur ce téléphone. Exporte de temps en temps.', 'Everything stays on this phone. Export now and then.')}</p>
    <div class="row two"><button class="btn" data-act="export">${L('Exporter', 'Export')}</button><label class="btn">${L('Importer', 'Import')}<input type="file" accept="application/json,.json" data-input="import"></label></div>
    <button class="link danger" data-act="wipe">${L('Tout effacer', 'Erase everything')}</button>
    <p class="fine">${L('Cairn ne remplace pas un médecin ni un kiné. Polices Barlow, licence OFL.', 'Cairn does not replace a doctor or physio. Barlow fonts, OFL licence.')}</p>`];
}
