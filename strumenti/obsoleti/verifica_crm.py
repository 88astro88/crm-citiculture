import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B / "verifica"
url = (B / "CRM.html").as_uri()
CONTRAST = """
() => {
  const cv=document.createElement('canvas').getContext('2d');
  const rgb=(c)=>{cv.fillStyle='#000';cv.fillStyle=c;const h=cv.fillStyle;
    if(h[0]==='#')return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).concat([1]);
    const m=h.match(/[\\d.]+/g).map(Number);const k=h.startsWith('color(')?255:1;return [m[0]*k,m[1]*k,m[2]*k,m[3]===undefined?1:m[3]];};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const bgOf=(el)=>{let layers=[];for(let e=el;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c[3]>0){layers.push(c);if(c[3]>=1)break}}
    let base=[255,255,255];for(let i=layers.length-1;i>=0;i--){const c=layers[i];base=[0,1,2].map(k=>c[k]*c[3]+base[k]*(1-c[3]))}return base};
  const opac=(el)=>{let o=1;for(let e=el;e;e=e.parentElement)o*=parseFloat(getComputedStyle(e).opacity);return o};
  const res={};
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(w.nextNode()){const n=w.currentNode;if(!n.nodeValue.trim())continue;const el=n.parentElement;if(el.closest('button:disabled'))continue;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')continue;const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
    if(el.closest('[hidden]'))continue;
    const fg=rgb(cs.color), bg=bgOf(el), o=opac(el);
    const f=[0,1,2].map(k=>fg[k]*fg[3]*o+bg[k]*(1-fg[3]*o));
    const L1=lum(f),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
    if(ratio<4.5){const key=(el.className||el.tagName)+'|'+el.textContent.trim().slice(0,24);res[key]=Math.round(ratio*100)/100}}
  return res;
}
"""
def settle(pg):
    pg.mouse.move(2,2); pg.wait_for_timeout(600); return pg.evaluate(CONTRAST)
def run(p, tema, reduce=False):
    ctx = p.chromium.launch().new_context(viewport={"width":1400,"height":850}, color_scheme="dark" if tema=="dark" else "light",
                                          reduced_motion="reduce" if reduce else "no-preference")
    ctx.add_init_script("try{localStorage.setItem('tema','%s')}catch(e){}" % tema)
    pg = ctx.new_page(); errs=[]
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
    pg.goto(url); pg.wait_for_selector("table.tab")
    out = {"tema": tema, "reduce": reduce, "data-theme": pg.evaluate("document.documentElement.dataset.theme")}
    pg.mouse.move(2,2); pg.wait_for_timeout(600); pg.screenshot(path=str(OUT/f"elenco_{tema}.png"))
    out["contrasto_elenco"] = settle(pg)
    pg.click("tr[data-id]"); pg.wait_for_selector("dialog[open]")
    pg.mouse.move(2,2); pg.wait_for_timeout(600); pg.screenshot(path=str(OUT/f"scheda_{tema}.png"))
    out["contrasto_scheda"] = settle(pg)
    pg.keyboard.press("Escape"); out["esc_chiude_scheda"] = pg.evaluate("!document.querySelector('dialog').open")
    pg.click("#bPipeline"); pg.wait_for_selector(".board")
    out["pipeline_scelta"] = pg.evaluate("document.querySelector('#cpip input:checked').value")
    pg.mouse.move(2,2); pg.wait_for_timeout(600); pg.screenshot(path=str(OUT/f"pipeline_{tema}.png"))
    out["contrasto_pipeline"] = settle(pg)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # trascinamento reale
    card = pg.locator(".card").first; did = card.get_attribute("data-id")
    src = pg.evaluate("(id)=>{const c=document.querySelector('.card[data-id=\"'+id+'\"]');return c.closest('.col').dataset.s}", did)
    dst = pg.evaluate("(id)=>document.querySelector('.card[data-id=\"'+id+'\"]').closest('.col').nextElementSibling.dataset.s", did)
    box = card.bounding_box(); pg.mouse.move(box["x"]+20, box["y"]+10); pg.mouse.down()
    pg.mouse.move(box["x"]+120, box["y"]+10, steps=5); pg.mouse.move(box["x"]+300, box["y"]+60, steps=10); pg.mouse.up()
    pg.wait_for_selector(".toast.show")
    out["drag"] = {"da":src,"a":dst,"avviso":pg.inner_text(".toast")[:70],
                   "ora_in":pg.evaluate("(id)=>document.querySelector('.card[data-id=\"'+id+'\"]').closest('.col').dataset.s",did),
                   "barra":pg.is_visible("#bar")}
    pg.mouse.move(2,2); pg.wait_for_timeout(600); pg.screenshot(path=str(OUT/f"pipeline_spostato_{tema}.png"))
    pg.keyboard.press("Control+z"); pg.wait_for_timeout(300)
    out["ctrl_z_riporta"] = pg.evaluate("(id)=>document.querySelector('.card[data-id=\"'+id+'\"]').closest('.col').dataset.s",did)==src
    out["barra_dopo_annulla"] = pg.is_visible("#bar")
    # menu tasto destro
    pg.locator(".card").first.click(button="right"); pg.wait_for_selector(".ctx")
    out["menu_voci"] = pg.locator(".ctx button").count()
    pg.mouse.move(2,2); pg.wait_for_timeout(600); pg.screenshot(path=str(OUT/f"menu_{tema}.png"))
    pg.keyboard.press("Escape"); out["esc_chiude_menu"] = pg.locator(".ctx").count()==0
    # scorciatoie: / porta nella ricerca, e dentro il campo "1"/"2" non cambiano vista
    pg.keyboard.press("/"); out["slash_focus"] = pg.evaluate("document.activeElement.id")=="fQ"
    pg.keyboard.type("21"); out["scrivendo_non_scatta"] = pg.evaluate("[document.querySelector('#fQ').value, document.querySelector('#bPipeline').classList.contains('on')]")
    # focus da tastiera
    pg.fill("#fQ",""); pg.locator("body").click(position={"x":700,"y":5}); pg.keyboard.press("Tab")
    out["focus_ring"] = pg.evaluate("getComputedStyle(document.activeElement).boxShadow!=='none'")
    if reduce:
        out["durata_anim_ms"] = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.col')).transitionDuration)*1000")
    out["errori_console"] = errs
    ctx.browser.close(); return out
with sync_playwright() as p:
    res=[run(p,"light"),run(p,"sabbia"),run(p,"salvia"),run(p,"dark"),run(p,"dark",True)]
print(json.dumps(res,ensure_ascii=False,indent=1))
