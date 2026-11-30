# dump degli stili calcolati di tutti gli elementi in vari stati; uso: stili_dump.py <cartella> <uscita.json>
import sys, json
from playwright.sync_api import sync_playwright
root, out = sys.argv[1], sys.argv[2]; R = {}; E = []
JS = """(function(){var o={},all=document.querySelectorAll('body *'),n=0;
 function path(e){var p=[];while(e&&e!==document.body){var i=0,s=e;while(s=s.previousElementSibling)i++;p.unshift(e.tagName+(e.id?'#'+e.id:'')+':'+i);e=e.parentElement}return p.join('>')}
 for(var k=0;k<all.length;k++){var e=all[k]; if(e.closest('svg')&&e.tagName!=='svg')continue; var cs=getComputedStyle(e),v=[];for(var j=0;j<cs.length;j++){var pr=cs[j]; if(pr.indexOf('transition')===0||pr.indexOf('--')===0)continue; v.push(pr+':'+cs.getPropertyValue(pr))}
   ['::before','::after'].forEach(function(ps){var c=getComputedStyle(e,ps); if(c.content&&c.content!=='none') v.push(ps+'|'+c.content+'|'+c.background+'|'+c.color+'|'+c.left+'|'+c.width)});
   var t=v.sort().join(';'),h=5381;for(var q=0;q<t.length;q++)h=((h*33)^t.charCodeAt(q))|0; o[path(e)]=h} return o})()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 860})
    pg.on("pageerror", lambda e: E.append(str(e)))
    pg.add_init_script("Date.now=(function(){var t=new Date('2026-11-29T15:30:00').getTime();return function(){return t}})();")
    pg.goto("file://" + root + "/CRM.html#elenco"); pg.wait_for_timeout(900); pg.add_style_tag(content="*,*::before,*::after{transition:none!important;animation:none!important}")
    def snap(nome):
        for t in (["light", "dark", "sabbia", "salvia"] if nome in ("pipeline", "agenda", "scheda") else ["light"]):
            pg.evaluate("document.documentElement.dataset.theme=%s" % json.dumps(t)); pg.wait_for_timeout(120)
            R[nome + "/" + t] = pg.evaluate(JS)
        pg.evaluate("document.documentElement.dataset.theme='light'")
    snap("elenco")
    pg.click("#bPipeline"); pg.wait_for_timeout(500); snap("pipeline")
    pg.click("#vPipeline .card >> nth=2"); pg.wait_for_timeout(700); snap("scheda")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.click("#bBacheca"); pg.wait_for_timeout(500); snap("bacheca")
    pg.click("#rAzioni"); pg.wait_for_timeout(500); pg.click("#bAz2A"); pg.wait_for_timeout(500); snap("agenda")
    pg.click("#bAz2S"); pg.wait_for_timeout(500); snap("settimana")
    pg.click("#bAz2M"); pg.wait_for_timeout(500); snap("mese")
    pg.click("#bAz2A"); pg.wait_for_timeout(400); pg.click("#az2Nuovo"); pg.wait_for_timeout(600); snap("pannello")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.click("#rContatti"); pg.wait_for_timeout(600); snap("contatti")
    pg.click("#rAziende"); pg.wait_for_timeout(600); snap("aziende")
    b.close()
json.dump({"R": R, "E": E}, open(out, "w"))
print(len(R), "stati,", sum(len(v) for v in R.values()), "elementi; errori:", E[:2])
