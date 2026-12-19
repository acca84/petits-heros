# Utiliser Home Assistant comme pont

Le petit serveur `server.js` tourne sur la machine Home Assistant, comme add-on.
Les deux téléphones ouvrent `http://<IP de Home Assistant>:3000`.
Home Assistant lit les réglages, affiche le temps du jour et envoie les alertes.

## 1. Installer l'add-on

### Sur Windows (sans bash)

Télécharge `petits-heros-addon.zip` (à la racine du projet). Il contient le dossier
`petits-heros` déjà complet : serveur et jeu.

**a. Ouvrir le dossier des add-ons.** Le dossier n'est pas visible depuis l'interface
web. Il faut le partage réseau **Samba share** :

1. Dans Home Assistant : **Paramètres → Applications** (ancien nom : modules
   complémentaires), puis le bouton **Boutique** en bas de la page.
   Cherche **Samba share** et installe-le.
2. Onglet **Configuration** : mets un **nom d'utilisateur** et un **mot de passe**
   (ce n'est pas ton mot de passe Home Assistant), puis **Enregistrer**.
3. **Démarrer** l'app. Dans **Journal**, note l'adresse IP affichée.
4. Sur Windows, ouvre l'Explorateur de fichiers et tape dans la barre d'adresse :
   `\\<IP de Home Assistant>\local_apps`
   (par exemple `\\192.168.1.50\local_apps`).
   Le nom `addons` marche aussi, mais `local_apps` est le nom actuel.
5. Entre le nom d'utilisateur et le mot de passe Samba.

**b. Installer l'add-on.**

1. Décompresse l'archive.
2. Copie le dossier `petits-heros` dans `local_apps` (l'ancien `addons`).
3. Dans Home Assistant : **Paramètres → Applications → Boutique → ⋮ → Recharger**.

Le dossier reste vide tant qu'aucun add-on local n'est copié. C'est normal.

**Si la copie affiche « Élément introuvable » sur un dossier :** c'est le partage
Samba. Par défaut, il refuse les noms `._*`, `.DS_Store`, `Thumbs.db` et `icon?`
(le `?` remplace un caractère). Un dossier nommé `icons` est donc refusé, et
Windows affiche « fichier introuvable ». Le dossier du jeu s'appelle maintenant
`icones` : la copie passe.

Autre solution, si tu gardes une ancienne version : retire `icon?` de la liste
`veto_files` dans la configuration de l'app **Samba share**, puis redémarre l'app.

Vérifie que `petits-heros\game\icones` contient bien 3 fichiers PNG.

**Si l'installation affiche `base name (${BUILD_FROM}) should not be blank` :**
le dossier copié est une ancienne version. Supprime `local_apps\petits-heros`,
copie la nouvelle archive, puis `Boutique → ⋮ → Recharger`. La nouvelle version
fixe l'image de base dans le `Dockerfile` (`node:20-alpine`), donc cette erreur
ne revient plus. Si une installation à moitié faite reste dans la liste, ouvre-la
et choisis **Reconstruire**.

Si l'erreur revient, copie avec PowerShell (plus fiable que l'Explorateur) :

```powershell
robocopy "C:\Users\<toi>\Téléchargements\petits-heros-addon\petits-heros" `
         "\\<IP HA>\local_apps\petits-heros" /E /R:1 /W:1
```

Ouvre d'abord `\\<IP HA>\local_apps` dans l'Explorateur et entre le mot de passe
Samba, sinon PowerShell ne peut pas écrire.

> Nouveaux noms depuis 2026 : « modules complémentaires » devient **applications**
> (`app`). Le mot **Marketplace** est autre chose : il installe des intégrations
> de la communauté, pas des applications. Ne l'utilise pas ici.

### Autre solution (Linux, macOS, WSL)

```bash
bash homeassistant/prepare-addon.sh
```

Le script est dans `homeassistant/`, pas à la racine du projet.
Puis copie `homeassistant/petits-heros` dans le dossier `addons` de Home Assistant.

> Sous Windows, `bash` lance WSL. Si WSL n'est pas installé, tu obtiens
> `HCS_E_SERVICE_NOT_AVAILABLE`. N'installe rien : prends l'archive ci-dessus.

Ensuite, installe **Petits Héros** dans la boutique des applications et démarre-le.

Lien direct vers l'application Samba share :
<https://my.home-assistant.io/redirect/supervisor_addon?addon=core_samba>

Le jeu est alors sur `http://<IP de Home Assistant>:3000`.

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

Copie les nouveaux fichiers du jeu dans `/share/petits-heros` (partage Samba « share »),
puis redémarre l'add-on. Le dossier `/share` gagne sur la version de l'image.

Sans `/share`, recopie le dossier de l'add-on et clique **Reconstruire**.

Le jeu se met à jour tout seul sur les téléphones au lancement suivant.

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

Le fichier `content.json` (dans `petits-heros/game/`) donne les lettres, les mots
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
