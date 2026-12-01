# Ricarica dei deal da Mokapen (1/12/2026, richiesta di Paolo: «i dati vecchi NON li voglio»).
# Legge deal_completo.csv (esportazione Mokapen del 30/11) e SOSTITUISCE nel database deal, azioni, aziende e contatti.
# Restano come sono: persone e accessi (utente e tabelle collegate), pipeline, categorie e stati, registro, viste salvate.
# Paolo aveva chiesto di tenere quello creato da Benedict nelle ultime 12 ore: il 1/12 alle 8:20 non c'era nulla (controllato);
# per sicurezza lo script si ferma se trova deal, azioni, aziende o contatti creati da BM.
# Tutto in UNA transazione: alla fine rifà i conti; se un numero non torna annulla e il database resta com'era.
# Uso: py -3 ricarica_mokapen.py <deal_completo.csv> [--prova] [--schema prova]
#      --prova  fa tutto, rifà i conti e poi annulla comunque
# Prima della ricarica vera: copia_database.py (copia completa in import/).
import os, sys, csv, re, json, datetime, collections
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
PROVA = "--prova" in sys.argv
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
if not SCHEMA.replace("_", "").isalpha() or not SCHEMA.islower(): raise SystemExit("Nome di schema non valido")
FILE = next((a for a in sys.argv[1:] if a.lower().endswith(".csv")), None)
ESITO = os.path.join(QUI, "esito_ricarica_mokapen" + ("" if SCHEMA == "public" else "_" + SCHEMA) + ".txt")
righe = ["Ricarica dei deal da Mokapen, schema " + SCHEMA + (" (PROVA: alla fine si annulla)" if PROVA else "") + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
avvisi = []

ESCLUDI_TEST = {"54283"}   # «ZZ Test Owner Cascade SRL»: dato di prova (scelta di Paolo del 30/11: i dati di prova non si importano)
NA = "Non assegnati"


def fine(codice):
    t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t); sys.exit(codice)


if not FILE or not os.path.isfile(FILE): righe.append("ERRORE: manca il file deal_completo.csv"); fine(1)

# ---------- date nel testo (come strumenti/genera_crm.py) ----------
MESI = {"gennaio": 1, "febbraio": 2, "marzo": 3, "aprile": 4, "maggio": 5, "giugno": 6, "luglio": 7, "agosto": 8, "settembre": 9, "ottobre": 10,
        "novembre": 11, "dicembre": 12, "gen": 1, "feb": 2, "mar": 3, "apr": 4, "mag": 5, "giu": 6, "lug": 7, "ago": 8, "set": 9, "sett": 9, "ott": 10, "nov": 11, "dic": 12}


def ymd(y, mo, d):
    try:
        y = int(y); y = y + 2000 if y < 100 else y
        return datetime.date(y, int(mo), int(d)).isoformat()
    except Exception:
        return ""


def data_da_testo(t):
    t = t.lower()
    mm = re.search(r"\b(20\d\d)-(\d{2})-(\d{2})\b", t)   # in più: le date ISO dei task di Mokapen («scadenza 2026-06-26»)
    if mm: return ymd(mm.group(1), mm.group(2), mm.group(3))
    mm = re.search(r"\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})\b", t)
    if mm: return ymd(mm.group(3), mm.group(2), mm.group(1))
    mm = re.search(r"\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|gen|feb|mar|apr|mag|giu|lug|ago|sett|set|ott|nov|dic)\b\.?(?:\s+(\d{2,4}))?", t)
    if mm: return ymd(mm.group(3) or 2026, MESI[mm.group(2)], mm.group(1))
    return ""


def lst(s, sep="|"): return [x.strip() for x in (s or "").split(sep) if x.strip()]


def ts(x): return x[:16] if re.match(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}", x or "") else None


# ---------- lettura del file ----------
R = list(csv.DictReader(open(FILE, encoding="utf-8-sig"), delimiter=";"))
righe.append("File: %s (%d deal)" % (FILE, len(R)))
if len(R) != len({r["deal_id"] for r in R}): righe.append("ERRORE: deal ripetuti nel file"); fine(1)
esclusi = [r for r in R if r["deal_id"] in ESCLUDI_TEST]
R = [r for r in R if r["deal_id"] not in ESCLUDI_TEST]
OGGI = datetime.datetime.now().strftime("%Y-%m-%d"); ADESSO = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

