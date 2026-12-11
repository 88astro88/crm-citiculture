# Verifica: gestita = azione successiva collegata. Checklist «Gestisce le azioni precedenti», preselezioni, Visualizza, nota automatica all'annullamento, migrazione v5
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    d1, d2 = ids[0], ids[1]
    def nuova(d, tipo, testo, dirs=None, avanti=None):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
        if dirs == "in": pg.click('#azPL [data-dirsw=in]')
        pg.fill('#azPL [data-f=testo]', testo)
    def salva(): pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); var q=document.querySelector('#azPL [data-f=quando]'); if(c && !c.checked && q && q.value && new Date(q.value)<=new Date()){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()"); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); if(b && !document.querySelector('#azRetro').hidden) b.click();})()"); pg.wait_for_timeout(300)
    def prec(): return pg.evaluate("[].map.call(document.querySelectorAll('#azPL .az-pr'),function(r){var c=r.querySelector('[data-fprec]');return {t:r.querySelector('span b').innerText,on:c.checked,id:c.dataset.fprec}})")
    # 1) deal d1: uscita fatta U1, poi nuova azione: deve proporre «Conta come follow-up di» già acceso
    nuova(d1, "email", "Prima uscita"); pg.wait_for_timeout(200); salva()
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    u1 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.testo==='Prima uscita'})[0].id" % J(d1))
    nuova(d1, "email", "Follow-up uno"); pg.wait_for_timeout(300)
    pr = prec(); chk("1 uscita fatta non gestita proposta e preselezionata", any(x["id"] == u1 and x["on"] and x["t"].startswith("Follow-up di") for x in pr))
    chk("2 anteprima del testo sotto la riga", "Prima uscita" in pg.evaluate("(document.querySelector('#azPL .az-pt')||{innerText:''}).innerText"))
    salva(); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    f1 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.testo==='Follow-up uno'})[0]" % J(d1))
    chk("3 il follow-up porta il collegamento", u1 in (f1.get("lega") or []))
    # 2) nuova azione: U1 ora è gestita, non compare più; compare solo l'ultima (Follow-up uno)
    nuova(d1, "email", "Altro"); pg.wait_for_timeout(300)
    pr = prec(); chk("4 gestita non più proposta, proposta l'ultima", [x["id"] for x in pr] == [f1["id"]])
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # 3) annullo il follow-up: U1 torna non gestita + nota automatica senza popup
    n_forz0 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).length" % J(d1))
    pg.evaluate("CRM_AZ.elimina(%s)" % J(f1["id"])); pg.wait_for_timeout(200)
    n_forz1 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).length" % J(d1))
    chk("5 nota automatica «Azione annullata»", n_forz1 == n_forz0 + 1 and pg.evaluate("CRM_AZ.perDeal(%s).some(function(a){return a.tipo==='forz' && a.oggetto==='Azione annullata'})" % J(d1)))
    chk("6 nessun popup aperto", pg.evaluate("!document.querySelector('#avD[open]')"))
    # 4) ricevuta: «Risponde a» spento se non arrivo dal suo pulsante, acceso se arrivo da lì
    nuova(d2, "email", "Ha scritto", dirs="in"); salva(); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    rid = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.dir==='in'}).slice(-1)[0].id" % J(d2))
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d2)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.wait_for_timeout(300)
    pr = prec(); chk("7 ricevuta proposta ma spenta da altrove", any(x["id"] == rid and not x["on"] and x["t"].startswith("Risposta a") for x in pr))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d2)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.click('#azP [data-az-id="%s"][data-az-act=followup]' % rid); pg.wait_for_timeout(300)
    pr = prec(); chk("8 ricevuta accesa se arrivo dal suo pulsante", any(x["id"] == rid and x["on"] for x in pr))
    # 6) segnare «fatta» una cosa da fare propone subito il follow-up, già collegato; badge Manca follow-up; fuori da Fatte
    d3 = ids[2]
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d3)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.fill('#azPL [data-f=testo]', "Da fare prova")
    pg.evaluate("(function(){var h=document.querySelector('#azPL [data-f=esec]'); var c=document.querySelector('#azPL [data-fchk=esec]'); if(c){c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true}));} })()")
    pg.fill('#azPL [data-f=quando]', "2027-01-10T09:00") if pg.evaluate("!!document.querySelector('#azPL [data-f=quando]')") else None
    salva(); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    df = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.testo==='Da fare prova'})[0]" % J(d3))
    pg.evaluate("CRM_AZ.nuova(%s)" % J(d3)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    chk("10 azione pianificata (non fatta)", df["esec"] == "pianificata")
    pg.click('#azP [data-az-act=fatta][data-az-id="%s"]' % df["id"]); pg.wait_for_timeout(500)
    pg.click("#cfSi"); pg.wait_for_timeout(500)   # avviso «segna come completata»
    pr = prec(); chk("11 dopo «fatta» propone il follow-up già collegato", any(x["id"] == df["id"] and x["on"] for x in pr))
    chk("12 azione fatta senza follow-up = manca", pg.evaluate("CRM_AZ.manca(%s)" % J(df["id"])))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    chk("13 badge MANCA FOLLOW-UP in colonna sinistra, non in Fatte", pg.evaluate("(function(id){var r=document.querySelector('#vAz2 .az-r[data-azr=\"'+id+'\"]');return !!r && !!r.closest('.az2-att') && r.innerText.toUpperCase().indexOf('MANCA FOLLOW-UP')>=0})(%s)" % J(df["id"])))
    chk("14 nessun badge Fatta nell'Agenda", pg.evaluate("![].some.call(document.querySelectorAll('#vAz2 .az2-fatta .az-b.ok'),function(b){return b.innerText.trim()==='Fatta'})"))
    # 5) migrazione: log presente
    chk("9 migrazione v5 registrata", pg.evaluate("!!localStorage.getItem('crm_azdata_v5')"))
    R = pg.evaluate("localStorage.getItem('crm_azdata_v5')")
    b.close()
print(json.dumps({"ERR": ERR, "migrazione": R}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
