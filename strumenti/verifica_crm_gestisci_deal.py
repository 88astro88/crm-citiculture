# Verifica: blocco «Gestisci deal» nel pannello azione (nome · stato · pipeline; Vinta / Persa / Standby che agiscono sull'intero deal)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 1000})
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
    did = pg.evaluate("document.querySelector('#vAz2 .az-r:not(.virt):has(.az-b.sf)').dataset.deal")
    pg.click("#vAz2 .az-r:not(.virt):has(.az-b.sf)"); pg.wait_for_timeout(400)
    pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
    pg.click("[data-vm=m]"); pg.wait_for_timeout(300)
    chk("1 blocco presente", pg.evaluate("!!document.querySelector('#azDbx')"))
    t = pg.evaluate("document.querySelector('#azDbx').innerText.replace(/\\s+/g,' ')"); R["testo"] = t
    chk("2 «Stato del deal» + Aperta + quattro voci", t.startswith("Stato del deal") and "Aperto" in t and pg.evaluate("[].map.call(document.querySelectorAll('#azDbx [data-dbx] span'),function(x){return x.innerText}).join()") == "Aperto,Standby,Vinto,Perso")
    chk("3 il blocco sta in cima al pannello, accanto a Da fare/Fatta, anche in sola visualizzazione", pg.evaluate("!!document.querySelector('#azP .azt-top1 #azDbx')"))
    # Standby
    pg.click("#azDbx [data-dbxm]"); pg.wait_for_timeout(100); pg.click("#azDbx [data-dbx=stb]"); pg.wait_for_timeout(300); pg.fill("#avM", "Prova standby"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("4 standby: tendina su «Standby»", pg.evaluate("CRM_API.standby(%s)" % json.dumps(did)) and pg.evaluate("document.querySelector('#azDbx .dbx-lab').innerText") == "Standby")
    pg.click("#azDbx [data-dbxm]"); pg.wait_for_timeout(100); pg.click("#azDbx [data-dbx=stb]"); pg.wait_for_timeout(300); pg.fill("#avM", "Riprendiamo"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("5 standby tolto: torna «Aperta»", pg.evaluate("CRM_API.standby(%s)" % json.dumps(did)) is None and "Aperto" in pg.evaluate("document.querySelector('#azDbx').innerText"))
    # Persa
    pg.click("#azDbx [data-dbxm]"); pg.wait_for_timeout(100); pg.click("#azDbx [data-dbx=perso]"); pg.wait_for_timeout(400)
    chk("6 Persa: si apre la finestra di chiusura (fail)", pg.evaluate("document.querySelector('#chiuD').open && document.querySelector('#chiuT').innerText.indexOf('perso')>=0"))
    pg.fill("#chiuF [name=motivo]", "Prova fail"); pg.click("#chiuOk"); pg.wait_for_timeout(500)
    chk("7 dopo il fail: tendina su «Persa», Standby/Vinta/Persa disattivate e Aperta (riapri) attiva", pg.evaluate("document.querySelector('#azDbx .dbx-lab').innerText") == "Perso" and pg.evaluate("['stb','vinto','perso'].every(function(k){return document.querySelector('#azDbx [data-dbx='+k+']').disabled}) && !document.querySelector('#azDbx [data-dbx=aperta]').disabled"))
    b.close()
print(json.dumps({"ERR": ERR, "R": R}, ensure_ascii=False))
print("FALLITI: %s" % [n for n, v in OK if not v]); print(OK)
