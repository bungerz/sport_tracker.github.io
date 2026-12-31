// ============================================================
// Contenu : mouvements, remplacements, activités
// cost : contrainte lombaire estimée (0 = aucune … 3 = élevée)
// reps : fourchette. Large (8 à 15) quand le cran suivant pèse lourd, étroite à la presse.
// inc : hausse minimale. db : haltères, la charge suit le râtelier de la salle (RACK) ; 1 partout, pour ne sauter aucun haltère.
// part : 'core' le socle · 'work' le muscle · 'end' la fin · 'care' les soins
// Les identifiants historiques sont conservés : les charges passées restent valables.
// ============================================================

import { T, L, resolve } from './i18n.js';

const M = {
  // ---------- Socle dos : à chaque séance ----------
  bird_dog: { name: T('Bird-dog', 'Bird-dog'), part: 'core', cost: 0, reps: [5, 6], hold: 5, sides: true },
  side_plank_knees: { name: T('Gainage latéral sur les genoux', 'Side plank on knees'), part: 'core', cost: 0, reps: [20, 35], timed: true, sides: true },
  side_plank: { name: T('Gainage latéral', 'Side plank'), part: 'core', cost: 1, reps: [15, 35], timed: true, sides: true },
  deadbug: { name: T('Dead bug', 'Dead bug'), part: 'core', cost: 0, reps: [8, 12] },
  glute_bridge: { name: T('Pont fessier', 'Glute bridge'), part: 'core', cost: 0, reps: [10, 15] },
  // ---------- Muscle ----------
  leg_press: { name: T('Presse à cuisses', 'Leg press'), part: 'work', cost: 1, reps: [10, 12], inc: 5, start: 0.8, min: 30, max: 200 },
  lat_pulldown: { name: T('Tirage vertical', 'Lat pulldown'), part: 'work', cost: 1, reps: [8, 12], inc: 5, start: 0.45, min: 15, max: 100 },
  incline_db_bench_press: { name: T('Développé incliné', 'Incline dumbbell press'), part: 'work', cost: 1, reps: [8, 15], inc: 1, start: 0.13, min: 4, max: 40, pair: true, db: true },
  db_bench_press: { name: T('Développé couché', 'Flat dumbbell press'), part: 'work', cost: 1, reps: [8, 15], inc: 1, start: 0.13, min: 4, max: 40, pair: true, db: true },
  seated_leg_curl: { name: T('Leg curl assis', 'Seated leg curl'), part: 'work', cost: 0, reps: [8, 12], inc: 5, start: 0.35, min: 15, max: 90 },
  goblet_squat: { name: T('Goblet squat', 'Goblet squat'), part: 'work', cost: 1, reps: [8, 15], inc: 1, start: 0.09, min: 4, max: 40, db: true },
  chest_supported_db_row: { name: T('Rowing buste appuyé', 'Chest-supported row'), part: 'work', cost: 1, reps: [8, 15], inc: 1, start: 0.12, min: 4, max: 40, pair: true, db: true },
  seated_db_ohp: { name: T('Développé épaules assis', 'Seated shoulder press'), part: 'work', cost: 2, reps: [8, 15], inc: 1, start: 0.09, min: 4, max: 30, pair: true, db: true },
  hip_thrust: { name: T('Hip thrust', 'Hip thrust'), part: 'work', cost: 1, reps: [8, 15], inc: 1, start: 0.1, min: 0, max: 50, db: true },
  db_rdl: { name: T('Soulevé de terre roumain', 'Romanian deadlift'), part: 'work', cost: 3, reps: [8, 15], inc: 1, start: 0.09, min: 4, max: 34, pair: true, db: true },
  // ---------- Remplacements ----------
  db_lateral_raise: { name: T('Élévations latérales', 'Lateral raise'), part: 'work', cost: 0, reps: [10, 20], inc: 1, start: 0.05, min: 2, max: 16, pair: true, db: true },
  incline_pushup: { name: T('Pompes inclinées', 'Incline push-up'), part: 'work', cost: 0, reps: [6, 12] },
  step_up: { name: T('Montée sur banc', 'Bench step-up'), part: 'work', cost: 1, reps: [8, 10], sides: true },
  sit_to_stand: { name: T('Assis-debout', 'Sit to stand'), part: 'work', cost: 0, reps: [8, 12] },
  prone_w: { name: T('W au sol', 'Prone W raise'), part: 'work', cost: 0, reps: [8, 12] },
  // ---------- Fin de séance ----------
  incline_walk: { name: T('Tapis en pente', 'Incline treadmill'), part: 'end', cost: 0, reps: [480, 720], timed: true, moving: true, step: 120, unit: '%', inc: 0.5, first: 4, min: 1, max: 12 },
  one_leg_stand: { name: T('Équilibre sur une jambe', 'One-leg balance'), part: 'end', cost: 0, reps: [20, 30], timed: true, sides: true },
  suitcase_carry: { name: T('Marche de la valise', 'Suitcase carry'), part: 'end', cost: 1, reps: [30, 40], timed: true, moving: true, sides: true, inc: 1, start: 0.1, min: 4, max: 40, db: true },
  db_curl: { name: T('Curl biceps', 'Biceps curl'), part: 'end', cost: 0, reps: [8, 15], inc: 1, start: 0.08, min: 3, max: 24, pair: true, db: true },
  triceps_pushdown: { name: T('Extension triceps', 'Triceps pushdown'), part: 'end', cost: 0, reps: [10, 12], inc: 2.5, start: 0.15, min: 5, max: 60 },
  // ---------- Soins ----------
  breathing_360: { name: T('Respiration 360°', '360° breathing'), part: 'care', cost: 0, reps: [60, 60], timed: true },
  half_kneeling_stretch: { name: T('Étirement avant de hanche', 'Hip flexor stretch'), part: 'care', cost: 0, reps: [45, 45], timed: true, sides: true },
  walk: { name: T('Marche', 'Walk'), part: 'care', cost: 0, reps: [1, 1] }
};

