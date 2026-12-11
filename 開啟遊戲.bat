@echo off
cd /d "%~dp0"
echo ===================================================
echo   Spider-Man VS Captain America Arcade Server
echo   PC URL: http://127.0.0.1:8765/index.html
echo   Phone/Tablet on same Wi-Fi: use this PC's LAN IP + :8765
echo ===================================================
start "" "http://127.0.0.1:8765/index.html"
python -m http.server 8765 --bind 0.0.0.0
