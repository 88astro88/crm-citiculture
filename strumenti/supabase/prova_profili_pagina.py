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
c = collega(timeout=60); c.run("set search_path to prova"); c.run("begin"); AUTH = identita(c)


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
        chk("1 la scheda ha «Profilo e permessi», di partenza «Utente»", pg.input_value("#utF [name=profilo]") == "utente")
        pg.select_option("#utF [name=profilo]", "referente"); pg.wait_for_timeout(100)
        v = pg.evaluate("[...['dealVis','pipVis','pipGest','anagVis']].map(function(k){return document.querySelector('#utF [name='+k+']').value}).concat([document.querySelector('#utF [name=creaDeal]').checked, !document.querySelector('#utF .ut-pipass').hidden])")
        chk("2 «Referente» compila: tutti i deal delle sue pipeline, solo pipeline assegnate (elenco visibile), nessuna gestione, tutti i contatti, crea deal", v == ["pipeline", "assegnate", "nessuna", "tutte", True, True], v)
        pg.check('#utF [data-pipass="PIACENZA"]'); pg.click("#utF button[type=submit]")
        attendi(pg, "CRM_DB.salvataggio().salvati > 0 && !CRM_DB.salvataggio().inSospeso")
        r = c.run("select profilo, deal_visibilita, pipeline_visibilita, pipeline_gestione, anagrafiche_visibilita, crea_deal, (select string_agg(p.nome, ',') from utente_pipeline up join pipeline p on p.id = up.pipeline_id where up.utente_id = utente.id) from utente where codice = 'U-LB'")[0]
        chk("3 salvato nel database: profilo, permessi e pipeline assegnata", r == ["referente", "pipeline", "assegnate", "nessuna", "tutte", True, "PIACENZA"], r)
        pg.click('#utB tr[data-ut="U-LB"]'); pg.wait_for_timeout(200); pg.select_option("#utF [name=anagVis]", "proprie"); pg.wait_for_timeout(100)
        chk("4 cambiando un permesso a mano il profilo diventa «Personalizzato»", pg.input_value("#utF [name=profilo]") == "personalizzato")
        chk("5 nessun salvataggio rifiutato", not visto.get("rifiuti"), visto.get("rifiuti"))
        ctx.close()
        # 2. LB come Freelance
        lb({"profilo": "freelance", "deal_visibilita": "propri", "pipeline_visibilita": "proprie", "pipeline_gestione": "proprie", "anagrafiche_visibilita": "proprie", "crea_deal": True})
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
        lb({"profilo": "referente", "deal_visibilita": "pipeline", "pipeline_visibilita": "assegnate", "pipeline_gestione": "nessuna", "anagrafiche_visibilita": "tutte", "crea_deal": True})
        ctx, pg = pagina(br, "LB")
        n_pia = c.run("select count(*) from deal d join pipeline p on p.id = d.pipeline_id where p.nome = 'PIACENZA'")[0][0]
        chk("11 Referente: niente rotellina delle pipeline", pg.evaluate("document.querySelector('#gestPip').hidden"))
        chk("12 Referente: vede tutti i deal di PIACENZA", pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]==='PIACENZA'}).length") == n_pia, n_pia)
        ctx.close()
        # 4. senza «crea deal»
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
