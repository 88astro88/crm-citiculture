import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    ctx.add_init_script("try{localStorage.setItem('tema','%s')}catch(e){}"%tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(500)
    sl=lambda: pg.evaluate("Math.round(document.querySelector('.board').scrollLeft)")
    o={"tema":tema,"inizio_all_apertura":{"sx_disabilitato":pg.is_disabled("#navSx"),"inizio_disabilitato":pg.is_disabled("#navInizio")}}
    lefts=pg.evaluate("(()=>{const b=document.querySelector('.board');return [...b.querySelectorAll('.col')].map(c=>Math.round(c.getBoundingClientRect().left-b.getBoundingClientRect().left+b.scrollLeft))})()")
    pos=[]
    for _ in range(3): pg.click("#navDx"); pg.wait_for_timeout(700); pos.append(sl())
    o["dopo_3_destra"]=pos; o["attese"]=lefts[2:5]; o["ok_attese"]=pos==lefts[2:5]
    pg.screenshot(path=str(OUT/f"navigazione_{tema}.png"))
    pg.click("#navSx"); pg.wait_for_timeout(700); o["dopo_1_sinistra"]=sl()
    pg.click("#navInizio"); pg.wait_for_timeout(900); o["dopo_inizio"]=sl()
    for _ in range(14): 
        if pg.is_disabled("#navDx"): break
        pg.click("#navDx"); pg.wait_for_timeout(500)
    o["a_fine_dx_disabilitato"]=pg.is_disabled("#navDx"); o["fine"]=sl()
    pg.click("#bElenco"); o["nascosto_in_elenco"]=pg.evaluate("document.querySelector('#navCol').hidden")
    pg.click("#bPipeline"); o["visibile_in_pipeline"]=not pg.evaluate("document.querySelector('#navCol').hidden")
    o["contrasto"]=pg.evaluate("""(()=>{const cv=document.createElement('canvas').getContext('2d');const rgb=c=>{cv.fillStyle='#000';cv.fillStyle=c;const h=cv.fillStyle;return h[0]==='#'?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):h.match(/[\\d.]+/g).slice(0,3).map(Number)};
      const L=a=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(a[0])+.7152*f(a[1])+.0722*f(a[2])};
      const el=document.querySelector('#navInizio');const cs=getComputedStyle(el);const a=L(rgb(cs.color)),b=L(rgb(cs.backgroundColor));return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100})()""")
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,"light"),run(p,"dark")],ensure_ascii=False,indent=1))
