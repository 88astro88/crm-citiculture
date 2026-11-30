@echo off
rem Crea le tabelle del CRM su Supabase (migrazioni numerate in migrazioni\). Doppio clic e attendi.
rem Quelle già applicate non ripassano. L'esito va in esito_migrazioni.txt, senza password.
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
set PY=py -3
py -3 --version >nul 2>&1 || set PY=python
%PY% -m pip install --user --quiet --disable-pip-version-check pg8000
%PY% applica_migrazioni.py
echo.
pause
