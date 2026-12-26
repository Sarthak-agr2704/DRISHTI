@echo off
title DRISHTI 3.0 Local Server
cd /d "%~dp0"
echo Starting DRISHTI 3.0 locally at http://127.0.0.1:8000/studio.html
echo Audit tool: http://127.0.0.1:8000/index.html
echo Press Ctrl+C in this window to stop the server.
start "" "http://127.0.0.1:8000/studio.html"
python -m http.server 8000 --bind 127.0.0.1
pause
