# Verifica: forzature = «Revisione» (azione di sistema automatica, con motivo obbligatorio)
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
    def stato(i): return pg.evaluate("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return CRM_API.stato(d,d.pl[0])})(%s)" % J(i))
    def fz(i): return pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.tipo==='forz'}).map(function(a){return {t:a.oggetto,m:a.mod,x:a.testo,d:a.dir,e:a.esec}})" % J(i))
    chi = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='perso' && (d.az.length || d.ct.length)}).slice(0,1).map(function(d){return d.id})")
    # 1) perso -> aperto: avviso, motivo obbligatorio
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(chi[0])); pg.wait_for_selector("#sch[open]")
    pg.select_option("#sch select[data-pip]", "Interessato"); pg.wait_for_selector("#avD[open]")
    chk("bottone disabilitato senza motivo", pg.evaluate("document.querySelector('#avSi').disabled"))
    pg.evaluate("document.querySelector('#avSi').click()"); chk("click a vuoto non conferma", pg.evaluate("document.querySelector('#avD').open"))
    pg.fill("#avM", "Il cliente ha richiamato"); chk("bottone attivo col motivo", not pg.evaluate("document.querySelector('#avSi').disabled"))
    pg.click("#avSi"); pg.wait_for_timeout(500)
    if pg.evaluate("document.querySelector('#chiuD') && document.querySelector('#chiuD').open"): pg.evaluate("document.querySelector('#chiuD').close()")
    f = fz(chi[0]); R["forz_riaperto"] = f
    chk("1 forzatura creata", len(f) == 1 and f[0]["t"] == "Deal riaperto dopo il fail" and f[0]["x"] == "Il cliente ha richiamato" and "Interessato" in f[0]["m"] and f[0]["d"] == "")
    # pannello azioni: riga con classe sis, nessun bottone, tipo non scegliibile, click non apre modifica
    pg.evaluate("document.querySelector('#sch').close()"); pg.wait_for_timeout(200)
    pg.evaluate("CRM_AZ.nuova(%s)" % J(chi[0])); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    R["riga_sis"] = pg.evaluate("(function(){var r=document.querySelector('#azP .az-r.sis');return r?[r.querySelectorAll('button').length,r.innerText.slice(0,160)]:null})()")
    chk("riga sis senza bottoni", R["riga_sis"] and R["riga_sis"][0] == 0)
    pg.click("#azAdd"); pg.click("#azTB"); pg.wait_for_timeout(150)
    chk("tipo 'Revisione' non scegliibile", pg.evaluate("document.querySelector('#azTL2').innerText.indexOf('Revisione')<0"))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # niente forzature in Agenda
    pg.click("#rAzioni"); pg.wait_for_timeout(500)
    chk("Agenda senza forzature", pg.evaluate("document.querySelectorAll('#vAz2 .az-r.sis').length===0"))
    # 2) Prospect con azioni già registrate
    pro = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.stato(d,d.pl[0])==='Da rilanciare'}).slice(0,2).map(function(d){return d.id})")
    for i in pro: pg.evaluate("CRM_API.sposta(%s,'Prospect')" % J(i))
    pg.wait_for_timeout(300)
    pg.evaluate("CRM_AZ.nuova(%s)" % J(pro[0])); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.click("#azSalva"); pg.wait_for_timeout(400)
    a1 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.tipo!=='forz'}).sort(function(x,y){return x.id<y.id?1:-1})[0].id" % J(pro[0]))
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(pro[0])); pg.wait_for_selector("#sch[open]"); pg.select_option("#sch select[data-pip]", "Triage in corso"); pg.wait_for_timeout(400)
    pg.select_option("#sch select[data-pip]", "Prospect"); pg.wait_for_selector("#avD[open]")
    chk("avviso prospect parla di comunicazioni", pg.evaluate("document.querySelector('#avB').innerText.indexOf('comunicazion')>0"))
    pg.fill("#avM", "Riparte da capo"); pg.click("#avSi"); pg.wait_for_timeout(400)
    f2 = fz(pro[0]); R["forz_prospect"] = f2
    chk("2 forzatura Ritorno in Prospect", len(f2) == 1 and f2[0]["t"] == "Ritorno in Prospect" and f2[0]["x"] == "Riparte da capo")
    pg.evaluate("document.querySelector('#sch').close()"); pg.wait_for_timeout(200)
    # 3) risposta annullata
    pg.evaluate("CRM_AZ.nuova(%s)" % J(pro[0])); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
    pg.click('#azP .az-r[data-azr="%s"] [data-az-act=collega]' % a1); pg.locator(".ctx > button", has_text="Risposta").click(); pg.wait_for_selector("#rsD[open]"); pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(500)
    es = pg.evaluate("CRM_AZ.esitoDi(%s)" % J(a1)); R["esito_dopo_risposta"] = es
    rid = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann && a.deriv==='risp'}).map(function(a){return a.id})[0]" % J(pro[0]))
    pg.evaluate("CRM_AZ.elimina(%s)" % J(rid)); pg.wait_for_timeout(300)
    chk("annullo risposta senza popup", pg.evaluate("!document.querySelector('#avD[open]')"))
    f3 = [x for x in fz(pro[0]) if x["t"] == "Azione annullata"]; R["forz_risposta"] = f3
    chk("3 nota automatica Azione annullata", len(f3) == 1)
    chk("esito tornato in attesa", pg.evaluate("CRM_AZ.esitoDi(%s)" % J(a1)) == "attesa")
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    # 4) cambio pipeline con motivo
    d4 = pro[1]
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(d4)); pg.wait_for_selector("#sch[open]"); pg.click("#sch [data-sp=sposta]"); pg.wait_for_selector("#spD[open]")
    pg.click("#spOk"); pg.wait_for_timeout(200)
    chk("cambio pipeline senza motivo bloccato", pg.evaluate("document.querySelector('#spD').open && !document.querySelector('#spErr').hidden"))
    pg.fill("#spF [name=motivo]", "Interessa il corso"); pg.click("#spOk"); pg.wait_for_timeout(500)
    f4 = fz(d4); R["forz_pipeline"] = f4
    chk("4 forzatura Cambio di pipeline", len(f4) == 1 and f4[0]["t"] == "Cambio di pipeline" and f4[0]["x"] == "Interessa il corso" and "«" in f4[0]["m"])
    # 5) migrazione vecchie note «Forzatura»
    R["migrazione"] = pg.evaluate("localStorage.getItem('crm_azdata_v3')")
    chk("migrazione v3 eseguita", R["migrazione"] == "1")
    R["ERR"] = ERR; R["checks"] = OK
    print(json.dumps(R, ensure_ascii=False, indent=1))
    print("FALLITI:", [n for n, v in OK if not v])
