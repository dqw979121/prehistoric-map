@echo off
cd /d "%~dp0"
set "URL=http://127.0.0.1:8000/"
curl.exe -fsS -o NUL --max-time 2 "%URL%" >nul 2>nul
if not errorlevel 1 (
  echo Local server already running. Opening %URL%
  start "" "%URL%"
  exit /b
)
echo Starting local server at %URL%  (close this window to stop)
start "" /b python -X utf8 -m http.server 8000 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "%URL%"
pause >nul
