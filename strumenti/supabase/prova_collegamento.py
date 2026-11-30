# Prova di collegamento a Supabase, SOLO LETTURA (29/11/2026).
# Legge la stringa di collegamento da %LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt (fuori da OneDrive, mai in chat),
# si collega, fa alcune domande innocue al database e scrive l'esito in esito_prova_collegamento.txt, qui accanto.
# La password non viene mai scritta né mostrata.
import os, sys, ssl, datetime, traceback
from urllib.parse import urlparse, unquote

QUI = os.path.dirname(os.path.abspath(__file__))
ESITO = os.path.join(QUI, "esito_prova_collegamento.txt")
FILE = os.path.join(os.environ.get("LOCALAPPDATA", ""), "CRM Citiculture", "dati", "connessione.txt")
righe = ["Prova di collegamento a Supabase - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
pw = ""
def scrivi():
    t = "\n".join(righe)
    if pw: t = t.replace(pw, "•••")
    open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
try:
    if not os.path.isfile(FILE):
        alt = FILE + ".txt"
        if os.path.isfile(alt): FILE = alt
    if not os.path.isfile(FILE):
        righe.append("ERRORE: non trovo il file " + FILE); scrivi(); sys.exit(1)
    s = open(FILE, encoding="utf-8-sig").read().strip().splitlines()[0].strip()
    u = urlparse(s); pw = unquote(u.password or "")
    righe.append("File della stringa: trovato")
    righe.append("Utente: " + (u.username or "?") + " · Server: " + (u.hostname or "?") + " · Porta: " + str(u.port) + " · Database: " + u.path.lstrip("/"))
    if not pw or "YOUR-" in s or "[" in s:
        righe.append("ERRORE: nella stringa manca la password (c'è ancora [YOUR-DATABASE-PASSWORD] o le parentesi quadre)."); scrivi(); sys.exit(1)
    import pg8000.native as pg
    # Supabase firma i collegamenti con un certificato proprio, che Windows non conosce: lo si scarica da Supabase
    # (Project Settings › Database › SSL Configuration › Download certificate) e si mette nella cartella dati, accanto a connessione.txt.
    cert = [os.path.join(d, f) for d in (os.path.dirname(FILE), QUI) for f in os.listdir(d) if f.lower().endswith((".crt", ".pem", ".cer"))]   # nella cartella dati o qui accanto (non è un segreto)
    if not cert:
        righe.append("ERRORE: manca il certificato di Supabase (file .crt) nella cartella " + os.path.dirname(FILE) + ". Scaricalo da Project Settings > Database > SSL Configuration > Download certificate."); scrivi(); sys.exit(1)
    ctx = ssl.create_default_context(cafile=cert[0]); righe.append("Certificato di Supabase: trovato (" + os.path.basename(cert[0]) + ")")
    c = pg.Connection(user=unquote(u.username), password=pw, host=u.hostname, port=u.port or 5432, database=u.path.lstrip("/") or "postgres", ssl_context=ctx, timeout=20)
    righe.append("COLLEGAMENTO: OK")
    righe.append("Versione: " + c.run("select version()")[0][0][:60])
    righe.append("Ora del server: " + str(c.run("select now()")[0][0]))
    righe.append("Sola lettura? " + str(c.run("show transaction_read_only")[0][0]))
    tab = c.run("select table_schema, table_name from information_schema.tables where table_schema not in ('pg_catalog','information_schema') and table_schema not like 'pg_%' order by 1,2")
    pub = [t for t in tab if t[0] == "public"]
    righe.append("Tabelle nello schema public: " + (", ".join(t[1] for t in pub) if pub else "nessuna (database vuoto)"))
    righe.append("Altri schemi con tabelle: " + (", ".join(sorted(set(t[0] for t in tab if t[0] != "public"))) or "nessuno"))
    c.close()
except SystemExit:
    raise
except Exception as e:
    righe.append("ERRORE: " + type(e).__name__ + ": " + str(e))
    righe.append(traceback.format_exc().splitlines()[-1])
scrivi()
