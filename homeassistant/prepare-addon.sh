#!/usr/bin/env bash
# Prépare le dossier de l'add-on : copie le serveur et les fichiers du jeu.
# Usage : bash homeassistant/prepare-addon.sh
set -euo pipefail

cd "$(dirname "$0")"
dest="petits-heros"

cp ../server.js "$dest/server.js"
rm -rf "$dest/game"
mkdir -p "$dest/game"

for f in index.html styles.css app.js parental.js sorting.js sorting.css \
         questions.js questions.css montessori.js montessori.css \
         game2248.js gamebriques.js gamefrog.js gamemaps.js gamemaps.css \
         manifest.webmanifest sw.js content.json petits-heros.html icones images; do
  if [ -e "../$f" ]; then
    cp -R "../$f" "$dest/game/"
  fi
done

echo "Dossier prêt : homeassistant/$dest"
echo "Copie ce dossier dans /addons de Home Assistant, puis recharge la boutique."
