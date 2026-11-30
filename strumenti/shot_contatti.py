import sys
from playwright.sync_api import sync_playwright
root=sys.argv[1]; tag=sys.argv[2] if len(sys.argv)>2 else "a"
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1500,"height":900})
    pg.goto("file://"+root+"/CRM.html"); pg.wait_for_timeout(800)
    d=pg.evaluate("CRM_API.deals().filter(function(d){return d.ct.length>=3 && d.pl[0]!=='Non assegnati'}).slice(0,1).map(function(d){return d.id})")
    print(d)
    pg.evaluate("CRM_AZ.nuova(%r)"%d[0]); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.wait_for_timeout(300)
    el=pg.query_selector("#azPL .az-ctw"); el.scroll_into_view_if_needed()
    el.screenshot(path=root+"/strumenti/shot/contatti_%s.png"%tag)
    print(pg.evaluate("document.querySelector('#azCtL').innerText"))
