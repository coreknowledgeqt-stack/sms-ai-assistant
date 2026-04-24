@echo off
title SMS AI Assistant — Setup
color 0B
echo.
echo  ==========================================
echo    SMS AI Assistant — First-Time Setup
echo  ==========================================
echo.

:: Step 1: Check Node.js
echo  [1/4] Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo  ERROR: Node.js not found. Please install it from https://nodejs.org
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo        Found: %%v

:: Step 2: Install dependencies
echo.
echo  [2/4] Installing dependencies...
npm install
if errorlevel 1 (
    echo  ERROR: npm install failed.
    pause
    exit /b 1
)
echo        Done.

:: Step 3: Create .env if missing
echo.
echo  [3/4] Setting up environment file...
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo        Created .env from template.
    echo.
    echo  *** ACTION REQUIRED ***
    echo  Open .env in Notepad and fill in:
    echo    - ANTHROPIC_API_KEY   (from console.anthropic.com)
    echo    - TWILIO_ACCOUNT_SID  (from console.twilio.com)
    echo    - TWILIO_AUTH_TOKEN   (from console.twilio.com)
    echo    - TWILIO_PHONE_NUMBER (your Twilio SMS number)
    echo.
    start notepad ".env"
) else (
    echo        .env already exists — skipping.
)

:: Step 4: Create data directory
echo.
echo  [4/4] Creating data directory...
if not exist "data" mkdir data
echo        Done.

echo.
echo  ==========================================
echo    Setup complete!
echo  ==========================================
echo.
echo  Next steps:
echo    1. Fill in your API keys in .env (if not done)
echo    2. Run start.bat to launch the server
echo    3. Run ngrok http 3000 in another window
echo    4. Set your ngrok URL as Twilio webhook
echo.
pause
