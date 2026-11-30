# Verifica: esito In attesa/Risposta/Fail, popup registra risposta, fail che chiude il deal, nota di fail manuale, win/fail nelle pipeline
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    _c0 = pg.click   # il default di una nuova azione è «da fare»: salvando dal modulo con «COMPLETATA» si conferma l'avviso «già fatta?»
    def _cf(sel, **k):
        r = _c0(sel, **k)
        if sel == "#azSalva":
            pg.wait_for_timeout(250); pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); var r=document.querySelector('#azRetro'); if(b && r && !r.hidden) b.click();})()")
        return r
    pg.click = _cf

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    # --- pipeline editor
    pg.click("#gestPip"); pg.wait_for_selector("#pipD[open]")
    R["selettori_wf"] = pg.evaluate("[!!document.querySelector('#pnWin'),!!document.querySelector('#pnFail'),document.querySelector('#pnWin').selectedOptions[0].textContent,document.querySelector('#pnFail').selectedOptions[0].textContent,document.querySelectorAll('#pipB .pst-t').length]")
    pg.select_option("#pnFail", "__nuovo"); pg.fill("#pnFailN", "Chiuso perso"); pg.press("#pnFailN", "Enter"); pg.wait_for_timeout(300)
    R["nuovo_fail"] = pg.evaluate("[document.querySelector('#pnFail').selectedOptions[0].textContent,[].map.call(document.querySelectorAll('#pipB .pst-n'),function(i){return i.value}).slice(-3)]")
    pg.select_option("#pnFail", ""); pg.click("#pipSalva"); R["senza_fail_bloccato"] = pg.evaluate("document.querySelector('#pipErr').textContent")
    pg.evaluate("document.querySelector('#pipD').close()")
    # --- scheda: select stati con simboli
    pg.evaluate("CRM_API.schedaDeal(%s)" % json.dumps(ids[0])); pg.wait_for_selector("#sch[open]")
    R["opzioni_scheda"] = pg.evaluate("[].map.call(document.querySelectorAll('#sch select[data-pip] option'),function(o){return o.textContent+'|'+o.style.color}).slice(-2)")
    pg.evaluate("document.querySelector('#sch').close()"); pg.wait_for_timeout(300)
    # --- azione + risposta
    def nuova_azione(deal):
        pg.evaluate("CRM_AZ.nuova(%s)" % json.dumps(deal)); pg.wait_for_selector("#azP[open]")
        pg.click("#azAdd"); pg.click('#azPL [data-esb=fatta]'); pg.click("#azSalva"); pg.wait_for_timeout(250)
        pg.evaluate("document.querySelector('#azP').close()")
        return pg.evaluate("(function(id){var l=CRM_AZ.perDeal(id).filter(function(a){return !a.ann}).sort(function(x,y){return x.id<y.id?1:-1});return l[0].id})(%s)" % json.dumps(deal))
    a1 = nuova_azione(ids[0])
    R["esito_iniziale"] = pg.evaluate("CRM_AZ.tutte().filter(function(a){return a.id==='%s'})[0].esito" % a1)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    R["bottoni_esito"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az-r[data-azr=\"%s\"] .az-es3 button'),function(b){return b.textContent.trim()+(b.classList.contains('on')?'*':'')})" % a1)
    pg.click('#vAz2 .az-r[data-azr="%s"] [data-az-act=risposta]' % a1); pg.wait_for_selector("#rsD[open]")
    stati = pg.evaluate("[].map.call(document.querySelectorAll('#rsF [name=stato] option'),function(o){return o.textContent})")
    R["stati_risposta"] = stati[-3:]; R["titolo_popup"] = pg.evaluate("document.querySelector('#rsT').textContent")
    pg.fill("#rsF [name=testo]", "Ha risposto, interessato"); pg.select_option("#rsF [name=stato]", "Interessato"); pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(300)
    R["dopo_risposta"] = pg.evaluate("[CRM_AZ.tutte().filter(function(a){return a.id==='%s'})[0].esito, CRM_AZ.perDeal(%s).filter(function(a){return a.deriv==='risp'}).length, CRM_API.stato(CRM_API.deals().filter(function(d){return d.id===%s})[0], CRM_API.deals().filter(function(d){return d.id===%s})[0].pl[0])]" % (a1, json.dumps(ids[0]), json.dumps(ids[0]), json.dumps(ids[0])))
    # --- fail da azione
    pg.click("#rAzioni"); a2 = nuova_azione(ids[1]); pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    pg.click('#vAz2 .az-r[data-azr="%s"] [data-az-act=fail]' % a2); pg.wait_for_selector("#rsD[open]")
    R["fail_senza_testo"] = (pg.click("#rsF button[type=submit]"), pg.evaluate("document.querySelector('#rsD').open"))[1]
    pg.fill("#rsF [name=testo]", "Non è interessato, budget assente"); pg.click("#rsF button[type=submit]"); pg.wait_for_timeout(300)
    R["dopo_fail"] = pg.evaluate("""(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return [CRM_API.stato(d,d.pl[0]),CRM_API.tipo(CRM_API.stato(d,d.pl[0])),CRM_API.esito(d)]})(%s)""" % json.dumps(ids[1]))
    pg.evaluate("CRM_API.schedaDeal(%s)" % json.dumps(ids[1])); pg.wait_for_selector("#sch[open]")
    R["scheda_fail"] = pg.evaluate("(document.querySelector('#sch .chiu-blk.perso')||{}).innerText")
    pg.evaluate("document.querySelector('#sch').close()"); pg.wait_for_timeout(300)
    # --- fail manuale da scheda
    pg.evaluate("CRM_API.schedaDeal(%s)" % json.dumps(ids[2])); pg.wait_for_selector("#sch[open]")
    pg.select_option("#sch select[data-pip]", "Perso"); pg.wait_for_selector("#chiuD[open]")
    R["label_chiusura"] = pg.evaluate("[document.querySelector('#chiuT').textContent, document.querySelector('#chiuMl').textContent]")
    pg.fill("#chiuF [name=motivo]", "Ha scelto un concorrente"); pg.click("#chiuOk"); pg.wait_for_timeout(300)
    R["nota_fail"] = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.deriv==='failnota'}).map(function(a){return [a.tipo,a.testo,a.esec]})" % json.dumps(ids[2]))
    pg.wait_for_timeout(500); R["scheda_manuale"] = pg.evaluate("(document.querySelector('#sch .chiu-blk.perso')||{}).innerText")
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False, indent=1))
