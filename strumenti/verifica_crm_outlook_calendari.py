# Verifica (10/12/2026, voce 72): pannello «Calendari» di Outlook nel menu laterale dell'area Azioni (Settimana e Mese).
# Pagina offline (CRM.html) con un CRM_DB finto che risponde come il database dopo la migrazione 020 (crm_outlook_calendari,
# crm_outlook_calendario_imposta, eventi con il loro calendario) e come la funzione «ms-collega»; poi si carica il vero outlook.js.
# Decisioni di Paolo del 10/12: calendari propri accesi, condivisi spenti e per ora non mostrati, «CRM Citiculture» spento e bloccato,
# colore di Outlook di partenza e poi a scelta, pallino solo verde o rosso, scelte salvate per persona (nel database).
import sys, os, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
FINTO = """(function(){
  var p=function(n){return ('0'+n).slice(-2)}, d=function(k){var x=new Date();x.setDate(x.getDate()+k);return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())};
  var oggi=d(0); window.__oggi=oggi; window.__chiamate=[]; window.__imposta=[];
  window.__stato={collegato:true,email:'paolo@citiculture.it',sincronizzato_il:new Date().toISOString()};
  window.__cal=[
    {id:'P',nome:'Calendario',colore:'#3B6FE0',colore_ms:'',mio:true,principale:true,acceso:true},
    {id:'A',nome:'Altro mio',colore:'#D9603B',colore_ms:'#123456',mio:true,acceso:true},
    {id:'X',nome:'Spento mio',colore:'#2E9461',mio:true,acceso:false},
    {id:'C',nome:'CRM Citiculture',colore:'#1FA39A',mio:true,crm:true,acceso:false},
    {id:'S',nome:'Ferie team',colore:'#9B59D0',mio:false,proprietario:'collega@citiculture.it',acceso:false},
    {id:'N',nome:'Sparito',colore:'#D4A21E',mio:true,acceso:true,non_trovato:true}];
  window.__ev=[
    {id:'e1',cal:'P',titolo:'OL principale',inizio:oggi+' 10:00',fine:oggi+' 11:00',tutto:false},
    {id:'e2',cal:'A',titolo:'OL altro',inizio:oggi+' 11:00',fine:oggi+' 12:00',tutto:false},
    {id:'e3',cal:'X',titolo:'OL spento',inizio:oggi+' 12:00',fine:oggi+' 13:00',tutto:false},
    {id:'e4',cal:'S',titolo:'OL condiviso',inizio:oggi+' 13:00',fine:oggi+' 14:00',tutto:false},
    {id:'e5',cal:'P',titolo:'OL doppia',inizio:oggi+' 14:00',fine:oggi+' 15:00',tutto:false,anche:['Altro mio']}];
  window.CRM_DB={schema:'prova',solaLettura:false,
    rpc:function(n,a){window.__chiamate.push(n);if(n==='crm_outlook_calendario_imposta'){window.__imposta.push(a);window.__cal.forEach(function(c){if(c.id===a.p_id){if(a.p_acceso!==null)c.acceso=a.p_acceso;if(a.p_colore)c.colore=a.p_colore;}});}
      return Promise.resolve(n==='crm_outlook_stato'?window.__stato:n==='crm_outlook_eventi'?window.__ev:n==='crm_outlook_calendari'?JSON.parse(JSON.stringify(window.__cal)):null)},
    funzione:function(n,c){window.__chiamate.push(n+':'+c.azione+(c.forza?':forza':''));return Promise.resolve(c.azione==='sincronizza'?{ok:true,collegato:true,saltato:!c.forza,eventi:5}:{ok:true})}};
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.evaluate("localStorage.setItem('crm_outlook_modo','tutti')")
    pg.click("#rAzioni"); pg.click("#bAz2S"); pg.wait_for_timeout(300)
    pg.evaluate(FINTO); pg.add_script_tag(path=os.path.join(root, "outlook.js")); pg.wait_for_timeout(600)
    pg.click("#bAz2M"); pg.click("#bAz2S"); pg.wait_for_timeout(300)   # lato2 rimette il pannello
    oggi = pg.evaluate("window.__oggi")
    righe = lambda: pg.evaluate("[].map.call(document.querySelectorAll('#olCal .ol-cr'),function(r){return r.dataset.olcal})")
    ev = lambda: pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .ol-ev'),function(x){return x.dataset.olid}).sort()")
    chk("1 pannello «Calendari» in cima al menu laterale, in Settimana", pg.evaluate("document.querySelector('#azSide2').firstElementChild.id") == "olCal" and pg.evaluate("document.querySelector('#olCal h2').textContent") == "Calendari")
    # 11/12 (Paolo): «Calendari» e «Filtri» a fisarmonica, di partenza aperto «Filtri»
    filtri = lambda: pg.evaluate("(function(f){return !!f && !f.classList.contains('chiuso') && !!f.querySelector('.stack')})(document.querySelector('#azSide2 > .ol-fb'))")
    calA = lambda: pg.evaluate("!document.querySelector('#olCal .ol-fb').classList.contains('chiuso')")
    chk("18 di partenza: «Filtri» aperto, «Calendari» chiuso", filtri() and not calA() and pg.evaluate("document.querySelector('#olCal h2').getAttribute('aria-expanded')") == "false")
    pg.click("#olCal h2"); pg.wait_for_timeout(200)
    chk("19 aprendo «Calendari» si chiudono i «Filtri» (ricordato)", calA() and not filtri() and pg.evaluate("localStorage.getItem('crm_outlook_lato')") == "cal")
    pg.click('#azSide2 h2[data-ollato="filtri"]'); pg.wait_for_timeout(200)
    chk("20 aprendo «Filtri» si chiude «Calendari»", filtri() and not calA())
    chk("23 i due elenchi in una cornice col colore di dettaglio e gli angoli arrotondati; l'apertura scorre", pg.evaluate("(function(b){var s=getComputedStyle(b);return parseFloat(s.borderTopWidth)>0 && parseFloat(s.borderTopLeftRadius)>0})(document.querySelector('#azSide2 > .ol-fb .ol-box'))") and "grid-template-rows" in pg.evaluate("getComputedStyle(document.querySelector('#olCal .ol-fb')).transitionProperty"))
    pg.click("#olCal h2"); pg.wait_for_timeout(200)
    chk("2 righe: principale, propri accesi, «CRM Citiculture», sparito; non lo spento (nascosto) né il condiviso", righe() == ["P", "A", "C", "N"])
    chk("3 «CRM Citiculture» spento e bloccato, con il lucchetto", pg.evaluate("(function(i){return !i.checked && i.disabled})(document.querySelector('#olCal [data-olspunta=C]'))") and pg.evaluate("!!document.querySelector('#olCal [data-olcal=C] svg')"))
    chk("4 spunta dell'account a tre stati (alcuni accesi)", pg.evaluate("document.querySelector('#olCal [data-olacc=tutti]').indeterminate"))
    chk("5 si vedono solo gli eventi dei calendari accesi", ev() == ["e1", "e2", "e5"])
    chk("6 colore del calendario sull'evento (sfondo tenue e barra)", pg.evaluate("(function(x){return x.classList.contains('ol-c') && x.style.getPropertyValue('--olc')==='#3B6FE0' && getComputedStyle(x).borderLeftWidth==='3px'})(document.querySelector('#vAz2 .ol-ev[data-olid=e1]'))"))
    chk("7 la stessa riunione in più calendari: «anche in» nel suggerimento", "anche in: Altro mio" in pg.evaluate("document.querySelector('#vAz2 .ol-ev[data-olid=e5]').title"))
    chk("8 pallino: verde per i calendari letti, rosso per quello sparito e per l'account", pg.evaluate("document.querySelector('#olCal [data-olcal=P] .ol-st').dataset.st") == "ok" and pg.evaluate("document.querySelector('#olCal [data-olcal=N] .ol-st').dataset.st") == "err" and pg.evaluate("document.querySelector('#olCal .ol-ah .ol-st').dataset.st") == "err")
    pg.click("#olCal [data-olacc=nascosti]"); pg.wait_for_timeout(200)
    chk("9 «Mostra nascosti (1)»: compare la riga spenta, grigia; la scelta resta nel browser", "X" in righe() and pg.evaluate("document.querySelector('#olCal [data-olcal=X]').classList.contains('spento')") and pg.evaluate("localStorage.getItem('crm_outlook_nascosti')") == "1")
    pg.click("#olCal [data-olspunta=X]"); pg.wait_for_timeout(400)
    chk("10 accendere un calendario: salvato nel database, i suoi eventi si vedono, si rilegge Outlook", {"p_id": "X", "p_acceso": True, "p_colore": None} in pg.evaluate("window.__imposta") and "e3" in ev() and "ms-collega:sincronizza:forza" in pg.evaluate("window.__chiamate"))
    pg.click("#olCal [data-olspunta=A]"); pg.wait_for_timeout(300)
    chk("11 spegnere un calendario: i suoi eventi spariscono subito", "e2" not in ev() and {"p_id": "A", "p_acceso": False, "p_colore": None} in pg.evaluate("window.__imposta"))
    pg.click("#olCal [data-olspunta=A]"); pg.wait_for_timeout(300)
    pg.click("#olCal [data-olcol=A]"); pg.wait_for_timeout(200)
    chk("12 clic sul quadratino del colore: tavolozza, la spunta non cambia", pg.evaluate("!!document.querySelector('.ol-pal')") and pg.evaluate("document.querySelector('#olCal [data-olspunta=A]').checked") and pg.evaluate("!!document.querySelector('.ol-pal .ol-palms')"))
    pg.click('.ol-pal [data-olk="#2E9461"]'); pg.wait_for_timeout(300)
    chk("13 colore scelto: salvato e usato sull'evento", {"p_id": "A", "p_acceso": None, "p_colore": "#2E9461"} in pg.evaluate("window.__imposta") and pg.evaluate("document.querySelector('#vAz2 .ol-ev[data-olid=e2]').style.getPropertyValue('--olc')") == "#2E9461" and not pg.evaluate("!!document.querySelector('.ol-pal')"))
    pg.click("#olCal .ol-an"); pg.wait_for_timeout(200)
    chk("14 il nome dell'account chiude il gruppo (ricordato)", pg.evaluate("document.querySelector('#olCal .ol-acct').classList.contains('chiuso')") and pg.evaluate("localStorage.getItem('crm_outlook_chiuso')") == "1")
    pg.click("#olCal .ol-an"); pg.wait_for_timeout(200)
    pg.dblclick("#olCal .ol-an"); pg.wait_for_timeout(200); pg.fill("#olCal .ol-anin", "Paolo lavoro"); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    chk("21 rinominare l'account (doppio clic): nome nuovo, ricordato nel browser; vuoto torna l'indirizzo", pg.evaluate("document.querySelector('#olCal .ol-an').textContent") == "Paolo lavoro" and pg.evaluate("localStorage.getItem('crm_outlook_nome_account')") == "Paolo lavoro")
    pg.click("#olCal [data-olren]"); pg.wait_for_timeout(200); pg.fill("#olCal .ol-anin", ""); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    chk("22 la matita apre lo stesso campo; vuoto = l'indirizzo", pg.evaluate("document.querySelector('#olCal .ol-an').textContent") == "paolo@citiculture.it" and pg.evaluate("localStorage.getItem('crm_outlook_nome_account')") is None)
    if pg.evaluate("document.querySelector('#olCal .ol-acct').classList.contains('chiuso')"): pg.click("#olCal .ol-chev"); pg.wait_for_timeout(200)
    pg.click('#vAz2 [data-olmodo="task"]'); pg.wait_for_timeout(300)
    chk("15 con «Solo task» il pannello avverte dove si vedono gli appuntamenti; la nota sulla spunta non c'è più", "Tutti gli impegni" in pg.evaluate("document.querySelector('#olCal .hint').textContent") and "La spunta" not in pg.evaluate("document.querySelector('#olCal').textContent"))
    pg.click("#bAz2A"); pg.wait_for_timeout(300)
    chk("16 Agenda task: niente pannello", pg.evaluate("document.querySelector('#olCal').innerHTML") == "")
    chk("24 Agenda task: i Filtri hanno la stessa cornice (bordo e angoli arrotondati)", pg.evaluate("(function(b){var s=getComputedStyle(b);return parseFloat(s.borderTopWidth)>0 && parseFloat(s.borderTopLeftRadius)>0})(document.querySelector('#azSide2 > .stack'))"))
    chk("17 nessun errore nella pagina", not ERR)
    b.close()
F = [n for n, v in OK if not v]
for n, v in OK: print(("OK  " if v else "NO  ") + n)
if ERR: print("ERRORI:", ERR)
print("FALLITI:", F)
