@echo off
setlocal
set "PROJECT=%~dp0"
set "PAGE=%PROJECT%design\prototype\index.html"
if not exist "%PAGE%" (
  echo Prototype page not found:
  echo "%PAGE%"
  pause
  exit /b 1
)
start "RasaRute Prototype" "%PAGE%"
