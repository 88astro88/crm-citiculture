# Verifica agenda: Oggi sticky nello stile dei bottoni, colonne senza bordo colorato, apertura su oggi, drag&drop cambia stato
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 860})

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    _ocF = pg.click   # 29/11: i filtri dell'area Azioni stanno in una tendina; prima di cliccarne uno la si apre
    def _clickF(sel, **k):
        if isinstance(sel, str) and "[data-agf" in sel:
            pg.evaluate("(function(){var m=document.querySelector('#vAz2 .az2-fmenu'); if(m && m.hidden) document.querySelector('#vAz2 .az2-fbtn').click();})()")
        return _ocF(sel, **k)
    pg.click = _clickF
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    R["oggi_visibile_all_apertura"] = pg.evaluate("(function(){var v=document.querySelector('#vAz2').getBoundingClientRect(),r=document.querySelector('#vAz2 .az2-day.oggi').getBoundingClientRect(),t=document.querySelector('#vAz2 .az2-top').getBoundingClientRect();return [Math.round(r.top-t.bottom), r.bottom<v.bottom]})()")
    pg.evaluate("document.querySelector('#vAz2').scrollTop+=1500"); pg.wait_for_timeout(100)
    R["bottone_sticky"] = pg.evaluate("(function(){var b=document.querySelector('#vAz2 [data-ag=oggi]').getBoundingClientRect(),v=document.querySelector('#vAz2').getBoundingClientRect();return [b.top>=v.top-1,b.bottom<=v.bottom, document.querySelector('#vAz2 [data-ag=oggi]').className]})()")
    R["bordo_colonne"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-colh'),function(c){return getComputedStyle(c).borderTopWidth})")
    pg.click("#vAz2 [data-ag=oggi]"); pg.wait_for_timeout(150)
    # drag&drop: prendi una azione fatta e portala in Da fare, poi in In attesa, poi in Fatte
    pg.click("#vAz2 [data-agf=tutte]")
    id_ = pg.evaluate("(function(){var r=document.querySelector('#vAz2 .az2-c.az2-fatta .az-r[data-azr]');return r&&r.dataset.azr})()")
    R["id"] = id_
    def stato():
        return pg.evaluate("(function(id){var r=document.querySelector('#vAz2 .az-r[data-azr=\"'+id+'\"]');var k=r?r.closest('.az2-c').dataset.k:null;return k==='att'?'dafare':k})", id_)
    def drag(k):
        pg.evaluate("""(a)=>{var id=a[0],k=a[1];var r=document.querySelector('#vAz2 .az-r[data-azr="'+id+'"]');var dt=new DataTransfer();
          r.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
          var c=document.querySelector('#vAz2 .az2-day.oggi .az2-c.az2-'+(k==='fatta'?'fatta':'att'));
          c.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
          c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""", [id_, k]); pg.wait_for_timeout(200)
    R["start"] = stato()
    drag("dafare"); R["dopo_dafare"] = [stato(), pg.evaluate("CRM_AZ.azione ? 1 : 0")]
    drag("attesa"); R["dopo_attesa"] = stato()   # un'azione in uscita trascinata a sinistra resta/va in «Da fare»
    R["regola_uscita_ok"] = R["dopo_attesa"] == "dafare"
    # da «Da fare» a «In attesa» (e viceversa) non si può trascinare: lo stato non cambia
    pg.evaluate("""(id)=>{var r=document.querySelector('#vAz2 .az-r[data-azr="'+id+'"]');var dt=new DataTransfer();r.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
      var c=document.querySelector('#vAz2 .az2-day:has(.az-r[data-azr="'+id+'"]) .az2-c.az2-att');c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""", id_); pg.wait_for_timeout(200)
    R["dafare_su_mezza_colonna_resta_dafare"] = stato() == "dafare"
    drag("fatta"); R["dopo_fatta"] = stato(); pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})"); pg.wait_for_timeout(150)   # una uscita senza follow-up trascinata in Gestite apre il pannello del follow-up: lo chiudo
    # filtri a pallino e scheda «In attesa di follow up»
    def conta(f): return pg.evaluate("(f)=>+document.querySelector('#vAz2 [data-agf=\"'+f+'\"] .n').textContent", f)
    R["contatori"] = [conta("tutte"), conta("oggi"), conta("scadute"), conta("senza"), conta("seguito")]
    R["tutte_e_somma"] = R["contatori"][0] >= R["contatori"][3] + R["contatori"][4]
    R["schede_seguito"] = pg.evaluate("document.querySelectorAll('#vAz2 .az-r:has(.az-b.sf)').length")
    pg.click("#vAz2 [data-agf=tutte]"); pg.click("#vAz2 [data-agf=seguito]"); pg.wait_for_timeout(150)
    R["filtro_seguito"] = pg.evaluate("[document.querySelectorAll('#vAz2 .az2-c.az2-att .az-r[data-azr]:not(:has(.az-b.sf))').length, document.querySelectorAll('#vAz2 .az-r:has(.az-b.sf)').length, document.querySelector('#vAz2 [data-agf=seguito]').getAttribute('aria-checked')]")
    pg.click("#vAz2 [data-agf=tutte]"); pg.click("#vAz2 [data-agf=scadute]"); pg.wait_for_timeout(150)
    R["filtro_dafare"] = pg.evaluate("[document.querySelectorAll('#vAz2 .az-r:has(.az-b.sf)').length, document.querySelectorAll('#vAz2 .az2-c.az2-att .az-r[data-azr]').length]")
    pg.click("#vAz2 [data-agf=tutte]"); pg.wait_for_timeout(150)
    R["colonne_totali"] = pg.evaluate("document.querySelectorAll('#vAz2 .az2-day')[0].querySelectorAll(':scope > .az2-c').length")
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
