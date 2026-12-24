// ============================================================
// L'écran unique : une question, une séance, un bouton. Et ses feuilles.
// ============================================================

import { html, raw, icon, dayKey, fromKey, addDays, fmtLong, fmtDayLabel, fmtDec, fmtNum } from './lib.js';
import { L, getLang } from './i18n.js';
import { S, doneToday, dayWorkouts, storageFailed } from './store.js';
import { move, MOVE_IDS, TRACKS, SLOTS, swapsFor, ROW_SPM, rowSegments, activities, titleOf, familyOf, kindOf, PROTEIN_PER_KG } from './moves.js';
import { compose, morningVerdict, insights, NEED, targetFor, buildLog, zoneOf, loadText, canRow, careMinutes, careItems } from './brain.js';
import { spineDays, spineSvg, spineSummary, spineLabel, backColor, backWord } from './spine.js';
import { guide, figureHtml } from './guides.js';

const SPINE_DAYS = 17;

// ------------------------------------------------------------
// Séance du jour (avec les remplacements choisis)
// ------------------------------------------------------------

export function todaysPlan() {
  const plan = compose(S, { day: S.day, minutes: S.settings.minutes, place: S.settings.place, force: S.force });
  if (!plan || plan.kind !== 'gym') return plan;
  const log = buildLog(S);
  plan.items = plan.items.map((it) => {
    const to = S.swaps[it.id];
    return to && !it.care ? { ...it, ...targetFor(S, log, to, plan.zone, S.day), id: to, swappedFrom: it.id } : it;
  });
  return plan;
}

/** Remplaçants acceptables aujourd'hui : même famille, disponibles, et doux si le dos est sensible. */
export function swapOptions(id, place) {
  const cap = zoneOf(S.back, S.day) === 'green' ? 3 : 1;
  return swapsFor(id, place).filter((x) => !S.settings.skip[x] && move(x).cost <= cap);
}

const KIND_NAME = () => ({ gym: L('Muscu', 'Strength'), row: L('Rameur', 'Rower'), care: L('Soin du dos', 'Back care'), relief: L('Jour doux', 'Easy day') });

const seg = (act, options, cur, label) => html`<div class="seg" role="group" aria-label="${label}">${options.map(([v, l]) =>
  html`<button data-act="${act}" data-v="${v}" aria-pressed="${String(v) === String(cur) ? 'true' : 'false'}">${l}</button>`)}</div>`;

// ------------------------------------------------------------
// Haut : la colonne et la question du matin
// ------------------------------------------------------------

function askPanel() {
  const v = S.draftBack ?? S.back[S.day] ?? 2;
  return html`<div class="ask" style="--now:${backColor(v)}">
    <h1>${L('Comment va ton dos ce matin ?', 'How’s your back this morning?')}</h1>
    <p class="score"><b id="score">${v}</b><span id="score-word">${backWord(v)}</span></p>
    <input class="scale" type="range" min="0" max="10" step="1" value="${v}" data-input="back" aria-label="${L('Douleur au dos, de 0 à 10', 'Back pain, 0 to 10')}" aria-valuetext="${v}, ${backWord(v)}">
    <p class="ends"><span>${L('0 rien', '0 none')}</span><span>${L('10 insupportable', '10 unbearable')}</span></p>
    <button class="btn main" data-act="answer">${L('Voir ma séance', 'See my session')}</button>
    <button class="btn link warn left" data-act="flag">${L('Ça descend dans la jambe, engourdissement, faiblesse', 'It goes down my leg, numbness, weakness')}</button>
  </div>`;
}

function verdictLine() {
  const v = morningVerdict(S, S.day);
  if (!v) return '';
  const when = v.day === dayKey(addDays(fromKey(S.day), -1)) ? L('La séance d’hier', 'Yesterday’s session') : L('Ta dernière séance', 'Your last session');
  const move2 = v.before != null ? ` (${v.before} → ${v.after})` : '';
  if (v.verdict === 'ok') return html`<p class="verdict"><b>${when} ${L('est passée.', 'went down well.')}</b> ${L('Ton dos a tenu', 'Your back held')}${move2}.</p>`;
  if (v.verdict === 'meh') return html`<p class="verdict"><b>${L('Ton dos est un peu moins bien', 'Your back is slightly worse')}${move2}.</b> ${L('Je n’augmente rien.', 'I’m not raising anything.')}</p>`;
  return html`<p class="verdict"><b>${when} ${L('a réveillé ton dos', 'woke your back up')}${move2}.</b> ${v.suspects.length ? L(`J’allège : ${v.suspects.join(', ')}.`, `Going lighter on: ${v.suspects.join(', ')}.`) : L('Rien ne se détache comme cause.', 'No clear cause stands out.')}</p>`;
}

