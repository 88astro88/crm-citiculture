# Prova dei profili (30/11/2026): «Freelance» e «Referente», regole del database (migrazione 009), solo sullo schema «prova».
# Freelance (utente nuovo, come Ben): all'inizio non vede niente; crea la sua pipeline, i suoi contatti e il suo deal; vede solo i suoi;
#   non tocca le pipeline degli altri né le categorie; non crea deal nelle pipeline che non vede.
# Referente (LB, pipeline assegnata PIACENZA): vede PIACENZA e tutti i suoi deal (più i propri), non i non assegnati;
#   lavora sui deal di PIACENZA; non modifica le pipeline; vede tutti i contatti e le aziende.
# Tutto in una transazione annullata alla fine. Uso: py -3 prova_profili.py
import os, json, uuid, datetime
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__)); ESITO = os.path.join(QUI, "esito_prova_profili.txt")
righe = ["Prova dei profili, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]; errori = []
c = collega(); c.run("set search_path to prova"); c.run("begin")


def come(a):
    c.run("set local role authenticated"); c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": a, "role": "authenticated"}))


def leggi(a, sql, **k):
    c.run("savepoint l"); come(a); r = c.run(sql, **k); c.run("rollback to savepoint l"); c.run("reset role"); return r


def salva(a, ops):
    c.run("savepoint s"); come(a)
    try:
        r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(ops))[0][0]
        c.run("set constraints all immediate"); c.run("release savepoint s"); c.run("reset role"); return True, r
    except Exception as e:
        c.run("rollback to savepoint s"); c.run("reset role"); m = e.args[0] if e.args else e
        return False, (m.get("M", str(m)) if isinstance(m, dict) else str(m))


def chk(nome, ok, dett=""):
    righe.append("  %-4s %s%s" % ("ok" if ok else "NO", nome, (" · " + str(dett)[:180]) if dett else ""))
    if not ok: errori.append(nome)


