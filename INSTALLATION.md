# Petits Héros : installation

Compte environ 30 minutes, avec un ordinateur et un câble USB pour la tablette.

## 1. Installer l'addon dans Home Assistant

1. Dans Home Assistant, ouvre Paramètres > Applications (ou « Modules complémentaires »), puis la boutique.
2. Dans le menu en haut à droite, choisis « Dépôts » et ajoute `https://github.com/acca84/petits-heros`. Si l'adresse y est déjà, choisis plutôt « Rechercher les mises à jour ».
3. Ouvre « Petits Héros », installe-le ou mets-le à jour, démarre-le et affiche-le dans la barre latérale.
4. Active « Mise à jour automatique » sur la page de l'addon pour recevoir les nouvelles versions sans rien faire.

L'addon demande Home Assistant OS ou Supervised, sur un appareil 64 bits (aarch64 ou amd64). Il utilise le port 3100, et garde le port 3000 pour les téléphones et les capteurs déjà réglés.

Si tu as copié l'addon à la main dans le dossier `addons`, désinstalle d'abord cette copie : les deux utilisent les mêmes ports.

## 2. Préparer la tablette

1. Mets à jour « Android System WebView » et « Chrome » dans le Play Store.
2. Installe les applications à débloquer (Maps, 2248…).
3. Vérifie que la voix française est là : installe « Synthèse vocale Google » si besoin.
4. Active le débogage USB : Réglages > Système > À propos de la tablette, touche 7 fois « Numéro de build », puis Options pour les développeurs > Débogage USB.
5. Retire **tous** les comptes de la tablette (Google, Huawei…), dans Réglages > Utilisateurs et comptes. Android l'exige pour le verrouillage complet. Tu les remettras à la fin de l'étape 3. Retirer un compte ne supprime pas les applications, mais vérifie que tes données sont bien synchronisées.

## 3. Verrouillage complet

1. Télécharge les « SDK Platform-Tools » de Google sur l'ordinateur : https://developer.android.com/tools/releases/platform-tools
2. Mets [`petits-heros.apk`](homeassistant/petits-heros/www/petits-heros.apk) et [`verrouiller-la-tablette.bat`](installation/verrouiller-la-tablette.bat) (Windows) ou [`.sh`](installation/verrouiller-la-tablette.sh) (Mac, Linux) dans le dossier `platform-tools`.
3. Branche la tablette, accepte le débogage USB sur son écran, puis lance le fichier.
4. Remets les comptes sur la tablette, avant d'activer le verrouillage.

Sans cette étape, l'application marche aussi, mais avec un verrouillage simple : l'enfant peut en sortir avec les boutons de la tablette, et les mises à jour de l'application sont à installer à la main.

## 4. Régler la tablette

L'écran « Réglages de la tablette » s'ouvre au premier démarrage. Suis-le de haut en bas : code parent, adresse `http://ADRESSE-DE-HOME-ASSISTANT:3100`, autorisations, puis « Activer le verrouillage ».

Sur Huawei : Réglages > Batterie > Lancement d'applications > Petits Héros, choisis « Gérer manuellement » et laisse les trois options activées. Sinon EMUI peut arrêter le compteur de temps.

## 5. Choisir les applications à débloquer

Dans le jeu : 🔒 Espace parent > « Applications à débloquer » > « Ajouter une application ». Chaque application a sa durée (5 minutes à 2 heures) et son prix en points.

- Pendant ce temps, une bulle montre le temps restant. La toucher ramène au jeu et garde le temps qui reste.
- À zéro, la tablette revient au jeu et l'application est gelée.
- Les horaires de coupure passent avant : une application ouverte 5 minutes avant la coupure se ferme à la coupure.
- Écran éteint, le temps ne passe pas.

## Sortir du verrouillage

- Espace parent > « Verrouillage et réglages » > « Arrêter le verrouillage ».
- Si le jeu ne répond plus : touche 5 fois vite le coin en haut à gauche, puis entre le code.
- Depuis Home Assistant : page « Petits Héros » > « Arrêter le verrouillage ».

Pour désinstaller l'application, choisis d'abord « Retirer les droits de l'application » dans les réglages de la tablette.

## Créer une nouvelle version de l'application

Le code est dans `android/`. Augmente `versionCode` et `versionName` dans `app/build.gradle`, lance `gradle assembleRelease`, copie l'APK dans `homeassistant/petits-heros/www/petits-heros.apk`, puis augmente aussi `GAME_VERSION` dans `app.js` : c'est la version de l'addon. **Garde `signature.p12` et `signature.properties`** : sans eux, aucune mise à jour ne pourra s'installer par-dessus. Ne les mets pas dans un dépôt public.
