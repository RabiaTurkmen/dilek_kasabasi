@echo off
cd /d "%~dp0"
if not exist node_modules\ws\package.json (
  call npm.cmd ci --ignore-scripts
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
set "PORT=3000"
set "WIFI_ROOM=1"
start "" "somine.html"
node server.js
if errorlevel 1 pause
