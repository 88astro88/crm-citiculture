# Verifica: modulo azione in scrittura = sfondo inerte; clic fuori / X / Esc con modifiche non salvate chiedono conferma; Invio salva; pannello in sola lettura invariato
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1700, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    aperti = lambda: pg.evaluate("[].map.call(document.querySelectorAll('dialog[open]'),function(d){return d.id})")
    avviso = lambda: pg.evaluate("!!document.querySelector('#azRetro:not([hidden]) #azScSi')")
    inerte = lambda: pg.evaluate("document.body.classList.contains('az-mod') && getComputedStyle(document.querySelector('.layout > main:not([hidden])')).pointerEvents==='none'")
    def fuori():   # clic vero su una zona della pagina non coperta dal pannello
        pg.mouse.click(30, 450); pg.wait_for_timeout(300)
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    def nuova(sel=True):
        pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})"); pg.wait_for_timeout(100)
        pg.evaluate("CRM_AZ.apriForm({deal:%s})" % json.dumps(d)) if pg.evaluate("typeof CRM_AZ.apriForm==='function'") else pg.evaluate("(function(){var b=[].find.call(document.querySelectorAll('button'),function(x){return /^\\s*\\+?\\s*Azione\\s*$/.test(x.innerText)});b.click()})()")
        pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(250)
        if not pg.evaluate("!!document.querySelector('#azPL [data-f=testo]')"): pg.click("#azAdd"); pg.wait_for_timeout(200)
        if sel and pg.evaluate("!!document.querySelector('#azPL [data-f=deal]')"): pg.evaluate('d=>CRM_AZ.scegliDeal(d)', d); pg.wait_for_timeout(200)
    # 1 modulo pulito: sfondo inerte; clic fuori = chiude senza domande
    nuova(False); chk("1 modulo aperto: sfondo inerte", inerte())
    fuori(); chk("2 pulito + clic fuori: il pannello si chiude, nessun avviso", "azP" not in aperti() and not avviso())
    chk("3 a pannello chiuso lo sfondo torna attivo", pg.evaluate("!document.body.classList.contains('az-mod')"))
    # 2 sporco: clic fuori = avviso, testo conservato
    nuova(False); pg.fill("#azPL [data-f=testo]", "TESTO A MANO"); fuori()
    chk("4 sporco + clic fuori: pannello aperto con avviso", "azP" in aperti() and avviso())
    pg.click("#azScNo"); pg.wait_for_timeout(150)
    chk("5 «Continua a modificare»: avviso chiuso, testo intatto", not avviso() and pg.evaluate("document.querySelector('#azPL [data-f=testo]').value") == "TESTO A MANO")
    fuori(); pg.click("#azScSi"); pg.wait_for_timeout(250)
    chk("6 «Scarta e chiudi»: pannello chiuso", "azP" not in aperti())
    # 3 X e Esc
    nuova(False); pg.fill("#azPL [data-f=testo]", "X"); pg.click("#azPX"); pg.wait_for_timeout(200)
    chk("7 sporco + X: avviso, non chiude", "azP" in aperti() and avviso())
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    chk("8 Esc con avviso già aperto: resta (scossa), non chiude", "azP" in aperti() and avviso())
    pg.click("#azScNo"); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    chk("9 sporco + Esc: avviso", "azP" in aperti() and avviso())
    pg.click("#azScSi"); pg.wait_for_timeout(200)
    nuova(False); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    chk("10 pulito + Esc: chiude subito", "azP" not in aperti())
    # 4 riportare il valore di prima = pulito
    nuova(False); pg.locator("#azPL [data-f=testo]").fill("abc"); pg.locator("#azPL [data-f=testo]").fill(""); fuori()   # 11/12: senza l'aggancio di _prove_email (scegliere Email è già una modifica)
    chk("11 modificato e rimesso com'era: pulito, chiude senza avviso", "azP" not in aperti())
    # 4b relazioni: spuntare/togliere un contatto conta come modifica
    nuova(False); c0 = pg.evaluate("(function(){var c=document.querySelector('#azPL [data-ctc]');return c?[c.value,c.checked]:null})()")
    if c0:
        pg.click("#azPL [data-ctc]"); pg.wait_for_timeout(150); fuori()
        chk("11b contatto spuntato/tolto + clic fuori: avviso", "azP" in aperti() and avviso())
        pg.click("#azScNo"); pg.click("#azPL [data-ctc]"); pg.wait_for_timeout(150); fuori()
        chk("11c contatto rimesso com'era: pulito, chiude", "azP" not in aperti())
    else:
        chk("11b (nessun contatto nel deal di prova)", True); chk("11c (nessun contatto)", True)
    # 5 salvataggio da tastiera
    n0 = len(pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)))
    nuova(); pg.fill("#azPL [data-f=testo]", "salvata con ctrl invio"); pg.press("#azPL [data-f=testo]", "Enter"); pg.wait_for_timeout(250)
    chk("12 Invio nella descrizione va a capo (non salva)", len(pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d))) == n0)
    pg.press("#azPL [data-f=testo]", "Control+Enter"); pg.wait_for_timeout(500)
    ok_az = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if (a.get("testo") or "").startswith("salvata con ctrl invio")]
    chk("13 Ctrl+Invio nella descrizione salva", len(ok_az) == 1)
    nuova(); pg.fill("#azPL [data-f=testo]", "salvata con invio nel campo"); pg.focus("#azPL [data-f=quando]"); pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
    ok_az2 = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % json.dumps(d)) if a.get("testo") == "salvata con invio nel campo"]
    chk("14 Invio in un campo a riga singola salva", len(ok_az2) == 1)
    # 6 sola lettura: lo sfondo resta attivo e il clic su un'altra tessera cambia il contenuto
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})"); pg.wait_for_timeout(150)
    pg.click("#bAz2A"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#vAz2 .az-r').click()"); pg.wait_for_timeout(400)
    chk("15 pannello in sola lettura: sfondo NON inerte", pg.evaluate("!document.body.classList.contains('az-mod')"))
    r = pg.evaluate("""(function(){var l=[].slice.call(document.querySelectorAll('#vAz2 .az-r'));for(var i=1;i<l.length;i++){var b=l[i].getBoundingClientRect();if(b.width<=0)continue;var t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);if(t&&!t.closest('dialog')&&l[i].contains(t)){return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2)]}}return null})()""")
    t0 = pg.evaluate("document.querySelector('#azP').textContent.replace(/\\s+/g,' ').slice(0,80)"); pg.mouse.click(r[0], r[1]); pg.wait_for_timeout(400)
    chk("16 sola lettura: clic su altra tessera cambia il pannello, che resta aperto", "azP" in aperti() and pg.evaluate("document.querySelector('#azP').textContent.replace(/\\s+/g,' ').slice(0,80)") != t0)
    # 7 passando alla matita: lo sfondo diventa inerte
    pg.click("#azP [data-vm=m]"); pg.wait_for_timeout(200)
    chk("17 matita (modifica): sfondo inerte", inerte())
    pg.click("#azP [data-vm=v]"); pg.wait_for_timeout(200)
    chk("18 occhio (sola lettura): sfondo di nuovo attivo", pg.evaluate("!document.body.classList.contains('az-mod')"))
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli", "| errori:", ERR[:3])
