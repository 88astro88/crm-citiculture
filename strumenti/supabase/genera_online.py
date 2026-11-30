# Genera CRM_online.html da CRM.html (30/11/2026, passo 4).
# Durante il passaggio CRM.html resta la versione offline che i colleghi usano oggi; CRM_online.html è la stessa pagina
# che al posto di crm_dati.js e delle parti carica config.js e db.js (db.js carica le parti dopo aver letto il database).
# Si rilancia dopo ogni modifica a CRM.html, così le due pagine non divergono. Non modificare CRM_online.html a mano.
import os, re, sys

CRM = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
src = open(os.path.join(CRM, "CRM.html"), encoding="utf-8").read()
PARTI = ["crm_dati.js", "stile/stile-paolo.js", "utenti.js", "crm.js", "anag.js", "azioni.js", "dasistemare.js"]
blocco = "".join('<script src="%s"></script>\n' % p for p in PARTI)
if blocco not in src:
    sys.exit("ERRORE: in CRM.html i <script> in fondo non sono più quelli attesi: aggiornare genera_online.py")
out = src.replace(blocco, '<script src="config.js"></script>\n<script src="db.js"></script>\n')
out = out.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- GENERATO da strumenti/supabase/genera_online.py a partire da CRM.html: non modificare a mano -->", 1)
open(os.path.join(CRM, "CRM_online.html"), "w", encoding="utf-8", newline="\n").write(out)
print("Scritto CRM_online.html")
