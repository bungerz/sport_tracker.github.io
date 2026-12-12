// ============================================================
// Guides d'exécution : figure animée (2 positions) + consignes pas à pas
// Les figures sont des bonshommes vus de profil, dessinés en SVG.
// Articulations : h tête · n cou/épaule · p hanche · e coude · w main
// k genou · f pied (1 = côté proche, 2 = côté éloigné, plus pâle)
// s1/s2, q1/q2 (optionnels) : épaules / hanches écartées pour les vues de face.
// ============================================================

import { T, L, resolve } from './i18n.js';
import { html, raw, icon } from './lib.js';
import { WORKOUTS, ROWER, ROUTINES } from './data.js';

// ------------------------------------------------------------
// Accessoires statiques réutilisables
// ------------------------------------------------------------
const FLOOR = { t: 'floor' };
const benchIncline = (x1, y1, x2, y2) => [{ t: 'line', a: [x1, y1], b: [x2, y2], w: 7 }, { t: 'line', a: [(x1 + x2) / 2, (y1 + y2) / 2 + 4], b: [(x1 + x2) / 2, 137], w: 3 }];
const box = (x, y, w, h) => ({ t: 'rect', x, y, w, h });

// ------------------------------------------------------------
// Contenu
// ------------------------------------------------------------
const G = {
  chest_supported_db_row: {
    muscles: T('Haut du dos, grand dorsal, arrière d’épaule, biceps', 'Upper back, lats, rear shoulders, biceps'),
    labels: [T('Bras tendus', 'Arms long'), T('Coudes vers les hanches', 'Elbows to hips')],
    fig: {
      props: [FLOOR, ...benchIncline(66, 112, 126, 80), { t: 'db', at: 'w1' }],
      a: { h: [133, 66], n: [123, 72], p: [72, 100], e1: [124, 93], w1: [124, 113], e2: [120, 93], w2: [120, 113], k1: [60, 119], f1: [48, 135], k2: [56, 120], f2: [42, 135] },
      b: { e1: [104, 62], w1: [106, 83], e2: [100, 62], w2: [102, 83] }
    },
    setup: T('Règle le banc à 30–45°. Allonge-toi sur le ventre, poitrine sur le dossier, menton juste au-dessus. Pieds au sol, un haltère dans chaque main, bras pendants.',
      'Set the bench to 30–45°. Lie face down, chest on the pad, chin just over the top. Feet on the floor, a dumbbell in each hand, arms hanging straight down.'),
    steps: [
      T('Laisse pendre les bras, épaules relâchées loin des oreilles.', 'Let your arms hang, shoulders relaxed away from your ears.'),
      T('Tire les coudes vers l’arrière et vers les hanches, près du corps.', 'Pull your elbows back and up towards your hips, close to your body.'),
      T('Serre les omoplates 1 seconde en haut.', 'Squeeze your shoulder blades together for 1 second at the top.'),
      T('Redescends lentement (2 s) jusqu’aux bras tendus.', 'Lower slowly (2 s) until your arms are straight again.')
    ],
    breathe: T('Souffle en tirant, inspire en descendant.', 'Breathe out as you pull, in as you lower.'),
    mistakes: [
      T('Décoller la poitrine du banc ou donner des à-coups.', 'Lifting your chest off the pad or jerking the weight.'),
      T('Hausser les épaules vers les oreilles.', 'Shrugging your shoulders up to your ears.')
    ]
  },

  incline_db_bench_press: {
    muscles: T('Haut des pectoraux, avant d’épaule, triceps', 'Upper chest, front shoulders, triceps'),
    labels: [T('Haltères à la poitrine', 'Weights at chest'), T('Pousse vers le plafond', 'Press to the ceiling')],
    fig: {
      props: [FLOOR, { t: 'line', a: [46, 76], b: [96, 106], w: 7 }, { t: 'line', a: [96, 106], b: [126, 106], w: 7 }, { t: 'line', a: [100, 108], b: [100, 137], w: 3 }, { t: 'db', at: 'w1' }],
      a: { h: [52, 66], n: [60, 73], p: [98, 98], e1: [70, 94], w1: [70, 74], e2: [66, 94], w2: [66, 74], k1: [128, 97], f1: [132, 135], k2: [125, 98], f2: [138, 135] },
      b: { e1: [62, 52], w1: [64, 31], e2: [58, 52], w2: [60, 31] }
    },
    setup: T('Banc à 30°. Assieds-toi, haltères posés sur les cuisses, puis allonge-toi en les amenant à la poitrine (aide-toi d’un coup de genou). Bas du dos plaqué au dossier.',
      'Bench at 30°. Sit with the dumbbells on your thighs, then lie back bringing them to your chest (use a knee kick to help). Lower back flat on the pad.'),
    steps: [
      T('Départ : haltères au niveau de la poitrine, coudes à ~45° du corps (pas écartés à 90°).', 'Start: dumbbells at chest level, elbows about 45° from your body (not flared out to 90°).'),
      T('Pousse vers le plafond jusqu’à ce que les bras soient presque tendus, haltères au-dessus des épaules.', 'Press up until your arms are almost straight, dumbbells above your shoulders.'),
      T('Redescends en 2 secondes jusqu’à sentir un léger étirement de la poitrine.', 'Lower over 2 seconds until you feel a light stretch in your chest.')
    ],
    breathe: T('Inspire en descendant, souffle en poussant.', 'Breathe in as you lower, out as you press.'),
    mistakes: [
      T('Cambrer le bas du dos (décoller du dossier).', 'Arching your lower back off the pad.'),
      T('Coudes ouverts à 90° : stress pour l’épaule.', 'Elbows flared to 90°: stressful for the shoulders.')
    ]
  },

  bulgarian_split_squat: {
    muscles: T('Fessiers, quadriceps (jambe avant)', 'Glutes, quads (front leg)'),
    labels: [T('Debout', 'Standing'), T('Descends le genou arrière', 'Drop the back knee')],
    fig: {
      props: [FLOOR, box(140, 112, 44, 25), { t: 'db', at: 'w1' }],
      a: { h: [109, 30], n: [108, 41], p: [110, 82], e1: [108, 62], w1: [108, 82], e2: [106, 62], w2: [106, 82], k1: [100, 108], f1: [90, 135], k2: [124, 106], f2: [150, 110] },
      b: { h: [105, 57], n: [106, 67], p: [112, 106], e1: [106, 88], w1: [106, 108], e2: [104, 88], w2: [104, 108], k1: [86, 106], k2: [125, 131] }
    },
    setup: T('Dos au banc, fais un grand pas en avant. Pose le dessus du pied arrière sur le banc. Haltères le long du corps (ou sans charge au début).',
      'Stand a long stride in front of a bench, facing away. Rest the top of your back foot on the bench. Dumbbells at your sides (or no weight at first).'),
    steps: [
      T('Le poids est sur le pied avant : gros orteil, petit orteil et talon au sol.', 'Your weight is on the front foot: big toe, little toe and heel on the floor.'),
      T('Descends à la verticale, genou arrière vers le sol, jusqu’à la cuisse avant à l’horizontale.', 'Lower straight down, back knee towards the floor, until your front thigh is about level.'),
      T('Pousse dans tout le pied avant pour remonter.', 'Push through the whole front foot to stand back up.'),
      T('Fais toutes les reps d’une jambe, puis change : les deux jambes = 1 série.', 'Do all reps on one leg, then switch: both legs = 1 set.')
    ],
    breathe: T('Inspire en descendant, souffle en remontant.', 'Breathe in on the way down, out on the way up.'),
    mistakes: [
      T('Genou avant qui rentre vers l’intérieur.', 'Front knee caving inwards.'),
      T('Talon avant qui décolle : avance le pied avant.', 'Front heel lifting: move your front foot further out.')
    ],
    tip: T('Bon placement : en bas, le tibia avant est presque vertical.', 'Good distance: at the bottom, your front shin is almost vertical.')
  },

  deadbug: {
    muscles: T('Abdominaux profonds (anti-cambrure)', 'Deep abs (anti-arching)'),
    labels: [T('Table : bras et genoux en l’air', 'Tabletop: arms & knees up'), T('Allonge bras et jambe opposés', 'Reach opposite arm & leg')],
    fig: {
      props: [FLOOR, { t: 'line', a: [30, 136], b: [170, 136], w: 3, cls: 'mat' }],
      a: { h: [54, 126], n: [65, 128], p: [110, 128], e1: [66, 107], w1: [67, 86], e2: [63, 107], w2: [64, 86], k1: [112, 100], f1: [136, 100], k2: [110, 101], f2: [134, 101] },
      b: { e1: [48, 118], w1: [30, 122], k2: [136, 118], f2: [162, 124] }
    },
    setup: T('Allongé sur le dos. Bras tendus vers le plafond, genoux au-dessus des hanches pliés à 90° (position « table »).',
      'Lie on your back. Arms straight up to the ceiling, knees above your hips bent at 90° (“tabletop”).'),
    steps: [
      T('Plaque le bas du dos dans le sol en soufflant.', 'Press your lower back into the floor as you breathe out.'),
      T('Allonge lentement un bras derrière la tête et la jambe opposée, sans toucher le sol.', 'Slowly reach one arm behind your head and the opposite leg out, hovering above the floor.'),
      T('Reviens au centre, puis change de côté. Chaque côté compte pour 1 rep.', 'Come back to the middle, then switch sides. Each side counts as 1 rep.')
    ],
    breathe: T('Longue expiration pendant que tu allonges.', 'Long exhale as you reach out.'),
    mistakes: [
      T('Le bas du dos se décolle du sol : réduis l’amplitude.', 'Lower back lifting off the floor: shorten the movement.'),
      T('Aller vite : c’est lent et contrôlé.', 'Going fast: it should be slow and controlled.')
    ]
  },

  db_lateral_raise: {
    muscles: T('Épaules (faisceau latéral)', 'Shoulders (side delts)'),
    labels: [T('Bras le long du corps', 'Arms by your sides'), T('Jusqu’à hauteur d’épaule', 'Up to shoulder height')],
    view: 'front',
    fig: {
      props: [FLOOR, box(64, 98, 72, 8), { t: 'line', a: [70, 106], b: [70, 137], w: 3 }, { t: 'line', a: [130, 106], b: [130, 137], w: 3 }, { t: 'db', at: 'w1', v: true }, { t: 'db', at: 'w2', v: true }],
      a: { h: [100, 36], n: [100, 47], p: [100, 94], s1: [87, 50], s2: [113, 50], q1: [92, 94], q2: [108, 94], e1: [83, 72], w1: [82, 92], e2: [117, 72], w2: [118, 92], k1: [86, 104], f1: [86, 135], k2: [114, 104], f2: [114, 135] },
      b: { e1: [66, 54], w1: [46, 57], e2: [134, 54], w2: [154, 57] },
      both: true
    },
    setup: T('Assis au bout d’un banc plat, pieds au sol. Un haltère léger dans chaque main, paumes vers le corps.',
      'Sit on the end of a flat bench, feet flat. A light dumbbell in each hand, palms facing in.'),
    steps: [
      T('Coudes légèrement fléchis, poitrine sortie.', 'Elbows slightly bent, chest proud.'),
      T('Monte les bras sur les côtés (un peu vers l’avant) jusqu’à hauteur d’épaule.', 'Raise your arms out to the sides (slightly forward) to shoulder height.'),
      T('Pause 1 s, puis redescends lentement en 2 s.', 'Pause 1 s, then lower slowly over 2 s.')
    ],
    breathe: T('Souffle en montant, inspire en descendant.', 'Breathe out going up, in going down.'),
    mistakes: [
      T('Balancer le buste pour lancer les haltères.', 'Swinging your body to throw the weights up.'),
      T('Hausser les épaules ou monter plus haut que les épaules.', 'Shrugging, or going higher than your shoulders.')
    ],
    tip: T('Prends léger : c’est un petit muscle.', 'Go light: it’s a small muscle.')
  },

  lat_pulldown: {
    muscles: T('Grand dorsal, haut du dos, biceps', 'Lats, upper back, biceps'),
    labels: [T('Bras tendus', 'Arms straight'), T('Barre au haut de la poitrine', 'Bar to upper chest')],
    fig: {
      props: [FLOOR, box(84, 107, 34, 6), { t: 'line', a: [100, 113], b: [100, 137], w: 3 }, { t: 'pad', a: [128, 94] }, { t: 'line', a: [160, 4], b: [160, 137], w: 4 }, { t: 'line', a: [104, 4], b: [160, 4], w: 3 }, { t: 'cable', from: [104, 4], to: 'w1' }, { t: 'bar', at: 'w1' }],
      a: { h: [94, 55], n: [96, 66], p: [100, 104], e1: [100, 44], w1: [103, 23], e2: [98, 44], w2: [101, 23], k1: [128, 102], f1: [130, 135], k2: [126, 103], f2: [126, 135] },
      b: { e1: [88, 86], w1: [104, 68], e2: [86, 86], w2: [102, 68] }
    },
    setup: T('Règle le boudin pour bloquer les cuisses. Attrape la barre un peu plus large que les épaules, paumes vers l’avant, puis assieds-toi.',
      'Adjust the knee pad so your thighs are locked under it. Grab the bar a little wider than your shoulders, palms facing forward, then sit down.'),
    steps: [
      T('Bras tendus, buste légèrement incliné en arrière (10° max).', 'Arms straight, lean back only slightly (10° max).'),
      T('Tire la barre vers le haut de la poitrine en descendant les coudes le long du corps.', 'Pull the bar to your upper chest, driving your elbows down to your sides.'),
      T('Serre le dos, puis laisse remonter lentement jusqu’aux bras tendus.', 'Squeeze your back, then let the bar rise slowly until your arms are straight.')
    ],
    breathe: T('Souffle en tirant, inspire en remontant.', 'Breathe out as you pull, in as the bar goes up.'),
    mistakes: [
      T('Se jeter en arrière et cambrer.', 'Throwing yourself back and arching.'),
      T('Tirer la barre derrière la nuque.', 'Pulling the bar behind your neck.')
    ]
  },

  seated_db_ohp: {
    muscles: T('Épaules, triceps', 'Shoulders, triceps'),
    labels: [T('Haltères aux épaules', 'Weights at shoulders'), T('Pousse au-dessus de la tête', 'Press overhead')],
    fig: {
      props: [FLOOR, box(84, 107, 34, 6), { t: 'line', a: [110, 108], b: [104, 52], w: 7 }, { t: 'line', a: [100, 113], b: [100, 137], w: 3 }, { t: 'db', at: 'w1' }],
      a: { h: [95, 51], n: [97, 62], p: [100, 103], e1: [92, 82], w1: [94, 62], e2: [89, 82], w2: [91, 62], k1: [128, 102], f1: [130, 135], k2: [126, 103], f2: [126, 135] },
      b: { e1: [95, 41], w1: [96, 21], e2: [92, 41], w2: [93, 21] }
    },
    setup: T('Dossier à 75–80° (un cran sous la verticale). Assieds-toi le dos contre le dossier, haltères sur les cuisses, puis monte-les à hauteur d’épaule.',
      'Back rest at 75–80° (one notch below upright). Sit with your back against the pad, dumbbells on your thighs, then bring them up to shoulder height.'),
    steps: [
      T('Départ : haltères à hauteur d’épaule, paumes vers l’avant, coudes un peu devant le corps.', 'Start: dumbbells at shoulder height, palms forward, elbows slightly in front of your body.'),
      T('Pousse vers le haut jusqu’aux bras presque tendus.', 'Press up until your arms are almost straight.'),
      T('Redescends lentement à hauteur d’épaule.', 'Lower slowly back to shoulder height.')
    ],
    breathe: T('Souffle en poussant, inspire en descendant.', 'Breathe out as you press, in as you lower.'),
    mistakes: [
      T('Cambrer : le bas du dos reste collé au dossier.', 'Arching: keep your lower back against the pad.'),
      T('Verrouiller les coudes ou cogner les haltères.', 'Locking out your elbows or banging the dumbbells together.')
    ]
  },

  seated_leg_curl: {
    muscles: T('Ischio-jambiers (arrière des cuisses)', 'Hamstrings (back of thighs)'),
    labels: [T('Jambes tendues', 'Legs straight'), T('Talons sous le siège', 'Heels under the seat')],
    fig: {
      props: [FLOOR, box(72, 104, 46, 6), { t: 'line', a: [76, 104], b: [70, 58], w: 7 }, { t: 'line', a: [96, 110], b: [96, 137], w: 3 }, { t: 'pad', a: [120, 92] }, { t: 'pad', at: 'f1', dy: -5 }],
      a: { h: [83, 49], n: [85, 60], p: [90, 100], e1: [92, 80], w1: [104, 90], e2: [90, 80], w2: [102, 90], k1: [120, 100], f1: [148, 104], k2: [118, 101], f2: [146, 105] },
      b: { f1: [112, 128], f2: [110, 129] }
    },
    setup: T('Règle le dossier pour que tes genoux soient alignés avec l’axe de la machine. Rouleau juste au-dessus des talons, boudin de cuisse bien serré. Tiens les poignées.',
      'Adjust the back rest so your knees line up with the machine’s pivot. Lower roller just above your heels, thigh pad snug on top. Hold the handles.'),
    steps: [
      T('Départ jambes presque tendues.', 'Start with your legs almost straight.'),
      T('Plie les genoux en ramenant les talons sous le siège.', 'Bend your knees, pulling your heels down and under the seat.'),
      T('Pause, puis reviens lentement en 2 secondes.', 'Pause, then return slowly over 2 seconds.')
    ],
    breathe: T('Souffle en pliant, inspire en revenant.', 'Breathe out as you curl, in on the way back.'),
    mistakes: [
      T('Décoller les fesses ou cambrer.', 'Lifting your hips or arching.'),
      T('Laisser retomber la charge.', 'Letting the weight slam back.')
    ]
  },

  leg_press: {
    muscles: T('Quadriceps, fessiers', 'Quads, glutes'),
    labels: [T('Jambes presque tendues', 'Legs almost straight'), T('Stop avant que le bassin décolle', 'Stop before hips lift')],
    fig: {
      props: [FLOOR, { t: 'line', a: [44, 74], b: [80, 116], w: 7 }, { t: 'line', a: [80, 116], b: [98, 116], w: 7 }, { t: 'line', a: [70, 118], b: [70, 137], w: 3 }, { t: 'line', a: [100, 128], b: [186, 60], w: 2, cls: 'rail' }, { t: 'plate', at: 'f1' }],
      a: { h: [43, 70], n: [52, 79], p: [84, 108], e1: [72, 104], w1: [86, 116], e2: [70, 104], w2: [84, 116], k1: [112, 84], f1: [136, 74], k2: [110, 86], f2: [134, 76] },
      b: { k1: [98, 74], f1: [120, 90], k2: [96, 76], f2: [118, 92] }
    },
    setup: T('Assieds-toi, dos ET fesses plaqués au dossier. Pieds écartés largeur d’épaules, au milieu de la plateforme. Débloque les sécurités.',
      'Sit down with your back AND hips flat against the pad. Feet shoulder-width apart, in the middle of the platform. Release the safety handles.'),
    steps: [
      T('Départ jambes presque tendues (jamais verrouillées).', 'Start with legs almost straight (never locked).'),
      T('Plie lentement les genoux vers la poitrine. Stoppe AVANT que le coccyx décolle (souvent vers 90°).', 'Slowly bend your knees towards your chest. Stop BEFORE your tailbone lifts (usually around 90°).'),
      T('Pousse dans tout le pied pour remonter. Remets les sécurités à la fin.', 'Push through your whole foot to go back up. Re-lock the safeties at the end.')
    ],
    breathe: T('Inspire en descendant, souffle en poussant.', 'Breathe in going down, out as you push.'),
    mistakes: [
      T('Descendre trop bas : le bassin s’enroule et le bas du dos arrondit.', 'Going too deep: your pelvis tucks and lower back rounds.'),
      T('Verrouiller les genoux en haut.', 'Locking your knees at the top.')
    ]
  },

  suitcase_carry: {
    muscles: T('Obliques, gainage latéral, avant-bras', 'Obliques, side core, grip'),
    labels: [T('Grand, épaules à niveau', 'Tall, shoulders level'), T('Petits pas lents', 'Small slow steps')],
    fig: {
      props: [FLOOR, { t: 'db', at: 'w1', big: true }],
      a: { h: [100, 34], n: [100, 45], p: [100, 88], e1: [100, 66], w1: [100, 88], e2: [98, 66], w2: [102, 86], k1: [108, 110], f1: [114, 135], k2: [94, 111], f2: [88, 135] },
      b: { k1: [94, 111], f1: [88, 135], k2: [108, 110], f2: [114, 135], e2: [102, 66], w2: [97, 86] }
    },
    setup: T('Un seul haltère lourd dans une main, l’autre main libre.', 'One heavy dumbbell in one hand, the other hand free.'),
    steps: [
      T('Tiens-toi droit, épaules à la même hauteur, abdos gainés.', 'Stand tall, shoulders level, abs braced.'),
      T('Marche lentement à petits pas pendant le temps indiqué (40 s).', 'Walk slowly with small steps for the set time (40 s).'),
      T('Change de main à la série suivante.', 'Switch hands on the next set.')
    ],
    breathe: T('Respire normalement, sans relâcher le gainage.', 'Breathe normally, without letting go of the brace.'),
    mistakes: [
      T('Pencher vers l’haltère (ou à l’opposé).', 'Leaning towards the weight (or away from it).'),
      T('Hausser l’épaule qui porte.', 'Shrugging the loaded shoulder.')
    ]
  },

  rower: {
    muscles: T('Jambes, fessiers, dos, bras', 'Legs, glutes, back, arms'),
    labels: [T('Attaque : jambes pliées', 'Catch: knees bent'), T('Fin : jambes, buste, bras', 'Finish: legs, body, arms')],
    dur: 2.6,
    fig: {
      props: [{ t: 'line', a: [54, 120], b: [186, 120], w: 3, cls: 'rail' }, { t: 'circle', c: [30, 104], r: 16 }, { t: 'line', a: [56, 102], b: [62, 120], w: 4 }, { t: 'cable', from: [34, 96], to: 'w1' }, { t: 'seat', at: 'p' }],
      a: { h: [66, 63], n: [72, 73], p: [88, 112], e1: [58, 84], w1: [44, 94], e2: [56, 84], w2: [42, 94], k1: [70, 88], f1: [60, 112], k2: [68, 89], f2: [58, 112] },
      b: { h: [137, 60], n: [134, 71], p: [124, 112], e1: [142, 92], w1: [122, 94], e2: [140, 92], w2: [120, 94], k1: [92, 108], f1: [60, 112], k2: [90, 109], f2: [58, 112] }
    },
    setup: T('Damper sur 3–4. Pieds dans les cale-pieds, sangle sur la partie la plus large du pied. Pendant l’échauffement : pieds posés sur les sangles, non attachés.',
      'Damper on 3–4. Feet in the footrests, strap over the widest part of your foot. During the warm-up: feet resting on top, not strapped in.'),
    steps: [
      T('Attaque : tibias verticaux, bras tendus, buste légèrement penché en avant (1 h).', 'Catch: shins vertical, arms straight, torso leaning slightly forward (1 o’clock).'),
      T('Poussée : d’abord les jambes, puis le buste bascule à 11 h, puis les bras tirent la poignée vers le bas des côtes.', 'Drive: legs push first, then the torso swings back to 11 o’clock, then the arms pull the handle to your lower ribs.'),
      T('Retour dans l’ordre inverse : bras, buste, puis genoux.', 'Return in reverse order: arms, body, then knees.'),
      T('Ordre à retenir : jambes – buste – bras / bras – buste – jambes.', 'Remember: legs – body – arms / arms – body – legs.')
    ],
    breathe: T('Souffle pendant la poussée, inspire au retour.', 'Breathe out on the drive, in on the return.'),
    mistakes: [
      T('Plier les genoux avant que la poignée les ait dépassés.', 'Bending your knees before the handle has passed them.'),
      T('Arrondir le dos à l’attaque ou tirer d’abord avec les bras.', 'Rounding your back at the catch, or pulling with the arms first.')
    ]
  },

  glute_bridge: {
    muscles: T('Fessiers', 'Glutes'),
    labels: [T('Dos au sol', 'Back on the floor'), T('Hanches en haut, serre 3 s', 'Hips up, squeeze 3 s')],
    fig: {
      props: [FLOOR, { t: 'line', a: [30, 136], b: [170, 136], w: 3, cls: 'mat' }],
      a: { h: [50, 127], n: [61, 128], p: [104, 128], e1: [82, 131], w1: [102, 131], e2: [80, 131], w2: [100, 131], k1: [124, 104], f1: [140, 133], k2: [122, 105], f2: [138, 133] },
      b: { h: [50, 127], n: [61, 127], p: [100, 106], k1: [126, 99], k2: [124, 100] }
    },
    setup: T('Allongé sur le dos, genoux pliés, pieds à plat largeur de hanches, à environ une main de tes fesses. Bras le long du corps.',
      'Lie on your back, knees bent, feet flat hip-width apart, about a hand’s length from your bum. Arms by your sides.'),
    steps: [
      T('Rentre légèrement les côtes (bas du dos neutre).', 'Pull your ribs down slightly (neutral lower back).'),
      T('Pousse dans les talons et monte les hanches jusqu’à une ligne genoux – épaules.', 'Push through your heels and lift your hips until knees and shoulders form a line.'),
      T('Serre fort les fessiers 3 secondes, puis redescends lentement.', 'Squeeze your glutes hard for 3 seconds, then lower slowly.')
    ],
    breathe: T('Souffle en montant.', 'Breathe out as you lift.'),
    mistakes: [
      T('Cambrer en haut au lieu de serrer les fessiers.', 'Arching at the top instead of squeezing your glutes.'),
      T('Pousser sur la pointe des pieds.', 'Pushing through your toes.')
    ]
  },

  bird_dog: {
    muscles: T('Gainage du dos, fessiers, épaules', 'Back stabilisers, glutes, shoulders'),
    labels: [T('À quatre pattes, dos plat', 'All fours, flat back'), T('Bras + jambe opposée, tiens 5 s', 'Opposite arm + leg, hold 5 s')],
    dur: 3.6,
    fig: {
      props: [FLOOR],
      a: { h: [60, 86], n: [70, 92], p: [118, 92], e1: [71, 112], w1: [72, 133], e2: [69, 112], w2: [70, 133], k1: [120, 132], f1: [150, 133], k2: [118, 132], f2: [148, 133] },
      b: { e1: [50, 88], w1: [30, 86], k2: [146, 92], f2: [174, 94] }
    },
    setup: T('À quatre pattes : mains sous les épaules, genoux sous les hanches, dos plat.',
      'On all fours: hands under your shoulders, knees under your hips, back flat.'),
    steps: [
      T('Gaine les abdos comme pour encaisser un petit coup.', 'Brace your abs as if bracing for a light poke.'),
      T('Allonge un bras devant et la jambe opposée derrière, à l’horizontale.', 'Reach one arm forward and the opposite leg back, level with your body.'),
      T('Tiens 5 secondes, reviens, puis change de côté.', 'Hold 5 seconds, come back, then switch sides.')
    ],
    breathe: T('Respire calmement pendant la tenue.', 'Breathe calmly during the hold.'),
    mistakes: [
      T('Monter la jambe trop haut et cambrer.', 'Lifting the leg too high and arching.'),
      T('Laisser le bassin pivoter sur le côté.', 'Letting your hips rotate to the side.')
    ],
    tip: T('Imagine un verre d’eau posé sur le bas de ton dos.', 'Imagine a glass of water balanced on your lower back.')
  },

  side_plank_knees: {
    muscles: T('Obliques, gainage latéral', 'Obliques, side core'),
    labels: [T('Sur le côté, coude sous l’épaule', 'On your side, elbow under shoulder'), T('Monte les hanches et tiens', 'Lift hips and hold')],
    fig: {
      props: [FLOOR],
      a: { h: [52, 105], n: [62, 110], p: [112, 130], e1: [62, 133], w1: [84, 133], e2: [86, 114], w2: [106, 124], k1: [140, 131], f1: [150, 112], k2: [138, 130], f2: [148, 111] },
      b: { h: [52, 104], n: [62, 108], p: [104, 118], e2: [82, 104], w2: [100, 114] }
    },
    setup: T('Allongé sur le côté, coude juste sous l’épaule, genoux pliés à 90° derrière toi.',
      'Lie on your side, elbow right under your shoulder, knees bent at 90° behind you.'),
    steps: [
      T('Monte les hanches jusqu’à une ligne droite tête – genoux.', 'Lift your hips until your head and knees form a straight line.'),
      T('Tiens la position en respirant (le minuteur compte pour toi).', 'Hold the position while breathing (the timer counts for you).'),
      T('Redescends, puis fais l’autre côté.', 'Lower down, then do the other side.')
    ],
    breathe: T('Respiration calme, ne bloque pas.', 'Calm breathing, don’t hold your breath.'),
    mistakes: [
      T('Hanches qui s’affaissent.', 'Hips sagging.'),
      T('Coude trop loin de l’épaule.', 'Elbow too far from your shoulder.')
    ]
  },

  half_kneeling_stretch: {
    muscles: T('Étirement : psoas / avant de hanche', 'Stretch: hip flexor / front of hip'),
    labels: [T('Un genou au sol, buste droit', 'One knee down, torso tall'), T('Bassin rentré, hanche vers l’avant', 'Tuck pelvis, hips forward')],
    dur: 4,
    fig: {
      props: [FLOOR],
      a: { h: [100, 49], n: [100, 60], p: [100, 100], e1: [102, 80], w1: [106, 98], e2: [98, 80], w2: [104, 98], k1: [126, 100], f1: [126, 135], k2: [94, 133], f2: [66, 135] },
      b: { h: [106, 49], n: [106, 60], p: [107, 101], e1: [106, 40], w1: [104, 19], k1: [130, 101], f1: [128, 135] }
    },
    setup: T('Un genou au sol (sur un coussin), l’autre pied à plat devant toi. Les deux genoux à 90°.',
      'Kneel on one knee (on a cushion), the other foot flat in front of you. Both knees at 90°.'),
    steps: [
      T('Rentre le bassin : coccyx vers le sol.', 'Tuck your pelvis: tailbone down towards the floor.'),
      T('Serre le fessier de la jambe arrière.', 'Squeeze the glute of your back leg.'),
      T('Avance légèrement les hanches jusqu’à sentir l’étirement devant la hanche arrière. Option : lève le bras du même côté.', 'Shift your hips slightly forward until you feel a stretch at the front of the back hip. Option: raise the same-side arm.'),
      T('Tiens en respirant, puis change de côté.', 'Hold while breathing, then switch sides.')
    ],
    breathe: T('Expirations longues pour relâcher.', 'Long exhales to let go.'),
    mistakes: [
      T('Cambrer le bas du dos (ventre en avant).', 'Arching your lower back (belly pushed forward).'),
      T('Faire une grande fente : le mouvement est petit.', 'Lunging far forward: the movement is small.')
    ]
  },

  dead_hang: {
    muscles: T('Décompression de la colonne, épaules, prise', 'Spine decompression, shoulders, grip'),
    labels: [T('Accroche-toi, bras tendus', 'Grab the bar, arms straight'), T('Relâche tout, laisse-toi pendre', 'Relax, let yourself hang')],
    dur: 4,
    fig: {
      props: [FLOOR, { t: 'line', a: [60, 14], b: [140, 14], w: 4 }, { t: 'line', a: [62, 14], b: [62, 137], w: 3 }, { t: 'line', a: [138, 14], b: [138, 137], w: 3 }],
      a: { h: [100, 50], n: [100, 60], p: [100, 100], e1: [101, 38], w1: [101, 17], e2: [99, 38], w2: [99, 17], k1: [101, 118], f1: [101, 134], k2: [99, 118], f2: [99, 134] },
      b: { h: [100, 53], n: [100, 64], p: [100, 104], e1: [101, 41], k1: [102, 121], f1: [104, 136], k2: [100, 121], f2: [98, 136] }
    },
    setup: T('Barre de traction, prise largeur d’épaules paumes vers l’avant. Utilise une marche pour l’atteindre. Sans barre : mains sur le bureau, recule les pieds.',
      'Pull-up bar, shoulder-width grip, palms forward. Use a step to reach it. No bar: hands on a desk, step your feet back.'),
    steps: [
      T('Suspends-toi bras tendus. Les pieds peuvent rester au sol pour alléger.', 'Hang with straight arms. Your feet can stay on the floor to take some weight.'),
      T('Relâche les épaules et le bas du dos, laisse la colonne s’allonger.', 'Relax your shoulders and lower back, let your spine lengthen.'),
      T('Respire lentement jusqu’à la fin du minuteur.', 'Breathe slowly until the timer ends.')
    ],
    breathe: T('Lent et profond par le ventre.', 'Slow and deep into your belly.'),
    mistakes: [
      T('Se balancer ou se laisser tomber d’un coup.', 'Swinging or dropping into the hang suddenly.'),
      T('Bloquer la respiration.', 'Holding your breath.')
    ]
  },

  breathing_360: {
    muscles: T('Diaphragme, gainage profond', 'Diaphragm, deep core'),
    labels: [T('Inspire 4 s : le ventre et les flancs gonflent', 'Inhale 4 s: belly & sides expand'), T('Expire 6 s : tout redescend', 'Exhale 6 s: everything settles')],
    view: 'front',
    dur: 10,
    fig: {
      props: [FLOOR, box(70, 100, 60, 8), { t: 'line', a: [74, 108], b: [74, 137], w: 3 }, { t: 'line', a: [126, 108], b: [126, 137], w: 3 }, { t: 'belly', c: [100, 82], a: [10, 9], b: [17, 13] }],
      a: { h: [100, 34], n: [100, 45], p: [100, 96], s1: [87, 48], s2: [113, 48], q1: [92, 96], q2: [108, 96], e1: [82, 70], w1: [88, 84], e2: [118, 70], w2: [112, 84], k1: [86, 104], f1: [86, 135], k2: [114, 104], f2: [114, 135] },
      b: { e1: [78, 70], w1: [83, 84], e2: [122, 70], w2: [117, 84] },
      inhaleFirst: true
    },
    setup: T('Assis ou allongé, mains posées sur le bas des côtes, sur les côtés de la taille.',
      'Sit or lie down, hands on your lower ribs, at the sides of your waist.'),
    steps: [
      T('Inspire par le nez 4 secondes : gonfle le ventre, les flancs et le bas du dos dans tes mains.', 'Breathe in through your nose for 4 seconds: expand your belly, sides and lower back into your hands.'),
      T('Les épaules et la poitrine ne bougent pas.', 'Your shoulders and chest stay still.'),
      T('Expire lentement 6 secondes par la bouche, les côtes redescendent.', 'Breathe out slowly for 6 seconds through your mouth, ribs settling down.')
    ],
    breathe: T('4 s d’inspiration, 6 s d’expiration.', '4 s in, 6 s out.'),
    mistakes: [
      T('Hausser les épaules en inspirant.', 'Lifting your shoulders as you breathe in.'),
      T('Ne gonfler que le ventre vers l’avant : pense « 360° ».', 'Only pushing the belly forward: think “360°”.')
    ]
  },

  // ---------- Alternatives ----------
  goblet_squat: {
    muscles: T('Quadriceps, fessiers', 'Quads, glutes'),
    labels: [T('Debout, haltère contre la poitrine', 'Standing, weight at chest'), T('Assieds-toi entre tes talons', 'Sit down between your heels')],
    fig: {
      props: [FLOOR, box(90, 131, 16, 5), { t: 'db', at: 'w1', v: true }],
      a: { h: [101, 33], n: [100, 44], p: [100, 86], e1: [106, 66], w1: [110, 54], e2: [104, 66], w2: [108, 54], k1: [103, 110], f1: [99, 133], k2: [101, 110], f2: [97, 133] },
      b: { h: [102, 60], n: [99, 71], p: [86, 108], e1: [108, 92], w1: [114, 79], e2: [106, 92], w2: [112, 79], k1: [112, 106], k2: [110, 107] }
    },
    setup: T('Tiens un haltère vertical contre la poitrine. Pieds largeur d’épaules, talons calés sur de petits disques.',
      'Hold a dumbbell vertically against your chest. Feet shoulder-width, heels raised on small plates.'),
    steps: [
      T('Poitrine haute, descends comme pour t’asseoir entre tes talons.', 'Chest up, lower as if sitting down between your heels.'),
      T('Descends jusqu’à une profondeur confortable, dos droit.', 'Go down to a comfortable depth with a straight back.'),
      T('Pousse dans tout le pied pour remonter.', 'Push through your whole foot to stand up.')
    ],
    breathe: T('Inspire en descendant, souffle en remontant.', 'Breathe in going down, out coming up.'),
    mistakes: [T('Genoux qui rentrent.', 'Knees caving in.'), T('Dos qui s’arrondit en bas.', 'Back rounding at the bottom.')]
  },

  knee_plank: {
    muscles: T('Abdominaux profonds', 'Deep abs'),
    labels: [T('Avant-bras et genoux au sol', 'Forearms and knees down'), T('Rentre le bassin, serre les fessiers', 'Tuck pelvis, squeeze glutes')],
    dur: 4,
    fig: {
      props: [FLOOR],
      a: { h: [52, 105], n: [62, 110], p: [110, 120], e1: [63, 133], w1: [86, 133], e2: [61, 133], w2: [84, 133], k1: [137, 132], f1: [162, 128], k2: [135, 132], f2: [160, 128] },
      b: { p: [110, 115] }
    },
    setup: T('Avant-bras au sol, coudes sous les épaules, genoux au sol.', 'Forearms on the floor, elbows under shoulders, knees down.'),
    steps: [
      T('Rentre le bassin (coccyx vers le sol) et serre les fessiers.', 'Tuck your pelvis (tailbone down) and squeeze your glutes.'),
      T('Ligne droite de la tête aux genoux. Tiens en respirant.', 'Straight line from head to knees. Hold while breathing.')
    ],
    breathe: T('Respiration calme.', 'Calm breathing.'),
    mistakes: [T('Ventre qui s’affaisse (dos creusé).', 'Belly sagging (arched back).')]
  },

  db_rdl: {
    muscles: T('Ischio-jambiers, fessiers', 'Hamstrings, glutes'),
    labels: [T('Debout, haltères devant les cuisses', 'Standing, weights at thighs'), T('Hanches en arrière, stop aux genoux', 'Hips back, stop at knees')],
    fig: {
      props: [FLOOR, { t: 'db', at: 'w1' }],
      a: { h: [101, 33], n: [100, 44], p: [100, 86], e1: [102, 66], w1: [103, 87], e2: [100, 66], w2: [101, 87], k1: [102, 110], f1: [101, 135], k2: [100, 110], f2: [99, 135] },
      b: { h: [123, 56], n: [115, 63], p: [84, 90], e1: [115, 84], w1: [114, 106], e2: [113, 84], w2: [112, 106], k1: [100, 112], k2: [98, 112] }
    },
    setup: T('Debout, haltères devant les cuisses, genoux souples.', 'Stand with dumbbells in front of your thighs, knees soft.'),
    steps: [
      T('Pousse les hanches loin en arrière, dos plat.', 'Push your hips far back, back flat.'),
      T('Fais glisser les haltères le long des cuisses jusqu’aux genoux, pas plus bas.', 'Slide the dumbbells down your thighs to your knees, no lower.'),
      T('Serre les fessiers pour revenir debout.', 'Squeeze your glutes to stand back up.')
    ],
    breathe: T('Inspire en descendant, souffle en remontant.', 'Breathe in going down, out coming up.'),
    mistakes: [T('Arrondir le dos.', 'Rounding your back.'), T('Plier les genoux comme un squat.', 'Bending the knees like a squat.')]
  },

  step_up: {
    muscles: T('Fessiers, quadriceps', 'Glutes, quads'),
    labels: [T('Un pied sur le banc', 'One foot on the bench'), T('Monte en poussant sur ce pied', 'Stand up on that foot')],
    fig: {
      props: [FLOOR, box(108, 115, 54, 22), { t: 'db', at: 'w1' }],
      a: { h: [90, 37], n: [90, 48], p: [92, 88], e1: [91, 68], w1: [92, 88], e2: [89, 68], w2: [90, 88], k1: [114, 86], f1: [125, 113], k2: [92, 112], f2: [90, 135] },
      b: { h: [121, 15], n: [121, 26], p: [122, 66], e1: [121, 46], w1: [122, 66], e2: [119, 46], w2: [120, 66], k1: [124, 90], k2: [118, 90], f2: [116, 113] }
    },
    setup: T('Face à un banc stable, haltères le long du corps. Pose tout un pied sur le banc.', 'Face a sturdy bench, dumbbells at your sides. Put one whole foot on the bench.'),
    steps: [
      T('Pousse dans le pied posé sur le banc pour monter (sans t’aider de l’autre jambe).', 'Push through the foot on the bench to stand up (don’t push off the back leg).'),
      T('Redescends lentement en 3 secondes.', 'Lower slowly over 3 seconds.'),
      T('Toutes les reps d’une jambe, puis l’autre.', 'All reps on one leg, then the other.')
    ],
    breathe: T('Souffle en montant.', 'Breathe out as you step up.'),
    mistakes: [T('Genou qui rentre vers l’intérieur.', 'Knee caving inwards.'), T('Se propulser avec la jambe du bas.', 'Bouncing off the bottom leg.')]
  }
};

