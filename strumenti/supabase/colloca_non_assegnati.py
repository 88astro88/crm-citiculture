# Colloca i deal «Non assegnati» nelle pipeline proposte (4/12/2026, ok di Paolo: «metti tutto nella scelta primaria»).
# Legge import/proposta_pipeline_non_assegnati.csv (da proposta_non_assegnati.py). Scrive COME IL SUPERADMIN: valgono le regole del database
# e il registro firma lui. Una sola transazione con i conti alla fine. Lo stato resta quello di prima (stesso nome nella pipeline nuova).
# In più: Illumia passa a Paolo; città e provincia delle aziende di cui Claude conosce la sede, SOLO dove l'azienda non ha ancora un indirizzo.
# Uso: py -3 colloca_non_assegnati.py [--prova]
import os, sys, csv, json
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__)); PROVA = "--prova" in sys.argv
R = list(csv.DictReader(open(os.path.join(QUI, "import", "proposta_pipeline_non_assegnati.csv"), encoding="utf-8-sig"), delimiter=";"))
# Sede (conoscenza generale di Claude, 4/12; non verificata sul web): solo quelle sicure. (parola nel nome, città, provincia)
SEDI = [("Coop Alleanza 3.0", "Villanova di Castenaso", "BO"), ("Guala Closures", "Spinetta Marengo", "AL"), ("Intercos", "Agrate Brianza", "MB"),
        ("Park Hyatt Milano", "Milano", "MI"), ("Promotica", "Desenzano del Garda", "BS"), ("RadiciGroup", "Gandino", "BG"), ("TXT Group", "Milano", "MI"),
        ("Cogne Acciai Speciali", "Aosta", "AO"), ("KRUK Italia", "Milano", "MI"), ("Siemens SpA", "Milano", "MI"), ("Synergie Italia", "Torino", "TO"),
        ("Philip Morris Manufacturing", "Valsamoggia", "BO"), ("Iveco Group", "Torino", "TO"), ("MV Agusta", "Varese", "VA"), ("Tenaris", "Dalmine", "BG"),
        ("Ferrero", "Alba", "CN"), ("B. Braun", "Milano", "MI"), ("Bracco Imaging", "Milano", "MI"), ("Casa del Caffe Vergnano", "Santena", "TO"),
        ("ANIE", "Milano", "MI"), ("Fondazione Cassa di Risparmio di Fossano", "Fossano", "CN"), ("LUIGI BANDERA", "Busto Arsizio", "VA"),
        ("San Bernardo", "Garessio", "CN"), ("Engineering Group", "Roma", "RM"), ("Feralpi", "Lonato del Garda", "BS"), ("Pinin Pero", "Neive", "CN"),
        ("Cerved", "San Donato Milanese", "MI"), ("UNRAE", "Roma", "RM"), ("Viatris", "Milano", "MI"), ("Latteria Soresina", "Soresina", "CR"),
        ("Tinexta", "Roma", "RM"), ("Sapio", "Monza", "MB"), ("Duferco Energia", "Genova", "GE"), ("Fondazione CRT", "Torino", "TO"),
        ("Villar Perosa", "Villar Perosa", "TO"), ("Fontanafredda", "Serralunga d'Alba", "CN"), ("De Agostini", "Novara", "NO"), ("Spallanzani", "Roma", "RM"),
        ("Rigamonti", "Montagna in Valtellina", "SO"), ("CIR", "Milano", "MI"), ("Humanitas Gradenigo", "Torino", "TO"), ("GEDI", "Torino", "TO"),
        ("Bluvacanze", "Milano", "MI"), ("Molini Bongiovanni", "Cambiano", "TO"), ("PASTA BERRUTO", "Carmagnola", "TO"), ("Edison Next", "Milano", "MI"),
        ("Rai Pubblicità", "Torino", "TO"), ("Angelini Pharma", "Roma", "RM"), ("Aon Italia", "Milano", "MI"), ("CIDIMU", "Torino", "TO"),
        ("Sanpellegrino", "Milano", "MI"), ("SACE", "Roma", "RM"), ("Corcym", "Saluggia", "VC"), ("Diasorin", "Saluggia", "VC"), ("Kelemata", "Torino", "TO"),
        ("Heineken Italia", "", "MI"), ("ABB SpA", "", "MI"), ("Gino Spa", "", "CN"), ("Dimar", "", "CN"), ("LMA srl", "", "TO"), ("CELLINO", "", "TO"),
        ("Eataly", "", "TO"), ("L'Oréal", "", "MI"), ("AVL Italia", "", "TO")]
