# Health OS

Une appli pour **s’entraîner sans réveiller un dos fragile** (L4-L5). Chaque matin tu notes ton dos de 0 à 10, elle te donne une seule séance, et ta note du lendemain juge cette séance.

PWA en français et en anglais, 100 % hors-ligne, sans compte : tout reste sur le téléphone.

## L’écran

- **La question du matin.** Dos de 0 à 10, puis le temps disponible (10, 20 ou 35 min) et le lieu (salle ou maison).
- **La séance du jour.** Chaque mouvement est montré par une figure animée et une phrase simple ; le nom vient ensuite. Toucher une carte ouvre la fiche : matériel et comment le reconnaître, mise en place, étapes, respiration, erreurs, remplaçants.
- **La colonne.** Une vertèbre par jour, aujourd’hui à la base. Largeur : minutes d’entraînement. Couleur : ton dos le lendemain matin. La toucher ouvre le journal, où l’on corrige une note ou supprime une séance.
- **Ce que ton dos m’apprend.** Des comptes (« 3 fois sur 4 »), affichés à partir de 5 séances suivies d’une réponse.

## La séance

Un mouvement à la fois. Les trois premières fois, sa démonstration s’affiche avant de commencer (« Je le connais » la masque). Un tap termine une série : *Facile / Bien / Dur*. Minuteurs automatiques, annonces vocales, écran allumé, reprise après fermeture. « Ça fait mal » arrête le mouvement et l’allège la fois suivante.

## Les règles (`js/brain.js`)

| Situation | Effet |
| --- | --- |
| Dos à 6 ou plus | Respiration et mouvements au sol, rien d’autre |
| Dos à 4–5, ou montée nette depuis la veille | Mouvements à faible contrainte lombaire, mêmes charges |
| Toutes les séries réussies **et** dos tranquille le lendemain | Charge +1 cran |
| Dos moins bien le lendemain (+2 points, à 3 ou plus) | Seuls les suspects sont allégés : les mouvements les plus contraignants du jour et ceux qui venaient de monter |
| Dos à peine moins bien (4 → 5) | Rien n’augmente |
| Deux réveils de suite avec le même mouvement | Retour au mouvement plus doux de sa famille |
| Plusieurs séances propres (3 au poids du corps, 4 avec charge) | Passage au mouvement suivant |
| Séance réussie mais pas de réponse le lendemain | Charge maintenue |
| Trois jours d’entraînement d’affilée | Soin du dos |

Le rameur suit une seule feuille de route, de 70–80 W à 170–180 W, à 18–20 coups/min. Départ à 80–90 W : +1 palier après deux séances bien passées, −1 après un réveil.

Tout est recalculé depuis l’historique : corriger une note ou supprimer une séance corrige la suite.

Ce n’est pas un outil médical. Douleur dans la jambe, engourdissement ou faiblesse : l’appli suspend les séances et renvoie vers un professionnel.

## Installation

Ouvre le site dans Safari (**Partager → Sur l’écran d’accueil**) ou Chrome (**⋮ → Installer l’application**). Pense à exporter une sauvegarde de temps en temps (Réglages).

## Technique

HTML, CSS et modules JavaScript natifs : aucune dépendance, aucun build, GitHub Pages sert le dossier tel quel.

- `js/brain.js` règles (fonctions pures) · `js/moves.js` mouvements, échelles, rameur · `js/guides.js` figures et fiches · `js/spine.js` la colonne · `js/home.js` écran et feuilles · `js/session.js` mode séance · `js/store.js` données · `js/app.js` actions
- Données : `localStorage`, clés `health_os_*`. Les séances, charges et pesées des versions précédentes sont reprises.
- Tests : `npm test` (règles) et `node test/e2e.cjs` (parcours complets, nécessite Playwright).
- En local : `python3 -m http.server`, puis http://localhost:8000.
- À chaque modification de fichiers, incrémenter `CACHE` dans `sw.js`.
- Police Archivo, licence OFL (`fonts/OFL.txt`).
