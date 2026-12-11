# Verifica (7/12/2026, regola di Paolo): un'azione si può segnare COMPLETATA nel passato, con un avviso; una futura al massimo oggi.
# - nuova azione con data passata e già completata: UN solo avviso (prima i due avvisi si rimandavano l'uno all'altro e non si salvava)
# - «Segna come completata» su un'azione passata: «Sì, completata il …» tiene la data, «No, completata oggi» la porta ad adesso (la vecchia in prev)
# - «Segna come completata» su un'azione futura: la data diventa oggi, con avviso
# - Modifica → Completata con data passata: avviso, data tenuta; eseguita = momento della registrazione; nel dettaglio «Segnata COMPLETATA il …»
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(700)
    E = pg.evaluate
    d = E("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
    OGGI = E("(function(){var x=new Date(),p=function(n){return ('0'+n).slice(-2)};return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())})()")
    FUT = E("(function(){var x=new Date(); x.setDate(x.getDate()+5); var p=function(n){return ('0'+n).slice(-2)};return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())})()")
    def az(t): return E("(function(){var a=CRM_AZ.perDeal(%s).filter(function(a){return a.testo===%s})[0]; return a?{id:a.id,esec:a.esec,quando:a.quando,prev:a.prev||'',eseguita:a.eseguita||'',retro:!!a.retro}:null})()" % (J(d), J(t)))
    def retro_txt(): return E("(function(){var r=document.querySelector('#azRetro'); return r && !r.hidden ? r.innerText : ''})()")
    def chiudi(): E("document.querySelector('#cfD').open && document.querySelector('#cfD').close(); document.querySelector('#azP').open && document.querySelector('#azP').close()"); pg.wait_for_timeout(150)
    def compila(t, q, fatta):
        E("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.fill('#azPL [data-f=testo]', t)
        E("(function(){var q=document.querySelector('#azPL [data-f=quando]'); q.value=%s; q.dispatchEvent(new Event('input',{bubbles:true})); q.dispatchEvent(new Event('change',{bubbles:true}));})()" % J(q))
        E("(function(f){var c=document.querySelector('#azPL [data-fchk=esec]'); if(c && c.checked!==f) c.click();})(%s)" % J(fatta)); pg.wait_for_timeout(150)
    def da_fare(t, q):   # nuova azione da fare con data passata o futura
        compila(t, q, False); pg.click("#azSalva"); pg.wait_for_timeout(300)
        if E("!!document.querySelector('#azRetroSi')") and retro_txt(): pg.click("#azRetroSi"); pg.wait_for_timeout(300)
        chiudi(); return az(t)
    def bottone_fatta(i):
        E("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
        E("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()"); pg.wait_for_timeout(150)
        E("document.querySelector('#azP [data-az-act=fatta][data-az-id=%s]').click()" % J(i)); pg.wait_for_timeout(300)

    # 1) nuova, data passata, già completata: un solo avviso, poi salvata
    compila("CP nuova passata", "2025-06-10T10:00", True); pg.click("#azSalva"); pg.wait_for_timeout(300)
    t1 = retro_txt(); chk("1 avviso «completata nel passato»", "COMPLETATA nel passato" in t1 and "10/06/2025" in t1)
    pg.click("#azCpSi"); pg.wait_for_timeout(400)
    a = az("CP nuova passata")
    chk("1b salvata completata alla sua data, senza altri avvisi", a and a["esec"] == "fatta" and a["quando"].startswith("2025-06-10") and not retro_txt())
    chk("1c inserita retroattivamente; eseguita = oggi (registrazione)", a and a["retro"] and a["eseguita"].startswith(OGGI))
    chiudi()
    # 2) nuova, data passata: «No, completata oggi»
    compila("CP nuova oggi", "2025-06-11T10:00", True); pg.click("#azSalva"); pg.wait_for_timeout(300); pg.click("#azCpOggi"); pg.wait_for_timeout(400)
    a = az("CP nuova oggi"); chk("2 «No, completata oggi»: data di oggi", a and a["esec"] == "fatta" and a["quando"].startswith(OGGI))
    chiudi()
    # 3) nuova da fare con data passata: resta com'era (avviso «data passata», salvata da fare)
    a = da_fare("CP da fare passata", "2025-06-12T10:00"); chk("3 da fare nel passato si salva", a and a["esec"] == "pianificata" and a["quando"].startswith("2025-06-12"))
    # 4) pulsante su azione passata: «Sì, completata il …» tiene la data, poi follow-up
    bottone_fatta(a["id"]); t4 = E("document.querySelector('#cfB').innerText")
    chk("4 avviso con le due scelte", E("document.querySelector('#cfD').open") and "COMPLETATA nel passato" in t4 and E("!!document.querySelector('#cfOggi')"))
    pg.click("#cfSi"); pg.wait_for_timeout(400); b4 = az("CP da fare passata")
    chk("4b data tenuta, completata, eseguita oggi", b4["esec"] == "fatta" and b4["quando"].startswith("2025-06-12") and b4["eseguita"].startswith(OGGI) and not b4["prev"])
    chk("4c poi si apre il follow-up", E("document.querySelector('#azPT').innerText").strip().endswith("(Follow-up)"))
    chiudi()
    # 5) pulsante su azione passata: «No, completata oggi»
    a = da_fare("CP da fare passata 2", "2025-06-13T10:00"); bottone_fatta(a["id"]); pg.click("#cfOggi"); pg.wait_for_timeout(400); b5 = az("CP da fare passata 2")
    chk("5 «No, completata oggi»: data oggi, vecchia in prev", b5["esec"] == "fatta" and b5["quando"].startswith(OGGI) and b5["prev"].startswith("2025-06-13"))
    chiudi()
    # 6) pulsante su azione futura: avviso, data oggi
    a = da_fare("CP futura", FUT + "T10:00"); bottone_fatta(a["id"]); t6 = E("document.querySelector('#cfB').innerText")
    chk("6 avviso «la data diventa oggi», senza «No, completata oggi»", "diventa oggi" in t6 and not E("!!document.querySelector('#cfOggi')"))
    pg.click("#cfSi"); pg.wait_for_timeout(400); b6 = az("CP futura")
    chk("6b futura: completata oggi, prevista in prev", b6["esec"] == "fatta" and b6["quando"].startswith(OGGI) and b6["prev"].startswith(FUT))
    chiudi()
    # 7) Modifica → Completata su un'azione da fare non retroattiva (importata), con la data passata invariata (il caso di Caterina del 7/12)
    x = E("(function(){var o=new Date().toISOString().slice(0,10),r=null;CRM_API.deals().forEach(function(d){if(r||d.pl[0]==='Non assegnati'||CRM_API.tipo(CRM_API.stato(d,d.pl[0]))!=='aperto')return;CRM_AZ.perDeal(d.id).forEach(function(a){if(!r&&a.esec!=='fatta'&&a.dir!=='in'&&a.tipo!=='forz'&&!a.retro&&a.quando&&a.quando.slice(0,10)<o)r={d:d.id,id:a.id,q:a.quando}})});return r})()")
    def per_id(): return E("(function(){var a=CRM_AZ.perDeal(%s).filter(function(a){return a.id===%s})[0]; return {esec:a.esec,quando:a.quando,eseguita:a.eseguita||''}})()" % (J(x["d"]), J(x["id"])))
    def apri_riga():
        E("CRM_AZ.nuova(%s)" % J(x["d"])); pg.wait_for_selector("#azP[open]"); pg.wait_for_timeout(200)
        E("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()"); pg.wait_for_timeout(150)
        pg.click('#azP .az-r[data-azr="%s"] .az-top' % x["id"]); pg.wait_for_timeout(300)
    apri_riga(); pg.click('#azP [data-vm=m]'); pg.wait_for_timeout(300)
    E("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); if(c && !c.checked) c.click();})()"); pg.wait_for_timeout(150)
    pg.click("#azSalva2"); pg.wait_for_timeout(300)
    chk("7 dal modulo: avviso «completata nel passato»", "COMPLETATA nel passato" in retro_txt())
    pg.click("#azCpSi"); pg.wait_for_timeout(300)
    chk("7b poi la conferma del follow-up", E("document.querySelector('#cfD').open")); pg.click("#cfSi"); pg.wait_for_timeout(400)
    b7 = per_id(); chk("7c completata alla sua data, eseguita oggi", b7["esec"] == "fatta" and b7["quando"] == x["q"] and b7["eseguita"].startswith(OGGI))
    chiudi(); apri_riga()
    chk("7d nel dettaglio «Segnata COMPLETATA il …»", "Segnata COMPLETATA il" in E("document.querySelector('#azP').innerText"))
    chiudi()
    chk("8 nessun errore JS", not ERR)
    print(json.dumps({"ERR": ERR, "checks": OK}, ensure_ascii=False))
    print("TUTTO OK" if all(v for _, v in OK) else "FALLITI: " + str([n for n, v in OK if not v]))
    b.close()
