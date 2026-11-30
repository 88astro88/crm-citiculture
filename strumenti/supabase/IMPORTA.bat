@echo off
rem Importa nel database i dati di crm_dati.js + l'esportazione del browser (la più recente in import\). Doppio clic.
rem 1) prepara i dati e i conti (non tocca il database)  2) prova completa sul database, poi annullata
rem 3) solo se la prova riesce e tu confermi: importazione vera. Esiti in esito_prepara_import.txt e esito_importa.txt.
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
set PY=py -3
py -3 --version >nul 2>&1 || set PY=python
%PY% -m pip install --user --quiet --disable-pip-version-check pg8000
%PY% prepara_import.py || goto fine
echo.
%PY% importa.py --prova || goto fine
echo.
set /p OK=La prova e' riuscita. Importo davvero? (S/N)
if /i not "%OK%"=="S" goto fine
%PY% importa.py
:fine
echo.
pause