REGIONE = {"TO": "Piemonte", "CN": "Piemonte", "AL": "Piemonte", "NO": "Piemonte", "VC": "Piemonte", "AO": "Valle d'Aosta", "MI": "Lombardia", "MB": "Lombardia",
           "BG": "Lombardia", "BS": "Lombardia", "VA": "Lombardia", "SO": "Lombardia", "CR": "Lombardia", "BO": "Emilia-Romagna", "GE": "Liguria", "RM": "Lazio"}

c = collega(timeout=180); fatto = []
try:
    c.run("begin"); c.run("set local search_path to public")
    q = lambda sql, **k: c.run(sql, **k); q1 = lambda sql, **k: (c.run(sql, **k) or [[None]])[0][0]
    auth = q1("select auth_id::text from utenza where superadmin"); q("set local role authenticated")
    q("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": auth, "role": "authenticated"}))
    if q1("select crm_super()") is not True: raise SystemExit("Non riesco a scrivere come superadmin")
    prima = q1("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.speciale and d.eliminato_il is null")
    PIP = dict(q("select nome, id from pipeline")); ST = {(p, n): i for p, n, i in q("select pipeline_id, nome, id from pipeline_stato")}
    spost = 0; per = {}
    for r in R:
        p = r["Pipeline proposta"]
        if not p: continue
        d = q1("select d.id from deal d join pipeline x on x.id = d.pipeline_id where d.codice = :c and x.speciale and d.eliminato_il is null", c=r["Codice"])
        if not d: fatto.append("  saltato %s: non è più tra i non assegnati" % r["Codice"]); continue
        s = ST.get((PIP[p], r["Stato"]))
        if not s: raise SystemExit("Manca lo stato «%s» nella pipeline %s" % (r["Stato"], p))
        q("update deal set pipeline_id = :p, stato_id = :s where id = :d", p=PIP[p], s=s, d=d); spost += 1; per[p] = per.get(p, 0) + 1
        if r["Nuovo responsabile"]:
            u = q1("select id from utente where nome = :n", n=r["Nuovo responsabile"]); q("update deal set responsabile_id = :u where id = :d", u=u, d=d)
            fatto.append("  %s: responsabile → %s" % (r["Codice"], r["Nuovo responsabile"]))
    # sede delle aziende dei deal appena collocati, solo se l'azienda non ha indirizzo
    ins = 0
    for parola, citta, prov in SEDI:
        for aid, nome in q("""select distinct a.id, a.nome from azienda a join deal_azienda da on da.azienda_id = a.id join deal d on d.id = da.deal_id
                              where d.codice = any(:c) and a.nome ilike :n and a.eliminato_il is null and not exists (select 1 from indirizzo i where i.azienda_id = a.id)""",
                           c=[r["Codice"] for r in R], n="%" + parola + "%"):
            q("insert into indirizzo (azienda_id, citta, provincia, regione, paese) values (:a, nullif(:c, ''), :p, :r, 'Italia')", a=aid, c=citta, p=prov, r=REGIONE.get(prov))
            ins += 1; fatto.append("  sede: %s → %s (%s)" % (nome, citta or "—", prov))
    dopo = q1("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.speciale and d.eliminato_il is null")
    attesi = sum(1 for r in R if r["Pipeline proposta"])
    print("Non assegnati: prima %d, dopo %d · spostati %d (attesi %d) · per pipeline %s · sedi aggiunte %d" % (prima, dopo, spost, attesi, per, ins))
    print("\n".join(fatto))
    if spost != attesi or dopo != prima - spost: c.run("rollback"); print("CONTI CHE NON TORNANO: annullato"); sys.exit(1)
    if PROVA: c.run("rollback"); print("PROVA: tutto annullato")
    else: c.run("commit"); print("FATTO")
except SystemExit: c.run("rollback"); raise
except Exception as e:
    c.run("rollback"); print("ERRORE:", nascondi(e)); sys.exit(1)
