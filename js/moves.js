// ============================================================
// Contenu : mouvements, échelles, rameur, soins du dos, activités
// cost : contrainte lombaire estimée (0 = aucune … 3 = élevée)
// Les identifiants historiques sont conservés : les charges passées restent valables.
// ============================================================

import { T, L, resolve } from './i18n.js';

const M = {
  // ---------- Tirer ----------
  lat_pulldown: { name: T('Tirage vertical', 'Lat pulldown'), cost: 1, reps: [10, 12], inc: 5, start: 0.45, min: 15, max: 90, place: 'gym' },
  chest_supported_db_row: { name: T('Rowing buste appuyé', 'Chest-supported row'), cost: 1, reps: [10, 12], inc: 1, start: 0.15, min: 4, max: 32, pair: true, place: 'gym' },
  prone_w: { name: T('W au sol', 'Prone W raise'), cost: 0, reps: [8, 12], place: 'any' },
  // ---------- Pousser ----------
  incline_pushup: { name: T('Pompes inclinées', 'Incline push-up'), cost: 0, reps: [6, 12], place: 'any' },
  incline_db_bench_press: { name: T('Développé incliné', 'Incline dumbbell press'), cost: 1, reps: [10, 12], inc: 1, start: 0.16, min: 4, max: 36, pair: true, place: 'gym' },
  db_lateral_raise: { name: T('Élévations latérales', 'Lateral raise'), cost: 0, reps: [12, 15], inc: 1, start: 0.07, min: 2, max: 16, pair: true, place: 'gym' },
  seated_db_ohp: { name: T('Développé épaules assis', 'Seated shoulder press'), cost: 2, reps: [10, 12], inc: 1, start: 0.12, min: 4, max: 28, pair: true, place: 'gym' },
  // ---------- Jambes ----------
  sit_to_stand: { name: T('Assis-debout', 'Sit to stand'), cost: 0, reps: [8, 12], place: 'any' },
  leg_press: { name: T('Presse à cuisses', 'Leg press'), cost: 1, reps: [10, 12], inc: 5, start: 0.8, min: 30, max: 160, place: 'gym' },
  step_up: { name: T('Montée sur banc', 'Bench step-up'), cost: 1, reps: [8, 10], sides: true, place: 'any' },
  goblet_squat: { name: T('Goblet squat', 'Goblet squat'), cost: 2, reps: [8, 12], inc: 2, start: 0.12, min: 4, max: 32, place: 'gym' },
  bulgarian_split_squat: { name: T('Split squat bulgare', 'Bulgarian split squat'), cost: 2, reps: [8, 10], inc: 1, start: 0.08, min: 0, max: 26, pair: true, sides: true, place: 'gym' },
  // ---------- Hanches ----------
  glute_bridge: { name: T('Pont fessier', 'Glute bridge'), cost: 0, reps: [10, 15], place: 'any' },
  seated_leg_curl: { name: T('Leg curl assis', 'Seated leg curl'), cost: 0, reps: [10, 12], inc: 5, start: 0.4, min: 15, max: 80, place: 'gym' },
  hip_thrust: { name: T('Hip thrust', 'Hip thrust'), cost: 1, reps: [8, 12], inc: 2, start: 0, min: 0, max: 40, place: 'gym' },
  db_rdl: { name: T('Soulevé de terre roumain', 'Romanian deadlift'), cost: 3, reps: [8, 10], inc: 1, start: 0.1, min: 4, max: 32, pair: true, place: 'gym' },
  // ---------- Tronc ----------
  knee_plank: { name: T('Planche sur les genoux', 'Kneeling plank'), cost: 0, reps: [20, 40], timed: true, place: 'any' },
  bird_dog: { name: T('Bird-dog', 'Bird-dog'), cost: 0, reps: [6, 8], hold: 5, sides: true, place: 'any' },
  deadbug: { name: T('Dead bug', 'Dead bug'), cost: 0, reps: [8, 12], place: 'any' },
  side_plank_knees: { name: T('Gainage latéral sur les genoux', 'Side plank on knees'), cost: 0, reps: [20, 35], timed: true, sides: true, place: 'any' },
  side_plank: { name: T('Gainage latéral', 'Side plank'), cost: 1, reps: [15, 35], timed: true, sides: true, place: 'any' },
  suitcase_carry: { name: T('Marche de la valise', 'Suitcase carry'), cost: 2, reps: [30, 40], timed: true, sides: true, inc: 2, start: 0.2, min: 8, max: 36, place: 'gym' },
  // ---------- Pied ----------
  calf_raise: { name: T('Montées sur pointes', 'Calf raise'), cost: 0, reps: [10, 15], place: 'any' },
  // ---------- Soins ----------
  half_kneeling_stretch: { name: T('Étirement avant de hanche', 'Hip flexor stretch'), cost: 0, reps: [45, 45], timed: true, sides: true, place: 'any' },
  dead_hang: { name: T('Suspension à la barre', 'Bar hang'), cost: 0, reps: [30, 45], timed: true, place: 'gym' },
  breathing_360: { name: T('Respiration 360°', '360° breathing'), cost: 0, reps: [60, 60], timed: true, place: 'any' },
  // ---------- Moteur ----------
  rower: { name: T('Rameur', 'Rower'), cost: 2, reps: [1, 1], place: 'any' }
};

