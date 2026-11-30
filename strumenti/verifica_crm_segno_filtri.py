# Verifica (29/11): a menu laterale chiuso il pulsante del menu mostra quanti filtri laterali sono attivi (area Deal e area Azioni)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 800})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA#elenco"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    nf = lambda s: ev("document.querySelector('%s').getAttribute('data-nf')" % s)
    dopo = lambda s: ev("getComputedStyle(document.querySelector('%s'),'::after').content" % s)
    chk("1 Deal: filtri di partenza, nessun segno", nf("#menuToggle") is None)
    ev("document.querySelector('#cres input').click()"); pg.wait_for_timeout(300)
    chk("2 Deal: un filtro Responsabile = 1", nf("#menuToggle") == "1")
    ev("document.querySelector('#csta input') && document.querySelector('#csta input').click()"); pg.wait_for_timeout(300)
    chk("3 Deal: Responsabile e Stato = 2", nf("#menuToggle") == "2")
    chk("4 a menu aperto il numero non si vede", dopo("#menuToggle") in ("none", "normal"))
    pg.keyboard.press("m"); pg.wait_for_timeout(400)
    chk("5 a menu chiuso il numero si vede sul pulsante", dopo("#menuToggle") == '"2"' and "2 filtri attivi" in ev("document.querySelector('#menuToggle').title"))
    pg.keyboard.press("m"); pg.wait_for_timeout(400)   # riapre il menu
    ev("document.querySelector('#azz').click()"); pg.wait_for_timeout(300)
    chk("6 Azzera filtri toglie il segno", nf("#menuToggle") is None)
    pg.click("#rAzioni"); pg.wait_for_timeout(500)
    chk("7 Azioni: filtri di partenza, nessun segno", nf("#menuToggle4") is None)
    ev("(function(){var s=document.querySelector('#azSide2 [data-fz2=dir]'); s.value=s.options[1].value; s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(300)
    chk("8 Azioni: Direzione = 1", nf("#menuToggle4") == "1")
    pg.keyboard.press("m"); pg.wait_for_timeout(400)
    chk("9 Azioni: a menu chiuso il numero si vede", dopo("#menuToggle4") == '"1"')
    pg.keyboard.press("m"); pg.wait_for_timeout(300)
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
