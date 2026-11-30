# Verifica (29/11): menu del tasto destro sulle azioni (righe «Ultime azioni» della scheda deal, tessere di Agenda/Settimana/Mese),
# voci spente con il motivo, Sposta data, Elimina azione con motivo obbligatorio (anche dal pannello), menu «Questo giorno», niente menu nella lista del pannello
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    def rc(sel):   # tasto destro sul primo elemento che corrisponde
        return ev("(function(){var el=document.querySelector(%s); if(!el) return false; var r=el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5})); return true})()" % J(sel))
    voci = lambda: ev("[].map.call(document.querySelectorAll('.ctx:not(.ctx-sub) > button'),function(b){return [b.querySelector('span').textContent, b.disabled, (b.querySelector('.ctx-hint')||{}).textContent||'']})")
    def voce(lab): return [v for v in voci() if v[0] == lab][0]
    def clicca(lab): ev("[].filter.call(document.querySelectorAll('.ctx:not(.ctx-sub) > button'),function(b){return b.querySelector('span').textContent===%s})[0].click()" % J(lab)); pg.wait_for_timeout(150)
    def sub(lab): return ev("[].map.call(document.querySelectorAll('.ctx-sub button'),function(b){return [b.querySelector('span').textContent, b.disabled]})")
    def clicSub(lab): ev("[].filter.call(document.querySelectorAll('.ctx-sub button'),function(b){return b.querySelector('span').textContent===%s})[0].click()" % J(lab)); pg.wait_for_timeout(300)
    chiudi = lambda: (pg.keyboard.press("Escape"), pg.wait_for_timeout(120))
    # un deal attivo con un'azione in uscita DA FARE
    a = ev("(function(){var l=CRM_AZ.tutte().filter(function(a){return a.dir!=='in' && a.tipo!=='forz' && a.esec!=='fatta' && a.deal && CRM_API.deals().some(function(d){return d.id===a.deal && d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})}); return l[0]?{id:l[0].id,deal:l[0].deal,q:l[0].quando}:null})()")
    chk("0 c'è un'azione DA FARE su un deal attivo per la prova", a)
    ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
    sel = '#sch [data-az-open="%s"]' % a["id"]
    rc(sel); pg.wait_for_timeout(150)
    V = voci()
    chk("1 menu con le otto voci nell'ordine deciso", [x[0] for x in V] == ["Apri azione", "Modifica", "Stato", "Gestisci", "Crea follow-up", "Sposta data", "Apri deal", "Elimina azione…"])
    chk("2 titolo = azione · deal", "·" in ev("document.querySelector('.ctx .ctx-title .ctx-tt').textContent"))
    chk("2b in alto a destra lo stato in maiuscolo: DA FARE", ev("document.querySelector('.ctx .ctx-title .ctx-tag').textContent") == "DA FARE")
    chk("3 DA FARE: Gestisci spenta, con il motivo («Prima segnala COMPLETATA», o «Senza esito» per note, incontri, eventi)", voce("Gestisci")[1] and ("COMPLETATA" in voce("Gestisci")[2] or voce("Gestisci")[2] == "Senza esito"))
    chk("4 Crea follow-up c'è sempre, qui spenta", voce("Crea follow-up")[1])
    chk("5 Sposta data, Modifica, Elimina attive", not voce("Sposta data")[1] and not voce("Modifica")[1] and not voce("Elimina azione…")[1])
    pg.locator(".ctx > button.has-sub", has_text="Sposta data").hover(); pg.wait_for_selector(".ctx-sub"); pg.wait_for_timeout(100)
    S = sub("Sposta data")
    chk("6 Sposta data: Oggi, Domani, Fra una settimana, Scegli data…", [x[0] for x in S] == ["Oggi", "Domani", "Fra una settimana", "Scegli data…"])
    dom = ev("(function(){var x=new Date(); x.setDate(x.getDate()+1); return x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2)})()")
    clicSub("Domani")
    q1 = ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].quando" % J(a["id"]))
    chk("7 Domani sposta la data e tiene l'ora", q1[:10] == dom)
    ev("document.querySelector('.toast button') && document.querySelector('.toast button').click()"); pg.wait_for_timeout(300)
    chk("8 Annulla riporta la data di prima", ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].quando" % J(a["id"])) == a["q"])
    # Modifica / Apri azione
    rc(sel); pg.wait_for_timeout(150); clicca("Modifica"); pg.wait_for_timeout(300)
    chk("9 Modifica apre il pannello dell'azione", ev("document.querySelector('#azP').open"))
    # dal pannello «Elimina azione» chiede il motivo
    ev("document.querySelector('#azAnn') && document.querySelector('#azAnn').click()"); pg.wait_for_timeout(300)
    chk("10 dal pannello Elimina azione chiede il motivo", ev("document.querySelector('#avD').open && !!document.querySelector('#avM') && document.querySelector('#avSi').disabled"))
    pg.click("#avNo"); pg.wait_for_timeout(200)
    chk("11 Rinuncia: l'azione resta", ev("CRM_AZ.perDeal(%s).some(function(x){return x.id===%s})" % (J(a["deal"]), J(a["id"]))))
    # niente menu nella lista del pannello
    ev("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()"); pg.wait_for_timeout(150)
    if ev("!!document.querySelector('#azP [data-azr]')"):
        rc("#azP [data-azr]"); pg.wait_for_timeout(150)
        chk("12 nella «Lista azioni associate» del pannello niente menu", not ev("!!document.querySelector('.ctx')"))
    else:
        chk("12 nella «Lista azioni associate» del pannello niente menu (lista vuota)", True)
    ev("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    if not ev("document.querySelector('#sch').open"): ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_timeout(300)
    # Elimina dal menu: motivo obbligatorio, Revisione «Azione eliminata», Annulla
    rc(sel); pg.wait_for_timeout(150); clicca("Elimina azione…"); pg.wait_for_timeout(300)
    chk("13 Elimina azione chiede il motivo (obbligatorio)", ev("document.querySelector('#avD').open && document.querySelector('#avSi').disabled"))
    pg.fill("#avM", "Inserita per errore"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("14 l'azione sparisce", not ev("CRM_AZ.perDeal(%s).some(function(x){return x.id===%s})" % (J(a["deal"]), J(a["id"]))))
    chk("15 resta la Revisione «Azione eliminata» col motivo", ev("CRM_AZ.perDeal(%s).some(function(x){return x.tipo==='forz' && x.fz && x.fz.k==='azione_eliminata' && /Inserita per errore/.test(x.testo)})" % J(a["deal"])))
    ev("document.querySelector('.toast button').click()"); pg.wait_for_timeout(300)
    chk("16 Annulla: l'azione torna e la nota sparisce", ev("CRM_AZ.perDeal(%s).some(function(x){return x.id===%s})" % (J(a["deal"]), J(a["id"]))) and not ev("CRM_AZ.perDeal(%s).some(function(x){return x.tipo==='forz' && x.fz && x.fz.k==='azione_eliminata'})" % J(a["deal"])))
    # Revisione: Modifica ed Elimina spente
    ev("CRM_AZ.gestisci(%s,'stb')" % J(a["deal"])); pg.wait_for_timeout(300); pg.fill("#avM", "Prova"); pg.click("#avSi"); pg.wait_for_timeout(400)
    fz = ev("(CRM_AZ.perDeal(%s).filter(function(x){return x.tipo==='forz'})[0]||{}).id" % J(a["deal"]))
    if not ev("document.querySelector('#sch').open"): ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_timeout(300)
    if fz and rc('#sch [data-az-open="%s"]' % fz):
        pg.wait_for_timeout(150)
        chk("17 Revisione: Modifica ed Elimina spente", voce("Modifica")[1] and voce("Elimina azione…")[1] and voce("Elimina azione…")[2] == "Revisione")
        chiudi()
    else:
        chk("17 Revisione: Modifica ed Elimina spente (riga non trovata nella scheda)", False)
    # menu «Questo giorno» nell'area Azioni, vista Mese
    ev("document.querySelector('#sch').open && document.querySelector('#sch').close()")
    pg.click("#rAzioni"); pg.wait_for_timeout(500); pg.click("#bAz2M"); pg.wait_for_timeout(500)
    ok_g = ev("(function(){var g=document.querySelector('#vAz2 .giorno[data-g] .evs'); if(!g) return false; var r=g.getBoundingClientRect(); g.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+3,clientY:r.bottom-3})); return true})()")
    pg.wait_for_timeout(150)
    chk("18 tasto destro sul vuoto di un giorno: menu «Questo giorno» con Nuova azione", ok_g and ev("(document.querySelector('.ctx .ctx-title')||{}).textContent") == "Questo giorno")
    if ok_g:
        clicca("Nuova azione"); pg.wait_for_timeout(300)
        chk("19 Nuova azione apre il pannello", ev("document.querySelector('#azP').open"))
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
