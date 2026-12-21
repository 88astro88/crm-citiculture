# Prepara la cartella «sito/» che Cloudflare Pages pubblica sul web (30/11/2026).
# La lancia Cloudflare a ogni invio su GitHub (comando di build: python3 strumenti/prepara_sito.py · cartella: sito);
# si può lanciare anche a mano per vedere cosa andrebbe online.
# Va online SOLO la versione online del CRM: la pagina (da CRM.html, come genera_online.py), config.js con la sola chiave pubblica,
# db.js, le parti del programma e gli stili. NON vanno online crm_dati.js (dati di contatti e aziende), i documenti, le prove, gli strumenti.
# Solo libreria standard di Python (gira sui server di Cloudflare).
import os, re, sys, shutil

RADICE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SITO = os.path.join(RADICE, "sito")
FILE = ["config.js", "db.js", "accessi.js", "utenti.js", "crm.js", "anag.js", "azioni.js", "dasistemare.js", "outlook.js", "posta.js", "esporta.js", "chiavi.js", "crm.css", "crm-colori.css",
        "stile/stile-paolo.js", "stile/stile-paolo.css"]
PARTI = ["crm_dati.js", "stile/stile-paolo.js", "utenti.js", "crm.js", "anag.js", "azioni.js", "dasistemare.js"]

def ferma(m): sys.exit("ERRORE: " + m)

src = open(os.path.join(RADICE, "CRM.html"), encoding="utf-8").read()
blocco = "".join('<script src="%s"></script>\n' % p for p in PARTI)
if blocco not in src: ferma("in CRM.html i <script> in fondo non sono quelli attesi: aggiornare prepara_sito.py")
pagina = src.replace(blocco, '<script src="config.js"></script>\n<script src="db.js"></script>\n')
pagina = pagina.replace("<head>", '<head>\n<meta name="robots" content="noindex, nofollow">', 1)
cfg = open(os.path.join(RADICE, "config.js"), encoding="utf-8").read()
if re.search(r"sb_secret_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{20,}|postgres(ql)?://", cfg): ferma("config.js contiene qualcosa che non deve andare online")
if not re.search(r'schema:\s*"public"', cfg): ferma("config.js non punta ai dati veri (schema public)")

if os.path.isdir(SITO): shutil.rmtree(SITO)
os.makedirs(os.path.join(SITO, "stile"))
open(os.path.join(SITO, "index.html"), "w", encoding="utf-8", newline="\n").write(pagina)
for f in FILE: shutil.copyfile(os.path.join(RADICE, f), os.path.join(SITO, f))
# Intestazioni per Cloudflare Pages: niente copie vecchie (gli aggiornamenti si vedono subito), niente motori di ricerca, niente cornici altrui
open(os.path.join(SITO, "_headers"), "w", encoding="utf-8", newline="\n").write(
    "/*\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n")
for n in os.listdir(SITO):
    if n.endswith((".json", ".md", ".py", ".txt", ".bak")) or n == "crm_dati.js": ferma("nel sito è finito un file che non deve andarci: " + n)
print("sito/ pronto: index.html + " + ", ".join(FILE) + " + _headers")
