# Le prove di oggi sulla PAGINA ONLINE e sul database di prova (30/11/2026).
# Uso: py -3 strumenti/supabase/esegui_online.py <cartella CRM> nome [nome …]
# Per ogni prova: l'esito dei suoi controlli (come esegui_prove.py) + il controllo di rilettura (online_shim/sitecustomize.py):
# tutto ciò che la pagina aveva a video alla fine deve essere ciò che il database restituisce riaprendola, e nessun salvataggio rifiutato.
# Lo schema «prova» non cambia: ogni prova lavora in una transazione che alla fine si annulla. Al massimo una manciata di prove per volta.
import os, sys, json, subprocess, glob, datetime

QUI = os.path.dirname(os.path.abspath(__file__))
SCHEMA = "prova"   # 2/12 (voce 64): --schema collaudo per provare il modello nuovo degli accessi
if "--schema" in sys.argv: i = sys.argv.index("--schema"); SCHEMA = sys.argv[i + 1]; del sys.argv[i:i + 2]
RADICE = sys.argv[1]; NOMI = sys.argv[2:]
ESITI = os.path.join(QUI, "esiti_online")
os.makedirs(ESITI, exist_ok=True)
for n in NOMI:
    try: os.remove(os.path.join(ESITI, n + ".json"))
    except OSError: pass
env = dict(os.environ, PYTHONPATH=os.path.join(QUI, "online_shim"), CRM_ONLINE=SCHEMA, CRM_ONLINE_ESITI=ESITI, PYTHONIOENCODING="utf-8")
r = subprocess.run([sys.executable, os.path.join(RADICE, "strumenti", "esegui_prove.py"), RADICE] + NOMI, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, timeout=900)
controlli = {}
for riga in r.stdout.splitlines():
    p = riga.split(None, 2)
    if len(p) >= 2 and p[0] in ("OK", "FALLITA", "ERRORE", "ATTENZIONE") and p[1] in NOMI: controlli[p[1]] = (p[0], p[2] if len(p) > 2 else "")
righe = ["Prove sulla pagina online, schema " + SCHEMA + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S")]
tot = {"ok": 0, "rosse": 0}
for n in NOMI:
    e = {}
    try: e = json.load(open(os.path.join(ESITI, n + ".json"), encoding="utf-8"))
    except Exception: e = {"errore": "nessun esito della rilettura (la prova non ha chiuso il browser?)"}
    c = controlli.get(n, ("?", ""))
    diff = [d for p in e.get("pagine", []) for d in p["differenze"]]
    bloc = [p["bloccato"] for p in e.get("pagine", []) if p.get("bloccato")]
    ril = "rilettura OK" if e.get("pagine") and not diff and not bloc and not e.get("errore") and not e.get("errori_salva") else "rilettura NO"
    salvataggi = e.get("chiamate_salva", 0)   # chiamate a crm_salva in tutta la prova (anche prima di un ricaricamento)
    righe.append("%-9s %-24s %-13s salvataggi %-4s %s" % (c[0], n, ril, salvataggi, c[1][:120]))
    for x in (e.get("errori_salva") or [])[:3]: righe.append("            salvataggio rifiutato: " + x)
    for x in bloc[:2]: righe.append("            bloccato: " + x)
    for x in diff[:8]: righe.append("            " + x[:260])
    if e.get("errore"): righe.append("            errore: " + e["errore"][:300])
    tot["ok" if c[0] == "OK" and ril == "rilettura OK" else "rosse"] += 1
righe.append("RIEPILOGO: %s" % tot)
if r.returncode not in (0, 1) or not controlli: righe.append("(uscita dell'esecutore: " + (r.stdout[-800:] + r.stderr[-800:]).replace("\n", " | ") + ")")
print("\n".join(righe))
