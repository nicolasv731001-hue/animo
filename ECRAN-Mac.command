#!/bin/bash
# Ouvre l'écran de la soirée en plein écran AVEC le son automatique (sans devoir cliquer).
# Utilisation : double-clic, puis collez l'adresse de l'écran (page « Mon événement » > Écran de la soirée).
URL="$1"
if [ -z "$URL" ]; then read -p "Adresse de l'écran de la soirée : " URL; fi
APP="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[ -x "$APP" ] || APP="/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
[ -x "$APP" ] || { echo "Chrome ou Edge introuvable."; read -p "Entrée pour fermer"; exit 1; }
"$APP" --autoplay-policy=no-user-gesture-required --kiosk --user-data-dir="/tmp/ecran-soiree" "$URL" &
