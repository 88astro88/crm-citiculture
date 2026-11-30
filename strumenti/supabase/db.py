# Collegamento a Supabase per gli script del CRM (30/11/2026).
# La stringa di collegamento sta SOLO in %LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt (fuori da OneDrive):
# qui la si legge e basta. Non si stampa e non si scrive da nessuna parte; nasconda() la toglie da ogni testo d'errore.
import os, ssl
from urllib.parse import urlparse, unquote

QUI = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(os.environ.get("LOCALAPPDATA", ""), "CRM Citiculture", "dati", "connessione.txt")
_segreti = []


def _stringa():
    f = FILE if os.path.isfile(FILE) else FILE + ".txt"
    if not os.path.isfile(f):
        raise SystemExit("Non trovo il file della stringa di collegamento (connessione.txt nella cartella dati).")
    return open(f, encoding="utf-8-sig").read().strip().splitlines()[0].strip(), os.path.dirname(f)


def collega(timeout=30):
    import pg8000.native as pg
    s, cartella = _stringa()
    u = urlparse(s)
    pw = unquote(u.password or "")
    if pw:
        _segreti.extend([pw, s])
    cert = [os.path.join(d, x) for d in (cartella, QUI) if os.path.isdir(d) for x in os.listdir(d) if x.lower().endswith((".crt", ".pem", ".cer"))]
    if not cert:
        raise SystemExit("Manca il certificato di Supabase (prod-ca-2021.crt) accanto agli script.")
    ctx = ssl.create_default_context(cafile=cert[0])
    return pg.Connection(user=unquote(u.username), password=pw, host=u.hostname, port=u.port or 5432,
                         database=u.path.lstrip("/") or "postgres", ssl_context=ctx, timeout=timeout)


def nascondi(t):
    t = str(t)
    for x in _segreti:
        if x:
            t = t.replace(x, "•••")
    return t
