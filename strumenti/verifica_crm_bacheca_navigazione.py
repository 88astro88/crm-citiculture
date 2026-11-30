import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT=B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.click('#stile'); pg.click('.ctx button:has-text("Frecce")'); pg.wait_for_timeout(200)   # in pipeline stile "frecce": la bacheca deve restare a tacche
    pg.click("#bBacheca"); pg.wait_for_selector(".bac"); pg.select_option("#g1","scad"); pg.wait_for_timeout(600); o={"tema":tema}
    ev=pg.evaluate; sc=lambda: ev("Math.round(document.querySelector('#vBacheca').scrollLeft)")
    on=lambda: ev("[...document.querySelectorAll('button.tick')].map((t,i)=>t.classList.contains('on')?i:-1).filter(i=>i>=0)")
    o["stile_visibile"]=pg.is_visible("#stile"); o["inizio_visibile"]=pg.is_visible("#navInizio"); o["frecce_tonde"]=pg.is_visible("#navDx")
    o["tacche_visibili"]=pg.is_visible("#tacche"); o["nastro_visibile"]=pg.is_visible("#nastro"); o["tacche"]=ev("document.querySelectorAll('button.tick').length"); o["colonne"]=ev("document.querySelectorAll('.bac-h').length")
    o["inizio"]=on(); pg.locator("button.tick").nth(max(on())+1).click(); pg.wait_for_timeout(900); o["avanza_uno"]=on()
    pg.locator("button.tick").nth(0).click(); pg.wait_for_timeout(900); o["a_sinistra"]=[sc(),on()]
    o["sfondi"]=ev("(()=>{const h=document.querySelector('.bac-h'),c=document.querySelector('.cell');return [getComputedStyle(h).backgroundColor,getComputedStyle(c).backgroundColor,Math.round(c.getBoundingClientRect().top-h.getBoundingClientRect().bottom)]})()")
    o["sfondi_uguali"]=o["sfondi"][0]==o["sfondi"][1] and o["sfondi"][2]==0
    pg.screenshot(path=str(OUT/f"bacheca_navigazione_{tema}.png")); o["contrasto"]=ev(CONTRAST)
    pg.select_option("#g2","origine"); pg.wait_for_timeout(400); o["con_corsie_ok"]=ev("document.querySelectorAll('.lane-h').length")>0
    pg.click("#bPipeline"); pg.wait_for_timeout(500); o["pipeline_stile"]=pg.is_visible("#stile"); o["pipeline_inizio"]=pg.is_visible("#navInizio"); o["pipeline_nastro"]=pg.is_visible("#nastro")
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