aziende, contatti, recapiti, legami = {}, {}, {}, {}
deals, azioni = [], []


def recap(cid, parte):
    p = parte.strip(); low = p.lower()
    if not p: return False
    if "@" in p and " " not in p: tipo = "email"
    elif "linkedin." in low: tipo = "linkedin"
    elif low.startswith(("http", "www.")): tipo = "sito"
    elif re.fullmatch(r"[+\d][\d\s./\-()]{5,}", p) and sum(ch.isdigit() for ch in p) >= 6:
        dg = re.sub(r"\D", "", p); tipo = "cell" if dg.startswith("3") or dg.startswith("393") else "tel"
    else: return False
    recapiti.setdefault((cid, tipo, p), {"contatto": cid, "tipo": tipo, "valore": p, "principale": not any(k[0] == cid and k[1] == tipo for k in recapiti)})
    return True


for r in R:
    creato = ts(r["data_creazione_originale"]) or ts(r["data_creazione"]) or ADESSO
    agg = ts(r["data_aggiornamento"]) or creato
    azi = list(zip(lst(r["azienda_ids"]), lst(r["aziende"])))
    if len(azi) != int(r["n_aziende"] or 0): avvisi.append(r["deal_id"] + ": aziende e loro id non tornano");
    for k, n in azi: aziende.setdefault(k, n)
    cti = list(zip(lst(r["contatto_ids"]), lst(r["contatti"])))
    if len(cti) != int(r["n_contatti"] or 0): avvisi.append(r["deal_id"] + ": contatti e loro id non tornano")
    det = [l.strip() for l in (r["contatti_dettaglio"] or "").split("\n") if l.strip()]
    for i, (k, n) in enumerate(cti):
        c = contatti.setdefault(k, {"nome_completo": n, "ruolo": None})
        if i < len(det) and det[i].startswith(n) and "(" in det[i]:
            for parte in det[i][det[i].index("(") + 1: det[i].rindex(")") if ")" in det[i] else None].split(";"):
                if not recap(k, parte) and parte.strip() and not c["ruolo"]: c["ruolo"] = parte.strip()[:200]
        if len(azi) == 1: legami.setdefault((azi[0][0], k), True)   # come la pagina: un contatto sta nell'azienda del deal se il deal ne ha una sola
    tags = lst(r["etichette"])
    esito = r["esito"]
    desc = r["descrizione"].strip()
    if r["note"].strip(): desc = (desc + "\n\nNote: " if desc else "Note: ") + r["note"].strip()
    d = {"codice": "DL-" + r["deal_id"].zfill(6), "idm": r["deal_id"], "titolo": r["titolo"].strip() or "(senza titolo)",
         "tags": tags, "stato": r["stato"].strip(), "esito": esito, "responsabile": r["responsabile"].strip(),
         "collaboratori": lst(r["collaboratori"]), "origine": r["origine"].strip() or None, "descrizione": desc or None,
         "scadenza": r["data_scadenza"][:10] if re.match(r"^\d{4}-\d{2}-\d{2}", r["data_scadenza"]) else None,
         "chiusa_il": (ts(r["data_chiusura"]) or agg) if esito in ("perso", "vinto") else None,
         "chiusura_motivo": (r["motivo_perdita"].strip()[:300] or None) if esito in ("perso", "vinto") else None,
         "creato_da": r["creato_da"].strip(), "creato_il": creato, "aggiornato_il": agg, "stato_dal": agg,
         "aziende": [k for k, _ in azi], "contatti": [k for k, _ in cti]}
    deals.append(d)
    # azioni dalla checklist: «[x] testo» = completata, «[ ] testo» = da fare; le righe senza segno continuano la precedente
    voci, cur = [], None
    for l in (r["checklist"] or "").split("\n"):
        if not l.strip(): continue
        mm = re.match(r"^\[( |x|X)\]\s*(.*)$", l.strip())
        if mm: cur = [mm.group(1).lower() == "x", mm.group(2).strip()]; voci.append(cur)
        elif cur: cur[1] += " " + l.strip()
        else: cur = [False, l.strip()]; voci.append(cur)
    for fatta, testo in voci:
        g = data_da_testo(testo)
        q = (g + " 00:00") if g else creato
        if fatta and q[:10] > OGGI: q = ADESSO   # come la sistemazione crm_azdata_v2: una completata non sta nel futuro
        azioni.append({"deal": d["codice"], "testo": testo, "quando": q, "presunta": not g, "fatta": fatta, "creato_il": creato,
                       "assegnata_a": d["responsabile"]})
