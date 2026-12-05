@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0"
echo Starting SpendWise (API on http://localhost:4000 and UI on http://localhost:5173)...
npm.cmd run dev
pause
