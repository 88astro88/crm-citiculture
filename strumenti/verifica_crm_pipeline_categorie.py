import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width":1400,"height":900})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://"+root+"/CRM.html?utente=PA"); pg.wait_for_timeout(600)
    pg.click("#bPipeline"); pg.wait_for_timeout(200)
    st = pg.evaluate("JSON.parse(localStorage.getItem('crm_pipe'))")
    d = st["def"]
    R["seed"] = {k: d.get(k,{}).get("cat") for k in ["PIACENZA","SAN LUIGI","POLITECNICO","GENOVA","MILANO"]}
    R["cats"] = st["cats"]
    R["optgroups"] = pg.evaluate("[...document.querySelectorAll('#amb optgroup')].map(o=>o.label)")
    pg.select_option("#amb","__gest"); pg.wait_for_selector("#pipD[open]")
    pg.click("#pipD .pip-r >> nth=0") if pg.query_selector("#pipD .pip-r") else None
    pg.wait_for_timeout(200)
    R["ha_select"] = bool(pg.query_selector("#pnCat")) or "no-editor"
    if pg.query_selector("#catGest"):
        pg.click("#catGest"); pg.wait_for_selector("#catD[open]")
        R["cont"] = pg.inner_text("#catCont")
        pg.fill("[data-ci='0']","Adozioni"); pg.click("#catSalva"); pg.wait_for_timeout(200)
        st = pg.evaluate("JSON.parse(localStorage.getItem('crm_pipe'))")
        R["rinom"] = {k: st["def"].get(k,{}).get("cat") for k in ["PIACENZA","SAN LUIGI","POLITECNICO"]}; R["cats2"] = st["cats"]
        pg.click("#catGest"); pg.wait_for_selector("#catD[open]")
        for i in range(15): 
            if pg.is_enabled("#catAdd"): pg.click("#catAdd"); pg.fill("[data-ci]:last-of-type" if False else f"[data-ci='{pg.locator('[data-ci]').count()-1}']", f"C{i}")
        R["cont15"] = pg.inner_text("#catCont"); R["add_disabled"] = not pg.is_enabled("#catAdd")
    R["ERR"] = ERR
    print(json.dumps(R, ensure_ascii=False, indent=1)); b.close()
