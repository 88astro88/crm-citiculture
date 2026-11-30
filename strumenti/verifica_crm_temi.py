import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B / "verifica"; OUT.mkdir(exist_ok=True)
url = (B / "CRM.html").as_uri() + "?utente=PA"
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
def nuovo(p, scheme):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850}, color_scheme=scheme)
    pg=ctx.new_page(); errs=[]; pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    return br,pg,errs
def run(p):
    o={}
    # 1) prima apertura: segue il sistema, nessun pulsante "Sistema"
    for sch in ("light","dark"):
        br,pg,errs=nuovo(p,sch); pg.goto(url); pg.wait_for_selector("table.tab")
        o["default_"+sch]=[pg.evaluate("document.documentElement.dataset.theme"), pg.evaluate("localStorage.getItem('tema')"), pg.evaluate("[...document.querySelectorAll('#tema button')].map(b=>b.textContent)"), pg.evaluate("document.querySelector('#tema button.on')?.dataset.t")]
        br.close()
    # 2) scelta esplicita: vince sul sistema e sopravvive alla ricarica
    br,pg,errs=nuovo(p,"dark"); pg.goto(url); pg.wait_for_selector("table.tab")
    for t in ("sabbia","salvia","light","dark","sabbia"):
        pg.click(f'#tema button[data-t="{t}"]'); pg.wait_for_timeout(200)
        o["scelta_"+t]=[pg.evaluate("document.documentElement.dataset.theme"), pg.evaluate("localStorage.getItem('tema')")]
    pg.reload(); pg.wait_for_selector("table.tab"); o["dopo_ricarica"]=[pg.evaluate("document.documentElement.dataset.theme"), pg.evaluate("document.querySelector('#tema button.on')?.dataset.t")]
    # 3) i quattro pulsanti stanno nella barra laterale senza tagli
    o["pulsanti_entrano"]=pg.evaluate("(()=>{const s=document.querySelector('#tema').getBoundingClientRect(),a=document.querySelector('aside').getBoundingClientRect();return [Math.round(s.right),Math.round(a.right),[...document.querySelectorAll('#tema button')].every(b=>b.scrollWidth<=b.clientWidth+1)]})()")
    # 4) contrasto e schermate nelle viste, per i due temi soft
    for t in ("sabbia","salvia"):
        pg.click(f'#tema button[data-t="{t}"]'); pg.wait_for_timeout(300)
        for v in ("bElenco","bPipeline","bBacheca"):
            pg.click("#"+v); pg.wait_for_timeout(500); pg.mouse.move(2,2); pg.wait_for_timeout(500)
            o[f"contrasto_{t}_{v}"]=pg.evaluate(CONTRAST); pg.screenshot(path=str(OUT/f"tema_{t}_{v}.png"))
    # 5) la priorità non c'è più
    pg.click("#bElenco"); pg.wait_for_timeout(300)
    o["priorita"]=pg.evaluate("[document.body.innerText.includes('Priorità'), !!document.querySelector('#cpri'), [...document.querySelectorAll('#g1 option,#g2 option')].some(x=>/prio/i.test(x.value+x.textContent)), document.querySelectorAll('table.tab th').length]")
    pg.click("tr[data-id]"); pg.wait_for_selector("dialog[open]"); o["priorita_scheda"]=pg.evaluate("document.querySelector('dialog[open]').innerText.includes('Priorità')"); pg.keyboard.press("Escape")
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps(run(p),indent=1,ensure_ascii=False))
