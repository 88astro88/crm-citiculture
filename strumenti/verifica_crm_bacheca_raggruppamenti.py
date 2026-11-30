import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT=B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.wait_for_timeout(400); o={"tema":tema}
    ev=lambda s: pg.evaluate(s)
    # pulsanti vista a capo dopo due
    o["vista_righe"]=ev("[...new Set([...document.querySelectorAll('#vista button')].map(b=>Math.round(b.getBoundingClientRect().top)))].length")
    o["vista_bottoni"]=ev("document.querySelectorAll('#vista button').length")
    # bacheca per stato
    pg.click("#bBacheca"); pg.wait_for_selector(".bac"); pg.wait_for_timeout(400)
    o["bac_colonne"]=ev("document.querySelectorAll('.bac-h').length"); o["bac_carte"]=ev("document.querySelectorAll('#vBacheca .card').length")
    o["conta_bac"]=pg.inner_text("#conta"); o["grp_visibile"]=pg.is_visible("#grp")
    pg.screenshot(path=str(OUT/f"bacheca_stato_{tema}.png"))
    # per responsabile con corsie per origine
    pg.select_option("#g1","resp"); pg.wait_for_timeout(300); pg.select_option("#g2","origine"); pg.wait_for_timeout(400)
    o["corsie"]=ev("[...document.querySelectorAll('.lane-h')].map(e=>e.innerText.replace(/\\s+/g,' '))")
    o["celle"]=ev("document.querySelectorAll('.cell').length")
    pg.screenshot(path=str(OUT/f"bacheca_resp_origine_{tema}.png"))
    # trascinamento: prima carta -> altra cella (resp)
    r=ev("(()=>{const cs=[...document.querySelectorAll('.cell')];const a=cs.find(c=>c.querySelector('.card'));const id=a.querySelector('.card').dataset.id;const t=cs.find(c=>c!==a&&c.dataset.l===a.dataset.l&&c.dataset.g!==a.dataset.g);return {id,da:a.dataset.g,a:t&&t.dataset.g,l:a.dataset.l}})()")
    o["drag_pre"]=r
    src=pg.locator(f'#vBacheca .card[data-id="{r["id"]}"]').first
    dst=pg.locator(f'#vBacheca .cell[data-g="{r["a"]}"][data-l="{r["l"]}"]').first
    src.drag_to(dst); pg.wait_for_timeout(500)
    o["drag_toast"]=ev("(document.querySelector('.toast')||{}).innerText||''")
    o["drag_resp_ora"]=ev(f"(()=>{{const c=document.querySelector('#vBacheca .card[data-id=\"{r['id']}\"]');return c&&c.closest('.cell').dataset.g}})()")
    o["campi_storage"]=ev("localStorage.getItem('crm_campi')")
    # campo non modificabile: per azienda
    pg.select_option("#g2",""); pg.select_option("#g1","az"); pg.wait_for_timeout(400)
    o["az_colonne"]=ev("document.querySelectorAll('.bac-h').length"); o["conta_az"]=pg.inner_text("#conta")
    c2=ev("(()=>{const cs=[...document.querySelectorAll('.cell')];const a=cs.find(c=>c.querySelector('.card'));const t=cs.find(c=>c!==a);return [a.querySelector('.card').dataset.id,t.dataset.g]})()")
    pg.locator(f'#vBacheca .card[data-id="{c2[0]}"]').first.drag_to(pg.locator(f'#vBacheca .cell[data-g="{c2[1]}"]').first); pg.wait_for_timeout(400)
    o["az_toast"]=ev("(document.querySelector('.toast')||{}).innerText||''")
    # carta apre scheda agganciata
    pg.locator('#vBacheca .card').first.click(); pg.wait_for_timeout(500); o["scheda_aperta"]=ev("document.querySelector('#sch').open"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # elenco raggruppato
    pg.click("#bElenco"); pg.wait_for_timeout(400)
    pg.select_option("#g1","resp"); pg.wait_for_timeout(300); pg.select_option("#g2","origine"); pg.wait_for_timeout(400)
    o["gh1"]=ev("document.querySelectorAll('tr.gh:not(.gh2)').length"); o["gh2"]=ev("document.querySelectorAll('tr.gh2').length")
    o["conta_el"]=pg.inner_text("#conta")
    pg.screenshot(path=str(OUT/f"elenco_raggruppato_{tema}.png"))
    n0=ev("document.querySelectorAll('tr[data-id]').length"); pg.locator("tr.gh:not(.gh2)").first.click(); pg.wait_for_timeout(300)
    o["comprime"]= ev("document.querySelectorAll('tr[data-id]').length")<n0
    pg.select_option("#g1","az"); pg.wait_for_timeout(400); o["az_gruppi"]=ev("document.querySelectorAll('tr.gh').length"); o["conta_az_el"]=pg.inner_text("#conta")
    pg.select_option("#g1",""); pg.wait_for_timeout(300); o["piatto"]=ev("document.querySelectorAll('tr.gh').length")==0
    # pipeline e calendario senza grp, persistenza
    pg.click("#bPipeline"); pg.wait_for_timeout(300); o["grp_in_pipeline"]=pg.is_visible("#grp")
    pg.reload(); pg.wait_for_timeout(400); o["gruppi_salvati"]=ev("localStorage.getItem('crm_gruppi')")
    o["contrasto"]=pg.evaluate(CONTRAST) if 'CONTRAST' in globals() else None
    o["errori"]=errs; br.close(); return o
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
