# Verifica: "+ Nuovo" contatto dall'azione -> popup contatto (deal precompilato), azienda esistente o nuova (popup azienda, senza altri annidamenti)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 860})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    did = pg.evaluate("CRM_API.deals().filter(function(d){return d.titolo==='BasicNet'})[0].id")
    pg.evaluate("CRM_AZ.nuova('%s')" % did); pg.wait_for_timeout(300); pg.click("#azAdd")
    pg.click("#azPL [data-ctm=new]"); pg.wait_for_selector("#ncD[open]")
    R["popup"] = pg.evaluate("[document.querySelector('#ncF input:disabled').value, !!document.querySelector('#ncF select[name=az]'), [].map.call(document.querySelectorAll('#ncF select[name=az] option'),function(o){return o.textContent}).slice(0,3), [].slice.call(document.querySelectorAll('#ncF select[name=az] option')).slice(-1)[0].textContent]")
    # errore: vuoto
    pg.click("#ncF button[type=submit]"); R["err_vuoto"] = pg.evaluate("document.querySelector('#ncErr').textContent")
    # nuova azienda
    pg.fill("#ncF [name=nome]", "Mario"); pg.fill("#ncF [name=cognome]", "Provolone"); pg.fill("#ncF [name=ruolo]", "Direttore")
    pg.select_option("#ncF select[name=az]", "__crea"); pg.wait_for_selector("#naD[open]")
    R["popup_azienda"] = pg.evaluate("[].map.call(document.querySelectorAll('#naF input,#naF select'),function(e){return e.name||'(deal)'})")
    pg.click("#naF button[type=submit]"); R["err_az"] = pg.evaluate("document.querySelector('#naErr').textContent")
    pg.fill("#naF [name=nome]", "Provolone Srl"); pg.select_option("#naF [name=tipo]", "Prospect"); pg.click("#naF button[type=submit]"); pg.wait_for_timeout(150)
    R["torna_al_contatto"] = pg.evaluate("[document.querySelector('#naD').open, document.querySelector('#ncD').open, document.querySelector('#ncF select[name=az]').selectedOptions[0].textContent]")
    pg.click("#ncF button[type=submit]"); pg.wait_for_timeout(300)
    R["chiusi"] = pg.evaluate("[document.querySelector('#ncD').open, document.querySelector('#azP').open]")
    R["anagrafica"] = pg.evaluate("(function(){var S=CRM_ANAG.stato();var k='Mario Provolone';return [!!S.ct[k], !!S.az['Provolone Srl'] && S.az['Provolone Srl'].tipo, JSON.stringify(S.leg['Provolone Srl\\u0001'+k])]})()")
    R["deal"] = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(d){return d.id==='%s'})[0];return [d.ct.indexOf('Mario Provolone')>=0, d.az.indexOf('Provolone Srl')>=0]})()" % did)
    R["selezionato_nel_form"] = pg.evaluate("[document.querySelector('#azPL [data-ctm=deal]').classList.contains('on'), [].map.call(document.querySelectorAll('#azCtL input:checked'),function(i){return i.value})]")
    # duplicato
    pg.click("#azPL [data-ctm=new]"); pg.wait_for_selector("#ncD[open]"); pg.fill("#ncF [name=nome]", "Mario"); pg.fill("#ncF [name=cognome]", "Provolone"); pg.click("#ncF button[type=submit]")
    R["duplicato"] = pg.evaluate("document.querySelector('#ncErr').textContent")
    # azienda esistente
    pg.fill("#ncF [name=nome]", "Lucia"); pg.fill("#ncF [name=cognome]", "Bianchi"); pg.click("#ncF button[type=submit]"); pg.wait_for_timeout(300)
    R["esistente"] = pg.evaluate("(function(){var S=CRM_ANAG.stato();return [Object.keys(S.leg).filter(function(k){return k.indexOf('Lucia Bianchi')>0}).length]})()")
    # contatti dell'azienda ora in tab deal con checkbox
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
