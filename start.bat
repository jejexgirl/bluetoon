@echo off
rem Double-click to run BlueToon on http://localhost:8090 (the dashboard and video playback need the server).
rem Port 8090 is used because 8080 is often taken by other programs (Steam, for example).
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
  echo First start: choose the dashboard password ^(at least 12 characters, a long phrase is best^).
  set /p INITIAL_PASSWORD=Password: 
)
start "" http://localhost:8090
node server\main.mjs
pause