export const MOVE_IDS = Object.keys(M);
export const hasMove = (id) => Object.hasOwn(M, id);
export function move(id) {
  const m = M[id];
  return m ? { id, inc: 0, min: 0, max: 0, start: 0, ...m, name: resolve(m.name) } : null;
}

// ---------- Charges ----------
/** Haltères de la salle, SUPPOSÉS : de 1 en 1 kg jusqu'à 10, puis de 2 en 2. À corriger ici quand le râtelier est connu. */
export const RACK = [...Array.from({ length: 10 }, (_, i) => i + 1), ...Array.from({ length: 20 }, (_, i) => 12 + 2 * i)];
const clampTo = (m, w) => Math.min(m.max, Math.max(m.min, w));
/** La charge existante la plus proche. */
export const snap = (m, w) => clampTo(m, m.db ? RACK.reduce((a, x) => (Math.abs(x - w) < Math.abs(a - w) ? x : a), 0) : m.inc ? Math.round(w / m.inc) * m.inc : 0);
/** Le cran au-dessus, et le cran au-dessous (jamais sous le minimum, sauf si on y est déjà). */
export const up = (m, w) => Math.min(m.max, m.db ? RACK.find((x) => x >= w + m.inc) ?? m.max : w + m.inc);
export const down = (m, w) => Math.max(Math.min(w, m.min), m.db ? [...RACK].reverse().find((x) => x <= w - m.inc) ?? 0 : w - m.inc);
/** Réglage à la main : au kilo pour les haltères, pour noter ce qui a vraiment été soulevé. */
export const nudge = (m) => (m.db ? 1 : m.inc);

export const PARTS = () => ({ core: L('Le socle dos', 'Back base'), work: L('Le muscle', 'Muscle'), end: L('La fin de séance', 'To finish'), care: L('Quand le dos coince', 'When your back acts up') });

/** Gainage latéral : du plus doux au plus exigeant. */
export const SIDE = ['side_plank_knees', 'side_plank'];

/** Si un geste fait mal, est mis de côté ou si la machine est prise : le suivant de la liste. */
const INSTEAD = {
  leg_press: ['goblet_squat', 'step_up', 'sit_to_stand'], goblet_squat: ['leg_press', 'step_up', 'sit_to_stand'],
  lat_pulldown: ['chest_supported_db_row', 'prone_w'], chest_supported_db_row: ['lat_pulldown', 'prone_w'],
  incline_db_bench_press: ['incline_pushup', 'db_lateral_raise'], db_bench_press: ['incline_pushup', 'db_lateral_raise'], db_curl: ['triceps_pushdown'], seated_db_ohp: ['db_lateral_raise', 'incline_pushup'],
  seated_leg_curl: ['hip_thrust'], hip_thrust: ['seated_leg_curl'], db_rdl: ['hip_thrust', 'seated_leg_curl'],
  incline_walk: ['step_up'], suitcase_carry: ['one_leg_stand'], side_plank: ['side_plank_knees']
};
export const insteadOf = (id) => INSTEAD[id] || [];

// ---------- Activités ----------
const KINDS = {
  strength: T('Séance', 'Session'), care: T('Routine dos', 'Back routine'), walk: T('Marche', 'Walk'), ski: T('Ski de fond', 'Cross-country ski'), hike: T('Randonnée', 'Hike'),
  swim: T('Natation', 'Swim'), bike: T('Vélo', 'Bike'), other: T('Autre sport', 'Other sport'),
  row: T('Rameur', 'Rower'), break: T('Pause debout', 'Standing break') // anciens carnets
};
export const KIND_IDS = Object.keys(KINDS);
export const kindName = (k) => resolve(KINDS[k] || KINDS.other);
export const LOGGABLE = [['walk', 30], ['ski', 60], ['hike', 120], ['swim', 40], ['bike', 40], ['strength', 30], ['other', 30]];
