import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B / "verifica"; OUT.mkdir(exist_ok=True)
url = (B / "CRM.html").as_uri() + "?utente=PA"
def run(p, tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850}, color_scheme="dark" if tema=="dark" else "light")
    pg=ctx.new_page(); errs=[]; pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_selector("table.tab"); ev=pg.evaluate; o={"tema":tema}
    aperto=lambda: ev("document.querySelector('#nuovo')?.open ?? [...document.querySelectorAll('dialog')].some(d=>d.open&&d.querySelector('[name=titolo]'))")
    vals=lambda: ev("(()=>{const f=document.querySelector('[name=titolo]').form;return {pip:f.pip.value,stato:f.stato.value,resp:f.resp.value,scad:f.scad.value}})()")
    chiudi=lambda: (pg.keyboard.press("Escape"), pg.wait_for_timeout(300), pg.keyboard.press("Escape") if aperto() else None, pg.wait_for_timeout(200))
    # elenco: nessun effetto
    pg.dblclick("table.tab tbody tr >> nth=0"); pg.wait_for_timeout(300); o["elenco_dbl_scheda_non_nuovo"]=not ev("[...document.querySelectorAll('dialog')].some(d=>d.open&&d.querySelector('[name=titolo]'))"); chiudi()
    # pipeline
    pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(500)
    col=pg.locator(".col").nth(2); st=col.get_attribute("data-s"); b=col.locator(".col-h").bounding_box()
    pg.mouse.dblclick(b["x"]+20,b["y"]+10); pg.wait_for_timeout(300); o["pip_dbl"]=[st,aperto(),vals()]; chiudi()
    cb=col.bounding_box(); pg.mouse.click(cb["x"]+cb["width"]/2, cb["y"]+cb["height"]-10, button="right"); pg.wait_for_selector(".ctx")
    o["pip_menu"]=ev("[...document.querySelectorAll('.ctx button')].map(b=>b.innerText)"); pg.mouse.move(2,2); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/f"nuovo_menu_pipeline_{tema}.png"))
    pg.click(".ctx button"); pg.wait_for_timeout(300); o["pip_menu_apre"]=[aperto(),vals()]; chiudi()
    # tessera: tasto destro = menu del deal (non quello dell'area)
    pg.locator(".card").first.click(button="right"); pg.wait_for_selector(".ctx"); o["tessera_menu_ha_nuovo_area"]=ev("[...document.querySelectorAll('.ctx-title')].some(t=>t.textContent==='Questa area')"); pg.keyboard.press("Escape")
    # calendario
    # bacheca (colonne per responsabile)
    pg.click("#bBacheca"); pg.wait_for_selector(".bac"); pg.wait_for_timeout(400)
    h=pg.locator(".bac-h").nth(1); k=h.get_attribute("data-k"); hb=h.bounding_box()
    pg.mouse.dblclick(hb["x"]+30,hb["y"]+12); pg.wait_for_timeout(300); o["bac_head_dbl"]=[k,aperto(),vals()]; chiudi()
    cell=pg.locator(".cell").nth(1); cb=cell.bounding_box(); pg.mouse.click(cb["x"]+3, max(cb["y"],0)+6, button="right"); pg.wait_for_selector(".ctx")
    o["bac_menu"]=ev("[...document.querySelectorAll('.ctx button')].map(b=>b.innerText)"); pg.mouse.move(2,2); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/f"nuovo_menu_bacheca_{tema}.png"))
    pg.click(".ctx button"); pg.wait_for_timeout(300); o["bac_menu_apre"]=[aperto(),vals()]; chiudi()
    # bacheca per stato-non-ammesso: colonne per origine => nessun precompilato ma il menu c'e' solo se l'area ha valore
    pg.select_option("#g1","origine"); pg.wait_for_timeout(400); c2=pg.locator(".cell").first.bounding_box(); pg.mouse.click(c2["x"]+3,max(c2["y"],0)+6,button="right"); pg.wait_for_timeout(300)
    o["bac_origine_menu"]=ev("[...document.querySelectorAll('.ctx button')].map(b=>b.innerText)"); pg.keyboard.press("Escape")
    # il + e il pulsante principale funzionano ancora
    pg.click("#bBacheca"); pg.keyboard.press("n"); pg.wait_for_timeout(300); o["tasto_n"]=aperto(); chiudi()
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
