# Prova: con molte colonne (bacheca per azienda/contatto) le tacche diventano una barra; la ricerca non viene schiacciata.
# Uso: python verifica_crm_bacheca_scrub.py <cartella CRM>
import pathlib
from playwright.sync_api import sync_playwright
import sys
p=(pathlib.Path(sys.argv[1])/"CRM.html").resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(); err=[]
    for w in (1400,1200):
        pg=b.new_page(viewport={"width":w,"height":700}); pg.on("pageerror",lambda e:err.append(str(e))); pg.on("console",lambda m: m.type=="error" and err.append(m.text))
        pg.goto(p.as_uri() + "?utente=PA"); pg.click("#bBacheca"); pg.wait_for_selector(".bac-h"); pg.wait_for_timeout(500)
        opts=pg.eval_on_selector_all("#g1 option","e=>e.map(x=>x.value+'|'+x.textContent)"); 
        if w==1400: print(opts)
        for campo in ("az","ct","pl",None):
            if campo is None: break
            try: pg.select_option("#g1",campo); pg.wait_for_timeout(900)
            except Exception as e: print("no",campo); continue
            r=pg.evaluate("(()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const c=q('.cerca'),t=q('#tacche'),n=q('#navCol');return {cerca:[Math.round(c.left),Math.round(c.right)],tacche:[Math.round(t.left),Math.round(t.right)],nav:[Math.round(n.left),Math.round(n.right)],compatto:document.querySelector('#tacche').classList.contains('compatto'),txt:(document.querySelector('.scrub-t')||{}).textContent,ticks:document.querySelectorAll('button.tick').length,riga:Math.round(c.top)==Math.round(n.top)}})()")
            print(w,campo,r)
        pg.select_option("#g1","az"); pg.wait_for_timeout(900)
        pg.mouse.click(0,0); box=pg.eval_on_selector(".scrub","e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]}")
        pg.mouse.click(box[0]+box[2]*0.5,box[1]+box[3]/2); pg.wait_for_timeout(700); print("dopo clic a metà:",pg.inner_text(".scrub-t") if w==1400 else pg.evaluate("document.querySelector('.scrub-th').style.left"))
        pg.screenshot(path=f"verifica/bacheca_scrub_{w}.png",clip={"x":280,"y":0,"width":w-280,"height":110})
    print("ERR",err)