function answeredPanel(showControls) {
  const v = S.back[S.day];
  return html`<div class="ask done" style="--now:${backColor(v)}">
    <button class="score small" data-act="editBack" aria-label="${L('Modifier ma réponse', 'Change my answer')} : ${v}/10"><b>${v}</b><span>${backWord(v)}<i>${L('modifier', 'change')}</i></span></button>
    ${verdictLine()}
    ${showControls ? html`<div class="controls">
      <p class="label">${L('J’ai', 'I have')}</p>
      ${seg('minutes', [[10, '10 min'], [20, '20 min'], [35, '35 min']], S.settings.minutes, L('Temps disponible', 'Time available'))}
      <p class="label">${L('Je suis', 'I’m')}</p>
      ${seg('place', [['gym', L('à la salle', 'at the gym')], ['home', L('à la maison', 'at home')]], S.settings.place, L('Lieu', 'Place'))}
    </div>` : ''}
  </div>`;
}

// ------------------------------------------------------------
// La séance
// ------------------------------------------------------------

const doseOf = (it) => {
  const m = move(it.id);
  return `${it.sets} × ${it.reps}${m.timed ? ' s' : ''}${m.sides ? L(' par côté', ' per side') : ''}`;
};
const CHANGE = () => ({ up: L('plus lourd', 'heavier'), down: L('plus léger', 'lighter'), reps: L('un peu plus', 'a bit more'), new: L('nouveau', 'new') });

function moveCard(it, ctx) {
  const m = move(it.id), g = guide(it.id), load = loadText(m, it.weight), ch = CHANGE()[it.change];
  return html`<li><button class="mv" data-act="guide" data-v="${it.id}|${it.care ? 'lib' : ctx}">
    ${figureHtml(it.id, { compact: true })}
    <span class="mv-t"><b>${m.name}</b><span class="plain">${g?.plain}</span>
    <span class="dose">${doseOf(it)}${load ? ` · ${load}` : ''}${ch ? html`<em class="ch-${it.change}">${ch}</em>` : ''}</span></span>
  </button></li>`;
}

function rowCard(plan) {
  const f = plan.row.format;
  const segs = rowSegments(f);
  const total = segs.reduce((a, s) => a + s.sec, 0);
  return html`<ul class="moves"><li><button class="mv" data-act="guide" data-v="rower|lib">${figureHtml('rower', { compact: true })}
      <span class="mv-t"><b>${plan.row.watts} watts</b><span class="plain">${guide('rower')?.plain}</span><span class="dose">${ROW_SPM.join('–')} ${L('coups par minute', 'strokes per minute')}</span></span></button></li></ul>
    <div class="wave" role="img" aria-label="${f.rounds} × ${f.work / 60} min">${segs.map((s) => html`<i class="${s.type}" style="flex:${s.sec / total}"></i>`)}</div>
    <p class="note">${L(`${f.warm / 60} min d’échauffement, puis ${f.rounds} × ${f.work / 60} min d’effort avec ${f.rest / 60} min douce entre chaque. Volet (damper) sur 3 ou 4.`, `${f.warm / 60} min warm-up, then ${f.rounds} × ${f.work / 60} min of effort with ${f.rest / 60} easy min between each. Damper at 3 or 4.`)}</p>`;
}

function planSection() {
  const plan = todaysPlan();
  if (!plan) return '';
  return html`<section class="plan">
    <div class="plan-head"><h2>${KIND_NAME()[plan.kind]}</h2><p>${plan.minutes} min</p></div>
    <p class="why">${plan.why}</p>
    ${plan.row ? rowCard(plan) : html`<ul class="moves">${plan.items.map((it) => moveCard(it, 'plan'))}</ul>`}
    <div class="go"><button class="btn main big" data-act="start">${icon('play')}${L('Commencer', 'Start')}</button></div>
    ${plan.zone === 'red' ? '' : html`<button class="btn link" data-act="sheet" data-v="other">${L('Faire autre chose', 'Do something else')}</button>`}
  </section>`;
}

