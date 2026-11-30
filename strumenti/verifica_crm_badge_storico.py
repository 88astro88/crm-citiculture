# Verifica: nello storico del pannello (deal / task) i badge «in debito» sono fissi: niente hover (.hv) né testo alternativo; in Agenda restano con hover
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    ids = pg.evaluate("CRM_API.deals().map(function(d){return d.id})")
    tot = 0; hv = 0
    for i in ids[:60]:
        pg.evaluate("CRM_AZ.nuova(%s)" % json.dumps(i)); pg.wait_for_selector("#azP[open]")
        pg.evaluate("(function(){var s=document.querySelector('#azSto'); if(s && s.getAttribute('aria-expanded')==='false') s.click();})()")
        r = pg.evaluate("(function(){var t=0,h=0; [].forEach.call(document.querySelectorAll('#azPR .az-b'),function(x){ if(/ritardo|follow|risposta/i.test(x.innerText)){t++; if(x.classList.contains('hv')) h++;} }); return [t,h];})()")
        tot += r[0]; hv += r[1]
        pg.evaluate("document.querySelector('#azP').close()")
    chk("1 nello storico ci sono badge in debito (campione)", tot > 0)
    chk("2 nessuno con hover", hv == 0)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    chk("3 in Agenda i badge hanno ancora l'hover", pg.evaluate("document.querySelectorAll('#vAz2 .az-b.hv').length") > 0)
    b.close()
print(json.dumps({"ERR": ERR}))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []"); print(OK)
