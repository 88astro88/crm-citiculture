# Ricrea da capo lo schema «collaudo» (2/12/2026, voce 64): elimina collaudo, lo rifà con le migrazioni fino alla 012,
# ci copia i dati di public (che legge soltanto) e applica le migrazioni dalla 013 in poi. Poi, se chiesto, lancia la prova.
# Uso: py -3 ricrea_collaudo.py [--prova] [--da-prova]   (--da-prova: i dati di prova invece di public, per le prove vecchie)
import os, sys, subprocess
os.environ.setdefault("PYTHONIOENCODING", "utf-8")
from db import collega

QUI = os.path.dirname(os.path.abspath(__file__))
PY = [sys.executable]
c = collega(); c.run("drop schema if exists collaudo cascade"); c.close(); print("collaudo eliminato")
for passo in (["applica_migrazioni.py", "--schema", "collaudo", "--fino", "12"], ["copia_in_collaudo.py"] + (["--da-prova"] if "--da-prova" in sys.argv else []), ["applica_migrazioni.py", "--schema", "collaudo"]):
    r = subprocess.run(PY + [os.path.join(QUI, passo[0])] + passo[1:], cwd=QUI, capture_output=True, text=True, encoding="utf-8", errors="replace")
    righe = [x for x in r.stdout.splitlines() if x.startswith(("APPLICATA", "ERRORE", "COPIA", "Nessuna"))]
    print("\n".join(righe))
    if r.returncode: print(r.stdout[-2000:]); sys.exit(1)
if "--prova" in sys.argv:
    sys.exit(subprocess.run(PY + [os.path.join(QUI, "prova_modello_accessi.py"), "--schema", "collaudo"], cwd=QUI).returncode)
