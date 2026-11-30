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
    pg.goto("file://" + root + "/CRM.html"); pg.wait_for_timeout(800)
    R["senza_data_da_fare"] = pg.evaluate("CRM_AZ.tutte().filter(function(a){return a.esec==='pianificata'&&!a.quando}).length")
    R["da_fare_oggi"] = pg.evaluate("CRM_AZ.tutte().filter(function(a){return a.esec==='pianificata'&&a.quando.slice(0,10)===new Date().toISOString().slice(0,10)}).length>=0")
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(400)
    id_ = pg.evaluate("document.querySelector('#vAz2 .az2-c.az2-fatta .az-r[data-azr]').dataset.azr")
    def info(): return pg.evaluate("(function(id){var a=CRM_AZ.tutte().filter(function(x){return x.id===id})[0];return [a.quando,CRM_AZ.fase(a),a.esito]})", id_) if False else pg.evaluate("(id)=>{var a=CRM_AZ.tutte().filter(x=>x.id===id)[0];return [a.quando,CRM_AZ.fase(a),a.esito||'']}", id_)
    def drag(giorno_sel, k):
        pg.evaluate("""(a)=>{var r=document.querySelector('#vAz2 .az-r[data-azr="'+a[0]+'"]');var dt=new DataTransfer();r.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
          var c=document.querySelector(a[1]+' .az2-c.az2-'+a[2]);c.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""", [id_, giorno_sel, k]); pg.wait_for_timeout(200)
    R["prima"] = info()
    oggi = pg.evaluate("document.querySelector('#vAz2 .az2-day.oggi').dataset.g")
    drag("#vAz2 .az2-day.oggi", "dafare"); R["oggi+dafare"] = info()
    g2 = pg.evaluate("(function(){var d=document.querySelectorAll('#vAz2 .az2-day');return [].filter.call(d,function(x){return x.dataset.g<document.querySelector('#vAz2 .az2-day.oggi').dataset.g&&x.dataset.g!=='~'}).pop().dataset.g})()")
    drag('#vAz2 .az2-day[data-g="%s"]' % g2, "fatta"); R["passato+fatta"] = [g2, info()]
    drag('#vAz2 .az2-day[data-g="%s"]' % g2, "dafare"); R["stesso_giorno+dafare"] = info()
    R["ERR"] = ERR; print(json.dumps(R, ensure_ascii=False))
