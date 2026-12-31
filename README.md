# Cairn

Une application de sport pour les dos fragiles, avec un seul programme : trois soirs par semaine, environ 35 minutes, en salle. Elle décide des exercices, des charges et des étapes. Chaque progrès prouvé par le carnet devient une pierre.

Français et anglais, hors ligne, sans compte ni serveur : les données restent sur le téléphone.

## Le programme

Chaque séance a la même forme :

1. **Le socle dos**, cinq minutes, toujours : bird-dog, gainage latéral, dead bug, pont fessier. Il reste même quand la douleur est partie.
2. **Quatre exercices de muscle**, en alternant deux séances A et B.
3. **Une fin** qui dépend de l'étape.

| Étape | Jusqu'à | Muscle | Fin de séance |
|---|---|---|---|
| Prêt pour le ski (facultative) | la sortie, préparée sur six semaines | 2 séries faciles | tapis en pente, équilibre |
| Tronc solide | 36 séances | 3 séries, 2 ou 3 répétitions en réserve | porter une charge d'une main |
| Muscle | sans fin | 3 séries dures et propres, à son rythme | porter, ou épaules et bras |

Après le ski, poitrine, dos, cuisses et hanches reçoivent chacun neuf séries par semaine. Le développé incliné et le rowing s'alternent au même banc. Aucune séance ne dépasse 36 minutes : la fin cède d'abord.

## Ce que l'application décide seule

- **Une question par jour** : « ton dos t'a empêché de faire quelque chose ? » (non, un peu, oui). Un mauvais jour suspend les hausses, deux en une semaine allègent la suite.
- **Une séance ratée glisse** au lendemain, sans jamais deux soirs de suite et sans rien à rattraper.
- **Pas le temps** : dix minutes de socle à la maison.
- **Les répétitions vraiment faites** se corrigent pendant le repos ou à la fin : la charge ne monte que sur du vrai.
- **Une pierre attend le lendemain** : elle se pose si le dos n'a pas arrêté la personne.
- **Une grande marche le week-end**, de 30 à 60 minutes avant le ski, 45 ensuite. Les autres jours de repos, une petite marche si on veut.
- **Un exercice qui fait mal deux fois** est remplacé pendant six semaines.
- **Avant le ski** : une dernière semaine légère, puis deux jours de repos.
- **Une crise** : un plan en trois paliers, franchis selon les réponses et non selon le calendrier.
- **Mains libres** : la voix annonce, compte, lance le repos et enchaîne. À l'étape muscle, elle ne compte plus les gros exercices : une touche quand la série est finie.
- **Rappels** par fichier `.ics`, puisqu'un site statique ne peut pas envoyer de notifications.

Cairn n'est pas un avis médical. Difficulté à uriner, entrejambe engourdi ou perte de force soudaine dans une jambe : appeler le 15 ou le 112.

## Code

Modules JavaScript natifs, sans dépendance ni compilation.

| Fichier | Rôle |
|---|---|
| `js/engine.js` | Le moteur, en fonctions pures : juge, étapes, séances, charges, crise |
| `js/route.js` | Les trois étapes, les repères, les pierres |
| `js/map.js` | La carte : relief calculé, courbes de niveau, sentier |
| `js/moves.js`, `js/guides.js` | Mouvements, remplaçants, fiches et poses |
| `js/figures.js` | Figures vectorielles animées |
| `js/session.js` | Séance plein écran et voix |
| `js/views.js`, `js/app.js` | Écrans, actions, rendu |
| `js/store.js` | Stockage (`cairn_v1`), import de l'ancienne version |
| `js/calendar.js` | Fichier calendrier |

Les données de la version précédente (`health_os_*`) sont copiées au premier lancement et ne sont pas modifiées.

Les haltères de la salle sont supposés aller de 1 en 1 kg jusqu'à 10, puis de 2 en 2 : c'est la constante `RACK` de `js/moves.js`.

## Essayer et tester

```sh
python3 -m http.server     # puis http://localhost:8000
npm test                   # moteur, programme simulé jour par jour, calendrier
npm run e2e                # parcours complets, Playwright requis
```

`test/plan.test.mjs` suit le programme jour après jour, puis le malmène : semaines ratées, une séance par semaine, dos souvent gêné, crise la semaine du ski, sortie déplacée ou annulée.

`test/noise.test.mjs` simule un dos sur lequel l'entraînement n'a aucun effet, avec des variations quotidiennes réalistes. Il vérifie que le hasard ne freine presque jamais le programme.

Polices : Barlow et Barlow Condensed, licence OFL (`fonts/OFL.txt`).
