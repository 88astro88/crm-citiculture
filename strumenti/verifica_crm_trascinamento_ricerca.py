import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B / "verifica"; url = (B / "CRM.html").as_uri() + "?utente=PA"
# (il file temporaneo con le funzioni di appoggio è andato perso: le prove che servivano si ricostruiscono qui sotto, se mancano)
def run(p, tema):
    br = p.chromium.launch(); ctx = br.new_context(viewport={"width":1400,"height":850}, color_scheme=tema)
    pg = ctx.new_page(); errs=[]
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(500)
    out={"tema":tema}
    cols = pg.evaluate("[...document.querySelectorAll('.col')].map(c=>[c.dataset.s,[...c.querySelectorAll('.card')].map(x=>x.dataset.id)])")
    tri = [c for c in cols if c[0]=="Triage in corso"][0][1]; print("triage", tri)
    # trascina la prima tessera di "Connessione accettata" tra la 2a e la 3a di "Triage in corso"
    src = pg.locator('.col[data-s="Connessione accettata"] .card').first; sid = src.get_attribute("data-id")
    t2 = pg.locator('.col[data-s="Triage in corso"] .card').nth(1).bounding_box(); t3 = pg.locator('.col[data-s="Triage in corso"] .card').nth(2).bounding_box()
    y = (t2["y"]+t2["height"]+t3["y"])/2; x = t2["x"]+60; sb = src.bounding_box()
    pg.mouse.move(sb["x"]+20, sb["y"]+10); pg.mouse.down(); pg.mouse.move(sb["x"]+100, sb["y"]+10, steps=5); pg.mouse.move(x, y, steps=12)
    pg.wait_for_timeout(200)
    linea = pg.evaluate("(()=>{const l=document.querySelector('.drop-line');if(!l)return null;const r=l.getBoundingClientRect();return {top:r.top,h:r.height,col:l.closest('.col').dataset.s}})()")
    out["linea_durante"] = linea; out["linea_tra_t2_t3"] = bool(linea) and t2["y"]+t2["height"] <= linea["top"]+linea["h"]/2 <= t3["y"]
    pg.screenshot(path=str(OUT/f"drag_linea_{tema}.png"))
    pg.mouse.up(); pg.wait_for_selector(".toast.show"); pg.wait_for_timeout(300)
    nuovo = pg.evaluate("[...document.querySelectorAll('.col[data-s=\"Triage in corso\"] .card')].map(x=>x.dataset.id)")
    out["ordine_atteso"] = nuovo == [tri[0],tri[1],sid]+tri[2:]; out["linea_sparita"] = pg.evaluate("!document.querySelector('.drop-line')")
    pg.reload(); pg.wait_for_selector(".board")
    persiste = pg.evaluate("[...document.querySelectorAll('.col[data-s=\"Triage in corso\"] .card')].map(x=>x.dataset.id)")
    out["ordine_persiste"] = persiste == nuovo
    pg.keyboard.press("Control+z"); pg.wait_for_timeout(200)
    # (dopo il reload non c'e' piu' l'avviso: ripristino con "Azzera spostamenti")
    pg.click("#azzMod") if pg.is_visible("#azzMod") else None; pg.wait_for_timeout(300)
    # riordino nella stessa colonna: l'avviso dice "riordinato"
    first = pg.locator('.col[data-s="Triage in corso"] .card').first; fb = first.bounding_box(); last = pg.locator('.col[data-s="Triage in corso"] .card').last.bounding_box()
    pg.mouse.move(fb["x"]+20, fb["y"]+10); pg.mouse.down(); pg.mouse.move(fb["x"]+60, fb["y"]+40, steps=4); pg.mouse.move(last["x"]+60, last["y"]+last["height"]+6, steps=10); pg.mouse.up()
    pg.wait_for_selector(".toast.show"); out["riordino_avviso"] = pg.inner_text(".toast")[:60]
    pg.keyboard.press("Control+z"); pg.wait_for_timeout(300)
    out["riordino_annullato"] = pg.evaluate("[...document.querySelectorAll('.col[data-s=\"Triage in corso\"] .card')].map(x=>x.dataset.id)") == tri
    pg.click("#azzMod") if pg.is_visible("#azzMod") else None
    # ricerca con ambito + scorrimento
    def prima_col(q, scope):
        pg.select_option("#fScope", scope); pg.fill("#fQ", q); pg.wait_for_timeout(1200)
        return pg.evaluate("""(()=>{const b=document.querySelector('.board');const c=[...b.querySelectorAll('.col')].find(c=>c.querySelector('.card'));
          if(!c)return null;return {col:c.dataset.s,sinistra:Math.round(c.getBoundingClientRect().left-b.getBoundingClientRect().left),pip:document.querySelector('#cpip input:checked').value,n:document.querySelectorAll('.card').length}})()""")
    out["deal_Milkline"] = prima_col("Milkline","deal"); pg.screenshot(path=str(OUT/f"ricerca_scorrimento_{tema}.png"))
    out["azienda_Raja"] = prima_col("rajapack","azienda")
    out["contatto_Ferrari"] = prima_col("ferrari","contatto")
    out["senza_pipeline"] = pg.evaluate("![...document.querySelectorAll('#fScope option')].some(o=>o.value==='pipeline') && [...document.querySelectorAll('#fScope option')].map(o=>o.value).join()==='tutto,deal,azienda,contatto,etichetta'")   # 29/11: «Cerca per» senza Pipeline
    out["etichetta_poli"] = prima_col("politecnico","etichetta")
    out["tutto_linkedin"] = prima_col("linkedin","tutto")
    pg.fill("#fQ",""); pg.wait_for_timeout(300)
    out["errori"] = errs; br.close(); return out
with sync_playwright() as p:
    print(json.dumps([run(p,"light"),run(p,"dark")],ensure_ascii=False,indent=1))
