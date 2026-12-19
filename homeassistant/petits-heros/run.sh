#!/bin/sh
set -e

# Fichiers du jeu : le dossier /share/petits-heros gagne, sinon ceux de l'image.
if [ -f /share/petits-heros/index.html ]; then
  GAME_DIR=/share/petits-heros
else
  GAME_DIR=/app/game
fi

export GAME_DIR
export DATA_DIR=/data
export PORT=3000

echo "Jeu servi depuis ${GAME_DIR}"
exec node /app/server.js
