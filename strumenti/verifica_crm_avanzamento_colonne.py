import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); url=(B/"CRM.html").as_uri() + "?utente=PA"
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(600)
    o={"tema":tema}
    on=lambda: pg.evaluate("[...document.querySelectorAll('button.tick')].map((t,i)=>t.classList.contains('on')?i:-1).filter(i=>i>=0)")
    sc=lambda: pg.evaluate("Math.round(document.querySelector('.board').scrollLeft)")
    o["inizio"]=on(); o["scroll0"]=sc()
    first_right=max(o["inizio"])+1
    pg.locator("button.tick").nth(first_right).click(); pg.wait_for_timeout(900)
    o["dopo_prima_destra"]=on(); o["scroll1"]=sc()
    o["avanza_di_uno"]= o["dopo_prima_destra"]==[i+1 for i in o["inizio"]]
    # tacca ancora a destra, di nuovo la prima fuori vista
    nxt=max(on())+1; pg.locator("button.tick").nth(nxt).click(); pg.wait_for_timeout(900)
    o["dopo_seconda_destra"]=on(); o["avanza_di_uno_2"]= o["dopo_seconda_destra"]==[i+1 for i in o["dopo_prima_destra"]]
    # tacca a sinistra: la colonna diventa la prima a sinistra
    t=min(on())-1
    if t>=0:
        pg.locator("button.tick").nth(t).click(); pg.wait_for_timeout(900); o["sinistra_inizia_da"]=min(on())==t
    # tacca già in vista: nessuno scroll
    s0=sc(); pg.locator("button.tick").nth(min(on())+1).click(); pg.wait_for_timeout(600); o["in_vista_nessuno_scroll"]=sc()==s0
    # frecce
    pg.click('#stile'); pg.click('.ctx button:has-text("Frecce")'); pg.wait_for_timeout(300)
    pg.click("#navInizio"); pg.wait_for_timeout(900)
    pos=lambda: pg.evaluate("[...document.querySelectorAll('button.step')].map((s,i)=>s.classList.contains('vista')?i:-1).filter(i=>i>=0)")
    o["step_inizio"]=pos(); st=max(pos())+1
    pg.locator("button.step").nth(st).click(); pg.wait_for_timeout(900)
    o["step_dopo"]=pos(); o["step_avanza_di_uno"]= pos()==[i+1 for i in o["step_inizio"]]
    # ricerca/filtro: prima occorrenza a sinistra
    pg.click('#stile'); pg.click('.ctx button:has-text("Tacche")'); pg.wait_for_timeout(300)
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1))
