@echo off
cd /d "%~dp0"
echo Starting local server at http://127.0.0.1:8000/  (Ctrl+C to stop)
start "" "http://127.0.0.1:8000/"
python -m http.server 8000 --bind 127.0.0.1 --directory "%~dp0"
pause
