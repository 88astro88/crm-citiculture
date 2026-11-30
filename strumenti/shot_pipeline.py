import sys
from playwright.sync_api import sync_playwright
root = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1700, "height": 500})
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    pg.click("#bPipeline"); pg.select_option("#amb", "PIACENZA"); pg.wait_for_timeout(400)
    pg.evaluate("document.documentElement.setAttribute('data-theme','light')")
    for nome, x in [("inizio", 0), ("fine", 99999)]:
        pg.evaluate("document.querySelector('.board').scrollLeft=%d" % x); pg.wait_for_timeout(300)
        pg.screenshot(path=root + "/strumenti/shot/pipe_%s.png" % nome, clip={"x": 330, "y": 40, "width": 1370, "height": 140})
