// ============================================================
// Programmes, protocoles et contenus (source unique de vérité)
// Textes bilingues : T('français', 'English'). Les objets exportés
// (WORKOUTS, ROWER…) sont la version résolue dans la langue courante,
// régénérée à chaque changement de langue (liaisons ES « live »).
// ============================================================

import { T, resolve, onLangChange } from './i18n.js';

const SRC_WORKOUTS = {
  A: {
    id: 'A',
    kind: 'gym_a',
    title: T('Muscu A', 'Gym A'),
    subtitle: T('Tirage buste appuyé & développé incliné', 'Chest-supported row & incline press'),
    minutes: 35,
    rule: T('Spine-First : banc incliné 30–45°, zéro charge axiale lombaire.', 'Spine-First: bench at 30–45°, zero axial load on the lower back.'),
    pairs: [
      {
        name: T('Superset 1 · Dos & pectoraux', 'Superset 1 · Back & chest'),
        exercises: [
          {
            id: 'chest_supported_db_row',
            name: T('Rowing buste appuyé', 'Chest-supported row'),
            full: 'Chest-Supported DB Row',
            sets: 3, repRange: [10, 12], increment: 1, unit: 'kg/haltère',
            minWeight: 4, maxWeight: 32,
            cue: T('Banc incliné 30–45°. Buste relâché sur le dossier. Tire les coudes vers les hanches, zéro tension lombaire.', 'Bench at 30–45°. Chest resting on the pad. Pull your elbows towards your hips, zero lower-back tension.'),
            equipment: T('Banc inclinable + 2 haltères', 'Adjustable bench + 2 dumbbells')
          },
          {
            id: 'incline_db_bench_press',
            name: T('Développé incliné haltères', 'Incline dumbbell press'),
            full: 'Incline DB Bench Press',
            sets: 3, repRange: [10, 12], increment: 1, unit: 'kg/haltère',
            minWeight: 4, maxWeight: 36,
            cue: T('Banc à 30°. Plaque le bas du dos contre le dossier (pieds sur le rebord du banc si tu cambres).', 'Bench at 30°. Keep your lower back flat on the pad (feet up on the bench edge if you arch).'),
            equipment: T('Banc incliné + 2 haltères', 'Incline bench + 2 dumbbells')
          }
        ]
      },
      {
        name: T('Superset 2 · Jambes & gainage', 'Superset 2 · Legs & core'),
        exercises: [
          {
            id: 'bulgarian_split_squat',
            name: T('Split squat bulgare', 'Bulgarian split squat'),
            full: 'Bulgarian Split Squat',
            sets: 3, repRange: [8, 10], increment: 1, unit: 'kg/haltère',
            minWeight: 0, maxWeight: 26,
            cue: T('Trépied plantaire : gros orteil, petit orteil et talon dans le sol. Genou avant aligné avec le 2e orteil.', 'Foot tripod: big toe, little toe and heel pressing the floor. Front knee tracks over the 2nd toe.'),
            alternative: T('Goblet squat (talons calés sur disques)', 'Goblet squat (heels raised on plates)'),
            altId: 'goblet_squat',
            equipment: T('Banc + haltères (ou poids de corps)', 'Bench + dumbbells (or bodyweight)')
          },
          {
            id: 'deadbug',
            name: T('Deadbug', 'Dead bug'),
            full: 'Deadbug anti-extension',
            sets: 3, repRange: [8, 8], increment: 0, unit: 'pdc',
            minWeight: 0, maxWeight: 0,
            cue: T('Écrase les lombaires dans le sol. Si le bas du dos décolle quand la jambe s’allonge, réduis l’amplitude.', 'Press your lower back into the floor. If it lifts when the leg extends, shorten the range.'),
            alternative: T('Planche sur les genoux avec rétroversion', 'Kneeling plank with pelvic tuck'),
            altId: 'knee_plank',
            equipment: T('Tapis de sol', 'Floor mat')
          }
        ]
      },
      {
        name: T('Finisher · Épaules', 'Finisher · Shoulders'),
        accessory: true,
        exercises: [
          {
            id: 'db_lateral_raise',
            name: T('Élévations latérales', 'Lateral raise'),
            full: 'DB Lateral Raise',
            sets: 3, repRange: [12, 15], increment: 1, unit: 'kg/haltère',
            minWeight: 2, maxWeight: 16,
            cue: T('Assis sur banc droit. Coudes légèrement fléchis, élève à 45° dans le plan scapulaire.', 'Seated on a flat bench. Elbows slightly bent, raise at a 45° angle (slightly in front of you).'),
            equipment: T('Haltères légers', 'Light dumbbells')
          }
        ]
      }
    ]
  },
  B: {
    id: 'B',
    kind: 'gym_b',
    title: T('Muscu B', 'Gym B'),
    subtitle: T('Tirage vertical & presse à cuisses', 'Lat pulldown & leg press'),
    minutes: 35,
    rule: T('Spine-First : banc à 75–80°, presse sans jamais décoller le coccyx.', 'Spine-First: bench at 75–80°, never let your tailbone lift on the leg press.'),
    pairs: [
      {
        name: T('Superset 1 · Dos large & épaules', 'Superset 1 · Lats & shoulders'),
        exercises: [
          {
            id: 'lat_pulldown',
            name: T('Tirage vertical poulie', 'Lat pulldown'),
            full: 'Lat Pulldown Machine',
            sets: 3, repRange: [10, 12], increment: 5, unit: 'kg',
            minWeight: 15, maxWeight: 90,
            cue: T('Buste incliné à 10° max. Côtes verrouillées vers le bas, sans cambrer.', 'Lean back 10° max. Ribs locked down, no arching.'),
            equipment: T('Machine tirage vertical', 'Lat pulldown machine')
          },
          {
            id: 'seated_db_ohp',
            name: T('Développé épaules assis', 'Seated shoulder press'),
            full: 'Seated DB Overhead Press',
            sets: 3, repRange: [10, 12], increment: 1, unit: 'kg/haltère',
            minWeight: 4, maxWeight: 28,
            cue: T('Banc à 75–80° (jamais 90°) pour protéger les épaules et supprimer le stress lombaire.', 'Bench at 75–80° (never 90°) to protect the shoulders and remove lower-back stress.'),
            equipment: T('Banc réglable + haltères', 'Adjustable bench + dumbbells')
          }
        ]
      },
      {
        name: T('Superset 2 · Ischios & presse', 'Superset 2 · Hamstrings & leg press'),
        exercises: [
          {
            id: 'seated_leg_curl',
            name: T('Leg curl assis', 'Seated leg curl'),
            full: 'Seated Leg Curl Machine',
            sets: 3, repRange: [10, 12], increment: 5, unit: 'kg',
            minWeight: 15, maxWeight: 80,
            cue: T('Stabilise le bassin en rétroversion. Contrôle la descente sur 2 secondes.', 'Keep the pelvis tucked under. Control the return over 2 seconds.'),
            alternative: T('Romanian deadlift haltères (stop aux genoux)', 'Dumbbell Romanian deadlift (stop at the knees)'),
            altId: 'db_rdl',
            equipment: T('Machine leg curl (ou 2 haltères)', 'Leg curl machine (or 2 dumbbells)')
          },
          {
            id: 'leg_press',
            name: T('Presse à cuisses', 'Leg press'),
            full: 'Leg Press Machine',
            sets: 3, repRange: [10, 12], increment: 5, unit: 'kg',
            minWeight: 30, maxWeight: 160,
            cue: T('Ne descends JAMAIS au point où le coccyx décolle du siège (sécurité L4-L5).', 'NEVER go so deep that your tailbone lifts off the seat (L4-L5 safety).'),
            alternative: T('Step-ups haltères lents sur banc', 'Slow dumbbell step-ups on a bench'),
            altId: 'step_up',
            equipment: T('Presse à cuisses', 'Leg press machine')
          }
        ]
      },
      {
        name: T('Finisher · Gainage latéral', 'Finisher · Side core'),
        accessory: true,
        exercises: [
          {
            id: 'suitcase_carry',
            name: T('Marche de la valise', 'Suitcase carry'),
            full: 'Suitcase Carry',
            sets: 3, repRange: [40, 40], timed: true, increment: 2, unit: 'kg/main',
            minWeight: 8, maxWeight: 36,
            cue: T('Marche droite avec un seul haltère lourd. Verrouille le carré des lombes et les obliques.', 'Walk tall holding one heavy dumbbell. Brace your side core so you don’t lean.'),
            equipment: T('1 haltère lourd', '1 heavy dumbbell')
          }
        ]
      }
    ]
  }
};

