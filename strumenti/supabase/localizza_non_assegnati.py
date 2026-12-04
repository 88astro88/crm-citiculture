# Raccoglie gli indizi di localizzazione dei deal «Non assegnati» (4/12/2026, richiesta di Paolo: capire se l'azienda è su Torino, Piacenza o altrove).
# Sola lettura. Scrive import/non_assegnati_indizi.json (dati personali: fuori da git, come tutto import/*.json).
# Indizi: etichette Mokapen di altri deal della stessa azienda o contatto (dal file deal_completo.csv, se c'è), prefissi dei telefoni,
# domini delle email (= sito dell'azienda), parole di luogo in titolo, descrizione, note e testi delle azioni.
# Uso: py -3 localizza_non_assegnati.py [percorso di deal_completo.csv]
import os, sys, re, json, csv, collections
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
CSVF = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser("~"), "Desktop", "deal_completo.csv")
LUOGHI = {"TO": ["torino", "turin", "orbassano", "moncalieri", "rivoli", "collegno", "grugliasco", "settimo torinese", "chieri", "ivrea", "pinerolo", "nichelino", "venaria", "san luigi", "beinasco", "rivalta", "volpiano", "leinì", "leini", "carmagnola", "chivasso", "avigliana", "villar perosa", "susa"],
          "PC": ["piacenza", "castel san giovanni", "fiorenzuola", "podenzano", "rottofreno", "pontenure", "borgonovo", "val tidone", "valtidone", "bobbio", "cortemaggiore", "caorso", "gossolengo", "carpaneto"],
          "GE": ["genova", "genoa", "la spezia", "savona", "chiavari", "rapallo", "sestri"],
          "MI": ["milano", "milan", "monza", "sesto san giovanni", "rho", "segrate", "assago", "lodi"],
          "CN": ["cuneo", "alba", "bra", "fossano", "savigliano", "mondovì", "saluzzo"], "AT": ["asti"], "AL": ["alessandria", "novi ligure", "tortona", "casale monferrato"],
          "NO": ["novara"], "VC": ["vercelli"], "BI": ["biella"], "CR": ["cremona"], "PR": ["parma"], "PV": ["pavia", "voghera"], "BO": ["bologna"], "RM": ["roma", "rome"]}
PREF = [("011", "TO"), ("0523", "PC"), ("010", "GE"), ("02", "MI"), ("0171", "CN"), ("0173", "CN"), ("0141", "AT"), ("0131", "AL"), ("0321", "NO"), ("0161", "VC"), ("015", "BI"), ("0372", "CR"), ("0521", "PR"), ("0382", "PV"), ("051", "BO"), ("06", "RM"), ("0185", "GE"), ("0187", "SP"), ("019", "SV")]
GENERICI = {"gmail.com", "hotmail.com", "hotmail.it", "libero.it", "yahoo.com", "yahoo.it", "outlook.com", "outlook.it", "icloud.com", "live.com", "live.it", "tiscali.it", "virgilio.it", "alice.it", "fastwebnet.it", "pec.it", "legalmail.it", "me.com", "msn.com", "tin.it", "email.it"}

def luoghi(t):
    t = " " + (t or "").lower() + " "; r = set()
    for p, ws in LUOGHI.items():
        for w in ws:
            if re.search(r"(?<![a-zà-ù])" + re.escape(w) + r"(?![a-zà-ù])", t): r.add(p); break
    return r

