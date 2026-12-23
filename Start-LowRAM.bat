@echo off
chcp 65001 >nul
title IRIS BOMBER - Low RAM Launcher
cd /d "%~dp0"
echo ==================================================
echo   IRIS BOMBER - Low-RAM Production Mode (Port 3001)
echo   Uses 1 lightweight Node server instead of 2 dev watchers!
echo ==================================================
echo Building latest changes...
call npm run build
if %errorlevel% neq 0 (
  echo Build failed! Falling back to dev mode...
  call npm run dev
  pause
  exit /b
)
echo.
echo Starting IRIS BOMBER at http://localhost:3001 ...
start "" "http://localhost:3001"
call npm start
pause
