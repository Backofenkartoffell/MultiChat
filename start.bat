@echo off
title MultiChat
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py & goto end)
where python >nul 2>nul && (python server.py & goto end)
echo Python fehlt. Bitte von https://www.python.org/downloads/ installieren
echo und dabei "Add python.exe to PATH" ankreuzen.
:end
pause
