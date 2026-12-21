# Verifica: chiavi API e MCP nelle Impostazioni (21/12/2026, voce 81; chiavi.js, migrazione 029).
# Pagina offline (CRM.html) con un CRM_DB finto che risponde come il database (crm_api_permesso, crm_api_chiavi,
# crm_api_chiave_nuova, crm_api_chiave_revoca); poi si carica il vero chiavi.js.
import sys, os, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
FINTO = """(function(){
  window.__ch=[]; window.__perm=true; window.__L=[{id:1,nome:'Vecchia',inizio:'crm_ab12cd',creata_il:'2026-12-20T10:00:00Z',usata_il:null,revocata_il:null,oggi:0,totali:3,persona:'Paolo Astrua',mia:true}];
  window.CRM_CONFIG={url:'https://esempio.supabase.co'};
  window.CRM_DB={schema:'prova',solaLettura:false,
    rpc:function(n,a){window.__ch.push(n);window.__ultimo=[n,a];window.__args=window.__args||{};window.__args[n]=a;
      if(n==='crm_api_permesso')return Promise.resolve(window.__perm);
      if(n==='crm_api_chiavi')return Promise.resolve(window.__L.slice());
      if(n==='crm_api_chiave_nuova'){var k={id:window.__L.length+1,nome:a.p_nome,inizio:'crm_99ff00',creata_il:new Date().toISOString(),revocata_il:null,oggi:0,totali:0,persona:'Paolo Astrua',mia:true};
        window.__L.unshift(k);return Promise.resolve({id:k.id,nome:a.p_nome,chiave:'crm_99ff00'+'e'.repeat(54),inizio:'crm_99ff00'})}
      if(n==='crm_api_chiave_revoca'){window.__L.forEach(function(k){if(k.id===a.p_id)k.revocata_il=new Date().toISOString()});return Promise.resolve(window.__L.slice())}
      return Promise.resolve(null)}};
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.evaluate(FINTO); pg.add_script_tag(path=os.path.join(root, "chiavi.js")); pg.wait_for_timeout(300)
    voci = lambda: pg.evaluate("[].map.call(document.querySelectorAll('.ctx button'),function(b){return b.querySelector('span').textContent})")
    pg.click("#rImpost"); pg.wait_for_timeout(300)
    chk("1 Impostazioni: voce «Chiavi API e MCP» per chi ha D7", "Chiavi API e MCP" in voci())
    pg.evaluate("[].filter.call(document.querySelectorAll('.ctx button'),function(b){return /Chiavi API e MCP/.test(b.textContent)})[0].click()"); pg.wait_for_timeout(400)
    tb = lambda: pg.evaluate("document.querySelector('#chB').textContent")
    chk("2 finestra aperta: spiegazione, indirizzi API e MCP con lo schema, elenco delle chiavi", pg.evaluate("!!document.querySelector('#chD[open]')") and "a tuo nome" in tb()
        and "https://esempio.supabase.co/functions/v1/crm-api?schema=prova" in tb() and "https://esempio.supabase.co/functions/v1/crm-api/mcp?schema=prova" in tb() and "Vecchia" in tb())
    chk("3 superadmin: colonna Persona", "Persona" in pg.evaluate("document.querySelector('#chB thead') ? [].map.call(document.querySelectorAll('#chB thead th'),function(t){return t.textContent}).join('|') : ''"))
    pg.click("#chCrea"); pg.wait_for_timeout(200)
    chk("4 senza nome: «Dai un nome», nessuna chiamata", "Dai un nome" in pg.evaluate("document.querySelector('#chSt').textContent") and "crm_api_chiave_nuova" not in pg.evaluate("window.__ch"))
    pg.fill("#chNome", "Claude <prova>"); pg.press("#chNome", "Enter"); pg.wait_for_timeout(300)
    chk("5 creata: nome passato, chiave intera mostrata una volta con l'indirizzo MCP che la contiene", pg.evaluate("window.__args.crm_api_chiave_nuova.p_nome") == "Claude <prova>"
        and "crm_99ff00" + "e" * 54 in tb() and ("crm-api/mcp?schema=prova&chiave=crm_99ff00" + "e" * 54) in tb() and "Claude <prova>" in tb())
    pg.evaluate("document.querySelector('#chD').close(); CRM_CHIAVI.apri()"); pg.wait_for_timeout(300)
    chk("6 riaperta: la chiave intera non si vede più, resta l'inizio", "e" * 54 not in tb() and "crm_99ff00…" in tb())
    pg.evaluate("document.querySelector('[data-ch-rev=\"1\"]').click()"); pg.wait_for_timeout(300)
    chk("7 revoca (con conferma): crm_api_chiave_revoca e riga «revocata il»", pg.evaluate("window.__ultimo[0]") == "crm_api_chiave_revoca" and pg.evaluate("window.__ultimo[1].p_id") == 1 and "revocata il" in tb())
    pg.evaluate("for(var i=0;i<4;i++)window.__L.push({id:10+i,nome:'K'+i,inizio:'crm_x',revocata_il:null,oggi:0,totali:0,persona:'Paolo Astrua',mia:true}); document.querySelector('#chD').close(); CRM_CHIAVI.apri()"); pg.wait_for_timeout(300)
    chk("8 cinque chiavi attive: «Nuova chiave» spenta", pg.evaluate("document.querySelector('#chCrea').disabled") and "revocane una" in tb())
    pg.evaluate("window.__perm=false; document.querySelector('#chD').close(); CRM_CHIAVI.apri()"); pg.wait_for_timeout(300)
    chk("9 senza D7: il messaggio lo dice, niente pulsanti", "non ti sono state concesse" in tb() and not pg.evaluate("!!document.querySelector('#chCrea')"))
    pg.evaluate("document.querySelector('#chD').close()"); pg.click("#rImpost"); pg.wait_for_timeout(300)
    chk("10 senza D7: nessuna voce nelle Impostazioni", "Chiavi API e MCP" not in voci())
    chk("11 nessun errore nella pagina", not ERR)
    b.close()
F = [n for n, v in OK if not v]
for n, v in OK: print(("OK  " if v else "NO  ") + n)
if ERR: print("ERRORI:", ERR)
print("FALLITI:", F)
