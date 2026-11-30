import sys
from playwright.sync_api import sync_playwright
root=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1500,"height":900})
    pg.goto("file://"+root+"/CRM.html"); pg.wait_for_timeout(800)
    pg.click("#rAzioni2")
    for v,bt in (("ag","#bAz2A"),("sett","#bAz2S"),("mese","#bAz2M")):
        pg.click(bt); pg.wait_for_timeout(500)
        pg.screenshot(path=root+"/strumenti/shot/barra_%s.png"%v,clip={"x":0,"y":0,"width":1500,"height":330})
