# Verifica: ricevuta senza risposta — hover «Rispondi» sulla tessera, pulsante «Crea risposta» nel pannello, titolo «(Rispondi)», risposta collegata
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(700)
    d = pg.evaluate("CRM_API.deals().filter(function(x){return x.pl[0]!=='Non assegnati'&&CRM_API.tipo(CRM_API.stato(x,x.pl[0]))==='aperto'&&CRM_AZ.perDeal(x.id).length===0})[0].id")
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=in]'); pg.fill('#azPL [data-f=testo]', "Ci scrivono"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#azP').close()")
    ri = pg.evaluate("CRM_AZ.perDeal(%s)[0].id" % J(d)); chk("0 ricevuta senza risposta", pg.evaluate("CRM_AZ.manca(%s)" % J(ri)) is False and pg.evaluate("CRM_AZ.gestita(%s)" % J(ri)) is False)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    chk("1 hover tessera: Rispondi", pg.evaluate("[].some.call(document.querySelectorAll('#vAz2 .az-b.hv.rip'),function(e){return e.dataset.alt==='Rispondi'})"))
    pg.evaluate("CRM_AZ.dettaglio ? 0 : 0"); pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
    pg.click('#azP .az-r[data-azr="%s"] .az-top' % ri); pg.wait_for_timeout(300)
    chk("2 pannello: pulsante Crea risposta", pg.evaluate("(document.querySelector('#azRisp')||{}).innerText") == "Crea risposta")
    chk("2b pannello: badge senza hover", pg.evaluate("document.querySelectorAll('#azP .azt .az-b.hv').length") == 0)
    pg.click("#azRisp"); pg.wait_for_timeout(300)
    chk("3 titolo (Rispondi)", pg.evaluate("document.querySelector('#azPT').innerText").strip().endswith("(Rispondi)"))
    chk("4 risposta collegata proposta", pg.evaluate("[].some.call(document.querySelectorAll('#azPL .az-pr [data-fprec]'),function(c){return c.dataset.fprec===%s && c.checked})" % J(ri)))
    pg.fill('#azPL [data-f=testo]', "Risposta nostra"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    chk("5 salvata: ricevuta gestita", pg.evaluate("CRM_AZ.gestita(%s)" % J(ri)))
    chk("6 nessun errore JS", not ERR)
    print(json.dumps({"ERR": ERR, "checks": OK}, ensure_ascii=False)); print("TUTTO OK" if all(v for _, v in OK) else "FALLITI: " + str([n for n, v in OK if not v]))
