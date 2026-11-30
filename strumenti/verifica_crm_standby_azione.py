# Verifica: standby dell'intero deal dal modifica-task (motivo obbligatorio sia per metterlo sia per toglierlo, nota «Revisione»)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 1000})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    _ocF = pg.click   # 29/11: i filtri dell'area Azioni stanno in una tendina; prima di cliccarne uno la si apre
    def _clickF(sel, **k):
        if isinstance(sel, str) and "[data-agf" in sel:
            pg.evaluate("(function(){var m=document.querySelector('#vAz2 .az2-fmenu'); if(m && m.hidden) document.querySelector('#vAz2 .az2-fbtn').click();})()")
        return _ocF(sel, **k)
    pg.click = _clickF
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(700)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(400)
    pg.click("#vAz2 [data-agf=seguito]"); pg.wait_for_timeout(200)
    n0 = pg.evaluate("document.querySelectorAll('#vAz2 .az-r:not(.virt):has(.az-b.sf)').length"); did = pg.evaluate("document.querySelector('#vAz2 .az-r:not(.virt):has(.az-b.sf)').dataset.deal")
    pg.click("#vAz2 .az-r:not(.virt):has(.az-b.sf)"); pg.wait_for_timeout(400); pg.click("[data-vm=m]"); pg.wait_for_timeout(300)
    R["bottone_visibile"] = pg.evaluate("[!!document.querySelector('#azDbx [data-dbx=stb]'), document.querySelector('#azDbx [data-dbx=stb]').innerText]")
    pg.click("#azDbx [data-dbxm]"); pg.wait_for_timeout(100); pg.click("#azDbx [data-dbx=stb]"); pg.wait_for_timeout(300)
    R["popup_motivo"] = pg.evaluate("[document.querySelector('#avD').open, document.querySelector('#avSi').disabled]")
    pg.fill("#avM", "Il cliente è in ferie fino a gennaio"); pg.click("#avSi"); pg.wait_for_timeout(400)
    R["standby_attivo"] = pg.evaluate("(id)=>CRM_API.standby(id)", did)
    R["bottone_ora"] = pg.evaluate("document.querySelector('#azDbx [data-dbx=stb]').innerText")
    R["titolo_standby"] = pg.evaluate("!!document.querySelector('#azPT .stb-b')")
    R["nota_creata"] = pg.evaluate("(id)=>{var l=(JSON.parse(localStorage.getItem('crm_azioni')||'{}').nuove)||[];return l.filter(function(a){return a.deal===id&&a.tipo==='forz'}).map(function(a){return [a.oggetto,a.mod,a.testo]})}", did)
    R["fuori_da_senza_followup"] = pg.evaluate("document.querySelectorAll('#vAz2 .az-r:not(.virt):has(.az-b.sf)').length") == n0 - 1
    pg.click("#azDbx [data-dbxm]"); pg.wait_for_timeout(100); pg.click("#azDbx [data-dbx=stb]"); pg.wait_for_timeout(300); pg.fill("#avM", "È tornato, riprendiamo"); pg.click("#avSi"); pg.wait_for_timeout(400)
    R["standby_tolto"] = pg.evaluate("(id)=>CRM_API.standby(id)", did)
    R["bottone_dopo"] = pg.evaluate("document.querySelector('#azDbx [data-dbx=stb]').innerText")
    R["nota_tolto"] = pg.evaluate("(id)=>{var l=(JSON.parse(localStorage.getItem('crm_azioni')||'{}').nuove)||[];return l.filter(function(a){return a.deal===id&&a.tipo==='forz'}).map(function(a){return [a.oggetto,a.mod,a.testo]})}", did)
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False, indent=1))
