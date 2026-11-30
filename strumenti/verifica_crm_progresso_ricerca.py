import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema,w=1400):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":w,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(500)
    o={"tema":tema,"larghezza":w}
    rect=lambda s: pg.evaluate("(s)=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),Math.round(r.top),Math.round(r.bottom)]}",s)
    o["rect"]={k:rect(k) for k in (".cerca","#tacche","#navCol")}
    r=o["rect"]; seq=[r[".cerca"],r["#tacche"],r["#navCol"]]
    o["nessuna_sovrapposizione"]=all(seq[i][1]<=seq[i+1][0] for i in range(2)) and r["#navCol"][1]<=w
    o["riga_unica"]=len({x[2] for x in seq})<=2
    o["conta_dentro_cornice"]=pg.evaluate("(()=>{const c=document.querySelector('.cerca').getBoundingClientRect(),n=document.querySelector('#conta').getBoundingClientRect();return n.left>=c.left&&n.right<=c.right})()")
    o["conta_testo"]=pg.inner_text("#conta"); o["conta_non_tagliata"]=pg.evaluate("(()=>{const e=document.querySelector('#conta');return e.scrollWidth<=e.clientWidth})()")
    o["modo_predefinito"]=pg.evaluate("localStorage.getItem('crm_progresso')||'tacche'"); o["tacche"]=pg.locator("button.tick").count()
    on=lambda: pg.evaluate("[...document.querySelectorAll('button.tick')].map((t,i)=>t.classList.contains('on')?i:-1).filter(i=>i>=0)")
    o["tacche_in_vista_all_inizio"]=on()
    pg.screenshot(path=str(OUT/f"progresso_tacche_{tema}.png"))
    pg.click("#navDx"); pg.wait_for_timeout(800); pg.click("#navDx"); pg.wait_for_timeout(800); o["tacche_dopo_2_destra"]=on()
    pg.locator("button.tick").nth(8).click(); pg.wait_for_timeout(900); o["clic_tacca_9"]=on()
    pg.click('#stile'); pg.click('.ctx button:has-text("Frecce")'); pg.wait_for_timeout(300)
    o["nastro_visibile"]=pg.is_visible("#nastro"); o["tacche_nascoste"]=not pg.is_visible("#tacche")
    o["classi_step"]=pg.evaluate("[...document.querySelectorAll('button.step')].map(s=>s.classList.contains('vista')?'V':s.classList.contains('prima')?'P':'.').join('')")
    pg.click("#navInizio"); pg.wait_for_timeout(900); pg.mouse.move(2,2); pg.wait_for_timeout(300)
    o["classi_step_inizio"]=pg.evaluate("[...document.querySelectorAll('button.step')].map(s=>s.classList.contains('vista')?'V':s.classList.contains('prima')?'P':'.').join('')")
    pg.click("#navDx"); pg.wait_for_timeout(800); pg.click("#navDx"); pg.wait_for_timeout(800); pg.mouse.move(2,2); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT/f"progresso_frecce_{tema}.png")); o["contrasto_frecce"]=pg.evaluate(CONTRAST)
    pg.locator("button.step").nth(9).click(); pg.wait_for_timeout(900); o["clic_step_10_sinistra"]=pg.evaluate("(()=>{const b=document.querySelector('.board'),c=document.querySelectorAll('.col')[9];return Math.round(c.getBoundingClientRect().left-b.getBoundingClientRect().left)})()")
    pg.click('#stile'); pg.click('.ctx button:has-text("Nessuno")'); pg.wait_for_timeout(300)
    o["nessuno"]={"nastro":pg.is_visible("#nastro"),"tacche":pg.is_visible("#tacche"),"frecce_nav":pg.is_visible("#navDx")}
    pg.screenshot(path=str(OUT/f"progresso_nessuno_{tema}.png"))
    pg.reload(); pg.wait_for_selector(".board"); o["persiste_nessuno"]=pg.evaluate("localStorage.getItem('crm_progresso')||'tacche'")
    pg.click('#stile'); pg.click('.ctx button:has-text("Tacche")'); pg.mouse.move(2,2); pg.wait_for_timeout(300); o["contrasto_tacche"]=pg.evaluate(CONTRAST)
    pg.fill("#fQ","Milkline"); pg.wait_for_timeout(1300); o["ricerca_conta"]=pg.inner_text("#conta")
    pg.screenshot(path=str(OUT/f"ricerca_barra_{tema}.png"))
    pg.click("#bElenco"); o["elenco_nasconde_nav"]=pg.evaluate("[document.querySelector('#navCol').hidden,document.querySelector('#tacche').hidden,document.querySelector('#nastro').hidden]"); o["elenco_conta"]=pg.inner_text("#conta")
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,"light"),run(p,"dark"),run(p,"light",1200)],ensure_ascii=False,indent=1))
