// ============================================================
// Écrans principaux (fonctions pures : état → HTML)
// ============================================================

import { WORKOUTS, ROWER, ROUTINES, ROWER_LEVELS, ROWER_LEVEL_CADENCE, ROWER_LEVEL_REST, AUDIT, TYPES, QUICK_ADD, PROTEIN_PER_KG } from './data.js';
import { html, raw, icon, fmtLong, fmtShort, fmtTime, fmtDayLabel, fmtNum, fmtDec, dayKey, addDays, startOfWeek } from './lib.js';
import { S, streak, weekInfo, goalProgress, doneToday, kindOf, typeOf, metaOf, titleOf, byDay } from './store.js';
import { nextTarget, fmtLoad, repsLabel, allExercises, loadTrend, buildSequence, exerciseById } from './engine.js';
import { renderMessage } from './coach.js';
import { runnerTitle } from './runners.js';
import { L, getLang } from './i18n.js';
import { guideSheet, howBtn, figureHtml, guideList, guideName, hasGuide } from './guides.js';

// ---------- Petits composants ----------

const toneVar = (tone) => `tone-${tone}`;

function sparkline(values, { w = 120, h = 36, cls = '' } = {}) {
  if (!values || values.length < 2) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => [i * step, h - 4 - ((v - min) / span) * (h - 8)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return raw(`<svg class="spark ${cls}" viewBox="-3 0 ${w + 6} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="3" fill="currentColor"/></svg>`);
}

function ring(pct, { size = 64, stroke = 7, label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, pct)));
  return html`<div class="ring" style="width:${size}px;height:${size}px">
    ${raw(`<svg viewBox="0 0 ${size} ${size}"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"/></svg>`)}
    <div class="ring-txt"><b>${label}</b>${sub ? html`<small>${sub}</small>` : ''}</div>
  </div>`;
}

const toggle = (on, act, label, hint = '') => html`
  <button class="setting" data-act="${act}" role="switch" aria-checked="${on ? 'true' : 'false'}">
    <span class="setting-txt"><b>${label}</b>${hint ? html`<small>${hint}</small>` : ''}</span>
    <span class="switch ${on ? 'on' : ''}"><i></i></span>
  </button>`;

// Bascule de langue, présente en haut de chaque onglet
export const langSwitch = () => html`<div class="lang-switch" role="group" aria-label="Language / Langue">
  ${[['fr', 'FR'], ['en', 'EN']].map(([v, l]) => html`<button class="${getLang() === v ? 'active' : ''}" data-act="lang" data-v="${v}" aria-pressed="${getLang() === v}">${l}</button>`)}
