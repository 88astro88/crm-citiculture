import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT=B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bBacheca"); pg.wait_for_selector(".bac"); pg.wait_for_timeout(400); o={"tema":tema}
    ev=pg.evaluate
    o["g1_opzioni"]=ev("[...document.querySelectorAll('#g1 option')].map(o=>o.value)")
    o["g2_ha_pip"]="pip" in ev("[...document.querySelectorAll('#g2 option')].map(o=>o.value)")
    o["etichette"]=[pg.inner_text("#lg1"),pg.inner_text("#lg2"),ev("document.querySelector('#g2 option').textContent")]
    o["bordo_alto"]=ev("getComputedStyle(document.querySelector('.bac-h')).borderTopWidth")
    pg.select_option("#g1","resp"); pg.wait_for_timeout(300)
    heads=lambda: ev("[...document.querySelectorAll('.bac-h')].map(h=>h.dataset.k)")
    o["prima"]=heads()
    pg.locator('.bac-h').nth(0).drag_to(pg.locator('.bac-h').nth(2), target_position={"x":200,"y":10}); pg.wait_for_timeout(500)
    o["dopo"]=heads(); o["spostata"]=o["dopo"]!=o["prima"] and o["dopo"][2]==o["prima"][0]
    o["toast"]=ev("(document.querySelector('.toast')||{}).innerText||''")
    pg.reload(); pg.wait_for_selector(".bac"); pg.wait_for_timeout(400); o["persiste"]=heads()==o["dopo"]
    pg.screenshot(path=str(OUT/f"bacheca_colonne_{tema}.png")); o["contrasto"]=ev(CONTRAST)
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
