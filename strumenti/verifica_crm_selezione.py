import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.select_option("#amb","SAN LUIGI"); pg.wait_for_timeout(1000)
    o={"tema":tema}
    # filtro: Luca Balbiano su SAN LUIGI
    pg.select_option("#fRes","Luca Balbiano"); pg.wait_for_timeout(1200)
    o["luca"]=pg.evaluate("(()=>{const b=document.querySelector('.board'),br=b.getBoundingClientRect();const c=[...b.querySelectorAll('.col')].find(c=>c.querySelector('.card'));return [c.dataset.s,Math.round(c.getBoundingClientRect().left-br.left),b.scrollLeft]})()")
    pg.select_option("#fRes",""); pg.wait_for_timeout(1200)
    o["tutti"]=pg.evaluate("document.querySelector('.board').scrollLeft")
    # selezione
    card=pg.locator('.col[data-s="Da rilanciare"] .card').nth(1); card.click(position={"x":40,"y":12}); pg.wait_for_timeout(600)
    o["sel"]=pg.evaluate("(()=>{const s=[...document.querySelectorAll('.sel')];return {n:s.length,id:s.find(x=>x.matches('.card'))?.dataset.id,aperto:document.querySelector('#sch').open,bg:getComputedStyle(s.find(x=>x.matches('.card'))).backgroundColor,altra:getComputedStyle(document.querySelector('.card:not(.sel)')).backgroundColor}})()")
    pg.evaluate("(()=>{const d=document.querySelector('#sch');d.style.visibility='hidden'})()"); pg.mouse.move(5,400); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT/f"deal_selezionato_{tema}.png")); o["contrasto"]=pg.evaluate(CONTRAST); pg.evaluate("document.querySelector('#sch').style.visibility=''")
    # cambia selezione: un altro deal
    pg.locator('.col[data-s="Da rilanciare"] .card').nth(2).click(position={"x":40,"y":12}); pg.wait_for_timeout(400); o["dopo_altro"]=pg.evaluate("document.querySelectorAll('.sel').length")
    # sposta (ridisegna) con la scheda aperta: resta evidenziato
    pg.select_option('select[data-pip]',"Interessato"); pg.wait_for_timeout(600); o["dopo_spostamento"]=pg.evaluate("[document.querySelectorAll('.sel').length, document.querySelector('.card.sel')?.closest('.col')?.dataset.s]")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400); o["dopo_chiusura"]=pg.evaluate("document.querySelectorAll('.sel').length")
    # elenco
    pg.click("#bElenco"); pg.wait_for_timeout(500); pg.locator("tbody tr").nth(1).click(); pg.wait_for_timeout(500)
    o["elenco_sel"]=pg.evaluate("document.querySelectorAll('tr.sel').length"); pg.mouse.move(5,500); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT/f"elenco_selezionato_{tema}.png")); o["contrasto_elenco"]=pg.evaluate(CONTRAST)
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
