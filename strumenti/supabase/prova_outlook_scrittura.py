# Prova: calendario Outlook, secondo passo (7/12/2026, voce 72, migrazione 018). Pagina online con il finto Supabase,
# dentro una transazione annullata alla fine: non cambia nulla nel database. Le funzioni Microsoft sono finte (si controlla cosa riceverebbero).
#  1. un utente collegato (non superamministratore) ha «Collega Outlook», «+ Evento» e il pulsante sdoppiato
#  2. «Salva come azione» da un evento con un invitato che è un contatto del CRM: contatto e deal proposti, azione salvata con outlook_evento
#  3. l'evento diventato azione non compare due volte; dopo il salvataggio la pagina chiede l'aggiornamento dei calendari («task»)
#  4. crm_ms_task (solo per il servizio): task mie e del team, completate recenti con il segno, esclusa quella nata dal mio evento
#  5. crm_ms_task non si può chiamare dalla pagina
# Uso: py -3 prova_outlook_scrittura.py [--schema prova]
import sys, os, json, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"
QUI = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.dirname(os.path.dirname(QUI))
URL = "file:///" + RADICE.replace("\\", "/").replace(" ", "%%20") + "/CRM_online.html?schema=%s&utente=%s"
esito, sbagli = [], 0
def ok(cond, testo):
    global sbagli
    if not cond: sbagli += 1
    esito.append(("OK  " if cond else "NO  ") + testo)