function doneSection(list) {
  return html`<section class="plan">
    <h2>${L('C’est fait pour aujourd’hui.', 'Done for today.')}</h2>
    <p class="why">${L('Demain matin, dis-moi comment va ton dos. C’est cette réponse qui règle la prochaine séance.', 'Tomorrow morning, tell me how your back feels. That answer sets the next session.')}</p>
    <ul class="log">${list.map((w) => entryRow(w))}</ul>
    <button class="btn link" data-act="sheet" data-v="other">${L('Ajouter une autre activité', 'Add another activity')}</button>
  </section>`;
}

function eveningSection() {
  if (dayWorkouts(S.day).some((w) => ['floor', 'relief'].includes(kindOf(w)))) return '';
  return html`<section class="evening"><div><h3>${L(`Ce soir, ${careMinutes(S, S.day)} minutes au sol`, `Tonight, ${careMinutes(S, S.day)} minutes on the floor`)}</h3><p class="note">${L('Quelques mouvements qui stabilisent le bas du dos.', 'A few movements that steady the lower back.')}</p></div>
    <div class="trio">${careItems('floor', buildLog(S), S.day).map(({ id }) => html`<button data-act="guide" data-v="${id}|lib" aria-label="${move(id).name}">${figureHtml(id, { compact: true })}</button>`)}</div>
    <button class="btn" data-act="startCare">${icon('play')}${L('Lancer la routine', 'Start the routine')}</button></section>`;
}

function learnedSection() {
  const { judged, findings } = insights(S, S.day);
  return html`<section class="learned"><h3>${L('Ce que ton dos m’apprend', 'What your back is teaching me')}</h3>
    ${findings.length ? html`<ul>${findings.map((f) => html`<li class="${f.tone}">${f.text}</li>`)}</ul><p class="note">${L('Des indices, pas des preuves.', 'Clues, not proof.')}</p>`
      : judged < NEED ? html`<p class="note">${L(`Je compare chaque séance à ta réponse du lendemain. ${judged} sur ${NEED} pour l’instant : trop tôt pour conclure.`, `I compare every session with your next-morning answer. ${judged} of ${NEED} so far: too early to conclude.`)}</p>`
      : html`<p class="note">${L(`${judged} séances comparées, aucune cause ne se détache. Bon signe.`, `${judged} sessions compared, no cause stands out. Good sign.`)}</p>`}
  </section>`;
}

function flagView() {
  return html`<section class="flag">
    <h1>${L('Pas de séance pour l’instant.', 'No session for now.')}</h1>
    <p>${L('Une douleur qui descend dans la jambe, un engourdissement ou une faiblesse méritent l’avis d’un médecin ou d’un kiné avant de reprendre.', 'Pain going down the leg, numbness or weakness deserve a doctor’s or physio’s opinion before you train again.')}</p>
    <p class="urgent"><b>${L('Appelle les urgences (15 ou 112) tout de suite', 'Call emergency services (112) right now')}</b> ${L('si tu as du mal à uriner ou à te retenir, si l’entrejambe est engourdi, ou si une jambe perd soudain sa force.', 'if you have trouble peeing or holding it, if your groin area is numb, or if a leg suddenly loses strength.')}</p>
    <button class="btn" data-act="unflag">${L('J’ai eu un avis médical, reprendre', 'I’ve had medical advice, resume')}</button>
    <button class="btn link" data-act="unflagNow">${L('Je me suis trompé·e de bouton', 'I pressed this by mistake')}</button>
  </section>`;
}

export function homeView() {
  const answered = S.back[S.day] != null && !S.editBack;
  const today = doneToday();
  const finished = today.length > 0 && !S.again;
  const days = spineDays(S, S.day, SPINE_DAYS);
  return html`<main class="page">
    <header class="top"><p>${fmtLong(fromKey(S.day))}</p>
      <button class="ib" data-act="sheet" data-v="library" aria-label="${L('Tous les mouvements', 'All movements')}">${icon('book')}</button>
      <button class="ib" data-act="sheet" data-v="settings" aria-label="${L('Réglages', 'Settings')}">${icon('gear')}</button></header>
    ${storageFailed() ? html`<p class="alert">${L('Ton téléphone refuse d’enregistrer (stockage plein ou navigation privée). Exporte tes données dans les réglages.', 'Your phone refuses to save (storage full or private browsing). Export your data in settings.')}</p>` : ''}
    ${S.flag ? flagView() : html`
      <section class="hero">
        <button class="spine-btn" data-act="sheet" data-v="history" aria-label="${spineSummary(days)}">${spineSvg(days)}<span>${L('journal', 'log')}</span></button>
        ${answered ? answeredPanel(!finished) : askPanel()}
      </section>
      ${!answered ? firstTime() : finished ? doneSection(today) : planSection()}
      ${answered && zoneOf(S.back, S.day) !== 'red' && (finished || todaysPlan().kind !== 'care') ? eveningSection() : ''}
      ${answered ? learnedSection() : ''}`}
  </main>`;
}