export const MOVE_IDS = Object.keys(M);
export const hasMove = (id) => !!M[id];
export function move(id) {
  const m = M[id];
  return m ? { id, inc: 0, min: 0, max: 0, start: 0, ...m, name: resolve(m.name) } : null;
}

// ---------- Échelles : du plus doux au plus exigeant ----------
// `from` = barreau de départ (le programme d'origine, version prudente)
export const TRACKS = {
  gym: {
    pulldown: { slot: 'pull', from: 0, moves: ['lat_pulldown'] },
    row: { slot: 'pull', from: 0, moves: ['chest_supported_db_row'] },
    press: { slot: 'push', from: 1, moves: ['incline_pushup', 'incline_db_bench_press'] },
    shoulders: { slot: 'push', from: 0, moves: ['db_lateral_raise', 'seated_db_ohp'] },
    squat: { slot: 'legs', from: 1, moves: ['sit_to_stand', 'leg_press', 'goblet_squat', 'bulgarian_split_squat'] },
    hinge: { slot: 'hips', from: 1, moves: ['glute_bridge', 'seated_leg_curl', 'hip_thrust', 'db_rdl'] },
    front: { slot: 'trunk', from: 0, moves: ['knee_plank', 'deadbug'] },
    side: { slot: 'trunk', from: 0, moves: ['side_plank_knees', 'side_plank', 'suitcase_carry'] },
    foot: { slot: 'foot', from: 0, moves: ['calf_raise'] }
  },
  home: {
    row: { slot: 'pull', from: 0, moves: ['prone_w'] },
    press: { slot: 'push', from: 0, moves: ['incline_pushup'] },
    squat: { slot: 'legs', from: 0, moves: ['sit_to_stand', 'step_up'] },
    hinge: { slot: 'hips', from: 0, moves: ['glute_bridge'] },
    front: { slot: 'trunk', from: 0, moves: ['knee_plank', 'bird_dog', 'deadbug'] },
    side: { slot: 'trunk', from: 0, moves: ['side_plank_knees', 'side_plank'] },
    foot: { slot: 'foot', from: 0, moves: ['calf_raise'] }
  }
};

export const SLOTS = () => ({
  pull: L('Tirer', 'Pull'), push: L('Pousser', 'Push'), legs: L('Jambes', 'Legs'), hips: L('Hanches', 'Hips'),
  trunk: L('Tronc', 'Trunk'), foot: L('Pied', 'Foot'), care: L('Dos', 'Back care'), engine: L('Rameur', 'Rower')
});

/** Mouvements de remplacement : même famille, même lieu. */
export function swapsFor(id, place) {
  for (const p of [place, 'gym', 'home']) {
    const slot = Object.values(TRACKS[p]).find((t) => t.moves.includes(id))?.slot;
    if (!slot) continue;
    const same = Object.values(TRACKS[place]).filter((t) => t.slot === slot).flatMap((t) => t.moves);
    const any = Object.values(TRACKS.home).filter((t) => t.slot === slot).flatMap((t) => t.moves);
    return [...new Set([...same, ...any])].filter((x) => x !== id);
  }
  return [];
}

