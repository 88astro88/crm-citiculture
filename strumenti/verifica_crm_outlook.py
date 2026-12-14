# Verifica: eventi del calendario Outlook nelle viste Settimana e Mese (4/12/2026, voce 72, primo passo: sola lettura).
# Pagina offline (CRM.html) con un CRM_DB finto che risponde come il database (crm_outlook_stato, crm_outlook_eventi) e come la
# funzione «ms-collega»; poi si carica il vero outlook.js. Nessuna rete, nessun Microsoft.
import sys, os, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []; J = json.dumps
def chk(n, v): OK.append((n, bool(v)))
FINTO = """(function(){
  var p=function(n){return ('0'+n).slice(-2)}, d=function(k){var x=new Date();x.setDate(x.getDate()+k);return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())};
  var oggi=d(0), dom=d(1), mese=d(35);
  window.__chiamate=[]; window.__aperti=[]; window.open=function(u){window.__aperti.push(u)};
  window.__stato={collegato:true,email:'paolo@citiculture.it',sincronizzato_il:new Date().toISOString()};
  window.__ev=[
    {id:'e1',titolo:'OL riunione',inizio:oggi+' 10:00',fine:oggi+' 11:00',tutto:false,web:'https://outlook.office.com/e1'},
    {id:'e2',titolo:'OL ferie',inizio:oggi+' 00:00',fine:dom+' 00:00',tutto:true,web:'https://outlook.office.com/e2'},
    {id:'e3',titolo:'OL sera',inizio:oggi+' 23:00',fine:oggi+' 23:30',tutto:false},
    {id:'e4',titolo:'',privato:true,inizio:oggi+' 15:00',fine:oggi+' 16:00',tutto:false},
    {id:'e5',titolo:'OL lontano',inizio:mese+' 09:00',fine:mese+' 10:00',tutto:false},
    {id:'e7',titolo:'OL futuro',inizio:d(3)+' 10:00',fine:d(3)+' 11:00',tutto:false},
    {id:'e6',titolo:'OL passato',inizio:d(-2)+' 15:00',fine:d(-2)+' 16:00',tutto:false,luogo:'Torino',part:['nessuno@esempio.it']}];
  window.CRM_DB={schema:'prova',solaLettura:false,
    rpc:function(n,a){window.__chiamate.push(n);return Promise.resolve(n==='crm_outlook_stato'?window.__stato:n==='crm_outlook_eventi'?window.__ev:null)},
    funzione:function(n,c){window.__chiamate.push(n+':'+c.azione+(c.forza?':forza':''));(window.__corpi=window.__corpi||[]).push(c);return Promise.resolve(c.azione==='sincronizza'?{ok:true,collegato:true,saltato:!c.forza,eventi:5}:c.azione==='evento'?{ok:true,id:'nuovo1',web:''}:{ok:true})}};
  window.__oggi=oggi;
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.click("#rAzioni"); pg.click("#bAz2S"); pg.wait_for_timeout(300)
    n0 = pg.evaluate("document.querySelector('#az2Conta').textContent")
    pg.evaluate(FINTO); pg.add_script_tag(path=os.path.join(root, "outlook.js")); pg.wait_for_timeout(500)
    oggi = pg.evaluate("window.__oggi")
    sel = lambda: pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .ol-sel button'),function(b){return [b.dataset.olmodo,b.getAttribute('aria-pressed'),b.disabled]})")
    chk("0a selettore nella barra, di partenza «Solo task»", sel() == [["task", "true", False], ["tutti", "false", False], ["mio", "false", False]])
    chk("0b con «Solo task» nessun impegno nelle viste", pg.evaluate("document.querySelectorAll('#vAz2 .ol-ev').length") == 0)
    pg.click('#vAz2 [data-olmodo="tutti"]'); pg.wait_for_timeout(300)
    chk("0c «Tutti gli impegni» acceso e ricordato", sel()[1][1] == "true" and pg.evaluate("localStorage.getItem('crm_outlook_modo')") == "tutti")
    cella = lambda sel: pg.evaluate("(function(s){return [].map.call(document.querySelectorAll(s+' .ol-ev'),function(x){return x.textContent})})(%s)" % J(sel))
    chk("1 Settimana: la riunione delle 10 nella fascia delle 10 di oggi", any("OL riunione" in t for t in cella('#vAz2 .wk-c[data-g="%s"][data-hh="10"]' % oggi)))
    chk("2 evento di tutto il giorno in «Senza orario»", any("OL ferie" in t for t in cella('#vAz2 .wk-cs[data-g="%s"]' % oggi)))
    chk("3 evento delle 23 nella fascia delle 23, non in «Senza orario»", any("OL sera" in t for t in cella('#vAz2 .wk-c[data-g="%s"][data-hh="23"]' % oggi)) and not any("OL sera" in t for t in cella('#vAz2 .wk-cs')))
    chk("4 evento senza titolo e privato: «Privato»", any("Privato" in t for t in cella('#vAz2 .wk-c[data-g="%s"][data-hh="15"]' % oggi)))
    chk("5 il conteggio delle azioni non cambia", pg.evaluate("document.querySelector('#az2Conta').textContent") == n0)
    chk("6 gli eventi sono riquadri distinti (ol-ev) e non azioni (niente data-azid)", pg.evaluate("[].every.call(document.querySelectorAll('#vAz2 .ol-ev'),function(x){return !x.dataset.azid})") and pg.evaluate("document.querySelectorAll('#vAz2 .ol-ev').length") >= 4)
    voci = lambda: pg.evaluate("[].map.call(document.querySelectorAll('.ctx button'),function(b){return b.querySelector('span').textContent})")
    pg.click('#vAz2 .ol-ev[data-olid="e1"]'); pg.wait_for_timeout(300)
    chk("7 clic (7/12): menu «Salva come azione» / «Apri in Outlook», non il pannello", voci() == ["Salva come azione", "Apri in Outlook"] and not pg.evaluate("!!document.querySelector('#azP[open]')"))
    pg.evaluate("[].filter.call(document.querySelectorAll('.ctx button'),function(b){return /Apri in Outlook/.test(b.textContent)})[0].click()"); pg.wait_for_timeout(200)
    chk("7b «Apri in Outlook» apre l'evento", pg.evaluate("window.__aperti[0]") == "https://outlook.office.com/e1")
    pg.click('#vAz2 .ol-ev[data-olid="e1"]', button="right"); pg.wait_for_timeout(300)   # 8/12 (Paolo): le stesse voci anche col tasto destro
    chk("7c tasto destro sull'evento: lo stesso menu", voci() == ["Salva come azione", "Apri in Outlook"]); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    pg.click('#vAz2 .ol-ev[data-olid="e3"]'); pg.wait_for_timeout(200)
    chk("8 evento senza indirizzo: solo «Salva come azione»", voci() == ["Salva come azione"]); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    # 7/12: «Salva come azione» su un evento futuro → task (DA FARE), Meeting, titolo nella descrizione
    pg.evaluate("CRM_AZ.daEvento(window.__ev.filter(function(e){return e.id==='e7'})[0])"); pg.wait_for_timeout(400)   # come la voce del menu (l'evento può stare in un'altra settimana)
    d3 = pg.evaluate("window.__ev.filter(function(e){return e.id==='e7'})[0].inizio.slice(0,10)")
    chk("8a «Salva come azione» apre il pannello già compilato (Meeting, data, titolo, DA FARE)", pg.evaluate("!!document.querySelector('#azP[open]')") and pg.evaluate("document.querySelector('#azPL [data-f=tipo]').value") == "meeting" and pg.evaluate("document.querySelector('#azPL [data-f=quando]').value") == d3 + "T10:00" and pg.evaluate("document.querySelector('#azPL [data-f=testo]').value") == "OL futuro" and pg.evaluate("document.querySelector('#azPL [data-f=esec]').value") == "pianificata")
    d1 = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    pg.evaluate('d=>CRM_AZ.scegliDeal(d)', d1); pg.wait_for_timeout(200)
    pg.click("#azSalva"); pg.wait_for_timeout(400)
    a1 = pg.evaluate("CRM_AZ.tutte().filter(function(a){return a.olEv==='e7'})[0]||null")
    chk("8b salvata come task sul deal scelto, con il legame all'evento", a1 is not None and a1["esec"] == "pianificata" and a1["deal"] == d1 and a1["quando"] == d3 + " 10:00")
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    chk("8c l'evento diventato azione non compare più tra gli eventi Outlook", "e7" not in pg.evaluate("CRM_OUTLOOK.eventi(%s,%s).map(function(x){return x.ev.id})" % (J(d3), J(d3))) and "e1" in pg.evaluate("CRM_OUTLOOK.eventi(window.__oggi,window.__oggi).map(function(x){return x.ev.id})"))
    # evento passato → COMPLETATA, con l'avviso «completata nel passato»
    pg.evaluate("CRM_AZ.daEvento(window.__ev.filter(function(e){return e.id==='e6'})[0])"); pg.wait_for_timeout(400)
    chk("8d evento passato: COMPLETATA, luogo nella descrizione", pg.evaluate("document.querySelector('#azPL [data-f=esec]').value") == "fatta" and "Torino" in pg.evaluate("document.querySelector('#azPL [data-f=testo]').value"))
    pg.evaluate('d=>CRM_AZ.scegliDeal(d)', d1); pg.wait_for_timeout(200); pg.click("#azSalva"); pg.wait_for_timeout(300)
    chk("8e chiede «completata nel passato»", "COMPLETATA nel passato" in pg.evaluate("(document.querySelector('#azRetro')||{}).innerText||''"))
    pg.click("#azCpSi"); pg.wait_for_timeout(400)
    a6 = pg.evaluate("CRM_AZ.tutte().filter(function(a){return a.olEv==='e6'})[0]||null")
    chk("8f salvata completata alla data dell'evento", a6 is not None and a6["esec"] == "fatta" and a6["quando"].endswith(" 15:00") and a6["quando"] < pg.evaluate("window.__oggi"))
    pg.evaluate("document.querySelector('#cfD').open && document.querySelector('#cfD').close(); document.querySelector('#azP').open && document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # «Nuovo evento»: «+ Evento» nella barra, pulsante sdoppiato nel pannello, modulo senza promemoria
    chk("8g «+ Evento» accanto a «+ Azione»", pg.evaluate("!!document.querySelector('#az2Nuovo + #az2Evento')"))
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d1)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    chk("8h nel pannello due pulsanti della stessa larghezza: «Aggiungi azione» | «Aggiungi evento semplice»", pg.evaluate("(function(){var a=document.querySelector('#azPL .az-add2 #azAdd'),e=document.querySelector('#azPL .az-add2 #azEvt');return !!a&&!!e&&Math.abs(a.getBoundingClientRect().width-e.getBoundingClientRect().width)<2&&/Aggiungi evento semplice/.test(e.textContent)})()"))
    pg.click("#azEvt"); pg.wait_for_timeout(300)
    chk("8i il modulo dell'evento si apre nel pannello (nessuna finestra sopra), promemoria spento", pg.evaluate("!!document.querySelector('#azPL #olF') && !document.querySelector('#olD') && document.querySelectorAll('dialog[open]').length===1 && document.querySelector('#azEvt').getAttribute('aria-expanded')==='true' && !document.querySelector('#azPL .az-sw')") and not pg.evaluate("document.querySelector('#olF').elements.promemoria.checked"))
    chk("8i2 stessa larghezza del modulo dell'azione", pg.evaluate("Math.abs(document.querySelector('#olF').getBoundingClientRect().width - document.querySelector('#azPL').getBoundingClientRect().width) < 2"))
    H = "[document.querySelector('#azAdd'),document.querySelector('#azEvt')].map(function(e){var b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join('x')})"   # 8/12: anche posizione e larghezza
    hs = [pg.evaluate(H)]; pg.click("#azEvt"); pg.wait_for_timeout(200); hs.append(pg.evaluate(H)); pg.click("#azAdd"); pg.wait_for_timeout(300); hs.append(pg.evaluate(H)); pg.click("#azAdd"); pg.wait_for_timeout(200); pg.click("#azEvt"); pg.wait_for_timeout(200)
    chk("8i3 i due pulsanti non si muovono né cambiano misura con evento aperto, tutto chiuso, azione aperta (%s)" % hs, hs[0] == hs[1] == hs[2] and len(set(x.split("x", 2)[2] for x in hs[0])) == 1)   # 7/12 e 8/12 (Paolo): stessa altezza, stessa larghezza, fermi
    CS = "(function(s){var e=document.querySelector(s),c=getComputedStyle(e);return [c.backgroundColor,c.opacity]})"
    ev_, az_ = pg.evaluate(CS + "('#azEvt')"), pg.evaluate(CS + "('#azAdd')")
    chk("8i4 si vede quale è aperto: evento pieno di blu, «Aggiungi azione» spento (%s %s)" % (ev_, az_), ev_[0] not in ("rgba(0, 0, 0, 0)", "transparent") and ev_[1] == "1" and az_[0] in ("rgba(0, 0, 0, 0)", "transparent") and float(az_[1]) < 1)
    chk("8i5 niente frase di spiegazione; in cima la spunta «Collega a Deal» col fulmine, ricerca nascosta", not pg.evaluate("!!document.querySelector('#olF p.hint')") and pg.evaluate("(function(){var l=document.querySelector('#olF [name=collega]').closest('label');return /Collega a Deal/.test(l.textContent)&&!!l.querySelector('svg')&&document.querySelector('#olF .ol-dl').hidden})()"))
    pg.click("#olF [name=collega] + i"); pg.wait_for_timeout(200)
    t1 = pg.evaluate("CRM_API.deals().filter(function(d){return d.id===%s})[0]" % J(d1))
    pg.fill("#olF .dl-q", t1["titolo"][:6]); pg.wait_for_timeout(200)
    ops = pg.evaluate("[].map.call(document.querySelectorAll('#olF .dl-o'),function(o){return [o.dataset.dlid,o.textContent]})")
    chk("8i6 spuntata: barra di ricerca; risultati «Titolo (Pipeline)»", pg.evaluate("!document.querySelector('#olF .ol-dl').hidden && document.querySelector('#olF .dl-q').type==='search' && !document.querySelector('#olF select[name=deal]')") and any(o[0] == d1 and o[1] == "%s (%s)" % (t1["titolo"], ", ".join(t1["pl"])) for o in ops))
    pg.click('#olF .dl-o[data-dlid="%s"]' % d1); pg.wait_for_timeout(200)
    chk("8i7 scelto il deal: nel campo «Titolo (Pipeline)»", pg.evaluate("document.querySelector('#olF [name=deal]').value") == d1 and pg.evaluate("document.querySelector('#olF .dl-q').value") == "%s (%s)" % (t1["titolo"], ", ".join(t1["pl"])) and pg.evaluate("document.querySelector('#olF .dl-l').hidden"))
    pg.fill("#olF [name=titolo]", "Prova evento"); pg.fill("#olF [name=luogo]", "Sede"); pg.click("#olOk"); pg.wait_for_timeout(400)
    ce = pg.evaluate("(window.__corpi||[]).filter(function(c){return c.azione==='evento'})[0]||null")
    chk("8j mandato a Outlook come evento semplice, senza promemoria", ce is not None and ce["titolo"] == "Prova evento" and ce["luogo"] == "Sede" and ce["promemoria"] is False and not pg.evaluate("!!document.querySelector('#olF')") and pg.evaluate("document.querySelector('#azP').open"))
    chk("8j2 col deal: «Deal: Titolo (Pipeline)» nel testo dell'evento, e il deal ricordato per «Salva come azione»", ce is not None and ce.get("nota", "").startswith("Deal: %s (" % t1["titolo"]) and pg.evaluate("JSON.parse(localStorage.getItem('crm_outlook_deal')||'{}').nuovo1") == d1)
    # 8/12 (Paolo): nel modulo dell'azione il deal si cerca scrivendo
    pg.evaluate("CRM_AZ.nuova('')"); pg.wait_for_timeout(300)
    if not pg.evaluate("!!document.querySelector('#azPL .dl-q')"): pg.click("#azAdd"); pg.wait_for_timeout(300)
    chk("8n modulo azione: barra di ricerca del deal, niente menu a tendina", pg.evaluate("!!document.querySelector('#azPL .dl-q') && !document.querySelector('#azPL select[data-f=deal]')"))
    pg.click("#azPL .dl-q"); pg.keyboard.type(t1["titolo"][:6]); pg.wait_for_timeout(200)
    pg.click('#azPL .dl-o[data-dlid="%s"]' % d1); pg.wait_for_timeout(300)
    chk("8n2 scelto dall'elenco: deal del modulo e storico a destra", pg.evaluate("document.querySelector('#azPL [data-f=deal]').value") == d1 and pg.evaluate("/Titolo|azioni/.test(document.querySelector('#azPR').textContent)") and not pg.evaluate("/Scegli il deal per vedere/.test(document.querySelector('#azPR').textContent)"))
    pg.fill("#azPL .dl-q", "zzzqqq-nessuno"); pg.wait_for_timeout(150)
    chk("8n3 nessun risultato: «Nessun deal trovato»; Esc rimette il deal scelto e il pannello resta aperto", "Nessun deal trovato" in pg.evaluate("document.querySelector('#azPL .dl-l').textContent"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    chk("8n4 dopo Esc", pg.evaluate("document.querySelector('#azP').open") and pg.evaluate("document.querySelector('#azPL [data-f=deal]').value") == d1 and pg.evaluate("document.querySelector('#azPL .dl-l').hidden"))
    pg.evaluate("document.querySelector('#azP').open && document.querySelector('#azP').close()")
    pg.evaluate("window.dispatchEvent(new CustomEvent('crm-azioni-salvate'))"); pg.wait_for_timeout(8600)   # offline db.js non c'è: il segnale lo manda la prova (online lo manda db.js)
    chk("8k dopo i salvataggi di azioni si aggiornano i calendari CRM («task»)", "ms-collega:task" in pg.evaluate("window.__chiamate"))
    # 7/12 (Paolo): dall'Agenda task si può creare un evento, ma con l'avviso; da Settimana no
    pg.click("#bAz2S"); pg.wait_for_timeout(300); pg.click("#az2Evento"); pg.wait_for_timeout(300)
    chk("8l «+ Evento» apre il pannello «Nuovo evento» già sul modulo; da Settimana nessun avviso", pg.evaluate("document.querySelector('#azP').open && !!document.querySelector('#azPL #olF') && !document.querySelector('#olAg') && /Nuovo evento/.test(document.querySelector('#azPT').textContent)"))
    pg.click("#olAnn"); pg.wait_for_timeout(200)
    chk("8l2 Annulla chiude il pannello aperto per l'evento", not pg.evaluate("document.querySelector('#azP').open"))
    pg.click("#bAz2A"); pg.wait_for_timeout(300); pg.evaluate("CRM_OUTLOOK.nuovoEvento({})"); pg.wait_for_timeout(300)
    chk("8m dall'Agenda task si può, con l'avviso «mostra solo le task»", pg.evaluate("!!document.querySelector('#azPL #olF') && !!document.querySelector('#olAg') && /solo le task/.test(document.querySelector('#olAg').textContent)"))
    pg.click("#olAnn"); pg.wait_for_timeout(200)
    pg.click("#bAz2M"); pg.wait_for_timeout(300)
    chk("9 Mese: gli eventi di oggi nel giorno di oggi", pg.evaluate("document.querySelectorAll('#vAz2 .giorno[data-g=\"%s\"] .ol-ev').length" % oggi) >= 1)
    # 7/12 (Paolo): terza scelta «Solo il mio calendario»: appuntamenti sì, azioni no; barra su una riga
    nAz = pg.evaluate("document.querySelectorAll('#vAz2 [data-azid]').length")   # Mese con «Tutti gli impegni»
    for v in ("#bAz2M", "#bAz2S"):
        pg.click(v); pg.wait_for_timeout(200); pg.click('#vAz2 [data-olmodo="mio"]'); pg.wait_for_timeout(300)
        chk("9b %s «Solo il mio calendario»: appuntamenti sì, azioni no" % v, pg.evaluate("document.querySelectorAll('#vAz2 .ol-ev').length") >= 1 and pg.evaluate("document.querySelectorAll('#vAz2 [data-azid]').length") == 0 and pg.evaluate("localStorage.getItem('crm_outlook_modo')") == "mio")
    for w in (1920, 1700, 1600, 1400, 1200, 1100):
        pg.set_viewport_size({"width": w, "height": 900}); pg.wait_for_timeout(250)
        chk("9c barra su una riga a %d px con tre scelte" % w, pg.evaluate("Math.round(document.querySelector('#vAz2 .cal-bar').getBoundingClientRect().height)") <= 48 and pg.evaluate("(function(){var b=document.querySelector('#vAz2 .cal-bar');return b.scrollWidth<=b.clientWidth+1})()"))
        if w == 1920: chk("9c2 a 1920 px le scritte lunghe («Solo il mio calendario»)", pg.evaluate("getComputedStyle(document.querySelector('#vAz2 [data-olmodo=mio] .lg')).display") != "none")
    pg.set_viewport_size({"width": 1400, "height": 900}); pg.click("#bAz2M"); pg.wait_for_timeout(200); pg.click('#vAz2 [data-olmodo="tutti"]'); pg.wait_for_timeout(300)
    chk("9d «Tutti gli impegni»: tornano le azioni (%d)" % nAz, nAz >= 1 and pg.evaluate("document.querySelectorAll('#vAz2 [data-azid]').length") == nAz)
    pg.click("#bAz2M"); pg.wait_for_timeout(300)
    pg.click("#bAz2A"); pg.wait_for_timeout(300)
    chk("10 Agenda: nessun evento Outlook (è la lista di lavoro)", pg.evaluate("document.querySelectorAll('#vAz2 .ol-ev').length") == 0)
    chk("10b Agenda task: niente selettore", sel() == [])
    chk("10c il pulsante si chiama «Agenda task» e ha il fulmine", pg.evaluate("document.querySelector('#bAz2A').textContent.trim()") == "Agenda task" and pg.evaluate("document.querySelector('#bAz2A svg').innerHTML.indexOf('M13 2L4 14')>=0"))
    chk("11 all'avvio: stato, calendari (10/12), eventi, sincronizzazione (senza forzare)", pg.evaluate("window.__chiamate.filter(function(x){return x!=='crm_impostazioni'}).slice(0,4).join(',')") == "crm_outlook_stato,crm_outlook_calendari,crm_outlook_eventi,ms-collega:sincronizza")
    chk("11b all'avvio si legge anche l'interruttore della mail (14/12, voce 80)", pg.evaluate("window.__chiamate.indexOf('crm_impostazioni')") >= 0)
    # menu della sigla
    pg.click("#rIo"); pg.wait_for_timeout(300)
    chk("12 menu della sigla: voce «Outlook» con l'account", pg.evaluate("[].some.call(document.querySelectorAll('.ctx button'),function(b){return /Outlook/.test(b.textContent)&&/paolo@citiculture/.test(b.textContent)})"))
    pg.keyboard.press("Escape")
    pg.evaluate("CRM_OUTLOOK.sincronizza(true)"); pg.wait_for_timeout(300)
    chk("13 «Aggiorna ora» forza la sincronizzazione", "ms-collega:sincronizza:forza" in pg.evaluate("window.__chiamate"))
    # scollegato: la voce diventa «Collega Outlook» e gli eventi spariscono
    pg.evaluate("(function(){window.CRM_DB.funzione=function(n,c){window.__chiamate.push(n+':'+c.azione);return Promise.resolve({ok:true})}})()")
    pg.evaluate("CRM_OUTLOOK.voce().sub.filter(function(x){return x.label==='Scollega'})[0].run()"); pg.wait_for_timeout(300)
    pg.click("#bAz2S"); pg.wait_for_timeout(300)
    chk("14 scollegato: niente eventi nelle viste", pg.evaluate("document.querySelectorAll('#vAz2 .ol-ev').length") == 0)
    chk("15 scollegato: la voce è «Collega Outlook»", pg.evaluate("CRM_OUTLOOK.voce().label") == "Collega Outlook")
    chk("15b scollegato: niente selettore", sel() == [])
    chk("16 nessun errore nella pagina", not ERR)
    b.close()
F = [n for n, v in OK if not v]
for n, v in OK: print(("OK  " if v else "NO  ") + n)
if ERR: print("ERRORI:", ERR)
print("FALLITI:", F)
