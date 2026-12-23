# Utiliser Home Assistant comme pont

L'add-on tourne sur la machine Home Assistant. Il sert le jeu, garde les réglages
de la famille et met à jour la tablette Android.
Les téléphones ouvrent `http://<IP de Home Assistant>:3100` (l'ancien port 3000 marche aussi).
Home Assistant lit les réglages, affiche le temps du jour et envoie les alertes.

## 1. Installer l'add-on

La marche à suivre est dans [INSTALLATION.md](../INSTALLATION.md), étape 1.
L'usage de l'add-on est décrit dans [DOCS.md](petits-heros/DOCS.md).

## 2. Relier les téléphones

1. Ouvre l'adresse sur le téléphone du parent.
2. Cadenas en haut → espace parent → *Créer une famille*. Note le code.
3. Sur le téléphone de l'enfant : même adresse, cadenas → *Rejoindre* → le code.

## 3. Lire et changer le temps depuis Home Assistant

1. Copie `homeassistant/secrets.example.yaml` dans `/config/secrets.yaml`
   et mets l'adresse de ton Home Assistant avec le code de la famille.
2. Ajoute dans `configuration.yaml` :

```yaml
homeassistant:
  packages: !include_dir_named packages
```

3. Copie `homeassistant/petits_heros.yaml` dans `/config/packages/`, puis
   **Outils de développement → YAML → Recharger**.

Tu obtiens :

- `input_number.petits_heros_daily` : les minutes par jour.
- `sensor.petits_heros_temps_du_jour` : les minutes déjà utilisées.
- `sensor.petits_heros_temps_restant_jour` : les minutes restantes aujourd'hui,
  temps gagné par bonne réponse compris.
- `sensor.petits_heros_temps_restant_semaine` : les minutes restantes cette
  semaine, temps gagné compris.
- `binary_sensor.petits_heros_temps_du_jour_fini` : vrai seulement quand le temps
  du jour est fini, temps gagné compris.
- Une notification quand le temps du jour est fini (elle indique le temps gagné).

Enregistre l'automatisation « envoyer la limite du jour » : elle pousse les minutes
vers les téléphones. Un changement depuis l'espace parent revient dans Home Assistant
au plus tard dans 2 minutes.

La carte **Temps gagné par bonne réponse** de l'espace parent donne du temps à
l'enfant : 30 secondes à 30 minutes par bonne réponse, 30 minutes au plus par jour.
Ce temps s'ajoute à la limite du jour et de la semaine. Le réglage se copie sur le
téléphone de l'enfant par le code de famille. Le temps gagné arrive aussi sur le
second téléphone (relié par le même code) et dans Home Assistant : il faut donc
l'add-on **1.2.0** ou plus récent. Les jeux surprise casse-briques et grenouille
arrivent avec l'add-on **1.3.0** ou plus récent.

Deux autres cartes de l'espace parent : **Pause après des erreurs** (durée de la
pause quand l'enfant enchaîne les erreurs, 10 s à 2 min, ou arrêtée) et
**Points pour un jeu surprise** (1 point par bonne réponse ; avec assez de points,
l'enfant ouvre un jeu surprise sur l'accueil : 2248, casse-briques ou la grenouille).

## 4. Mettre à jour le jeu

1. Change les fichiers du jeu et augmente `GAME_VERSION` dans `app.js`.
2. Envoie-les sur la branche `main` de GitHub. Une action prépare l'add-on et lui
   donne la même version que le jeu.
3. Home Assistant propose la mise à jour, ou l'installe seul si « Mise à jour
   automatique » est activée sur la page de l'add-on.

Sans augmenter `GAME_VERSION`, Home Assistant ne voit pas de nouvelle version.
La tablette et les téléphones reçoivent ensuite le jeu tout seuls.

## 5. Sur une tablette, sans wifi (FreeKiosk)

Le jeu peut tourner depuis un seul fichier de la tablette, et se mettre à jour
tout seul quand le wifi est là.

1. Copie `petits-heros.html` (à la racine du projet, ou sur `http://<IP HA>:3000/petits-heros.html`)
   sur la tablette, par exemple dans **Téléchargements**.
2. Dans FreeKiosk : **Général > PDF Viewer > Inline PDF Viewer** → activé.
3. Adresse dans FreeKiosk : **Général > Website URL > Choose a local HTML file**,
   puis choisis `petits-heros.html`. Le chemin `file:///` marche aussi.
4. Dans l'espace parent du jeu, carte **Serveur de la maison** : entre
   `http://<IP HA>:3000`, **Enregistrer**, puis **Tester le serveur**.
   Le bouton enregistre aussi l'adresse saisie. Il affiche l'adresse testée.
5. Entre le code de famille.

Si le test échoue alors que le téléphone joint le serveur : ouvre
`http://<IP HA>:3000/api/ping` dans le navigateur de la tablette. Si la page
ne s'ouvre pas, la tablette n'est pas sur le même réseau que Home Assistant
(réseau « invité » ou autre box).

Sans wifi, le jeu démarre depuis le fichier (ou depuis la dernière copie reçue).
Avec wifi, il demande au serveur sa version. Si le serveur est plus récent, le jeu
reçoit la nouvelle page et redémarre : nouveaux jeux et nouveaux dessins arrivent
sans recopier de fichier. Le contenu des exercices (`content.json`) et les réglages
parent suivent le même chemin.

Les mots se changent dans la page « Petits Héros » de Home Assistant. Le contenu donne les lettres, les mots
des syllabes, les objets à compter et les objets du jeu « Les questions ». Une liste
vide garde la liste du jeu.

Si une mise à jour reçue ne démarre pas, l'espace parent du jeu a un bouton
**↩️ Revenir au fichier d'origine**. Il efface la copie reçue et redémarre le jeu
sur le fichier de la tablette. Le jeu ne reprend pas cette version-là, mais il
acceptera la version suivante du serveur.

## Limites

- Uniquement sur le réseau de la maison (HTTP). Pas d'installation PWA hors-ligne
  ni de jeu à l'extérieur.
- Le code de famille sert de mot de passe : ne le partage pas.
- `notify.mobile_app_...` ne marche que si l'application Home Assistant est
  installée sur le téléphone du parent.
