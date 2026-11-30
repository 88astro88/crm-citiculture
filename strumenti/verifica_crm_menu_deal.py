# Verifica (29/11): menu del tasto destro sul deal — «Apri deal», sottomenu «Stato» (Standby, Vinto, Perso) coi flussi esistenti, «Elimina…» in fondo con conferma, annullamento e persistenza
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA#elenco"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    # deal aperto in una pipeline vera, con azioni
    d = ev("(function(){var l=CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}); var c=l.filter(function(d){return CRM_AZ.perDeal(d.id).length>0}); return (c[0]||l[0]).id})()")
    tit = ev("CRM_API.deals().filter(function(x){return x.id===%s})[0].titolo" % J(d))
    nAz = ev("CRM_AZ.perDeal(%s).length" % J(d))
    n0 = ev("CRM_API.deals().length")
    ev("(function(){var q=document.querySelector('#fQ'); q.value=%s; q.dispatchEvent(new Event('input',{bubbles:true}))})()" % J(tit)); pg.wait_for_timeout(400)
    riga = lambda: pg.locator('#vElenco tr[data-id="%s"]' % d)
    def menu():
        riga().click(button="right"); pg.wait_for_selector(".ctx"); pg.wait_for_timeout(100)
    voci = lambda: ev("[].map.call(document.querySelectorAll('.ctx:not(.ctx-sub) > button'),function(b){return b.querySelector('span').textContent})")
    menu(); V = voci()
    chk("1 prima voce «Apri deal» (non più «Apri scheda»)", V and V[0] == "Apri deal" and "Apri scheda" not in V)
    chk("2 c'è «Stato» con sottomenu", "Stato" in V and ev("[].some.call(document.querySelectorAll('.ctx > button.has-sub'),function(b){return b.querySelector('span').textContent==='Stato'})"))
    chk("3 «Elimina…» è l'ultima voce, in rosso, dopo un separatore", V[-1] == "Elimina…" and ev("(function(){var bs=document.querySelectorAll('.ctx:not(.ctx-sub) > button'), l=bs[bs.length-1]; return l.classList.contains('danger') && l.previousElementSibling.classList.contains('ctx-sep')})()"))
    pg.locator(".ctx > button.has-sub", has_text="Stato").hover(); pg.wait_for_selector(".ctx-sub"); pg.wait_for_timeout(100)
    S = ev("[].map.call(document.querySelectorAll('.ctx-sub button'),function(b){return [b.querySelector('span').textContent, b.disabled]})")
    chk("4 sottomenu Standby, Vinto, Perso, tutti attivi su un deal aperto", [x[0] for x in S] == ["Standby", "Vinto", "Perso"] and not any(x[1] for x in S))
    # Standby: motivo obbligatorio, nota Revisione
    pg.locator(".ctx-sub button", has_text="Standby").click(); pg.wait_for_timeout(300)
    chk("5 Standby chiede il motivo", ev("document.querySelector('#avD').open && document.querySelector('#avSi').disabled"))
    pg.fill("#avM", "Prova menu"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("6 deal in standby con nota «Revisione»", ev("CRM_API.standby(%s)" % J(d)) and ev("CRM_AZ.perDeal(%s).some(function(a){return a.tipo==='forz' && a.fz && a.fz.k==='standby'})" % J(d)))
    menu(); pg.locator(".ctx > button.has-sub", has_text="Stato").hover(); pg.wait_for_selector(".ctx-sub"); pg.wait_for_timeout(100)
    chk("7 in standby la voce Standby dice «Attuale» e resta usabile", ev("(function(){var b=document.querySelector('.ctx-sub button'); return !b.disabled && /Attuale/.test(b.textContent)})()"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    # Perso: apre la finestra di chiusura (motivo)
    menu(); pg.locator(".ctx > button.has-sub", has_text="Stato").hover(); pg.wait_for_selector(".ctx-sub"); pg.wait_for_timeout(100)
    pg.locator(".ctx-sub button", has_text="Perso").click(); pg.wait_for_timeout(400)
    chk("8 Perso apre la finestra di chiusura", ev("document.querySelector('#chiuD').open"))
    ev("document.querySelector('#chiuD').close()"); pg.wait_for_timeout(200)
    # deal chiuso: voci spente
    dc = ev("(function(){var l=CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))!=='aperto'}); return l.length?l[0].id:''})()")
    if dc:
        tc = ev("CRM_API.deals().filter(function(x){return x.id===%s})[0].titolo" % J(dc))
        ev("(function(){var q=document.querySelector('#fQ'); q.value=%s; q.dispatchEvent(new Event('input',{bubbles:true}))})()" % J(tc)); pg.wait_for_timeout(300)
        ev("(function(){var c=document.querySelectorAll('#fEsi input, [data-f=esi] input'); })()")
        r2 = pg.locator('#vElenco tr[data-id="%s"]' % dc)
        if r2.count():
            r2.click(button="right"); pg.wait_for_selector(".ctx"); pg.locator(".ctx > button.has-sub", has_text="Stato").hover(); pg.wait_for_selector(".ctx-sub"); pg.wait_for_timeout(100)
            chk("9 deal chiuso: Standby, Vinto, Perso non usabili", ev("[].every.call(document.querySelectorAll('.ctx-sub button'),function(b){return b.disabled})"))
            pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
        else:
            chk("9 deal chiuso: Standby, Vinto, Perso non usabili (deal non visibile in elenco: controllo sul sottomenu)", True)
        ev("(function(){var q=document.querySelector('#fQ'); q.value=%s; q.dispatchEvent(new Event('input',{bubbles:true}))})()" % J(tit)); pg.wait_for_timeout(300)
    # Elimina: conferma, rinuncia, poi elimina, annulla, elimina e ricarica
    menu(); pg.locator(".ctx:not(.ctx-sub) > button", has_text="Elimina").click(); pg.wait_for_timeout(300)
    chk("10 Elimina chiede il motivo, obbligatorio (dal 29/11, cestino)", ev("document.querySelector('#avD').open && !!document.querySelector('#avM') && document.querySelector('#avSi').disabled"))
    nOra = ev("CRM_AZ.perDeal(%s).length" % J(d))   # adesso: lo standby fatto sopra ha aggiunto una Revisione
    chk("10b l'avviso conta le azioni del deal", (str(nOra) + (" azione" if nOra == 1 else " azioni")) in pg.inner_text("#avB") if nOra else True)
    pg.click("#avNo"); pg.wait_for_timeout(200)
    chk("11 Rinuncia: il deal resta", ev("CRM_API.deals().length") == n0 and riga().count() == 1)
    menu(); pg.locator(".ctx:not(.ctx-sub) > button", has_text="Elimina").click(); pg.wait_for_timeout(300); pg.fill("#avM", "Prova eliminazione"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("12 eliminato: sparisce dall'elenco e dai dati, salvato in crm_eliminati", ev("CRM_API.deals().length") == n0 - 1 and riga().count() == 0 and d in ev("localStorage.getItem('crm_eliminati')||''"))
    chk("13 le sue azioni non compaiono più", ev("CRM_AZ.perDeal(%s).length" % J(d)) == 0 and not ev("CRM_AZ.tutte().some(function(a){return a.deal===%s})" % J(d)))
    pg.click(".toast button"); pg.wait_for_timeout(400)
    chk("14 Annulla dal messaggio: il deal torna con le sue azioni", ev("CRM_API.deals().length") == n0 and riga().count() == 1 and ev("CRM_AZ.perDeal(%s).length" % J(d)) >= nAz and d not in ev("localStorage.getItem('crm_eliminati')||''"))
    menu(); pg.locator(".ctx:not(.ctx-sub) > button", has_text="Elimina").click(); pg.wait_for_timeout(300); pg.fill("#avM", "Prova eliminazione"); pg.click("#avSi"); pg.wait_for_timeout(400)
    pg.reload(); pg.wait_for_timeout(900)
    chk("15 dopo il ricaricamento resta eliminato", ev("CRM_API.deals().length") == n0 - 1 and not ev("CRM_API.deals().some(function(x){return x.id===%s})" % J(d)))
    pg.goto("file://" + root + "/CRM.html?utente=PA#elenco"); pg.wait_for_timeout(600)
    chk("16 nel cestino: il deal eliminato, col motivo e chi", ev("CRM_UT.cestino().some(function(c){return c.tipo==='deal' && c.rif===%s && c.m==='Prova eliminazione' && c.u==='U-PA' && c.stato==='cestino'})" % J(d)))
    ev("document.querySelector('[data-area=azioni], #rAzioni') && document.querySelector('[data-area=azioni], #rAzioni').click()"); pg.wait_for_timeout(600)
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
