# Prova della PAGINA online con il modello nuovo degli accessi (2/12/2026, voce 64). Gira sullo schema «collaudo» (migrazioni 013-015,
# dati copiati da public) dentro una transazione annullata alla fine: non cambia nulla. La pagina parla con un finto Supabase che
# interroga il database COME la persona scelta (regole vere, crm_salva vera): vedi finto_supabase.py.
# Controlla:
#   1. per ogni utenza: la pagina si apre con accessi.js, nessun errore, e i deal che vede sono quelli del database (livello >= 1);
#   2. CM (responsabile) dalla scheda del deal mette AC nel team come collaboratore e BM a supporto → righe giuste nel database;
#      a BM arriva il messaggio d'invito e, se il ruolo supera il suo profilo, nasce un'eccezione;
#   3. CM passa la mano a PA: il menu «il tuo ruolo» compare, preselezionato Collaboratore → CM resta collaboratore;
#      su un altro deal sceglie «Disconnettimi del tutto» → avviso, CM esce dal team (tre passi in una chiamata);
#   4. BM apre la pagina: vede il messaggio; il deal dove è a supporto è in sola lettura; da collaboratore non elimina il deal (A5);
#      senza una sua pipeline «Nuovo deal» lo avvisa;
#   5. PA (superadmin) apre «Eccezioni», mette il veto → BM non è più nel team; apre «Persone e accessi» e «Da controllare» senza errori;
#      il cestino: «Svuota» solo per PA, e svuota davvero (tutto annullato alla fine).
# Uso: py -3 prova_accessi_pagina.py [--schema collaudo]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE
PAGINA = "file:///" + os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).replace("\\", "/").replace(" ", "%20") + "/CRM_online.html"   # 4/12: la cartella di lavoro, non più C:/dev/crm

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "collaudo"
BASE = PAGINA + "?schema=" + SCHEMA
esito, sbagli = [], 0
def segna(bene, testo):
    global sbagli
    if not bene: sbagli += 1
    esito.append(("  ok  " if bene else "  NO  ") + testo)

