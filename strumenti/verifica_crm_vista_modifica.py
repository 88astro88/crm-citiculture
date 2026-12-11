# Verifica: un'azione esistente si apre in sola visualizzazione (occhio); la matita abilita la modifica; l'azione aperta è evidenziata nello storico
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800); J = json.dumps
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.fill('#azPL [data-f=testo]', "Nota originale"); pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); var q=document.querySelector('#azPL [data-f=quando]'); if(c && !c.checked && q && q.value && new Date(q.value)<=new Date()){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()"); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); if(b && !document.querySelector('#azRetro').hidden) b.click();})()"); pg.wait_for_timeout(300)
    ida = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.testo==='Nota originale'})[0].id" % J(d))
    pg.click('#azP .az-r[data-azr="%s"] .az-top' % ida); pg.wait_for_timeout(300)
    chk("si apre in visualizzazione", pg.evaluate("document.querySelector('#azP [data-vm=v]').classList.contains('on') && (document.querySelector('#azPL').classList.contains('az-ro') || document.querySelector('#azP').classList.contains('azp-b'))"))
    chk("campi e pulsanti non utilizzabili", pg.evaluate("(document.querySelector('#azPL .az-f').inert && document.querySelector('#azPL .buttons').inert) || getComputedStyle(document.querySelector('#azPE')).display==='none'"))
    chk("azione evidenziata nello storico", pg.evaluate("document.querySelector('#azP .az-r.sel, #azP .az-r.azt')&&document.querySelector('#azP .az-r.sel, #azP .az-r.azt').dataset.azr")==ida)
    pg.click('#azP [data-vm=m]'); pg.wait_for_timeout(200)
    chk("la matita abilita la modifica", pg.evaluate("!document.querySelector('#azPL .az-f').inert && document.querySelector('#azP [data-vm=m]').classList.contains('on')"))
    pg.fill('#azPL [data-f=testo]', "Nota modificata"); pg.click("#azSalva2"); pg.wait_for_timeout(400)
    chk("salvataggio in modifica", pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.id===%s})[0].testo" % (J(d), J(ida))) == "Nota modificata")
    pg.click('#azP .az-r[data-azr="%s"] .az-top' % ida); pg.wait_for_timeout(300)
    pg.screenshot(path=__import__("os").path.join(root, "verifica", "vm.png"), clip=pg.locator("#azP").bounding_box())
    R["ERR"] = ERR; R["checks"] = OK; print(json.dumps(R, ensure_ascii=False)); print("FALLITI:", [n for n, v in OK if not v])
