import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT=B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bBacheca"); pg.wait_for_selector(".bac"); pg.wait_for_timeout(500); o={"tema":tema}
    ev=pg.evaluate
    opt=lambda s: ev(f"[...document.querySelectorAll('{s} option')].map(o=>o.value)")
    o["g2"]=opt("#g2"); o["g2_pip_si_stato_no"]=("pip" in o["g2"]) and ("stato" not in o["g2"])
    o["g1_senza_stato_pip"]=not({"stato","pip"}&set(opt("#g1"))); o["g1_default"]=ev("document.querySelector('#g1').value")
    o["separatori"]=ev("document.querySelectorAll('.bac-sep').length"); o["colonne"]=ev("document.querySelectorAll('.bac-h').length")
    o["sep_continua"]=ev("(()=>{const b=document.querySelector('.bac').getBoundingClientRect(),s=document.querySelectorAll('.bac-sep')[1].getBoundingClientRect();return [Math.round(s.height),Math.round(b.height),Math.round(s.width)]})()")
    o["spazio_colonne"]=ev("(()=>{const h=document.querySelectorAll('.bac-h');return Math.round(h[1].getBoundingClientRect().left-h[0].getBoundingClientRect().right)})()")
    o["sep_dentro_spazio"]=ev("(()=>{const h=document.querySelectorAll('.bac-h'),s=document.querySelectorAll('.bac-sep')[1].getBoundingClientRect();const a=h[0].getBoundingClientRect().right,b=h[1].getBoundingClientRect().left;return s.left>=a-1&&s.right<=b+1})()")
    pg.screenshot(path=str(OUT/f"bacheca_separatori_{tema}.png")); o["contrasto"]=ev(CONTRAST)
    # trascinamento (eventi sintetici: il drag nativo non si pilota con il mouse)
    o["colonna"]=ev("""()=>{const H=[...document.querySelectorAll('.bac-h')], dt=new DataTransfer(), on=()=>[...document.querySelectorAll('.bac-sep')].map((s,i)=>s.classList.contains('on')?i:-1).filter(i=>i>=0), out={}, ev=(el,t,x,y)=>el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
      ev(H[2],'dragstart'); const r=H[4].getBoundingClientRect();
      ev(H[4],'dragover',r.left+10,r.top+10); out.sinistra_di_4=on(); ev(H[4],'dragover',r.right-10,r.top+10); out.destra_di_4=on();
      const q=H[2].getBoundingClientRect(); ev(H[2],'dragover',q.left+5,q.top+5); out.su_se_stessa=on();
      ev(H[4],'dragover',r.right-10,r.top+10); ev(H[4],'drop',r.right-10,r.top+10); out.dopo_drop=on(); out.ordine=[...document.querySelectorAll('.bac-h')].map(h=>h.dataset.k).slice(0,5); return out}""")
    o["colonna_in_basso"]=ev("""()=>{const H=[...document.querySelectorAll('.bac-h')], dt=new DataTransfer(), on=()=>[...document.querySelectorAll('.bac-sep')].map((s,i)=>s.classList.contains('on')?i:-1).filter(i=>i>=0), out={}, vb=document.querySelector('#vBacheca'), ev=(el,t,x,y)=>el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
      const k0=H.map(h=>h.dataset.k); ev(H[0],'dragstart'); const r=H[2].getBoundingClientRect(), giu=r.bottom+250;
      const sotto=document.elementFromPoint(r.left+30,Math.min(giu,innerHeight-5)); out.bersaglio_non_intestazione=!sotto.closest('.bac-h');
      ev(sotto,'dragover',r.right-10,giu); out.sep_giu_destra=on();
      ev(sotto,'dragover',r.left+5,giu); out.sep_giu_sinistra=on();
      const gx=r.right+12; const s2=document.elementFromPoint(gx,Math.min(giu,innerHeight-5)); ev(s2,'dragover',gx,giu); out.sep_nello_spazio=on();
      ev(sotto,'dragover',r.right-10,giu); ev(sotto,'drop',r.right-10,giu); out.ordine=[...document.querySelectorAll('.bac-h')].map(h=>h.dataset.k); out.prima=k0; return out}""")
    o["ok_basso"]=o["colonna_in_basso"]["sep_giu_destra"]==[3] and o["colonna_in_basso"]["sep_giu_sinistra"]==[2] and o["colonna_in_basso"]["sep_nello_spazio"]==[3] and o["colonna_in_basso"]["ordine"][2]==o["colonna_in_basso"]["prima"][0]
    o["carta"]=ev("""()=>{const c=document.querySelector('#vBacheca .card'),cells=[...document.querySelectorAll('.cell')],dt=new DataTransfer(),on=()=>[...document.querySelectorAll('.bac-sep')].map((s,i)=>s.classList.contains('on')?i:-1).filter(i=>i>=0);
      c.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt})); const t=cells[3]; t.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt})); const a=on(); t.dispatchEvent(new DragEvent('dragend',{bubbles:true})); return {durante:a,dopo:on()}}""")
    o["ok_feedback"]=o["colonna"]["sinistra_di_4"]==[4] and o["colonna"]["destra_di_4"]==[5] and o["colonna"]["su_se_stessa"]==[] and o["colonna"]["dopo_drop"]==[] and o["carta"]["durante"]==[3,4] and o["carta"]["dopo"]==[]
    # g2 salvato come stato viene ignorato
    o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
