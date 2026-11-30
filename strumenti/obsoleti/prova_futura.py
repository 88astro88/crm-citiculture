# Prova: crea azioni FUTURE di test (in localStorage di una sessione Playwright, non nei tuoi dati) e fotografa l'Agenda con «Mostra anche azioni future»
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900}); ERR = []
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    for i, (gg, ora, t) in enumerate([(3, "10:00", "TEST futura +3 gg"), (9, "15:30", "TEST futura +9 gg"), (40, "09:00", "TEST futura +40 gg")]):
        d = ids[i % len(ids)]
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); 
        if not pg.evaluate("!!document.querySelector('#azPL [data-f=testo]')"): pg.click("#azAdd")
        pg.fill('#azPL [data-f=testo]', t)
        pg.evaluate("""(a)=>{var q=document.querySelector('#azPL [data-f=quando]');var x=new Date();x.setDate(x.getDate()+a[0]);var p=function(n){return ('0'+n).slice(-2)};
          q.value=x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T'+a[1];q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));}""", [gg, ora])
        pg.click("#azSalva"); pg.wait_for_timeout(400); pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    print([ (a["testo"], a["quando"], a["esec"]) for d in ids for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if str(a.get("testo","")).startswith("TEST")])
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    for fut in (0, 1):
        on = pg.evaluate("document.querySelector('[data-ag=fut]').getAttribute('aria-checked')==='true'")
        if bool(fut) != on: pg.click("[data-ag=fut]"); pg.wait_for_timeout(300)
        n = pg.evaluate("[].filter.call(document.querySelectorAll('#vAz2 .az-r'),function(r){return /TEST futura/.test(r.innerText)}).length")
        print("futuro", fut, "tessere TEST visibili:", n)
        pg.screenshot(path=root + "/strumenti/shot/futura_%d.png" % fut)
    print("errori:", ERR)
