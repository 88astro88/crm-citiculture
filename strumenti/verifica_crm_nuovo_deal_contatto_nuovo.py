# Verifica (11/12, segnalazione di Paolo): un deal nuovo creato dal modulo «Nuovo deal» con un contatto (e un'azienda) che non esistono ancora
# si salva: niente «NON SALVATO: riferimenti non risolti». Online (esegui_online.py) è il caso vero; offline controlla solo che la scheda nasca.
import sys, pathlib
sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); url = (B / "CRM.html").as_uri() + "?utente=PA"
ok = []; ERR = []
def chk(n, c): ok.append((n, bool(c))); print(("OK  " if c else "NO  ") + n)
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport={"width": 1400, "height": 860})
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(1200)
    def crea(tit, az, ct):
        pg.evaluate("document.querySelector('#nuovo').click()"); pg.wait_for_selector("#nuovoD[open]")
        pg.fill("#nuovoF [name=titolo]", tit); pg.fill("#nuovoF [name=az]", az); pg.fill("#nuovoF [name=ct]", ct)
        pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(300)
        for _ in range(3):
            b = pg.query_selector("#nuovoChk:not([hidden]) [data-nck=lega], #nuovoChk:not([hidden]) [data-nck=vuoti]")
            if not b: break
            b.click(); pg.wait_for_timeout(300)
        pg.wait_for_timeout(2500)
        return pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.titolo==='%s'})[0];return d?[d.ct.join('|'),d.az.join('|')]:null})()" % tit)
    d = crea("Prova solo contatto", "", "zorro provolini")
    chk("1 deal con solo un contatto nuovo: creato col contatto scritto", d and d[0] == "zorro provolini")
    chk("2 il contatto esiste nelle anagrafiche", pg.evaluate("CRM_ANAG.esiste('ct','zorro provolini')"))
    chk("3 nessun «NON SALVATO»", pg.evaluate("document.body.innerText.indexOf('NON SALVATO')<0"))
    d = crea("Prova contatto e azienda", "Zeta Prove Nuove Srl", "mirta zeppelini")
    chk("5 deal con contatto e azienda nuovi: creato", d and d[0] == "mirta zeppelini" and d[1] == "Zeta Prove Nuove Srl")
    chk("6 contatto e azienda esistono nelle anagrafiche", pg.evaluate("CRM_ANAG.esiste('ct','mirta zeppelini') && CRM_ANAG.esiste('az','Zeta Prove Nuove Srl')"))
    chk("7 nessun «NON SALVATO»", pg.evaluate("document.body.innerText.indexOf('NON SALVATO')<0"))
    pl = pg.evaluate("CRM_API.deals().filter(function(x){return x.titolo==='Prova solo contatto'})[0].pl[0]")
    pg.click("#bPipeline"); pg.select_option("#amb", pl); pg.wait_for_selector(".board"); pg.wait_for_timeout(600)
    chk("8 la tessera del deal con solo il contatto ha il bollino «Deal senza azienda» e non quello del contatto", pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.titolo==='Prova solo contatto'})[0];var c=document.querySelector('.card[data-id=\"'+d.id+'\"]');if(!c)return 'nessuna tessera';return [].map.call(c.querySelectorAll('.card-no'),function(x){return x.title}).join('|')})()") == "Deal senza azienda")
    n0 = pg.evaluate("CRM_API.deals().length")
    pg.evaluate("document.querySelector('#nuovo').click()"); pg.wait_for_selector("#nuovoD[open]")
    pg.fill("#nuovoF [name=titolo]", "Prova senza nulla"); pg.fill("#nuovoF [name=az]", ""); pg.fill("#nuovoF [name=ct]", "")
    st = pg.evaluate("[].map.call(document.querySelectorAll('#nuovoF [name=stato] option'),function(o){return o.value})")
    pg.select_option("#nuovoF [name=stato]", st[2]); pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(400)
    msg = pg.evaluate("(function(){var c=document.querySelector('#nuovoChk');return c.hidden?'':c.textContent})()")
    chk("9 senza azienda e contatto, fuori dal primo stato, il deal non si crea e il modulo lo dice", "può nascere solo in" in msg and pg.evaluate("CRM_API.deals().length") == n0)
    pg.select_option("#nuovoF [name=stato]", st[0]); pg.click("#nuovoF button[type=submit]"); pg.wait_for_timeout(300)
    b = pg.query_selector("#nuovoChk:not([hidden]) [data-nck=vuoti]")
    if b: b.click(); pg.wait_for_timeout(1500)
    d = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(x){return x.titolo==='Prova senza nulla'})[0];return d?{id:d.id,pl:d.pl[0]}:null})()")
    chk("10 nel primo stato si crea (dopo la conferma)", bool(d) and b is not None)
    if d:
        pg.evaluate("CRM_API.sposta('%s', %r)" % (d["id"], st[2])); pg.wait_for_timeout(400)
        chk("11 non si sposta in un altro stato e lo dice", pg.evaluate("CRM_API.stato(CRM_API.deals().filter(function(x){return x.id==='%s'})[0], %r)" % (d["id"], d["pl"])) == st[0] and "può stare solo in" in pg.evaluate("document.body.innerText"))
    chk("12 nessun «NON SALVATO»", pg.evaluate("document.body.innerText.indexOf('NON SALVATO')<0"))
    chk("4 nessun errore nella pagina", not ERR)
    br.close()
print("FALLITI:", [n for n, c in ok if not c])
