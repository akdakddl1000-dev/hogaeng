@echo off
rem hogaeng chamsem - one click: get the latest version (new ZIP in Downloads, or GitHub if a token is saved) and open chamsem in Chrome.
rem The first run also puts a shortcut on the desktop.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File "%~dp0tools\update.ps1" -Folder "%~dp0." -Open