for i, a in enumerate(azioni): a["codice"] = "AC-%06d" % (i + 1)

# catena delle azioni (come la sistemazione crm_azdata_v7): ogni completata viene gestita dalla successiva del deal; resta «manca follow-up» solo l'ultima
gestita, colleg = set(), []
per_deal = collections.defaultdict(list)
for a in azioni: per_deal[a["deal"]].append(a)
kx = lambda a: a["quando"] + "|" + a["codice"]
for a in azioni:
    if not a["fatta"] or a["codice"] in gestita: continue
    l = per_deal[a["deal"]]
    y = min((z for z in l if z is not a and kx(z) > kx(a)), key=kx, default=None)
    if not y: y = min((z for z in l if z is not a and not z["fatta"]), key=kx, default=None)
    if y: colleg.append({"azione": y["codice"], "gestisce": a["codice"]}); gestita.add(a["codice"])

righe.append("Esclusi (dati di prova): " + (", ".join(r["deal_id"] + " " + r["titolo"] for r in esclusi) or "nessuno"))
righe.append("Da caricare: %d deal, %d azioni (%d completate, %d da fare, %d con data presunta), %d collegamenti, %d aziende, %d contatti, %d recapiti, %d legami azienda-contatto"
             % (len(deals), len(azioni), sum(a["fatta"] for a in azioni), sum(not a["fatta"] for a in azioni), sum(a["presunta"] for a in azioni),
                len(colleg), len(aziende), len(contatti), len(recapiti), len(legami)))
righe.append("")


def carica(c, tabella, dati, colonne, ritorna=None):   # come importa.py
    if not dati: return []
    defs = ", ".join(n + " " + ("text" if t == "ts" else t) for n, t in colonne)
    def espr(n, t):
        if t != "ts": return "x." + n
        e = "(cast(x." + n + " as timestamp) at time zone 'Europe/Rome')"
        return "coalesce(" + e + ", now())" if n in ("creato_il", "aggiornato_il", "stato_dal") else e
    sql = "insert into " + tabella + " (" + ", ".join(n for n, _ in colonne) + ") select " + ", ".join(espr(n, t) for n, t in colonne) + \
          " from jsonb_to_recordset(cast(:j as jsonb)) as x(" + defs + ")" + (" returning " + ritorna if ritorna else "")
    return c.run(sql, j=json.dumps([{n: r.get(n) for n, _ in colonne} for r in dati], ensure_ascii=False))