function firstTime() {
  if (Object.keys(S.back).length) return '';
  return html`<section class="intro"><h3>${L('Comment ça marche', 'How it works')}</h3><ol>
    <li>${L('Chaque matin, tu notes ton dos.', 'Every morning, you rate your back.')}</li>
    <li>${L('Je te propose une seule séance. Chaque mouvement est montré avant de commencer.', 'I give you one session. Every movement is shown before you start.')}</li>
    <li>${L('Ta note du lendemain la juge, et règle la suivante.', 'Your next-morning rating judges it, and sets the next one.')}</li></ol>
    <p class="note">${L('Chaque vertèbre est un jour : sa largeur, ton entraînement ; sa couleur, ton dos le lendemain. Aujourd’hui est en bas.', 'Each vertebra is a day: its width is your training, its colour is your back the next morning. Today is at the bottom.')}</p></section>`;
}

// ------------------------------------------------------------
// Feuilles
// ------------------------------------------------------------

const sheet = (title, body, cls = '') => html`<div class="scrim" data-act="close"></div>
  <section class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
    <header><h2>${title}</h2><button class="ib" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></header>
    <div class="sheet-body">${body}</div></section>`;

function entryRow(w) {
  const bits = [`${w.durationMin || '?'} min`];
  if (w.watts) bits.push(`${w.watts} W`);
  if (w.distance) bits.push(`${fmtDec(w.distance)} ${w.distUnit || ''}`);
  return html`<li><b>${titleOf(w)}</b><span>${bits.join(' · ')}</span></li>`;
}

function guideSheet({ id, ctx }) {
  const m = move(id), g = guide(id);
  if (!m || !g) return '';
  const place = ctx === 'run' ? S.run?.place : S.settings.place;
  const canSwap = ctx === 'plan' || (ctx === 'run' && S.run && !S.run.row && !S.run.steps[S.run.idx]?.care);
  const swaps = canSwap ? swapOptions(id, place) : [];
  const skipped = !!S.settings.skip[id];
  return sheet(m.name, html`
    ${figureHtml(id)}
    <div class="lesson">
      <p class="plain">${g.plain}</p>
      <p class="kit">${icon('dumbbell')}<span>${g.kit}</span></p>
      <h3>${L('Installe-toi', 'Get set')}</h3><p>${g.setup}</p>
      <h3>${L('Fais le mouvement', 'Do the movement')}</h3><ol class="steps">${g.steps.map((s) => html`<li>${s}</li>`)}</ol>
      <h3>${L('Respire', 'Breathe')}</h3><p>${g.breathe}</p>
      <h3>${L('À éviter', 'Avoid')}</h3><ul class="avoid">${g.mistakes.map((s) => html`<li>${s}</li>`)}</ul>
      ${g.tip ? html`<p class="tip">${g.tip}</p>` : ''}
      <p class="note">${L('Fait travailler :', 'Works:')} ${g.muscles}</p>
    </div>
    ${swaps.length ? html`<h3>${L('Machine prise ? Remplace par', 'Machine taken? Swap for')}</h3><div class="grid">${swaps.map((x) => tile(x, 'swap', `${id}|${x}|${ctx}`))}</div>` : ''}
    ${m.place === 'gym' && ctx !== 'run' ? html`<button class="btn" data-act="skipMove" data-v="${id}" aria-pressed="${String(skipped)}">${skipped ? L('Me le proposer à nouveau', 'Suggest it again') : L('Pas dans ma salle : ne plus proposer', 'Not in my gym: stop suggesting it')}</button>` : ''}`);
}

const tile = (id, act = 'guide', v = `${id}|lib`) => html`<button class="tile" data-act="${act}" data-v="${v}">${figureHtml(id, { compact: true })}<b>${move(id).name}</b><span class="plain">${guide(id)?.plain}</span></button>`;

