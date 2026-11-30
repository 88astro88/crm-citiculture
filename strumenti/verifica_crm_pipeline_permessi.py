# Verifica (30/11, lista lavori AV): la gestione delle pipeline è solo del superamministratore (decisione di Paolo del 30/11).
# PA: rotellina, voce «GESTISCI» nel selettore, «creane una» nel tasto destro ci sono. LB (utente): spariscono, e apriPip rifiuta.
# Interruttore per riaprirla a tutti: PIPE_TUTTI in crm.js.
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch()
    for sig in ("PA", "LB"):
        pg = b.new_page(viewport={"width": 1500, "height": 900})
        pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
        pg.goto("file://" + root + "/CRM.html?utente=" + sig + "#pipeline"); pg.wait_for_timeout(900)
        ev = pg.evaluate; sup = sig == "PA"
        chk("%s: chi usa il CRM è %s" % (sig, sig), ev("CRM_UT.io().sigla") == sig)
        chk("%s: rotellina «Gestisci le pipeline» %s" % (sig, "visibile" if sup else "nascosta"), ev("!document.querySelector('#gestPip').hidden") == sup)
        chk("%s: voce GESTISCI nel selettore %s" % (sig, "presente" if sup else "assente"), ev("!!document.querySelector('#amb option[value=__gest]')") == sup)
        ev("(function(){ var d = document.querySelector('#pipD'); if (d && d.open) d.close(); })()")
        ev("void (function(){ try { document.querySelector('#gestPip').click(); } catch (e) {} })()"); pg.wait_for_timeout(300)
        chk("%s: la finestra delle pipeline %s" % (sig, "si apre" if sup else "non si apre"), ev("!!(document.querySelector('#pipD') && document.querySelector('#pipD').open)") == sup)
        pg.close()
print("FALLITI:", json.dumps([n for n, v in OK if not v], ensure_ascii=False))
print("CONTROLLI", len(OK)); print("ERR", json.dumps(ERR))
