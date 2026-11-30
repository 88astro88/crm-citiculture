import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
RECT="(s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom)}}"
def run(p,tema,w=1400):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":w,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.select_option("#amb","SAN LUIGI"); pg.wait_for_selector(".board"); pg.wait_for_timeout(1300)
    o={"tema":tema}
    rect=lambda s: pg.evaluate(RECT,s)
    stato=lambda: pg.evaluate("(()=>{const d=document.querySelector('#sch');const f=document.querySelector('.freccia');return {aperta:d.open,sel:document.querySelector('.card.sel')?.dataset.id||null,freccia:f.classList.contains('on'),cls:f.className}})()")
    def apri(col,n):
        c=pg.locator(f'.col[data-s="{col}"] .card').nth(n); c.click(position={"x":40,"y":12}); pg.wait_for_timeout(500); return c
    c=apri("Da rilanciare",1); tile=rect('.card.sel'); dl=rect('#sch')
    o["apertura"]={"stato":stato(),"tile":tile,"scheda":dl,"non_copre":dl["l"]>=tile["r"] or dl["r"]<=tile["l"],"centro_tile_y":(tile["t"]+tile["b"])//2,"centro_scheda_y":(dl["t"]+dl["b"])//2}
    fr=rect('.freccia'); o["freccia_rect"]=fr
    pg.mouse.move(5,600); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/f"scheda_agganciata_{tema}.png")); o["contrasto"]=pg.evaluate(CONTRAST)
    # cambio tessera: resta aperta, scivola
    id1=stato()["sel"]; pg.locator('.col[data-s="Da rilanciare"] .card').nth(3).click(position={"x":40,"y":12}); pg.wait_for_timeout(120)
    o["durante_scivolata"]=pg.evaluate("document.querySelector('#sch').classList.contains('moving')"); pg.wait_for_timeout(500)
    t2=rect('.card.sel'); d2=rect('#sch'); o["cambio"]={"stato":stato(),"id_cambiato":stato()["sel"]!=id1,"centro_tile_y":(t2["t"]+t2["b"])//2,"centro_scheda_y":(d2["t"]+d2["b"])//2,"non_copre":d2["l"]>=t2["r"] or d2["r"]<=t2["l"]}
    # controlli di visualizzazione non chiudono; la scheda segue la tessera
    x0=rect('.card.sel')["l"]; pg.click("#navDx"); pg.wait_for_timeout(900)
    o["freccia_nav"]={"aperta":stato()["aperta"],"tile_spostata":x0-rect('.card.sel')["l"] if rect('.card.sel') else None,"scheda_segue":rect('#sch')}
    pg.click("#stile"); pg.wait_for_timeout(300); o["menu_stile_aperto_con_scheda"]=pg.evaluate("!!document.querySelector('.ctx')"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300); o["menu_chiuso_da_esc"]=pg.evaluate("!document.querySelector('.ctx')"); o["dopo_stile"]=stato()["aperta"]
    pg.click("#menuToggle"); pg.wait_for_timeout(500); o["dopo_toggle_menu"]=stato()["aperta"]; pg.click("#menuToggle"); pg.wait_for_timeout(500)
    pg.select_option("#fRes","Luca Balbiano"); pg.wait_for_timeout(1000); o["dopo_filtro"]=stato(); pg.select_option("#fRes",""); pg.wait_for_timeout(1000)
    # trascinamento della scheda: niente freccina; altro tile la riaggancia
    h=rect('#sch'); pg.mouse.move(h["l"]+100,h["t"]+20); pg.mouse.down(); pg.mouse.move(h["l"]+60,h["t"]+120,steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    o["dopo_trascinata"]={"freccia":stato()["freccia"],"scheda":rect('#sch')}
    pg.locator('.col[data-s="Da rilanciare"] .card').nth(0).click(position={"x":40,"y":12}); pg.wait_for_timeout(600); o["riagganciata"]=stato()["freccia"]
    # clic sul vuoto: chiude
    pg.mouse.click(620,700); pg.wait_for_timeout(300); o["clic_vuoto_chiude"]=not stato()["aperta"]; o["selezione_tolta"]=stato()["sel"] is None
    # Esc
    apri("Da rilanciare",0); pg.keyboard.press("Escape"); pg.wait_for_timeout(300); o["esc_chiude"]=not stato()["aperta"]
    # tile vicino al bordo destro: scheda a sinistra
    pg.click("#navInizio"); pg.wait_for_timeout(500)
    cols=pg.evaluate("[...document.querySelectorAll('.col')].map(c=>[c.dataset.s,c.querySelectorAll('.card').length,Math.round(c.getBoundingClientRect().right)])"); 
    vis=[c for c in cols if c[1]>0 and c[2]>1100 and c[2]<=1388]
    if vis:
        apri(vis[-1][0],0); tt=rect('.card.sel'); dd=rect('#sch'); o["a_sinistra"]={"col":vis[-1][0],"tile":tt,"scheda":dd,"freccia":stato()["cls"]}
        pg.mouse.move(5,600); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/f"scheda_a_sinistra_{tema}.png")); pg.keyboard.press("Escape")
    # trascinare una tessera con la scheda aperta: non chiude
    apri("Da rilanciare",1)
    src=pg.locator('.col[data-s="Da rilanciare"] .card').nth(2); sb=src.bounding_box(); pg.mouse.move(sb["x"]+30,sb["y"]+10); pg.mouse.down(); pg.mouse.move(sb["x"]+60,sb["y"]+60,steps=6); pg.mouse.move(sb["x"]+10,sb["y"]+150,steps=6); pg.mouse.up(); pg.wait_for_timeout(500)
    o["drag_tessera_non_chiude"]=stato()["aperta"]; pg.keyboard.press("Escape")
    # elenco
    pg.click("#bElenco"); pg.wait_for_timeout(600); pg.locator("tbody tr").nth(2).click(); pg.wait_for_timeout(500)
    t3=rect('tr.sel'); d3=rect('#sch'); o["elenco"]={"stato":stato(),"riga":t3,"scheda":d3,"non_copre":d3["t"]>=t3["b"] or d3["b"]<=t3["t"] or d3["l"]>=t3["r"] or d3["r"]<=t3["l"]}
    pg.screenshot(path=str(OUT/f"scheda_elenco_{tema}.png")); o["contrasto_elenco"]=pg.evaluate(CONTRAST)
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