function librarySheet() {
  const names = SLOTS();
  const groups = Object.fromEntries(Object.keys(names).map((k) => [k, []]));
  for (const id of MOVE_IDS) {
    const slot = id === 'rower' ? 'engine' : [...Object.values(TRACKS.gym), ...Object.values(TRACKS.home)].find((t) => t.moves.includes(id))?.slot || 'care';
    groups[slot].push(id);
  }
  return sheet(L('Tous les mouvements', 'All movements'), html`<p class="note">${L('Du plus doux au plus exigeant dans chaque famille. Touche une image pour le détail.', 'Gentlest to hardest within each family. Tap a picture for details.')}</p>
    ${Object.entries(groups).map(([k, ids]) => html`<h3>${names[k]}</h3><div class="grid">${ids.map((id) => tile(id))}</div>`)}`);
}

function historySheet() {
  const first = [...S.workouts.map((w) => dayKey(w.date)), ...Object.keys(S.back)].sort()[0] || S.day;
  const span = Math.max(14, Math.round((fromKey(S.day) - fromKey(first)) / 864e5) + 1);
  const n = Math.min(span, S.sheet.days || 45);
  const days = spineDays(S, S.day, n);
  return sheet(L('Journal', 'Log'), html`
    ${span > n ? html`<button class="btn link" data-act="moreDays">${L('Voir plus ancien', 'Show older')}</button>` : ''}
    <div class="hist"><div class="hist-spine">${spineSvg(days, { rowH: 48 })}</div><ol>${days.map((d) => html`<li><button data-act="sheet" data-v="day:${d.key}" class="${d.isToday ? 'today' : ''}">
      <span class="d">${spineLabel(d)}</span><span class="w">${d.ws.length ? d.ws.map((w) => titleOf(w)).join(' + ') : L('repos', 'rest')}${d.minutes ? html`<i>${d.minutes} min</i>` : ''}</span>
      <span class="s" style="--v:${backColor(d.own)}">${d.own ?? '–'}</span></button></li>`)}</ol></div>
    <p class="note">${L('À droite, ta note du matin. Une vertèbre vide n’a pas de réponse le lendemain.', 'On the right, your morning rating. A hollow vertebra has no next-day answer.')}</p>`, 'tall');
}

function daySheet(key) {
  const ws = dayWorkouts(key), v = S.back[key];
  return sheet(fmtDayLabel(key), html`
    <h3>${L('Ton dos ce matin-là', 'Your back that morning')}</h3>
    <div class="pick">${Array.from({ length: 11 }, (_, i) => html`<button data-act="setBack" data-v="${key}|${i}" aria-pressed="${String(v === i)}" style="--v:${backColor(i)}">${i}</button>`)}</div>
    <h3>${L('Séances', 'Sessions')}</h3>
    ${ws.length ? ws.map((w) => {
      const groups = new Map();
      for (const s of w.sets || []) { const k = s.exerciseId || s.name; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
      return html`<article class="entry"><ul class="log">${entryRow(w)}</ul>
        ${groups.size ? html`<ul class="sum">${[...groups].map(([id, sets]) => { const m = move(id); return html`<li><b>${sets[0].alt ? sets[0].name : m?.name || sets[0].name || id}</b><span>${sets.map((s) => `${s.reps}${m?.timed ? ' s' : ''}${s.weight ? ` × ${fmtDec(s.weight)} kg` : ''}`).join('  ·  ')}</span></li>`; })}</ul>` : ''}
        ${w.notes ? html`<p class="note">${w.notes}</p>` : ''}
        <button class="btn link warn left" data-act="delete" data-v="${w.id}">${L('Supprimer cette séance', 'Delete this session')}</button></article>`;
    }) : html`<p class="note">${L('Jour de repos.', 'Rest day.')}</p>`}`);
}

