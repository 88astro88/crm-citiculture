# Verifica (29/11 sera): area «Da sistemare» dei superamministratori — deal senza pipeline, senza responsabile, azioni senza data;
# operazioni su più elementi insieme (colloca, assegna responsabile, dai una data, conferma la presunta, elimina nel cestino) con «Annulla»;
# visibilità: senza responsabile = come i non assegnati.
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
U = "file://" + root + "/CRM.html"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 860})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    ev = pg.evaluate
    def sel(i): ev("(function(i){var c=document.querySelector('#dsB [data-ds-id=\"'+i+'\"]'); if(c && !c.checked) c.click();})(%s)" % J(i)); pg.wait_for_timeout(60)   # la tabella si ridisegna a ogni spunta
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    G = ev("(function(){var g=CRM_DS.gruppi();return [g.pip.length,g.resp.length,g.data.length]})()")
    chk("1 tre gruppi con i conteggi", G[0] > 0 and G[2] >= 0)
    chk("2 il numero sulla rotellina = totale da sistemare", ev("document.querySelector('#rImpost').getAttribute('data-nf')") == str(sum(G)))
    pg.click("#rImpost"); pg.wait_for_selector(".ctx"); V = ev("[].map.call(document.querySelectorAll('.ctx > button'),function(b){return b.querySelector('span').textContent})"); pg.keyboard.press("Escape")
    chk("3 Impostazioni: prima voce «Da sistemare»", V and V[0] == "Da sistemare")
    ev("CRM_DS.apri()"); pg.wait_for_timeout(300)
    chk("4 si apre sulla scheda «Deal senza pipeline» con l'elenco", ev("document.querySelector('#dsD').open && document.querySelectorAll('#dsB [data-ds-id]').length") > 0)
    ids = ev("[].slice.call(document.querySelectorAll('#dsB [data-ds-id]'),0,3).map(function(c){return c.dataset.dsId})")
    for i in ids: sel(i); pg.wait_for_timeout(80)
    chk("5 tre selezionati, pulsanti accesi", "3 selezionati" in pg.inner_text("#dsB .ds-bar") and ev("!document.querySelector('#dsB [data-ds-act=colloca]').disabled"))
    pip = ev("document.querySelector('#dsB [data-ds=pip]').value"); st = ev("document.querySelector('#dsB [data-ds=stato]').value")
    pg.click("#dsB [data-ds-act=colloca]"); pg.wait_for_timeout(400)
    chk("6 «Colloca»: i tre deal sono nella pipeline e nello stato scelti, e non sono più da sistemare", all(ev("(function(id){var d=CRM_API.tuttiDeals().filter(function(x){return x.id===id})[0];return d.pl[0]===%s && CRM_API.stato(d,d.pl[0])===%s})(%s)" % (J(pip), J(st), J(i))) for i in ids) and ev("CRM_DS.gruppi().pip.length") == G[0] - 3)
    pg.click(".toast button"); pg.wait_for_timeout(400)
    chk("7 «Annulla» li riporta tra i non assegnati", ev("CRM_DS.gruppi().pip.length") == G[0])
    # responsabile: tolgo il responsabile a un deal (come da importazione) e lo riassegno in blocco
    d1 = ev("CRM_API.deals().filter(function(d){return d.resp==='Luca Balbiano' && d.pl[0]!=='Non assegnati'})[0].id")
    ev("!!CRM_API.assegnaResp([%s], '—')" % J(d1))   # responsabile che non è un utente (come da un'importazione); «!!»: l'annullamento restituito è una funzione, che evaluate altrimenti eseguirebbe
    chk("8 un deal con responsabile non valido finisce in «Deal senza responsabile»", ev("CRM_DS.gruppi().resp.some(function(d){return d.id===%s})" % J(d1)))
    pg.goto(U + "?utente=LB#elenco"); pg.wait_for_timeout(1000)
    chk("9 per un utente senza permesso «Non assegnati» quel deal sparisce", not ev("CRM_API.deals().some(function(d){return d.id===%s})" % J(d1)))
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_DS.apri()"); pg.wait_for_timeout(300); pg.click("#dsB [data-ds-tab=resp]"); pg.wait_for_timeout(200)
    pg.fill("#dsB [data-ds=q]", ev("CRM_API.tuttiDeals().filter(function(d){return d.id===%s})[0].titolo" % J(d1))); pg.wait_for_timeout(200)
    sel(d1); pg.select_option("#dsB [data-ds=resp]", "Luca Balbiano"); pg.click("#dsB [data-ds-act=resp]"); pg.wait_for_timeout(300)
    chk("10 «Assegna» rimette il responsabile", ev("CRM_API.tuttiDeals().filter(function(d){return d.id===%s})[0].resp" % J(d1)) == "Luca Balbiano" and not ev("CRM_DS.gruppi().resp.some(function(d){return d.id===%s})" % J(d1)))
    # azioni senza data
    pg.click("#dsB [data-ds-tab=data]"); pg.wait_for_timeout(200)
    nA = ev("CRM_DS.gruppi().data.length")
    if nA:
        # 30/11 (AU, decisione di Paolo): con una data futura si spostano solo le DA FARE; le COMPLETATE restano e il messaggio spiega perché
        q = lambda i: ev("CRM_AZ.tutte().filter(function(a){return a.id===%s})[0].quando.slice(0,10)" % J(i))
        nel = lambda i: ev("CRM_DS.gruppi().data.some(function(a){return a.id===%s})" % J(i))
        G2 = ev("CRM_DS.gruppi().data.map(function(a){return [a.id, a.esec]})")
        fatta = [x[0] for x in G2 if x[1] == "fatta"]; dafare = [x[0] for x in G2 if x[1] != "fatta"]
        if fatta:
            a1 = fatta[0]; sel(a1); pg.fill("#dsB [data-ds=data]", "2026-12-15"); pg.wait_for_timeout(200); pg.click("#dsB [data-ds-act=data]"); pg.wait_for_timeout(300)
            t = ev("(document.querySelector('.toast')||{}).textContent||''")
            chk("11a data futura a un'azione COMPLETATA: non spostata, resta da sistemare, e il messaggio spiega perché", q(a1) != "2026-12-15" and nel(a1) and "non può avere una data futura" in t)
        if dafare:
            a2 = dafare[0]; sel(a2); pg.fill("#dsB [data-ds=data]", "2026-12-15"); pg.wait_for_timeout(200); pg.click("#dsB [data-ds-act=data]"); pg.wait_for_timeout(300)
            chk("11b data futura a un'azione DA FARE: spostata e non più presunta", q(a2) == "2026-12-15" and not nel(a2))
        resto = ev("CRM_DS.gruppi().data.map(function(a){return a.id})")
        if resto:
            n0 = len(resto); sel(resto[0]); pg.click("#dsB [data-ds-act=presunta]"); pg.wait_for_timeout(300)
            chk("12 «Conferma la data presunta» la toglie dall'elenco", ev("CRM_DS.gruppi().data.length") == n0 - 1)
    else:
        chk("11 nessuna azione senza data nei dati di prova", True)
    # eliminazione in blocco nel cestino
    pg.click("#dsB [data-ds-tab=pip]"); pg.wait_for_timeout(200)
    e2 = ev("[].slice.call(document.querySelectorAll('#dsB [data-ds-id]'),0,2).map(function(c){return c.dataset.dsId})")
    for i in e2: sel(i); pg.wait_for_timeout(80)
    pg.click("#dsB [data-ds-act=elimina]"); pg.wait_for_timeout(300); pg.fill("#avM", "Doppione da importazione"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("13 «Elimina…» con il motivo: i deal vanno nel cestino", all(ev("CRM_API.eliminato(%s)" % J(i)) for i in e2) and ev("CRM_UT.cestino().filter(function(c){return c.m==='Doppione da importazione'}).length") == 2)
    pg.screenshot(path=root + "/verifica/sonda/da_sistemare.png")
    b.close()
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3]); print("ESEGUITI:", [n.split(" ")[0] for n, v in OK])
