// ============================================================
// Guides d'exécution : figure animée (2 positions) + consignes pas à pas
// Les figures sont des bonshommes vus de profil, dessinés en SVG.
// Articulations : h tête · n cou/épaule · p hanche · e coude · w main
// k genou · f pied (1 = côté proche, 2 = côté éloigné, plus pâle)
// t1/t2 (optionnels) : pointe du pied, f devient alors la cheville
// toe: [dx1, dx2] : raccourci, pointe à dx du pied sur la même hauteur
// s1/s2, q1/q2 (optionnels) : épaules / hanches écartées pour les vues de face.
// ============================================================

import { T, L, resolve } from './i18n.js';
import { html, raw } from './lib.js';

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
    plain: T('À plat ventre sur un banc incliné, tire deux haltères.', 'Face down on a sloped bench, pull two dumbbells up.'),
    kit: T('Un banc dont le dossier se règle en pente, et deux haltères (petits poids à main).', 'A bench with a tilting back rest, and two dumbbells (short hand weights).'),
    muscles: T('Haut du dos, grand dorsal, arrière d’épaule, biceps', 'Upper back, lats, rear shoulders, biceps'),
    labels: [T('Bras tendus', 'Arms long'), T('Coudes vers les hanches', 'Elbows to hips')],
    fig: {
      props: [FLOOR, ...benchIncline(66, 112, 126, 80), { t: 'db', at: 'w1' }],
      a: { h: [133, 66], n: [123, 72], p: [72, 100], e1: [124, 93], w1: [124, 113], e2: [120, 93], w2: [120, 113], k1: [60, 119], f1: [48, 135], k2: [56, 120], f2: [42, 135] },
      b: { e1: [104, 62], w1: [106, 83], e2: [102, 64], w2: [104, 84] }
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
    plain: T('Allongé en pente, pousse deux haltères vers le plafond.', 'Lying back on a slope, push two dumbbells up.'),
    kit: T('Un banc dont le dossier se règle en pente, et deux haltères.', 'A bench with a tilting back rest, and two dumbbells.'),
    muscles: T('Haut des pectoraux, avant d’épaule, triceps', 'Upper chest, front shoulders, triceps'),
    labels: [T('Haltères à la poitrine', 'Weights at chest'), T('Pousse vers le plafond', 'Press to the ceiling')],
    fig: {
      props: [FLOOR, { t: 'line', a: [46, 76], b: [96, 106], w: 7 }, { t: 'line', a: [96, 106], b: [126, 106], w: 7 }, { t: 'line', a: [100, 108], b: [100, 137], w: 3 }, { t: 'db', at: 'w1' }],
      a: { h: [52, 66], n: [60, 73], p: [98, 98], e1: [73, 91], w1: [79, 71], e2: [70, 91], w2: [76, 71], k1: [128, 97], f1: [132, 135], k2: [125, 98], f2: [138, 135] },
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
    plain: T('Un pied derrière sur un banc, plie la jambe avant.', 'Back foot on a bench, bend your front leg.'),
    kit: T('Un banc plat à hauteur de genou. Deux haltères légers, ou rien au début.', 'A flat, knee-high bench. Two light dumbbells, or no weight at first.'),
    muscles: T('Fessiers, quadriceps (jambe avant)', 'Glutes, quads (front leg)'),
    labels: [T('Debout', 'Standing'), T('Descends le genou arrière', 'Drop the back knee')],
    fig: {
      toe: [-9, 0],
      props: [FLOOR, box(140, 112, 44, 25), { t: 'db', at: 'w1' }],
      a: { h: [109, 30], n: [108, 41], p: [110, 82], e1: [108, 62], w1: [108, 82], e2: [106, 62], w2: [106, 82], k1: [95.1, 106.9], f1: [88, 135], k2: [123.2, 106.7], f2: [150, 110] },
      b: { h: [107, 53], n: [108, 64], p: [112, 104], e1: [108, 85], w1: [108, 105], e2: [106, 85], w2: [106, 105], k1: [83.1, 106.4], k2: [128.6, 126.5] }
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
    plain: T('Sur le dos, allonge un bras et la jambe opposée.', 'On your back, reach out one arm and the opposite leg.'),
    kit: T('Un tapis de sol.', 'A floor mat.'),
    muscles: T('Abdominaux profonds (anti-cambrure)', 'Deep abs (anti-arching)'),
    labels: [T('Table : bras et genoux en l’air', 'Tabletop: arms & knees up'), T('Allonge bras et jambe opposés', 'Reach opposite arm & leg')],
    fig: {
      props: [FLOOR, { t: 'line', a: [30, 136], b: [170, 136], w: 3, cls: 'mat' }],
      a: { h: [54, 126], n: [65, 128], p: [110, 128], e1: [66, 107], w1: [67, 86], e2: [63, 107], w2: [64, 86], k1: [112, 100], f1: [136, 100], k2: [110, 101], f2: [134, 101] },
      b: { e1: [48, 116], w1: [28, 120], k2: [136, 118], f2: [162, 124] }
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
    plain: T('Assis, lève les bras sur les côtés comme des ailes.', 'Seated, lift your arms out to the sides like wings.'),
    kit: T('Un banc plat et deux haltères légers.', 'A flat bench and two light dumbbells.'),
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
    plain: T('Assis, tire une barre d’en haut jusqu’à la poitrine.', 'Seated, pull a bar from overhead down to your chest.'),
    kit: T('Siège avec un boudin pour les cuisses et une longue barre pendue à un câble.', 'Seat with a thigh pad and a long bar hanging from a cable.'),
    muscles: T('Grand dorsal, haut du dos, biceps', 'Lats, upper back, biceps'),
    labels: [T('Bras tendus', 'Arms straight'), T('Barre au haut de la poitrine', 'Bar to upper chest')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, box(84, 107, 34, 6), { t: 'line', a: [100, 113], b: [100, 137], w: 3 }, { t: 'pad', a: [128, 94] }, { t: 'line', a: [160, 4], b: [160, 137], w: 4 }, { t: 'line', a: [104, 4], b: [160, 4], w: 3 }, { t: 'cable', from: [104, 4], to: 'w1' }, { t: 'bar', at: 'w1' }],
      a: { h: [94, 55], n: [96, 66], p: [100, 104], e1: [100, 44], w1: [103, 23], e2: [98, 44], w2: [101, 23], k1: [128, 102], f1: [130, 135], k2: [126, 103], f2: [126, 135] },
      b: { e1: [91, 87], w1: [106, 72], e2: [89, 87], w2: [104, 72] }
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
    plain: T('Assis, pousse deux haltères au-dessus de ta tête.', 'Seated, push two dumbbells up over your head.'),
    kit: T('Un banc avec le dossier presque droit, et deux haltères.', 'A bench with the back rest almost upright, and two dumbbells.'),
    muscles: T('Épaules, triceps', 'Shoulders, triceps'),
    labels: [T('Haltères aux épaules', 'Weights at shoulders'), T('Pousse au-dessus de la tête', 'Press overhead')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, box(84, 107, 34, 6), { t: 'line', a: [110, 108], b: [104, 52], w: 7 }, { t: 'line', a: [100, 113], b: [100, 137], w: 3 }, { t: 'db', at: 'w1' }],
      a: { h: [95, 51], n: [97, 62], p: [100, 103], e1: [106, 80], w1: [110, 60], e2: [103, 81], w2: [107, 61], k1: [128, 102], f1: [130, 135], k2: [126, 103], f2: [126, 135] },
      b: { e1: [102, 42], w1: [103, 22], e2: [99, 42], w2: [100, 22] }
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
    plain: T('Assis, plie les genoux pour ramener les talons.', 'Seated, bend your knees to pull your heels under you.'),
    kit: T('Siège avec un rouleau derrière les chevilles et un boudin sur les cuisses.', 'Seat with a roller behind your ankles and a pad on top of your thighs.'),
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
    plain: T('Assis en arrière, repousse une plateforme des pieds.', 'Leaning back in a seat, push a platform with your feet.'),
    kit: T('Siège incliné face à une grande plaque pour les pieds, qui glisse sur des rails.', 'Reclined seat facing a big foot plate that slides on rails.'),
    muscles: T('Quadriceps, fessiers', 'Quads, glutes'),
    labels: [T('Jambes presque tendues', 'Legs almost straight'), T('Stop avant que le bassin décolle', 'Stop before hips lift')],
    fig: {
      props: [FLOOR, { t: 'line', a: [44, 74], b: [80, 116], w: 7 }, { t: 'line', a: [80, 116], b: [98, 116], w: 7 }, { t: 'line', a: [70, 118], b: [70, 137], w: 3 }, { t: 'line', a: [100, 128], b: [186, 60], w: 3, cls: 'rail' }, { t: 'line', a: [100, 128], b: [100, 137], w: 3 }, { t: 'line', a: [184, 62], b: [184, 137], w: 3 }, { t: 'plate', at: 'f1' }],
      a: { h: [43, 70], n: [52, 79], p: [84, 108], e1: [72, 104], w1: [86, 116], k1: [109.1, 88.2], f1: [138, 80], e2: [70, 106], w2: [84, 118], k2: [107.1, 90.2], f2: [136, 82] },
      b: { k1: [96.7, 78.6], f1: [124, 91], k2: [94.7, 80.6], f2: [122, 93] }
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
    plain: T('Marche bien droit avec un poids dans une seule main.', 'Walk tall with a weight in one hand only.'),
    kit: T('Un seul haltère lourd et quelques mètres libres pour marcher.', 'One heavy dumbbell and a few clear metres to walk.'),
    muscles: T('Obliques, gainage latéral, avant-bras', 'Obliques, side core, grip'),
    labels: [T('Grand, épaules à niveau', 'Tall, shoulders level'), T('Petits pas lents', 'Small slow steps')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, { t: 'db', at: 'w1', big: true }],
      a: { h: [100, 34], n: [100, 45], p: [100, 88], e1: [100, 66], w1: [100, 88], e2: [108, 65], w2: [118, 83], k1: [108, 110], f1: [114, 135], k2: [94, 111], f2: [88, 135] },
      b: { k1: [94, 111], f1: [88, 135], k2: [108, 110], f2: [114, 135], e2: [92, 65], w2: [85, 85] }
    },
    setup: T('Un seul haltère lourd dans une main, l’autre main libre.', 'One heavy dumbbell in one hand, the other hand free.'),
    steps: [
      T('Tiens-toi droit, épaules à la même hauteur, abdos gainés.', 'Stand tall, shoulders level, abs braced.'),
      T('Marche lentement à petits pas pendant le chrono.', 'Walk slowly with small steps while the timer runs.'),
      T('Change de main quand le chrono annonce l’autre côté.', 'Switch hands when the timer calls the other side.')
    ],
    breathe: T('Respire normalement, sans relâcher le gainage.', 'Breathe normally, without letting go of the brace.'),
    mistakes: [
      T('Pencher vers l’haltère (ou à l’opposé).', 'Leaning towards the weight (or away from it).'),
      T('Hausser l’épaule qui porte.', 'Shrugging the loaded shoulder.')
    ]
  },

  rower: {
    plain: T('Pousse avec les jambes, puis tire la poignée vers toi.', 'Push with your legs, then pull the handle to you.'),
    kit: T('Long rail avec un siège qui glisse, et une poignée reliée à une grosse roue.', 'Long rail with a sliding seat, and a handle attached to a big round wheel.'),
    muscles: T('Jambes, fessiers, dos, bras', 'Legs, glutes, back, arms'),
    labels: [T('Attaque : jambes pliées', 'Catch: knees bent'), T('Fin : jambes, buste, bras', 'Finish: legs, body, arms')],
    dur: 2.6,
    fig: {
      props: [{ t: 'line', a: [30, 120], b: [186, 120], w: 3, cls: 'rail' }, { t: 'circle', c: [30, 104], r: 16 }, { t: 'line', a: [62, 102], b: [68, 120], w: 4 }, { t: 'line', a: [30, 120], b: [30, 137], w: 3 }, { t: 'line', a: [182, 120], b: [182, 137], w: 3 }, FLOOR, { t: 'cable', from: [36, 91], to: 'w1' }, { t: 'seat', at: 'p' }],
      a: { h: [71, 61], n: [77, 71], p: [90, 112], e1: [63.8, 86], w1: [44, 89], k1: [75.4, 83.5], f1: [66, 112], e2: [61.8, 86], w2: [42, 89], k2: [73.4, 83.5], f2: [64, 112] },
      b: { h: [138, 60], n: [135, 71], p: [125, 112], e1: [141.6, 89.9], w1: [122, 94], k1: [94.4, 102.5], f1: [66, 112], e2: [139.6, 89.9], w2: [120, 94], k2: [92.4, 102.5], f2: [64, 112] }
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
    plain: T('Sur le dos, genoux pliés, monte les hanches.', 'On your back with knees bent, lift your hips.'),
    kit: T('Un tapis de sol.', 'A floor mat.'),
    muscles: T('Fessiers', 'Glutes'),
    labels: [T('Dos au sol', 'Back on the floor'), T('Hanches en haut, serre 3 s', 'Hips up, squeeze 3 s')],
    fig: {
      props: [FLOOR, { t: 'line', a: [30, 136], b: [170, 136], w: 3, cls: 'mat' }],
      a: { h: [50, 127], n: [61, 128], p: [104, 128], e1: [82, 131], w1: [102, 131], k1: [122.9, 106], f1: [140, 133], e2: [80, 132], w2: [100, 132], k2: [120.9, 107], f2: [138, 134] },
      b: { n: [61, 127], p: [100, 109], k1: [128.4, 103.2], k2: [126.4, 104.2] }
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
    plain: T('À quatre pattes, tends un bras et la jambe opposée.', 'On all fours, reach out one arm and the opposite leg.'),
    kit: T('Un tapis de sol, pour le confort des genoux.', 'A floor mat, to cushion your knees.'),
    muscles: T('Gainage du dos, fessiers, épaules', 'Back stabilisers, glutes, shoulders'),
    labels: [T('À quatre pattes, dos plat', 'All fours, flat back'), T('Bras + jambe opposée, tiens 5 s', 'Opposite arm + leg, hold 5 s')],
    dur: 3.6,
    fig: {
      props: [FLOOR],
      a: { h: [60, 86], n: [70, 92], p: [118, 92], e1: [71, 112], w1: [72, 133], e2: [69, 112], w2: [70, 133], k1: [120, 132], f1: [150, 133], k2: [118, 132], f2: [148, 133] },
      b: { e1: [50, 88], w1: [30, 86], k2: [155, 91], f2: [184, 92] }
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
    plain: T('Sur le côté, genoux au sol, décolle les hanches.', 'On your side, knees down, lift your hips.'),
    kit: T('Un tapis de sol.', 'A floor mat.'),
    muscles: T('Obliques, gainage latéral', 'Obliques, side core'),
    labels: [T('Sur le côté, coude sous l’épaule', 'On your side, elbow under shoulder'), T('Monte les hanches et tiens', 'Lift hips and hold')],
    fig: {
      props: [FLOOR],
      a: { h: [52, 106], n: [63, 111.5], p: [104, 130], e1: [62, 133], w1: [84, 133], e2: [83.4, 106.4], w2: [97, 121], k1: [131, 131], f1: [143, 113], k2: [129, 130], f2: [141, 112] },
      b: { h: [51, 104], n: [62, 109], p: [103, 121], e2: [81, 100], w2: [97, 112] }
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
    plain: T('Un genou au sol, avance doucement les hanches.', 'One knee down, gently move your hips forward.'),
    kit: T('Un coussin ou un tapis plié sous le genou.', 'A cushion or folded mat under your knee.'),
    muscles: T('Étirement : psoas / avant de hanche', 'Stretch: hip flexor / front of hip'),
    labels: [T('Un genou au sol, buste droit', 'One knee down, torso tall'), T('Bassin rentré, hanche vers l’avant', 'Tuck pelvis, hips forward')],
    dur: 4,
    fig: {
      toe: [0, 9],
      props: [FLOOR],
      a: { h: [100, 49], n: [100, 60], p: [100, 100], e1: [104, 80], w1: [109, 99], e2: [106, 80], w2: [116, 97], k1: [94, 133], f1: [66, 135], k2: [126, 100], f2: [126, 135] },
      b: { h: [106, 49], n: [106, 60], p: [107, 101], e1: [106, 40], w1: [104, 20], e2: [111, 80], w2: [120, 97], k2: [132, 101], f2: [128, 135] }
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
    plain: T('Suspends-toi à une barre et laisse ton dos s’étirer.', 'Hang from a bar and let your back stretch out.'),
    kit: T('Une barre fixe en hauteur, et une marche pour l’atteindre.', 'A fixed overhead bar, and a step to reach it.'),
    muscles: T('Décompression de la colonne, épaules, prise', 'Spine decompression, shoulders, grip'),
    labels: [T('Accroche-toi, bras tendus', 'Grab the bar, arms straight'), T('Relâche tout, laisse-toi pendre', 'Relax, let yourself hang')],
    dur: 4,
    fig: {
      props: [FLOOR, { t: 'line', a: [60, 14], b: [140, 14], w: 4 }, { t: 'line', a: [62, 14], b: [62, 137], w: 3 }, { t: 'line', a: [138, 14], b: [138, 137], w: 3 }],
      a: { h: [100, 47], n: [100, 58], p: [100, 97], s1: [88, 60], s2: [112, 60], q1: [94, 98], q2: [106, 98], e1: [84, 39], w1: [82, 17], e2: [116, 39], w2: [118, 17], k1: [94, 114], f1: [94, 129], k2: [106, 114], f2: [106, 129] },
      b: { h: [100, 52], n: [100, 63], p: [100, 102], s1: [88, 62], s2: [112, 62], q1: [94, 103], q2: [106, 103], e1: [84, 40], e2: [116, 40], k1: [94, 119], f1: [94, 134], k2: [106, 119], f2: [106, 134] }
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
    plain: T('Assis, gonfle le ventre et les côtés, puis souffle.', 'Seated, fill your belly and sides, then breathe out.'),
    kit: T('Une chaise, ou un tapis pour t’allonger.', 'A chair, or a mat to lie on.'),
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
    plain: T('Accroupis-toi avec un haltère contre la poitrine.', 'Squat down holding a dumbbell against your chest.'),
    kit: T('Un haltère, et deux petits disques plats à glisser sous les talons.', 'One dumbbell, and two small flat weight plates to put under your heels.'),
    muscles: T('Quadriceps, fessiers', 'Quads, glutes'),
    labels: [T('Debout, haltère contre la poitrine', 'Standing, weight at chest'), T('Assieds-toi entre tes talons', 'Sit down between your heels')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, box(90, 131, 16, 5), { t: 'db', at: 'w1', v: true }],
      a: { h: [101, 33], n: [100, 44], p: [99, 85], e1: [107, 66], w1: [115, 50], k1: [106, 109], f1: [99, 133], e2: [105, 66], w2: [113, 50], k2: [104, 109], f2: [97, 133] },
      b: { h: [103, 60], n: [99, 69], p: [86, 107], e1: [107, 91], w1: [116, 76], k1: [110.7, 110.9], e2: [105, 91], w2: [114, 76], k2: [108.7, 110.9] }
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
    plain: T('Sur les avant-bras et les genoux, tiens le corps droit.', 'On forearms and knees, hold your body straight.'),
    kit: T('Un tapis de sol.', 'A floor mat.'),
    muscles: T('Abdominaux profonds', 'Deep abs'),
    labels: [T('Avant-bras et genoux au sol', 'Forearms and knees down'), T('Rentre le bassin, serre les fessiers', 'Tuck pelvis, squeeze glutes')],
    dur: 4,
    fig: {
      props: [FLOOR],
      a: { h: [52, 105], n: [62, 110], p: [110, 131], e1: [63, 133], w1: [86, 133], e2: [61, 133], w2: [84, 133], k1: [137, 132], f1: [162, 130], k2: [135, 132], f2: [160, 130] },
      b: { p: [110, 122] }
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
    plain: T('Debout, penche-toi en reculant les fesses, dos plat.', 'Standing, push your hips back and lean, back flat.'),
    kit: T('Deux haltères.', 'Two dumbbells.'),
    muscles: T('Ischio-jambiers, fessiers', 'Hamstrings, glutes'),
    labels: [T('Debout, haltères devant les cuisses', 'Standing, weights at thighs'), T('Hanches en arrière, stop aux genoux', 'Hips back, stop at knees')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, { t: 'db', at: 'w1' }],
      a: { h: [101, 33], n: [100, 44], p: [99, 85], e1: [102, 66], w1: [105, 87], e2: [100, 66], w2: [103, 87], k1: [102, 110], f1: [101, 135], k2: [100, 110], f2: [99, 135] },
      b: { h: [123, 56], n: [115, 63], p: [83, 90], e1: [115, 84], w1: [114, 106], e2: [113, 84], w2: [112, 106], k1: [99, 111], k2: [97, 111] }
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
    plain: T('Monte sur un banc en poussant sur une seule jambe.', 'Step up onto a bench, pushing with one leg.'),
    kit: T('Un banc ou une caisse stable, à hauteur de genou au maximum. Haltères en option.', 'A sturdy bench or box, knee-high at most. Dumbbells are optional.'),
    muscles: T('Fessiers, quadriceps', 'Glutes, quads'),
    labels: [T('Un pied sur le banc', 'One foot on the bench'), T('Monte en poussant sur ce pied', 'Stand up on that foot')],
    fig: {
      toe: [9, 9],
      props: [FLOOR, box(108, 115, 54, 22), { t: 'db', at: 'w1' }],
      a: { h: [90, 37], n: [90, 48], p: [92, 88], e1: [91, 68], w1: [92, 88], e2: [89, 68], w2: [90, 88], k1: [117, 88.5], f1: [122, 113], k2: [92, 112], f2: [90, 135] },
      b: { h: [119, 14], n: [119, 24], p: [120, 64], e1: [119, 44], w1: [120, 64], e2: [117, 44], w2: [118, 64], k1: [125.9, 88.3], k2: [117, 89], f2: [116, 113] }
    },
    setup: T('Face à un banc stable, haltères le long du corps. Pose tout un pied sur le banc.', 'Face a sturdy bench, dumbbells at your sides. Put one whole foot on the bench.'),
    steps: [
      T('Pousse dans le pied posé sur le banc pour monter (sans t’aider de l’autre jambe).', 'Push through the foot on the bench to stand up (don’t push off the back leg).'),
      T('Redescends lentement en 3 secondes.', 'Lower slowly over 3 seconds.'),
      T('Toutes les reps d’une jambe, puis l’autre.', 'All reps on one leg, then the other.')
    ],
    breathe: T('Souffle en montant.', 'Breathe out as you step up.'),
    mistakes: [T('Genou qui rentre vers l’intérieur.', 'Knee caving inwards.'), T('Se propulser avec la jambe du bas.', 'Bouncing off the bottom leg.')]
  },

  // ---------- Exercices sans machine ----------
  incline_pushup: {
    plain: T('Mains sur un banc, plie les bras et repousse.', 'Hands on a bench, bend your arms and push away.'),
    kit: T('Un banc calé contre un mur, ou une table solide. Plus c’est haut, plus c’est facile.', 'A bench against a wall, or a sturdy table. The higher it is, the easier it gets.'),
    muscles: T('Pectoraux, avant d’épaule, triceps, abdos', 'Chest, front shoulders, triceps, abs'),
    labels: [T('Bras tendus, corps droit', 'Arms straight, body in a line'), T('Poitrine vers le bord du banc', 'Chest to the edge of the bench')],
    fig: {
      props: [FLOOR, box(34, 104, 46, 33)],
      a: { h: [63.9, 52.6], n: [72.4, 61], p: [102.2, 90.6], e1: [67.7, 81.5], w1: [60, 101], k1: [122.1, 110.3], f1: [142, 130], t1: [151, 135], e2: [65.7, 81.5], w2: [58, 101], k2: [120.1, 110.3], f2: [140, 130], t2: [149, 135] },
      b: { h: [43.7, 80.6], n: [54.4, 86], p: [91.9, 104.9], e1: [75.4, 86.7], w1: [60, 101], k1: [117, 117.4], f1: [142, 130], t1: [151, 135], e2: [73.4, 86.7], w2: [58, 101], k2: [115, 117.4], f2: [140, 130], t2: [149, 135] }
    },
    setup: T('Pose les mains au bord du banc, un peu plus larges que les épaules. Recule les pieds jusqu’à former une ligne droite de la tête aux talons.',
      'Put your hands on the edge of the bench, a little wider than your shoulders. Walk your feet back until you form a straight line from head to heels.'),
    steps: [
      T('Serre les fessiers et le ventre : ton corps est une planche.', 'Squeeze your glutes and belly: your body is a plank.'),
      T('Plie les coudes en 2 à 3 secondes, un peu vers l’arrière, et approche la poitrine du bord.', 'Bend your elbows over 2 to 3 seconds, angled slightly back, and bring your chest towards the edge.'),
      T('Repousse le banc jusqu’aux bras tendus, sans que les hanches bougent en premier.', 'Push the bench away until your arms are straight, without your hips moving first.')
    ],
    breathe: T('Inspire en descendant, souffle en poussant.', 'Breathe in as you lower, out as you push.'),
    mistakes: [
      T('Laisser le ventre tomber et le bas du dos se creuser.', 'Letting your belly drop and your lower back arch.'),
      T('Ouvrir les coudes à 90° ou rentrer la tête dans les épaules.', 'Flaring your elbows to 90° or shrugging up to your ears.')
    ],
    tip: T('Trop dur ? Choisis un appui plus haut : table, puis mur.', 'Too hard? Use something higher: a table, then a wall.')
  },

  sit_to_stand: {
    plain: T('Lève-toi d’une chaise, puis rassieds-toi lentement.', 'Stand up from a chair, then sit back down slowly.'),
    kit: T('Une chaise stable ou un banc, à hauteur de genou. Aucune charge.', 'A stable chair or a bench, about knee height. No weight.'),
    muscles: T('Quadriceps, fessiers', 'Quads, glutes'),
    labels: [T('Assis au bord, bras devant', 'Sit near the edge, arms forward'), T('Debout, grand et droit', 'Stand up tall')],
    fig: {
      props: [FLOOR, box(66, 108, 36, 5), { t: 'line', a: [68, 108], b: [65, 66], w: 5 }, { t: 'line', a: [69, 113], b: [69, 137], w: 3 }, { t: 'line', a: [99, 113], b: [99, 137], w: 3 }],
      a: { h: [98, 51], n: [94, 62], p: [84, 103], e1: [114, 66], w1: [134, 69], k1: [111, 104.2], f1: [108, 131], t1: [119, 135], e2: [114, 67], w2: [133.5, 69], k2: [109, 104.2], f2: [106, 131], t2: [117, 135] },
      b: { h: [108, 25], n: [107, 36], p: [107, 78], e1: [110, 57], w1: [115, 77], k1: [112.6, 104.4], f1: [108, 131], t1: [119, 135], e2: [108, 57], w2: [113, 77], k2: [110.6, 104.4], f2: [106, 131], t2: [117, 135] }
    },
    setup: T('Assieds-toi au bord de la chaise, calée contre un mur. Pieds largeur de hanches, à plat, juste sous les genoux. Bras tendus devant toi.',
      'Sit near the edge of a chair that’s against a wall. Feet hip-width apart, flat, right under your knees. Arms out in front of you.'),
    steps: [
      T('Penche le buste un peu en avant, dos long.', 'Lean your torso slightly forward, back long.'),
      T('Pousse dans tout le pied et lève-toi en 2 secondes, genoux dans l’axe des orteils.', 'Push through your whole foot and stand up over 2 seconds, knees in line with your toes.'),
      T('En haut, tiens-toi droit et serre les fessiers, sans te cambrer.', 'At the top, stand tall and squeeze your glutes, without arching.'),
      T('Recule les fesses et rassieds-toi en 3 secondes, sans te laisser tomber.', 'Reach your hips back and sit down over 3 seconds, without dropping.')
    ],
    breathe: T('Souffle en te levant, inspire en t’asseyant.', 'Breathe out as you stand, in as you sit.'),
    mistakes: [
      T('Genoux ou chevilles qui s’effondrent vers l’intérieur.', 'Knees or ankles rolling inwards.'),
      T('Arrondir le dos ou prendre de l’élan.', 'Rounding your back or using momentum.')
    ],
    tip: T('Trop dur ? Ajoute un coussin ferme sur la chaise ou pousse un peu avec les mains.', 'Too hard? Put a firm cushion on the chair or help a little with your hands.')
  },

  prone_w: {
    plain: T('À plat ventre, décolle les bras pliés du sol.', 'Face down, lift your bent arms off the floor.'),
    kit: T('Un tapis de sol, et une petite serviette pliée sous le front.', 'A floor mat, and a small folded towel under your forehead.'),
    muscles: T('Milieu du dos (entre les omoplates), arrière d’épaule', 'Mid-back (between shoulder blades), rear shoulders'),
    labels: [T('Bras en W posés au sol', 'Arms in a W on the floor'), T('Seuls les bras décollent', 'Only your arms lift')],
    fig: {
      props: [FLOOR, { t: 'line', a: [30, 136], b: [180, 136], w: 3, cls: 'mat' }, { t: 'above', label: T('Vu d’en haut', 'From above') }],
      a: { h: [50, 127], n: [62, 128], p: [104, 129], e1: [82, 133], w1: [62, 133], e2: [81, 132], w2: [60, 132], k1: [131, 131], f1: [158, 133], k2: [129, 130], f2: [156, 132] },
      b: { e1: [80, 117], w1: [60, 114], e2: [77, 115], w2: [57, 112] }
    },
    setup: T('Allonge-toi à plat ventre, front posé sur la serviette. Coudes pliés près des côtes, mains à hauteur de tête : vus d’en haut, tes bras dessinent un W. Jambes relâchées.',
      'Lie face down, forehead on the towel. Elbows bent near your ribs, hands level with your head: from above, your arms draw a W. Legs relaxed.'),
    steps: [
      T('Rentre un peu le ventre et garde le bassin lourd au sol.', 'Gently draw your belly in and keep your hips heavy on the floor.'),
      T('Serre les omoplates l’une vers l’autre, puis décolle les coudes et les mains de quelques centimètres.', 'Squeeze your shoulder blades together, then lift your elbows and hands a few centimetres.'),
      T('Tiens 2 secondes, puis repose lentement.', 'Hold for 2 seconds, then lower slowly.')
    ],
    breathe: T('Souffle en levant les bras, inspire en les reposant.', 'Breathe out as you lift your arms, in as you lower them.'),
    mistakes: [
      T('Relever la tête ou la poitrine : le bas du dos se cambre.', 'Lifting your head or chest: it makes your lower back arch.'),
      T('Hausser les épaules vers les oreilles.', 'Shrugging your shoulders up to your ears.')
    ],
    tip: T('Le mouvement est tout petit. Si ton dos tire, glisse un coussin plat sous le ventre.', 'It’s a tiny movement. If you feel your lower back, slide a flat cushion under your belly.')
  },

  calf_raise: {
    plain: T('Debout, une main au mur, monte sur la pointe des pieds.', 'Standing, one hand on a wall, rise onto your toes.'),
    kit: T('Un mur pour l’équilibre. Aucun matériel.', 'A wall for balance. No equipment.'),
    muscles: T('Mollets, muscles de la voûte du pied', 'Calves, arch muscles of the foot'),
    labels: [T('Pieds à plat, grand', 'Feet flat, stand tall'), T('Talons hauts, chevilles droites', 'Heels high, ankles straight')],
    dur: 4,
    fig: {
      props: [FLOOR, { t: 'line', a: [140, 4], b: [140, 137], w: 6 }, { t: 'arrow', a: [84, 131], b: [84, 115] }],
      a: { h: [100, 24], n: [100, 35], p: [100, 77], e1: [115, 48.2], w1: [135, 48], e2: [98, 56], w2: [98, 77], k1: [100, 103.5], f1: [98, 130], t1: [112, 135], k2: [98, 103.5], f2: [96, 130], t2: [110, 135] },
      b: { h: [105, 15], n: [105, 26], p: [105, 68], e1: [115.7, 42.9], e2: [103, 47], w2: [103, 68], k1: [106, 94.5], f1: [105, 121], k2: [104, 94.5], f2: [103, 121] }
    },
    setup: T('Debout face au mur, une main posée dessus pour l’équilibre. Pieds parallèles, largeur de hanches, orteils à plat.',
      'Stand facing a wall, one hand on it for balance. Feet parallel, hip-width apart, toes flat.'),
    steps: [
      T('Appuie sur la base du gros orteil et du petit orteil, et remonte la voûte du pied sans crisper les orteils.', 'Press through the base of your big toe and little toe, and lift your arch without curling your toes.'),
      T('Monte les talons en 2 secondes, bien à la verticale.', 'Raise your heels over 2 seconds, straight up.'),
      T('Tiens 1 seconde en haut : chevilles droites, voûte haute.', 'Hold 1 second at the top: ankles straight, arches high.'),
      T('Redescends en 3 secondes sans laisser la voûte s’écraser.', 'Lower over 3 seconds without letting your arch collapse.')
    ],
    breathe: T('Souffle en montant, inspire en descendant.', 'Breathe out going up, in going down.'),
    mistakes: [
      T('Laisser la cheville rouler vers l’intérieur (regarde surtout le pied droit).', 'Letting your ankle roll inwards (watch your right foot especially).'),
      T('Rebondir ou pencher tout le corps vers le mur.', 'Bouncing or leaning your whole body into the wall.')
    ],
    tip: T('Fais-le pieds nus devant un miroir : tu verras tout de suite si la voûte s’affaisse.', 'Do it barefoot by a mirror: you’ll see right away if your arch drops.')
  },

  hip_thrust: {
    plain: T('Haut du dos sur un banc, monte les hanches.', 'Upper back on a bench, lift your hips.'),
    kit: T('Un banc plat calé contre un mur, un haltère et une serviette pour les hanches.', 'A flat bench against a wall, a dumbbell, and a towel to pad your hips.'),
    muscles: T('Fessiers, arrière des cuisses', 'Glutes, back of thighs'),
    labels: [T('Fesses basses, dos calé au banc', 'Hips low, back on the bench'), T('Hanches hautes, serre les fessiers', 'Hips high, squeeze your glutes')],
    fig: {
      props: [FLOOR, box(24, 103, 38, 34), { t: 'db', at: 'w1' }],
      a: { h: [51, 89], n: [60, 97], p: [88, 128], e1: [79.2, 102.6], w1: [92, 118], k1: [109.2, 111.3], f1: [130, 130], t1: [141, 135], e2: [77.2, 102.6], w2: [90, 118], k2: [107.2, 111.3], f2: [128, 130], t2: [139, 135] },
      b: { h: [51, 94], n: [62, 98], p: [103, 100], e1: [81, 91.8], w1: [101, 91], k1: [129.9, 102], e2: [79, 91.8], w2: [99, 91], k2: [127.9, 102] }
    },
    setup: T('Assieds-toi par terre, bas des omoplates contre le bord du banc. Pieds à plat, largeur de hanches. Pose l’haltère sur le pli des hanches et tiens-le à deux mains.',
      'Sit on the floor with the bottom of your shoulder blades against the edge of the bench. Feet flat, hip-width apart. Rest the dumbbell on the crease of your hips and hold it with both hands.'),
    steps: [
      T('Descends les côtes vers le bassin et rentre un peu le menton.', 'Pull your ribs down towards your hips and tuck your chin slightly.'),
      T('Pousse dans tout le pied et monte les hanches jusqu’à aligner épaules, hanches et genoux.', 'Push through your whole feet and lift your hips until shoulders, hips and knees line up.'),
      T('En haut, les tibias sont verticaux. Serre les fessiers 1 à 2 secondes.', 'At the top, your shins are vertical. Squeeze your glutes for 1 to 2 seconds.'),
      T('Redescends en 2 secondes, côtes toujours basses.', 'Lower over 2 seconds, ribs still down.')
    ],
    breathe: T('Souffle en montant, inspire en descendant.', 'Breathe out as you lift, in as you lower.'),
    mistakes: [
      T('Monter trop haut en creusant le bas du dos.', 'Going too high by arching your lower back.'),
      T('Jeter la tête en arrière : regarde devant toi.', 'Throwing your head back: keep looking ahead.')
    ],
    tip: T('Commence sans haltère. Tu dois sentir les fessiers, pas le bas du dos.', 'Start without the dumbbell. You should feel your glutes, not your lower back.')
  },

  side_plank: {
    plain: T('Sur le côté, tiens le corps droit sur un coude.', 'On your side, hold your body straight on one elbow.'),
    kit: T('Un tapis de sol.', 'A floor mat.'),
    muscles: T('Obliques, gainage latéral, côté des hanches', 'Obliques, side core, outer hips'),
    labels: [T('Coude sous l’épaule, jambes tendues', 'Elbow under shoulder, legs straight'), T('Monte les hanches et tiens', 'Lift hips and hold')],
    dur: 4,
    fig: {
      props: [FLOOR],
      a: { h: [46, 106], n: [57, 111], p: [98, 130], e1: [56, 133], w1: [77, 133], e2: [77.5, 106.3], w2: [91, 121], k1: [124.5, 132], f1: [151, 133], k2: [123, 130], f2: [150, 130] },
      b: { h: [44.4, 106.1], n: [56, 109], p: [96.7, 119.3], e2: [74.7, 99.4], w2: [91, 111], k1: [123.9, 126.1], k2: [123, 124] }
    },
    setup: T('Allonge-toi sur le côté, coude juste sous l’épaule, avant-bras au sol devant toi. Jambes tendues, pieds l’un sur l’autre, main libre sur la hanche.',
      'Lie on your side, elbow right under your shoulder, forearm on the floor in front of you. Legs straight, feet stacked, free hand on your hip.'),
    steps: [
      T('Serre le ventre et les fessiers, et repousse le sol avec l’avant-bras.', 'Tighten your belly and glutes, and push the floor away with your forearm.'),
      T('Monte les hanches jusqu’à une ligne droite de la tête aux pieds.', 'Lift your hips until you form a straight line from head to feet.'),
      T('Tiens en respirant, puis redescends doucement et change de côté.', 'Hold while breathing, then lower gently and switch sides.')
    ],
    breathe: T('Respiration calme, ne bloque pas.', 'Calm breathing, don’t hold your breath.'),
    mistakes: [
      T('Hanches qui tombent ou qui partent en arrière.', 'Hips dropping or drifting backwards.'),
      T('Épaule écrasée vers l’oreille.', 'Shoulder sinking up into your ear.')
    ],
    tip: T('Trop dur ? Plie les genoux et prends appui dessus, ou pose un pied devant l’autre.', 'Too hard? Bend your knees and rest on them, or put one foot in front of the other.')
  }
};

export const hasGuide = (id) => !!G[id];

/** Textes du guide dans la langue courante, ou null. */
export function guide(id) {
  const g = G[id];
  if (!g) return null;
  const { plain, kit, muscles, labels, setup, steps, breathe, mistakes, tip } = g;
  return resolve({ plain, kit, muscles, labels, setup, steps, breathe, mistakes, tip });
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

function fullPose(fig, over = {}) {
  const base = fig.a;
  const P = { ...base, ...over };
  P.s1 = over.s1 || base.s1 || P.n;
  P.s2 = over.s2 || base.s2 || P.n;
  P.q1 = over.q1 || base.q1 || P.p;
  P.q2 = over.q2 || base.q2 || P.p;
  // Si le cou bouge sans épaules définies, les épaules suivent
  if (!base.s1) { P.s1 = P.n; P.s2 = P.n; }
  if (!base.q1) { P.q1 = P.p; P.q2 = P.p; }
  if (fig.toe) [1, 2].forEach((i) => { if (fig.toe[i - 1]) P['t' + i] = [P['f' + i][0] + fig.toe[i - 1], P['f' + i][1]]; });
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
    case 'arrow': {
      // Flèche verticale vers le haut
      const [x, y] = pr.a, y2 = pr.b[1];
      return `<path class="fg-limb" d="M${x} ${y}V${y2}M${x - 4} ${y2 + 5}L${x} ${y2}L${x + 4} ${y2 + 5}" stroke-width="2.5"/>`;
    }
    case 'above': {
      // Médaillon « vu du dessus » : allongé, bras en W
      const l = (d, w) => `<path class="fg-limb" d="${d}" stroke-width="${w}" stroke-linejoin="round"/>`;
      return `<g><rect class="fg-box" x="92" y="6" width="102" height="82" rx="6"/><text class="fg-capt" x="126" y="19">${escText(resolve(pr.label))}</text>${l('M116 50H146', 7)}${l('M146 50L166 45L186 44M146 50L166 55L186 56', 5)}${l('M99 31L114 29L118 44V56L114 71L99 69', 4.5)}<circle class="fg-head" cx="107" cy="50" r="6"/></g>`;
    }
    default: return '';
  }
}

function svgFigure(fig, dur, mode) {
  // mode : 'anim' | 'a' | 'b'
  const base = fullPose(fig);
  const end = fullPose(fig, fig.b);
  const A = mode === 'b' ? end : base;
  const B = mode === 'a' ? base : end;
  const animate = mode === 'anim';
  const back = fig.props.filter((p) => !['db', 'bar', 'pad', 'plate', 'belly'].includes(p.t) || (p.t === 'pad' && p.a));
  const front = fig.props.filter((p) => !back.includes(p)).map((p) => (mode === 'b' && p.t === 'belly' ? { ...p, a: p.b } : p));
  let s = back.map((p) => propSvg(p, A, B, dur, animate)).join('');
  // Côté éloigné (pâle)
  s += '<g class="fg-far">';
  s += seg(A, B, 'q2', 'k2', 'fg-limb', 6, dur, animate) + seg(A, B, 'k2', 'f2', 'fg-limb', 6, dur, animate) + seg(A, B, 'f2', 't2', 'fg-limb', 5, dur, animate);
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
  s += seg(A, B, 'q1', 'k1', 'fg-limb', 6.5, dur, animate) + seg(A, B, 'k1', 'f1', 'fg-limb', 6.5, dur, animate) + seg(A, B, 'f1', 't1', 'fg-limb', 5, dur, animate);
  s += front.map((p) => propSvg(p, A, B, dur, animate)).join('');
  s += seg(A, B, 's1', 'e1', 'fg-limb', 6, dur, animate) + seg(A, B, 'e1', 'w1', 'fg-limb', 6, dur, animate);
  return s;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function figureHtml(id, { compact = false, mode } = {}) {
  const g = G[id];
  if (!g) return '';
  const dur = g.dur || 3.2;
  const labels = g.labels.map(resolve);
  if (compact || mode) {
    return raw(`<svg class="fig fig-mini" viewBox="0 0 200 145" aria-hidden="true">${svgFigure(g.fig, dur, mode || (reducedMotion() ? 'b' : 'anim'))}</svg>`);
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

// Petit bouton « ? » réutilisable
