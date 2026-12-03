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
    # 3/12: CRM_DB_PORTA=6543 usa il Transaction pooler (stesso server) quando la rete blocca la 5432. Lì lo stato della sessione
    # non resta tra una transazione e l'altra: fare tutto dentro begin … commit, con «set local».
    porta = int(os.environ.get("CRM_DB_PORTA") or u.port or 5432)
    return pg.Connection(user=unquote(u.username), password=pw, host=u.hostname, port=porta,
                         database=u.path.lstrip("/") or "postgres", ssl_context=ctx, timeout=timeout)


def nascondi(t):
    t = str(t)
    for x in _segreti:
        if x:
            t = t.replace(x, "•••")
    return t


def dai_accesso(c, auth, persona, crea=True):
    """Prove: dà a una persona un'identità di Auth finta (dentro la transazione della prova). Col modello nuovo degli accessi
    (migrazioni 013-015, 2/12/2026) l'accesso è dell'utenza: si scrive anche lì, se la persona ne ha una."""
    c.run("update utente set auth_id = cast(:a as uuid) where id = :i", a=auth, i=persona)
    if c.run("select to_regclass('utenza') is not null")[0][0]:
        if crea and not c.run("select 1 from utenza where persona_id = :i", i=persona):   # senza utenza: la prova gliene dà una, preset Utente
            z = c.run("insert into utenza (persona_id, attivo, preset) select id, attivo, 'utente' from utente where id = :i returning id", i=persona)[0][0]
            c.run("select crm_applica_preset(:z, 'utente')", z=z); c.run("insert into utenza_persona (utenza_id, persona_id) values (:z, :i) on conflict do nothing", z=z, i=persona)
        c.run("update utenza set auth_id = cast(:a as uuid) where persona_id = :i", a=auth, i=persona)
