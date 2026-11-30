# Verifica (29/11): utenti — scelta di chi usa il CRM, visibilità dei deal per utente, Impostazioni (Utenti, Team, Registro) solo per gli amministratori,
# firma delle azioni, registro (solo superamministratore), cestino filtrabile con «chi l'ha fatto» secondo il ruolo e ripristino; anagrafiche visibili a tutti.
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
    pg.goto(U + "#elenco"); pg.wait_for_timeout(900)
    chk("1 senza accesso: pagina di accesso (utente + password), nessun deal", ev("document.querySelector('#chiD').open && !!document.querySelector('#loginF [name=pw]') && document.body.classList.contains('login-on')") and ev("CRM_API.deals().length") == 0)
    chk("1b PA e CM superamministratori con password (solo impronta, niente testo in chiaro)", ev("CRM_UT.perSigla('PA').ruolo==='superadmin' && CRM_UT.perSigla('CM').ruolo==='superadmin' && !!CRM_UT.perSigla('PA').pw.h && !!CRM_UT.perSigla('CM').pw.h && !CRM_UT.perSigla('LB').pw"))
    pg.select_option("#loginF [name=u]", "U-LB"); pg.click("#loginF button[type=submit]"); pg.wait_for_timeout(300)
    chk("1c utente senza password: non entra e lo dice", ev("!document.querySelector('#loginErr').hidden") and ev("CRM_UT.io()") is None)
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300); pg.click("#utB tr[data-ut='U-LB']"); pg.fill("#utB [name=pwN]", "provaLB1"); pg.click("#utB button[type=submit]"); pg.wait_for_timeout(800)
    chk("1d il superamministratore dà una password a LB, salvata solo come impronta", ev("!!(CRM_UT.perSigla('LB').pw||{}).h") and "provaLB1" not in ev("localStorage.getItem('crm_utenti')") and "provaLB1" not in ev("localStorage.getItem('crm_registro')||''"))
    ev("CRM_UT.esci()"); pg.wait_for_timeout(1200)
    chk("1e «Esci» riporta alla pagina di accesso", ev("document.querySelector('#chiD').open") and ev("CRM_UT.io()") is None)
    pg.select_option("#loginF [name=u]", "U-LB"); pg.fill("#loginF [name=pw]", "sbagliata"); pg.click("#loginF button[type=submit]"); pg.wait_for_timeout(600)
    chk("1f password sbagliata: resta fuori", ev("!document.querySelector('#loginErr').hidden") and ev("CRM_UT.io()") is None)
    pg.fill("#loginF [name=pw]", "provaLB1"); pg.click("#loginF button[type=submit]"); pg.wait_for_timeout(1500)
    chk("1g password giusta: LB entra", ev("CRM_UT.io() && CRM_UT.io().sigla") == "LB")
    chk("1h dopo l'accesso si parte dalla Pipeline (area Deal)", ev("!!document.querySelector('#vPipeline') && getComputedStyle(document.querySelector('#vPipeline')).display !== 'none' && document.querySelector('#rDeal').classList.contains('on')"))
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    nTot = ev("CRM_API.tuttiDeals().length")
    chk("2 PA: superamministratore, vede tutti i deal", ev("CRM_UT.io().sigla") == "PA" and ev("CRM_API.deals().length") == nTot and nTot > 300)
    chk("3b il Cestino ha la sua icona, subito sopra la sigla, e si apre per tutti", ev("document.querySelector('#rCest').nextElementSibling.id") == "rIo" and (ev("document.querySelector('#rCest').click(), document.querySelector('#cesD').open") is True))
    ev("document.querySelector('#cesD').close()")
    chk("3 la sigla è nella colonna a sinistra, Team non c'è più", ev("document.querySelector('#rIo').textContent.trim()") == "PA" and not ev("!!document.querySelector('#rTeam')"))
    pg.click("#rImpost"); pg.wait_for_selector(".ctx"); V = ev("[].map.call(document.querySelectorAll('.ctx > button'),function(b){return [b.querySelector('span').textContent,b.disabled]})")
    chk("4 Impostazioni (superamministratore): Da sistemare, Persone e accessi, Esporta dati, Team (in arrivo), Registro", [x[0] for x in V] == ["Da sistemare", "Persone e accessi", "Esporta dati", "Team", "Registro"] and V[3][1] and not V[4][1] and not V[2][1] and not V[1][1] and not V[0][1])   # 30/11: «Esporta dati» c'è dal 29/11 sera
    pg.keyboard.press("Escape")
    nAnagPA = ev("CRM_ANAG.righe ? CRM_ANAG.righe('az').length : -1")
    # firma delle azioni
    d0 = ev("CRM_API.deals().filter(function(d){return d.resp==='Alberto Cardile' && d.collab.indexOf('Luca Balbiano')<0 && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto' && d.pl[0]!=='Non assegnati' && CRM_AZ.perDeal(d.id).some(function(a){return a.tipo!=='forz'})})[0].id")
    ev("CRM_AZ.forzatura(%s, {k:'vecchia', titolo:'Prova firma', da:'', a:'', motivo:'x'})" % J(d0))
    chk("5 un'azione nuova porta la firma di chi la registra", ev("CRM_AZ.perDeal(%s).some(function(a){return a.oggetto==='Prova firma' && a.autore==='U-PA'})" % J(d0)))
    chk("6 il registro annota la scrittura con l'utente", ev("CRM_UT.registro().some(function(r){return r.k==='crm_azioni' && r.u==='U-PA'})"))
    # LB: solo i suoi
    pg.goto(U + "?utente=LB#elenco"); pg.wait_for_timeout(1000)
    chk("7 LB vede solo i deal di cui è responsabile o collaboratore", ev("CRM_API.deals().length") > 0 and ev("CRM_API.deals().every(function(d){return d.resp==='Luca Balbiano'||d.collab.indexOf('Luca Balbiano')>=0})") and ev("CRM_API.deals().length") < nTot)
    # 30/11 notte (Paolo): ognuno apre il PROPRIO registro (senza il filtro «Chi» e senza le righe degli altri); quello intero è del superamministratore
    chk("8 per LB le Impostazioni sono spente; il registro che apre è il suo (niente filtro «Chi», nessuna riga di altri)", ev("document.querySelector('#rImpost').getAttribute('aria-disabled')") == "true" and ev("CRM_UT.apriRegistro(), document.querySelector('#regD').open && !document.querySelector('#regB [data-rg=u]')") is True and ev("CRM_UT.registro().filter(function(x){return x.u && x.u !== 'U-LB'}).length === 0 || [].every.call(document.querySelectorAll('#regB tbody tr'), function(r){return r.children[1].textContent === 'LB'})") is True)
    ev("document.querySelector('#regD').close()")
    chk("9 Contatti e Aziende: LB vede tutte le aziende", ev("CRM_ANAG.righe ? CRM_ANAG.righe('az').length : -1") == nAnagPA)
    chk("10 le azioni dei deal che non vede non compaiono", not ev("CRM_AZ.tutte().some(function(a){return a.deal===%s})" % J(d0)))
    # PA dà a LB la visibilità sui deal di AC e sui non assegnati
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300); pg.click("#utB tr[data-ut='U-LB']"); pg.wait_for_timeout(200)
    pg.check("#utB [data-vede='AC']"); pg.check("#utB [name=nonAss]"); pg.click("#utB button[type=submit]"); pg.wait_for_timeout(300)
    chk("11 il superamministratore salva la visibilità di LB", ev("CRM_UT.perSigla('LB').vede.indexOf('AC')>=0 && CRM_UT.perSigla('LB').nonAss"))
    pg.goto(U + "?utente=LB#elenco"); pg.wait_for_timeout(1000)
    chk("12 ora LB vede anche i deal di AC e i non assegnati", ev("CRM_API.deals().some(function(d){return d.id===%s})" % J(d0)) and ev("CRM_API.deals().some(function(d){return d.pl[0]==='Non assegnati' && d.resp!=='Luca Balbiano'})"))
    # 30/11 notte tardi (011): LB controlla AC (agisce da responsabile sui suoi deal); dove LB è solo a supporto vede e basta
    chk("12b LB modifica i deal di cui AC (persona che controlla) è responsabile", ev("CRM_API.deals().filter(function(d){return d.resp==='Alberto Cardile'}).every(function(d){return CRM_UT.modifica(d)})"))
    dx = None
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    dx = ev("(CRM_API.deals().filter(function(d){return d.resp && d.resp!=='Luca Balbiano' && d.resp!=='Alberto Cardile' && d.pl[0]!=='Non assegnati' && !(d.collab||[]).length})[0]||{}).id")
    ev("CRM_API.setCampo(%s, 'collab', ['Luca Balbiano'])" % J(dx)); pg.wait_for_timeout(300)
    pg.goto(U + "?utente=LB#elenco"); pg.wait_for_timeout(1000)
    chk("12c LB a supporto di un deal di un altro: lo vede ma non lo modifica", ev("(function(){var d=CRM_API.deals().filter(function(x){return x.id===%s})[0]; return !!d && !CRM_UT.modifica(d)})()" % J(dx)))
    ev("CRM_API.scheda(%s)" % J(dx)); pg.wait_for_timeout(500)
    chk("12d la scheda è in sola lettura (niente matita, stato bloccato, niente Sposta, niente barra Stato)",
        ev("!!document.querySelector('#schB .sch-ro') && !document.querySelector('#schB [data-sv=m]') && [].every.call(document.querySelectorAll('#schB select[data-pip]'), function(s){return s.disabled}) && !document.querySelector('#schB [data-sp]') && document.querySelector('#schBar').innerHTML===''"))
    ev("document.querySelector('#schB').closest('dialog').close()")
    # cestino: PA elimina un'azione; LB vede «il responsabile del programma»
    a1 = ev("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo!=='forz'})[0]" % J(d0))
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    if a1:
        ev("CRM_AZ.nuova(%s, {id:%s, modifica:true})" % (J(d0), J(a1["id"]))); pg.wait_for_timeout(500)
        ev("document.querySelector('#azAnn') && document.querySelector('#azAnn').click()"); pg.wait_for_timeout(300)
        if ev("document.querySelector('#avD').open"): pg.fill("#avM", "Prova cestino"); pg.click("#avSi"); pg.wait_for_timeout(400)
    chk("13 l'azione eliminata è nel cestino con motivo e autore", ev("CRM_UT.cestino().some(function(c){return c.tipo==='azione' && c.m==='Prova cestino' && c.u==='U-PA'})"))
    pg.goto(U + "?utente=LB#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriCestino()"); pg.wait_for_timeout(300)
    chk("14 per LB (utente) il cestino dice «il responsabile del programma», senza nome", "il responsabile del programma" in pg.inner_text("#cesB") and "Paolo Astrua" not in pg.inner_text("#cesB") and not ev("!!document.querySelector('#cesB [data-cs=u]')"))
    # un'eliminazione di LB: AC (utente) non sa chi; un amministratore sì
    ev("CRM_UT.cestina({tipo:'ct', rif:'Prova Contatto', t:'Prova Contatto'})")
    pg.goto(U + "?utente=AC#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriCestino()"); pg.wait_for_timeout(300)
    chk("15 per un utente: chi ha eliminato resta nascosto", "Luca Balbiano" not in pg.inner_text("#cesB"))
    ev("document.querySelector('#cesD').close()")
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(900)
    ev("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300); pg.click("#utB tr[data-ut='U-AC']"); pg.select_option("#utB [name=tipo]", "admin"); pg.click("#utB button[type=submit]"); pg.wait_for_timeout(300)   # 30/11 notte: «Tipo di utente» al posto di «Ruolo»
    pg.goto(U + "?utente=AC#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriCestino()"); pg.wait_for_timeout(300)
    chk("16 per un amministratore: chi ha eliminato si vede, e c'è il filtro «Chi»", "Luca Balbiano" in pg.inner_text("#cesB") and ev("!!document.querySelector('#cesB [data-cs=u]')"))
    pg.click("#rImpost"); pg.wait_for_selector(".ctx"); V2 = ev("[].map.call(document.querySelectorAll('.ctx > button'),function(b){return [b.querySelector('span').textContent,b.disabled]})"); pg.keyboard.press("Escape")
    chk("17 Admin: Impostazioni con Persone e accessi e «Il mio registro» (il registro intero è solo del superamministratore)", V2 and V2[0] == ["Persone e accessi", False] and V2[-1] == ["Il mio registro", False])
    # ripristino dell'azione dal cestino
    pg.goto(U + "?utente=PA#elenco"); pg.wait_for_timeout(1000)
    ev("CRM_UT.apriCestino()"); pg.wait_for_timeout(300); pg.select_option("#cesB [data-cs=tipo]", "azione"); pg.wait_for_timeout(200)
    pg.wait_for_timeout(300)
    if pg.locator("#cesB [data-rip]").count(): pg.locator("#cesB [data-rip]").first.click(); pg.wait_for_timeout(900)   # attese più larghe: sotto carico era lenta
    chk("18 «Ripristina» rimette l'azione e la voce passa a «Ripristinato»", a1 is not None and ev("CRM_AZ.perDeal(%s).some(function(a){return a.id===%s})" % (J(d0), J(a1["id"]))) and ev("CRM_UT.cestino().some(function(c){return c.tipo==='azione' && c.stato==='ripristinato' && c.ru==='U-PA'})"))
    pg.screenshot(path=root + "/verifica/sonda/utenti_cestino.png")
    b.close()
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