try:
    # --- preparazione ---
    BEN = str(uuid.uuid4()); LB = str(uuid.uuid4())
    ben = c.run("""insert into utente (codice, nome, sigla, email, ruolo, attivo, tipo_utente, deal_visibilita, pipeline_visibilita, pipeline_gestione, anagrafiche_visibilita, crea_deal, auth_id)
                   values ('U-BX', 'Prova Freelance', 'BX', 'bx@prova', 'utente', true, 'freelance', 'propri', 'proprie', 'proprie', 'proprie', true, cast(:a as uuid)) returning id""", a=BEN)[0][0]
    lb = c.run("select id from utente where codice = 'U-LB'")[0][0]
    pia = c.run("select id from pipeline where nome = 'PIACENZA'")[0][0]
    c.run("""update utente set auth_id = cast(:a as uuid), tipo_utente = 'referente', deal_visibilita = 'pipeline', pipeline_visibilita = 'assegnate',
             pipeline_gestione = 'nessuna', anagrafiche_visibilita = 'tutte', crea_deal = true, vede_non_assegnati = false where id = :i""", a=LB, i=lb)
    c.run("insert into utente_pipeline values (:u, :p)", u=lb, p=pia)
    na = c.run("select id from pipeline where speciale")[0][0]
    n_ct, n_az = c.run("select (select count(*) from contatto), (select count(*) from azienda)")[0]

    righe.append("Freelance (utente nuovo)")
    v = leggi(BEN, "select (select count(*) from deal), (select count(*) from pipeline), (select count(*) from contatto), (select count(*) from azienda)")[0]
    chk("1 all'inizio non vede deal, contatti né aziende; delle pipeline solo «Non assegnati»", v == [0, 1, 0, 0], v)
    ops = [{"t": "pipeline", "op": "ins", "tmp": "pipeline:BEN", "v": {"nome": "BEN prova", "speciale": False, "ordine": 99}}]
    for i, (n, t, r) in enumerate([("Prospect", "aperto", "prospect"), ("Attivati", "aperto", "attivati"), ("In corso", "aperto", None), ("Vinto", "vinto", "win"), ("Perso", "perso", "fail")]):
        ops.append({"t": "pipeline_stato", "op": "ins", "tmp": "pipeline_stato:BEN|" + n, "v": {"pipeline_id": {"tmp": "pipeline:BEN"}, "nome": n, "ordine": i, "tipo": t, "ruolo": r}})
    ok, r = salva(BEN, ops); chk("2 crea la sua pipeline con i suoi stati", ok, r)
    pben = c.run("select id from pipeline where nome = 'BEN prova'")[0][0] if ok else None
    pros = c.run("select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'", p=pben)[0][0] if ok else None
    ok, r = salva(BEN, [{"t": "azienda", "op": "ins", "tmp": "azienda:Acme", "v": {"nome": "Acme Prova"}},
                        {"t": "contatto", "op": "ins", "tmp": "contatto:Mario", "v": {"nome": "Mario", "cognome": "Prova"}},
                        {"t": "deal", "op": "ins", "tmp": "deal:N1", "v": {"titolo": "Deal di prova BX", "pipeline_id": pben, "stato_id": pros, "creato_da": ben, "responsabile_id": ben}},
                        {"t": "deal_azienda", "op": "ins", "v": {"deal_id": {"tmp": "deal:N1"}, "azienda_id": {"tmp": "azienda:Acme"}, "ordine": 0}},
                        {"t": "deal_contatto", "op": "ins", "v": {"deal_id": {"tmp": "deal:N1"}, "contatto_id": {"tmp": "contatto:Mario"}, "ordine": 0, "principale": True}}])
    chk("3 crea la sua azienda, il suo contatto e il suo deal nella sua pipeline (in una chiamata)", ok, r)
    v = leggi(BEN, "select (select count(*) from deal), (select string_agg(nome, ', ' order by nome) from pipeline), (select count(*) from contatto), (select count(*) from azienda)")[0]
    chk("4 ora vede solo il suo deal, la sua pipeline (+ Non assegnati), il suo contatto e la sua azienda", v == [1, "BEN prova, Non assegnati", 1, 1], v)
    chk("5 i creatori sono scritti dal database", c.run("select (select creato_da from pipeline where nome = 'BEN prova'), (select creato_da from contatto where cognome = 'Prova' and nome = 'Mario')")[0] == [ben, ben])
    ok, r = salva(BEN, [{"t": "pipeline", "op": "upd", "id": pia, "v": {"nome": "PIACENZA X"}}]); chk("6 non può modificare PIACENZA", not ok, r)
    ok, r = salva(BEN, [{"t": "pipeline_categoria", "op": "ins", "v": {"nome": "Categoria BX", "ordine": 9}}]); chk("7 non può creare categorie", not ok, r)
    ok, r = salva(BEN, [{"t": "deal", "op": "ins", "tmp": "deal:N2", "v": {"titolo": "x", "pipeline_id": pia, "stato_id": c.run("select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'", p=pia)[0][0], "creato_da": ben}}])
    chk("8 non può creare deal in una pipeline che non vede (PIACENZA)", not ok, r)
    ok, r = salva(BEN, [{"t": "pipeline_stato", "op": "upd", "id": pros, "v": {"nome": "Primo contatto"}}]); chk("9 può rinominare uno stato della SUA pipeline", ok, r)

    righe.append("Referente (LB, pipeline assegnata PIACENZA)")
    attesi = {x[0] for x in c.run("""select d.id from deal d where d.pipeline_id = :p or d.responsabile_id = :u or d.creato_da = :u
                                     or exists (select 1 from deal_collaboratore x where x.deal_id = d.id and x.utente_id = :u)""", p=pia, u=lb)}
    visti = {x[0] for x in leggi(LB, "select id from deal")}
    chk("10 vede tutti i deal di PIACENZA più i propri, e nient'altro", visti == attesi, "%d attesi, %d visti" % (len(attesi), len(visti)))
    chk("11 non vede i deal non assegnati degli altri", not leggi(LB, "select 1 from deal d where d.pipeline_id = :n and d.responsabile_id <> :u and d.creato_da is distinct from :u limit 1", n=na, u=lb))
    altrui = c.run("select id, versione from deal where pipeline_id = :p and responsabile_id <> :u limit 1", p=pia, u=lb)
    if altrui:
        ok, r = salva(LB, [{"t": "deal", "op": "upd", "id": altrui[0][0], "ver": altrui[0][1], "v": {"descrizione": "lavorato dal referente"}}])
        chk("12 lavora su un deal di PIACENZA di un altro responsabile", ok, r)
    ok, r = salva(LB, [{"t": "pipeline", "op": "upd", "id": pia, "v": {"nome": "PIACENZA Y"}}]); chk("13 non può modificare la pipeline", not ok, r)
    chk("14 vede tutti i contatti e tutte le aziende", leggi(LB, "select (select count(*) from contatto), (select count(*) from azienda)")[0] == [n_ct + 1, n_az + 1])
    pv = {x[0] for x in leggi(LB, "select nome from pipeline")}
    chk("15 delle pipeline vede PIACENZA, Non assegnati e quelle dei suoi deal", "PIACENZA" in pv and "Non assegnati" in pv and "BEN prova" not in pv, sorted(pv))

    righe.append("Admin (MF diventa Admin)")
    mf = c.run("select id from utente where codice = 'U-MF'")[0][0]; MF = str(uuid.uuid4())
    c.run("""update utente set auth_id = cast(:a as uuid), ruolo = 'admin', tipo_utente = 'admin', deal_visibilita = 'tutti', pipeline_visibilita = 'tutte',
             pipeline_gestione = 'tutte', anagrafiche_visibilita = 'tutte', utenti_gestione = 'lettura', cestino_autori = true where id = :i""", a=MF, i=mf)
    ok, r = salva(MF, [{"t": "pipeline", "op": "upd", "id": pia, "v": {"ordine": 5}}]); chk("17 Admin modifica le pipeline", ok, r)
    ok, r = salva(MF, [{"t": "pipeline_categoria", "op": "ins", "v": {"nome": "Categoria admin", "ordine": 9}}]); chk("18 Admin crea categorie", ok, r)
    chk("19 Admin vede tutti i deal", leggi(MF, "select count(*) from deal")[0][0] == c.run("select count(*) from deal")[0][0])
    ok, r = salva(MF, [{"t": "utente", "op": "upd", "id": lb, "v": {"nome": "X"}}]); chk("20 Admin non modifica gli utenti (sola lettura)", not ok, r)
    righe.append("Registro proprio")
    pa = c.run("select id from utente where codice = 'U-PA'")[0][0]
    d_lb = c.run("select id from deal where responsabile_id = :u limit 1", u=lb)[0][0]; d_ac = c.run("select id from deal where responsabile_id = :u limit 1", u=ac0)[0][0] if False else None
    c.run("select set_config('crm.utente_id', :u, true)", u=str(pa)); c.run("update deal set descrizione = 'cambiata dal superamministratore' where id = :d", d=d_lb)
    c.run("select set_config('crm.utente_id', :u, true)", u=str(lb)); c.run("update deal set descrizione = 'cambiata da LB' where id = :d", d=d_lb)
    d_altro = c.run("select id from deal where responsabile_id <> :u and creato_da is distinct from :u and not exists (select 1 from deal_collaboratore x where x.deal_id = deal.id and x.utente_id = :u) limit 1", u=lb)[0][0]
    c.run("select set_config('crm.utente_id', :u, true)", u=str(pa)); c.run("update deal set descrizione = 'deal di altri' where id = :d", d=d_altro)
    c.run("select set_config('crm.utente_id', '', true)")
    mio = leggi(LB, "select utente_id, da_super, record_id, valore_dopo from crm_registro_mio() where tabella = 'deal' and campo = 'descrizione'")
    chk("21 LB vede la sua modifica, firmata da lui", [lb, False, str(d_lb), "cambiata da LB"] in mio, mio)
    chk("22 …e quella del superamministratore sul suo deal, senza nome («dal superamministratore»)", [None, True, str(d_lb), "cambiata dal superamministratore"] in mio, mio)
    chk("23 …ma niente dei deal di altri", not any(x[2] == str(d_altro) for x in mio))
    chk("24 il registro intero resta solo al superamministratore", leggi(LB, "select count(*) from registro")[0][0] == 0)
    righe.append("Utente come prima (AC): nessun cambiamento")
    ac = c.run("select id from utente where codice = 'U-AC'")[0][0]; AC = str(uuid.uuid4()); c.run("update utente set auth_id = cast(:a as uuid) where id = :i", a=AC, i=ac)
    exp = c.run("""select count(*) from deal d where d.responsabile_id = :u or d.creato_da = :u or exists (select 1 from deal_collaboratore x where x.deal_id = d.id and x.utente_id = :u)
                   or exists (select 1 from utente_visibilita v where v.utente_id = :u and v.responsabile_id = d.responsabile_id)""", u=ac)[0][0]
    chk("16 AC (profilo di partenza) vede i deal di prima, tutte le pipeline e tutti i contatti",
        leggi(AC, "select (select count(*) from deal), (select count(*) from pipeline), (select count(*) from contatto)")[0] == [exp, c.run("select count(*) from pipeline")[0][0], n_ct + 1])
except Exception as e:
    errori.append("ERRORE: " + type(e).__name__ + ": " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era."); righe.append("ESITO: " + ("OK" if not errori else "ROSSO: " + "; ".join(errori)))
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
