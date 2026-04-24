@echo off
title SMS AI Assistant
color 0A
echo.
echo  ==========================================
echo    SMS AI Assistant — Starting...
echo  ==========================================
echo.

:: Check if .env exists
if not exist ".env" (
    echo  ERROR: .env file not found.
    echo  Please copy .env.example to .env and fill in your keys.
    echo.
    pause
    exit /b 1
)

:: Check if node_modules exists
if not exist "node_modules" (
    echo  Installing dependencies...
    npm install
    echo.
)

echo  Starting server on http://localhost:3000
echo  Press Ctrl+C to stop.
echo.
node server.js
pause
