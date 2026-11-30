#!/usr/bin/env python3
"""Genera CRM_DATI.xlsx e crm_dati.js dal report CSV piu' recente dell'export Mokapen.

Uso:  python3 genera_crm.py [percorso del REPORT_OPPORTUNITA_MOKAPEN_*.csv]
Senza argomenti usa il report piu' recente in '07. COMMERCIALE/02 - COMMERCIALE/CHECK CRM - PAOLO'.
Legge solo; scrive CRM_DATI.xlsx e crm_dati.js nella cartella CRM (sopra a 'strumenti').
"""
import csv, glob, json, os, re, sys, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

QUI = os.path.dirname(os.path.abspath(__file__))
CRM = os.path.dirname(QUI)
ROOT = os.path.abspath(os.path.join(CRM, "..", "..", ".."))
CHECK = os.path.join(ROOT, "07. COMMERCIALE", "02 - COMMERCIALE", "CHECK CRM - PAOLO")

if len(sys.argv) > 1:
    src = sys.argv[1]
else:
    cand = sorted(glob.glob(os.path.join(CHECK, "REPORT_OPPORTUNITA_MOKAPEN_*.csv")))
    cand += sorted(glob.glob(os.path.join(CHECK, "STORICO CRM", "REPORT_OPPORTUNITA_MOKAPEN_*.csv")))
    cand = sorted(set(cand), key=lambda p: os.path.basename(p))
    src = cand[-1]
m = re.search(r"(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})", os.path.basename(src))
dati_al = f"{m.group(1)} {m.group(2)}:{m.group(3)}" if m else ""

rows = list(csv.DictReader(open(src, encoding="utf-8-sig"), delimiter=";"))

# ---------- elenchi controllati ----------
STATI = [("Prospect", "aperto"), ("Connessione accettata", "aperto"), ("Triage in corso", "aperto"),
         ("Da rilanciare", "aperto"), ("Interessato", "aperto"), ("Chiamata senza risposta", "aperto"),
         ("Send email", "aperto"), ("Email intro", "aperto"), ("Fissata call meeting", "aperto"),
         ("recall per 2027", "aperto"), ("Vinto", "vinto"), ("Perso", "perso")]
UTENTI = [("Paolo Astrua", "PA", 11726), ("Luca Balbiano", "LB", 12311), ("Alberto Cardile", "AC", 12091),
          ("Caterina Massa", "CM", 12440), ("Marco Fontebasso", "MF", 11902)]
TAG = [("PIACENZA", 4664), ("GENERALE", 4665), ("SAN LUIGI", 4666), ("POLITECNICO", 4667), ("GENOVA", 4886)]
PIPELINES = [t for t, _ in TAG] + ["Non assegnati"]
PRIO = {"Alta": "alta", "Media": "media", "Bassa": "bassa", "": ""}
MESI = {"gennaio": 1, "febbraio": 2, "marzo": 3, "aprile": 4, "maggio": 5, "giugno": 6, "luglio": 7,
        "agosto": 8, "settembre": 9, "ottobre": 10, "novembre": 11, "dicembre": 12,
        "gen": 1, "feb": 2, "mar": 3, "apr": 4, "mag": 5, "giu": 6, "lug": 7, "ago": 8, "set": 9, "sett": 9,
        "ott": 10, "nov": 11, "dic": 12}

def ymd(y, mo, d):
    try:
        y = int(y); y = y + 2000 if y < 100 else y
        return datetime.date(y, int(mo), int(d)).isoformat()
    except Exception:
        return ""

def data_da_testo(t):
    """Prima data trovata nel testo (ISO) o ''. Anno mancante = 2026."""
    t = t.lower()
    mm = re.search(r"\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})\b", t)
    if mm:
        return ymd(mm.group(3), mm.group(2), mm.group(1))
    mm = re.search(r"\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|gen|feb|mar|apr|mag|giu|lug|ago|sett|set|ott|nov|dic)\b\.?(?:\s+(\d{2,4}))?", t)
    if mm:
        return ymd(mm.group(3) or 2026, MESI[mm.group(2)], mm.group(1))
    return ""

def lista(s):
    return [x.strip() for x in (s or "").split(",") if x.strip()]

# ---------- costruzione tabelle ----------
utente = {n: f"UT-{i+1:03d}" for i, (n, _, _) in enumerate(UTENTI)}
pip_id = {n: f"PL-{i+1:03d}" for i, n in enumerate(PIPELINES)}
stato_id = {(p, s): f"ST-{pi+1:02d}-{si+1:02d}" for pi, p in enumerate(PIPELINES) for si, (s, _) in enumerate(STATI)}
stato_tipo = dict(STATI)

aziende, contatti = {}, {}
def az_id(n):
    if n not in aziende:
        aziende[n] = f"AZ-{len(aziende)+1:06d}"
    return aziende[n]
