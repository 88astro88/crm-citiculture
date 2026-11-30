# Prova (non verifica): con un pannello azione aperto, il mouse sopra Agenda / Settimana / Mese / intestazioni accende qualcosa?
import sys
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []
JS_STATO = """(function(el){var o=[],w=document.createTreeWalker(el,NodeFilter.SHOW_ELEMENT),n=el;
 while(n){var c=getComputedStyle(n);o.push([n.className&&n.className.baseVal===undefined?n.className:'',c.backgroundColor,c.opacity,c.boxShadow,c.visibility,c.display,c.color]);n=w.nextNode()} return JSON.stringify(o)})"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1700, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    pg.click("#rAzioni"); pg.wait_for_timeout(400)
    def prova(vista, sel, nome):
        els = pg.query_selector_all(sel)
        els = [e for e in els if e.is_visible()][:3]
        if not els: print(vista, nome, "-> nessun elemento"); return
        res = []
        for e in els:
            bb = e.bounding_box()
            if not bb: continue
            x, y = bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2
            pg.mouse.move(2, 2); pg.wait_for_timeout(120)
            prima = pg.evaluate(JS_STATO, e)
            top = pg.evaluate("(function(x,y){var t=document.elementFromPoint(x,y);return t&&t.closest('dialog')?'DIALOG':'sotto'})", [x, y]) if False else pg.evaluate("[%f,%f].length" % (x, y)) and pg.evaluate("(function(){var t=document.elementFromPoint(%f,%f);return t&&t.closest('dialog')?'dentro-finestra':'pagina'})()" % (x, y))
            pg.mouse.move(x, y); pg.wait_for_timeout(250)
            dopo = pg.evaluate(JS_STATO, e)
            res.append((top, prima != dopo))
        print("%-10s %-34s %s" % (vista, nome, res))
    for vista, bt in (("Agenda", "#bAz2A"), ("Settimana", "#bAz2S"), ("Mese", "#bAz2M")):
        for aperto in (False, True):
            pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})"); pg.wait_for_timeout(100)
            pg.click(bt); pg.wait_for_timeout(350)
            if aperto:
                pg.evaluate("(function(){var a=CRM_AZ&&CRM_AZ.apriNuova?0:0})()")
                # apro il pannello di un'azione esistente dalla tessera o in alternativa nuova azione
                ok = pg.evaluate("(function(){var t=document.querySelector('#vAz2 [data-az-id]');return !!t})()")
                pg.evaluate("(function(){var t=document.querySelector('#vAz2 .az-r, #vAz2 [data-az-id]'); if(t) t.click()})()"); pg.wait_for_timeout(400)
                if not pg.evaluate("!!document.querySelector('#azP[open]')"):
                    pg.evaluate("(function(){var t=document.querySelector('#vAz2 [data-az2-new]'); if(t) t.click()})()"); pg.wait_for_timeout(400)
                print("--", vista, "con pannello aperto:", pg.evaluate("!!document.querySelector('#azP[open]')"))
            else:
                print("--", vista, "senza finestre (riferimento)")
            if vista == "Agenda":
                for s, n in (("#vAz2 .az-r", "tessere"), ("#vAz2 .az2-day", "righe dei giorni"), ("#vAz2 .az2-colh", "intestazioni colonne"), ("#vAz2 .az2-top", "barra fissa in alto")):
                    prova(vista, s, n)
            elif vista == "Settimana":
                for s, n in (("#vAz2 .wk-ev, #vAz2 .az2-ev", "tessere"), ("#vAz2 .wk-hd > *", "intestazioni giorni"), ("#vAz2 .wk-c", "fasce orarie")):
                    prova(vista, s, n)
            else:
                for s, n in (("#vAz2 .az2-ev", "chip"), ("#vAz2 .giorno", "caselle giorno")):
                    prova(vista, s, n)
print("errori:", ERR[:3])
