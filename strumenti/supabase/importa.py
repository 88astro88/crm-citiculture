# Importa nel database Supabase i dati preparati da prepara_import.py (30/11/2026).
# Tutto in UNA transazione: alla fine rifà i conti sul database e li confronta con quelli preparati;
# se anche un solo numero non torna, annulla tutto e il database resta com'era.
# Rifiuta di partire se nel database ci sono già utenti o deal (niente doppioni).
# Uso: py -3 importa.py            importa e conferma
#      py -3 importa.py --prova    fa tutto, rifà i conti e poi annulla comunque (non resta nulla)
import os, sys, json, datetime, collections
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
PREP = os.path.join(QUI, "import", "preparato_import.json")
PROVA = "--prova" in sys.argv
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"   # «prova» = database delle prove (30/11)
if not SCHEMA.replace("_", "").isalpha() or not SCHEMA.islower(): raise SystemExit("Nome di schema non valido")
ESITO = os.path.join(QUI, "esito_importa" + ("" if SCHEMA == "public" else "_" + SCHEMA) + ".txt")
righe = ["Importazione nel database, schema " + SCHEMA + (" (PROVA: alla fine si annulla)" if PROVA else "") + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]


def fine(codice):
    t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t); sys.exit(codice)


def carica(c, tabella, dati, colonne, ritorna=None):
    """colonne: [(nome, tipo)], tipo 'ts' = testo «aaaa-mm-gg hh:mm» letto come ora di Roma."""
    if not dati: return []
    defs = ", ".join(n + " " + ("text" if t == "ts" else t) for n, t in colonne)
    def espr(n, t):
        if t != "ts": return "x." + n
        e = "(cast(x." + n + " as timestamp) at time zone 'Europe/Rome')"
        return "coalesce(" + e + ", now())" if n in ("creato_il", "aggiornato_il", "stato_dal") else e   # colonne obbligatorie
    sel = ", ".join(espr(n, t) for n, t in colonne)
    sql = "insert into " + tabella + " (" + ", ".join(n for n, _ in colonne) + ") select " + sel + \
          " from jsonb_to_recordset(cast(:j as jsonb)) as x(" + defs + ")" + (" returning " + ritorna if ritorna else "")
    return c.run(sql, j=json.dumps([{n: r.get(n) for n, _ in colonne} for r in dati], ensure_ascii=False))


if not os.path.isfile(PREP):
    righe.append("ERRORE: manca import/preparato_import.json: lanciare prima prepara_import.py"); fine(1)
