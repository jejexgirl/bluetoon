@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Install it from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
set PORT=8090
set HOST=127.0.0.1
if not exist data\auth.json (
  echo First start: choose the dashboard password ^(at least 12 characters^).
  set /p INITIAL_PASSWORD=Password: 
)
start "" http://localhost:8090
node server\main.mjs
pause