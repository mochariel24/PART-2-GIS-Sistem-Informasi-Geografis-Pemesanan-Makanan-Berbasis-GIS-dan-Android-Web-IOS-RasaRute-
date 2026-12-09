@echo off
setlocal
cd /d "%~dp0"
set "PORT=8000"
set "HOST=127.0.0.1"
set "DATA_DIR=%~dp0server-data"
set "COURIER_SIGNUP_CODE=local-kurir-8000"
if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"
echo RasaRute shared server: http://127.0.0.1:8000
echo Keep this window open while using the local server.
python server.py
pause