try:
    c = collega(timeout=120); c.run("set search_path to public")
    D = c.run("""select d.id, d.codice, d.idm, d.titolo, coalesce(d.descrizione,''), coalesce(u.nome,''), s.nome, s.tipo, coalesce(d.origine,'')
                 from deal d join pipeline p on p.id = d.pipeline_id join pipeline_stato s on s.id = d.stato_id left join utente u on u.id = d.responsabile_id
                 where p.speciale and d.eliminato_il is null order by d.codice""")
    ids = [r[0] for r in D]
    AZ = collections.defaultdict(list); CT = collections.defaultdict(list); REC = collections.defaultdict(list); TX = collections.defaultdict(list)
    for did, aid, nome in c.run("select da.deal_id, a.id, a.nome from deal_azienda da join azienda a on a.id = da.azienda_id where da.deal_id = any(:i)", i=ids): AZ[did].append((aid, nome))
    for did, cid, n, cg in c.run("select dc.deal_id, k.id, coalesce(k.nome,''), coalesce(k.cognome,'') from deal_contatto dc join contatto k on k.id = dc.contatto_id where dc.deal_id = any(:i)", i=ids): CT[did].append((cid, (n + " " + cg).strip()))
    for aid, cid, tipo, val in c.run("""select r.azienda_id, r.contatto_id, r.tipo, r.valore from recapito r where r.azienda_id in (select azienda_id from deal_azienda where deal_id = any(:i))
                                         or r.contatto_id in (select contatto_id from deal_contatto where deal_id = any(:i))""", i=ids): REC[("a", aid) if aid else ("c", cid)].append((tipo, val))
    for did, t in c.run("select deal_id, coalesce(oggetto,'') || ' ' || coalesce(descrizione,'') from azione where deal_id = any(:i)", i=ids): TX[did].append(t)
    # etichette Mokapen di altri deal con la stessa azienda o lo stesso contatto (idm)
    etA, etC = collections.defaultdict(set), collections.defaultdict(set)
    if os.path.exists(CSVF):
        idm_na = {r[2] for r in D}
        for r in csv.DictReader(open(CSVF, encoding="utf-8-sig"), delimiter=";"):
            if r["deal_id"] in idm_na or not r["etichette"]: continue
            for a in filter(None, r["azienda_ids"].split("|")): etA[a].update(r["etichette"].split("|"))
            for k in filter(None, r["contatto_ids"].split("|")): etC[k].update(r["etichette"].split("|"))
        mapA = dict(c.run("select a.id, m.id_esterno from import_mappa m join azienda a on a.id = m.record_id where m.tabella = 'azienda' and m.id_esterno like 'mokapen:%'") or [])
        mapC = dict(c.run("select k.id, m.id_esterno from import_mappa m join contatto k on k.id = m.record_id where m.tabella = 'contatto' and m.id_esterno like 'mokapen:%'") or [])
    else:
        mapA, mapC = {}, {}
    out = []
    for did, cod, idm, tit, desc, resp, stato, tipo, orig in D:
        ind = collections.OrderedDict(); dom = set(); tel = []
        for aid, _ in AZ[did]:
            for t, v in REC[("a", aid)]:
                if t == "email" and "@" in v: dom.add(v.split("@")[1].lower())
                if t == "sito": dom.add(re.sub(r"^(https?://)?(www\.)?", "", v.lower()).split("/")[0])
                if t == "tel": tel.append(v)
            e = mapA.get(aid, "").replace("mokapen:", "")
            if e and etA.get(e): ind["etichette Mokapen (azienda)"] = sorted(etA[e])
        for cid, _ in CT[did]:
            for t, v in REC[("c", cid)]:
                if t == "email" and "@" in v: dom.add(v.split("@")[1].lower())
                if t == "tel": tel.append(v)
            e = mapC.get(cid, "").replace("mokapen:", "")
            if e and etC.get(e): ind.setdefault("etichette Mokapen (contatto)", sorted(etC[e]))
        pre = sorted({p for v in tel for (x, p) in PREF if re.sub(r"[^\d]", "", v).lstrip("0039").startswith(x.lstrip("0")) and re.sub(r"[^\d+]", "", v).replace("+39", "").startswith(x)})
        if pre: ind["prefisso telefono"] = pre
        l = luoghi(tit + " " + desc + " " + " ".join(TX[did]))
        if l: ind["luoghi nei testi"] = sorted(l)
        out.append({"id": did, "codice": cod, "titolo": tit, "aziende": [n for _, n in AZ[did]], "contatti": [n for _, n in CT[did]], "responsabile": resp, "stato": stato, "esito": tipo,
                    "origine": orig, "domini": sorted(d for d in dom if d and d not in GENERICI), "indizi": ind})
    os.makedirs(os.path.join(QUI, "import"), exist_ok=True)
    f = os.path.join(QUI, "import", "non_assegnati_indizi.json"); json.dump(out, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    n = collections.Counter(k for o in out for k in o["indizi"])
    print("deal:", len(out), "| con almeno un indizio:", sum(1 for o in out if o["indizi"]), "| con un dominio aziendale:", sum(1 for o in out if o["domini"]))
    print("indizi per tipo:", dict(n)); print("scritto:", f)
except Exception as e:
    print("ERRORE:", nascondi(e)); sys.exit(1)
