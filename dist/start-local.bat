@echo off
cd /d "%~dp0"
echo Starting local server at http://127.0.0.1:8000/  (Ctrl+C to stop)
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8000/'"
python -X utf8 -m http.server 8000 --bind 127.0.0.1
pause
