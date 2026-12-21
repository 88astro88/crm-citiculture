# Verifica: risposte solo in entrata, avanzamento da Prospect, Prospect obbligatorio, avvisi di forzatura, stato nella nuova azione
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    _c0 = pg.click   # il default di una nuova azione è «da fare»: salvando dal modulo si segna «Fatta» e si conferma l'avviso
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
    pro = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.stato(d,d.pl[0])==='Da rilanciare'}).slice(0,3).map(function(d){return d.id})")
    for i in pro: pg.evaluate("CRM_API.sposta(%s,'Prospect')" % J(i))
    pg.wait_for_timeout(300); R["messi_in_prospect"] = [stato(i) for i in pro]
    chi = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='perso' && (d.az.length || d.ct.length)}).slice(0,1).map(function(d){return d.id})")
    vin = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='vinto' && (d.az.length || d.ct.length)}).slice(0,1).map(function(d){return d.id})")
    R["campione"] = [len(pro), len(chi), len(vin)]
    # --- editor pipeline: Prospect bloccato
    pg.click("#gestPip"); pg.wait_for_selector("#pipD[open]")
    R["prospect_bloccato"] = pg.evaluate("(function(){var r=document.querySelector('#pipB .pst-r');return [r.querySelector('.pst-n').value,r.querySelector('.pst-n').readOnly,r.querySelector('[data-act=del]').disabled,r.querySelector('[data-act=su]').disabled]})()")
    pg.click("#pipNuova"); R["schema_base"] = pg.evaluate("[].map.call(document.querySelectorAll('#pipB .pst-n'),function(i){return i.value})")
    pg.evaluate("document.querySelector('#pipD').close()")
    # --- nuova azione in entrata su deal in Prospect: stato predefinito = step dopo
    pg.evaluate("CRM_AZ.nuova(%s)" % J(pro[0])); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
    pg.click('#azPL [data-dirsw=in]'); pg.wait_for_timeout(100)
    R["stato_in_entrata"] = pg.evaluate("[document.querySelector('#azPL [data-f=stato]').value, document.querySelector('#azPL [data-f=stato]').options.length]")
    pg.click('#azPL [data-dirsw=out]'); pg.wait_for_timeout(100)
    R["stato_in_uscita"] = pg.evaluate("document.querySelector('#azPL [data-f=stato]').value")
    pg.click('#azPL [data-dirsw=in]'); pg.fill('#azPL [data-f=testo]', "Ha scritto"); pg.click("#azSalva"); pg.wait_for_timeout(500)
    R["dopo_salvataggio"] = stato(pro[0])
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(300)
    # --- risposta: tipi solo in entrata, avanzamento da Prospect
    pg.evaluate("CRM_AZ.nuova(%s)" % J(pro[1])); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.click('#azPL [data-dirsw=out]'); pg.evaluate("(function(){var e=document.querySelector('#azPL [data-f=esec]');e.value='fatta';e.dispatchEvent(new Event('change',{bubbles:true}))})()"); pg.click("#azSalva"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(300)
    a1 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return !a.ann}).sort(function(x,y){return x.id<y.id?1:-1})[0].id" % J(pro[1]))
    pg.evaluate("CRM_AZ.nuova(%s)" % J(pro[1])); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(300)
    pg.click('#azP .az-r[data-azr="%s"] [data-az-act=collega]' % a1); pg.locator(".ctx > button", has_text="Risposta").click(); pg.wait_for_selector("#rsD[open]")
    R["tipi_risposta"] = pg.evaluate("[].map.call(document.querySelectorAll('#rsF [name=tipo] option'),function(o){return o.textContent}).every(function(t){return t.indexOf('(in entrata)')>0})")
    R["tipo_note_assenti"] = pg.evaluate("[].every.call(document.querySelectorAll('#rsF [name=tipo] option'),function(o){return o.textContent.indexOf('Nota')<0 && o.textContent.indexOf('Meeting')<0})")
    R["stato_proposto"] = pg.evaluate("document.querySelector('#rsF [name=stato]').value")
    pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(400); R["dopo_risposta"] = stato(pro[1])
    # --- avviso: deal perso -> altro stato
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(chi[0])); pg.wait_for_selector("#sch[open]")
    pg.select_option("#sch select[data-pip]", "Interessato"); pg.wait_for_selector("#avD[open]")
    R["avviso_chiuso"] = pg.evaluate("document.querySelector('#avB').innerText")
    pg.click("#avNo"); pg.wait_for_timeout(300); R["dopo_rinuncia"] = [stato(chi[0]), pg.evaluate("document.querySelector('#avD').open")]
    pg.select_option("#sch select[data-pip]", "Interessato"); pg.wait_for_selector("#avD[open]"); pg.fill("#avM", "test"); pg.click("#avSi"); pg.wait_for_timeout(500)
    R["dopo_conferma"] = [stato(chi[0]), pg.evaluate("[document.querySelector('#chiuD').open, CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).map(function(a){return a.testo})]" % J(chi[0]))]
    pg.evaluate("document.querySelector('#sch').close()"); pg.wait_for_timeout(300)
    # --- avviso: Prospect con azioni in uscita
    d2 = pro[1]
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(d2)); pg.wait_for_selector("#sch[open]"); pg.select_option("#sch select[data-pip]", "Triage in corso"); pg.wait_for_timeout(400)
    pg.select_option("#sch select[data-pip]", "Prospect"); pg.wait_for_selector("#avD[open]")
    R["avviso_prospect"] = pg.evaluate("document.querySelector('#avB').innerText")
    pg.fill("#avM", "test"); pg.click("#avSi"); pg.wait_for_timeout(400)
    R["dopo_forza_prospect"] = [stato(d2), pg.evaluate("[CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).length]" % J(d2))]
    R["log_forzature"] = pg.evaluate("JSON.parse(localStorage.getItem('crm_forzature')).length")
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False, indent=1))
