# Prepara l'importazione nel database (30/11/2026). NON tocca il database.
# Rifà ciò che la pagina fa all'avvio (crm.js, azioni.js, anag.js, utenti.js) partendo da crm_dati.js
# e dal file esportato dal browser, e scrive:
#   import/preparato_import.json   righe pronte per le tabelle (dati personali: resta in import/, fuori da git)
#   esito_prepara_import.txt       i conti, confrontati con quelli del CRM di oggi
# Uso: py -3 prepara_import.py [file di esportazione]   (di partenza: il più recente in import/)
import os, sys, json, glob, re, datetime, collections

QUI = os.path.dirname(os.path.abspath(__file__))
CRM = os.path.abspath(os.path.join(QUI, "..", ".."))
IMP = os.path.join(QUI, "import")
ESITO = os.path.join(QUI, "esito_prepara_import.txt")

# Scelte di Paolo del 30/11: dati di prova esclusi.
ESCLUDI_ORIGINE_DEAL = {"TEST-owner-cascade"}
ESCLUDI_AZIONI = {"AZ-N0001", "AZ-N0002", "AZ-N0003", "AZ-N0004", "AZ-N0005"}   # 4 email «TEST» e la Revisione su DL-058295
NA = "Non assegnati"
# Conti del CRM di oggi su dati senza modifiche (INVENTARIO_DOCUMENTAZIONE.md §1, PASSAGGIO_PYTHON_SUPABASE.md §7.5)
ATTESI = {"deal": 396, "deal non assegnati": 344, "deal aperti": 334, "deal persi": 61, "deal vinti": 1, "pipeline": 7,
          "azioni": 159, "azioni completate": 120, "azioni da fare": 39, "azioni con data presunta": 45,
          "collegamenti": 98, "aziende": 351, "contatti": 357}

