@echo off
chcp 65001 >nul
rem Installe l'application et lui donne le verrouillage complet.
rem A lancer depuis le dossier "platform-tools" de Google, avec petits-heros.apk a cote.
adb wait-for-device
adb install -r petits-heros.apk || goto erreur
adb shell dpm set-device-owner fr.petitsheros.kiosk/.AdminReceiver || goto comptes
adb shell appops set fr.petitsheros.kiosk SYSTEM_ALERT_WINDOW allow
adb shell dumpsys deviceidle whitelist +fr.petitsheros.kiosk
adb shell am start -n fr.petitsheros.kiosk/.MainActivity
echo.
echo C'est fait. Continue sur la tablette.
pause
exit /b 0
:comptes
echo.
echo La tablette a refuse. Retire tous les comptes (Google, Huawei...) dans
echo Reglages ^> Utilisateurs et comptes, puis relance ce fichier.
pause
exit /b 1
:erreur
echo.
echo L'application ne s'est pas installee. Verifie le cable et le debogage USB.
pause
exit /b 1
