@echo off
cd /d "%~dp0"
start "" "http://localhost:3000"
npx next dev
pause