const SRC_ROWER = {
  id: 'rower',
  kind: 'rower',
  title: T('Rameur Rebuild 10×1′', 'Rower Rebuild 10×1′'),
  subtitle: T('Finisher post-séance ou à la maison', 'Post-workout finisher or at home'),
  minutes: 23,
  rounds: 10,
  workSec: 60,
  restSec: 60,
  warmupSec: 180,
  targetWatts: '120–140 W',
  targetSpm: '22–24 s/m',
  damper: '3–4 (drag 110–115)',
  cues: [
    T('Damper 3–4 (drag 110–115 sur le PM5) : jamais de damper haut qui détruit le bas du dos.', 'Damper 3–4 (drag 110–115 on the PM5): never a high damper, it wrecks the lower back.'),
    T('Échauffement 3 min pieds libres (feet out) : empêche de tirer avec les psoas.', '3-min warm-up with feet out of the straps: stops you pulling with your hip flexors.'),
    T('10 × (1 min ON / 1 min OFF) : buste à 11 h avant que les genoux fléchissent au retour.', '10 × (1 min ON / 1 min OFF): torso back to 11 o’clock before the knees bend on the return.')
  ]
};

// Routines guidées (sol, bureau). `sides` double le nombre de tenues (gauche/droite).
const SRC_ROUTINES = {
  floor: {
    id: 'floor',
    kind: 'floor',
    title: T('Routine sol du soir', 'Evening floor routine'),
    subtitle: T('Anti-flexion lombaire · 4 min', 'Lower-back care · 4 min'),
    minutes: 4,
    steps: [
      { id: 'glute_bridge', name: T('Pont fessier', 'Glute bridge'), dose: T('2 × 12 reps · tenue 3 s en haut', '2 × 12 reps · hold 3 s at the top'), sets: 2,
        cue: T('Serre fort les fessiers en haut en gardant les côtes basses. Réveille les fessiers endormis par la position assise.', 'Squeeze your glutes hard at the top, ribs down. Wakes up glutes switched off by sitting.') },
      { id: 'bird_dog', name: 'Bird-dog', dose: T('2 × 6 reps / côté · tenue 5 s', '2 × 6 reps / side · hold 5 s'), sets: 2,
        cue: T('À 4 pattes, allonge bras et jambe opposée à l’horizontale. Ne cambre pas, ne vrille pas le bassin.', 'On all fours, reach one arm and the opposite leg out level. No arching, no hip twisting.') },
      { id: 'side_plank_knees', name: T('Gainage latéral (genoux)', 'Side plank (on knees)'), dose: T('2 × 30 s / côté', '2 × 30 s / side'), sets: 2, sides: true, timerSec: 30,
        cue: T('En appui sur le coude et les genoux fléchis. Stabilise la colonne avec un stress discal minimal.', 'Resting on your elbow and bent knees. Stabilises the spine with minimal disc stress.') }
    ]
  },
  desk: {
    id: 'desk',
    kind: 'desk',
    title: T('Sas décompression bureau', 'Desk decompression'),
    subtitle: T('Transition assis → entraînement · 3 min', 'From sitting to training · 3 min'),
    minutes: 3,
    steps: [
      { id: 'half_kneeling_stretch', name: T('Chevalier servant actif', 'Half-kneeling hip stretch'), dose: T('60 s / côté', '60 s / side'), sets: 1, sides: true, timerSec: 60,
        cue: T('Rétroverse le bassin et contracte le fessier arrière pour étirer le psoas.', 'Tuck your pelvis under and squeeze the back glute to stretch the hip flexor.') },
      { id: 'dead_hang', name: T('Suspension passive', 'Dead hang'), dose: '45 s', sets: 1, timerSec: 45,
        cue: T('Suspends-toi à une barre, ou étire la colonne mains posées sur le bureau.', 'Hang from a bar, or lengthen your spine with your hands on a desk.') },
      { id: 'breathing_360', name: T('Respiration diaphragmatique 360°', '360° belly breathing'), dose: '45 s', sets: 1, timerSec: 45,
        cue: T('Inspire dans le bas du dos et les flancs sans hausser les épaules.', 'Breathe into your lower back and sides without lifting your shoulders.') }
    ]
  }
};

