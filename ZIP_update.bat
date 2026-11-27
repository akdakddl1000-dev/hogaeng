@echo off
rem hogaeng chamsem - update from a ZIP downloaded in the browser (GitHub > Code > Download ZIP). No token needed.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\update.ps1" -Folder "%~dp0." -Zip auto
echo.
pause
