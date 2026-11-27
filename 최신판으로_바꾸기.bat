@echo off
rem hogaeng chamsem - get latest version (double-click). The work is done by tools\update.ps1
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\update.ps1" -Folder "%~dp0."
echo.
pause