export const hasGuide = (id) => !!G[id];

// Nom affichable d'un exercice (programme, routine, rameur ou alternative)
const ALT_NAMES = {
  goblet_squat: T('Goblet squat', 'Goblet squat'),
  knee_plank: T('Planche sur les genoux', 'Kneeling plank'),
  db_rdl: T('Soulevé de terre roumain', 'Romanian deadlift'),
  step_up: T('Step-up sur banc', 'Bench step-up')
};

function findItem(id) {
  for (const w of Object.values(WORKOUTS)) {
    for (const p of w.pairs) {
      for (const ex of p.exercises) if (ex.id === id) return { name: ex.name, sub: ex.full, cue: ex.cue, equipment: ex.equipment, dose: `${ex.sets} × ${ex.repRange[0]}${ex.repRange[1] !== ex.repRange[0] ? '–' + ex.repRange[1] : ''} ${ex.timed ? 's' : 'reps'}`, altId: ex.altId, alternative: ex.alternative, tone: 'gym' };
    }
  }
  if (id === 'rower') return { name: ROWER.title, sub: `${ROWER.targetWatts} · ${ROWER.targetSpm}`, cue: ROWER.cues[0], dose: L('Damper ', 'Damper ') + ROWER.damper, tone: 'row' };
  for (const r of Object.values(ROUTINES)) {
    const s = r.steps.find((x) => x.id === id);
    if (s) return { name: s.name, cue: s.cue, dose: s.dose, tone: ROUTINES.desk.steps.includes(s) ? 'desk' : 'core' };
  }
  if (ALT_NAMES[id]) return { name: resolve(ALT_NAMES[id]), sub: L('Alternative', 'Alternative'), tone: 'gym' };
  return null;
}

