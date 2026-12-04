# Prova: azienda e contatti nella scheda del deal e nel modulo «Nuovo deal» (1/12/2026, richiesta di Paolo).
# Pagina online con il finto Supabase dentro una transazione annullata alla fine: non cambia nulla nel database.
# Uso: py -3 prova_scheda_contatti.py [--schema prova]
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE
PAGINA = "file:///" + os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).replace("\\", "/").replace(" ", "%20") + "/CRM_online.html"   # 4/12: la cartella di lavoro, non più C:/dev/crm

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
SP = os.environ.get("CRM_SHOT", "")
esito, sbagli = [], 0
def ok(cond, testo):
    global sbagli
    if not cond: sbagli += 1
    esito.append(("OK  " if cond else "NO  ") + testo)

c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
try:
    AUTH = identita(c); sup = c.run("select sigla from utente where ruolo = 'superadmin' and attivo order by id limit 1")[0][0]
    with sync_playwright() as pw:
        br = pw.chromium.launch(); visto = {}; err = []
        ctx = br.new_context(viewport={"width": 1400, "height": 1000}); ctx.add_init_script(SESSIONE)
        ctx.route("https://*.supabase.co/**", servitore(c, AUTH, {"sigla": sup}, visto)); pg = ctx.new_page()
        pg.on("pageerror", lambda e: err.append(str(e)[:200]))
        pg.goto(PAGINA + "?schema=%s&utente=%s" % (SCHEMA, sup)); attendi(pg, PRONTA, 120)
        J = pg.evaluate
        # un deal con una sola azienda e almeno un contatto; un contatto esistente non legato a quell'azienda
        d0 = J("""(function(){var d=CRM_API.deals().filter(function(d){return d.az.length===1&&d.ct.length>=1})[0];
          var c=CRM_ANAG.contatti().map(function(x){return x[0]}).filter(function(k){return d.ct.indexOf(k)<0&&!CRM_ANAG.legato(d.az[0],k)})[0];
          return {id:d.id, az:d.az[0], ct:d.ct.slice(), altro:c, nomeAltro:CRM_ANAG.nome('ct',c)}})()""")
        J("CRM_API.schedaDeal(%r)" % d0["id"]); pg.wait_for_timeout(300)
        pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(200)
        ok(pg.query_selector("#aceAzW") is not None and pg.query_selector("#aceCtW") is not None, "in modifica compaiono Azienda e Contatti gestibili")
        ok(pg.query_selector("#aceAzQ") is None, "con un'azienda già presente non si può aggiungerne un'altra")
        # contatto esistente dalla ricerca → domanda → Sì
        pg.click("#sch [data-ace-modo=cerca]"); pg.fill("#aceCtQ", d0["nomeAltro"][:12]); pg.wait_for_timeout(150)
        pg.click('#aceRis [data-ace-addct="%s"]' % d0["altro"].replace('"', '\\"')); pg.wait_for_timeout(150)
        dom = pg.inner_text("#aceCtW .ace-dom") if pg.query_selector("#aceCtW .ace-dom") else ""
        ok("Vuoi associarlo anche all'azienda" in dom, "contatto esistente aggiunto: chiede se associarlo all'azienda")
        # salvataggio bloccato finché non si risponde
        pg.click("#schSalva"); pg.wait_for_timeout(150)
        ok("Rispondi prima" in pg.inner_text("#schAvv"), "Salva bloccato con una domanda aperta")
        pg.click("#aceCtW [data-ace-dom=si]"); pg.wait_for_timeout(100)
        # contatto nuovo → domanda → No
        pg.click("#sch [data-ace-modo=nuovo]"); pg.fill("#aceNN", "Zzprova"); pg.fill("#aceNC", "Contattonuovo"); pg.press("#aceNC", "Enter"); pg.wait_for_timeout(150)
        ok(pg.query_selector("#aceCtW .ace-dom") is not None, "contatto nuovo: chiede se associarlo all'azienda")
        pg.click("#aceCtW [data-ace-dom=no]"); pg.wait_for_timeout(100)
        if SP: pg.screenshot(path=SP + "ace_1.png")
        pg.click("#schSalva"); pg.wait_for_timeout(1500)
        r = J("""(function(d){var x=CRM_API.deals().filter(function(y){return y.id===d.id})[0];return {ct:x.ct, si:CRM_ANAG.legato(d.az,d.altro), no:CRM_ANAG.legato(d.az,'Zzprova Contattonuovo'), es:CRM_ANAG.esiste('ct','Zzprova Contattonuovo')}})(%s)""" % __import__("json").dumps(d0))
        ok(d0["altro"] in r["ct"] and "Zzprova Contattonuovo" in r["ct"], "dopo Salva il deal ha i due contatti in più")
        ok(r["si"] and not r["no"] and r["es"], "legami: «Sì» legato all'azienda, «No» non legato; il contatto nuovo ha la sua scheda")
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(2500)
        db = c.run("""select (select count(*) from deal_contatto dc join contatto k on k.id=dc.contatto_id join deal d on d.id=dc.deal_id where d.codice = :d and (k.nome||' '||coalesce(k.cognome,'')) in (:a, 'Zzprova Contattonuovo')),
                              (select count(*) from azienda_contatto ac join azienda a on a.id=ac.azienda_id join contatto k on k.id=ac.contatto_id where a.nome = :z and k.nome = 'Zzprova')""",
                   d=J("CRM_API.deals().filter(function(y){return y.id===%r})[0].codice || ''" % d0["id"]) or d0["id"], a=d0["nomeAltro"], z=d0["az"])
        esito.append("    nel database (deal_contatto dei due, legame del nuovo): %s · rifiuti %s" % (db, visto.get("rifiuti")))
        ok(not visto.get("rifiuti"), "il database ha accettato i salvataggi")
        # togli l'azienda e aggiungine una nuova → domanda su quali contatti
        pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(200)
        pg.click('#aceAzW [data-ace-rm=az]'); pg.wait_for_timeout(100)
        ok(pg.query_selector("#aceAzQ") is not None, "tolta l'azienda, si può aggiungerne una")
        pg.fill("#aceAzQ", "Zzazienda Prova Nuova"); pg.press("#aceAzQ", "Enter"); pg.wait_for_timeout(150)
        dom = pg.inner_text("#aceAzW .ace-dom") if pg.query_selector("#aceAzW .ace-dom") else ""
        ok("uno o più contatti" in dom and "oggi:" in dom, "azienda aggiunta a un deal con contatti: chiede a quali associarla, con le aziende di oggi")
        if SP: pg.screenshot(path=SP + "ace_2.png")
        pg.check("#aceAzW [data-ace-dc]"); pg.click("#aceAzW [data-ace-dom=sel]"); pg.wait_for_timeout(100)
        pg.click("#schSalva"); pg.wait_for_timeout(500)
        r2 = J("""(function(id){var x=CRM_API.deals().filter(function(y){return y.id===id})[0];return {az:x.az, n:CRM_ANAG.contattiDi('Zzazienda Prova Nuova').length, es:CRM_ANAG.esiste('az','Zzazienda Prova Nuova')}})(%r)""" % d0["id"])
        ok(r2["az"] == ["Zzazienda Prova Nuova"] and r2["n"] == 1 and r2["es"], "azienda nuova sul deal, con la sua scheda, legata al solo contatto scelto (%s)" % r2)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
        # nuovo deal senza azienda né contatto → conferma
        pg.click("#nuovo"); pg.wait_for_timeout(200); pg.fill("#nuovoF [name=titolo]", "Zz deal di prova"); pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(150)
        t = pg.inner_text("#nuovoChk") if pg.is_visible("#nuovoChk") else ""
        ok("né un'azienda né un contatto" in t, "nuovo deal vuoto: chiede conferma")
        pg.click("#nuovoChk [data-nck=torna]"); pg.wait_for_timeout(100)
        ok(not pg.is_visible("#nuovoChk") and pg.evaluate("document.querySelector('#nuovoD').open"), "«No, torno al modulo» lascia il modulo aperto")
        # con azienda esistente e un contatto nuovo → domanda di associazione → crea
        pg.fill("#nuovoF [name=az]", d0["az"].lower()); pg.fill("#nuovoF [name=ct]", "Zzaltro Contatto"); pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(150)
        t = pg.inner_text("#nuovoChk") if pg.is_visible("#nuovoChk") else ""
        ok("Vuoi associare i contatti anche all'azienda" in t, "nuovo deal con azienda e contatto: chiede l'associazione")
        if SP: pg.screenshot(path=SP + "ace_3.png")
        pg.click("#nuovoChk [data-nck=lega]"); pg.wait_for_timeout(500)
        r3 = J("""(function(){var x=CRM_API.deals().filter(function(y){return y.titolo==='Zz deal di prova'})[0];return x?{az:x.az, ct:x.ct, leg:CRM_ANAG.legato(x.az[0],'Zzaltro Contatto')}:null})()""")
        ok(r3 and r3["az"] == [d0["az"]] and r3["leg"], "deal creato con l'azienda scritta come la scheda esistente e il contatto legato (%s)" % r3)
        # più aziende nel campo → rifiutato
        pg.keyboard.press("Escape"); pg.click("#nuovo"); pg.wait_for_timeout(200); pg.fill("#nuovoF [name=titolo]", "Zz due aziende"); pg.fill("#nuovoF [name=az]", "A; B"); pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(150)
        ok("Una sola azienda" in (pg.inner_text("#nuovoChk") if pg.is_visible("#nuovoChk") else ""), "nuovo deal con due aziende: rifiutato")
        ok(not err, "nessun errore nella pagina %s" % err)
        br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    c.run("rollback")
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
