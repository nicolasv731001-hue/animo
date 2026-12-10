@echo off
chcp 65001 >nul
rem ============================================================
rem  Animo - relais VirtualDJ : double-clique ce fichier pour le lancer.
rem  1) Modifie les 6 lignes "set" ci-dessous avec TES valeurs (une seule fois).
rem  2) Laisse la fenetre noire OUVERTE pendant toute la soiree.
rem  Pre-requis : Node.js installe, VirtualDJ ouvert avec le plugin "Network Control".
rem ============================================================

rem Adresse de ton site Render
set SITE=https://animo-0wh4.onrender.com

rem Code de la soiree : la fin de l'adresse de l'ecran animateur  (...host.html?e=XXXX)
set SOIREE=XXXX

rem Acces cree dans Animo : bouton "Comptes" > "Equipe d'animation" (role Animateur)
set LOGIN=relais
set CODE=CHANGE-MOI

rem Plugin Network Control de VirtualDJ : port et mot de passe (Master > Master Effect > Network Control > roue crantee)
set VDJPORT=80
set VDJPASS=CHANGE-MOI

cd /d "%~dp0"
node vdj-bridge.js --url %SITE% --event %SOIREE% --login %LOGIN% --code %CODE% --vdj-port %VDJPORT% --vdj-pass %VDJPASS%
pause
