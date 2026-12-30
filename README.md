# Cairn

Une application de sport pour les dos fragiles. Tu choisis quelque chose de concret à refaire (une journée en montagne avec un sac, porter sans y penser, ramer fort, voyager sans te raidir). Cairn découpe la route en repères. Chaque repère prouvé par ton carnet devient une pierre.

Français et anglais, hors ligne, sans compte ni serveur : les données restent sur le téléphone.

## Comment ça marche

- **Une question par jour** : « ton dos t'a empêché de faire quelque chose ? » (non, un peu, oui). Pas de note de douleur.
- **Une étape par jour** : une marche, un gros morceau (renfo, endurance ou routine au sol), des pauses debout. La semaine vise cinq marches, deux renfos et une sortie d'endurance ; un jour raté glisse.
- **Un juge calme** : un mauvais jour suspend les hausses. Seul un motif répété (deux jours freinés sur sept) allège la suite.
- **Des essais plutôt que des soupçons** : quatre semaines, deux avec et deux sans, dans un ordre tiré au sort, puis un test statistique.
- **Un plan de crise** en trois paliers, franchis selon les réponses et non selon le calendrier.
- **Des séances mains libres** : la voix annonce, compte, lance le repos et enchaîne.
- **Rappels** par fichier `.ics`, puisqu'un site statique ne peut pas envoyer de notifications.
- **Rameur Concept2** : watts et cadence en direct par Bluetooth (PM5, Chrome ou Edge). Facultatif, et testé seulement avec un moniteur simulé.

Cairn n'est pas un avis médical. Difficulté à uriner, entrejambe engourdi ou perte de force soudaine dans une jambe : appeler le 15 ou le 112.

## Code

Modules JavaScript natifs, sans dépendance ni compilation.

| Fichier | Rôle |
|---|---|
| `js/engine.js` | Le moteur, en fonctions pures : juge, doses, séances, crise, essais |
| `js/route.js` | Destinations, repères, pierres |
| `js/map.js` | La carte : relief calculé, courbes de niveau, sentier |
| `js/moves.js`, `js/guides.js` | Mouvements, familles, fiches et poses |
| `js/figures.js` | Figures vectorielles animées |
| `js/session.js` | Séance plein écran et voix |
| `js/views.js`, `js/app.js` | Écrans, actions, rendu |
| `js/store.js` | Stockage (`cairn_v1`), import de l'ancienne version |
| `js/erg.js`, `js/calendar.js` | PM5 et fichier calendrier |

Les données de la version précédente (`health_os_*`) sont copiées au premier lancement et ne sont pas modifiées.

## Essayer et tester

```sh
python3 -m http.server     # puis http://localhost:8000
npm test                   # moteur, simulation du hasard, trames PM5, calendrier
npm run e2e                # parcours complets, Playwright requis
```

`test/noise.test.mjs` simule un dos sur lequel l'entraînement n'a aucun effet, avec des variations quotidiennes réalistes. Il vérifie que le hasard ne freine presque jamais le plan et n'accuse presque jamais une activité.

`test/reach.test.mjs` suit le plan jour après jour et vérifie que chaque destination est atteignable.

Polices : Barlow et Barlow Condensed, licence OFL (`fonts/OFL.txt`).
