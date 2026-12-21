# Verifica (21/12/2026, Paolo): «una persona non può modificare, eliminare, cancellare un'azione mail mandata da un collega».
# Un'azione con la mail mandata dal CRM (azione.posta) di un altro autore: menu con Modifica, Stato, Sposta data, Elimina spenti
# («Mail di …»); interruttore spento e niente matita; nel pannello si apre solo in visualizzazione; trascinamento rifiutato;
# esito (Registra risposta) ancora possibile. La propria mail e quella vista dal superadmin restano modificabili.
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    ev = pg.evaluate
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    # un utente non superadmin con un deal attivo che può modificare
    cand = ev("CRM_UT.utenti().filter(function(u){return u.attivo && u.ruolo!=='superadmin' && u.sigla}).map(function(u){return u.sigla})")
    io = None; a = None
    for s in cand:
        pg.goto("file://" + root + "/CRM.html?utente=" + s); pg.wait_for_timeout(700)
        a = ev("""(function(){var l=CRM_AZ.tutte().filter(function(a){var d=a.deal&&CRM_API.deals().filter(function(x){return x.id===a.deal})[0];
          return a.dir!=='in' && a.tipo!=='forz' && !a.ann && a.esec==='fatta' && d && d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto' && !(CRM_UT.solaLettura&&CRM_UT.solaLettura(d)) && !(CRM_API.sospeso&&CRM_API.sospeso(d.id))});
          return l[0]?{id:l[0].id,deal:l[0].deal}:null})()""")
        if a: io = s; break
    chk("0 c'è un utente non superadmin con un'azione completata su un deal che può modificare", a)
    def rc(sel):
        return ev("(function(){var el=document.querySelector(%s); if(!el) return false; var r=el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5})); return true})()" % J(sel))
    voci = lambda: ev("[].map.call(document.querySelectorAll('.ctx:not(.ctx-sub) > button'),function(b){return [b.querySelector('span').textContent, b.disabled, (b.querySelector('.ctx-hint')||{}).textContent||'']})")
    def voce(lab): return ([v for v in voci() if v[0] == lab] or [[lab, None, ""]])[0]
    chiudi = lambda: (pg.keyboard.press("Escape"), pg.wait_for_timeout(120))
    if a:
        altro = ev("CRM_UT.utenti().filter(function(u){return u.id!==CRM_UT.ioId()})[0]")
        def rendi(autore):
            ev("""(function(){var a=CRM_AZ.tutte().filter(function(x){return x.id===%s})[0]; a.tipo='email'; a.dir='out'; a.oggetto='Mail del collega';
              a.posta={modo:'invia',a:[{nome:'Anna',email:'anna@esempio.it'}],cc:[],conv:'C1',idInt:'<i1>'}; a.autore=%s; CRM_AZ.ridisegna();})()""" % (J(a["id"]), J(autore)))
        rendi(altro["id"])
        ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
        sel = '#sch [data-az-open="%s"]' % a["id"]
        rc(sel); pg.wait_for_timeout(150)
        chk("1 mail di un collega: Modifica, Stato, Sposta data, Elimina spenti, col nome di chi l'ha mandata",
            all(voce(x)[1] for x in ("Modifica", "Stato", "Sposta data", "Elimina azione…")) and altro["nome"] in voce("Modifica")[2])
        chk("2 Gestisci (esito) resta attivo", voce("Gestisci")[1] is False)
        chiudi()
        n0 = ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].testo" % J(a["id"]))
        # pannello: si apre solo in visualizzazione, la matita è spenta
        ev("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
        ev("(function(){var el=document.createElement('button'); el.setAttribute('data-az-act','modifica'); el.setAttribute('data-az-id',%s); document.body.appendChild(el); el.click(); el.remove(); return true})()" % J(a["id"]))
        pg.wait_for_timeout(300)
        chk("3 «modifica» rifiutata con il messaggio", "l\u2019ha mandata" in ev("document.body.innerText") and not ev("document.body.classList.contains('az-mod')"))
        ev("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
        ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
        ev("document.querySelector(%s).click()" % J(sel)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(300)
        chk("4 nel pannello: solo visualizzazione, matita spenta, interruttore dello stato spento",
            ev("!!document.querySelector('#azP [data-vm=m][disabled]')") and not ev("document.body.classList.contains('az-mod')")
            and ev("(function(){var l=document.querySelectorAll('#azP .azt-sw [data-az-act]');return l.length>0&&[].every.call(l,function(b){return b.disabled})})()"))
        chk("5 l'azione non è cambiata", ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].testo" % J(a["id"])) == n0 and not ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].ann" % J(a["id"])))
        ev("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
        # la propria mail resta modificabile
        rendi(ev("CRM_UT.ioId()"))
        ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
        rc(sel); pg.wait_for_timeout(150)
        chk("6 la propria mail: Modifica, Stato ed Elimina attivi", not voce("Modifica")[1] and not voce("Stato")[1] and not voce("Elimina azione…")[1])
        chiudi()
        # il superadmin modifica anche la mail di un collega
        rendi(altro["id"])
        pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
        ev("""(function(){var a=CRM_AZ.tutte().filter(function(x){return x.id===%s})[0]; a.tipo='email'; a.dir='out'; a.posta={modo:'invia',a:[],cc:[]}; a.autore=%s; CRM_AZ.ridisegna();})()""" % (J(a["id"]), J(ev("CRM_UT.utenti().filter(function(u){return u.sigla===%s})[0].id" % J(io)))))
        ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
        rc(sel); pg.wait_for_timeout(150)
        chk("7 il superadmin: Modifica attiva anche sulla mail di un collega", not voce("Modifica")[1])
        chiudi()
        # 21/12 (Paolo): esito con «Collega ▾» (Risposta · Follow-up, con le icone) e «⛔ Fail»; niente «In attesa»
        g = ev("[].map.call(document.querySelectorAll(%s+' .az-es3 button'),function(b){return b.innerText.trim()})" % J(sel))
        chk("8 riga: solo «Collega ▾» e «⛔ Fail», niente «In attesa»", g == ["Collega \u25BE", "\u26D4 Fail"] and "In attesa" not in ev("document.querySelector(%s).innerText" % J(sel)))
        ev("document.querySelector(%s+' [data-az-act=collega]').click()" % J(sel)); pg.wait_for_timeout(150)
        m = ev("[].map.call(document.querySelectorAll('.ctx:not(.ctx-sub) > button'),function(b){return [b.querySelector('span').textContent, !!b.querySelector('svg')]})")
        chk("9 «Collega» apre Risposta e Follow-up, ognuna con la sua icona", [x[0] for x in m] == ["Risposta", "Follow-up"] and all(x[1] for x in m))
        os_ = __import__("os"); os_.makedirs(os_.path.join(root, "strumenti", "shot"), exist_ok=True); pg.screenshot(path=os_.path.join(root, "strumenti", "shot", "collega.png"))
        pg.locator(".ctx > button", has_text="Risposta").click(); pg.wait_for_timeout(200)
        chk("10 Risposta apre la registrazione della risposta", ev("!!document.querySelector('#rsD[open]')"))
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