c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
try:
    AUTH = identita(c)
    # un utente non superamministratore, responsabile di almeno un deal attivo con un contatto che ha un'email
    r = c.run("""select u.sigla, u.id, d.id, d.codice, ct.id
                 from utente u join deal d on d.responsabile_id = u.id and d.eliminato_il is null and not d.standby and d.chiusa_il is null
                 join deal_contatto dc on dc.deal_id = d.id join contatto ct on ct.id = dc.contatto_id and ct.eliminato_il is null
                 join utenza z on z.persona_id = u.id and not z.superadmin
                 join pipeline p on p.id = d.pipeline_id and p.nome <> 'Non assegnati'
                 join pipeline_stato s on s.id = d.stato_id and s.tipo = 'aperto'
                 where u.attivo and (select count(*) from deal_contatto dc2 join deal d2 on d2.id = dc2.deal_id and d2.eliminato_il is null and not d2.standby join pipeline_stato s2 on s2.id = d2.stato_id and s2.tipo = 'aperto'
                                     where dc2.contatto_id = ct.id) = 1   -- contatto in un solo deal: il CRM lo può proporre
                 order by d.id limit 1""")
    if not r: raise SystemExit("nessun caso adatto nello schema " + SCHEMA)
    SIG, UID, DID, DCOD, CID = r[0]; EMAIL = "prova.outlook.7dic@esempio.it"
    c.run("insert into recapito (contatto_id, tipo, valore, principale) values (:c, 'email', :v, false)", c=CID, v=EMAIL)   # l'invitato è questo contatto
    au = AUTH[SIG]
    # collegamento finto e due eventi nella copia (uno con l'invitato che è un contatto del CRM)
    c.run("insert into collegamento_microsoft (auth_id, email_microsoft, nome_microsoft, permessi, sincronizzato_il) values (cast(:a as uuid), 'x@citiculture.it', 'Prova', 'Calendars.ReadWrite', now())", a=au)
    dom = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    c.run("""insert into evento_outlook (auth_id, id, titolo, inizio, fine, link_web, partecipanti) values
             (cast(:a as uuid), 'EV-PROVA-1', 'Incontro di prova', (cast(:g as date) + time '10:00') at time zone 'Europe/Rome', (cast(:g as date) + time '11:00') at time zone 'Europe/Rome', 'https://outlook.office.com/x', cast(:p as jsonb)),
             (cast(:a as uuid), 'EV-PROVA-2', 'Altro evento', (cast(:g as date) + time '15:00') at time zone 'Europe/Rome', (cast(:g as date) + time '16:00') at time zone 'Europe/Rome', null, '[]'::jsonb)""",
          a=au, g=dom, p=json.dumps([EMAIL]))
    with sync_playwright() as pw:
        br = pw.chromium.launch(); visto = {}; err = []
        ctx = br.new_context(viewport={"width": 1400, "height": 1000}); ctx.add_init_script(SESSIONE); ctx.add_init_script("localStorage.setItem('crm_outlook_modo','tutti')")   # «Tutti gli impegni»
        ctx.route("https://*.supabase.co/**", servitore(c, AUTH, {"sigla": SIG}, visto)); pg = ctx.new_page()
        pg.on("pageerror", lambda e: err.append(str(e)[:200]))
        pg.goto(URL % (SCHEMA, SIG)); attendi(pg, PRONTA, 120); pg.wait_for_timeout(1500)
        J = pg.evaluate
        ok(J("CRM_OUTLOOK.stato().collegato") and J("CRM_OUTLOOK.puoScrivere()"), "1 utente non superamministratore collegato: può scrivere in Outlook")
        ok(J("(function(){var v=CRM_OUTLOOK.voce();return !!v && /Outlook/.test(v.label)})()"), "1b voce «Outlook» nel menu della sigla per un utente qualunque")
        ok(J("!!document.querySelector('#az2Nuovo + #az2Evento')"), "1c «+ Evento» accanto a «+ Azione»")
        dkey = J("(function(c){var d=CRM_API.deals().filter(function(x){return x.codice===c||x.id===c})[0];return d?d.id:null})(%s)" % json.dumps(DCOD))
        J("CRM_AZ.nuova(%s)" % json.dumps(dkey)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(300)
        ok(J("!!document.querySelector('#azPL .az-add2 #azEvt')"), "1d pannello: pulsante sdoppiato «Aggiungi azione | Nuovo evento»")
        J("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
        # 2. «Salva come azione»
        ev = J("CRM_OUTLOOK.eventi(%s,%s).map(function(x){return x.ev})" % (json.dumps(dom), json.dumps(dom)))
        e1 = [e for e in ev if e["id"] == "EV-PROVA-1"]
        ok(e1 and e1[0].get("part") == [EMAIL], "2 l'evento porta gli invitati (crm_outlook_eventi)")
        J("CRM_AZ.daEvento(%s)" % json.dumps(e1[0])); pg.wait_for_timeout(500)
        ok(J("document.querySelector('#azPL [data-f=tipo]').value") == "meeting" and J("document.querySelector('#azPL [data-f=esec]').value") == "pianificata", "2b pannello compilato: Meeting, DA FARE (evento futuro)")
        dsel = J("(document.querySelector('#azPL [data-f=deal]')||{}).value || ''") or J("(function(){return document.querySelector('#azPT').innerText})()")
        ok(J("document.querySelector('#azPT').innerText").find("da Outlook") >= 0, "2c titolo del pannello «(da Outlook)»")
        deal_ok = J("(function(k){var s=document.querySelector('#azPL [data-f=deal]');return s? s.value===k : true})(%s)" % json.dumps(dkey))
        ok(deal_ok, "2d deal proposto dall'invitato (%s)" % DCOD)
        sel = J("(function(k){var s=document.querySelector('#azPL [data-f=deal]'); if(s && !s.value){s.value=k; s.dispatchEvent(new Event('change',{bubbles:true}));} return true})(%s)" % json.dumps(dkey))
        pg.wait_for_timeout(200); pg.click("#azSalva"); pg.wait_for_timeout(500)
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(2500)
        row = c.run("select codice, tipo, stato, outlook_evento, deal_id from azione where outlook_evento = 'EV-PROVA-1'")
        ok(row and row[0][1] == "meeting" and row[0][2] == "da_fare" and row[0][4] == DID, "2e nel database: azione Meeting DA FARE sul deal, con outlook_evento (%s)" % (row[0][0] if row else "—"))
        cc = c.run("select count(*) from azione_contatto ac join azione a on a.id = ac.azione_id where a.outlook_evento = 'EV-PROVA-1' and ac.contatto_id = :c", c=CID)
        ok(cc and cc[0][0] == 1, "2f contatto dell'invitato collegato all'azione")
        J("document.querySelector('#azP').open && document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
        ev2 = J("CRM_OUTLOOK.eventi(%s,%s).map(function(x){return x.ev.id})" % (json.dumps(dom), json.dumps(dom)))
        ok("EV-PROVA-1" not in ev2 and "EV-PROVA-2" in ev2, "3 l'evento diventato azione non compare due volte (l'altro sì)")
        pg.wait_for_timeout(9000)
        chiamate = [x.get("azione") for x in visto.get("/functions/v1/ms-collega", [])]
        ok("task" in chiamate, "3b dopo il salvataggio la pagina chiede l'aggiornamento dei calendari CRM (%s)" % ",".join(str(x) for x in chiamate))
        ok(not err, "3c nessun errore nella pagina " + (str(err[:2]) if err else ""))
        br.close()
    # 4. crm_ms_task come servizio
    c.run("savepoint s"); c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"role": "service_role"}))
    t = c.run("select crm_ms_task(cast(:a as uuid))", a=au)[0][0]
    t = t if isinstance(t, list) else json.loads(t)
    att = c.run("""select count(*) from azione a join deal d on d.id = a.deal_id where not a.eliminata and a.tipo <> 'forz' and a.direzione is distinct from 'entrata' and d.eliminato_il is null
                   and (a.assegnata_a = :u or d.responsabile_id = :u) and not (a.outlook_evento is not null and a.autore = :u)
                   and ((a.stato = 'da_fare' and a.quando >= now() - interval '90 days') or (a.stato = 'completata' and a.quando >= now() - interval '30 days')) and a.quando < now() + interval '400 days'""", u=UID)[0][0]
    ok(len(t) == att, "4 crm_ms_task: %d azioni (attese %d)" % (len(t), att))
    ok(all(("mia" in x and "fatta" in x and "assegnata" in x) for x in t), "4b ogni task dice se è mia, se è fatta e a chi è assegnata")
    ok(not any(x["codice"] == (row[0][0] if row else "") for x in t), "4c esclusa l'azione nata dal mio evento Outlook (c'è già in Outlook)")
    c.run("rollback to savepoint s")
    # 5. dalla pagina no
    c.run("savepoint s2"); c.run("set local role authenticated"); c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": au, "role": "authenticated"}))
    try:
        c.run("select crm_ms_task(cast(:a as uuid))", a=au); ok(False, "5 crm_ms_task rifiutata dalla pagina")
    except Exception as e:
        ok("permission denied" in str(e) or "PERMESSO" in str(e), "5 crm_ms_task rifiutata dalla pagina")
    c.run("rollback to savepoint s2")
finally:
    c.run("rollback")
print("\n".join(esito)); print("SBAGLI:", sbagli)
