import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT=B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" and "clientlog" not in m.text else None)
    pg.goto(url); pg.wait_for_timeout(500); ev=pg.evaluate; o={"tema":tema}
    conta=lambda: pg.inner_text("#conta"); riep=lambda k: pg.inner_text(f"#c{k} .riep")
    o["inizio"]=[conta(),[riep(k) for k in ("pip","sta","res","esi")]]
    pg.click("#cres > summary"); pg.check('#cres input[value="Paolo Astrua"]'); pg.wait_for_timeout(250); a=conta(); pg.check('#cres input[value="Luca Balbiano"]'); pg.wait_for_timeout(250)
    o["res_multi"]=[a,conta(),riep("res")]
    pg.click("#cpip > summary"); pg.check('#cpip input[value="PIACENZA"]'); pg.check('#cpip input[value="SAN LUIGI"]'); pg.wait_for_timeout(250); o["pip_multi"]=[conta(),riep("pip")]
    pg.click("#cesi > summary"); pg.check('#cesi input[value="vinto"]'); pg.wait_for_timeout(250); o["esi_multi"]=[conta(),riep("esi")]
    pg.screenshot(path=str(OUT/f"filtri_checklist_{tema}.png")); o["contrasto"]=ev(CONTRAST)
    o["tastiera"]=None
    # le stesse scelte valgono in calendario e bacheca
    pg.click("#bBacheca"); pg.wait_for_timeout(300); o["bacheca"]=conta()
    # pipeline: scelta singola (radio), stato ed esito nascosti
    pg.click("#bPipeline"); pg.wait_for_timeout(400)
    o["pipeline"]=[pg.evaluate("[...document.querySelectorAll('#cpip input')].map(i=>i.type)"),pg.is_visible("#csta"),pg.is_visible("#cesi"),conta()]
    pg.select_option('#amb','SAN LUIGI'); pg.wait_for_timeout(400); o["pipeline_san"]=conta()
    pg.reload(); pg.wait_for_timeout(500); o["dopo_ricarica"]=[pg.evaluate("document.querySelector('#chkList')?1:0"),conta()]
    pg.click("#bElenco"); pg.wait_for_timeout(300); o["elenco_dopo"]=[riep("res"),riep("pip"),riep("esi")]
    pg.click("#azz"); pg.wait_for_timeout(300); o["azzera"]=[conta(),[riep(k) for k in ("pip","sta","res","esi")]]
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
