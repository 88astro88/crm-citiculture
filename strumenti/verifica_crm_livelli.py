# Verifica: livelli e primo piano delle finestre. Davanti = livello più alto, a parità l'ultima aperta; bordo (.sopra) e tasto Esc seguono la stessa regola
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
TIER = {"anagD": 50, "sch": 50, "nuovoD": 50, "spD": 50, "pipD": 50, "catD": 50, "azP": 60, "relD": 60, "chiuD": 70, "ncD": 70, "naD": 70, "rsD": 70, "avD": 80, "cfD": 80}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    def apri(ids):
        pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})"); pg.wait_for_timeout(80)
        for i in ids:
            pg.evaluate("(i)=>{var d=document.getElementById(i); d.classList.add('center'); if(!d.firstElementChild||!d.textContent.trim()) d.innerHTML='<div style=\"padding:20px;height:200px\">'+i+'</div>'; d.show()}", i); pg.wait_for_timeout(30)
        pg.wait_for_timeout(120)
    def davanti(): return pg.evaluate("(function(){var e=document.elementFromPoint(innerWidth/2,innerHeight/2),d=e&&e.closest('dialog');return d?d.id:null})()")
    bordo = lambda: pg.evaluate("[].map.call(document.querySelectorAll('dialog.sopra'),function(d){return d.id})")
    aperte = lambda: pg.evaluate("[].map.call(document.querySelectorAll('dialog[open]'),function(d){return d.id})")
    def atteso(ids): return sorted(ids, key=lambda i: (TIER[i], ids.index(i)))[-1]
    casi = [["sch", "anagD"], ["anagD", "sch"], ["spD", "pipD"], ["pipD", "spD"], ["pipD", "catD"], ["catD", "pipD"], ["azP", "chiuD"], ["chiuD", "azP"], ["azP", "relD"], ["relD", "azP"], ["rsD", "avD"], ["avD", "rsD"], ["ncD", "naD"], ["naD", "ncD"], ["avD", "cfD"], ["cfD", "avD"], ["sch", "azP", "rsD", "avD"], ["avD", "rsD", "azP", "sch"]]
    for c in casi:
        apri(c); t = atteso(c); n = "+".join(c)
        chk("%s: davanti %s" % (n, t), davanti() == t)
        chk("%s: bordo solo su %s" % (n, t), bordo() == [t])
        pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        chk("%s: Esc chiude %s" % (n, t), t not in aperte() and len(aperte()) == len(c) - 1)
    # sequenza completa di Esc su quattro finestre: dall'alto verso il basso, nell'ordine dei livelli
    apri(["sch", "azP", "rsD", "avD"]); ordine = []
    for _ in range(4):
        prima = aperte(); pg.keyboard.press("Escape"); pg.wait_for_timeout(150); ordine.append([x for x in prima if x not in aperte()][0])
    chk("sequenza Esc avD, rsD, azP, sch", ordine == ["avD", "rsD", "azP", "sch"])
    chk("a finestre chiuse: nessun bordo, nessun z-index residuo", bordo() == [] and pg.evaluate("[].every.call(document.querySelectorAll('dialog'),function(d){return d.style.zIndex===''})"))
    chk("a finestre chiuse: pannello di lavoro a colori", pg.evaluate("!document.body.classList.contains('con-fin')"))
    # z-index reali: stesso livello, l'ultima tiene il valore del livello
    apri(["sch", "anagD"]); zz = pg.evaluate("['sch','anagD'].map(function(i){return +getComputedStyle(document.getElementById(i)).zIndex})")
    chk("stesso livello: l'ultima aperta ha z più alto (50 > 49)", zz == [49, 50])
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli", "| errori:", ERR[:3])
