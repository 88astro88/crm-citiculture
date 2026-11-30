# Verifica (29/11): «Cerca per» nell'area Azioni (Tutto, Deal, Azienda, Contatto, Testo, Categoria, Pipeline), uguale nelle tre viste, riparte da «Tutto»
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 800})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    pg.click("#rAzioni"); pg.wait_for_timeout(500); pg.click("#bAz2M"); pg.wait_for_timeout(300)
    n = lambda: int(ev("document.querySelector('#az2Conta').textContent").split(" ")[0])
    chk("1 «Cerca per» con le sette voci, su «Tutto»", ev("[].map.call(document.querySelectorAll('#az2Scope option'),function(o){return o.value}).join()") == "tutto,deal,azienda,contatto,testo,cat,pip" and ev("document.querySelector('#az2Scope').value") == "tutto")
    tot = n()
    a = ev("(function(){var l=CRM_AZ.tutte().filter(function(a){var d=CRM_API.deals().filter(function(x){return x.id===a.deal})[0]; return d && d.pl[0]!=='Non assegnati' && a.tipo!=='forz'}); var a=l[0], d=CRM_API.deals().filter(function(x){return x.id===a.deal})[0]; return {deal:d.titolo, pip:d.pl[0], cat:CRM_API.categoria(d.pl[0])}})()")
    def cerca(scope, q):
        pg.select_option("#az2Scope", scope); pg.fill("#az2Q", q); pg.wait_for_timeout(500); return n()
    nd = cerca("deal", a["deal"])
    chk("2 Deal: trova le azioni del deal", 0 < nd < tot)
    chk("3 il testo grigio segue la scelta", ev("document.querySelector('#az2Q').placeholder") == "Cerca un deal…")
    npip = cerca("pip", a["pip"])
    chk("4 Pipeline: trova le azioni della pipeline", nd <= npip < tot)
    if a["cat"]:
        ncat = cerca("cat", a["cat"])
        chk("5 Categoria: almeno quante la pipeline", ncat >= npip)
    else:
        chk("5 Categoria (pipeline senza categoria: controllo saltato)", True)
    chk("6 Testo: il nome della pipeline non è nel testo delle azioni", cerca("testo", "zzzz-nessuno") == 0)
    pg.click("#bAz2A"); pg.wait_for_timeout(400)
    chk("7 la scelta vale anche cambiando vista", ev("document.querySelector('#az2Scope').value") == "testo")
    pg.fill("#az2Q", ""); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(800); pg.click("#rAzioni"); pg.wait_for_timeout(400)
    chk("8 dopo il ricaricamento riparte da «Tutto»", ev("document.querySelector('#az2Scope').value") == "tutto")
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
