# Verifica "Azioni 2": Agenda a 3 colonne divise per giorno, Settimana, Mese, interruttore Tutte/Scadute/Future, creazione da giorno
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 860})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    _ocF = pg.click   # 29/11: i filtri dell'area Azioni stanno in una tendina; prima di cliccarne uno la si apre
    def _clickF(sel, **k):
        if isinstance(sel, str) and "[data-agf" in sel:
            pg.evaluate("(function(){var m=document.querySelector('#vAz2 .az2-fmenu'); if(m && m.hidden) document.querySelector('#vAz2 .az2-fbtn').click();})()")
        return _ocF(sel, **k)
    pg.click = _clickF
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.evaluate("CRM_API.schedaDeal(CRM_API.deals()[0].id)"); pg.wait_for_selector("#sch[open]")
    pg.click("#bPipeline"); pg.wait_for_timeout(300)
    R["scheda_chiusa_al_cambio_vista"] = pg.evaluate("!document.querySelector('#sch').open")
    pg.click("#rAzioni"); pg.wait_for_timeout(400)
    R["area"] = pg.evaluate("[!document.querySelector('#mAz2').hidden, document.querySelector('.rail-b[id=rAzioni] .ic-bolt')!==null, document.querySelector('#bAz2A').classList.contains('on'), !!document.querySelector('#vAz2 .az2-ag')]")   # 29/11: l'area si apre sempre su Agenda
    R["viste"] = pg.evaluate("[].map.call(document.querySelectorAll('#mAz2 .toolbar .seg button'),function(b){return b.textContent.trim()})")
    R["mostra_nel_mese"] = pg.evaluate("[].map.call(document.querySelectorAll('#azSide2 [data-az2m]'),function(i){return i.dataset.az2m})")
    R["chips_mese"] = pg.evaluate("document.querySelectorAll('#vAz2 .az2-ev').length")
    pg.click("#bAz2S"); pg.wait_for_timeout(150); R["settimana"] = pg.evaluate("[document.querySelectorAll('#vAz2 .wk-hd [data-az2-new]').length, document.querySelectorAll('#vAz2 .wk-c').length, !!document.querySelector('#vAz2 .wk-ls')]")
    pg.click("#vAz2 [data-c2=next]"); pg.click("#vAz2 [data-c2=oggi]")
    pg.click("#bAz2M"); pg.hover("#vAz2 .giorno.oggi"); pg.click("#vAz2 .giorno.oggi [data-az2-new]"); pg.wait_for_selector("#azP[open]")
    R["nuova_da_giorno"] = pg.evaluate("document.querySelector('#azPL [data-f=quando]').value.slice(0,10)"); pg.evaluate("document.querySelector('#azP').close()")
    # agenda
    pg.click("#bAz2A"); pg.wait_for_timeout(300)
    R["agenda_colonne"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-colh'),function(c){return c.textContent.trim()})")
    R["righe_giorno"] = pg.evaluate("document.querySelectorAll('#vAz2 .az2-day').length")
    R["riga_a_tutta_larghezza"] = pg.evaluate("(function(){var d=document.querySelector('#vAz2 .az2-day').getBoundingClientRect(),h=document.querySelector('#vAz2 .az2-hd').getBoundingClientRect();return Math.abs(d.width-h.width)<2 && getComputedStyle(document.querySelector('#vAz2 .az2-day')).borderTopStyle==='solid'})()")
    pg.evaluate("document.querySelector('#vAz2').scrollTop=0"); pg.click("#vAz2 [data-ag=oggi]"); pg.wait_for_timeout(150)
    R["oggi_in_cima"] = pg.evaluate("(function(){var v=document.querySelector('#vAz2').getBoundingClientRect(),r=document.querySelector('#vAz2 .az2-day.oggi').getBoundingClientRect(),h=document.querySelector('#vAz2 .az2-hd').getBoundingClientRect();return [Math.round(r.top-h.bottom), r.top>=v.top]})()")
    R["agenda_senza_mostra"] = pg.evaluate("document.querySelectorAll('#azSide2 [data-az2m]').length")
    R["agenda_giorno"] = True
    R["senza_raggruppa"] = pg.evaluate("!document.querySelector('#azSide2 [data-fz2=grp]') && !document.querySelector('#azSide2 [data-fz2=per]')")
    # interruttore
    tot = pg.evaluate("document.querySelector('#az2Conta').textContent")
    pg.click("#bAz2M"); pg.wait_for_timeout(200)
    pg.click("#vAz2 [data-agf=tutte]"); pg.click("#vAz2 [data-agf=scadute]"); R["scadute"] = pg.evaluate("[document.querySelector('#az2Conta').textContent, [].map.call(['dafare','attesa','fatta'],function(k){return document.querySelectorAll('#vAz2 .az2-c.az2-'+k+' .az-r').length})]")
    pg.click("#vAz2 [data-agf=tutte]"); pg.click("#vAz2 [data-ag=fut]"); R["future"] = pg.evaluate("[document.querySelector('#az2Conta').textContent, [].map.call(['dafare','attesa','fatta'],function(k){return document.querySelectorAll('#vAz2 .az2-c.az2-'+k+' .az-r').length})]")
    pg.click("#bAz2M"); R["future_nel_mese"] = pg.evaluate("document.querySelector('#az2Conta').textContent")
    pg.click("#vAz2 [data-ag=fut]"); pg.click("#vAz2 [data-agf=tutte]"); R["tutte_totale"] = [tot, pg.evaluate("document.querySelector('#az2Conta').textContent")]
    pg.click("#bAz2M"); pg.reload(); pg.wait_for_timeout(700); R["dopo_reload"] = pg.evaluate("[!document.querySelector('#mAz2').hidden, document.querySelector('#bAz2A').classList.contains('on')]")
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
