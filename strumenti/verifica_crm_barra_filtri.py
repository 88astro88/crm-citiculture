# Verifica: barra comune (navigazione · filtri · due spunte) in Agenda, Settimana e Mese; sparito il vecchio Tutte/Scadute/Future
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    _ocF = pg.click   # 29/11: i filtri dell'area Azioni stanno in una tendina; prima di cliccarne uno la si apre
    def _clickF(sel, **k):
        if isinstance(sel, str) and "[data-agf" in sel:
            pg.evaluate("(function(){var m=document.querySelector('#vAz2 .az2-fmenu'); if(m && m.hidden) document.querySelector('#vAz2 .az2-fbtn').click();})()")
        return _ocF(sel, **k)
    pg.click = _clickF
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.click("#rAzioni")
    chk("1 il vecchio filtro Tutte/Scadute/Future non esiste più", pg.evaluate("!document.querySelector('#az2T')"))
    ordine = "(function(){var b=document.querySelector('#vAz2 .cal-bar'); if(!b) return null; var g=b.querySelector('.az2-fg'); if(!g) return null; var s=[].map.call(b.children,function(c){return c===g?'G':c.tagName==='H3'?'H':'N'}).join(''); return s+'|'+[].map.call(g.children,function(c){return c.classList.contains('az2-fl')?'F':c.classList.contains('az2-tg')?'T':'?'}).join('')})()"
    POS = []
    for v, bt in (("ag", "#bAz2A"), ("sett", "#bAz2S"), ("mese", "#bAz2M")):
        pg.click(bt); pg.wait_for_timeout(400)
        o = pg.evaluate(ordine)
        chk("2 %s: navigazione, tendina dei filtri, spunte in quest'ordine (titolo del periodo in fondo)" % v, o is not None and o.split("|")[1] == "?T" and o.split("|")[0].replace("H", "").endswith("G") and o.split("|")[0].index("G") > 0 and pg.evaluate("!!document.querySelector('#vAz2 .az2-fg .az2-fdd .az2-fbtn')"))
        chk("3 %s: cinque filtri con i nomi richiesti, nella tendina" % v, pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-fmenu .az2-fl .az2-f span'),function(s){return s.textContent}).join('|')") == "Tutte|In scadenza oggi|Scadute|Senza risposta|Senza follow-up")
        POS.append(pg.evaluate("(function(){var q=function(s){var r=document.querySelector('#vAz2 '+s).getBoundingClientRect(); return [Math.round(r.left),Math.round(r.top)]}; return [q('[data-c2=oggi], [data-ag=oggi]'), q('.az2-fbtn'), q('[data-ag=vis]'), q('[data-ag=fut]'), Math.round(document.querySelector('#vAz2 .cal-bar').getBoundingClientRect().height)]})()"))
        chk("4 %s: le due spunte" % v, pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-tg .az2-fut span.lg'),function(s){return s.innerText}).join('|')") == "Mostra solo azioni ancora da gestire|Mostra anche azioni future")
    chk("3b Oggi, tendina e due interruttori nella stessa posizione nelle tre viste, barra su una riga (48 px)", len(POS) == 3 and POS[0] == POS[1] == POS[2] and POS[0][4] == 48)
    pg.set_viewport_size({"width": 1500, "height": 520})   # 7/12: finestra bassa, così il Mese si scorre sempre (con pochi dati un mese intero entrava nello schermo e non scorreva)
    pg.click("#bAz2M"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#vAz2').scrollTop = 400"); pg.wait_for_timeout(200)
    chk("3c Mese: barra e giorni della settimana restano in cima scorrendo", pg.evaluate("(function(){var v=document.querySelector('#vAz2').getBoundingClientRect().top, b=document.querySelector('#vAz2 > .cal-bar').getBoundingClientRect(), d=document.querySelector('#vAz2 .cal-dow').getBoundingClientRect(); return document.querySelector('#vAz2').scrollTop > 0 && Math.abs(b.top - v) < 2 && Math.abs(d.top - b.bottom) < 2})()"))
    pg.set_viewport_size({"width": 1500, "height": 900}); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('#vAz2').scrollTop = 0")
    pg.click("#vAz2 .az2-fbtn"); pg.wait_for_timeout(150)
    chk("3d la tendina si apre e si chiude con Esc", pg.evaluate("!document.querySelector('#vAz2 .az2-fmenu').hidden") and (pg.keyboard.press("Escape") or True) and pg.evaluate("document.querySelector('#vAz2 .az2-fmenu').hidden"))
    # Mese: i filtri agiscono
    pg.click("#bAz2M"); pg.wait_for_timeout(300)
    pg.click("#vAz2 [data-ag=fut]"); pg.wait_for_timeout(200)
    tot = pg.evaluate("+document.querySelector('#az2Conta').textContent.split(' ')[0]")
    pg.click("#vAz2 [data-agf=scadute]"); pg.wait_for_timeout(200)
    sc = pg.evaluate("+document.querySelector('#az2Conta').textContent.split(' ')[0]")
    chk("5 Mese: «Scadute» riduce l'elenco", 0 < sc < tot)
    pg.click("#vAz2 [data-agf=tutte]"); pg.click("#vAz2 [data-agf=seguito]"); pg.wait_for_timeout(200)
    chk("6 Mese: «Senza follow-up» mostra solo azioni con quel badge", pg.evaluate("+document.querySelector('#az2Conta').textContent.split(' ')[0]") == pg.evaluate("+document.querySelector('#vAz2 [data-agf=seguito] .n').textContent"))
    ck = lambda k: pg.evaluate("document.querySelector('#vAz2 [data-agf=%s]').getAttribute('aria-checked')" % k) == "true"
    chk("6b spento «Tutte», acceso solo «Senza follow-up»", ck("seguito") and not ck("scadute") and not ck("tutte"))
    pg.click("#vAz2 [data-agf=scadute]"); pg.wait_for_timeout(200)
    n2 = pg.evaluate("+document.querySelector('#az2Conta').textContent.split(' ')[0]")
    chk("6c due filtri insieme: somma (unione) delle due liste", n2 >= max(sc, 1) and n2 >= pg.evaluate("+document.querySelector('#vAz2 [data-agf=seguito] .n').textContent"))
    chk("6d con due filtri accesi «Tutte» è spento", not ck("tutte") and ck("seguito") and ck("scadute"))
    pg.click("#vAz2 [data-agf=tutte]"); pg.wait_for_timeout(200)
    chk("6e «Tutte» spegne gli altri", ck("tutte") and not ck("seguito") and not ck("scadute"))
    pg.click("#vAz2 [data-agf=seguito]"); pg.click("#vAz2 [data-agf=seguito]"); pg.wait_for_timeout(200)
    chk("6f spegnendo l'ultimo filtro si torna a «Tutte»", ck("tutte"))
    pg.click("#vAz2 [data-ag=vis]"); pg.wait_for_timeout(200)
    solo = pg.evaluate("+document.querySelector('#az2Conta').textContent.split(' ')[0]")
    chk("7 Mese: «Mostra solo azioni ancora da gestire» toglie le gestite", solo < tot)
    pg.click("#vAz2 [data-ag=vis]"); pg.wait_for_timeout(200)
    # il filtro scelto resta cambiando vista
    pg.click("#vAz2 [data-agf=senza]"); pg.click("#bAz2S"); pg.wait_for_timeout(300)
    chk("8 il filtro resta attivo cambiando vista", pg.evaluate("document.querySelector('#vAz2 [data-agf=senza]').getAttribute('aria-checked')") == "true")
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
