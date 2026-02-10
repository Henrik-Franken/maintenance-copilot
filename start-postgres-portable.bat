@echo off
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File "scripts\start-postgres-portable.ps1"
pause
