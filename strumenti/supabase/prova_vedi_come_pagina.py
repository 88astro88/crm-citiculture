# Prova della pagina «Vedi come» (1/12/2026, migrazione 012). Transazione annullata alla fine: non cambia nulla.
# Per ogni persona attiva non superadmin: apre la pagina come lei (accesso vero) e come il superadmin con ?vedicome=<codice>,
# e confronta deal visibili, pipeline, aziende, contatti e azioni. Nella scheda «Vedi come» controlla barra, titolo, sola lettura
# (scheda del deal non modificabile, nessun salvataggio mandato), e che il menu «Vedi come…» del superadmin apra una scheda nuova.
# Uso: py -3 prova_vedi_come_pagina.py [--schema prova]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE
PAGINA = "file:///" + os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).replace("\\", "/").replace(" ", "%20") + "/CRM_online.html"   # 4/12: la cartella di lavoro, non più C:/dev/crm

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
BASE = PAGINA + "?schema=" + SCHEMA
QUANTI = """(function(){var A=window.CRM_ANAG?CRM_ANAG.stato():{az:{},ct:{}};return {deal:CRM_API.deals().length, pipeline:CRM_API.pipeline().join('|'),
  aziende:Object.keys(A.az).length, contatti:Object.keys(A.ct).length, azioni:(function(){var s=CRM_AZ.stato();return Object.keys(s.az||s).length})()}})()"""
esito, sbagli = [], 0
c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
try:
    AUTH = identita(c)
    sup = c.run("select sigla from utente where ruolo = 'superadmin' and attivo order by id limit 1")[0][0]
    # 2/12 (voce 64): col modello nuovo (013-015) «Vedi come» vale per chi ha un'utenza attiva
    persone = c.run("""select sigla, codice, nome from utente u where attivo and ruolo <> 'superadmin'
                       and (to_regclass('utenza') is null or exists (select 1 from utenza z where z.persona_id = u.id and z.attivo and not z.superadmin)) order by id""")
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        def pagina(sigla, url):
            st = {"sigla": sigla}; visto = {}; err = []
            ctx = br.new_context(viewport={"width": 1400, "height": 900}); ctx.add_init_script(SESSIONE)
            ctx.route("https://*.supabase.co/**", servitore(c, AUTH, st, visto)); pg = ctx.new_page()
            pg.on("pageerror", lambda e: err.append(str(e)[:160]))
            pg.goto(url); ok = attendi(pg, PRONTA, 120)
            return ctx, pg, visto, err, ok
        for sig, cod, nome in persone:
            ctx, pg, _, err1, ok1 = pagina(sig, BASE + "&utente=" + sig); vero = pg.evaluate(QUANTI) if ok1 else None; ctx.close()
            ctx, pg, visto, err2, ok2 = pagina(sup, BASE + "&vedicome=" + cod)
            if not ok2: esito.append(sig + ": la scheda «Vedi come» non si apre " + str(err2)); sbagli += 1; ctx.close(); continue
            finto = pg.evaluate(QUANTI)
            uguale = vero == finto
            barra = pg.evaluate("(document.querySelector('#dbVC')||{}).innerText||''").replace("\n", " ")
            titolo = pg.title(); sl = pg.evaluate("CRM_DB.solaLettura")
            ro = pg.evaluate("(function(){var d=CRM_API.deals()[0];return d?CRM_UT.modifica(d):null})()")
            # una modifica dalla pagina non deve partire verso il database
            pg.evaluate("(function(){var d=CRM_API.deals()[0]; if(d) CRM_API.assegnaResp && CRM_API.assegnaResp([d.id], '');})()"); pg.wait_for_timeout(400)
            mandati = len(visto.get("salva", [])); stato = pg.evaluate("(document.querySelector('#dbSola')||{}).innerText||''")
            bene = uguale and "VEDI COME" in barra and nome in barra and titolo.startswith("VEDI COME") and sl is True and ro in (False, None) and mandati == 0
            if not bene: sbagli += 1
            esito.append("%s %s · vero %s · vedi come %s · barra «%s» · modifica %s · salvataggi mandati %d · stato «%s» · errori %s" %
                         (sig, "OK" if bene else "PROBLEMA", vero, finto if not uguale else "uguale", barra[:90], ro, mandati, stato[:70], err1 + err2))
            ctx.close()
        # il menu «Vedi come…» del superadmin apre una scheda nuova
        ctx, pg, _, err, ok = pagina(sup, BASE + "&utente=" + sup)
        if ok and persone:
            pg.click("#rIo"); pg.wait_for_timeout(200); pg.get_by_text("Vedi come…").first.hover(); pg.wait_for_timeout(300)
            with ctx.expect_page(timeout=10000) as nuova:
                pg.get_by_text(persone[0][0] + " · " + persone[0][2]).first.click()
            np = nuova.value; np.wait_for_load_state()
            bene = "vedicome=" + persone[0][1] in np.url and len(ctx.pages) == 2
            if not bene: sbagli += 1
            esito.append("menu «Vedi come…»: %s (scheda nuova: %s; schede aperte %d)" % ("OK" if bene else "PROBLEMA", np.url.split("?")[-1], len(ctx.pages)))
        ctx.close(); br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    c.run("rollback")
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
