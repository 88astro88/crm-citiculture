import sys
from playwright.sync_api import sync_playwright
root=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1500,"height":900})
    pg.goto("file://"+root+"/CRM.html"); pg.wait_for_timeout(800)
    ids=pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati'&&CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,2).map(function(d){return d.id})")
    pg.evaluate("CRM_AZ.nuova(%r)"%ids[0]); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.fill('#azPL [data-f=testo]',"Uscita demo"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#azP').close()")
    pg.click("#rAzioni2"); pg.click("#bAz2A"); pg.click("#vAz2 [data-ag=oggi]")
    pg.wait_for_timeout(500)
    print(pg.evaluate("!!document.querySelector('.az2-filtri')"))
    el=pg.query_selector(".az2-ag") or pg.query_selector("#vAz2")
    pg.screenshot(path=root+"/strumenti/shot/agenda_a.png",clip={"x":0,"y":0,"width":1500,"height":420})
    pg.click("#vAz2 [data-agf=tutte]"); pg.wait_for_timeout(200)
    h=pg.query_selector("#vAz2 .az-b.hv")
    if h: h.hover(); pg.wait_for_timeout(300); pg.screenshot(path=root+"/strumenti/shot/agenda_b.png",clip={"x":0,"y":0,"width":1500,"height":420})
    print([ (e.evaluate("e=>e.className"), e.evaluate("e=>e.getBoundingClientRect().height")) for e in pg.query_selector_all(".az2-colh")])