c = None
try:
    c = collega(timeout=180)
    c.run("set search_path to " + SCHEMA)
    c.run("begin")
    c.run("select set_config('crm.registro', 'no', true)")   # la ricarica resta in import_lotto, non nel registro
    q = lambda s, **k: c.run(s, **k)[0][0]
    prima = c.run("select (select count(*) from deal), (select count(*) from azione), (select count(*) from azienda), (select count(*) from contatto)")[0]
    righe.append("Nel database prima: %d deal, %d azioni, %d aziende, %d contatti" % tuple(prima))
    bm = c.run("""select (select count(*) from deal where creato_da = u.id), (select count(*) from azione where autore = u.id),
                         (select count(*) from azienda where creato_da = u.id), (select count(*) from contatto where creato_da = u.id)
                  from utente u where sigla = 'BM'""")
    if bm and any(bm[0]):
        c.run("rollback"); righe.append("ERRORE: ci sono dati creati da Benedict (BM): " + str(bm[0]) + ". Vanno tenuti: la ricarica si ferma."); fine(1)

    U = {n: i for i, n in c.run("select id, nome from utente")}
    PL = {n: i for i, n in c.run("select id, nome from pipeline")}
    if NA not in PL: c.run("rollback"); righe.append("ERRORE: manca la pipeline «" + NA + "»"); fine(1)
    ST = collections.defaultdict(dict); PRIMO = {}
    for pid, nome, tipo, ordine in c.run("select pipeline_id, nome, tipo, ordine from pipeline_stato order by pipeline_id, ordine"):
        ST[pid][nome] = (tipo); PRIMO.setdefault(pid, nome)

    def chi(n, dove):
        if not n: return None
        if n in U: return U[n]
        avvisi.append("persona sconosciuta «" + n + "» in " + dove + ": lasciata vuota"); return None

    # ---------- via i dati vecchi ----------
    c.run("update deal set chiusura_azione_id = null, copia_di_deal_id = null")
    via = collections.OrderedDict()
    for t in ("azione_collegamento", "azione_contatto", "azione_azienda", "azione", "deal_collaboratore", "deal_azienda", "deal_contatto", "deal_etichetta",
              "deal", "azienda_progetto", "azienda_contatto", "consenso", "rapporto_social", "recapito", "indirizzo", "valutazione", "azienda", "contatto"):
        via[t] = len(c.run("delete from " + t + " returning 1"))
    via["import_mappa (vecchie corrispondenze)"] = len(c.run("delete from import_mappa where tabella in ('deal', 'azione', 'azienda', 'contatto') returning 1"))
    righe.append("Tolti: " + ", ".join("%s %d" % (k, v) for k, v in via.items()))

    lotto = q("insert into import_lotto (fonte, file, note) values ('mokapen', :f, :n) returning id", f=os.path.basename(FILE),
              n="Ricarica completa da Mokapen (esportazione del 30/11) richiesta da Paolo l'1/12: sostituiti deal, azioni, aziende e contatti.")
    mappa = []

    # ---------- aziende e contatti ----------
    righe_az = [{"codice": "AZ-%06d" % (i + 1), "idm": k, "nome": n, "origine": "Mokapen"} for i, (k, n) in enumerate(aziende.items())]
    A = {}
    for i, idm in carica(c, "azienda", righe_az, [("codice", "text"), ("idm", "text"), ("nome", "text"), ("origine", "text")], "id, idm"): A[idm] = i
    righe_ct = []
    for i, (k, x) in enumerate(contatti.items()):
        p = x["nome_completo"].split()
        righe_ct.append({"codice": "CT-%06d" % (i + 1), "idm": k, "nome": p[0] if p else x["nome_completo"], "cognome": " ".join(p[1:]) or None, "origine": "Mokapen"})
    C = {}
    for i, idm in carica(c, "contatto", righe_ct, [("codice", "text"), ("idm", "text"), ("nome", "text"), ("cognome", "text"), ("origine", "text")], "id, idm"): C[idm] = i
    carica(c, "recapito", [{"contatto_id": C[x["contatto"]], "tipo": x["tipo"], "valore": x["valore"], "principale": x["principale"]} for x in recapiti.values()],
           [("contatto_id", "bigint"), ("tipo", "text"), ("valore", "text"), ("principale", "boolean")])
    carica(c, "azienda_contatto", [{"azienda_id": A[a], "contatto_id": C[k], "ruolo": contatti[k]["ruolo"], "principale": False, "attivo": True} for a, k in legami],
           [("azienda_id", "bigint"), ("contatto_id", "bigint"), ("ruolo", "text"), ("principale", "boolean"), ("attivo", "boolean")])
    for k, i in A.items(): mappa.append(("azienda", "mokapen:" + k, i))
    for k, i in C.items(): mappa.append(("contatto", "mokapen:" + k, i))

    # ---------- deal ----------
    for d in deals:
        p = next((t for t in d["tags"] if t in PL), NA)
        pid = PL[p]; s = d["stato"]
        if s not in ST[pid]: avvisi.append(d["codice"] + ": stato «" + s + "» non c'è in " + p + ", messo in «" + PRIMO[pid] + "»"); s = PRIMO[pid]
        tipo = ST[pid][s]
        if tipo != {"aperto": "aperto", "perso": "perso", "vinto": "vinto"}.get(d["esito"], "aperto"): avvisi.append(d["codice"] + ": esito Mokapen «" + d["esito"] + "» ma stato «" + s + "» (" + tipo + ")")
        if tipo == "aperto": d["chiusa_il"] = None; d["chiusura_motivo"] = None
        d.update(pipeline=p, pipeline_id=pid, stato_nome=s, tipo=tipo, responsabile_id=chi(d["responsabile"], d["codice"]), creato_da_id=chi(d["creato_da"], d["codice"] + " (creato da)"))
    col = [("codice", "text"), ("idm", "text"), ("titolo", "text"), ("pipeline_id", "bigint"), ("stato_id", "bigint"), ("stato_dal", "ts"), ("responsabile_id", "bigint"),
           ("origine", "text"), ("descrizione", "text"), ("scadenza", "date"), ("chiusura_motivo", "text"), ("chiusa_il", "ts"), ("creato_da", "bigint"),
           ("creato_il", "ts"), ("aggiornato_il", "ts")]
    SID = {(pid, n): i for i, pid, n in c.run("select id, pipeline_id, nome from pipeline_stato")}
    D = {cod: i for i, cod in carica(c, "deal", [dict(d, stato_id=SID[(d["pipeline_id"], d["stato_nome"])], creato_da=d["creato_da_id"]) for d in deals], col, "id, codice")}
    for d in deals: mappa.append(("deal", "mokapen:" + d["idm"], D[d["codice"]]))
    carica(c, "deal_collaboratore", [{"deal_id": D[d["codice"]], "utente_id": u} for d in deals for u in dict.fromkeys(x for x in (chi(n, d["codice"] + " (a supporto)") for n in d["collaboratori"]) if x)],
           [("deal_id", "bigint"), ("utente_id", "bigint")])
    carica(c, "deal_azienda", [{"deal_id": D[d["codice"]], "azienda_id": A[k], "ordine": n} for d in deals for n, k in enumerate(dict.fromkeys(d["aziende"]))],
           [("deal_id", "bigint"), ("azienda_id", "bigint"), ("ordine", "smallint")])
    carica(c, "deal_contatto", [{"deal_id": D[d["codice"]], "contatto_id": C[k], "ordine": n, "principale": n == 0} for d in deals for n, k in enumerate(dict.fromkeys(d["contatti"]))],
           [("deal_id", "bigint"), ("contatto_id", "bigint"), ("ordine", "smallint"), ("principale", "boolean")])
    carica(c, "deal_etichetta", [{"deal_id": D[d["codice"]], "nome": e} for d in deals for e in dict.fromkeys(d["tags"])], [("deal_id", "bigint"), ("nome", "text")])

    # ---------- azioni ----------
    rows = [{"codice": a["codice"], "tipo": "nota", "quando": a["quando"], "solo_data": a["quando"][11:16] == "00:00", "deal_id": D[a["deal"]],
             "assegnata_a": chi(a["assegnata_a"], a["codice"]), "descrizione": a["testo"] or None, "stato": "completata" if a["fatta"] else "da_fare",
             "data_presunta": a["presunta"], "origine": "importata", "creato_il": a["creato_il"]} for a in azioni]
    AZ = {cod: i for i, cod in carica(c, "azione", rows, [("codice", "text"), ("tipo", "text"), ("quando", "ts"), ("solo_data", "boolean"), ("deal_id", "bigint"),
          ("assegnata_a", "bigint"), ("descrizione", "text"), ("stato", "text"), ("data_presunta", "boolean"), ("origine", "text"), ("creato_il", "ts")], "id, codice")}
    carica(c, "azione_collegamento", [{"azione_id": AZ[x["azione"]], "gestisce_azione_id": AZ[x["gestisce"]]} for x in colleg], [("azione_id", "bigint"), ("gestisce_azione_id", "bigint")])
    for a in azioni: mappa.append(("azione", "mokapen:" + a["codice"], AZ[a["codice"]]))
    carica(c, "import_mappa", [{"fonte": "mokapen", "tabella": t, "id_esterno": e, "record_id": i, "lotto_id": lotto} for t, e, i in mappa],
           [("fonte", "text"), ("tabella", "text"), ("id_esterno", "text"), ("record_id", "bigint"), ("lotto_id", "bigint")])

    # ---------- conti ----------
    c.run("set constraints all immediate")
    attesi = collections.OrderedDict([
        ("deal", len(deals)), ("deal non assegnati", sum(d["pipeline"] == NA for d in deals)),
        ("deal aperti", sum(d["tipo"] == "aperto" for d in deals)), ("deal persi", sum(d["tipo"] == "perso" for d in deals)), ("deal vinti", sum(d["tipo"] == "vinto" for d in deals)),
        ("azioni", len(azioni)), ("azioni completate", sum(a["fatta"] for a in azioni)), ("azioni da fare", sum(not a["fatta"] for a in azioni)),
        ("azioni con data presunta", sum(a["presunta"] for a in azioni)), ("collegamenti", len(colleg)), ("aziende", len(aziende)), ("contatti", len(contatti)),
        ("recapiti", len(recapiti)), ("legami azienda-contatto", len(legami)), ("aziende dei deal", sum(len(set(d["aziende"])) for d in deals)),
        ("contatti dei deal", sum(len(set(d["contatti"])) for d in deals)), ("etichette di deal", sum(len(set(d["tags"])) for d in deals)),
        ("collaboratori", sum(len({x for x in (U.get(n) for n in d["collaboratori"]) if x}) for d in deals))])
    nel = collections.OrderedDict([
        ("deal", q("select count(*) from deal")), ("deal non assegnati", q("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.speciale")),
        ("deal aperti", q("select count(*) from deal d join pipeline_stato s on s.id = d.stato_id where s.tipo = 'aperto'")),
        ("deal persi", q("select count(*) from deal d join pipeline_stato s on s.id = d.stato_id where s.tipo = 'perso'")),
        ("deal vinti", q("select count(*) from deal d join pipeline_stato s on s.id = d.stato_id where s.tipo = 'vinto'")),
        ("azioni", q("select count(*) from azione")), ("azioni completate", q("select count(*) from azione where stato = 'completata'")),
        ("azioni da fare", q("select count(*) from azione where stato = 'da_fare'")), ("azioni con data presunta", q("select count(*) from azione where data_presunta")),
        ("collegamenti", q("select count(*) from azione_collegamento")), ("aziende", q("select count(*) from azienda")), ("contatti", q("select count(*) from contatto")),
        ("recapiti", q("select count(*) from recapito")), ("legami azienda-contatto", q("select count(*) from azienda_contatto")),
        ("aziende dei deal", q("select count(*) from deal_azienda")), ("contatti dei deal", q("select count(*) from deal_contatto")),
        ("etichette di deal", q("select count(*) from deal_etichetta")), ("collaboratori", q("select count(*) from deal_collaboratore"))])
    righe.append(""); righe.append("Conti                          dal file  nel database")
    ok = True
    for k in attesi:
        ok &= attesi[k] == nel[k]; righe.append("  %-28s %8s  %12s%s" % (k, attesi[k], nel[k], "" if attesi[k] == nel[k] else "   <-- NON TORNA"))
    righe.append(""); righe.append("Deal per pipeline: " + ", ".join("%s %d" % (p, n) for p, n in c.run("select p.nome, count(*) from deal d join pipeline p on p.id = d.pipeline_id group by 1, p.ordine order by p.ordine")))
    righe.append("Deal per responsabile: " + ", ".join("%s %d" % (p or "nessuno", n) for p, n in c.run("select u.nome, count(*) from deal d left join utente u on u.id = d.responsabile_id group by 1 order by 2 desc")))
    righe.append("Restano: %d persone, %d pipeline, %d stati, %d righe di registro" % tuple(c.run("select (select count(*) from utente), (select count(*) from pipeline), (select count(*) from pipeline_stato), (select count(*) from registro)")[0]))
    if avvisi: righe.append(""); righe.append("Avvisi (%d):" % len(avvisi)); righe += ["  " + a for a in avvisi[:60]]
    c.run("update import_lotto set righe_lette = :n, righe_nuove = :n, righe_scartate = :s where id = :l", n=len(mappa), s=len(esclusi), l=lotto)
    # 1/12 pomeriggio (correzione): i contatori dei codici (crm_salva, crm_seq_<tabella>) devono stare oltre il codice più alto caricato,
    # altrimenti ogni deal, azione, azienda o contatto nuovo creato dalla pagina riceve un codice già usato e il salvataggio viene rifiutato.
    for t in ("deal", "azione", "azienda", "contatto"):
        m = q("select coalesce(max(substring(codice from '[0-9]+$')::bigint), 0) from " + t)
        if m: c.run("select setval('crm_seq_%s', greatest(:m, (select last_value from crm_seq_%s)))" % (t, t), m=m)
        righe.append("Contatore dei codici %s: %s" % (t, q("select last_value from crm_seq_" + t)))
    righe.append("")
    if not ok: c.run("rollback"); righe.append("I CONTI NON TORNANO: ricarica annullata, il database è rimasto com'era."); fine(1)
    if PROVA: c.run("rollback"); righe.append("Prova riuscita: i conti tornano. Tutto annullato come richiesto (--prova)."); fine(0)
    c.run("commit")
    righe.append("CONFERMATO: ricarica fatta (lotto %d)." % lotto)
    c.close()
except SystemExit:
    raise
except Exception as e:
    try:
        if c: c.run("rollback")
    except Exception: pass
    righe.append("ERRORE: " + type(e).__name__ + ": " + str(e)); righe.append("Ricarica annullata: il database è rimasto com'era."); fine(1)
fine(0)
