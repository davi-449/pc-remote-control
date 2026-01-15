@echo off
REM PC Heartbeat Client para Windows (sem Docker)
REM Executa em loop enviando heartbeat a cada 60 segundos

set API_URL=https://SEU-APP.netlify.app/.netlify/functions/heartbeat
set PC_ID=SEU-PC-ID-DO-NEONDB
set SECRET_TOKEN=pc-heartbeat-secret-2024

echo =========================================
echo  PC Heartbeat Client
echo =========================================

:loop
echo.
echo [%time%] Enviando heartbeat...
curl -s -X POST "%API_URL%" -H "Content-Type: application/json" -d "{\"id\":\"%PC_ID%\", \"token\":\"%SECRET_TOKEN%\"}"
echo.
echo [%time%] Aguardando 60 segundos...
timeout /t 60 /nobreak >nul
goto loop
