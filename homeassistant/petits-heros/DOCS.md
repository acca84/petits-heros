# Petits Héros

L'addon envoie à la tablette le jeu, les jeux ajoutés, les images et les nouvelles versions de l'application Android. La page « Petits Héros » du menu de Home Assistant sert à tout changer.

## Mise en route

1. Démarre l'addon.
2. Sur la tablette, indique l'adresse `http://ADRESSE-DE-HOME-ASSISTANT:3100`.
3. La tablette apparaît dans la page de l'addon en une minute environ.

Le port 3100 est ouvert à tout ton réseau local, sans mot de passe : il sert à lire le jeu. Ne l'ouvre pas sur Internet. Les changements passent seulement par la page de Home Assistant.

## Ajouter un jeu

Envoie une page `.html` seule, ou un `.zip` avec un fichier `index.html`. Tout ce que le jeu utilise doit être dans le fichier. Un fichier `jeu.json` facultatif dans le `.zip` remplit la fiche :

```json
{ "titre": "Memory", "emoji": "🃏", "couleur": "#4dd0e1", "description": "Trouve les paires", "type": "educatif" }
```

- `surprise` : le jeu s'ouvre avec des points, au même prix que les autres jeux surprise.
- `educatif` : le jeu est gratuit et peut donner des points, 20 au plus par partie.

Un jeu parle à « Petits Héros » avec `parent.postMessage(message, '*')` :

| Message | Effet |
|---|---|
| `{petitsHeros: 'point'}` | bonne réponse : un point (jeu éducatif) |
| `{petitsHeros: 'erreur'}` | mauvaise réponse (jeu éducatif) |
| `{petitsHeros: 'parler', texte: '…'}` | la voix lit la phrase |
| `{petitsHeros: 'fin', score: 4, total: 5}` | partie finie |
| `{petitsHeros: 'quitter'}` | retour à l'accueil |

## Code parent oublié

Dans la page de l'addon, choisis « Effacer le code parent ». La tablette le fait en une minute, puis demande un nouveau code.