// Protocole « dos douloureux » : sas bureau puis routine sol.
SRC_ROUTINES.relief = {
  id: 'relief',
  kind: 'floor',
  title: T('Protocole décompression', 'Decompression protocol'),
  subtitle: T('Sas bureau + routine sol · 7 min', 'Desk decompression + floor routine · 7 min'),
  minutes: 7,
  steps: [...SRC_ROUTINES.desk.steps, ...SRC_ROUTINES.floor.steps]
};

export const ROWER_LEVELS = [
  { level: 1, watts: '100–105 W', format: '3 × 4 min', spi: '5.00' },
  { level: 2, watts: '105–110 W', format: '4 × 4 min', spi: '5.25' },
  { level: 3, watts: '110–115 W', format: '4 × 4 min', spi: '5.50' },
  { level: 4, watts: '115–120 W', format: '4 × 4 min', spi: '5.75' },
  { level: 5, watts: '120–125 W', format: '4 × 4 min', spi: '6.00' },
  { level: 6, watts: '125–130 W', format: '4 × 4 min', spi: '6.25' },
  { level: 7, watts: '130–135 W', format: '4 × 4 min', spi: '6.50' },
  { level: 8, watts: '135–140 W', format: '4 × 4 min', spi: '6.75' },
  { level: 9, watts: '140–150 W', format: '4 × 4 min', spi: '7.00' },
  { level: 10, watts: '150–160 W', format: '4 × 4 min', spi: '7.50' },
  { level: 11, watts: '160–170 W', format: '4 × 4 min', spi: '8.00' },
  { level: 12, watts: '170–180+ W', format: '4 × 4 min', spi: '8.50' }
];
export const ROWER_LEVEL_CADENCE = '18–20 s/m';
export const ROWER_LEVEL_REST = '1 min';

