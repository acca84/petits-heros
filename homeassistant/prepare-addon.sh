#!/usr/bin/env bash
# Prépare l'add-on : fabrique petits-heros.html, le copie dans l'add-on et
# donne à l'add-on la version du jeu (GAME_VERSION dans app.js).
# Usage : bash homeassistant/prepare-addon.sh
set -euo pipefail

cd "$(dirname "$0")/.."
addon="homeassistant/petits-heros"

node tools/build-single.js
cp petits-heros.html "$addon/www/petits-heros.html"

version=$(sed -n "s/^const GAME_VERSION = '\([^']*\)'.*/\1/p" app.js)
sed -i "s/^version: .*/version: \"$version\"/" "$addon/config.yaml"

echo "Add-on prêt : version $version"
