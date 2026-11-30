import sys
from playwright.sync_api import sync_playwright
root=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in (1500,1366,1280):
        pg=b.new_page(viewport={"width":w,"height":800}); pg.goto("file://"+root+"/CRM.html"); pg.wait_for_timeout(600)
        pg.click("#rAzioni2"); pg.click("#bAz2A"); pg.wait_for_timeout(400)
        print(w, pg.evaluate("[].map.call(document.querySelectorAll('.az2-ag .az2-f'),function(e){return [e.innerText.replace(/\\n/g,' '),e.scrollWidth>e.clientWidth+1, Math.round(e.getBoundingClientRect().width)]})")); print(w, pg.evaluate("(function(){var h=document.querySelector('.az2-filtri'),f=h.querySelector('.az2-fs');var t=h.querySelector('.az2-tit').getBoundingClientRect(),F=document.querySelector('.az2-colh.az2-fatta').getBoundingClientRect(),H=h.getBoundingClientRect();var fa=document.querySelector('.az2-colh.az2-fatta');return {over:f.getBoundingClientRect().right>H.right-8||f.getBoundingClientRect().left<t.right,titX:t.left-H.left,fatX:fa.firstChild.nodeType==3?(function(){var r=document.createRange();r.selectNodeContents(fa.firstChild);return r.getBoundingClientRect().left-F.left})():0,h:H.height,hf:F.height,pillsW:f.scrollWidth,fw:f.clientWidth}})()"))
        if w==1500 or w==1280: pg.screenshot(path=root+"/strumenti/hdr_%d.png"%w,clip={"x":340,"y":90,"width":1160,"height":140})