def ct_id(n):
    if n not in contatti:
        contatti[n] = f"CT-{len(contatti)+1:06d}"
    return contatti[n]

T = {k: [] for k in ["deal", "deal_azienda", "deal_contatto", "deal_utente", "etichetta_assegnata",
                     "deal_pipeline", "azione", "riferimento_esterno"]}
web = []  # dati per la pagina
n_az = 0
rows.sort(key=lambda r: int(r["ID opportunità"]))
for r in rows:
    did = "DL-" + r["ID opportunità"].zfill(6)
    stato = r["Stato"].strip()
    esito = stato_tipo.get(stato, "aperto")
    tags = [t for t in lista(r.get("Label", "")) if t in dict(TAG)]
    pls = tags or ["Non assegnati"]
    prio = PRIO.get(r["Priorità"].strip(), "")
    creato, agg, fine = r["Data creazione"][:16], r["Data aggiornamento"][:16], r["Data fine"][:10]
    T["deal"].append([did, r["Titolo opportunità"].strip(), prio, r["Origine"].strip(), esito,
                      creato, agg, fine, r["Descrizione"].strip(), r["ID opportunità"]])
    az = lista(r["Aziende connesse"]); ct = lista(r["Contatti connessi"])
    for a in az:
        T["deal_azienda"].append([did, az_id(a), ""])
    for c in ct:
        T["deal_contatto"].append([did, ct_id(c), ""])
    resp = r["Responsabile"].strip()
    if resp:
        T["deal_utente"].append([did, utente.get(resp, resp), "responsabile"])
    for c in lista(r["Collaboratori"]):
        T["deal_utente"].append([did, utente.get(c, c), "collaboratore"])
    for t in tags:
        T["etichetta_assegnata"].append([f"ET-{[x for x, _ in TAG].index(t)+1:02d}", "deal", did])
    for p in pls:
        T["deal_pipeline"].append([did, pip_id[p], stato_id[(p, stato)] if (p, stato) in stato_id else "", stato])
    T["riferimento_esterno"].append(["deal", did, "mokapen", r["ID opportunità"]])
    # azioni dalla checklist ("v testo" = fatta, "- testo" = da fare)
    righe, cur = [], None
    for l in (r["Checklist"] or "").split("\n"):
        if not l.strip():
            continue
        mm = re.match(r"^([v\-])\s+(.*)$", l.strip(), re.I)
        if mm:
            cur = [mm.group(1).lower(), mm.group(2).strip()]; righe.append(cur)
        elif cur:
            cur[1] += " " + l.strip()
        else:
            cur = ["-", l.strip()]; righe.append(cur)
    az_web = []
    for flag, testo in righe:
        fatta = flag == "v"
        tipo = "scadenza" if re.match(r"^scadenza\b", testo, re.I) else ("fatta" if fatta else "da_fare")
        d = data_da_testo(testo)
        T["azione"].append([f"AC-{len(T['azione'])+1:06d}", did, tipo, testo, d if fatta else "", "" if fatta else d,
                            "fatta" if fatta else "aperta", "si" if d else "no"])
        az_web.append({"t": tipo, "s": "fatta" if fatta else "aperta", "x": testo, "d": d})
    scad = sorted(a["d"] for a in az_web if a["s"] == "aperta" and a["d"])
    web.append({"id": did, "idm": r["ID opportunità"], "titolo": r["Titolo opportunità"].strip(),
                "az": az, "ct": ct, "resp": resp, "collab": lista(r["Collaboratori"]), "stato": stato, "esito": esito,
                "prio": prio, "origine": r["Origine"].strip(), "tag": tags, "pl": pls, "creato": creato, "agg": agg,
                "fine": fine, "desc": r["Descrizione"].strip(), "azioni": az_web, "scad": scad[0] if scad else ""})

# ---------- Excel ----------
wb = Workbook()
HEAD = PatternFill("solid", fgColor="0C3332")
def foglio(nome, colonne, righe, larghezze=None, primo=False):
    ws = wb.active if primo else wb.create_sheet()
    ws.title = nome
    ws.append(colonne)
    for rr in righe:
        ws.append(rr)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = HEAD
        c.alignment = Alignment(vertical="center")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for i, col in enumerate(colonne, 1):
        w = (larghezze or {}).get(col)
        if not w:
            mx = max([len(str(col))] + [len(str(rr[i-1])) for rr in righe[:200] if i-1 < len(rr)])
            w = min(max(mx + 2, 10), 50)
        ws.column_dimensions[get_column_letter(i)].width = w
    return ws

