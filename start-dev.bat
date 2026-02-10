@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist .env (
  echo Bitte zuerst .env anlegen: copy .env.example .env
  pause
  exit /b 1
)
echo 1/4 .env nach frontend\.env.local kopieren...
copy /Y .env frontend\.env.local >nul
echo 2/4 Port 3000 freigeben und Next.js Lock aufraeumen...
call :kill_port_3000
call :kill_port_3000
echo   Port 3000 freigegeben.
if exist "frontend\.next\dev\lock" del /F "frontend\.next\dev\lock" 2>nul
if exist "frontend\.next\dev" rmdir /S /Q "frontend\.next\dev" 2>nul
echo 3/4 Docker starten (Postgres + n8n)...
docker compose up -d postgres n8n 2>nul
if errorlevel 1 echo Hinweis: Docker nicht gestartet. Frontend startet trotzdem.
echo 4/4 Frontend starten...
echo   Port 3000 ein letztes Mal freigeben...
call :kill_port_3000
timeout /t 3 /nobreak >nul
echo.
echo Im Browser oeffnen: http://localhost:3000
echo Beenden mit Strg+C
echo.
cd frontend
npm run dev -- --port 3000
goto :eof

:kill_port_3000
set "NETSTAT_TMP=%TEMP%\mc_netstat_%RANDOM%.txt"
set "PIDS_TMP=%TEMP%\mc_pids_%RANDOM%.txt"
netstat -ano > "!NETSTAT_TMP!" 2>nul
findstr ":3000" "!NETSTAT_TMP!" | findstr "LISTENING" > "!PIDS_TMP!" 2>nul
for /f "usebackq tokens=*" %%a in ('type "!PIDS_TMP!"') do (
  set "line=%%a"
  for %%b in (!line!) do set "pid=%%b"
  if defined pid (
    taskkill /PID !pid! /F >nul 2>&1
    echo   Prozess auf Port 3000 beendet (PID !pid!)
  )
)
del "!NETSTAT_TMP!" "!PIDS_TMP!" 2>nul
timeout /t 2 /nobreak >nul
goto :eof
