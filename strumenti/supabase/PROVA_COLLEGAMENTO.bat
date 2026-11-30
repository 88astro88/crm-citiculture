@echo off
rem Prova di collegamento a Supabase, solo lettura. Doppio clic e attendi.
cd /d "%~dp0"
set PY=py -3
py -3 --version >nul 2>&1 || set PY=python
%PY% -m pip install --user --quiet --disable-pip-version-check pg8000
%PY% prova_collegamento.py
echo.
pause
