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
- **Jeux surprise** : 2248, Casse-briques, Grenouille et Google Maps (carte, recherche d'itinéraire en voiture, à pied, à vélo ou en transport, et bouton pour lancer le GPS de Google Maps ; sans questions ni score). Chaque jeu surprise se paie avec des points gagnés par les bonnes réponses.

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
3. **Avec Home Assistant** : ajouter l'adresse de ce dépôt dans la boutique des applications.
   L'add-on se met ensuite à jour depuis GitHub.
4. **Sur une tablette Android verrouillée** : l'application Petits Héros, mise à jour par l'add-on.

La marche à suivre est dans [INSTALLATION.md](INSTALLATION.md).

## Contenu du dépôt

| Fichier ou dossier | Rôle |
| --- | --- |
| `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js` | Page du jeu et application installable |
| `app.js` | Jeux, accueil, points et mise à jour automatique |
| `parental.js` | Espace parent, contrôle du temps, code PIN et code de famille |
| `sorting.js`, `questions.js`, `montessori.js` | Jeu de tri, « Les questions » et jeux inspirés de la Maternelle Montessori |
| `game2248.js`, `gamebriques.js`, `gamefrog.js`, `gamemaps.js`, `gamemaps.css` | Jeux surprise (dont Google Maps, la carte façon GPS) |
| `tablette.js` | Applications à débloquer, jeux ajoutés et images de la tablette |
| `server.js` | Petit serveur de réglages parentaux (Node.js, sans dépendance) |
| `content.json` | Liste du contenu des exercices, modifiable par les parents |
| `icones/`, `images/` | Icônes et dessins |
| `tools/` | Outils de fabrication : `build-single.js` (fichier unique), `updater.js`, `make_icons.py` |
| `homeassistant/` | Add-on Home Assistant et exemple de configuration |
| `android/`, `installation/` | Application Android et scripts de verrouillage |
| `exemples/`, `tests/` | Jeu à ajouter en exemple et essais |
| `apercu-*.png` | Captures d'écran |

## Lancer le serveur

```bash
node server.js
```

Le serveur écoute sur le port 3000. La version du jeu et de l'add-on se règle
à un seul endroit : `GAME_VERSION` dans `app.js`.

```bash
node tools/build-single.js         # reconstruit petits-heros.html
bash homeassistant/prepare-addon.sh  # fabrique le jeu et prépare l'add-on
```

## Limites

- Le serveur est prévu pour le réseau de la maison (HTTP).
- Google Maps (jeu surprise) a besoin d'Internet pour la carte, les itinéraires et le GPS. Sans Internet, un message le signale. Le bouton « Lancer le GPS » ouvre Google Maps dans un nouvel onglet (ou l'application Google Maps) pour le guidage à la voix ; si FreeKiosk bloque les liens externes, il faut les autoriser dans ses réglages.
- Le code de famille sert de mot de passe : ne le partage pas.