P = json.load(open(PREP, encoding="utf-8"))
righe.append("Dati preparati il " + P["preparato_il"] + " da " + P["fonte"]); righe.append("")
c = None
try:
    c = collega(timeout=120)
    c.run("set search_path to " + SCHEMA)
    if c.run("select count(*) from schema_migrazione")[0][0] < 4:
        righe.append("ERRORE: le tabelle non ci sono ancora: lanciare prima APPLICA_MIGRAZIONI.bat"); fine(1)
    gia = c.run("select (select count(*) from utente), (select count(*) from deal)")[0]
    if gia[0] or gia[1]:
        righe.append("ERRORE: nel database ci sono già %d utenti e %d deal: l'importazione non riparte su dati esistenti." % (gia[0], gia[1])); fine(1)

    c.run("begin")
    c.run("select set_config('crm.registro', 'no', true)")   # l'importazione resta in import_lotto, non nel registro
    lotto = c.run("insert into import_lotto (fonte, file, note) values ('browser', :f, :n) returning id",
                  f=P["fonte"], n="Prima importazione: crm_dati.js + esportazione del browser. Esclusi i dati di prova (scelta di Paolo del 30/11).")[0][0]
    mappa = []   # (tabella, id_esterno, id)

    # utenti
    U = {cod: i for i, cod in carica(c, "utente", P["utenti"], [("codice", "text"), ("nome", "text"), ("sigla", "text"), ("email", "text"), ("ruolo", "text"),
         ("attivo", "boolean"), ("vede_non_assegnati", "boolean"), ("fuso_orario", "text"), ("fascia_oraria", "text"), ("creato_il", "ts")], "id, codice")}
    for u in P["utenti"]:
        mappa.append(("utente", u["codice"], U[u["codice"]]))
        if u.get("creato_da") in U: c.run("update utente set creato_da = :a where id = :b", a=U[u["creato_da"]], b=U[u["codice"]])
    carica(c, "utente_visibilita", [{"utente_id": U[v["utente"]], "responsabile_id": U[v["responsabile"]]} for v in P["visibilita"]],
           [("utente_id", "bigint"), ("responsabile_id", "bigint")])

    # pipeline
    CAT = {n: i for i, n in carica(c, "pipeline_categoria", [{"nome": n, "ordine": k} for k, n in enumerate(P["categorie"])], [("nome", "text"), ("ordine", "integer")], "id, nome")}
    PL = {n: i for i, n in carica(c, "pipeline", [dict(p, categoria_id=CAT.get(p["categoria"])) for p in P["pipeline"]],
          [("nome", "text"), ("categoria_id", "bigint"), ("speciale", "boolean"), ("ordine", "integer")], "id, nome")}
    ST = {}
    for i, pid, nome in carica(c, "pipeline_stato", [dict(s, pipeline_id=PL[s["pipeline"]]) for s in P["stati"]],
            [("pipeline_id", "bigint"), ("nome", "text"), ("ordine", "integer"), ("tipo", "text"), ("ruolo", "text"), ("durata_max_giorni", "integer")], "id, pipeline_id, nome"):
        ST[(pid, nome)] = i

    # aziende e contatti
    def chi(x): return U.get(x) if x else None
    A = {}; C = {}
    rows = [dict(a, responsabile_id=chi(a["responsabile"])) for a in P["aziende"]]
    idA = {cod: i for i, cod in carica(c, "azienda", rows, [("codice", "text"), ("nome", "text"), ("tipo", "text"), ("settore", "text"), ("dimensione", "text"), ("fatturato", "text"),
           ("origine", "text"), ("responsabile_id", "bigint"), ("descrizione", "text"), ("note", "text"), ("etichetta", "text"), ("lotto", "date"),
           ("affidabilita", "text"), ("fonte", "text")], "id, codice")}
    for a in P["aziende"]: A[a["k"]] = idA[a["codice"]]; mappa.append(("azienda", a["k"], A[a["k"]]))
    rows = [dict(x, responsabile_id=chi(x["responsabile"])) for x in P["contatti"]]
    idC = {cod: i for i, cod in carica(c, "contatto", rows, [("codice", "text"), ("nome", "text"), ("cognome", "text"), ("saluto", "text"), ("data_nascita", "date"),
           ("lingue", "text"), ("origine", "text"), ("responsabile_id", "bigint"), ("descrizione", "text"), ("note", "text"), ("etichetta", "text"),
           ("priorita_dato", "text"), ("affidabilita", "text"), ("fonte", "text"), ("da_cercare", "boolean"), ("non_reinviare", "boolean"),
           ("non_reinviare_motivo", "text")], "id, codice")}
    for x in P["contatti"]: C[x["k"]] = idC[x["codice"]]; mappa.append(("contatto", x["k"], C[x["k"]]))
    val = [dict(x["valutazione"], azienda_id=A[x["k"]]) for x in P["aziende"] if x["valutazione"]] + \
          [dict(x["valutazione"], contatto_id=C[x["k"]]) for x in P["contatti"] if x["valutazione"]]
    carica(c, "valutazione", val, [("azienda_id", "bigint"), ("contatto_id", "bigint"), ("pertinenza", "smallint"), ("potenziale", "smallint"), ("raggiungibilita", "smallint")])
    carica(c, "indirizzo", [dict(x, azienda_id=A[x["azienda"]]) for x in P["indirizzi"]],
           [("azienda_id", "bigint"), ("via", "text"), ("cap", "text"), ("citta", "text"), ("provincia", "text"), ("paese", "text")])
    carica(c, "recapito", [dict(x, azienda_id=A[x["azienda"]]) for x in P["recapiti"]], [("azienda_id", "bigint"), ("tipo", "text"), ("valore", "text"), ("principale", "boolean")])
    carica(c, "azienda_contatto", [dict(x, azienda_id=A[x["azienda"]], contatto_id=C[x["contatto"]]) for x in P["legami"]],
           [("azienda_id", "bigint"), ("contatto_id", "bigint"), ("ruolo", "text"), ("principale", "boolean"), ("attivo", "boolean"), ("dal", "date"), ("al", "date")])

    # deal: prima gli originali, poi le copie (copia_di punta a un deal già inserito)
    D = {}
    col_deal = [("codice", "text"), ("idm", "text"), ("titolo", "text"), ("pipeline_id", "bigint"), ("stato_id", "bigint"), ("stato_dal", "ts"),
                ("responsabile_id", "bigint"), ("origine", "text"), ("descrizione", "text"), ("scadenza", "date"), ("obiettivo_eur", "numeric"),
                ("standby", "boolean"), ("standby_motivo", "text"), ("chiusura_motivo", "text"), ("chiusura_importo", "numeric"), ("chiusa_il", "ts"),
                ("stato_prima_chiusura_id", "bigint"), ("copia_di_deal_id", "bigint"), ("posizione", "integer"), ("creato_da", "bigint"),
                ("creato_il", "ts"), ("aggiornato_il", "ts")]
    def riga_deal(d):
        pid = PL[d["pipeline"]]
        return dict(d, pipeline_id=pid, stato_id=ST[(pid, d["stato"])], responsabile_id=chi(d["responsabile"]), creato_da=chi(d["creato_da"]),
                    stato_prima_chiusura_id=ST.get((pid, d["stato_prima_chiusura"])) if d["stato_prima_chiusura"] else None,
                    copia_di_deal_id=D.get(d["copia_di"]) if d["copia_di"] else None)
    cod_b = {d["id_browser"]: d["codice"] for d in P["deal"]}
    for d in P["deal"]: d["copia_di"] = cod_b.get(d["copia_di"]) if d["copia_di"] else None
    for gruppo in ([d for d in P["deal"] if not d["copia_di"]], [d for d in P["deal"] if d["copia_di"]]):
        for i, cod in carica(c, "deal", [riga_deal(d) for d in gruppo], col_deal, "id, codice"): D[cod] = i
    for d in P["deal"]: mappa.append(("deal", d["id_browser"], D[d["codice"]]))
    carica(c, "deal_collaboratore", [{"deal_id": D[d["codice"]], "utente_id": U[u]} for d in P["deal"] for u in dict.fromkeys(d["collaboratori"])],
           [("deal_id", "bigint"), ("utente_id", "bigint")])
    carica(c, "deal_azienda", [{"deal_id": D[d["codice"]], "azienda_id": A[k], "ordine": n} for d in P["deal"] for n, k in enumerate(dict.fromkeys(d["aziende"]))],
           [("deal_id", "bigint"), ("azienda_id", "bigint"), ("ordine", "smallint")])
    carica(c, "deal_contatto", [{"deal_id": D[d["codice"]], "contatto_id": C[k], "ordine": n, "principale": n == 0} for d in P["deal"] for n, k in enumerate(dict.fromkeys(d["contatti"]))],
           [("deal_id", "bigint"), ("contatto_id", "bigint"), ("ordine", "smallint"), ("principale", "boolean")])
    carica(c, "deal_etichetta", [{"deal_id": D[d["codice"]], "nome": e} for d in P["deal"] for e in d["etichette"]], [("deal_id", "bigint"), ("nome", "text")])

    # azioni
    rows = [dict(a, deal_id=D[a["deal"]], assegnata_a=chi(a["assegnata_a"]), autore=chi(a["autore"]),
                 eliminata_il=(a["creato_il"] or a["quando"]) if a["eliminata"] else None) for a in P["azioni"]]
    AZ = {cod: i for i, cod in carica(c, "azione", rows, [("codice", "text"), ("tipo", "text"), ("direzione", "text"), ("quando", "ts"), ("solo_data", "boolean"),
          ("deal_id", "bigint"), ("assegnata_a", "bigint"), ("autore", "bigint"), ("oggetto", "text"), ("modalita", "text"), ("descrizione", "text"),
          ("durata_min", "integer"), ("stato", "text"), ("completata_il", "ts"), ("prevista_il", "ts"), ("n_riprogrammazioni", "integer"),
          ("retroattiva", "boolean"), ("registrata_retro_il", "ts"), ("data_presunta", "boolean"), ("derivazione", "text"), ("origine", "text"),
          ("attesa_max_giorni", "integer"), ("revisione_casistica", "text"), ("revisione_da", "text"), ("revisione_a", "text"),
          ("eliminata", "boolean"), ("eliminata_il", "ts"), ("creato_il", "ts")], "id, codice")}
    for a in P["azioni"]: mappa.append(("azione", a["id_browser"], AZ[a["codice"]]))
    carica(c, "azione_contatto", [{"azione_id": AZ[a["codice"]], "contatto_id": C[k]} for a in P["azioni"] for k in dict.fromkeys(a["contatti"])], [("azione_id", "bigint"), ("contatto_id", "bigint")])
    carica(c, "azione_azienda", [{"azione_id": AZ[a["codice"]], "azienda_id": A[k]} for a in P["azioni"] for k in dict.fromkeys(a["aziende"])], [("azione_id", "bigint"), ("azienda_id", "bigint")])
    carica(c, "azione_collegamento", [{"azione_id": AZ[x["azione"]], "gestisce_azione_id": AZ[x["gestisce"]]} for x in P["collegamenti"]],
           [("azione_id", "bigint"), ("gestisce_azione_id", "bigint")])
    for d in P["deal"]:
        if d.get("chiusura_azione"): c.run("update deal set chiusura_azione_id = :a where id = :b", a=AZ[d["chiusura_azione"]], b=D[d["codice"]])

    carica(c, "import_mappa", [{"fonte": "browser", "tabella": t, "id_esterno": e, "record_id": i, "lotto_id": lotto} for t, e, i in mappa],
           [("fonte", "text"), ("tabella", "text"), ("id_esterno", "text"), ("record_id", "bigint"), ("lotto_id", "bigint")])

    # ---------- conti sul database ----------
    c.run("set constraints all immediate")   # i controlli di fine transazione (forma delle pipeline) scattano adesso, anche in prova
    q = lambda s: c.run(s)[0][0]
    db = collections.OrderedDict()
    db["deal"] = q("select count(*) from deal")
    db["deal non assegnati"] = q("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.speciale")
    for t_, n in (("aperto", "deal aperti"), ("perso", "deal persi"), ("vinto", "deal vinti")):
        db[n] = c.run("select count(*) from deal d join pipeline_stato s on s.id = d.stato_id where s.tipo = :t", t=t_)[0][0]
    db["pipeline"] = q("select count(*) from pipeline")
    db["azioni"] = q("select count(*) from azione where not eliminata")
    db["azioni completate"] = q("select count(*) from azione where not eliminata and stato = 'completata'")
    db["azioni da fare"] = q("select count(*) from azione where not eliminata and stato = 'da_fare'")
    db["azioni con data presunta"] = q("select count(*) from azione where not eliminata and data_presunta")
    db["collegamenti"] = q("select count(*) from azione_collegamento")
    db["aziende"] = q("select count(*) from azienda"); db["contatti"] = q("select count(*) from contatto")
    attesi_extra = {"utenti": len(P["utenti"]), "stati di pipeline": len(P["stati"]), "legami azienda-contatto": len(P["legami"]),
                    "aziende dei deal": sum(len(set(d["aziende"])) for d in P["deal"]), "contatti dei deal": sum(len(set(d["contatti"])) for d in P["deal"]),
                    "collaboratori": sum(len(set(d["collaboratori"])) for d in P["deal"]), "etichette di deal": sum(len(d["etichette"]) for d in P["deal"])}
    db_extra = {"utenti": q("select count(*) from utente"), "stati di pipeline": q("select count(*) from pipeline_stato"),
                "legami azienda-contatto": q("select count(*) from azienda_contatto"), "aziende dei deal": q("select count(*) from deal_azienda"),
                "contatti dei deal": q("select count(*) from deal_contatto"), "collaboratori": q("select count(*) from deal_collaboratore"),
                "etichette di deal": q("select count(*) from deal_etichetta")}
    # deal per pipeline e stato: un controllo riga per riga
    per_ps = collections.Counter((d["pipeline"], d["stato"]) for d in P["deal"])
    db_ps = collections.Counter({(p, s): n for p, s, n in c.run("select p.nome, s.nome, count(*) from deal d join pipeline p on p.id = d.pipeline_id join pipeline_stato s on s.id = d.stato_id group by 1, 2")})
    righe.append("Conti                          preparati  nel database")
    ok = True
    for k in db:
        v = P["conti"][k]; ok &= v == db[k]; righe.append("  %-28s %9s  %12s%s" % (k, v, db[k], "" if v == db[k] else "   <-- NON TORNA"))
    for k in attesi_extra:
        v = attesi_extra[k]; ok &= v == db_extra[k]; righe.append("  %-28s %9s  %12s%s" % (k, v, db_extra[k], "" if v == db_extra[k] else "   <-- NON TORNA"))
    diff = [(k, per_ps.get(k, 0), db_ps.get(k, 0)) for k in set(per_ps) | set(db_ps) if per_ps.get(k, 0) != db_ps.get(k, 0)]
    righe.append("  deal per pipeline e stato: " + ("%d combinazioni, tutte uguali" % len(per_ps) if not diff else "DIFFERENZE " + str(diff)))
    ok &= not diff
    c.run("update import_lotto set righe_lette = :n, righe_nuove = :n, righe_scartate = 0 where id = :l", n=len(mappa), l=lotto)
    righe.append("")
    if not ok:
        c.run("rollback"); righe.append("I CONTI NON TORNANO: importazione annullata, il database è rimasto com'era."); fine(1)
    if PROVA:
        c.run("rollback"); righe.append("Prova riuscita: i conti tornano. Tutto annullato come richiesto (--prova)."); fine(0)
    c.run("commit")   # qui si controllano anche la forma delle pipeline (vincoli a fine transazione)
    righe.append("CONFERMATO: dati importati (lotto %d, %d record mappati)." % (lotto, len(mappa)))
    c.close()
except SystemExit:
    raise
except Exception as e:
    try:
        if c: c.run("rollback")
    except Exception: pass
    righe.append("ERRORE: " + type(e).__name__ + ": " + str(e)); righe.append("Importazione annullata: il database è rimasto com'era."); fine(1)
fine(0)