c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
try:
    AUTH = identita(c, crea=False)   # le utenze vere di collaudo: chi non ne ha una resta solo persona
    nome = dict((s, n) for s, n in c.run("select sigla, nome from utente"))
    pid = dict((s, i) for s, i in c.run("select sigla, id from utente"))
    def visti(sig):   # i deal che il database fa vedere a quell'utenza (livello >= 1), come la regola di lettura
        c.run("savepoint v"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": AUTH[sig], "role": "authenticated"}))
        n = c.run("select count(*) from deal where eliminato_il is null")[0][0]; c.run("rollback to savepoint v"); c.run("reset role"); return n
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        def pagina(sig):
            st = {"sigla": sig}; visto = {}; err = []
            ctx = br.new_context(viewport={"width": 1400, "height": 900}); ctx.add_init_script(SESSIONE)
            ctx.route("https://*.supabase.co/**", servitore(c, AUTH, st, visto)); pg = ctx.new_page()
            pg.on("pageerror", lambda e: err.append(str(e)[:200])); pg.on("dialog", lambda d: d.accept())
            pg.goto(BASE + "&utente=" + sig); ok = attendi(pg, PRONTA, 120)
            return ctx, pg, visto, err, ok
        def salvato(pg):
            pg.evaluate("CRM_DB.salvaOra()"); attendi(pg, "!CRM_DB.salvataggio().inSospeso", 30); return pg.evaluate("CRM_DB.salvataggio()")

        # 1. ogni utenza
        for sig in [r[0] for r in c.run("select u.sigla from utenza z join utente u on u.id = z.persona_id where z.attivo order by z.id")]:
            ctx, pg, visto, err, ok = pagina(sig)
            acc = ok and pg.evaluate("!!window.CRM_ACC")
            n = pg.evaluate("CRM_API.deals().length") if ok else None; m = visti(sig)
            segna(ok and acc and not err and n == m, "%s: pagina aperta con il modello nuovo; deal visti %s (database %s); errori %s" % (sig, n, m, err))
            ctx.close()

        # un deal aperto di CM (responsabile), senza nessuno nel team
        dl = c.run("""select d.id, d.codice from deal d join pipeline_stato s on s.id = d.stato_id where d.responsabile_id = :cm and d.eliminato_il is null and s.tipo = 'aperto'
                      and not exists (select 1 from deal_collaboratore x where x.deal_id = d.id) order by d.id limit 3""", cm=pid["CM"])
        (d1, cod1), (d2, cod2), (d3, cod3) = dl[0], dl[1], dl[2]

        # 2. CM: AC collaboratore, BM a supporto, dalla scheda
        ctx, pg, visto, err, ok = pagina("CM")
        pg.evaluate("CRM_API.scheda(%s)" % json.dumps(cod1)); pg.wait_for_timeout(300); pg.click("#schB [data-sv=m]"); pg.wait_for_timeout(200)
        # 4/12: il team ha un campo per ruolo con caselle (input[data-tr=<ruolo>][value=<persona>])
        pg.evaluate("""(function(v){Object.keys(v).forEach(function(n){var s=document.querySelector('#schB input[data-tr="'+v[n]+'"][value="'+n+'"]'); s.checked=true; s.dispatchEvent(new Event('change',{bubbles:true}));});})(%s)"""
                    % json.dumps({nome["AC"]: "collaboratore", nome["BM"]: "supporto"}))
        pg.click("#schSalva"); sv = salvato(pg)
        team = dict(c.run("select u.sigla, x.ruolo from deal_collaboratore x join utente u on u.id = x.utente_id where x.deal_id = :d", d=d1))
        segna(not sv["bloccato"] and team == {"AC": "collaboratore", "BM": "supporto"}, "CM mette AC collaboratore e BM a supporto: %s (salvataggio: %s)" % (team, sv["bloccato"] or "ok"))
        msg = c.run("select count(*) from messaggio m join utenza z on z.id = m.utenza_id where z.persona_id = :bm and m.deal_id = :d", bm=pid["BM"], d=d1)[0][0]
        segna(msg == 1, "a BM arriva il messaggio d'invito (%d)" % msg)
        # BM collaboratore sul secondo deal: oltre il suo profilo (Freelance) → eccezione
        pg.evaluate("CRM_API.scheda(%s)" % json.dumps(cod2)); pg.wait_for_timeout(300); pg.click("#schB [data-sv=m]"); pg.wait_for_timeout(200)
        pg.evaluate("""(function(n){var s=document.querySelector('#schB input[data-tr="collaboratore"][value="'+n+'"]'); s.checked=true; s.dispatchEvent(new Event('change',{bubbles:true}));})(%s)""" % json.dumps(nome["BM"]))
        pg.click("#schSalva"); sv = salvato(pg)
        ecc = c.run("select id, ruolo, livello_profilo from eccezione where deal_id = :d and persona_id = :bm", d=d2, bm=pid["BM"])
        segna(not sv["bloccato"] and len(ecc) == 1 and ecc[0][1] == "collaboratore", "BM collaboratore oltre il profilo: eccezione %s" % ecc)

        # 3. CM passa la mano a PA sul primo deal
        pg.evaluate("CRM_API.scheda(%s)" % json.dumps(cod1)); pg.wait_for_timeout(300); pg.click("#schB [data-sv=m]"); pg.wait_for_timeout(200)
        pg.evaluate("""(function(n){var s=document.querySelector('#schB select[data-ed=resp]'); s.value=n; s.dispatchEvent(new Event('change',{bubbles:true}));})(%s)""" % json.dumps(nome["PA"]))
        menu = pg.evaluate("(function(){var l=document.querySelector('#schB .tm-mio');return l?[l.hidden,l.querySelector('select').value]:null})()")
        segna(menu == [False, "collaboratore"], "CM cambia il responsabile: compare «Il tuo ruolo dopo il passaggio», su Collaboratore (%s)" % menu)
        pg.click("#schSalva"); sv = salvato(pg)
        resp = c.run("select u.sigla from deal d join utente u on u.id = d.responsabile_id where d.id = :d", d=d1)[0][0]
        team = dict(c.run("select u.sigla, x.ruolo from deal_collaboratore x join utente u on u.id = x.utente_id where x.deal_id = :d", d=d1))
        ancora = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.id===%s})[0];return d?CRM_ACC.livello(d):null})()" % json.dumps(cod1))
        segna(not sv["bloccato"] and resp == "PA" and team.get("CM") == "collaboratore" and ancora == 2,
              "CM passa la mano a PA: responsabile %s, team %s, livello di CM sulla pagina %s (salvataggio: %s)" % (resp, team, ancora, sv["bloccato"] or "ok"))
        # Disconnettimi del tutto, sul terzo deal
        avvisi = []; pg.on("dialog", lambda dg: avvisi.append(dg.message[:60]))
        pg.evaluate("CRM_API.scheda(%s)" % json.dumps(cod3)); pg.wait_for_timeout(300); pg.click("#schB [data-sv=m]"); pg.wait_for_timeout(200)
        pg.evaluate("""(function(n){var s=document.querySelector('#schB select[data-ed=resp]'); s.value=n; s.dispatchEvent(new Event('change',{bubbles:true}));
                       var m=document.querySelector('#schB select[data-ed=mioRuolo]'); m.value='via'; m.dispatchEvent(new Event('change',{bubbles:true}));})(%s)""" % json.dumps(nome["PA"]))
        pg.wait_for_timeout(200); pg.click("#schSalva"); sv = salvato(pg)
        resp3 = c.run("select u.sigla from deal d join utente u on u.id = d.responsabile_id where d.id = :d", d=d3)[0][0]
        team3 = dict(c.run("select u.sigla, x.ruolo from deal_collaboratore x join utente u on u.id = x.utente_id where x.deal_id = :d", d=d3))
        segna(not sv["bloccato"] and resp3 == "PA" and "CM" not in team3 and any("Disconnettendoti" in a for a in avvisi),
              "CM sceglie «Disconnettimi»: avviso %s; responsabile %s, team %s (salvataggio: %s)" % (bool(avvisi), resp3, team3, sv["bloccato"] or "ok"))
        segna(not err, "nessun errore nella pagina di CM %s" % err)
        ctx.close()

        # 4. BM: messaggi e sola lettura dove è a supporto
        ctx, pg, visto, err, ok = pagina("BM")
        nl = pg.evaluate("CRM_ACC.nonLetti()") if ok else None
        ro = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.id===%s})[0];return d?CRM_UT.solaLettura(d):'non lo vede'})()" % json.dumps(cod1)) if ok else None
        mo = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.id===%s})[0];return d?CRM_UT.modifica(d):'non lo vede'})()" % json.dumps(cod2)) if ok else None
        segna(ok and nl == 2 and ro is True and mo is True, "BM: messaggi nuovi %s; deal a supporto in sola lettura %s; deal da collaboratore modificabile %s" % (nl, ro, mo))
        el = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.id===%s})[0];return d?CRM_ACC.puoEliminare(d):'non lo vede'})()" % json.dumps(cod2)) if ok else None
        segna(el is False, "BM collaboratore: non elimina il deal (vince il ruolo): %s" % el)
        segna(ok and not pg.evaluate("CRM_UT.apriCestino(), !!document.querySelector('#cesSvuota')"), "BM: nel cestino niente «Svuota»")
        pg.evaluate("document.querySelector('#cesD').close()")
        # 2/12 (Paolo): senza una sua pipeline, «Nuovo deal» lo avvisa che prima deve crearne una
        pg.click("#nuovo"); pg.wait_for_timeout(400); av = pg.evaluate("[].map.call(document.querySelectorAll('.toast'),function(t){return t.innerText}).join(' | ')")
        segna("prima una tua pipeline" in av and not pg.evaluate("document.querySelector('#nuovoD, dialog[open] #nf') ? !!document.querySelector('dialog[open]') : false"), "BM senza pipeline: «Nuovo deal» lo avvisa («%s»)" % av[:120])
        pg.evaluate("CRM_ACC.apriMessaggi()"); pg.wait_for_timeout(200); pg.click("#accMsgL"); pg.wait_for_timeout(500)
        letti = c.run("select count(*) from messaggio m join utenza z on z.id = m.utenza_id where z.persona_id = :bm and m.letto_il is not null", bm=pid["BM"])[0][0]
        segna(letti == 2 and not err, "BM segna i messaggi come letti (%d) · errori %s" % (letti, err))
        ctx.close()

        # 5. PA: eccezioni, veto, finestra Persone e accessi
        ctx, pg, visto, err, ok = pagina("PA")
        ap = pg.evaluate("CRM_ACC.eccAperte()") if ok else None; ap_db = c.run("select count(*) from eccezione where stato = 'aperta'")[0][0]
        pg.evaluate("CRM_ACC.apriEccezioni()"); pg.wait_for_timeout(200)
        pg.click("#accEccD [data-eccx='%d']" % ecc[0][0]); pg.wait_for_timeout(800)
        stato = c.run("select stato from eccezione where id = :e", e=ecc[0][0])[0][0]
        resta = c.run("select count(*) from deal_collaboratore where deal_id = :d and utente_id = :bm", d=d2, bm=pid["BM"])[0][0]
        segna(ap == ap_db and ap >= 1 and stato == "veto" and resta == 0, "PA: eccezioni aperte %s (database %s); veto → stato %s, BM nel team del deal: %d" % (ap, ap_db, stato, resta))
        pg.evaluate("CRM_ACC.apriUtenti()"); pg.wait_for_timeout(300)
        righe = pg.evaluate("document.querySelectorAll('#accUtD [data-pu]').length")
        pg.click("#accUtD [data-pu='%s']" % c.run("select codice from utente where sigla = 'CM'")[0][0]); pg.wait_for_timeout(200)
        form = pg.evaluate("!!document.querySelector('#accUtD #puZ select[name=a1_pipeline]')")
        segna(righe == len(nome) and form and not err, "PA: «Persone e accessi» con %d persone, interruttori di CM %s · errori %s" % (righe, form, err))
        pg.evaluate("document.querySelector('#accUtD').close(); CRM_ACC.apriControllo()"); pg.wait_for_timeout(300)
        ctrl = pg.evaluate("[document.querySelectorAll('#accCtrT tbody tr').length, document.querySelectorAll('#accCtrD button:not(.icon)').length]")
        segna(ctrl[0] >= 1 and ctrl[1] == 0 and not err, "PA: «Da controllare» %d righe, %d pulsanti (devono essere 0) · errori %s" % (ctrl[0], ctrl[1], err))
        pg.evaluate("['#accCtrD','#accEccD','#accUtD'].forEach(function(s){var x=document.querySelector(s);if(x&&x.open)x.close()}); CRM_UT.apriCestino()"); pg.wait_for_timeout(200)
        nel = c.run("select (select count(*) from deal where eliminato_il is not null) + (select count(*) from contatto where eliminato_il is not null) + (select count(*) from azienda where eliminato_il is not null) + (select count(*) from azione where eliminata)")[0][0]
        pg.click("#cesSvuota"); pg.wait_for_timeout(2500)
        dopo = c.run("select (select count(*) from deal where eliminato_il is not null) + (select count(*) from contatto where eliminato_il is not null) + (select count(*) from azienda where eliminato_il is not null) + (select count(*) from azione where eliminata)")[0][0]
        segna(dopo == 0, "PA svuota il cestino: elementi nel cestino %d → %d" % (nel, dopo))
        ctx.close(); br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    c.run("rollback")
print("\n".join(esito)); print("\nTutto annullato: lo schema %s è com'era." % SCHEMA); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