export const guideName = (id) => findItem(id)?.name || id;

// Listes de navigation (précédent / suivant)
export function guideList(key) {
  if (WORKOUTS[key]) return WORKOUTS[key].pairs.flatMap((p) => p.exercises.map((e) => e.id));
  if (ROUTINES[key]) return ROUTINES[key].steps.map((s) => s.id);
  if (key === 'rower') return ['rower'];
  if (key === 'all') return [...guideList('A'), ...guideList('B'), 'rower', ...guideList('desk'), ...guideList('floor')];
  return [];
}

// ------------------------------------------------------------
// Rendu SVG
// ------------------------------------------------------------
const KS = '0 0 1 1;.45 0 .55 1;0 0 1 1;.45 0 .55 1;0 0 1 1';
const KT = '0;.12;.42;.56;.88;1';
const r1 = (v) => Math.round(v * 10) / 10;

function anim(attr, a, b, dur) {
  if (a === b) return '';
  return `<animate attributeName="${attr}" values="${a};${a};${b};${b};${a};${a}" keyTimes="${KT}" calcMode="spline" keySplines="${KS}" dur="${dur}s" repeatCount="indefinite"/>`;
}

function seg(A, B, j1, j2, cls, w, dur, animate) {
  const a1 = A[j1], a2 = A[j2], b1 = B[j1], b2 = B[j2];
  if (!a1 || !a2) return '';
  let s = `<line class="${cls}" x1="${a1[0]}" y1="${a1[1]}" x2="${a2[0]}" y2="${a2[1]}" stroke-width="${w}">`;
  if (animate) s += anim('x1', a1[0], b1[0], dur) + anim('y1', a1[1], b1[1], dur) + anim('x2', a2[0], b2[0], dur) + anim('y2', a2[1], b2[1], dur);
  return s + '</line>';
}