function otherSheet() {
  const kind = S.sheet.kind || 'swim';
  const a = activities().find((x) => x.id === kind);
  const answered = S.back[S.day] != null;
  return sheet(L('Faire autre chose', 'Do something else'), html`
    ${answered && !doneToday().length ? html`<h3>${L('Une autre séance', 'A different session')}</h3>
    <div class="stack">
      <button class="btn" data-act="force" data-v="gym">${L('Muscu', 'Strength')}</button>
      ${canRow(S.settings, S.settings.place) ? html`<button class="btn" data-act="force" data-v="row">${L('Rameur', 'Rower')}</button>` : ''}
      <button class="btn" data-act="force" data-v="care">${L(`Soin du dos, ${careMinutes(S, S.day)} min`, `Back care, ${careMinutes(S, S.day)} min`)}</button>
    </div>` : answered ? html`<button class="btn" data-act="againToday">${L('Refaire une séance guidée', 'Do another guided session')}</button>` : ''}
    <h3>${L('Noter une activité déjà faite', 'Log something you already did')}</h3>
    <form data-form="add" class="form">
      <div class="chips">${activities().map((x) => html`<button type="button" data-act="addKind" data-v="${x.id}" aria-pressed="${String(x.id === kind)}">${x.name}</button>`)}</div>
      <label>${L('Durée en minutes', 'Minutes')}<input name="minutes" type="number" inputmode="numeric" min="1" max="600" value="${a.minutes}" required></label>
      <label>${L('Jour', 'Day')}<input name="day" type="date" value="${S.day}" max="${S.day}" required></label>
      ${kind === 'rower' ? html`<label>${L('Watts moyens (facultatif)', 'Average watts (optional)')}<input name="watts" type="number" inputmode="numeric" min="20" max="600"></label>` : ''}
      <button class="btn main">${L('Noter :', 'Log:')} ${a.name}</button>
    </form>`);
}

function settingsSheet() {
  const s = S.settings;
  const skipped = Object.keys(s.skip).filter((k) => s.skip[k] && move(k));
  const tog = (k, l) => html`<button class="toggle" data-act="toggle" data-v="${k}" role="switch" aria-checked="${String(!!s[k])}"><span>${l}</span><i></i></button>`;
  return sheet(L('Réglages', 'Settings'), html`
    <p class="label">${L('Langue', 'Language')}</p>${seg('lang', [['fr', 'Français'], ['en', 'English']], getLang(), L('Langue', 'Language'))}
    <p class="label">${L('J’ai un rameur', 'I have a rower')}</p>${seg('rower', [['gym', L('à la salle', 'at the gym')], ['home', L('chez moi', 'at home')], ['both', L('les deux', 'both')], ['none', L('non', 'no')]], s.rower, L('Rameur', 'Rower'))}
    <p class="label">${L('Repos entre les séries', 'Rest between sets')}</p>${seg('rest', [[45, '45 s'], [60, '60 s'], [90, '90 s']], s.restSec, L('Repos', 'Rest'))}
    ${tog('voice', L('Voix pendant la séance', 'Voice during sessions'))}${tog('sound', L('Bips', 'Beeps'))}${tog('haptics', L('Vibrations', 'Vibration'))}
    <p class="label">${L('Poids de corps', 'Body weight')}</p>
    <div class="stepper"><button class="ib" data-act="bw" data-v="-0.5" aria-label="-0,5 kg">${icon('minus')}</button><p><b>${fmtDec(S.bodyweight)}</b><span>kg</span></p><button class="ib" data-act="bw" data-v="0.5" aria-label="+0,5 kg">${icon('plus')}</button></div>
    <p class="note">${L(`Sert aux charges de départ. Repère protéines : ${fmtNum(S.bodyweight * PROTEIN_PER_KG)} g par jour.`, `Used for starting loads. Protein guide: ${fmtNum(S.bodyweight * PROTEIN_PER_KG)} g per day.`)}</p>
    ${skipped.length ? html`<p class="label">${L('Mouvements écartés', 'Excluded movements')}</p><div class="chips">${skipped.map((id) => html`<button data-act="skipMove" data-v="${id}">${move(id).name} ${icon('x')}</button>`)}</div>` : ''}
    <p class="label">${L('Mes données (sur ce téléphone uniquement)', 'My data (on this phone only)')}</p>
    <div class="stack"><button class="btn" data-act="export">${icon('download')}${L('Exporter une sauvegarde', 'Export a backup')}</button>
      <label class="btn">${icon('upload')}${L('Importer une sauvegarde', 'Import a backup')}<input type="file" accept="application/json,.json" data-input="import" hidden></label>
      <button class="btn link warn" data-act="wipe">${L('Tout effacer', 'Erase everything')}</button></div>
    <p class="note">${L('Un outil d’entraînement, pas un diagnostic. En cas de doute, demande à un médecin ou un kiné.', 'A training aid, not a diagnosis. When in doubt, ask a doctor or physio.')}</p>`);
}

export function sheetView() {
  const s = S.sheet;
  if (!s) return '';
  if (s.type === 'guide') return guideSheet(s);
  if (s.type.startsWith('day:')) return daySheet(s.type.slice(4));
  return { library: librarySheet, settings: settingsSheet, history: historySheet, other: otherSheet }[s.type]?.() || '';
}
