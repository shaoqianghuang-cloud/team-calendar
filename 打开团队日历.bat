@echo off
chcp 65001 >nul
cd /d "%~dp0web"
netstat -ano | findstr "LISTENING" | findstr ":8765" >nul
if errorlevel 1 (
  start "calendar-server" /min node server.js
  timeout /t 2 >nul
)
start "" http://127.0.0.1:8765/
