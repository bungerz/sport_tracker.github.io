// ============================================================
// Contenu : mouvements, familles, soins, rameur, activités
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
  goblet_squat: { name: T('Goblet squat', 'Goblet squat'), cost: 1, reps: [8, 12], inc: 2, start: 0.08, min: 4, max: 32, place: 'gym' },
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
  suitcase_carry: { name: T('Marche de la valise', 'Suitcase carry'), cost: 1, reps: [30, 40], timed: true, sides: true, inc: 2, start: 0.1, min: 4, max: 36, place: 'gym' },
  // ---------- Pied ----------
  calf_raise: { name: T('Montées sur pointes', 'Calf raise'), cost: 0, reps: [10, 15], place: 'any' },
  // ---------- Soins ----------
  half_kneeling_stretch: { name: T('Étirement avant de hanche', 'Hip flexor stretch'), cost: 0, reps: [45, 45], timed: true, sides: true, place: 'any' },
  dead_hang: { name: T('Suspension à la barre', 'Bar hang'), cost: 0, reps: [30, 45], timed: true, place: 'gym' },
  breathing_360: { name: T('Respiration 360°', '360° breathing'), cost: 0, reps: [60, 60], timed: true, place: 'any' },
  stand_tall: { name: T('Debout, en arrière', 'Stand tall'), cost: 0, reps: [6, 8], place: 'any' },
  // ---------- Endurance ----------
  walk: { name: T('Marche', 'Walk'), cost: 0, reps: [1, 1], place: 'any' },
  pack_walk: { name: T('Marche avec sac', 'Pack walk'), cost: 1, reps: [1, 1], place: 'any' },
  rower: { name: T('Rameur', 'Rower'), cost: 2, reps: [1, 1], place: 'any' }
};

export const MOVE_IDS = Object.keys(M);
export const hasMove = (id) => !!M[id];
export function move(id) {
  const m = M[id];
  return m ? { id, inc: 0, min: 0, max: 0, start: 0, ...m, name: resolve(m.name) } : null;
}

// ---------- Familles : du plus doux au plus exigeant ----------
// `from` = barreau de départ. Une séance prend un mouvement par `slot`.
export const TRACKS = {
  gym: {
    pulldown: { slot: 'pull', from: 0, moves: ['lat_pulldown'] },
    row: { slot: 'pull', from: 0, moves: ['chest_supported_db_row'] },
    press: { slot: 'push', from: 0, moves: ['incline_pushup', 'incline_db_bench_press'] },
    shoulders: { slot: 'push', from: 0, moves: ['db_lateral_raise', 'seated_db_ohp'] },
    squat: { slot: 'legs', from: 1, moves: ['sit_to_stand', 'goblet_squat', 'bulgarian_split_squat'] },
    legpress: { slot: 'legs', from: 0, moves: ['leg_press'] },
    steps: { slot: 'legs', from: 0, moves: ['step_up'] },
    hinge: { slot: 'hips', from: 1, moves: ['glute_bridge', 'hip_thrust', 'db_rdl'] },
    curl: { slot: 'hips', from: 0, moves: ['seated_leg_curl'] },
    carry: { slot: 'carry', from: 0, moves: ['suitcase_carry'] },
    front: { slot: 'trunk', from: 0, moves: ['knee_plank', 'deadbug'] },
    side: { slot: 'trunk', from: 0, moves: ['side_plank_knees', 'side_plank'] },
    foot: { slot: 'foot', from: 0, moves: ['calf_raise'] }
  },
  home: {
    row: { slot: 'pull', from: 0, moves: ['prone_w'] },
    press: { slot: 'push', from: 0, moves: ['incline_pushup'] },
    squat: { slot: 'legs', from: 0, moves: ['sit_to_stand'] },
    steps: { slot: 'legs', from: 0, moves: ['step_up'] },
    hinge: { slot: 'hips', from: 0, moves: ['glute_bridge'] },
    front: { slot: 'trunk', from: 0, moves: ['knee_plank', 'bird_dog', 'deadbug'] },
    side: { slot: 'trunk', from: 0, moves: ['side_plank_knees', 'side_plank'] },
    foot: { slot: 'foot', from: 0, moves: ['calf_raise'] }
  }
};

export const SLOTS = () => ({
  engine: L('Marcher, ramer', 'Walk, row'), legs: L('Jambes', 'Legs'), carry: L('Porter', 'Carry'), hips: L('Hanches', 'Hips'), pull: L('Tirer', 'Pull'), push: L('Pousser', 'Push'),
  trunk: L('Tronc', 'Trunk'), foot: L('Pied', 'Foot'), care: L('Dos', 'Back care')
});
export function slotOf(id) {
  if (['walk', 'pack_walk', 'rower'].includes(id)) return 'engine';
  return [...Object.values(TRACKS.gym), ...Object.values(TRACKS.home)].find((t) => t.moves.includes(id))?.slot || 'care';
}

/** Mouvements de remplacement : même famille, possibles au même endroit. */
export function swapsFor(id, place) {
  const slot = slotOf(id);
  const of = (p) => Object.values(TRACKS[p]).filter((t) => t.slot === slot).flatMap((t) => t.moves);
  return [...new Set([...of(place), ...of('home')])].filter((x) => x !== id);
}

// ---------- Routines courtes (doses fixes) ----------
export const CARE = {
  floor: [['glute_bridge', 2, 12], ['bird_dog', 1, 6], ['side_plank_knees', 2, 30]],
  relief: [['breathing_360', 1, 90], ['half_kneeling_stretch', 1, 30], ['glute_bridge', 1, 8], ['breathing_360', 1, 60]]
};
/** Une minute debout, au bureau. */
export const BREAKS = [['stand_tall', 6], ['sit_to_stand', 8], ['half_kneeling_stretch', 25], ['calf_raise', 12]];

// ---------- Rameur ----------
export const ROW_SPM = [18, 20];
/** Blocs courts tant que la puissance est basse, blocs longs ensuite. */
export function rowFormat(watts, minutes) {
  const long = watts >= 100;
  if (minutes <= 10) return { warm: 120, rounds: 4, work: 60, rest: 60 };
  if (minutes <= 20) return long ? { warm: 240, rounds: 3, work: 240, rest: 60 } : { warm: 180, rounds: 8, work: 60, rest: 60 };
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

// ---------- Activités ----------
const KINDS = {
  strength: T('Renfo', 'Strength'), row: T('Rameur', 'Rower'), swim: T('Natation', 'Swim'), bike: T('Vélo', 'Bike'), hike: T('Randonnée', 'Hike'), walk: T('Marche', 'Walk'),
  care: T('Routine dos', 'Back routine'), break: T('Pause debout', 'Standing break'), other: T('Activité', 'Activity')
};
export const kindName = (k) => resolve(KINDS[k] || KINDS.other);
export const LOGGABLE = [['walk', 30], ['hike', 180], ['row', 20], ['swim', 40], ['bike', 40], ['strength', 30], ['other', 30]];
export const isWalk = (w) => w.kind === 'walk' || w.kind === 'hike';
export const isEngine = (w) => ['row', 'swim', 'bike', 'hike'].includes(w.kind);
export const isEffort = (w) => w.kind === 'strength' || isEngine(w) || w.kind === 'other';
