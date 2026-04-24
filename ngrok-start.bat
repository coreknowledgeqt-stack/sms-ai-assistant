@echo off
title ngrok Tunnel — SMS AI Assistant
color 0E
echo.
echo  ==========================================
echo    Starting ngrok Tunnel on port 3000
echo  ==========================================
echo.
echo  Make sure the SMS AI server is running first!
echo  (Run start.bat in another window)
echo.
echo  Once ngrok starts, copy the HTTPS URL and
echo  paste it into Twilio webhook settings:
echo    https://console.twilio.com
echo    Phone Numbers > Your Number > Messaging Webhook
echo    URL: https://xxxx.ngrok-free.app/webhook/sms
echo.
echo  Press any key to launch ngrok...
pause >nul

where ngrok >nul 2>&1
if errorlevel 1 (
    echo.
    echo  ngrok not found. Installing via npm...
    npm install -g ngrok
)

ngrok http 3000
pause
