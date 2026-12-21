# La Patrouille des Petits Héros

Jeux éducatifs en français pour apprendre à lire, à écrire et à compter.
L'application marche sur téléphone, sur tablette et sur ordinateur.

## Les jeux

- **Les lettres** : écouter le son d'une lettre et la retrouver.
- **Les syllabes** : lire des syllabes et des mots simples.
- **Écrire** : écrire des mots.
- **Compter** : compter des objets alignés.
- **Calculer** : additions et soustractions.
- **Les questions** : répondre à des questions.
- **Les formes** : trier par couleur, par forme et par taille.
- **Mon petit œil voit** : écouter le début d'un mot et trouver un mot qui commence par le même son.
- **Les couleurs** : mélanger deux couleurs et trouver la nouvelle couleur.
- **Les perles dorées** : compter les barres de dix et les perles seules.
- **Les suites** : trouver la couleur qui continue une suite.
- **Jeux surprise** : 2248, Casse-briques, Grenouille et Le tour du monde (cartes Google Maps). Chaque jeu surprise se paie avec des points gagnés par les bonnes réponses.

## L'espace parent

Un cadenas en haut de l'écran ouvre l'espace parent, protégé par un code PIN à 4 chiffres :

- temps de jeu par jour et par semaine, horaires autorisés ;
- temps gagné par bonne réponse (30 secondes à 30 minutes, plafond de 30 minutes par jour) ;
- pause après des erreurs (de 10 secondes à 2 minutes, ou arrêtée) ;
- points pour ouvrir un jeu surprise (0 = gratuit) ;
- code de famille pour relier plusieurs téléphones et synchroniser les réglages.

## Trois façons d'utiliser le jeu

1. **Dans un navigateur** : ouvrir `index.html`.
2. **Sur une tablette sans wifi (FreeKiosk)** : ouvrir `petits-heros.html`, un seul fichier.
   Avec le wifi, le jeu demande sa version au serveur de la maison et se met à jour tout seul.
3. **Avec Home Assistant** : installer l'add-on `petits-heros-addon.zip`, qui apporte le serveur
   de la maison (jeu et réglages parentaux). La marche à suivre est dans
   [homeassistant/README.md](homeassistant/README.md).

## Contenu du dépôt

| Fichier ou dossier | Rôle |
| --- | --- |
| `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js` | Page du jeu et application installable |
| `app.js` | Jeux, accueil, points et mise à jour automatique |
| `parental.js` | Espace parent, contrôle du temps, code PIN et code de famille |
| `sorting.js`, `questions.js`, `montessori.js` | Jeu de tri, « Les questions » et jeux inspirés de la Maternelle Montessori |
| `game2248.js`, `gamebriques.js`, `gamefrog.js`, `gamemaps.js`, `gamemaps.css` | Jeux surprise (dont Le tour du monde avec Google Maps) |
| `server.js` | Petit serveur de réglages parentaux (Node.js, sans dépendance) |
| `content.json` | Liste du contenu des exercices, modifiable par les parents |
| `icones/`, `images/` | Icônes et dessins |
| `tools/` | Outils de fabrication : `build-single.js` (fichier unique), `updater.js`, `make_icons.py` |
| `homeassistant/` | Add-on Home Assistant et exemple de configuration |
| `apercu-*.png` | Captures d'écran |

## Lancer le serveur

```bash
node server.js
```

Le serveur écoute sur le port 3000. La version se règle dans `app.js`
(`GAME_VERSION`) et dans `homeassistant/petits-heros/config.yaml`.

```bash
node tools/build-single.js         # reconstruit petits-heros.html
bash homeassistant/prepare-addon.sh  # prépare le dossier de l'add-on
```

## Limites

- Le serveur est prévu pour le réseau de la maison (HTTP).
- Le jeu surprise « Le tour du monde » a besoin d'Internet pour afficher les cartes Google Maps. Sans Internet, un message le signale et l'enfant peut passer.
- Le code de famille sert de mot de passe : ne le partage pas.
