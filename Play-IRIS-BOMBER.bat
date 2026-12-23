@echo off
setlocal
chcp 65001 >nul
title IRIS BOMBER - PC Portable Launcher
cd /d "%~dp0"

echo ==============================================================
echo   IRIS BOMBER - Ready-to-Play PC & LAN Server (Port 3001)
echo ==============================================================

:: 1. Prefer bundled portable Node.js v26 runtime (works even if target PC has no Node.js installed!)
set "NODE_BIN=%~dp0runtime\node.exe"
if not exist "%NODE_BIN%" (
  where node.exe >nul 2>nul
  if errorlevel 1 (
    echo [ERROR] Node.js runtime not found! Please install Node.js 22+ or keep runtime\node.exe.
    pause
    exit /b 1
  )
  set "NODE_BIN=node.exe"
)

:: 2. Ensure @iris-bomber/shared workspace package is linked without relying on drive-specific symlinks
if not exist "node_modules\@iris-bomber\shared\dist" (
  mkdir "node_modules\@iris-bomber\shared\dist" 2>nul
)
copy /Y "shared\package.json" "node_modules\@iris-bomber\shared\package.json" >nul
xcopy /E /I /Y /Q "shared\dist\*" "node_modules\@iris-bomber\shared\dist\" >nul

echo.
echo Opening IRIS BOMBER in your browser at http://localhost:3001 ...
echo (Keep this window open while playing. Close this window to stop the game server.)
echo.

:: Open browser after 2 seconds in background
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3001"

"%NODE_BIN%" --max-old-space-size=256 "server\dist\index.js"

if errorlevel 1 (
  echo.
  echo [Server exited with an error]
  pause
)
endlocal
