@echo off
chcp 65001 >nul
rem Ouvre l'écran de la soirée en plein écran AVEC le son automatique (sans devoir cliquer).
rem Utilisation : double-cliquez, puis collez l'adresse de l'écran (page « Mon événement » > Écran de la soirée).
set URL=%1
if "%URL%"=="" set /p URL=Adresse de l'écran de la soirée : 
set CH=
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set CH=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set CH=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set CH=%LocalAppData%\Google\Chrome\Application\chrome.exe
if "%CH%"=="" if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set CH=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
if "%CH%"=="" (echo Chrome ou Edge introuvable. & pause & exit /b 1)
start "" "%CH%" --autoplay-policy=no-user-gesture-required --kiosk --user-data-dir="%TEMP%\ecran-soiree" "%URL%"