function moveG(inner, a, b, dur, animate) {
  let s = `<g transform="translate(${a[0]} ${a[1]})">`;
  if (animate && (a[0] !== b[0] || a[1] !== b[1])) {
    s += `<animateTransform attributeName="transform" type="translate" values="${a.join(' ')};${a.join(' ')};${b.join(' ')};${b.join(' ')};${a.join(' ')};${a.join(' ')}" keyTimes="${KT}" calcMode="spline" keySplines="${KS}" dur="${dur}s" repeatCount="indefinite"/>`;
  }
  return s + inner + '</g>';
}

function fullPose(base, over = {}) {
  const P = { ...base, ...over };
  P.s1 = over.s1 || base.s1 || P.n;
  P.s2 = over.s2 || base.s2 || P.n;
  P.q1 = over.q1 || base.q1 || P.p;
  P.q2 = over.q2 || base.q2 || P.p;
  // Si le cou bouge sans épaules définies, les épaules suivent
  if (!base.s1) { P.s1 = P.n; P.s2 = P.n; }
  if (!base.q1) { P.q1 = P.p; P.q2 = P.p; }
  return P;
}

function propSvg(pr, A, B, dur, animate) {
  switch (pr.t) {
    case 'floor': return '<line class="fg-floor" x1="0" y1="138" x2="200" y2="138"/>';
    case 'line': return `<line class="fg-prop ${pr.cls || ''}" x1="${pr.a[0]}" y1="${pr.a[1]}" x2="${pr.b[0]}" y2="${pr.b[1]}" stroke-width="${pr.w || 3}"/>`;
    case 'rect': return `<rect class="fg-box" x="${pr.x}" y="${pr.y}" width="${pr.w}" height="${pr.h}" rx="2"/>`;
    case 'circle': return `<circle class="fg-prop" cx="${pr.c[0]}" cy="${pr.c[1]}" r="${pr.r}" stroke-width="3" fill="none"/>`;
    case 'pad': {
      const inner = '<circle class="fg-pad" cx="0" cy="0" r="5"/>';
      if (pr.a) return moveG(inner, pr.a, pr.a, dur, false);
      const a = [A[pr.at][0], A[pr.at][1] + (pr.dy || 0)], b = [B[pr.at][0], B[pr.at][1] + (pr.dy || 0)];
      return moveG(inner, a, b, dur, animate);
    }
    case 'db': {
      const big = pr.big ? 1.3 : 1;
      const inner = pr.v
        ? `<g transform="scale(${big})"><line class="fg-db" x1="0" y1="-7" x2="0" y2="7" stroke-width="2.5"/><rect class="fg-dbp" x="-4" y="-10" width="8" height="5" rx="1.5"/><rect class="fg-dbp" x="-4" y="5" width="8" height="5" rx="1.5"/></g>`
        : `<g transform="scale(${big})"><line class="fg-db" x1="-7" y1="0" x2="7" y2="0" stroke-width="2.5"/><rect class="fg-dbp" x="-10" y="-4" width="5" height="8" rx="1.5"/><rect class="fg-dbp" x="5" y="-4" width="5" height="8" rx="1.5"/></g>`;
      return moveG(inner, A[pr.at], B[pr.at], dur, animate);
    }
    case 'bar': return moveG('<line class="fg-db" x1="-10" y1="0" x2="10" y2="0" stroke-width="3"/>', A[pr.at], B[pr.at], dur, animate);
    case 'seat': return moveG('<rect class="fg-box" x="-10" y="2" width="20" height="5" rx="2"/>', A[pr.at], B[pr.at], dur, animate);
    case 'plate': {
      const inner = '<line class="fg-db" x1="-10" y1="-14" x2="10" y2="14" stroke-width="5"/>';
      const a = [A[pr.at][0] + 4, A[pr.at][1] - 2], b = [B[pr.at][0] + 4, B[pr.at][1] - 2];
      return moveG(inner, a, b, dur, animate);
    }
    case 'cable': {
      const a = A[pr.to], b = B[pr.to];
      let s = `<line class="fg-cable" x1="${pr.from[0]}" y1="${pr.from[1]}" x2="${a[0]}" y2="${a[1]}">`;
      if (animate) s += anim('x2', a[0], b[0], dur) + anim('y2', a[1], b[1], dur);
      return s + '</line>';
    }
    case 'belly': {
      let s = `<ellipse class="fg-belly" cx="${pr.c[0]}" cy="${pr.c[1]}" rx="${pr.a[0]}" ry="${pr.a[1]}">`;
      if (animate) s += anim('rx', pr.a[0], pr.b[0], dur) + anim('ry', pr.a[1], pr.b[1], dur);
      return s + '</ellipse>';
    }
    default: return '';
  }
}