const SRC_AUDIT = [
  {
    title: T('Posture & châssis de bureau', 'Desk posture'),
    text: T('Épaules enroulées, bascule antérieure du bassin (antéversion) qui tasse L4-L5. Masse musculaire pectoraux/deltoïdes/dorsaux basse par rapport au stockage abdominal.', 'Rounded shoulders and a forward-tilted pelvis that compresses L4-L5. Low chest/shoulder/back muscle mass compared with belly fat.')
  },
  {
    title: T('Chaîne inférieure & pied droit', 'Lower body & right foot'),
    text: T('Faible volume fessiers/quadriceps et affaissement de la voûte plantaire droite (pronation). Elle entraîne une rotation interne tibia/fémur et surcharge le bas du dos.', 'Weak glutes/quads and a collapsing right arch (pronation). It rotates the shin and thigh inwards and overloads the lower back.')
  },
  {
    title: T('Pourquoi le rameur fait mal à 100 W', 'Why rowing hurts at 100 W'),
    text: T('100 W à 20 s/m est une charge légère (~2:32/500 m). Si le dos fait mal, tu compenses des fessiers/ischios faibles en pliant les lombaires au lieu des hanches, et tu tires avec les psoas.', '100 W at 20 spm is a light load (~2:32/500 m). If your back hurts, you are making up for weak glutes/hamstrings by bending at the lower back instead of the hips, and pulling with your hip flexors.')
  },
  {
    title: T('Zéro temps & nutrition', 'Little time & nutrition'),
    text: T('Impossible de perdre la graisse abdominale uniquement au rameur sans abîmer le dos. Solution : 3 séances muscu de 35 min/semaine + déficit de 300 à 500 kcal avec 1,6 g de protéines/kg.', 'You can’t lose belly fat with rowing alone without hurting your back. The fix: 3 × 35-min strength sessions a week + a 300–500 kcal deficit with 1.6 g protein/kg.')
  }
];

// Types d'activité (champ `type` historique, conservé pour compatibilité)
const SRC_TYPES = {
  WORK_GYM: { label: T('Muscu', 'Gym'), tone: 'gym', icon: 'dumbbell' },
  CONCEPT2: { label: T('Rameur', 'Rower'), tone: 'row', icon: 'waves' },
  CORE_SHIELD: { label: T('Gainage', 'Core'), tone: 'core', icon: 'shield' },
  SWIM: { label: T('Natation', 'Swim'), tone: 'swim', icon: 'swim' },
  HIKE: { label: T('Rando', 'Hike'), tone: 'hike', icon: 'mountain' },
  OTHER: { label: T('Autre', 'Other'), tone: 'other', icon: 'spark' }
};

