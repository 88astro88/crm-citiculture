# Verifica: blocco unico «Gestisce le azioni precedenti» con più azioni non gestite: riga compatta + Cambia, checkbox, preselezioni (risposta / follow-up), storico aperto prima di Aggiungi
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
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    d = ids[1]
    def nuova(tipo, testo, dirs=None):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
        pg.click('#azPL [data-dirsw=%s]' % (dirs or "out")); pg.fill('#azPL [data-f=testo]', testo)
    def salva(): pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); var q=document.querySelector('#azPL [data-f=quando]'); if(c && !c.checked && q && q.value && new Date(q.value)<=new Date()){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()"); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); if(b && !document.querySelector('#azRetro').hidden) b.click();})()"); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    nuova("email", "Uscita uno"); salva()
    nuova("email", "Ricevuta uno", "in"); salva()
    A = pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)); U = [a for a in A if a.get("testo") == "Uscita uno"][0]["id"]; R = [a for a in A if a.get("testo") == "Ricevuta uno"][0]["id"]
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    chk("1 storico già aperto prima di Aggiungi", pg.evaluate("document.querySelector('#azSto').getAttribute('aria-expanded')==='true'"))
    pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.wait_for_timeout(300)
    on = lambda: pg.evaluate("[].filter.call(document.querySelectorAll('#azPL [data-fprec]'),function(c){return c.checked}).map(function(c){return c.dataset.fprec})")
    chk("2 riga compatta con Cambia, elenco chiuso", pg.evaluate("!!document.querySelector('#azPL [data-fprecc]') && document.querySelector('#azPL .az-plist').hidden"))
    chk("3 preselezionata solo l'ultima uscita (non la ricevuta)", on() == [U])
    chk("4 riepilogo: Follow-up di", pg.evaluate("document.querySelector('#azPL .az-sum').innerText").startswith("Follow-up di"))
    pg.click('#azPL [data-fprecc]'); pg.wait_for_timeout(200)
    chk("5 Cambia apre l'elenco con 2 checkbox", pg.evaluate("!document.querySelector('#azPL .az-plist').hidden && document.querySelectorAll('#azPL .az-plist input[type=checkbox]').length===2"))
    pg.click('#azPL [data-fprec="%s"]' % R); pg.wait_for_timeout(200)
    chk("6 spuntando anche la ricevuta: 2 selezionate", sorted(on()) == sorted([U, R]) and "2 azioni" in pg.evaluate("document.querySelector('#azPL .az-sum').innerText"))
    chk("7 titolo con (Rispondi) se c'è una ricevuta", pg.evaluate("document.querySelector('#azPT').innerText").endswith("(Rispondi)"))
    pg.fill('#azPL [data-f=testo]', "Chiude entrambe"); salva()
    N = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == "Chiude entrambe"][0]
    chk("8 salvata: gestisce entrambe", sorted(N.get("lega") or []) == sorted([U, R]))
    # risposta dal pulsante: solo la ricevuta
    nuova("email", "Ricevuta due", "in"); salva()
    R2 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == "Ricevuta due"][0]["id"]
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.click('#azP [data-az-id="%s"][data-az-act=followup]' % R2); pg.wait_for_timeout(300)
    chk("9 da «Rispondi»: preselezionata solo quella ricevuta", on() == [R2])
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