function svgFigure(fig, dur, mode) {
  // mode : 'anim' | 'a' | 'b'
  const base = fullPose(fig.a);
  const end = fullPose(fig.a, fig.b);
  const A = mode === 'b' ? end : base;
  const B = mode === 'a' ? base : end;
  const animate = mode === 'anim';
  const back = fig.props.filter((p) => !['db', 'bar', 'pad', 'plate', 'belly'].includes(p.t) || (p.t === 'pad' && p.a));
  const front = fig.props.filter((p) => !back.includes(p));
  let s = back.map((p) => propSvg(p, A, B, dur, animate)).join('');
  // Côté éloigné (pâle)
  s += '<g class="fg-far">';
  s += seg(A, B, 'q2', 'k2', 'fg-limb', 6, dur, animate) + seg(A, B, 'k2', 'f2', 'fg-limb', 6, dur, animate);
  s += seg(A, B, 's2', 'e2', 'fg-limb', 5.5, dur, animate) + seg(A, B, 'e2', 'w2', 'fg-limb', 5.5, dur, animate);
  s += '</g>';
  // Tronc et tête
  s += seg(A, B, 'n', 'p', 'fg-limb', 8, dur, animate);
  s += seg(A, B, 'n', 's1', 'fg-limb', 6, dur, animate) + seg(A, B, 'n', 's2', 'fg-limb', 6, dur, animate);
  s += seg(A, B, 'p', 'q1', 'fg-limb', 7, dur, animate) + seg(A, B, 'p', 'q2', 'fg-limb', 7, dur, animate);
  let head = `<circle class="fg-head" cx="${A.h[0]}" cy="${A.h[1]}" r="8">`;
  if (animate) head += anim('cx', A.h[0], B.h[0], dur) + anim('cy', A.h[1], B.h[1], dur);
  s += head + '</circle>';
  // Côté proche
  s += seg(A, B, 'q1', 'k1', 'fg-limb', 6.5, dur, animate) + seg(A, B, 'k1', 'f1', 'fg-limb', 6.5, dur, animate);
  s += front.map((p) => propSvg(p, A, B, dur, animate)).join('');
  s += seg(A, B, 's1', 'e1', 'fg-limb', 6, dur, animate) + seg(A, B, 'e1', 'w1', 'fg-limb', 6, dur, animate);
  return s;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function figureHtml(id, { compact = false } = {}) {
  const g = G[id];
  if (!g) return '';
  const dur = g.dur || 3.2;
  const labels = g.labels.map(resolve);
  if (compact) {
    return raw(`<svg class="fig fig-mini" viewBox="0 0 200 145" aria-hidden="true">${svgFigure(g.fig, dur, reducedMotion() ? 'b' : 'anim')}</svg>`);
  }
  if (reducedMotion()) {
    return html`<div class="fig-pair">
      ${[['a', 1], ['b', 2]].map(([m, n]) => html`<figure><svg class="fig" viewBox="0 0 200 145" aria-hidden="true">${raw(svgFigure(g.fig, dur, m))}</svg><figcaption><i>${n}</i>${labels[n - 1]}</figcaption></figure>`)}
    </div>`;
  }
  // Légendes synchronisées avec l'animation (étape 1 / étape 2)
  const op = (show) => `<animate attributeName="opacity" values="${show ? '1;0;1' : '0;1;0'}" keyTimes="0;.3;.72" calcMode="discrete" dur="${dur}s" repeatCount="indefinite"/>`;
  return html`<div class="fig-wrap">
    <svg class="fig" viewBox="0 0 200 145" role="img" aria-label="${labels.join(' → ')}">${raw(svgFigure(g.fig, dur, 'anim'))}</svg>
    <div class="fig-steps">
      ${raw(`<svg viewBox="0 0 200 18" class="fig-cap" aria-hidden="true">
        <g>${op(true)}<circle cx="9" cy="9" r="8" class="fg-num"/><text x="9" y="12.5" text-anchor="middle" class="fg-numt">1</text><text x="22" y="13" class="fg-capt">${escText(labels[0])}</text></g>
        <g opacity="0">${op(false)}<circle cx="9" cy="9" r="8" class="fg-num"/><text x="9" y="12.5" text-anchor="middle" class="fg-numt">2</text><text x="22" y="13" class="fg-capt">${escText(labels[1])}</text></g>
      </svg>`)}
    </div>
  </div>`;
}
const escText = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------
// Feuille « Comment faire »
// ------------------------------------------------------------
export function guideSheet(sheet) {
  const id = sheet.id;
  const g = G[id];
  const item = findItem(id);
  if (!g || !item) return html`<div class="sheet-head"><h3>?</h3><button class="icon-btn" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button></div>`;
  const list = guideList(sheet.list || '');
  const pos = list.indexOf(id);
  const prev = pos > 0 ? list[pos - 1] : null;
  const next = pos >= 0 && pos < list.length - 1 ? list[pos + 1] : null;
  const R = (x) => resolve(x);
  return html`<div class="sheet-head">
      <div class="guide-title tone-${item.tone}">
        <span class="eyebrow">${L('Comment faire', 'How to do it')}${pos >= 0 && list.length > 1 ? ` · ${pos + 1}/${list.length}` : ''}</span>
        <h3>${item.name}</h3>
        ${item.sub && item.sub !== item.name ? html`<small>${item.sub}</small>` : ''}
      </div>
      <button class="icon-btn" data-act="close" aria-label="${L('Fermer', 'Close')}">${icon('x')}</button>
    </div>
    <div class="guide tone-${item.tone}">
      ${figureHtml(id)}
      <div class="guide-tags">
        ${item.dose ? html`<span class="tag tag-accent">${icon('clock')} ${item.dose}</span>` : ''}
        <span class="tag">${icon('heart')} ${R(g.muscles)}</span>
        ${item.equipment ? html`<span class="tag">${icon('dumbbell')} ${item.equipment}</span>` : ''}
      </div>

      <section class="g-block">
        <h4>${icon('info')} ${L('Mise en place', 'Set-up')}</h4>
        <p>${R(g.setup)}</p>
      </section>

      <section class="g-block">
        <h4>${icon('play')} ${L('Le mouvement', 'The movement')}</h4>
        <ol class="g-steps">${g.steps.map((s) => html`<li>${R(s)}</li>`)}</ol>
      </section>

      <section class="g-block g-breathe">
        <h4>${icon('leaf')} ${L('Respiration', 'Breathing')}</h4>
        <p>${R(g.breathe)}</p>
      </section>

      <section class="g-block g-avoid">
        <h4>${icon('x')} ${L('À éviter', 'Avoid')}</h4>
        <ul>${g.mistakes.map((m) => html`<li>${R(m)}</li>`)}</ul>
      </section>

      ${item.cue ? html`<section class="g-block g-spine"><h4>${icon('shield')} ${L('Règle Spine-First', 'Spine-First rule')}</h4><p>${item.cue}</p></section>` : ''}
      ${g.tip ? html`<p class="g-tip">${icon('spark')} ${R(g.tip)}</p>` : ''}
      ${item.altId && G[item.altId] ? html`<button class="row g-alt" data-act="guide" data-v="${item.altId}">
        <span class="row-ic">${icon('swap')}</span>
        <span class="row-main"><b>${L('Machine prise ? Alternative', 'Machine taken? Alternative')}</b><span>${item.alternative}</span></span>${icon('right')}</button>` : ''}
    </div>
    ${list.length > 1 ? html`<div class="guide-nav">
      <button class="btn btn-soft" data-act="guide" data-v="${prev ? `${prev}|${sheet.list}` : ''}" ${prev ? '' : 'disabled'}>${icon('left')} ${prev ? guideName(prev) : L('Début', 'Start')}</button>
      <button class="btn btn-soft" data-act="guide" data-v="${next ? `${next}|${sheet.list}` : ''}" ${next ? '' : 'disabled'}>${next ? guideName(next) : L('Fin', 'End')} ${icon('right')}</button>
    </div>` : ''}`;
}

// Petit bouton « ? » réutilisable
export const howBtn = (id, list = '', label = '') => hasGuide(id)
  ? html`<button class="how-btn" data-act="guide" data-v="${id}|${list}" aria-label="${L('Comment faire', 'How to do it')}">${icon('info')}${label ? html`<span>${label}</span>` : ''}</button>`
  : '';
