@echo off
echo Starting AD.ai Backend Servers...
cd /d "%~dp0Backend"
python start_servers.py
pause
