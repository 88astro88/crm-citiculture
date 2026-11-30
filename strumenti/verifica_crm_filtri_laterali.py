# Verifica (29/11): filtri laterali uniformi. Area Azioni: stessi filtri nello stesso ordine in Agenda, Settimana e Mese
# (Assegnata a, Categoria, Pipeline, [Status del deal], Canale, Tipo, Direzione; niente Esito); Categoria restringe Pipeline, Canale restringe Tipo.
# Area Deal: filtro Categoria in Elenco e Bacheca (nascosto in Pipeline), che restringe le pipeline proposte.
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 800})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA#elenco"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    ids = lambda: ev("[].map.call(document.querySelectorAll('#chkList > details'),function(d){return d.id+(d.hidden?'-':'')})")
    chk("1 Deal: Categoria è il primo filtro", ids()[:2] == ["ccat", "cpip"])
    cats = ev("[].map.call(document.querySelectorAll('#ccat input'),function(i){return i.value})")
    chk("2 Deal: solo categorie usate da qualche pipeline", len(cats) >= 1 and "Formazione" not in cats or ev("CRM_API.pipeline().some(function(p){return CRM_API.categoria(p)==='Formazione'})"))
    n0 = int(ev("document.querySelector('#conta b').textContent"))
    c = cats[0]
    ev("document.querySelector('#ccat input[value=%s]').click()" % J(c)); pg.wait_for_timeout(300)
    n1 = int(ev("document.querySelector('#conta b').textContent"))
    pip = ev("[].map.call(document.querySelectorAll('#cpip input'),function(i){return i.value})")
    chk("3 Deal: Categoria filtra i deal e restringe le pipeline proposte", n1 < n0 and len(pip) > 0 and all(ev("CRM_API.categoria(%s)" % J(x)) == c for x in pip))
    chk("4 Deal: deal mostrati tutti nella categoria scelta", ev("[].every.call(document.querySelectorAll('#vElenco tr[data-id]'),function(r){var d=CRM_API.deals().filter(function(x){return x.id===r.dataset.id})[0]; return d.pl.some(function(p){return CRM_API.categoria(p)===%s})})" % J(c)))
    pg.click("#bPipeline"); pg.wait_for_timeout(400)
    chk("5 Deal, vista Pipeline: Categoria e Pipeline nascosti", ids()[:2] == ["ccat-", "cpip-"])
    pg.click("#bElenco"); pg.wait_for_timeout(300)
    ev("document.querySelector('#azz').click()"); pg.wait_for_timeout(300)
    chk("6 Deal: Azzera toglie anche la Categoria", int(ev("document.querySelector('#conta b').textContent")) == n0)
    pg.click("#rAzioni"); pg.wait_for_timeout(500)
    L = []
    for bt in ("#bAz2A", "#bAz2S", "#bAz2M"):
        pg.click(bt); pg.wait_for_timeout(400)
        L.append(ev("[].map.call(document.querySelectorAll('#azSide2 [data-fz2]'),function(s){return s.dataset.fz2})"))
    chk("7 Azioni: stessi filtri e stesso ordine nelle tre viste, senza Esito", L[0] == L[1] == L[2] == ["ass", "cat", "pip", "gruppo", "tipo", "dir"])
    pg.click("#bAz2A"); pg.wait_for_timeout(300)
    ac = ev("CRM_API.pipeline().map(CRM_API.categoria).filter(Boolean)[0]")
    t0 = ev("document.querySelector('#az2Conta').textContent")
    ev("(function(){var s=document.querySelector('#azSide2 [data-fz2=cat]'); s.value=%s; s.dispatchEvent(new Event('change',{bubbles:true}))})()" % J(ac)); pg.wait_for_timeout(300)
    pp = ev("[].map.call(document.querySelectorAll('#azSide2 [data-fz2=pip] option'),function(o){return o.value}).filter(Boolean)")
    chk("8 Azioni: Categoria restringe le pipeline e filtra le azioni", len(pp) > 0 and all(ev("CRM_API.categoria(%s)" % J(x)) == ac for x in pp) and ev("document.querySelector('#az2Conta').textContent") != t0)
    ev("(function(){var s=document.querySelector('#azSide2 [data-fz2=gruppo]'); s.value='LinkedIn'; s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.wait_for_timeout(300)
    tp = ev("[].map.call(document.querySelectorAll('#azSide2 [data-fz2=tipo] option'),function(o){return o.value}).filter(Boolean)")
    chk("9 Azioni: Canale restringe i tipi, anche in Agenda", len(tp) == 4 and all(x.startswith("li_") for x in tp))
    chk("10 Azioni: due filtri attivi segnati sul pulsante del menu", ev("document.querySelector('#menuToggle4').getAttribute('data-nf')") == "2")
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
