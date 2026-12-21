# Verifica: azioni in entrata (ricevute) sempre «In attesa di risposta»; Lascia in sospeso · Follow-up · Fail; riapertura = Revisione; Standby
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    # il default di una nuova azione è «da fare»: nelle prove, salvando dal modulo si segna «Fatta» (data non futura) e si conferma l'avviso
    _c0 = pg.click
    def _cf(sel, **k):
        if sel == "#azSalva":
            pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); var q=document.querySelector('#azPL [data-f=quando]'); if(c && !c.checked && q && q.value && new Date(q.value)<=new Date()){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()")
            r = _c0(sel, **k); pg.wait_for_timeout(250)
            pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); var r=document.querySelector('#azRetro'); if(b && r && !r.hidden) b.click();})()")
            return r
        return _c0(sel, **k)
    pg.click = _cf

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    J = json.dumps
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    d1, d2 = ids[0], ids[1]
    def rec(d): return pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.dir==='in'}).sort(function(x,y){return x.id<y.id?1:-1}).map(function(a){return {id:a.id,e:(CRM_AZ.inAttesa(a.id)?'pianificata':'fatta'),c:CRM_AZ.chiusaDi(a.id),t:a.testo}})" % J(d))
    def nuova_in(d, testo):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=in]'); pg.fill('#azPL [data-f=testo]', testo); pg.click("#azSalva"); pg.wait_for_timeout(400)
    # 1) ricevuta nuova: sempre da rispondere
    nuova_in(d1, "Ha scritto: ci interessa")
    r = rec(d1); chk("1 ricevuta da rispondere", len(r) == 1 and r[0]["e"] == "pianificata")
    i1 = r[0]["id"]
    sel = '#azP .az-r[data-azr="%s"]' % i1
    pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
    chk("badge Attende risposta", "ATTENDE RISPOSTA" in pg.evaluate("document.querySelector(%s).innerText" % J(sel)))
    chk("tre voci, Lascia in sospeso attiva", pg.evaluate("(function(){var b=document.querySelectorAll(%s+' .az-es3 button');return [].map.call(b,function(x){return x.innerText+':'+x.classList.contains('on')}).join('|')})()" % J(sel)) == "Lascia in sospeso:true|Follow-up:false|⛔ Fail:false")
    chk("nessun 'in ritardo' sulla ricevuta", "In ritardo" not in pg.evaluate("document.querySelector(%s).innerText" % J(sel)))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    chk("in Agenda (Da fare) compare", pg.evaluate("[].some.call(document.querySelectorAll('#vAz2 .az-r'),function(r){return r.dataset.azr===%s})" % J(i1)))
    # 2) Follow-up: nuova azione che chiude la ricevuta
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d1)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.click(sel + ' [data-az-act=followup]'); pg.wait_for_timeout(300)
    chk("blocco chiusura ricevute visibile e acceso", pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fprec]');return !!c && c.checked})()"))
    pg.fill('#azPL [data-f=testo]', "Grazie, vi mando la proposta"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    r = rec(d1); chk("2 ricevuta chiusa dal follow-up", r[0]["e"] == "fatta" and r[0]["c"] == "followup")
    chk("badge Follow-up", "Follow-up" in pg.evaluate("document.querySelector(%s).innerText" % J(sel)))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # 3) nota: il blocco c'è ma è spento
    nuova_in(d2, "Ci scrive per un preventivo")
    i2 = rec(d2)[0]["id"]
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d2)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click("#azTB"); pg.click('#azTL2 [data-tv=nota]'); pg.wait_for_timeout(200)
    chk("con una Nota il blocco è spento", pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fprec]');return !!c && !c.checked})()"))
    pg.fill('#azPL [data-f=testo]', "Nota interna"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    chk("la nota non chiude la ricevuta", rec(d2)[0]["e"] == "pianificata")
    # 4) Fail: popup col motivo precompilato, deal in fail
    sel2 = '#azP .az-r[data-azr="%s"]' % i2
    pg.click(sel2 + ' [data-az-act=infail]'); pg.wait_for_selector("#rsD[open]")
    chk("motivo precompilato dal testo", pg.evaluate("document.querySelector('#rsF [name=testo]').value") == "Ci scrive per un preventivo")
    pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(500)
    stt = pg.evaluate("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))})(%s)" % J(d2))
    r = rec(d2); chk("4 deal in fail e ricevuta chiusa come causa", stt == "perso" and r[0]["e"] == "fatta" and r[0]["c"] == "fail")
    # 5) riaprire = annullare l'azione che l'ha gestita (qui la nota «Causa del fail»): nota automatica «Azione annullata», nessun popup
    fn = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.deriv==='failnota'}).map(function(a){return a.id})[0]" % J(d2))
    pg.evaluate("CRM_AZ.elimina(%s)" % J(fn)); pg.wait_for_timeout(300)
    chk("riapertura senza popup", pg.evaluate("!document.querySelector('#avD[open]')"))
    sw = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.tipo==='forz'}).map(function(a){return [a.oggetto,a.testo]})" % J(d2))
    R["swap_riapertura"] = sw
    chk("5 ricevuta non più gestita + nota automatica Azione annullata", not pg.evaluate("CRM_AZ.gestita(%s)" % J(i1 if False else rec(d2)[0]["id"])) and any(x[0] == "Azione annullata" for x in sw))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # 6) Registra risposta (dall'uscita) crea una ricevuta da rispondere
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d1)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.fill('#azPL [data-f=testo]', "Messaggio uscita"); pg.click("#azSalva"); pg.wait_for_timeout(400)
    ao = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.dir==='out' && a.testo==='Messaggio uscita'})[0].id" % J(d1))
    pg.click('#azP .az-r[data-azr="%s"] [data-az-act=collega]' % ao); pg.locator(".ctx > button", has_text="Risposta").click(); pg.wait_for_selector("#rsD[open]"); pg.fill("#rsF [name=testo]", "Risposta del cliente"); pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(500)
    rr = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.deriv==='risp'}).map(function(a){return [CRM_AZ.inAttesa(a.id)?'pianificata':'fatta',a.testo]})" % J(d1))
    chk("6 risposta registrata = ricevuta da rispondere", ["pianificata", "Risposta del cliente"] in rr)
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # 7) Standby al posto di Sospeso
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(d1)); pg.wait_for_selector("#sch[open]")
    tx = pg.evaluate("document.querySelector('#sch').innerText + ' ' + document.querySelector('#schBar').textContent")
    chk("7 'Standby' nella scheda, niente 'Sospeso'", "Standby" in tx and "Sospeso" not in tx and "sospensione" not in tx)
    R["ERR"] = ERR; R["checks"] = OK
    print(json.dumps(R, ensure_ascii=False)); print("FALLITI:", [n for n, v in OK if not v])