// Sous-types plus fins (champ `kind`)
const SRC_KINDS = {
  gym_a: { type: 'WORK_GYM', title: T('Muscu A', 'Gym A') },
  gym_b: { type: 'WORK_GYM', title: T('Muscu B', 'Gym B') },
  gym: { type: 'WORK_GYM', title: T('Muscu', 'Gym') },
  rower: { type: 'CONCEPT2', title: T('Rameur', 'Rower') },
  floor: { type: 'CORE_SHIELD', title: T('Routine sol', 'Floor routine') },
  desk: { type: 'CORE_SHIELD', title: T('Sas bureau', 'Desk reset') },
  swim: { type: 'SWIM', title: T('Natation', 'Swim') },
  hike: { type: 'HIKE', title: T('Randonnée', 'Hike') },
  other: { type: 'OTHER', title: T('Activité', 'Activity') }
};

// Formulaire « ajouter une activité »
const SRC_QUICK_ADD = [
  { kind: 'swim', label: T('Natation', 'Swim'), icon: 'swim', tone: 'swim', minutes: 40, distance: 750, distUnit: 'm', note: T('Piscine · décompression', 'Pool · decompression') },
  { kind: 'hike', label: T('Randonnée', 'Hike'), icon: 'mountain', tone: 'hike', minutes: 90, distance: 6, distUnit: 'km', note: T('Zone 2 montagne', 'Zone 2 mountain') },
  { kind: 'rower', label: T('Rameur libre', 'Free row'), icon: 'waves', tone: 'row', minutes: 20, watts: 130, spm: 22 },
  { kind: 'gym', label: T('Muscu libre', 'Free gym'), icon: 'dumbbell', tone: 'gym', minutes: 35 },
  { kind: 'desk', label: T('Sas bureau', 'Desk reset'), icon: 'briefcase', tone: 'desk', minutes: 3 },
  { kind: 'other', label: T('Autre', 'Other'), icon: 'spark', tone: 'other', minutes: 30 }
];

const SRC_GOALS = [
  { id: 'gym', label: T('Muscu', 'Gym'), target: 3, tone: 'gym' },
  { id: 'row', label: T('Rameur', 'Rower'), target: 2, tone: 'row' },
  { id: 'floor', label: T('Sol', 'Floor'), target: 7, tone: 'core' }
];

export const PROTEIN_PER_KG = 1.6;

// ---------- Versions résolues (langue courante) ----------
export let WORKOUTS, ROWER, ROUTINES, AUDIT, TYPES, KINDS, QUICK_ADD, GOALS;

function localize() {
  WORKOUTS = resolve(SRC_WORKOUTS);
  ROWER = resolve(SRC_ROWER);
  ROUTINES = resolve(SRC_ROUTINES);
  AUDIT = resolve(SRC_AUDIT);
  TYPES = resolve(SRC_TYPES);
  KINDS = resolve(SRC_KINDS);
  QUICK_ADD = resolve(SRC_QUICK_ADD);
  GOALS = resolve(SRC_GOALS);
}
localize();
onLangChange(localize);

// ---------- Traduction des titres déjà enregistrés dans l'historique ----------
// Les séances stockent leur titre en texte ; on retrouve sa version dans l'autre langue.
const TITLE_PAIRS = [];
const collect = (t) => { if (t && t.fr && t.en) TITLE_PAIRS.push(t); };
Object.values(SRC_WORKOUTS).forEach((w) => collect(w.title));
Object.values(SRC_ROUTINES).forEach((r) => collect(r.title));
Object.values(SRC_KINDS).forEach((k) => collect(k.title));
SRC_QUICK_ADD.forEach((q) => collect(q.label));
collect(SRC_ROWER.title);
collect(T('Rameur Rebuild', 'Rower Rebuild'));

export function translateTitle(title, lang) {
  if (!title) return title;
  const m = String(title).match(/^(.*?)( · express)?$/);
  const base = m[1];
  const hit = TITLE_PAIRS.find((p) => p.fr === base || p.en === base);
  return hit ? hit[lang] + (m[2] || '') : title;
}