n_deal = len(T["deal"])
leggimi = [
    ["CRM Citiculture - dati puliti (versione 1)"],
    [""],
    ["Dati riferiti al", dati_al + " (export Mokapen)"],
    ["Fonte", os.path.basename(src)],
    ["Generato il", datetime.datetime.now().strftime("%Y-%m-%d %H:%M")],
    ["Deal", n_deal], ["Aziende", len(aziende)], ["Contatti", len(contatti)], ["Azioni (dalla checklist)", len(T["azione"])],
    [""],
    ["Note"],
    ["1", "Una riga = un fatto. Gli id sono stabili (DL-, AZ-, CT-, UT-, PL-, ST-, ET-, AC-). Le liste stanno nei fogli di legame."],
    ["2", "Pipeline: le etichette di progetto di Mokapen sono diventate pipeline. Un deal senza etichetta sta in 'Senza etichetta'. Un deal con piu' etichette sta in piu' pipeline."],
    ["3", "Stato: Mokapen ne ha uno solo per deal; in migrazione lo stesso stato e' copiato in ogni pipeline del deal. L'ordine degli stati e' quello del menu Mokapen, provvisorio."],
    ["4", "Azioni: ricavate dal testo della checklist ('v' = fatta, '-' = da fare). Le date sono estratte dal testo: dove manca o e' ambigua resta vuota (colonna data_estratta)."],
    ["5", "Aziende e contatti sono unificati per nome: due omonimi diventano una sola scheda. Id Mokapen di aziende e contatti non presenti nell'export."],
    ["6", "Responsabile e collaboratori: foglio deal_utente. Priorita' vuota = non impostata in Mokapen."],
    ["7", "Questo file e' generato: la fonte resta Mokapen finche' non passiamo a modificare qui."],
]
ws0 = wb.active; ws0.title = "LEGGIMI"
for l in leggimi: ws0.append(l)
ws0["A1"].font = Font(bold=True, size=14); ws0.column_dimensions["A"].width = 26; ws0.column_dimensions["B"].width = 110
foglio("deal", ["id", "titolo", "priorita", "origine", "esito", "data_creazione", "data_aggiornamento", "data_fine", "descrizione", "id_mokapen"], T["deal"], {"titolo": 40, "descrizione": 60})
foglio("azienda", ["id", "nome"], [[i, n] for n, i in aziende.items()], {"nome": 50})
foglio("contatto", ["id", "nome_completo"], [[i, n] for n, i in contatti.items()], {"nome_completo": 40})
foglio("deal_azienda", ["deal_id", "azienda_id", "ruolo_nel_deal"], T["deal_azienda"])
foglio("deal_contatto", ["deal_id", "contatto_id", "ruolo_nel_deal"], T["deal_contatto"])
foglio("utente", ["id", "nome", "sigla", "id_mokapen"], [[f"UT-{i+1:03d}", n, s, k] for i, (n, s, k) in enumerate(UTENTI)])
foglio("deal_utente", ["deal_id", "utente_id", "ruolo"], T["deal_utente"])
foglio("etichetta", ["id", "nome", "id_mokapen"], [[f"ET-{i+1:02d}", n, k] for i, (n, k) in enumerate(TAG)])
foglio("etichetta_assegnata", ["etichetta_id", "oggetto_tipo", "oggetto_id"], T["etichetta_assegnata"])
foglio("pipeline", ["id", "nome", "attiva", "ordine"], [[pip_id[p], p, "si", i+1] for i, p in enumerate(PIPELINES)])
foglio("stato", ["id", "pipeline_id", "nome", "ordine", "tipo"],
       [[stato_id[(p, s)], pip_id[p], s, si+1, t] for p in PIPELINES for si, (s, t) in enumerate(STATI)])
foglio("deal_pipeline", ["deal_id", "pipeline_id", "stato_id", "stato_nome"], T["deal_pipeline"])
foglio("azione", ["id", "deal_id", "tipo", "testo", "data_azione", "scadenza", "stato", "data_estratta"], T["azione"], {"testo": 80})
foglio("riferimento_esterno", ["oggetto_tipo", "oggetto_id", "sistema", "chiave_esterna"], T["riferimento_esterno"])
wb.save(os.path.join(CRM, "CRM_DATI.xlsx"))

# ---------- dati per la pagina ----------
meta = {"dati_al": dati_al, "fonte": os.path.basename(src), "stati": [s for s, _ in STATI],
        "stato_tipo": stato_tipo, "pipelines": PIPELINES, "utenti": [{"nome": n, "sigla": s} for n, s, _ in UTENTI],
        "generato": datetime.datetime.now().strftime("%Y-%m-%d %H:%M")}
with open(os.path.join(CRM, "crm_dati.js"), "w", encoding="utf-8") as f:
    f.write("window.CRM_DATI = " + json.dumps({"meta": meta, "deals": web}, ensure_ascii=False, separators=(",", ":")) + ";\n")

print("fonte:", os.path.basename(src), "| dati al", dati_al)
print("deal", n_deal, "aziende", len(aziende), "contatti", len(contatti), "azioni", len(T["azione"]))
print("deal_pipeline", len(T["deal_pipeline"]), "con date estratte:", sum(1 for a in T["azione"] if a[7] == "si"), "/", len(T["azione"]))