righe = ["Preparazione dell'importazione - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
avvisi = []


def fine(codice):
    open(ESITO, "w", encoding="utf-8").write("\n".join(righe) + "\n")
    print("\n".join(righe)); sys.exit(codice)


def ferma(msg):
    righe.append("ERRORE: " + msg); righe.append("Niente è stato preparato."); fine(1)


# ---------- lettura ----------
t = open(os.path.join(CRM, "crm_dati.js"), encoding="utf-8").read()
DATI = json.loads(t[t.index("{"): t.rstrip().rstrip(";").rindex("}") + 1])
M, DEALS = DATI["meta"], DATI["deals"]
fe = sys.argv[1] if len(sys.argv) > 1 else (sorted(glob.glob(os.path.join(IMP, "crm_esportazione_*.json"))) or [None])[-1]
if not fe: ferma("nessun file crm_esportazione_*.json in import/")
ESP = json.load(open(fe, encoding="utf-8"))
if ESP.get("formato") != "crm-citiculture-esportazione": ferma("il file non è un'esportazione del CRM")
if ESP.get("dati_mokapen_al") != M.get("dati_al"): avvisi.append("l'esportazione si riferisce ai dati Mokapen del " + str(ESP.get("dati_mokapen_al")) + ", crm_dati.js a quelli del " + str(M.get("dati_al")))
L = {}
for k, v in ESP["dati"].items():
    if isinstance(v, str):
        try: v = json.loads(v)
        except Exception: pass
    L[k] = v
for k in ("crm_split_v1", "crm_azdata_v7", "crm_ut_v2"):
    if not L.get(k): ferma("nel browser esportato manca la sistemazione " + k + ": aprire il CRM una volta in quel browser e riesportare")
righe.append("File: crm_dati.js (Mokapen al " + M["dati_al"] + ") + " + os.path.basename(fe) + " (esportato il " + ESP["esportato_il"] + " da " + ESP["esportato_da"] + ")")
righe.append("")

# ---------- utenti (utenti.js) ----------
UT = L.get("crm_utenti") or []
ut_nome = {u["nome"]: u["id"] for u in UT}; ut_id = {u["id"]: u for u in UT}; ut_sig = {u["sigla"]: u["id"] for u in UT}
def utente(x, dove):
    if not x: return None
    if x in ut_id: return x
    if x in ut_nome: return ut_nome[x]
    if x in ut_sig: return ut_sig[x]
    avvisi.append("utente sconosciuto «" + x + "» in " + dove + ": lasciato vuoto"); return None
utenti = [{"codice": u["id"], "nome": u["nome"], "sigla": u["sigla"], "email": u.get("email") or None, "ruolo": u.get("ruolo") or "utente",
           "attivo": u.get("attivo", True) is not False, "vede_non_assegnati": bool(u.get("nonAss")), "fuso_orario": u.get("fuso") or "Europe/Rome",
           "fascia_oraria": u.get("fascia") or None, "creato_da": u.get("creato_da") or None, "creato_il": u.get("creato") or None} for u in UT]
visibilita = [{"utente": u["id"], "responsabile": utente(v, "visibilità di " + u["id"])} for u in UT for v in (u.get("vede") or [])]
visibilita = [v for v in visibilita if v["responsabile"]]

# ---------- pipeline (crm.js, righe 30–60) ----------
PP = L.get("crm_pipe") or {}
PP.setdefault("def", {}); PP.setdefault("ren", {}); PP.setdefault("canc", [])
BASES = [{"n": n, "t": M["stato_tipo"][n]} for n in M["stati"]]
if not any(x["n"] == "Attivati" for x in BASES): BASES.insert(1, {"n": "Attivati", "t": "aperto"})
ordine = PP.get("ordine") or [PP["ren"].get(p, p) for p in M["pipelines"]]
for p in M["pipelines"]:
    c = PP["ren"].get(p, p)
    if c not in ordine and p not in PP["canc"]: ordine.append(c)
cats = PP.get("cats") or ["Adozione", "Location", "Formazione"]
def defP(p): return PP["def"].get(p) or {"stati": BASES, "rinom": {}}
def statiP(p): return [x["n"] for x in defP(p)["stati"]]
pipeline, stati = [], []
for i, p in enumerate(ordine):
    d = defP(p); cat = d.get("cat") if d.get("cat") in cats else None
    pipeline.append({"nome": p, "categoria": None if p == NA else cat, "speciale": p == NA, "ordine": i})
    l = d["stati"]
    vin = [x for x in l if x["t"] == "vinto"]; per = [x for x in l if x["t"] == "perso"]
    if len(l) < 4 or l[0]["t"] != "aperto" or l[1]["t"] != "aperto" or len(vin) != 1 or len(per) != 1:
        ferma("la pipeline «" + p + "» non ha la forma richiesta (Prospect, Attivati, … , un win, un fail)")
    for j, x in enumerate(l):
        ruolo = "prospect" if j == 0 else "attivati" if j == 1 else "win" if x["t"] == "vinto" else "fail" if x["t"] == "perso" else None
        g = x.get("g"); g = int(g) if g not in (None, "", 0, "0") else None
        stati.append({"pipeline": p, "nome": x["n"], "ordine": j, "tipo": x["t"], "ruolo": ruolo, "durata_max_giorni": g})
tipo_stato = {(s["pipeline"], s["nome"]): s["tipo"] for s in stati}

# ---------- deal (crm.js: nuovi, eliminati, applicaCampi, st, quando, sosp, chiusure, ordine) ----------
KCAMPI = ["resp", "pl", "collab", "ct", "az", "titolo", "origine", "fine", "desc", "obiettivo"]
campi = L.get("crm_campi") or {}; spost = L.get("crm_spostamenti") or {}; quando = L.get("crm_quando") or {}
sosp = L.get("crm_sosp") or {}; chius = L.get("crm_chiusure") or {}; ordm = L.get("crm_ordine") or {}
elim = {x["id"]: x for x in (L.get("crm_eliminati") or [])}
tutti = [dict(d) for d in DEALS] + [dict(d, _nuovo=True) for d in (L.get("crm_nuovi") or [])]
for d in tutti:
    for k in KCAMPI:
        o = [PP["ren"].get(x, x) for x in d.get("pl", [])] if (k == "pl" and not d.get("_nuovo")) else d.get(k)
        m = campi.get(d["id"], {})
        d[k] = m[k] if k in m else o
def st(d, p):
    m = spost.get(d["id"], {})
    if p in m: s = m[p]
    elif d.get("_nuovo"): s = d["stato"]
    else: s = (defP(p).get("rinom") or {}).get(d["stato"], d["stato"])
    l = defP(p)["stati"]
    if any(x["n"] == s for x in l): return s
    return next((x["n"] for x in l if x["t"] == "aperto"), l[0]["n"])
pos = {}
for k, ids in ordm.items():
    for i, x in enumerate(ids): pos.setdefault(x, {})[k] = i

caricati = [d for d in tutti if d["id"] not in elim]   # nella pagina i deal eliminati non si caricano
esclusi_deal = [d for d in caricati if d.get("origine") in ESCLUDI_ORIGINE_DEAL]
deals = []
for d in caricati:
    if d in esclusi_deal: continue
    p = (d.get("pl") or [NA])[0]
    if p not in ordine: avvisi.append(d["id"] + ": pipeline «" + p + "» inesistente, messo in «" + NA + "»"); p = NA
    s = st(d, p); ch = chius.get(d["id"]) or {}
    t_ = tipo_stato[(p, s)]
    deals.append({
        "id_browser": d["id"], "idm": d.get("idm") or None, "titolo": d.get("titolo") or "(senza titolo)",
        "pipeline": p, "stato": s, "tipo": t_,
        "stato_dal": (quando.get(d["id"]) or {}).get(p) or d.get("agg") or d.get("creato"),
        "responsabile": utente(d.get("resp"), d["id"]), "origine": d.get("origine") or None, "descrizione": d.get("desc") or None,
        "scadenza": d.get("fine")[:10] if re.match(r"^\d{4}-\d{2}-\d{2}", d.get("fine") or "") else None,
        "obiettivo_eur": float(str(d.get("obiettivo")).replace(",", ".")) if re.match(r"^\d+([.,]\d+)?$", str(d.get("obiettivo") or "")) else None,
        "standby": d["id"] in sosp and t_ == "aperto", "standby_motivo": sosp.get(d["id"]) if t_ == "aperto" else None,
        "chiusura_motivo": (ch.get("m") or None) if t_ != "aperto" else None,
        "chiusura_importo": ch.get("i") if t_ == "vinto" and ch.get("i") not in (None, "") else None,
        "chiusa_il": (ch.get("q") or None) if t_ != "aperto" else None,
        "stato_prima_chiusura": ch.get("pr") or None, "chiusura_azione": ch.get("az") or None,
        "copia_di": d.get("copia_di") or None, "posizione": pos.get(d["id"], {}).get(p + "|" + s),
        "creato_da": utente(d.get("creato_da"), d["id"]) if d.get("creato_da") else None,
        "creato_il": d.get("creato"), "aggiornato_il": d.get("agg") or d.get("creato"),
        "collaboratori": [x for x in (utente(c, d["id"] + " collaboratori") for c in d.get("collab") or []) if x],
        "aziende": [x for x in d.get("az") or [] if x], "contatti": [x for x in d.get("ct") or [] if x],
        "etichette": sorted(set(d.get("tag") or [])),
    })
    if d["id"] in sosp and t_ != "aperto": avvisi.append(d["id"] + ": standby su un deal chiuso, ignorato")
# codici dei deal nuovi: DL- sopra il massimo (SCHEMA.md §3.6)
mx = max(int(re.sub(r"\D", "", d["id_browser"])) for d in deals if d["id_browser"].startswith("DL-"))
for d in deals:
    d["codice"] = d["id_browser"] if d["id_browser"].startswith("DL-") else None
for d in sorted([d for d in deals if not d["codice"]], key=lambda x: x["id_browser"]):
    mx += 1; d["codice"] = "DL-%06d" % mx
cod = {d["id_browser"]: d["codice"] for d in deals}
for d in deals:
    if d["copia_di"] and d["copia_di"] not in cod: avvisi.append(d["id_browser"] + ": copia di un deal non importato"); d["copia_di"] = None

# ---------- azioni (azioni.js, tutte()) ----------
AZ = L.get("crm_azioni") or {}; ov = AZ.get("ov") or {}
def vuota(): return {"id": "", "tipo": "nota", "dir": "", "quando": "", "deal": "", "ct": [], "az": [], "assegnata": "", "autore": "", "testo": "", "oggetto": "", "mod": "", "durata": "", "esec": "fatta", "eseguita": "", "prev": "", "riprog": 0, "retro": False, "retroIl": "", "lega": [], "deriv": "", "ann": False, "imp": False, "creata": "", "att": 999}
grezze = []
for d in caricati:
    for i, a in enumerate(d.get("azioni") or []):
        r = vuota(); r.update(id="AZ-" + d["id"] + "-" + str(i), deal=d["id"], imp=True, testo=a.get("x") or "",
                              quando=(a["d"][:10] + " 00:00") if a.get("d") else (d.get("creato") or "")[:16],
                              esec="fatta" if a.get("s") == "fatta" else "pianificata", assegnata=d.get("resp") or "", creata=d.get("creato") or "")
        if not a.get("d") and d.get("creato"): r["datAuto"] = True
        r.update(ov.get(r["id"]) or {}); grezze.append(r)
ids_caricati = {d["id"] for d in caricati}
for r in AZ.get("nuove") or []:
    if r.get("deal") and r["deal"] not in ids_caricati: continue
    x = vuota(); x.update(r); grezze.append(x)
conti_pagina = {"azioni": sum(1 for a in grezze if not a["ann"])}
esclusi_az = [a for a in grezze if a["id"] in ESCLUDI_AZIONI or a["deal"] in {d["id"] for d in esclusi_deal}]
DIR = {"out": "uscita", "in": "entrata"}; DER = {"risp": "risposta", "fail": "fail", "failnota": "nota_fail", "acc": "accettata", "rif": "rifiutata"}
azioni = []; n = 0
for a in grezze:
    if a in esclusi_az: continue
    if not a.get("quando"): ferma(a["id"] + ": azione senza data")
    if a.get("deriv") and a["deriv"] not in DER: ferma(a["id"] + ": derivazione sconosciuta «" + a["deriv"] + "»")
    n += 1; fz = a.get("fz") or {}
    att = a.get("att"); att = int(att) if att not in (None, "", 999, "999") else None
    azioni.append({
        "id_browser": a["id"], "codice": "AC-%06d" % n, "tipo": a["tipo"], "direzione": DIR.get(a.get("dir")),
        "quando": a["quando"][:16], "solo_data": a["quando"][11:16] in ("", "00:00"), "deal": cod[a["deal"]],
        "assegnata_a": utente(a.get("assegnata"), a["id"]), "autore": utente(a.get("autore"), a["id"]),
        "oggetto": a.get("oggetto") or None, "modalita": (a.get("mod") or None) if a["tipo"] != "forz" else None,
        "descrizione": a.get("testo") or None, "durata_min": int(a["durata"]) if str(a.get("durata") or "").isdigit() and int(a["durata"]) > 0 else None,
        "stato": "completata" if a.get("esec") == "fatta" else "da_fare", "completata_il": a.get("eseguita") or None,
        "prevista_il": a.get("prev") or None, "n_riprogrammazioni": int(a.get("riprog") or 0),
        "retroattiva": bool(a.get("retro")), "registrata_retro_il": a.get("retroIl") or None, "data_presunta": bool(a.get("datAuto")),
        "derivazione": DER.get(a.get("deriv")) if a.get("deriv") else None,
        "origine": "sistema" if a["tipo"] == "forz" else "importata" if a.get("imp") else "manuale",
        "attesa_max_giorni": att,
        "revisione_casistica": (fz.get("k") or "vecchia") if a["tipo"] == "forz" else None,
        "revisione_da": fz.get("da") if a["tipo"] == "forz" else None, "revisione_a": fz.get("a") if a["tipo"] == "forz" else None,
        "eliminata": bool(a.get("ann")), "creato_il": a.get("creata") or None,
        "contatti": [x for x in a.get("ct") or [] if x], "aziende": [x for x in a.get("az") or [] if x], "lega": list(a.get("lega") or []),
    })
az_cod = {a["id_browser"]: a["codice"] for a in azioni}
collegamenti = []
for a in azioni:
    for g in a.pop("lega"):
        if g in az_cod: collegamenti.append({"azione": a["codice"], "gestisce": az_cod[g]})
        else: avvisi.append(a["id_browser"] + ": collega un'azione non importata (" + g + ")")
for d in deals:
    if d["chiusura_azione"]: d["chiusura_azione"] = az_cod.get(d["chiusura_azione"])

# ---------- aziende e contatti (anag.js: sync, indice) ----------
AN = L.get("crm_anag") or {}; AN.setdefault("az", {}); AN.setdefault("ct", {}); AN.setdefault("canc", {"az": [], "ct": []}); AN.setdefault("leg", {})
SEP = "\u0001"
def split_nome(k):
    p = str(k).split()
    return [p[0] if p else "", ""] if len(p) < 2 else [" ".join(p[:-1]), p[-1]]
for tt in ("az", "ct"):   # sync(): un nome nei deal senza scheda ne riceve una, con l'origine più frequente
    cnt = collections.defaultdict(collections.Counter)
    for d in caricati:
        for k in d.get(tt) or []:
            if k and d.get("origine"): cnt[k][d["origine"]] += 1
            elif k: cnt[k]
    for k, o in cnt.items():
        if k in AN[tt] or k in AN["canc"].get(tt, []): continue
        r = {"k": k, "nome": k} if tt == "az" else dict(zip(("nome", "cognome"), split_nome(k)), k=k)
        r["origine"] = o.most_common(1)[0][0] if o else ""; AN[tt][k] = r
conti_pagina["aziende"] = len(AN["az"]); conti_pagina["contatti"] = len(AN["ct"])
usati = {tt: {k for d in caricati if d not in esclusi_deal for k in d.get(tt) or []} for tt in ("az", "ct")}
solo_test = {tt: sorted(k for d in esclusi_deal for k in d.get(tt) or [] if k not in usati[tt]) for tt in ("az", "ct")}
for tt in ("az", "ct"):
    for r in AN[tt].values():
        for campo in ("rec", "prog", "rap"):
            if r.get(campo): ferma("la scheda «" + r["k"] + "» ha dati in «" + campo + "»: l'importazione di questi campi non è ancora scritta")
        if r.get("cons"): ferma("la scheda «" + r["k"] + "» ha consensi: l'importazione non è ancora scritta")
def data(x): return x[:10] if re.match(r"^\d{4}-\d{2}-\d{2}", str(x or "")) else None
def cap1(x): return (x[:1].upper() + x[1:]) if x else None
def voti(r):
    v = [r.get("pert") or None, r.get("pot") or None, r.get("racc") or None]
    return {"pertinenza": v[0], "potenziale": v[1], "raggiungibilita": v[2]} if any(v) else None
aziende, contatti, indirizzi, recapiti = [], [], [], []
for i, r in enumerate(x for x in AN["az"].values() if x["k"] not in solo_test["az"]):
    tp = r.get("tipo") or ""; tp = "Istituzione" if tp.lower() == "ente" else cap1(tp)
    aziende.append({"k": r["k"], "codice": "AZ-%06d" % (i + 1), "nome": r.get("nome") or r["k"], "tipo": tp, "settore": r.get("settore") or None,
                    "dimensione": cap1(r.get("dimensione")), "fatturato": r.get("fatturato") or None, "origine": r.get("origine") or None,
                    "responsabile": utente(r.get("resp"), "azienda " + r["k"]), "descrizione": r.get("desc") or None, "note": r.get("note") or None,
                    "etichetta": r.get("etich") or None, "lotto": data(r.get("lotto")), "affidabilita": r.get("aff") or None, "fonte": r.get("fonte") or None,
                    "valutazione": voti(r)})
    if any(r.get(c) for c in ("indirizzo", "cap", "citta", "prov", "paese")):
        indirizzi.append({"azienda": r["k"], "via": r.get("indirizzo") or None, "cap": r.get("cap") or None, "citta": r.get("citta") or None, "provincia": r.get("prov") or None, "paese": r.get("paese") or None})
    if r.get("sito"): recapiti.append({"azienda": r["k"], "tipo": "sito", "valore": r["sito"], "principale": True})
for i, r in enumerate(x for x in AN["ct"].values() if x["k"] not in solo_test["ct"]):
    contatti.append({"k": r["k"], "codice": "CT-%06d" % (i + 1), "nome": r.get("nome") or "", "cognome": r.get("cognome") or "", "saluto": r.get("saluto") or None,
                     "data_nascita": data(r.get("nascita")), "lingue": r.get("lingue") or None, "origine": r.get("origine") or None,
                     "responsabile": utente(r.get("resp"), "contatto " + r["k"]), "descrizione": r.get("desc") or None, "note": r.get("note") or None,
                     "etichetta": r.get("etich") or None, "priorita_dato": r.get("prio") or None, "affidabilita": r.get("aff") or None, "fonte": r.get("fonte") or None,
                     "da_cercare": bool(r.get("cerca")), "non_reinviare": bool(r.get("nonRe")), "non_reinviare_motivo": r.get("nonReM") or None,
                     "valutazione": voti(r)})
ka = {a["k"] for a in aziende}; kc = {c["k"] for c in contatti}
vis = {}
for d in caricati:
    if d in esclusi_deal: continue
    if len(d.get("az") or []) == 1:
        for c in d.get("ct") or []: vis[d["az"][0] + SEP + c] = 1
for lk, o in AN["leg"].items():
    if o.get("man"): vis[lk] = 1
legami = []
for lk in vis:
    a, c = lk.split(SEP); o = AN["leg"].get(lk) or {}
    if o.get("rim") or a not in ka or c not in kc: continue
    legami.append({"azienda": a, "contatto": c, "ruolo": o.get("ruolo") or None, "principale": bool(o.get("princ")), "attivo": o.get("att") is not False, "dal": data(o.get("dal")), "al": data(o.get("al"))})
pr = collections.Counter(l["contatto"] for l in legami if l["principale"])
for c, n_ in pr.items():
    if n_ > 1: ferma("il contatto «" + c + "» ha più aziende principali")
for d in deals:
    for k in d["aziende"]:
        if k not in ka: ferma(d["id_browser"] + ": azienda «" + k + "» senza scheda")
    for k in d["contatti"]:
        if k not in kc: ferma(d["id_browser"] + ": contatto «" + k + "» senza scheda")
for a in azioni:
    a["aziende"] = [k for k in a["aziende"] if k in ka]; a["contatti"] = [k for k in a["contatti"] if k in kc]

# ---------- conti ----------
def conti(dl, al, cl, nz, nc):
    c = collections.OrderedDict()
    c["deal"] = len(dl); c["deal non assegnati"] = sum(1 for d in dl if d["pipeline"] == NA)
    for t_, nome in (("aperto", "deal aperti"), ("perso", "deal persi"), ("vinto", "deal vinti")): c[nome] = sum(1 for d in dl if d["tipo"] == t_)
    c["pipeline"] = len(pipeline)
    vive = [a for a in al if not a["eliminata"]]
    c["azioni"] = len(vive); c["azioni completate"] = sum(1 for a in vive if a["stato"] == "completata"); c["azioni da fare"] = sum(1 for a in vive if a["stato"] == "da_fare")
    c["azioni con data presunta"] = sum(1 for a in vive if a["data_presunta"]); c["collegamenti"] = len(cl); c["aziende"] = nz; c["contatti"] = nc
    return c
fin = conti(deals, azioni, collegamenti, len(aziende), len(contatti))
righe.append("Conti                       atteso  pagina-oggi  da importare")
pag = {"deal": len(caricati), "azioni": conti_pagina["azioni"], "aziende": conti_pagina["aziende"], "contatti": conti_pagina["contatti"]}
for k, v in fin.items():
    righe.append("  %-26s %6s  %11s  %12s" % (k, ATTESI.get(k, ""), pag.get(k, ""), v))
righe += ["", "Esclusi (scelta di Paolo del 30/11):",
          "  deal: " + (", ".join(d["id"] + " «" + d["titolo"] + "»" for d in esclusi_deal) or "nessuno"),
          "  azioni: " + (", ".join(a["id"] + " (" + a["tipo"] + ", " + a["deal"] + ")" for a in esclusi_az) or "nessuna"),
          "  aziende presenti solo nei deal esclusi: " + (", ".join(solo_test["az"]) or "nessuna"),
          "  contatti presenti solo nei deal esclusi: " + (", ".join(solo_test["ct"]) or "nessuno")]
righe += ["", "Altro da importare: %d utenti, %d stati di pipeline, %d legami azienda-contatto, %d indirizzi, %d recapiti, %d valutazioni, %d etichette di deal, %d collaboratori"
          % (len(utenti), len(stati), len(legami), len(indirizzi), len(recapiti), sum(1 for x in aziende + contatti if x["valutazione"]),
             sum(len(d["etichette"]) for d in deals), sum(len(d["collaboratori"]) for d in deals)),
          "Codici: deal nuovi " + (", ".join(d["id_browser"] + "→" + d["codice"] for d in deals if d["id_browser"] != d["codice"]) or "nessuno"),
          "Deal chiusi senza motivo (da Mokapen): %d" % sum(1 for d in deals if d["tipo"] != "aperto" and not d["chiusura_motivo"])]
if avvisi: righe += ["", "Avvisi:"] + ["  " + a for a in avvisi]
out = {"preparato_il": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "fonte": "crm_dati.js + " + os.path.basename(fe),
       "conti": fin, "utenti": utenti, "visibilita": visibilita, "categorie": cats, "pipeline": pipeline, "stati": stati,
       "aziende": aziende, "contatti": contatti, "legami": legami, "indirizzi": indirizzi, "recapiti": recapiti,
       "deal": deals, "azioni": azioni, "collegamenti": collegamenti}
json.dump(out, open(os.path.join(IMP, "preparato_import.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
righe += ["", "Scritto: import/preparato_import.json"]
fine(0)
