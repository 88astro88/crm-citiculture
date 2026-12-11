# Verifica: nuova azione sempre «da fare» di default, layout orizzontale anche senza deal, avviso «già fatta?» con due scelte
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1236, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    pg.evaluate("(function(){var b=[].find.call(document.querySelectorAll('button'),function(x){return /^\\s*\\+?\\s*Azione\\s*$/.test(x.innerText)});b.click()})()")
    pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(300)
    if not pg.evaluate("!!document.querySelector('#azPL [data-f=deal]')"): pg.click("#azAdd")
    chk("1 senza deal: disposizione orizzontale", pg.evaluate("document.querySelector('#azP').classList.contains('azp-b')"))
    chk("2 senza deal: «Fatta» spento di default", pg.evaluate("document.querySelector('#azPL [data-f=esec]').value") == "pianificata" and not pg.evaluate("document.querySelector('#azPL [data-fchk=esec]').checked"))
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    pg.evaluate('d=>CRM_AZ.scegliDeal(d)', d); pg.wait_for_timeout(300)
    chk("3 scelto il deal: resta orizzontale e «da fare»", pg.evaluate("document.querySelector('#azP').classList.contains('azp-b')") and pg.evaluate("document.querySelector('#azPL [data-f=esec]').value") == "pianificata")
    n0 = len(pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)))
    pg.fill("#azPL [data-f=testo]", "T1 da fare"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    az = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T1 da fare"]
    chk("4 salvata senza avvisi come da fare", len(az) == 1 and az[0]["esec"] == "pianificata")
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    def nuova():
        pg.evaluate("CRM_AZ.nuova(%s)" % json.dumps(d)); pg.wait_for_selector("#azP[open]")
        if not pg.evaluate("!!document.querySelector('#azPL [data-f=testo]')"): pg.click("#azAdd")
    def fatta_on():
        pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));})()")
    nuova(); pg.fill("#azPL [data-f=testo]", "T2 fatta si"); fatta_on(); pg.click("#azSalva"); pg.wait_for_timeout(300)
    chk("5 «Fatta» acceso: appare l'avviso con le due scelte e non salva", pg.evaluate("!document.querySelector('#azRetro').hidden && !!document.querySelector('#azFattaSi') && !!document.querySelector('#azFattaNo')") and not [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T2 fatta si"])
    pg.click("#azFattaSi"); pg.wait_for_timeout(400)
    a2 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T2 fatta si"]
    chk("6 «Sì, è già fatta»: salvata come fatta", len(a2) == 1 and a2[0]["esec"] == "fatta")
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    nuova(); pg.fill("#azPL [data-f=testo]", "T3 fatta no"); fatta_on(); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.click("#azFattaNo"); pg.wait_for_timeout(400)
    a3 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T3 fatta no"]
    chk("7 «No, segna da fare»: salvata da fare", len(a3) == 1 and a3[0]["esec"] == "pianificata")
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    nuova(); pg.fill("#azPL [data-f=testo]", "T4 in entrata"); pg.click("#azPL [data-dirsw=in]"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    a4 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T4 in entrata"]
    chk("8 in entrata: nessun avviso, salvata (sempre fatta)", len(a4) == 1 and a4[0]["esec"] == "fatta")
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    nuova(); pg.fill("#azPL [data-f=testo]", "T5 futura")
    pg.evaluate("(function(){var q=document.querySelector('#azPL [data-f=quando]');var x=new Date();x.setDate(x.getDate()+1);var p=function(n){return ('0'+n).slice(-2)};q.value=x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T10:00';q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));})()")
    pg.click("#azSalva"); pg.wait_for_timeout(400)
    a5 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "T5 futura"]
    chk("9 domani, senza toccare «Fatta»: salvata da fare, senza avvisi", len(a5) == 1 and a5[0]["esec"] == "pianificata" and a5[0]["quando"][:10] > a4[0]["quando"][:10])
    pg.screenshot(path=root + "/strumenti/shot/nuova_orizz.png")
    bad = [n for n, v in OK if not v]; print("FALLITI:", bad); print(len(OK), "controlli | errori:", ERR)
