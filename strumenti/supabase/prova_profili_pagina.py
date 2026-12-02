# 2/12/2026 (voce 64): prova del MODELLO DI PRIMA degli accessi. Su uno schema con il modello nuovo (migrazioni 013-015) non si applica
# e si ferma subito: lì valgono prova_modello_accessi.py (database) e prova_accessi_pagina.py (pagina).
import sys
# Prova dei profili nella PAGINA online (30/11/2026), schema «prova», transazione annullata alla fine.
# 1. PA, finestra Utenti: il profilo «Referente» compila i permessi; cambiarne uno rende il profilo «Personalizzato»; si salva nel database
#    con la pipeline assegnata.
# 2. LB come Freelance: niente «Gestisci categorie», rotellina sì (crea le sue), «Nuovo deal» sì; vede solo i suoi deal, nessun contatto altrui.
# 3. LB come Referente: niente rotellina; vede i deal di PIACENZA.
# 4. Utente senza «crea deal»: il pulsante «Nuovo deal» sparisce.
import os, json, datetime
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

QUI = os.path.dirname(os.path.abspath(__file__)); CRM = os.path.abspath(os.path.join(QUI, "..", ".."))
ESITO = os.path.join(QUI, "esito_prova_profili_pagina.txt")
righe = ["Prova dei profili nella pagina online, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]; errori = []
URL = "file:///" + CRM.replace("\\", "/") + "/CRM_online.html?schema=prova&utente="
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"   # 2/12 (voce 64): anche «collaudo»
c = collega(timeout=60); c.run("set search_path to " + SCHEMA); c.run("begin")
if c.run("select to_regclass('utenza') is not null")[0][0]: print("NON SI APPLICA: lo schema " + SCHEMA + " ha il modello nuovo degli accessi (013-015). Vedi prova_modello_accessi.py."); c.run("rollback"); sys.exit(0)
AUTH = identita(c)


def chk(nome, ok, dett=""):
    righe.append("  %-4s %s%s" % ("ok" if ok else "NO", nome, (" · " + str(dett)[:200]) if dett else ""))
    if not ok: errori.append(nome)


def pagina(br, sig, visto=None):
    st = {"sigla": sig}; ctx = br.new_context(viewport={"width": 1400, "height": 900}); ctx.add_init_script(SESSIONE)
    ctx.route("https://*.supabase.co/**", servitore(c, AUTH, st, visto)); pg = ctx.new_page(); pg.goto(URL + sig); attendi(pg, PRONTA, 60); return ctx, pg


def lb(campi):
    c.run("update utente set " + ", ".join("%s = :%s" % (k, k) for k in campi) + " where codice = 'U-LB'", **campi)


try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        # 1. finestra Utenti
        visto = {}; ctx, pg = pagina(br, "PA", visto)
        pg.evaluate("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300); pg.click('#utB tr[data-ut="U-LB"]'); pg.wait_for_timeout(200)
        chk("1 la scheda ha «Tipo di utente»; LB, con i permessi di prima, risulta «Personalizzato»", pg.input_value("#utF [name=tipo]") == "personalizzato")
        pg.select_option("#utF [name=tipo]", "referente"); pg.wait_for_timeout(100)
        v = pg.evaluate("[...['dealVis','pipVis','pipGest','anagVis']].map(function(k){return document.querySelector('#utF [name='+k+']').value}).concat([document.querySelector('#utF [name=creaDeal]').checked, !document.querySelector('#utF .ut-pipass').hidden])")
        chk("2 «Referente» compila: tutti i deal delle sue pipeline, solo pipeline assegnate (elenco visibile), nessuna gestione, tutti i contatti, crea deal", v == ["pipeline", "assegnate", "nessuna", "tutte", True, True], v)
        pg.check('#utF [data-pipass="PIACENZA"]'); pg.click("#utF button[type=submit]")
        attendi(pg, "CRM_DB.salvataggio().salvati > 0 && !CRM_DB.salvataggio().inSospeso")
        r = c.run("select tipo_utente, deal_visibilita, pipeline_visibilita, pipeline_gestione, anagrafiche_visibilita, crea_deal, (select string_agg(p.nome, ',') from utente_pipeline up join pipeline p on p.id = up.pipeline_id where up.utente_id = utente.id) from utente where codice = 'U-LB'")[0]
        chk("3 salvato nel database: profilo, permessi e pipeline assegnata", r == ["referente", "pipeline", "assegnate", "nessuna", "tutte", True, "PIACENZA"], r)
        pg.click('#utB tr[data-ut="U-LB"]'); pg.wait_for_timeout(200); pg.select_option("#utF [name=anagVis]", "proprie"); pg.wait_for_timeout(100)
        chk("4 cambiando un permesso a mano il tipo diventa «Personalizzato»", pg.input_value("#utF [name=tipo]") == "personalizzato")
        # profilo unico (30/11 notte): niente più tendina «Ruolo»; Superamministratore nasconde i permessi; Amministratore → ruolo admin
        chk("4b una sola tendina: «Tipo di utente» c'è, «Ruolo» non c'è più", pg.evaluate("!!document.querySelector('#utF [name=tipo]') && !document.querySelector('#utF [name=ruolo]')"))
        pg.select_option("#utF [name=tipo]", "superadmin"); pg.wait_for_timeout(100)
        chk("4c «Superadmin» nasconde i permessi", pg.evaluate("document.querySelector('#utF .ut-perm').hidden && !document.querySelector('#utF .ut-supn').hidden"))
        pg.select_option("#utF [name=tipo]", "admin"); pg.wait_for_timeout(100)
        chk("4d «Admin» li rimostra, compilati (tutti i deal, gestisce le pipeline, vede gli utenti)", pg.evaluate("!document.querySelector('#utF .ut-perm').hidden") and [pg.input_value("#utF [name=dealVis]"), pg.input_value("#utF [name=pipGest]"), pg.input_value("#utF [name=utentiGest]")] == ["tutti", "tutte", "lettura"])
        pg.click("#utF button[type=submit]"); attendi(pg, "!CRM_DB.salvataggio().inSospeso"); pg.wait_for_timeout(500)
        r2 = c.run("select ruolo, tipo_utente, deal_visibilita, pipeline_gestione, utenti_gestione from utente where codice = 'U-LB'")[0]
        chk("4e salvato: tipo Admin con i suoi permessi (il ruolo lo decide il tipo)", r2 == ["admin", "admin", "tutti", "tutte", "lettura"], r2)
        pg.evaluate("CRM_UT.apriUtenti()"); pg.wait_for_timeout(200)
        chk("4f nell'elenco la colonna è «Tipo» e LB risulta «Admin»", "Tipo" in pg.inner_text("#utB thead") and "Admin" in pg.inner_text('#utB tr[data-ut="U-LB"]'))
        chk("5 nessun salvataggio rifiutato", not visto.get("rifiuti"), visto.get("rifiuti"))
        ctx.close()
        # 2. LB come Freelance
        lb({"tipo_utente": "freelance", "deal_visibilita": "propri", "pipeline_visibilita": "proprie", "pipeline_gestione": "proprie", "anagrafiche_visibilita": "proprie", "crea_deal": True})
        c.run("delete from utente_visibilita where utente_id = (select id from utente where codice = 'U-LB')"); c.run("update utente set vede_non_assegnati = false where codice = 'U-LB'")
        ctx, pg = pagina(br, "LB")
        propri = c.run("select count(*) from deal d join utente u on u.codice = 'U-LB' where d.responsabile_id = u.id or d.creato_da = u.id or exists (select 1 from deal_collaboratore x where x.deal_id = d.id and x.utente_id = u.id)")[0][0]
        chk("6 Freelance: vede solo i suoi deal", pg.evaluate("CRM_API.deals().length") == propri, (pg.evaluate("CRM_API.deals().length"), propri))
        chk("7 Freelance: rotellina delle pipeline sì (crea le sue), «Nuovo deal» sì", pg.evaluate("!document.querySelector('#gestPip').hidden && !document.querySelector('#nuovo').hidden"))
        pg.evaluate("document.querySelector('#gestPip').click()"); pg.wait_for_timeout(300)
        chk("8 Freelance: nella gestione pipeline niente «Gestisci categorie»", not pg.evaluate("!!document.querySelector('#catGest')"))
        chk("9 Freelance: «PIACENZA» non è sua, non la può modificare", pg.evaluate("CRM_UT.puoPipeline('PIACENZA')") is False and pg.evaluate("CRM_UT.puoPipeline(null)") is True)
        ncont = pg.evaluate("Object.keys(CRM_ANAG.stato().ct).length"); attesi = c.run("select count(distinct dc.contatto_id) from deal_contatto dc join deal d on d.id = dc.deal_id join utente u on u.codice = 'U-LB' where d.responsabile_id = u.id or d.creato_da = u.id or exists (select 1 from deal_collaboratore x where x.deal_id = d.id and x.utente_id = u.id)")[0][0]
        chk("10 Freelance: contatti solo quelli dei suoi deal", ncont == attesi, (ncont, attesi))
        # crea davvero la sua pipeline dalla finestra delle pipeline, poi la ritrova riaprendo
        pg.click("#pipNuova"); pg.fill("#pnNome", "Pipeline di LB"); pg.click("#pipSalva"); pg.wait_for_timeout(300)
        attendi(pg, "CRM_DB.salvataggio().salvati > 0 && !CRM_DB.salvataggio().inSospeso")
        st = pg.evaluate("CRM_DB.salvataggio()")
        chk("10b Freelance: crea la sua pipeline dalla finestra, salvata senza rifiuti", st["salvati"] > 0 and not st["bloccato"] and c.run("select count(*) from pipeline p join utente u on u.id = p.creato_da where p.nome = 'Pipeline di LB' and u.codice = 'U-LB'")[0][0] == 1, st)
        chk("10c …ed è sua: la può modificare", pg.evaluate("CRM_UT.puoPipeline('Pipeline di LB')") is True)
        ctx.close(); ctx, pg = pagina(br, "LB")
        chk("10d riaprendo la ritrova, ed è ancora modificabile da lui", "Pipeline di LB" in pg.evaluate("CRM_API.pipeline()") and pg.evaluate("CRM_UT.puoPipeline('Pipeline di LB')") is True)
        ctx.close()
        # 3. LB come Referente di PIACENZA
        lb({"tipo_utente": "referente", "deal_visibilita": "pipeline", "pipeline_visibilita": "assegnate", "pipeline_gestione": "nessuna", "anagrafiche_visibilita": "tutte", "crea_deal": True})
        ctx, pg = pagina(br, "LB")
        n_pia = c.run("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.nome = 'PIACENZA'")[0][0]
        chk("11 Referente: niente rotellina delle pipeline", pg.evaluate("document.querySelector('#gestPip').hidden"))
        chk("12 Referente: vede tutti i deal di PIACENZA", pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]==='PIACENZA'}).length") == n_pia, n_pia)
        ctx.close()
        # 4. senza «crea deal»
        # il mio registro (30/11 notte)
        ctx, pg = pagina(br, "LB")
        pg.click("#rIo"); pg.wait_for_timeout(200)
        chk("12b nel menu della sigla c'è «Il mio registro»", "Il mio registro" in pg.inner_text(".ctx"))
        pg.locator(".ctx button", has_text="Il mio registro").click(); pg.wait_for_timeout(300)
        chk("12c si apre il registro, senza il filtro «Chi»", pg.evaluate("document.querySelector('#regD').open && !document.querySelector('#regB [data-rg=u]')"))
        chk("12d «Da sistemare» non è suo (Referente)", pg.evaluate("CRM_UT.puoDaSistemare()") is False)
        ctx.close()
        lb({"crea_deal": False}); ctx, pg = pagina(br, "LB")
        chk("13 senza «Può creare deal» il pulsante «Nuovo deal» sparisce", pg.evaluate("document.querySelector('#nuovo').hidden"))
        ctx.close(); br.close()
except Exception as e:
    errori.append("ERRORE: " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era."); righe.append("ESITO: " + ("OK" if not errori else "ROSSO: " + "; ".join(errori)))
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
