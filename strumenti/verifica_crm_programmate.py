# Verifica: scadenza a giorni (oggi = «da fare oggi», ritardo dal giorno dopo) e azioni programmate (data futura) già «gestite»
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []; J = json.dumps
def chk(n, v): OK.append((n, bool(v)))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(1,2)[0].id")
    def crea(testo, giorni, ora):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]")
        if not pg.evaluate("!!document.querySelector('#azPL [data-f=testo]')"): pg.click("#azAdd")
        pg.fill("#azPL [data-f=testo]", testo)
        pg.evaluate("""(a)=>{var q=document.querySelector('#azPL [data-f=quando]');var x=new Date();x.setDate(x.getDate()+a[0]);var p=function(n){return ('0'+n).slice(-2)};
          q.value=x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+'T'+a[1];q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));}""", [giorni, ora])
        pg.click("#azSalva"); pg.wait_for_timeout(300)
        pg.evaluate("(function(){var b=document.querySelector('#azRetroSi'); if(b) b.click();})()"); pg.wait_for_timeout(400)
        pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
        return [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == testo][0]["id"]
    # oggi alle 00:01 (già passata come ora) e ieri, domani
    oggi = crea("T oggi mattina", 0, "00:01"); ieri = crea("T ieri", -1, "09:00"); dom = crea("T domani", 1, "10:00")
    fase = lambda i: pg.evaluate("CRM_AZ.fase(CRM_AZ.tutte().filter(function(a){return a.id===%s})[0])" % J(i))
    chk("1 oggi (anche se l'ora è passata) = pianificata, non in ritardo", fase(oggi) == "pianificata")
    chk("2 ieri = da confermare (in ritardo)", fase(ieri) == "da_confermare")
    chk("3 domani = pianificata", fase(dom) == "pianificata")
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300)
    if pg.evaluate("document.querySelector('[data-ag=fut]').getAttribute('aria-checked')==='true'"): pg.click("[data-ag=fut]")
    col = lambda i: pg.evaluate("(function(id){var r=document.querySelector('#vAz2 .az-r[data-azr=\"'+id+'\"]');return r?r.closest('.az2-c').dataset.k:null})", i)
    pg.evaluate("document.querySelectorAll('.az2-fut[data-ag=pip],[data-ag=azzera]').forEach(function(x){})")
    chk("4 interruttore futuro spento: domani non si vede", col(dom) is None)
    chk("5 oggi: visibile in «Da gestire»", col(oggi) == "att")
    chk("6 ieri: in «Da gestire»", col(ieri) == "att")
    pg.click("[data-ag=fut]"); pg.wait_for_timeout(300)
    chk("7 interruttore futuro acceso: domani compare in «Gestite»", col(dom) == "fatta")
    chk("8 badge: oggi «Da fare oggi», domani «Programmata»", pg.evaluate("(function(){var t=function(id){var r=document.querySelector('#vAz2 .az-r[data-azr=\"'+id+'\"]');return r?r.innerText:''};return /DA FARE OGGI|Da fare oggi/i.test(t(%s)) && /PROGRAMMATA|Programmata/i.test(t(%s))})()" % (J(oggi), J(dom))))
    # trascino domani in «Da gestire»: non deve cambiare nulla
    pg.evaluate("""(id)=>{var r=document.querySelector('#vAz2 .az-r[data-azr="'+id+'"]');var dt=new DataTransfer();r.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
      var c=r.closest('.az2-day').querySelector('.az2-c.az2-att');c.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""", dom); pg.wait_for_timeout(300)
    chk("9 trascinare una programmata in «Da gestire» non la cambia", col(dom) == "fatta" and fase(dom) == "pianificata")
    pg.screenshot(path=root + "/strumenti/shot/programmate.png")
    print("FALLITI:", [n for n, v in OK if not v]); print(len(OK), "controlli | errori:", ERR)
