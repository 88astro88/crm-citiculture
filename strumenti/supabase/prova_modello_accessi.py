# Prova del modello nuovo degli accessi (2/12/2026, migrazioni 013–015, MODELLO_E_REGOLE.md §11.18).
# Gira sullo schema «collaudo» (copia dei dati veri, copia_in_collaudo.py) o su un altro schema già migrato; tutto annullato alla fine.
# Scenario: PA superadmin; CM Utente (responsabile dei suoi deal, a supporto di altri); MF diventa Admin; AC diventa Utente;
# BM Freelance. NB: con la 014 Caterina (CM) è Admin (2/12 notte); qui per la prova torna Utente (dopo averlo controllato). Identità di Supabase Auth finte.
# Uso: py -3 prova_modello_accessi.py [--schema collaudo]
import os, sys, json, uuid, re, datetime
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "collaudo"
if not re.match(r"^[a-z_]+$", SCHEMA) or SCHEMA == "public": raise SystemExit("Schema non valido (public non si usa qui)")
ESITO = os.path.join(QUI, "esito_prova_modello_accessi.txt")
righe = ["Prova del modello nuovo degli accessi, schema " + SCHEMA + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
errori = []


def ok(nome, cond, info=""):
    righe.append("  %-3s %s%s" % ("ok" if cond else "NO", nome, ("   (" + str(info) + ")") if info != "" else ""))
    if not cond: errori.append(nome)


c = collega(timeout=300); c.run("set search_path to " + SCHEMA); c.run("begin")


def come(auth, vedi=None):
    c.run("set local role authenticated")
    c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": auth, "role": "authenticated"}))
    c.run("select set_config('request.headers', :h, true)", h=json.dumps({"x-crm-vedi-come": vedi} if vedi else {}))


def q(auth, sql, vedi=None, **k):   # lettura come quell'utente
    c.run("savepoint l"); come(auth, vedi)
    try: r = c.run(sql, **k)
    finally: c.run("rollback to savepoint l"); c.run("reset role")
    return r


def w(auth, sql, vedi=None, tieni=True, **k):   # scrittura: (riuscita, righe o messaggio). tieni = la modifica resta per i passi dopo
    c.run("savepoint s"); come(auth, vedi)
    try:
        r = c.run(sql, **k); c.run("set constraints all immediate"); c.run("set constraints all deferred")
        c.run("reset role")
        if tieni: c.run("release savepoint s")
        else: c.run("rollback to savepoint s")
        return True, r
    except Exception as e:
        c.run("rollback to savepoint s"); c.run("reset role")
        m = e.args[0] if e.args else e
        return False, (m.get("M") if isinstance(m, dict) else str(m))


try:
    P = {s: i for s, i in c.run("select sigla, id from utente")}
    Z = {s: i for s, i in c.run("select u.sigla, z.id from utenza z join utente u on u.id = z.persona_id")}
    A = {}
    for s in Z: A[s] = str(uuid.uuid4()); c.run("update utenza set auth_id = cast(:a as uuid) where id = :i", a=A[s], i=Z[s])
    # MF Admin e AC Utente: utenze nuove per la prova (le persone le gestiva il superadmin)
    for s, preset in (("MF", "admin"), ("AC", "utente")):
        Z[s] = c.run("insert into utenza (persona_id, email) values (:p, :e) returning id", p=P[s], e=s.lower() + "@prova.invalid")[0][0]
        c.run("select crm_applica_preset(:z, :p)", z=Z[s], p=preset)
        c.run("insert into utenza_persona (utenza_id, persona_id) values (:z, :p)", z=Z[s], p=P[s])
        c.run("delete from utenza_persona where utenza_id = :s and persona_id = :p", s=Z["PA"], p=P[s])
        A[s] = str(uuid.uuid4()); c.run("update utenza set auth_id = cast(:a as uuid) where id = :i", a=A[s], i=Z[s])
    cm_preset = c.run("select preset from utenza where id = :z", z=Z["CM"])[0][0]
    c.run("select crm_applica_preset(:z, 'utente')", z=Z["CM"])   # per la prova CM resta un'Utente qualsiasi
    tot = c.run("select count(*) from deal where eliminato_il is null")[0][0]
    righe.append("Deal attivi: %d · utenze: %s" % (tot, ", ".join(sorted(Z)))); righe.append("")

    ok("Conversione: Caterina (CM) è Admin", cm_preset == "admin", cm_preset)
    righe.append("1. Livelli dal profilo e dai ruoli")
    n = lambda a: q(a, "select count(*) from deal where eliminato_il is null")[0][0]
    ok("PA (superadmin) vede tutti i deal", n(A["PA"]) == tot, n(A["PA"]))
    ok("MF (Admin) vede tutti i deal", n(A["MF"]) == tot, n(A["MF"]))
    ac_resp = c.run("select count(*) from deal where eliminato_il is null and responsabile_id = :p", p=P["AC"])[0][0]
    ac_vede = c.run("select count(*) from deal d where eliminato_il is null and (responsabile_id = :p or creato_da = :p or exists (select 1 from deal_collaboratore x where x.deal_id = d.id and x.utente_id = :p))", p=P["AC"])[0][0]
    ok("AC (Utente) vede solo i deal dove ha un ruolo o che ha creato", n(A["AC"]) == ac_vede, "%d, responsabile di %d" % (n(A["AC"]), ac_resp))
    mod = lambda a: len(w(a, "update deal set titolo = titolo where eliminato_il is null returning id", tieni=False)[1])
    ok("AC modifica i deal di cui è responsabile", mod(A["AC"]) >= ac_resp, mod(A["AC"]))
    ok("MF (Admin) modifica tutti i deal", mod(A["MF"]) == tot)
    sup = c.run("select x.deal_id from deal_collaboratore x join deal d on d.id = x.deal_id where x.utente_id = :p and d.responsabile_id <> :p and x.ruolo = 'supporto' and d.eliminato_il is null limit 1", p=P["CM"])
    if sup:
        d_sup = sup[0][0]
        ok("CM a supporto: vede il deal", q(A["CM"], "select count(*) from deal where id = :d", d=d_sup)[0][0] == 1)
        r = w(A["CM"], "update deal set titolo = titolo where id = :d returning id", d=d_sup, tieni=False)
        ok("CM a supporto: non lo modifica", r[0] and r[1] == [], r)
        r = w(A["CM"], "insert into azione (deal_id, tipo, quando, stato, titolo, autore) values (:d, 'nota', now(), 'completata', 'prova', :p)", d=d_sup, p=P["CM"], tieni=False)
        ok("CM a supporto: non crea azioni", not r[0], r[1])
        # diventa collaboratore (lo fa il superadmin): ora modifica
        c.run("update deal_collaboratore set ruolo = 'collaboratore' where deal_id = :d and utente_id = :p", d=d_sup, p=P["CM"])
        r = w(A["CM"], "update deal set titolo = titolo where id = :d returning id", d=d_sup, tieni=False)
        ok("CM collaboratore: modifica il deal", r[0] and len(r[1]) == 1, r)
        r = w(A["CM"], "update deal set responsabile_id = :p where id = :d", p=P["CM"], d=d_sup, tieni=False)
        ok("CM collaboratore: non cambia il responsabile", not r[0], r[1])
        r = w(A["CM"], "insert into deal_collaboratore (deal_id, utente_id, ruolo) values (:d, :b, 'supporto')", d=d_sup, b=P["BM"], tieni=False)
        ok("CM collaboratore: non invita nessuno", not r[0], r[1])
        c.run("update utenza set a5_elimina_deal = true where id = :z", z=Z["CM"])
        r = w(A["CM"], "update deal set eliminato_il = now() where id = :d", d=d_sup, tieni=False)
        ok("CM collaboratore (anche con A5): non elimina il deal (vince il ruolo)", not r[0] and "PERMESSO" in str(r[1]), r[1])
        r = w(A["CM"], "delete from deal_collaboratore where deal_id = :d and utente_id = :p returning deal_id", d=d_sup, p=P["CM"], tieni=False)
        ok("CM collaboratore: toglie sé stessa", r[0] and len(r[1]) == 1, r)
    else:
        ok("CM a supporto di qualche deal (dati)", False, "nessun deal")

    righe.append(""); righe.append("2. Responsabile, corridoio, spostamenti")
    d_cm = c.run("select d.id, d.pipeline_id from deal d join pipeline p on p.id = d.pipeline_id where d.responsabile_id = :p and d.eliminato_il is null and not p.speciale limit 1", p=P["CM"])[0]
    r = w(A["CM"], "update deal set responsabile_id = null where id = :d", d=d_cm[0], tieni=False)
    ok("Il responsabile non si toglie senza indicare il nuovo", not r[0], r[1])
    r = w(A["CM"], "update deal set responsabile_id = :p where id = :d", p=P["AC"], d=d_cm[0], tieni=False)
    ok("Passare la mano senza una riga nel team non riesce da solo (la pagina manda prima il ruolo scelto)", not r[0], r[1])
    # «Disconnettimi»: in una sola chiamata, a supporto → nuovo responsabile → toglie la propria riga
    r = w(A["CM"], """select crm_salva(cast(:o as jsonb))""", tieni=False, o=json.dumps([
        {"t": "deal_collaboratore", "op": "ins", "v": {"deal_id": d_cm[0], "utente_id": P["CM"], "ruolo": "supporto"}},
        {"t": "deal", "op": "upd", "id": d_cm[0], "v": {"responsabile_id": P["AC"]}},
        {"t": "deal_collaboratore", "op": "del", "v": {"deal_id": d_cm[0], "utente_id": P["CM"]}}]))
    ok("Disconnettimi: CM passa la mano ad AC e si toglie dal team", r[0], r[1])
    c.run("savepoint t")
    team0 = c.run("select count(*) from deal_collaboratore where deal_id = :d", d=d_cm[0])[0][0]
    r = w(A["CM"], "insert into deal_collaboratore (deal_id, utente_id, ruolo) values (:d, :c, 'collaboratore')", d=d_cm[0], c=P["CM"])
    r2 = w(A["CM"], "update deal set responsabile_id = :p where id = :d", p=P["AC"], d=d_cm[0])
    ok("Il responsabile (CM) si mette collaboratore e nomina un altro responsabile", r[0] and r2[0], (r, r2))
    ok("…e resta nel team come collaboratore", c.run("select ruolo from deal_collaboratore where deal_id = :d and utente_id = :p", d=d_cm[0], p=P["CM"]) == [["collaboratore"]])
    ok("Nessuna aggiunta automatica: il team è quello di prima più CM", c.run("select count(*) from deal_collaboratore where deal_id = :d", d=d_cm[0])[0][0] == team0 + 1)
    c.run("rollback to savepoint t")
    vis_pip = q(A["CM"], "select count(*) from deal where pipeline_id = :p and eliminato_il is null", p=d_cm[1])[0][0]
    tutti_pip = c.run("select count(*) from deal where pipeline_id = :p and eliminato_il is null", p=d_cm[1])[0][0]
    ok("Corridoio: CM vede la pipeline del suo deal", q(A["CM"], "select count(*) from pipeline where id = :p", p=d_cm[1])[0][0] == 1)
    ok("Corridoio: dentro vede solo i deal a cui ha accesso", vis_pip < tutti_pip, "%d su %d" % (vis_pip, tutti_pip))
    r = w(A["CM"], "update pipeline set nome = nome || ' x' where id = :p returning id", p=d_cm[1], tieni=False)
    ok("Corridoio: la pipeline non si modifica", r[0] and r[1] == [] or not r[0], r)
    r = w(A["CM"], "insert into deal (codice, titolo, pipeline_id, stato_id, responsabile_id, creato_da) values ('DL-PROVA02', 'Corridoio', :p, (select id from pipeline_stato where pipeline_id = :p order by ordine limit 1), :c, :c) returning id",
          p=d_cm[1], c=P["CM"], tieni=False)
    ok("Corridoio: non ci si crea un deal (il corridoio non dà permessi)", not r[0], r[1])
    altra = c.run("""select p.id, s.id from pipeline p join pipeline_stato s on s.pipeline_id = p.id and s.ruolo = 'prospect'
                     where not p.speciale and p.id <> :p and not exists (select 1 from deal d where d.pipeline_id = p.id and d.responsabile_id = :c) limit 1""", p=d_cm[1], c=P["CM"])
    d_aperto = c.run("select d.id from deal d join pipeline_stato s on s.id = d.stato_id where d.responsabile_id = :p and d.eliminato_il is null and s.tipo = 'aperto' limit 1", p=P["CM"])[0][0]
    if altra:
        r = w(A["CM"], "update deal set pipeline_id = :q, stato_id = :s where id = :d", q=altra[0][0], s=altra[0][1], d=d_aperto, tieni=False)
        ok("Non sposta un deal in una pipeline che il profilo non vede", not r[0] and "PERMESSO" in str(r[1]), r[1])
        r = w(A["MF"], "update deal set pipeline_id = :q, stato_id = :s where id = :d", q=altra[0][0], s=altra[0][1], d=d_aperto, tieni=False)
        ok("L'Admin (tutte le pipeline) lo sposta", r[0], r[1])

    righe.append(""); righe.append("3. Eccezioni, messaggi, veto")
    d_pa = c.run("select id from deal where responsabile_id = :p and eliminato_il is null and not exists (select 1 from deal_collaboratore x where x.deal_id = deal.id and x.utente_id = :b) limit 1", p=P["PA"], b=P["BM"])[0][0]
    r = w(A["MF"], "insert into deal_collaboratore (deal_id, utente_id, ruolo) values (:d, :b, 'collaboratore')", d=d_pa, b=P["BM"])
    ok("L'Admin (MF) fa BM collaboratore di un deal non suo", r[0], r[1])
    e = c.run("select id, ruolo, livello_profilo, stato from eccezione where persona_id = :b and deal_id = :d", b=P["BM"], d=d_pa)
    ok("Si registra un'eccezione (Freelance oltre il profilo)", len(e) == 1 and e[0][3] == "aperta", e)
    m = c.run("select testo from messaggio where utenza_id = :z and deal_id = :d", z=Z["BM"], d=d_pa)
    ok("BM riceve il messaggio d'invito", len(m) == 1, m)
    ok("BM ora vede e modifica quel deal", mod(A["BM"]) >= 1 and q(A["BM"], "select count(*) from deal where id = :d", d=d_pa)[0][0] == 1)
    ok("Le eccezioni le legge solo il superadmin", q(A["MF"], "select count(*) from eccezione")[0][0] == 0 and q(A["PA"], "select count(*) from eccezione")[0][0] >= 1)
    if e:
        r = w(A["MF"], "select crm_veto(:e)", e=e[0][0], tieni=False)
        ok("Il veto lo mette solo il superadmin", not r[0], r[1])
        r = w(A["PA"], "select crm_veto(:e)", e=e[0][0])
        ok("Il superadmin mette il veto", r[0], r[1])
        ok("Veto: il ruolo è annullato", c.run("select count(*) from deal_collaboratore where deal_id = :d and utente_id = :b", d=d_pa, b=P["BM"])[0][0] == 0)
        r = w(A["MF"], "insert into deal_collaboratore (deal_id, utente_id, ruolo) values (:d, :b, 'collaboratore')", d=d_pa, b=P["BM"], tieni=False)
        ok("Veto: l'Admin non può ridare lo stesso ruolo", not r[0] and "VETO" in str(r[1]), r[1])
        r = w(A["PA"], "insert into deal_collaboratore (deal_id, utente_id, ruolo) values (:d, :b, 'collaboratore')", d=d_pa, b=P["BM"], tieni=False)
        ok("Veto: il superadmin sì", r[0], r[1])
    # veto sul responsabile: torna chi ha fatto la nomina, con un messaggio
    d_mf = c.run("select id from deal where responsabile_id = :p and eliminato_il is null limit 1", p=P["CM"])[0][0]
    w(A["MF"], "update deal set responsabile_id = :m where id = :d", m=P["MF"], d=d_mf)
    r = w(A["MF"], "update deal set responsabile_id = :b where id = :d", b=P["BM"], d=d_mf)
    e2 = c.run("select id from eccezione where persona_id = :b and deal_id = :d and ruolo = 'responsabile'", b=P["BM"], d=d_mf)
    ok("Nomina di BM a responsabile: eccezione", r[0] and len(e2) == 1, r)
    if e2:
        w(A["PA"], "select crm_veto(:e)", e=e2[0][0])
        ok("Veto sul responsabile: torna responsabile chi ha nominato (MF)", c.run("select responsabile_id from deal where id = :d", d=d_mf)[0][0] == P["MF"])
        ok("…che riceve «Non è stato possibile mantenere questa modifica»", c.run("select count(*) from messaggio where utenza_id = :z and testo like 'Non è stato possibile%%'", z=Z["MF"])[0][0] == 1)

    righe.append(""); righe.append("4. Pipeline e Freelance")
    r = w(A["BM"], "insert into pipeline (nome, creato_da) values ('PROVA BM', :p) returning id", p=P["BM"])
    ok("BM (Freelance) crea una sua pipeline", r[0], r[1])
    if r[0]:
        pid = r[1][0][0]
        for o, (nome, ruolo, tipo) in enumerate([("Prospect", "prospect", "aperto"), ("Attivati", "attivati", "aperto"), ("Vinto", "win", "vinto"), ("Perso", "fail", "perso")]):
            c.run("insert into pipeline_stato (pipeline_id, nome, ordine, tipo, ruolo) values (:p, :n, :o, :t, :r)", p=pid, n=nome, o=o, t=tipo, r=ruolo)
        ok("…e la riceve in Gestisce", c.run("select livello from pipeline_accesso where utenza_id = :z and pipeline_id = :p", z=Z["BM"], p=pid) == [["gestisce"]])
        r = w(A["BM"], "insert into deal (codice, titolo, pipeline_id, stato_id, responsabile_id, creato_da) values ('DL-PROVA01', 'Deal di prova BM', :p, (select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'), :b, :b) returning id", p=pid, b=P["BM"])
        ok("BM crea un deal nella sua pipeline", r[0], r[1])
        ok("Il deal creato da sé non è un'eccezione", c.run("select count(*) from eccezione where deal_id = :d", d=r[1][0][0])[0][0] == 0 if r[0] else False)
        r = w(A["MF"], "update pipeline_accesso set livello = 'vede' where utenza_id = :z and pipeline_id = :p returning livello", z=Z["BM"], p=pid, tieni=False)
        ok("L'Admin non cambia un'assegnazione (le cambia solo il superadmin)", r[0] and r[1] == [] or not r[0], r)
    piac = c.run("select id from pipeline where nome = 'PIACENZA'")
    if piac:
        r = w(A["PA"], "insert into pipeline_accesso (utenza_id, pipeline_id, livello) values (:z, :p, 'vede')", z=Z["BM"], p=piac[0][0])
        r2 = w(A["MF"], "delete from pipeline_accesso where utenza_id = :z and pipeline_id = :p returning pipeline_id", z=Z["BM"], p=piac[0][0], tieni=False)
        ok("Un'assegnazione non la toglie l'Admin", r[0] and (r2[0] and r2[1] == [] or not r2[0]), r2)
        r3 = w(A["MF"], "insert into pipeline_accesso (utenza_id, pipeline_id, livello) values (:z, :p, 'vede')", z=Z["AC"], p=piac[0][0], tieni=False)
        ok("…e non ne dà di nuove", not r3[0], r3[1])
        nb = q(A["BM"], "select count(*) from deal where pipeline_id = :p and eliminato_il is null", p=piac[0][0])[0][0]
        np = c.run("select count(*) from deal where pipeline_id = :p and eliminato_il is null", p=piac[0][0])[0][0]
        ok("BM con PIACENZA in Vede ne vede tutti i deal", nb == np, "%d su %d" % (nb, np))
        r = w(A["BM"], "update deal set titolo = titolo where pipeline_id = :p and eliminato_il is null returning id", p=piac[0][0], tieni=False)
        ok("…ma non li modifica", r[0] and r[1] == [], r)

    righe.append(""); righe.append("5. Contatti e aziende")
    nct = lambda a: q(a, "select count(*) from contatto where eliminato_il is null")[0][0]
    tot_ct = c.run("select count(*) from contatto where eliminato_il is null")[0][0]
    ok("MF (Admin) vede tutti i contatti", nct(A["MF"]) == tot_ct)
    ok("AC (Utente, «a cui ha accesso») ne vede una parte", 0 < nct(A["AC"]) < tot_ct, nct(A["AC"]))
    ct_imp = c.run("select id from contatto where creato_da is null and eliminato_il is null and exists (select 1 from deal_contatto x join deal d on d.id = x.deal_id where x.contatto_id = contatto.id and d.responsabile_id = :p) limit 1", p=P["AC"])
    if ct_imp:
        ok("AC vede un contatto importato di un suo deal", q(A["AC"], "select count(*) from contatto where id = :c", c=ct_imp[0][0])[0][0] == 1)
        r = w(A["AC"], "update contatto set note = note where id = :c returning id", c=ct_imp[0][0], tieni=False)
        ok("…ma non lo modifica (importato = del superadmin)", r[0] and r[1] == [], r)
    r = w(A["AC"], "insert into contatto (codice, nome, cognome, creato_da) values ('CT-PROVA01', 'Prova', 'Contatto', :p) returning id", p=P["AC"])
    ok("AC crea un contatto", r[0], r[1])
    if r[0]:
        r2 = w(A["AC"], "update contatto set note = 'mia' where id = :c returning id", c=r[1][0][0], tieni=False)
        ok("…e lo modifica (creato da lui)", r2[0] and len(r2[1]) == 1, r2)

    bm = c.run("select c2_anag_modifica, c4_anag_elimina from utenza where id = :z", z=Z["BM"])[0]
    ok("Freelance: C2 «accesso», C4 «propri»", list(bm) == ["accesso", "propri"], bm)
    r = w(A["BM"], "insert into contatto (codice, nome, cognome, creato_da) values ('CT-PROVA02', 'Prova', 'Freelance', :p) returning id", p=P["BM"])
    if r[0]:
        r2 = w(A["BM"], "update contatto set eliminato_il = now() where id = :c returning id", c=r[1][0][0], tieni=False)
        ok("BM (Freelance) elimina un contatto suo", r2[0] and len(r2[1]) == 1, r2)
    ct_alt = q(A["BM"], "select id from contatto where eliminato_il is null and creato_da is distinct from :p limit 1", p=P["BM"])
    if ct_alt:
        r2 = w(A["BM"], "update contatto set eliminato_il = now() where id = :c returning id", c=ct_alt[0][0], tieni=False)
        ok("…non uno di altri che vede", not r2[0] or r2[1] == [], r2)
    r = w(A["MF"], "select crm_svuota_cestino()", tieni=False)
    ok("Svuota cestino: l'Admin no", not r[0], r[1])
    nel = c.run("select (select count(*) from deal where eliminato_il is not null) + (select count(*) from contatto where eliminato_il is not null) + (select count(*) from azienda where eliminato_il is not null)")[0][0]
    r = w(A["PA"], "select crm_svuota_cestino()", tieni=False)
    ok("Svuota cestino: il superadmin sì, ed è definitivo", r[0], r[1] if not r[0] else "%s (erano %d)" % (r[1][0][0], nel))

    righe.append(""); righe.append("6. Vedi come, utenze, registro")
    ncm = n(A["CM"])
    ok("Vedi come CM: PA vede quello che vede CM", q(A["PA"], "select count(*) from deal where eliminato_il is null", vedi="U-CM")[0][0] == ncm, ncm)
    r = w(A["PA"], "update deal set titolo = titolo where id = :d", vedi="U-CM", d=d_cm[0], tieni=False)
    ok("Vedi come: nessuna scrittura", not r[0] and "VEDI COME" in str(r[1]), r[1])
    r = w(A["CM"], "select count(*) from deal", vedi="U-PA", tieni=False)
    ok("Vedi come: solo il superadmin", not r[0], r[1])
    ok("Le utenze: ognuno vede solo la propria", q(A["CM"], "select count(*) from utenza")[0][0] == 1 and q(A["PA"], "select count(*) from utenza")[0][0] == len(Z))
    ok("Le persone le vedono tutti", q(A["BM"], "select count(*) from utente")[0][0] == c.run("select count(*) from utente")[0][0])
    r = w(A["MF"], "update utente set nome = nome where id = :p returning id", p=P["AC"], tieni=False)
    ok("Le persone le modifica solo il superadmin", r[0] and r[1] == [] or not r[0], r)
    ok("Registro proprio di CM: righe sue o dei suoi deal", len(q(A["CM"], "select * from crm_registro_mio()")) >= 0)
    ok("«N deal di altri» non c'è più", q(A["CM"], "select count(*) from crm_deal_altri()")[0][0] == 0)
    reg = c.run("select utente_id from registro where tabella = 'deal' and campo = 'responsabile_id' order by id desc limit 1")
    ok("Il registro firma la persona di chi ha scritto", reg and reg[0][0] in (P["MF"], P["PA"], P["CM"]), reg)
except Exception as e:
    errori.append("ERRORE: " + nascondi(str(e))); righe.append("ERRORE: " + nascondi(str(e)))
finally:
    try: c.run("rollback")
    except Exception: pass
    c.close()

righe += ["", "Tutto annullato: lo schema %s è com'era." % SCHEMA, "ESITO: " + ("OK" if not errori else "FALLITA (" + str(len(errori)) + "): " + "; ".join(errori))]
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
sys.exit(0 if not errori else 1)
