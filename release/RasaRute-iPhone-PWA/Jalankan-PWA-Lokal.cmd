@echo off
setlocal
cd /d "%~dp0"
start "RasaRute PWA Preview" "http://localhost:8765/"
python -m http.server 8765 --bind 127.0.0.1
