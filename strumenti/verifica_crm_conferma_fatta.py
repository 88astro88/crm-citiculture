# Verifica: segnare «fatta» una cosa da fare chiede conferma (con «Non mostrare più»); Sì apre il pannello con titolo «(Follow-up)»; Annulla non cambia nulla
import sys, json, os
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(700)
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    def nuova_da_fare(t):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
        pg.fill('#azPL [data-f=testo]', t)
        pg.evaluate("(function(){var q=document.querySelector('#azPL [data-f=quando]'); var x=new Date(); x.setDate(x.getDate()+3); var p=function(n){return ('0'+n).slice(-2)}; q.value=x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T10:00'; q.dispatchEvent(new Event('input',{bubbles:true})); q.dispatchEvent(new Event('change',{bubbles:true}));})()")
        pg.click("#azSalva"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(150)
        return pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.testo===%s})[0].id" % (J(d), J(t)))
    def esec(i): return pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.id===%s})[0].esec" % (J(d), J(i)))
    a1 = nuova_da_fare("Da fare uno"); chk("0 creata da fare", esec(a1) == "pianificata")
    pg.evaluate("localStorage.removeItem('crm_az_cf')")
    def clic_fatta(i):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
        pg.evaluate("document.querySelector('#azP [data-az-act=fatta][data-az-id=%s]').click()" % J(i)); pg.wait_for_timeout(300)
    clic_fatta(a1)
    chk("1 compare l'avviso", pg.evaluate("document.querySelector('#cfD').open") and "step successivo" in pg.evaluate("document.querySelector('#cfB').innerText"))
    chk("1b ancora da fare finché non confermi", esec(a1) == "pianificata")
    pg.click("#cfAnn"); pg.wait_for_timeout(200)
    chk("2 annulla: resta da fare, nessun follow-up proposto", esec(a1) == "pianificata" and not pg.evaluate("document.querySelector('#azPT').innerText").strip().endswith("(Follow-up)") and not pg.evaluate("document.querySelector('#cfD').open"))
    pg.evaluate("document.querySelector('#azP [data-az-act=fatta][data-az-id=%s]').click()" % J(a1)); pg.wait_for_timeout(300)
    pg.click("#cfSi"); pg.wait_for_timeout(400)
    chk("3 sì: fatta e pannello nuova azione aperto", esec(a1) == "fatta" and pg.evaluate("document.querySelector('#azP').open"))
    tit = pg.evaluate("document.querySelector('#azPT').innerText")
    chk("4 titolo termina con (Follow-up)", tit.strip().endswith("(Follow-up)"))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(150)
    chk("5 niente casella «non mostrare più»", not pg.evaluate("!!document.querySelector('#cfNo')") and pg.evaluate("localStorage.getItem('crm_az_cf')") is None)
    # 6) da fare → fatta dal modulo di modifica: stesso avviso e follow-up
    a2 = nuova_da_fare("Da fare due")
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.click('#azP .az-r[data-azr="%s"] .az-top' % a2); pg.wait_for_timeout(300)
    pg.click('#azP [data-vm=m]'); pg.wait_for_timeout(300)
    pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); if(c){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('click',{bubbles:true}));} var h=document.querySelector('#azPL [data-f=esec]'); if(h) h.value='fatta'; var q=document.querySelector('#azPL [data-f=quando]'); if(q){var x=new Date(); var p=function(n){return ('0'+n).slice(-2)}; q.value=x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T07:00'; q.dispatchEvent(new Event('input',{bubbles:true})); q.dispatchEvent(new Event('change',{bubbles:true}));}})()")
    pg.click("#azSalva2"); pg.wait_for_timeout(300)
    if pg.evaluate("document.querySelector('#azRetroSi') && !document.querySelector('#azRetro').hidden"): pg.click("#azRetroSi"); pg.wait_for_timeout(300)
    chk("6 dal modulo: compare l'avviso", pg.evaluate("document.querySelector('#cfD').open"))
    pg.click("#cfSi"); pg.wait_for_timeout(400)
    chk("6b dal modulo: fatta e pannello follow-up", esec(a2) == "fatta" and pg.evaluate("document.querySelector('#azPT').innerText").strip().endswith("(Follow-up)"))
    # 7) «Fissa follow-up»: deal senza altro in programma, con una sola azione fatta
    d7 = pg.evaluate("CRM_API.deals().filter(function(x){return x.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(x,x.pl[0]))==='aperto' && CRM_AZ.perDeal(x.id).length===0})[0].id")
    pg.evaluate("document.querySelector('#azP').close()"); pg.evaluate("CRM_AZ.nuova(%s)" % J(d7)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.fill('#azPL [data-f=testo]', "Fatta sola"); pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); if(c && !c.checked){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()"); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); if(b) b.click();})()"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#azP').close()"); pg.evaluate("CRM_AZ.nuova(%s)" % J(d7)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    ids7 = pg.evaluate("CRM_AZ.perDeal(%s).map(function(a){return a.id})" % J(d7))
    pg.click('#azP .az-r[data-azr="%s"] .az-top' % ids7[0]); pg.wait_for_timeout(300)
    has = pg.evaluate("!!document.querySelector('#azFollow')")
    chk("7a banner «Fissa follow-up» presente", has)
    if has:
        pg.click("#azFollow"); pg.wait_for_timeout(300)
        chk("7b Fissa follow-up: titolo (Follow-up) e azione precedente collegabile", pg.evaluate("document.querySelector('#azPT').innerText").strip().endswith("(Follow-up)") and pg.evaluate("document.querySelectorAll('#azPL .az-pr [data-fprec]').length") >= 1)
    # 8) nel pannello il badge è solo un'etichetta
    pg.evaluate("document.querySelector('#azP').close()"); pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    chk("8 badge nel pannello senza hover", pg.evaluate("document.querySelectorAll('#azP .azt .az-b.hv').length") == 0)
    chk("9 titolo senza etichetta se aperto a mano", not pg.evaluate("document.querySelector('#azPT').innerText").strip().endswith("(Follow-up)"))
    chk("10 nessun errore JS", not ERR)
    print(json.dumps({"ERR": ERR, "checks": OK}, ensure_ascii=False))
    print("TUTTO OK" if all(v for _, v in OK) else "FALLITI: " + str([n for n, v in OK if not v]))
