#!/bin/sh
# Installe l'application et lui donne le verrouillage complet (Mac, Linux).
# A lancer avec petits-heros.apk dans le même dossier et adb installé.
cd "$(dirname "$0")" || exit 1
PATH="$PWD:$PATH"
adb wait-for-device
adb install -r petits-heros.apk || { echo "Installation refusée : vérifie le câble et le débogage USB."; exit 1; }
adb shell dpm set-device-owner fr.petitsheros.kiosk/.AdminReceiver || {
  echo "Refusé : retire tous les comptes (Google, Huawei…) dans Réglages > Utilisateurs et comptes, puis relance."
  exit 1
}
adb shell appops set fr.petitsheros.kiosk SYSTEM_ALERT_WINDOW allow
adb shell dumpsys deviceidle whitelist +fr.petitsheros.kiosk
adb shell am start -n fr.petitsheros.kiosk/.MainActivity
echo "C'est fait. Continue sur la tablette."
