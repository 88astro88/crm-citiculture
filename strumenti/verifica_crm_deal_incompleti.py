# Verifica (11/12, Paolo): «Deal incompleti» dal menu della sigla. Quattro schede (senza azienda, contatto, pipeline, responsabile);
# chi amministra vede tutti i deal, gli altri solo i propri (responsabile, team o creati da loro); il titolo apre il deal.
import sys, os, pathlib
sys.path.insert(0, os.path.dirname(__file__)); import chkshim
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); ok = []; ERR = []
def chk(n, c): ok.append((n, bool(c))); print(("OK  " if c else "NO  ") + n)
SHOT = os.environ.get("CRM_SHOT", "")
with sync_playwright() as p:
    br = p.chromium.launch()
    for ut in (("PA",) if os.environ.get("CRM_ONLINE") else ("PA", "LB")):   # online la rilettura confronta con un solo utente
        pg = br.new_page(viewport={"width": 1400, "height": 860}); pg.on("pageerror", lambda e: ERR.append(str(e)))
        pg.goto((B / "CRM.html").as_uri() + "?utente=" + ut); pg.wait_for_timeout(1200)
        adm = pg.evaluate("CRM_UT.isAdmin()")
        pg.click("#rIo"); pg.wait_for_timeout(200)
        voce = pg.locator(".ctx >> text=Deal incompleti")
        chk(ut + " 1 voce «Deal incompleti» nel menu della sigla", voce.count() > 0)
        voce.first.click(); pg.wait_for_selector("#diD[open]")
        r = pg.evaluate("""(function(){var g=CRM_DS.incompleti(),io=CRM_UT.io(),adm=CRM_UT.isAdmin(),base=adm?CRM_API.tuttiDeals():CRM_API.deals();
          var mio=function(d){return d.resp===io.nome||(d.collab||[]).indexOf(io.nome)>=0||d.creato_da===io.id};
          var atteso=base.filter(function(d){return (adm||mio(d))&&!(d.az||[]).filter(Boolean).length}).length;
          var tutti=[].concat(g.az,g.ct,g.pip,g.resp);
          return {az:g.az.length,atteso:atteso,altrui:adm?0:tutti.filter(function(d){return !mio(d)}).length,righe:document.querySelectorAll('#diB tbody tr').length,tabs:[].map.call(document.querySelectorAll('#diB [data-di-tab]'),function(b){return b.textContent})}})()""")
        print(ut, adm, r)
        chk(ut + " 2 cinque schede con i conteggi (21/12: + «Azienda senza dominio»)", len(r["tabs"]) == 5 and r["tabs"][0].startswith("Senza azienda") and any(t.startswith("Azienda senza dominio") for t in r["tabs"]))
        chk(ut + " 3 «Senza azienda» conta i deal giusti", r["az"] == r["atteso"] and (r["righe"] == min(r["az"], 500) or (r["az"] == 0 and r["righe"] == 1)))
        chk(ut + " 4 chi non amministra vede solo i suoi", adm or r["altrui"] == 0)
        if SHOT: diD = pg.locator("#diD"); diD.screenshot(path=os.path.join(SHOT, "incompleti_%s.png" % ut))
        if r["az"]:
            pg.click("#diB [data-di-deal]"); pg.wait_for_timeout(400)
            chk(ut + " 5 il titolo apre il deal", pg.evaluate("document.querySelector('#sch').open"))
        pg.keyboard.press("Escape")   # le pagine restano aperte: online la rilettura si fa alla chiusura del browser
    chk("nessun errore nella pagina", not ERR)
    br.close()
print("FALLITI:", [n for n, c in ok if not c])
