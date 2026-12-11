# Verifica: contatto dell'azione — la scelta non cambia consultando un'altra lista; liste complete; i contatti scelti compaiono spuntati
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.ct.length>=3 && d.pl[0]!=='Non assegnati'}).slice(0,1).map(function(d){return d.id})")[0]
    dl = pg.evaluate("CRM_API.deals().filter(function(x){return x.id===%s})[0].ct" % J(d))
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.wait_for_timeout(300)
    sel = lambda: pg.evaluate("[].filter.call(document.querySelectorAll('#azCtL [data-ctc]'),function(c){return c.checked}).map(function(c){return c.value})")
    righe = lambda: pg.evaluate("[].map.call(document.querySelectorAll('#azCtL [data-ctc]'),function(c){return c.value})")
    chk("1 lista del deal completa", righe() == dl)
    s0 = sel(); chk("2 preselezionato un contatto", len(s0) == 1)
    pg.click('#azPL [data-ctc][value="%s"]' % dl[1]); pg.wait_for_timeout(100)
    chk("3 spunto un secondo contatto", sorted(sel()) == sorted(s0 + [dl[1]]))
    pg.click('#azPL [data-ctm=ult]'); pg.wait_for_timeout(150)
    ult = righe()
    chk("4 «Ultimo contatto»: se è tra i selezionati compare spuntato", all(c in (s0 + [dl[1]]) for c in sel()) if ult else True)
    pg.click('#azPL [data-ctm=az]'); pg.wait_for_timeout(150)
    chk("5 «Contatti dell'azienda»: lista completa (contiene quelli del deal) e selezione intatta", all(c in righe() for c in dl) and sorted(sel()) == sorted(s0 + [dl[1]]))
    pg.click('#azPL [data-ctm=deal]'); pg.wait_for_timeout(150)
    chk("6 tornando ai contatti del deal la selezione è quella di prima", sorted(sel()) == sorted(s0 + [dl[1]]))
    pg.fill('#azPL [data-f=testo]', "Prova contatti"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    N = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == "Prova contatti"][0]
    chk("7 salvata con i contatti spuntati", sorted(N.get("ct") or []) == sorted(s0 + [dl[1]]))
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
