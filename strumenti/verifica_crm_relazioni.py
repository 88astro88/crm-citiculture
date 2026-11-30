# Verifica: separazione una tantum dei deal multi-pipeline + pulsante "Presente in altri deal" e popup
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 820})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    R["deal_totali"] = pg.evaluate("CRM_API.deals().length")
    R["con_piu_pipeline"] = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl.length>1}).length")
    R["ego"] = pg.evaluate("CRM_API.deals().filter(function(d){return /^ego energy/i.test(d.titolo)}).map(function(d){return d.id+':'+d.pl.join('|')+(d.copia_di?' (copia di '+d.copia_di+')':'')})")
    pg.reload(); pg.wait_for_timeout(800)
    R["dopo_reload"] = pg.evaluate("CRM_API.deals().length")
    did = pg.evaluate("CRM_API.deals().filter(function(d){return /^ego energy/i.test(d.titolo)})[0].id")
    pg.evaluate("CRM_API.schedaDeal('%s')" % did); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
    R["bottone"] = pg.evaluate("(function(){var b=document.querySelector('#sch .rel-btn');return b?[b.querySelector('.rel-t').textContent,b.querySelector('.rel-v').textContent]:null})()")
    if R["bottone"]:
        pg.click("#sch .rel-btn"); pg.wait_for_selector("#relD[open]"); pg.wait_for_timeout(200)
        R["popup_az"] = pg.evaluate("[document.querySelector('#relT').textContent, document.querySelectorAll('#relB .rel-r').length, [].map.call(document.querySelectorAll('#relB .rel-p'),function(x){return x.textContent})]")
        pg.click("#relD [data-relm=ct]"); pg.wait_for_timeout(100)
        R["popup_ct"] = pg.evaluate("[document.querySelectorAll('#relB .rel-r').length, document.querySelector('#relB .hint') && document.querySelector('#relB .hint').textContent]")
        pg.click("#relD [data-relm=az]")
        if R["popup_az"][1]:
            pg.click("#relB .rel-r"); pg.wait_for_timeout(300)
            R["apre_altro"] = pg.evaluate("[!document.querySelector('#relD').open, document.querySelector('#schT .sch-tt').textContent]")
    pg.screenshot(path=__import__("os").path.join(root, "verifica", "rel.png"))
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
