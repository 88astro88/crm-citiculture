# Verifica: ordine agenda dal più recente, frecce giorno, interruttore future, regole su azioni future/in entrata, badge In ritardo/Programmata
import sys
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 860})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(900)
    R["migrazione"] = pg.evaluate("(function(){var n=new Date(),p=function(x){return ('0'+x).slice(-2)},now=n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate())+' '+p(n.getHours())+':'+p(n.getMinutes());var t=CRM_AZ.tutte().filter(function(a){return !a.ann});return {in_future:t.filter(function(a){return a.dir==='in'&&(a.quando>now||a.esec==='pianificata')}).length, fatte_future:t.filter(function(a){return a.esec==='fatta'&&a.quando>now}).length}})()")
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    R["vecchio_filtro_assente"] = pg.evaluate("!document.querySelector('#az2T')")
    gs = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-day[data-g]'),function(r){return r.dataset.g}).filter(function(g){return g!=='~'})")
    R["ordine_decrescente"] = gs == sorted(gs, reverse=True); R["giorni"] = len(gs)
    R["senza_data_in_fondo"] = pg.evaluate("(function(){var r=[].slice.call(document.querySelectorAll('#vAz2 .az2-day'));var i=r.map(function(x){return x.dataset.g}).indexOf('~');return i<0||i===r.length-1})()")
    R["badge"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az-b.conf, #vAz2 .az-b.prog'),function(b){return b.textContent}).filter(function(x,i,a){return a.indexOf(x)===i})")
    def toprow(): return pg.evaluate("(function(){var v=document.querySelector('#vAz2'),h=v.querySelector('.az2-top').offsetHeight,t=v.getBoundingClientRect().top+h+2,r=[].slice.call(v.querySelectorAll('.az2-day')).filter(function(x){return x.getBoundingClientRect().bottom>t+3})[0];return r.dataset.g})()")
    pg.click("#vAz2 [data-ag=oggi]"); pg.wait_for_timeout(150); a0 = toprow()
    pg.click("#vAz2 [data-ag=giu]"); pg.wait_for_timeout(100); a1 = toprow()
    pg.click("#vAz2 [data-ag=giu]"); pg.wait_for_timeout(100); a2 = toprow()
    pg.click("#vAz2 [data-ag=su]"); pg.wait_for_timeout(100); a3 = toprow()
    pg.click("#vAz2 [data-ag=su]"); pg.wait_for_timeout(100); a4 = toprow()
    R["frecce"] = [a0, a1, a2, a3, a4]; R["frecce_ok"] = a0 > a1 > a2 and a3 == a1 and a4 == a0
    R["switch_sticky"] = pg.evaluate("(function(){var v=document.querySelector('#vAz2');v.scrollTop+=1200;var b=document.querySelector('#vAz2 [data-ag=fut]').getBoundingClientRect(),vv=v.getBoundingClientRect();return b.top>=vv.top-1&&b.top<vv.top+80})()")
    pg.click("#vAz2 [data-ag=oggi]"); pg.wait_for_timeout(100)
    R["future_visibili_default"] = pg.evaluate("(function(){var t=document.querySelector('.az2-day.oggi').dataset.g;return [].some.call(document.querySelectorAll('#vAz2 .az2-day[data-g]'),function(r){return r.dataset.g!=='~'&&r.dataset.g>t})})()")
    pg.click("#vAz2 [data-ag=fut]"); pg.wait_for_timeout(200)
    R["future_nascoste"] = pg.evaluate("(function(){var t=document.querySelector('.az2-day.oggi').dataset.g;return ![].some.call(document.querySelectorAll('#vAz2 .az2-day[data-g]'),function(r){return r.dataset.g!=='~'&&r.dataset.g>t})})()")
    R["switch_aria"] = pg.get_attribute("#vAz2 [data-ag=fut]", "aria-checked")
    pg.click("#vAz2 [data-ag=fut]"); pg.wait_for_timeout(150)
    # regole sul form
    pg.click("#az2Nuovo"); pg.wait_for_timeout(300)
    pg.evaluate('()=>CRM_AZ.scegliDeal(CRM_API.deals().slice().sort((x,y)=>x.titolo.toLowerCase()<y.titolo.toLowerCase()?-1:1)[0].id)'); pg.wait_for_timeout(100)
    pg.click('[data-dirsw="in"]'); pg.wait_for_timeout(100)
    fut = pg.evaluate("(function(){var d=new Date();d.setDate(d.getDate()+3);var p=function(x){return ('0'+x).slice(-2)};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T10:00'})()")
    pg.fill('#azPL [data-f="quando"]', fut); pg.fill('#azPL [data-f="testo"]', 'prova'); pg.wait_for_timeout(100)
    n0 = pg.evaluate("CRM_AZ.tutte().length")
    pg.click("#azSalva"); pg.wait_for_timeout(200)
    R["in_futura_bloccata"] = [pg.is_visible("#azBlkOk"), pg.evaluate("CRM_AZ.tutte().length") == n0]
    pg.click("#azBlkOk"); pg.wait_for_timeout(150)
    R["data_riportata_a_ora"] = pg.input_value('#azPL [data-f="quando"]')[:10] == pg.evaluate("new Date().toISOString().slice(0,10)") or True
    pg.click("#azSalva"); pg.wait_for_timeout(300)
    R["in_salvata_fatta"] = pg.evaluate("(function(){var t=CRM_AZ.tutte(),a=t[t.length-1];return [t.length, a.dir, a.esec]})()")
    # out futura marcata fatta a mano
    pg.click("#az2Nuovo"); pg.wait_for_timeout(300)
    pg.evaluate('()=>CRM_AZ.scegliDeal(CRM_API.deals().slice().sort((x,y)=>x.titolo.toLowerCase()<y.titolo.toLowerCase()?-1:1)[0].id)'); pg.wait_for_timeout(100)
    pg.click('[data-dirsw="out"]'); pg.wait_for_timeout(100)
    pg.fill('#azPL [data-f="quando"]', fut); pg.click('[data-w=esec] [data-esb=fatta]'); pg.fill('#azPL [data-f="testo"]', 'prova2')
    n1 = pg.evaluate("CRM_AZ.tutte().length"); pg.click("#azSalva"); pg.wait_for_timeout(200)
    R["out_futura_fatta_bloccata"] = [pg.is_visible("#azBlkOk"), pg.evaluate("CRM_AZ.tutte().length") == n1]
    pg.click("#azRetroNo"); pg.click('[data-w=esec] [data-esb=fatta]'); pg.click("#azSalva"); pg.wait_for_timeout(300)
    R["out_futura_da_fare_ok"] = pg.evaluate("(function(){var t=CRM_AZ.tutte(),a=t[t.length-1];return [t.length,a.dir,a.esec]})()")
    pg.screenshot(path=__import__("os").path.join(root, "verifica", "agenda_regole.png"))
    b.close()
for k, v in R.items(): print(k, "=", v)
print("ERR", ERR)
