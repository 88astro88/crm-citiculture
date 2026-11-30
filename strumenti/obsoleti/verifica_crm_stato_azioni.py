# Verifica: ogni azione (note comprese) ha Fatta / Non fatta; default Fatta, tranne le date future (Da fare)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 820})
    _c0 = pg.click   # il default di una nuova azione è «da fare»: salvando dal modulo con «COMPLETATA» si conferma l'avviso «già fatta?»
    def _cf(sel, **k):
        r = _c0(sel, **k)
        if sel == "#azSalva":
            pg.wait_for_timeout(250); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); var r=document.querySelector('#azRetro'); if(b && r && !r.hidden) b.click();})()")
        return r
    pg.click = _cf

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    did = pg.evaluate("CRM_API.deals().filter(function(d){return d.titolo==='BasicNet'})[0].id")
    pg.evaluate("CRM_AZ.nuova('%s')" % did); pg.wait_for_timeout(300); pg.click("#azAdd")
    pg.click("#azTB"); pg.click("#azTL2 [data-tv=nota]")
    R["nota_default_ora"] = pg.input_value("#azPL [data-f=esec]")
    pg.fill("#azPL [data-f=quando]", "2030-01-10T10:00"); pg.dispatch_event("#azPL [data-f=quando]", "input")
    R["nota_futura"] = pg.input_value("#azPL [data-f=esec]")
    pg.fill("#azPL [data-f=quando]", "2026-11-25T09:00"); pg.dispatch_event("#azPL [data-f=quando]", "input")
    R["torna_fatta"] = pg.input_value("#azPL [data-f=esec]")
    pg.fill("#azPL [data-f=testo]", "prova nota"); pg.click('#azPL [data-esb=pianificata]'); pg.click("#azSalva"); pg.wait_for_timeout(200)
    R["salvata_da_fare"] = pg.evaluate("CRM_AZ.perDeal('%s').filter(function(a){return a.testo==='prova nota'}).map(function(a){return CRM_AZ.fase(a)})" % did)
    R["btn_fatta_su_da_fare"] = pg.evaluate("!!document.querySelector('#azPR [data-az-act=fatta]')")
    pg.click("#azPR .az-r.da_confermare [data-az-act=fatta]"); pg.wait_for_timeout(200)
    R["dopo_fatta"] = pg.evaluate("CRM_AZ.perDeal('%s').filter(function(a){return a.testo==='prova nota'}).map(function(a){return [CRM_AZ.fase(a),a.quando]})" % did)
    R["btn_da_fare_su_fatta"] = pg.evaluate("!!document.querySelector('#azPR .az-r.fatta [data-az-act=ripristina]')")
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