// ---------- Soins du dos (doses fixes) ----------
export const CARE = {
  // le soir ou un jour de repos
  floor: [['glute_bridge', 2, 12], ['bird_dog', 1, 6], ['side_plank_knees', 2, 30]],
  // un jour où le dos fait mal : positions allongées et respiration
  relief: [['breathing_360', 1, 90], ['half_kneeling_stretch', 1, 30], ['glute_bridge', 1, 8], ['breathing_360', 1, 60]]
};

// ---------- Rameur : une seule feuille de route ----------
// Les paliers 4 à 15 sont les 12 paliers d'origine ; 1 à 3 les précèdent (100 W faisait mal).
export const ROW_LEVELS = [
  [70, 80], [80, 90], [90, 100],
  [100, 105], [105, 110], [110, 115], [115, 120], [120, 125], [125, 130], [130, 135], [135, 140],
  [140, 150], [150, 160], [160, 170], [170, 180]
];
export const ROW_START = 1;
export const ROW_SPM = [18, 20];
export const rowWatts = (lv) => `${ROW_LEVELS[lv][0]}–${ROW_LEVELS[lv][1]}`;

export function rowFormat(level, minutes) {
  const long = level >= 3; // au-delà de 100 W : blocs longs, comme la feuille de route
  if (minutes <= 10) return { warm: 120, rounds: 4, work: 60, rest: 60 };
  if (minutes <= 20) return long ? { warm: 180, rounds: 3, work: 240, rest: 60 } : { warm: 180, rounds: 8, work: 60, rest: 60 };
  return long ? { warm: 240, rounds: 5, work: 240, rest: 60 } : { warm: 240, rounds: 10, work: 60, rest: 60 };
}
export function rowSegments(f) {
  const s = [{ type: 'warm', sec: f.warm, round: 0 }];
  for (let i = 1; i <= f.rounds; i++) {
    s.push({ type: 'work', sec: f.work, round: i });
    if (i < f.rounds) s.push({ type: 'rest', sec: f.rest, round: i });
  }
  return s;
}

// ---------- Activités libres ----------
const ACT = {
  swim: { type: 'SWIM', name: T('Natation', 'Swim'), minutes: 40 },
  hike: { type: 'HIKE', name: T('Randonnée', 'Hike'), minutes: 90 },
  walk: { type: 'OTHER', name: T('Marche', 'Walk'), minutes: 30 },
  rower: { type: 'CONCEPT2', name: T('Rameur', 'Rower'), minutes: 20 },
  gym: { type: 'WORK_GYM', name: T('Muscu', 'Strength'), minutes: 35 },
  other: { type: 'OTHER', name: T('Autre', 'Other'), minutes: 30 }
};
export const activities = () => Object.entries(ACT).map(([id, a]) => ({ id, ...a, name: resolve(a.name) }));

const TITLES = {
  gym: T('Muscu', 'Strength'), gym_a: T('Muscu A', 'Gym A'), gym_b: T('Muscu B', 'Gym B'),
  row: T('Rameur', 'Rower'), rower: T('Rameur', 'Rower'),
  care: T('Soin du dos', 'Back care'), floor: T('Soin du dos', 'Back care'), relief: T('Jour doux', 'Easy day'),
  desk: T('Sas bureau', 'Desk reset'), swim: T('Natation', 'Swim'), hike: T('Randonnée', 'Hike'), walk: T('Marche', 'Walk'), other: T('Activité', 'Activity')
};
const BY_TYPE = { WORK_GYM: 'gym', CONCEPT2: 'rower', CORE_SHIELD: 'floor', SWIM: 'swim', HIKE: 'hike' };
export const kindOf = (w) => (TITLES[w.kind] ? w.kind : BY_TYPE[w.type] || 'other');
/** Titre dans la langue courante ; un titre libre (ancien coach IA…) est gardé si la nature est inconnue. */
export const titleOf = (w) => (kindOf(w) === 'other' && w.title ? w.title : resolve(TITLES[kindOf(w)]));

/** Famille utilisée par le moteur. */
export function familyOf(w) {
  const k = kindOf(w);
  if (k === 'gym' || k === 'gym_a' || k === 'gym_b') return 'gym';
  if (k === 'row' || k === 'rower') return 'row';
  if (k === 'care' || k === 'floor' || k === 'relief' || k === 'desk') return 'care';
  return k;
}

export const PROTEIN_PER_KG = 1.6;