</div>`;

const header = (title, eyebrow = '', right = '') => html`
  <header class="top">
    <div>${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}<h1 class="title">${title}</h1></div>
    <div class="top-right">${langSwitch()}${right}</div>
  </header>`;

function entryMeta(w) {
  const bits = [];
  if (w.durationMin) bits.push(`${w.durationMin} min`);
  if (w.volume) bits.push(`${fmtNum(w.volume)} ${L('kg soulevés', 'kg lifted')}`);
  else if (w.sets && w.sets.length) bits.push(`${w.sets.length} ${L('séries', 'sets')}`);
  if (w.watts) bits.push(`${w.watts} W`);
  if (w.cadence) bits.push(`${w.cadence} ${L('s/m', 'spm')}`);
  if (w.distance) bits.push(`${w.distance} ${w.distUnit || (typeOf(w) === 'SWIM' ? 'm' : 'km')}`);
  return bits.join(' · ');
}

export function entryRow(w) {
  const m = metaOf(w);
  return html`<button class="row ${toneVar(m.tone)}" data-act="entry" data-v="${w.id}">
    <span class="row-ic">${icon(m.icon)}</span>
    <span class="row-main"><b>${titleOf(w)}</b><span>${entryMeta(w) || w.notes || m.label}</span></span>
    <span class="row-side">${fmtTime(w.date)}</span>
  </button>`;
}

// ---------- Aujourd'hui ----------

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return L('Bonne nuit', 'Good night');
  if (h < 12) return L('Bonjour', 'Good morning');
  if (h < 18) return L('Bonjour', 'Good afternoon');
  return L('Bonsoir', 'Good evening');
}

function weekCard() {
  const week = weekInfo();
  const goals = goalProgress();
  return html`<section class="card week-card">
    <div class="week">
      ${week.map((d) => html`<div class="wd ${d.isToday ? 'today' : ''} ${d.items.length ? 'has' : ''} ${d.isFuture ? 'future' : ''}">
        <span class="wd-l">${d.label}</span>
        <span class="wd-n">${d.items.length ? icon('check') : d.num}</span>
        <span class="wd-dots">${d.tones.slice(0, 3).map((t) => html`<i class="${toneVar(t)}"></i>`)}</span>
      </div>`)}
    </div>
    <div class="goals">
      ${goals.map((g) => html`<div class="goal ${toneVar(g.tone)} ${g.done >= g.target ? 'met' : ''}">
        <div class="goal-top"><span>${g.label}</span><b>${g.done}<small>/${g.target}</small></b></div>
        <div class="bar"><i style="width:${Math.min(100, (g.done / g.target) * 100)}%"></i></div>
      </div>`)}
    </div>
  </section>`;
}

const checkinOptions = () => ({
  good: { label: L('Solide', 'Solid'), hint: L('Feu vert : séance normale', 'Green light: normal session') },
  medium: { label: L('Tendu', 'Tight'), hint: L('Charges maintenues, tempo lent', 'Same loads, slow tempo') },
  pain: { label: L('Douleur', 'Pain'), hint: L('Pas de charge aujourd’hui', 'No loading today') }
});

function checkinCard() {
  const st = S.checkin.status;
  const CHECKIN = checkinOptions();
  return html`<section class="card checkin ${st ? 'st-' + st : 'unset'}">
    <div class="card-head">
      <h3>${L('Comment va ton dos ?', 'How’s your back?')}</h3>
      <span class="muted">${st ? CHECKIN[st].hint : L('Un tap pour adapter la séance', 'One tap to adapt the session')}</span>
    </div>
    <div class="seg seg-3" role="radiogroup" aria-label="${L('État du dos', 'Back status')}">
      ${Object.entries(CHECKIN).map(([k, v]) => html`<button class="seg-btn st-${k} ${st === k ? 'active' : ''}" role="radio" aria-checked="${st === k}" data-act="checkin" data-v="${k}">
        <i class="st-dot"></i>${v.label}</button>`)}
    </div>
  </section>`;
}

// Carte « première séance » : explique le déroulé tant qu'aucune muscu n'a été faite
function firstTimeCard() {
  if (S.settings.introDone || S.workouts.some((w) => typeOf(w) === 'WORK_GYM')) return '';
  const steps = [
    [icon('briefcase'), L('Échauffe-toi 3 min', 'Warm up for 3 min'), L('Lance le « Sas bureau » : 3 étirements guidés.', 'Start the “Desk decompression”: 3 guided stretches.')],
    [icon('info'), L('Regarde le mouvement', 'Watch the movement'), L('Chaque exercice a un bouton « Comment faire ? » avec une animation.', 'Every exercise has a “How to do it?” button with an animation.')],
    [icon('swap'), L('Supersets : A puis B', 'Supersets: A then B'), L('Fais l’exercice A, 20 s de pause, puis B, puis repos. 3 tours.', 'Do exercise A, 20 s break, then B, then rest. 3 rounds.')],
    [icon('check'), L('Dis comment c’était', 'Say how it felt'), L('Après chaque série : Facile, Parfait ou Dur. L’app ajuste la charge.', 'After each set: Easy, Just right or Hard. The app adjusts the load.')]
  ];
  return html`<section class="card intro">
    <div class="card-head">
      <h3>${icon('spark')} ${L('Ta première séance', 'Your first session')}</h3>
      <button class="icon-btn" data-act="introDone" aria-label="${L('Masquer', 'Hide')}">${icon('x')}</button>
    </div>
    <ol class="intro-steps">
      ${steps.map(([ic, t, d], i) => html`<li><span class="intro-n">${i + 1}</span><span><b>${t}</b><small>${d}</small></span></li>`)}
    </ol>
    <button class="btn btn-soft block" data-act="guide" data-v="${guideList(S.nextGym)[0]}|${S.nextGym}">${icon('play')} ${L(`Voir les exercices de ${WORKOUTS[S.nextGym].title}`, `Preview the ${WORKOUTS[S.nextGym].title} exercises`)}</button>
  </section>`;
}

function gymHero() {
  const w = WORKOUTS[S.nextGym];
  const other = S.nextGym === 'A' ? 'B' : 'A';
  const exs = w.pairs.flatMap((p) => p.exercises);
  const medium = S.checkin.status === 'medium';
  const done = doneToday('gym');
  return html`<section class="hero tone-gym">
    <div class="hero-top">
      <span class="eyebrow">${done ? L('Prochaine séance · demain ou plus tard', 'Next session · tomorrow or later') : L('Prochaine séance', 'Next session')}</span>
      <button class="link" data-act="swapGym">${icon('swap')} ${L('Passer à', 'Switch to')} ${other}</button>
    </div>
    <h2 class="hero-title">${w.title}</h2>
    <p class="hero-sub">${w.subtitle} · ${w.minutes} min</p>
    ${done ? html`<p class="note ok">${icon('check')} ${L('Muscu déjà faite aujourd’hui. Récupère : le muscle se construit au repos.', 'Gym already done today. Recover: muscle is built while resting.')}</p>` : ''}
    ${medium && !done ? html`<p class="note warn">${icon('info')} ${L('Dos tendu : on garde les charges, tempo lent et amplitude contrôlée.', 'Tight back: same loads, slow tempo and controlled range.')}</p>` : ''}
    <ol class="ex-list">
      ${exs.map((ex) => {
        const t = nextTarget(ex, S.lifts, S.checkin.status, S.bodyweight);
        return html`<li>
          <button class="ex-name ex-link" data-act="guide" data-v="${ex.id}|${w.id}">${icon('info')}<span>${ex.name}</span></button>
          <span class="ex-target">${ex.sets}×${t.reps}${ex.timed ? ' s' : ''} · ${fmtLoad(ex, t.weight)}${t.status === 'bump' ? html` <em class="up">↑</em>` : ''}</span>
        </li>`;
      })}
    </ol>
    <p class="hint">${icon('info')} ${L('Touche un exercice pour voir comment le faire.', 'Tap an exercise to see how to do it.')}</p>
    <div class="hero-actions">
      <button class="btn btn-primary btn-lg block" data-act="start" data-v="gym">${icon('play')} ${done ? L('Refaire une séance', 'Do another session') : L('Commencer la séance', 'Start the session')}</button>
      <div class="btn-row">
        <button class="btn btn-soft" data-act="start" data-v="gym-short">${icon('bolt')} ${L('Express 20 min', 'Express 20 min')}</button>
        <button class="btn btn-soft" data-act="quick" data-v="gym">${icon('check')} ${L('Déjà faite', 'Already done')}</button>
      </div>
    </div>
  </section>`;
}

function reliefHero() {
  const r = ROUTINES.relief;
  return html`<section class="hero tone-desk">
    <div class="hero-top"><span class="eyebrow">${L('Protocole du jour · dos sensible', 'Today’s protocol · sensitive back')}</span></div>
    <h2 class="hero-title">${r.title}</h2>
    <p class="hero-sub">${r.subtitle}</p>
    <p class="note warn">${icon('shield')} ${L('Pas de charges aujourd’hui. Priorité à la décompression discale et au relâchement des psoas. Si la douleur irradie dans la jambe ou persiste, consulte.', 'No loading today. Focus on decompressing the spine and relaxing the hip flexors. If pain spreads down your leg or persists, see a professional.')}</p>
    <ol class="ex-list">${r.steps.map((s) => html`<li><button class="ex-name ex-link" data-act="guide" data-v="${s.id}|relief">${icon('info')}<span>${s.name}</span></button><span class="ex-target">${s.dose}</span></li>`)}</ol>
    <div class="hero-actions">
      <button class="btn btn-primary btn-lg block" data-act="start" data-v="relief">${icon('play')} ${L('Lancer la décompression', 'Start decompression')}</button>
    </div>
  </section>`;
}

function ritualRow(kind, title, sub, tone, ic, startKey) {
  const done = doneToday(kind);
  return html`<div class="row ${toneVar(tone)} ${done ? 'is-done' : ''}">
    <span class="row-ic">${done ? icon('check') : icon(ic)}</span>
    <span class="row-main"><b>${title}</b><span>${done ? L('Fait aujourd’hui', 'Done today') : sub}</span></span>
    <span class="row-act">
      <button class="icon-btn" data-act="guide" data-v="${guideList(startKey)[0]}|${startKey}" aria-label="${L('Comment faire', 'How to do it')}">${icon('info')}</button>
      ${done ? '' : html`<button class="icon-btn" data-act="quick" data-v="${kind}" aria-label="${L('Marquer comme fait', 'Mark as done')}">${icon('check')}</button>`}
      <button class="icon-btn solid" data-act="start" data-v="${startKey}" aria-label="${L('Lancer', 'Start')}">${icon('play')}</button>
    </span>
  </div>`;
}

function resumeBanner() {
  const r = S.runner;
  if (!r || !r.hidden) return '';
  const sub = r.kind === 'gym'
    ? L(`${r.done.length} / ${buildSequence(r.workoutId, r.short).length} séries — touche pour reprendre`, `${r.done.length} / ${buildSequence(r.workoutId, r.short).length} sets — tap to resume`)
    : L('Touche pour reprendre', 'Tap to resume');
  return html`<button class="banner" data-act="resume">
    <span class="banner-ic">${icon('play')}</span>
    <span><b>${L('Séance en cours', 'Session in progress')} · ${runnerTitle(r)}</b><small>${sub}</small></span>
    ${icon('right')}
  </button>`;
}

export function todayView() {
  const st = streak();
  const pain = S.checkin.status === 'pain';
  return html`
    ${header(greeting(), fmtLong(), html`<div class="streak ${st ? 'on' : ''}" title="${L('Jours d’activité consécutifs', 'Active days in a row')}">${icon('flame')}<b>${st}</b><span>${L('j', 'd')}</span></div>`)}
    ${resumeBanner()}
    ${firstTimeCard()}
    ${weekCard()}
    ${checkinCard()}
    ${pain ? reliefHero() : gymHero()}
    <h2 class="section-title">${L('Rituels du jour', 'Daily rituals')}</h2>
    <div class="stack">
      ${ritualRow('floor', ROUTINES.floor.title, ROUTINES.floor.subtitle, 'core', 'shield', 'floor')}
      ${pain ? '' : ritualRow('rower', L('Finisher rameur 10×1′', 'Rower finisher 10×1′'), `${ROWER.targetWatts} · ${ROWER.targetSpm} · damper 3–4`, 'row', 'waves', 'rower')}
      ${ritualRow('desk', ROUTINES.desk.title, ROUTINES.desk.subtitle, 'desk', 'briefcase', 'desk')}
    </div>
    <button class="btn btn-dashed block mt" data-act="sheet" data-v="add">${icon('plus')} ${L('Ajouter une activité', 'Add an activity')}</button>
  `;
}

// ---------- Programme ----------

function acc(key, head, body, cls = '') {
  const open = !!S.open[key];
  return html`<div class="acc ${open ? 'open' : ''} ${cls}">
    <button class="acc-head" data-act="toggle" data-v="${key}" aria-expanded="${open}">${head}<span class="acc-chev">${icon('down')}</span></button>
    ${open ? html`<div class="acc-body">${body}</div>` : ''}
  </div>`;
}

function workoutCard(w) {
  const isNext = S.nextGym === w.id;
  const body = html`
    <p class="rule">${icon('shield')} ${w.rule}</p>
    ${w.pairs.map((p) => html`<div class="pair">
      <h4>${p.name}${p.accessory ? html` <span class="tag">${L('sauté en express', 'skipped in express')}</span>` : ''}</h4>
      ${p.exercises.map((ex) => {
        const t = nextTarget(ex, S.lifts, S.checkin.status, S.bodyweight);
        return html`<div class="ex">
          <div class="ex-head"><b>${ex.name}</b><span>${ex.sets} × ${ex.repRange[0]}${ex.repRange[1] !== ex.repRange[0] ? '–' + ex.repRange[1] : ''} ${repsLabel(ex)}</span></div>
          <p>${ex.cue}</p>
          <div class="ex-meta">
            <span>${icon('dumbbell')} ${ex.equipment}</span>
            <span class="tgt">${L('Prochaine cible', 'Next target')} : ${t.reps}${ex.timed ? ' s' : ''} @ ${fmtLoad(ex, t.weight)}</span>
            ${ex.alternative ? html`<span>${icon('swap')} ${L('Alternative', 'Alternative')} : ${ex.alternative}</span>` : ''}
          </div>
          ${howBtn(ex.id, w.id, L('Comment faire ?', 'How to do it?'))}
        </div>`;
      })}
    </div>`)}
    <button class="btn btn-primary block" data-act="start" data-v="gym-${w.id}">${icon('play')} ${L('Lancer', 'Start')} ${w.title}</button>`;
  return acc(`w${w.id}`, html`<span class="acc-ic tone-gym">${icon('dumbbell')}</span>
    <span class="acc-title"><b>${w.title}${isNext ? html` <span class="tag tag-accent">${L('prochaine', 'next')}</span>` : ''}</b><small>${w.subtitle} · ${w.minutes} min</small></span>`, body, 'tone-gym');
}

function routineCard(r, ic, tone) {
  const body = html`
    ${r.steps.map((s, i) => html`<div class="ex">
      <div class="ex-head"><b>${i + 1}. ${s.name}</b><span>${s.dose}</span></div>
      <p>${s.cue}</p>
      ${howBtn(s.id, r.id, L('Comment faire ?', 'How to do it?'))}
    </div>`)}
    <button class="btn btn-primary block" data-act="start" data-v="${r.id}">${icon('play')} ${L('Lancer', 'Start')}</button>`;
  return acc(r.id, html`<span class="acc-ic ${toneVar(tone)}">${icon(ic)}</span>
    <span class="acc-title"><b>${r.title}</b><small>${r.subtitle}</small></span>`, body, toneVar(tone));
}

function rowerCard() {
  const body = html`
    <div class="kv">
      <div><small>${L('Puissance', 'Power')}</small><b>${ROWER.targetWatts}</b></div>
      <div><small>${L('Cadence', 'Stroke rate')}</small><b>${ROWER.targetSpm}</b></div>
      <div><small>Damper</small><b>${ROWER.damper}</b></div>
    </div>
    <ul class="bullets">${ROWER.cues.map((c) => html`<li>${c}</li>`)}</ul>
    ${howBtn('rower', 'rower', L('Technique de rame', 'Rowing technique'))}
    <button class="btn btn-primary block" data-act="start" data-v="rower">${icon('play')} ${L('Lancer les intervalles', 'Start the intervals')}</button>`;
  return acc('rower', html`<span class="acc-ic tone-row">${icon('waves')}</span>
    <span class="acc-title"><b>${ROWER.title}</b><small>${ROWER.subtitle} · ~${ROWER.minutes} min</small></span>`, body, 'tone-row');
}

function levelsCard() {
  const cur = S.settings.rowerLevel;
  const body = html`
    <p class="muted small">${L(`Travail à basse cadence (${ROWER_LEVEL_CADENCE}), repos ${ROWER_LEVEL_REST}. Passe au palier suivant quand le SPI cible est tenu sur toute la séance. Touche un palier pour le définir comme actuel.`, `Work at a low stroke rate (${ROWER_LEVEL_CADENCE}), ${ROWER_LEVEL_REST} rest. Move up a level when you hold the target SPI for the whole session. Tap a level to set it as current.`)}</p>
    <div class="levels">
      ${ROWER_LEVELS.map((l) => html`<button class="level ${l.level === cur ? 'current' : ''} ${l.level < cur ? 'past' : ''}" data-act="setLevel" data-v="${l.level}">
        <span class="lv-n">${l.level}</span>
        <span class="lv-main"><b>${l.watts}</b><small>${l.format}</small></span>
        <span class="lv-spi">SPI ≥ ${l.spi}</span>
      </button>`)}
    </div>`;
  return acc('levels', html`<span class="acc-ic tone-row">${icon('chart')}</span>
    <span class="acc-title"><b>${L('Feuille de route 24 mois', '24-month roadmap')}</b><small>${L(`12 paliers rameur · actuel : palier ${cur}`, `12 rower levels · current: level ${cur}`)}</small></span>`, body, 'tone-row');
}

// Bibliothèque visuelle : tous les exercices, une vignette animée chacun
function libraryCard() {
  const groups = [
    [WORKOUTS.A.title, 'A', 'gym'],
    [WORKOUTS.B.title, 'B', 'gym'],
    [L('Rameur', 'Rower'), 'rower', 'row'],
    [ROUTINES.desk.title, 'desk', 'desk'],
    [ROUTINES.floor.title, 'floor', 'core']
  ];
  return html`<section class="card library">
    <div class="card-head"><h3>${icon('play')} ${L('Guide des exercices', 'Exercise guide')}</h3><span class="muted small">${L('touche pour apprendre', 'tap to learn')}</span></div>
    <p class="muted small">${L('Chaque exercice en animation, avec la mise en place, le mouvement pas à pas et les erreurs à éviter.', 'Every exercise animated, with set-up, step-by-step movement and mistakes to avoid.')}</p>
    ${groups.map(([title, key, tone]) => html`<div class="lib-group">
      <h4 class="${toneVar(tone)}">${title}</h4>
      <div class="lib-grid">
        ${guideList(key).filter(hasGuide).map((id) => html`<button class="lib-item ${toneVar(tone)}" data-act="guide" data-v="${id}|${key}">
          ${figureHtml(id, { compact: true })}
          <span>${guideName(id)}</span>
        </button>`)}
      </div>
    </div>`)}
  </section>`;
}

export function planView() {
  const days = L('LMMJVSD', 'MTWTFSS').split('');
  const plan = [['gym', 'A'], ['row', ''], ['gym', 'B'], ['swim', ''], ['gym', 'A'], ['hike', ''], ['rest', '']];
  return html`
    ${header(L('Programme', 'Program'), L('Spine-First · 3 × 35 min / semaine', 'Spine-First · 3 × 35 min / week'))}
    <section class="card plan-week">
      <h3>${L('Semaine type', 'Typical week')}</h3>
      <div class="pw-grid">
        ${plan.map(([t, l], i) => html`
          <div class="pw ${toneVar(t)}"><span>${days[i]}</span><i>${t === 'rest' ? '–' : l || icon(TYPES[{ gym: 'WORK_GYM', row: 'CONCEPT2', swim: 'SWIM', hike: 'HIKE' }[t]].icon)}</i></div>`)}
      </div>
      <p class="muted small">${raw(L('Alternance <b>A-B-A</b> puis <b>B-A-B</b> la semaine suivante. Finisher rameur 2×/semaine, routine sol chaque soir. L’app retient automatiquement la prochaine séance.', 'Alternate <b>A-B-A</b>, then <b>B-A-B</b> the following week. Rower finisher 2×/week, floor routine every evening. The app remembers your next session automatically.'))}</p>
    </section>
    ${libraryCard()}
    <h2 class="section-title">${L('Musculation', 'Strength')}</h2>
    <div class="stack">${workoutCard(WORKOUTS.A)}${workoutCard(WORKOUTS.B)}</div>
    <h2 class="section-title">${L('Cardio & dos', 'Cardio & back')}</h2>
    <div class="stack">
      ${rowerCard()}
      ${levelsCard()}
      ${routineCard(ROUTINES.floor, 'shield', 'core')}
      ${routineCard(ROUTINES.desk, 'briefcase', 'desk')}
    </div>
    <h2 class="section-title">${L('Pourquoi ce programme', 'Why this program')}</h2>
    <div class="stack">
      ${AUDIT.map((a, i) => acc(`audit${i}`, html`<span class="acc-title"><b>${a.title}</b></span>`, html`<p class="prose">${a.text}</p>`, 'plain'))}
    </div>
  `;
}

// ---------- Progrès ----------

function weeksChart() {
  const tones = ['gym', 'row', 'core', 'swim', 'hike', 'other'];
  const days = byDay();
  const weeks = [];
  for (let i = 7; i >= 0; i--) {
    const mon = startOfWeek(addDays(new Date(), -7 * i));
    const counts = Object.fromEntries(tones.map((t) => [t, 0]));
    for (let d = 0; d < 7; d++) {
      (days.get(dayKey(addDays(mon, d))) || []).forEach((w) => { counts[metaOf(w).tone]++; });
    }
    weeks.push({ mon, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), current: i === 0 });
  }
  const max = Math.max(6, ...weeks.map((w) => w.total));
  return html`<div class="wchart">
    ${weeks.map((w) => html`<div class="wcol ${w.current ? 'current' : ''}">
      <span class="wval">${w.total || ''}</span>
      <div class="wbar">${tones.filter((t) => w.counts[t]).map((t) => html`<i class="${toneVar(t)}" style="height:${(w.counts[t] / max) * 100}%"></i>`)}</div>
      <span class="wlab">${w.current ? L('Cette sem.', 'This wk') : fmtShort(w.mon).replace('.', '')}</span>
    </div>`)}
  </div>
  <div class="legend">${[['gym', 'WORK_GYM'], ['row', 'CONCEPT2'], ['core', 'CORE_SHIELD'], ['swim', 'SWIM'], ['hike', 'HIKE']].map(([t, k]) => html`<span class="${toneVar(t)}"><i></i>${TYPES[k].label}</span>`)}</div>`;
}

function liftsCard() {
  return html`<div class="lifts">
    ${allExercises().map((ex) => {
      const trend = loadTrend(ex.id, S.lifts);
      const t = nextTarget(ex, S.lifts, S.checkin.status, S.bodyweight);
      const last = trend[trend.length - 1];
      const values = ex.increment ? trend.map((p) => p.weight) : trend.map((p) => p.reps);
      return html`<div class="lift">
        <div class="lift-main">
          <b>${ex.name}</b>
          <small>${last ? `${L('Dernière', 'Last')} : ${fmtLoad(ex, last.weight)} × ${last.reps}${ex.timed ? ' s' : ''}` : L('Pas encore réalisée', 'Not done yet')} · <span class="tgt">${L('Cible', 'Target')} : ${fmtLoad(ex, t.weight)} × ${t.reps}${ex.timed ? ' s' : ''}</span></small>
        </div>
        <div class="lift-spark tone-gym">${sparkline(values, { w: 80, h: 30 }) || html`<span class="muted small">—</span>`}</div>
      </div>`;
    })}
  </div>`;
}

function rowerStats() {
  const rows = S.workouts.filter((w) => typeOf(w) === 'CONCEPT2' && Number(w.watts));
  const recent = rows.slice(0, 12).reverse();
  const last = rows[0];
  const lv = ROWER_LEVELS.find((l) => l.level === S.settings.rowerLevel) || ROWER_LEVELS[0];
  return html`<section class="card">
    <div class="card-head"><h3>${icon('waves')} ${L('Rameur', 'Rower')}</h3><button class="link" data-act="gotoLevels">${L('Palier', 'Level')} ${lv.level} · ${lv.watts}</button></div>
    <div class="stat-row">
      <div class="stat"><small>${L('Dernière puissance', 'Last power')}</small><b>${last ? `${last.watts} W` : '—'}</b></div>
      <div class="stat"><small>${L('Dernier SPI', 'Last SPI')}</small><b>${last && last.spi ? last.spi : '—'}</b></div>
      <div class="stat tone-row">${sparkline(recent.map((r) => Number(r.watts)), { w: 90, h: 36 }) || html`<small class="muted">${L('Courbe après 2 séances', 'Chart after 2 sessions')}</small>`}</div>
    </div>
    <p class="muted small">${L(`SPI = watts ÷ cadence. Objectif du palier : ≥ ${lv.spi}.`, `SPI = watts ÷ stroke rate. Level target: ≥ ${lv.spi}.`)}</p>
  </section>`;
}

function weightCard() {
  const log = [...S.weightLog].sort((a, b) => (a.date < b.date ? -1 : 1));
  const loggedToday = log.some((e) => e.date === dayKey());
  const first = log[0];
  const delta = first ? (S.bodyweight - first.kg) : 0;
  return html`<section class="card">
    <div class="card-head"><h3>${icon('scale')} ${L('Poids & protéines', 'Weight & protein')}</h3>${first && log.length > 1 ? html`<span class="muted small">${delta > 0 ? '+' : ''}${fmtDec(delta, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg ${L('depuis le', 'since')} ${fmtShort(first.date)}</span>` : ''}</div>
    <div class="weight">
      <div class="stepper sm">
        <button data-act="bw" data-v="-0.5" aria-label="${L('Moins 0,5 kg', 'Minus 0.5 kg')}">${icon('minus')}</button>
        <div class="stepper-val"><b>${fmtDec(S.bodyweight)}</b><small>kg</small></div>
        <button data-act="bw" data-v="0.5" aria-label="${L('Plus 0,5 kg', 'Plus 0.5 kg')}">${icon('plus')}</button>
      </div>
      <div class="tone-core weight-spark">${sparkline(log.slice(-20).map((e) => e.kg), { w: 110, h: 40 })}</div>
    </div>
    <button class="btn btn-soft block" data-act="logWeight">${icon('check')} ${loggedToday ? L('Mettre à jour la pesée du jour', 'Update today’s weigh-in') : L('Enregistrer la pesée du jour', 'Log today’s weigh-in')}</button>
    <div class="kv mt">
      <div><small>${L('Protéines / jour', 'Protein / day')}</small><b>${Math.round(S.bodyweight * PROTEIN_PER_KG)} g</b></div>
      <div><small>${L('Ratio', 'Ratio')}</small><b>${fmtDec(PROTEIN_PER_KG)} g/kg</b></div>
      <div><small>${L('Déficit cible', 'Target deficit')}</small><b>${L('−300 à −500 kcal', '−300 to −500 kcal')}</b></div>
    </div>
  </section>`;
}

function journal() {
  if (!S.workouts.length) {
    return html`<div class="empty">${icon('leaf')}<p>${L('Aucune séance pour l’instant.', 'No workouts yet.')}<br>${L('Lance ta première depuis l’onglet Aujourd’hui.', 'Start your first one from the Today tab.')}</p></div>`;
  }
  const shown = S.workouts.slice(0, S.historyLimit);
  const groups = byDay(shown);
  return html`
    ${[...groups.entries()].map(([k, items]) => html`<div class="day-group">
      <h4>${fmtDayLabel(k)}</h4>
      <div class="stack tight">${items.map(entryRow)}</div>
    </div>`)}
    ${S.workouts.length > S.historyLimit ? html`<button class="btn btn-soft block" data-act="more">${L('Afficher plus', 'Show more')} (${S.workouts.length - S.historyLimit})</button>` : ''}`;
}

export function progressView() {
  const goals = goalProgress();
  const since = addDays(new Date(), -30);
  const last30 = S.workouts.filter((w) => new Date(w.date) >= since);
  const minutes = last30.reduce((a, w) => a + (Number(w.durationMin) || 0), 0);
  const volume = last30.reduce((a, w) => a + (Number(w.volume) || (w.sets || []).reduce((v, x) => v + (Number(x.weight) || 0) * (Number(x.reps) || 0), 0)), 0);
  return html`
    ${header(L('Progrès', 'Progress'), L('Cette semaine & 30 derniers jours', 'This week & last 30 days'))}
    <section class="card">
      <div class="rings">
        ${goals.map((g) => html`<div class="ring-item ${toneVar(g.tone)}">
          ${ring(g.done / g.target, { label: `${g.done}`, sub: `/${g.target}` })}
          <span>${g.label}</span>
        </div>`)}
      </div>
    </section>
    <div class="tiles">
      <div class="tile"><small>${L('Séances · 30 j', 'Workouts · 30 d')}</small><b>${last30.length}</b></div>
      <div class="tile"><small>${L('Minutes · 30 j', 'Minutes · 30 d')}</small><b>${fmtNum(minutes)}</b></div>
      <div class="tile"><small>${L('Série en cours', 'Current streak')}</small><b>${streak()} <span>${L('j', 'd')}</span></b></div>
      <div class="tile"><small>${L('Volume · 30 j', 'Volume · 30 d')}</small><b>${fmtDec(volume / 1000, { maximumFractionDigits: 1 })} <span>t</span></b></div>
    </div>
    <section class="card">
      <div class="card-head"><h3>${icon('chart')} ${L('8 dernières semaines', 'Last 8 weeks')}</h3></div>
      ${weeksChart()}
    </section>
    <section class="card">
      <div class="card-head"><h3>${icon('dumbbell')} ${L('Charges', 'Loads')}</h3><span class="muted small">${L('double progression', 'double progression')}</span></div>
      ${liftsCard()}
    </section>
    ${rowerStats()}
    ${weightCard()}
    <h2 class="section-title">${L('Journal', 'Log')} <span class="count">${S.workouts.length}</span></h2>
    ${journal()}
  `;
}

// ---------- Profil ----------

export function profileView() {
  const s = S.settings;
  return html`
    ${header(L('Profil', 'Profile'), L('Réglages, coach & données', 'Settings, coach & data'))}
    <button class="card coach-card" data-act="sheet" data-v="chat">
      <span class="coach-ic">${icon('chat')}</span>
      <span><b>${L('Coach IA biomécanique', 'AI biomechanics coach')}</b><small>${s.geminiKey ? L('Pose une question sur ta posture, une douleur, ta charge…', 'Ask about your posture, a pain, your loads…') : L('Ajoute une clé API Gemini pour l’activer', 'Add a Gemini API key to enable it')}</small></span>
      ${icon('right')}
    </button>

    <h2 class="section-title">${L('Langue', 'Language')}</h2>
    <section class="card">
      <div class="seg seg-2">${[['fr', 'Français'], ['en', 'English']].map(([v, l]) => html`<button class="seg-btn ${getLang() === v ? 'active' : ''}" data-act="lang" data-v="${v}">${l}</button>`)}</div>
    </section>

    <h2 class="section-title">${L('Corps', 'Body')}</h2>
    <section class="card">
      <div class="setting static">
        <span class="setting-txt"><b>${L('Poids de corps', 'Bodyweight')}</b><small>${L('Sert aux charges de départ et à la cible protéines', 'Used for starting loads and the protein target')}</small></span>
        <div class="stepper xs">
          <button data-act="bw" data-v="-0.5" aria-label="${L('Moins', 'Less')}">${icon('minus')}</button>
          <div class="stepper-val"><b>${fmtDec(S.bodyweight)}</b><small>kg</small></div>
          <button data-act="bw" data-v="0.5" aria-label="${L('Plus', 'More')}">${icon('plus')}</button>
        </div>
      </div>
    </section>

    <h2 class="section-title">${L('Séances', 'Workouts')}</h2>
    <section class="card">
      <div class="setting static col">
        <span class="setting-txt"><b>${L('Repos entre les tours', 'Rest between rounds')}</b><small>${L('Entre deux exercices d’un superset : 20 s d’enchaînement', 'Between the two exercises of a superset: 20 s switch')}</small></span>
        <div class="seg seg-4">${[30, 45, 60, 90].map((v) => html`<button class="seg-btn ${s.restSec === v ? 'active' : ''}" data-act="rest" data-v="${v}">${v} s</button>`)}</div>
      </div>
      ${toggle(s.sound, 'tSound', L('Sons', 'Sounds'), L('Bips de fin de repos et de phase', 'Beeps at the end of rests and phases'))}
      ${toggle(s.haptics, 'tHaptics', L('Vibrations', 'Vibrations'), L('Retour haptique (Android)', 'Haptic feedback (Android)'))}
      ${toggle(s.voice, 'tVoice', L('Annonces vocales', 'Voice announcements'), L('Le coach lit les cibles à voix haute', 'The coach reads targets out loud'))}
      ${s.introDone ? html`<button class="setting" data-act="introShow"><span class="setting-txt"><b>${L('Revoir le guide « première séance »', 'Show the “first session” guide again')}</b></span>${icon('right')}</button>` : ''}
    </section>

    <h2 class="section-title">${L('Apparence', 'Appearance')}</h2>
    <section class="card">
      <div class="seg seg-3">${[['auto', 'Auto'], ['light', L('Clair', 'Light')], ['dark', L('Sombre', 'Dark')]].map(([v, l]) => html`<button class="seg-btn ${s.theme === v ? 'active' : ''}" data-act="theme" data-v="${v}">${l}</button>`)}</div>
    </section>

    <h2 class="section-title">${L('Coach IA', 'AI coach')}</h2>
    <section class="card">
      <form data-form="ai" class="form">
        <label class="field"><span>${L('Clé API Gemini', 'Gemini API key')}</span>
          <input type="password" name="key" value="${s.geminiKey}" placeholder="AIza…" autocomplete="off" spellcheck="false"></label>
        <label class="field"><span>${L('Modèle', 'Model')}</span>
          <input type="text" name="model" value="${s.geminiModel}" placeholder="gemini-2.5-flash" autocomplete="off" spellcheck="false"></label>
        <p class="muted small">${L('La clé reste sur ce téléphone et n’est envoyée qu’à l’API Google lorsque tu écris au coach. Clé gratuite sur aistudio.google.com.', 'The key stays on this phone and is only sent to Google’s API when you message the coach. Free key at aistudio.google.com.')}</p>
        <button class="btn btn-soft block" type="submit">${L('Enregistrer', 'Save')}</button>
      </form>
    </section>

    <h2 class="section-title">${L('Données', 'Data')}</h2>
    <section class="card">
      <div class="btn-row">
        <button class="btn btn-soft" data-act="export">${icon('download')} ${L('Exporter', 'Export')}</button>
        <label class="btn btn-soft">${icon('upload')} ${L('Importer', 'Import')}<input type="file" accept="application/json,.json" data-input="import" hidden></label>
      </div>
      <p class="muted small mt">${L(`${S.workouts.length} séances · tout est stocké localement sur cet appareil, l’app fonctionne hors-ligne.`, `${S.workouts.length} workouts · everything is stored locally on this device, the app works offline.`)}</p>
      <button class="btn btn-danger-ghost block mt" data-act="wipe">${icon('trash')} ${L('Tout effacer', 'Erase everything')}</button>
    </section>
    <p class="foot">Health OS · v12</p>
  `;
}

// ---------- Barre d'onglets ----------

export function tabbar() {
  const tabs = [['today', L('Aujourd’hui', 'Today'), 'sun'], ['plan', L('Programme', 'Program'), 'list'], ['progress', L('Progrès', 'Progress'), 'chart'], ['profile', L('Profil', 'Profile'), 'user']];
  return html`<nav class="tabbar" aria-label="Navigation">
    ${tabs.map(([id, label, ic]) => html`<button class="tab ${S.tab === id ? 'active' : ''}" data-act="tab" data-v="${id}" aria-current="${S.tab === id ? 'page' : 'false'}">${icon(ic)}<span>${label}</span></button>`)}
  </nav>`;
}

// ---------- Feuilles (bottom sheets) ----------

function addSheet(sheet) {
  const opt = QUICK_ADD.find((q) => q.kind === sheet.kind) || QUICK_ADD[0];
  return html`<div class="sheet-head"><h3>${L('Ajouter une activité', 'Add an activity')}</h3><button class="icon-btn" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></div>
    <div class="chips">
      ${QUICK_ADD.map((q) => html`<button class="chip ${toneVar(q.tone)} ${q.kind === opt.kind ? 'active' : ''}" data-act="addKind" data-v="${q.kind}">${icon(q.icon)}${q.label}</button>`)}
    </div>
    <form data-form="add" class="form">
      <input type="hidden" name="kind" value="${opt.kind}">
      <div class="field-row">
        <label class="field"><span>${L('Durée (min)', 'Duration (min)')}</span><input type="number" inputmode="numeric" name="minutes" min="1" max="600" value="${opt.minutes}"></label>
        ${opt.distance != null ? html`<label class="field"><span>Distance (${opt.distUnit})</span><input type="number" inputmode="decimal" step="any" name="distance" min="0" value="${opt.distance}"><input type="hidden" name="distUnit" value="${opt.distUnit}"></label>` : ''}
        ${opt.watts != null ? html`<label class="field"><span>${L('Watts moy.', 'Avg watts')}</span><input type="number" inputmode="numeric" name="watts" min="0" value="${opt.watts}"></label>
          <label class="field"><span>${L('Cadence', 'Stroke rate')}</span><input type="number" inputmode="numeric" name="spm" min="0" value="${opt.spm}"></label>` : ''}
      </div>
      <div class="field-row">
        <label class="field"><span>Date</span><input type="date" name="day" value="${dayKey()}" max="${dayKey()}"></label>
      </div>
      <label class="field"><span>${L('Note', 'Note')}</span><input type="text" name="notes" value="${opt.note || ''}" placeholder="${L('Optionnel', 'Optional')}"></label>
      <button class="btn btn-primary btn-lg block" type="submit">${icon('check')} ${L('Enregistrer', 'Save')}</button>
    </form>`;
}

function entrySheet(sheet) {
  const w = S.workouts.find((x) => x.id === sheet.id);
  if (!w) return html`<div class="sheet-head"><h3>${L('Séance introuvable', 'Workout not found')}</h3><button class="icon-btn" data-act="close">${icon('x')}</button></div>`;
  const m = metaOf(w);
  const byEx = new Map();
  (w.sets || []).forEach((s) => {
    const ex = s.exerciseId && exerciseById(s.exerciseId);
    const name = ex ? (s.alt && ex.alternative ? ex.alternative : ex.name) : (s.name || L('Série', 'Set'));
    const label = s.alt && !ex ? `${name} (alt.)` : name;
    if (!byEx.has(label)) byEx.set(label, []);
    byEx.get(label).push(s);
  });
  return html`<div class="sheet-head">
      <div class="entry-title ${toneVar(m.tone)}"><span class="row-ic">${icon(m.icon)}</span><div><h3>${titleOf(w)}</h3><small>${fmtDayLabel(dayKey(w.date))} · ${fmtTime(w.date)}</small></div></div>
      <button class="icon-btn" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button>
    </div>
    ${entryMeta(w) ? html`<p class="entry-meta">${entryMeta(w)}${w.spi ? ` · SPI ${w.spi}` : ''}</p>` : ''}
    ${byEx.size ? html`<div class="sets-table">${[...byEx.entries()].map(([name, sets]) => html`<div class="st-row"><b>${name}</b><span>${sets.map((s) => html`<i class="feel-${s.feel || 'perfect'}">${s.weight ? `${s.weight}×` : ''}${s.reps}</i>`)}</span></div>`)}</div>` : ''}
    ${w.notes ? html`<p class="prose">${w.notes}</p>` : ''}
    <button class="btn btn-danger-ghost block mt" data-act="delete" data-v="${w.id}">${icon('trash')} ${L('Supprimer cette séance', 'Delete this workout')}</button>`;
}

function chatSheet() {
  const s = S.settings;
  const msgs = S.chat.messages;
  const suggestions = [
    L('J’ai mal au bas du dos après le rameur', 'My lower back hurts after rowing'),
    L('Propose-moi une séance de 20 min', 'Suggest a 20-minute workout'),
    L('Comment progresser au développé incliné ?', 'How do I progress on the incline press?')
  ];
  return html`<div class="sheet-head"><h3>${icon('chat')} ${L('Coach IA', 'AI coach')}</h3>
      <span class="row-act">${msgs.length ? html`<button class="link" data-act="chatClear">${L('Effacer', 'Clear')}</button>` : ''}<button class="icon-btn" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></span></div>
    <div class="chat" id="chat-scroll">
      ${!s.geminiKey ? html`<div class="note warn">${icon('info')} ${L('Pour discuter avec le coach, ajoute ta clé API Gemini dans Profil → Coach IA.', 'To chat with the coach, add your Gemini API key in Profile → AI coach.')}</div>` : ''}
      ${!msgs.length ? html`<div class="bubble ai">${L('Salut ! Je connais ton programme Spine-First, ta fragilité L4-L5 et tes dernières séances. Que veux-tu ajuster aujourd’hui ?', 'Hi! I know your Spine-First program, your L4-L5 weakness and your recent workouts. What would you like to adjust today?')}</div>
        <div class="suggest">${suggestions.map((q) => html`<button class="chip" data-act="chatAsk" data-v="${q}" ${s.geminiKey ? '' : 'disabled'}>${q}</button>`)}</div>` : ''}
      ${msgs.map((m, i) => renderMessage(m, i))}
      ${S.chat.loading ? html`<div class="bubble ai typing"><i></i><i></i><i></i></div>` : ''}
    </div>
    <form data-form="chat" class="chat-input">
      <input type="text" name="q" value="${S.chat.draft}" data-input="draft" placeholder="${s.geminiKey ? L('Écris au coach…', 'Message the coach…') : L('Clé API requise', 'API key required')}" autocomplete="off" ${s.geminiKey ? '' : 'disabled'}>
      <button class="icon-btn solid" type="submit" aria-label="${L('Envoyer', 'Send')}" ${s.geminiKey && !S.chat.loading ? '' : 'disabled'}>${icon('send')}</button>
    </form>`;
}

export function sheetView() {
  const sh = S.sheet;
  if (!sh) return '';
  const body = sh.type === 'add' ? addSheet(sh)
    : sh.type === 'entry' ? entrySheet(sh)
    : sh.type === 'chat' ? chatSheet()
    : sh.type === 'guide' ? guideSheet(sh)
    : '';
  return html`<div class="scrim" data-act="close"></div>
    <div class="sheet ${sh.type === 'chat' ? 'tall' : ''} ${sh.type === 'guide' ? 'guide-sheet' : ''}" role="dialog" aria-modal="true">
      <div class="grabber"></div>
      ${body}
    </div>`;
}
