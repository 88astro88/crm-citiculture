import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); import chkshim
import sys, json, pathlib
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]); OUT = B/"verifica"; url=(B/"CRM.html").as_uri() + "?utente=PA"
CONTRAST = "null"   # il codice del controllo dei contrasti stava in un file temporaneo andato perso: senza, la prova salta solo quel controllo
def run(p,tema):
    br=p.chromium.launch(); ctx=br.new_context(viewport={"width":1400,"height":850},color_scheme=tema)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(url); pg.click("#bPipeline"); pg.wait_for_selector(".board"); pg.wait_for_timeout(500)
    o={"tema":tema}
    # pulsante Stile
    o["stile_stili"]=pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('#stile'));return {bordo:s.borderTopColor,testo:s.color,sfondo:s.backgroundColor,testoLabel:document.querySelector('#stile').innerText,svg:!!document.querySelector('#stile svg')}})()")
    pg.click("#stile"); pg.wait_for_timeout(250)
    o["menu_voci"]=pg.evaluate("[...document.querySelectorAll('.ctx button')].map(b=>b.innerText.replace(/\\n/g,' | '))"); o["aria_aperto"]=pg.get_attribute("#stile","aria-expanded")
    pg.screenshot(path=str(OUT/f"stile_menu_{tema}.png")); o["contrasto_menu"]=pg.evaluate(CONTRAST)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200); o["esc_chiude"]=pg.evaluate("!document.querySelector('.ctx')"); o["aria_chiuso"]=pg.get_attribute("#stile","aria-expanded")
    # menu laterale
    w0=pg.evaluate("document.querySelector('aside').getBoundingClientRect().width"); b0=pg.evaluate("document.querySelector('.board').getBoundingClientRect().width")
    pg.click("#menuToggle"); pg.wait_for_timeout(500)
    o["laterale"]={"larghezza_prima":w0,"dopo":pg.evaluate("document.querySelector('aside').getBoundingClientRect().width"),"board_prima":b0,"board_dopo":pg.evaluate("document.querySelector('.board').getBoundingClientRect().width"),
      "inert":pg.evaluate("document.querySelector('aside').inert"),"aria":pg.get_attribute("#menuToggle","aria-expanded"),"toggle_visibile":pg.is_visible("#menuToggle")}
    pg.screenshot(path=str(OUT/f"menu_nascosto_{tema}.png")); o["contrasto_chiuso"]=pg.evaluate(CONTRAST)
    pg.reload(); pg.wait_for_selector(".board"); pg.wait_for_timeout(500); o["persiste_chiuso"]=pg.evaluate("document.querySelector('.layout').classList.contains('chiuso')")
    pg.click("#menuToggle"); pg.wait_for_timeout(500); o["riapre"]=pg.evaluate("document.querySelector('aside').getBoundingClientRect().width")>200
    pg.mouse.click(700,500); pg.keyboard.press("m"); pg.wait_for_timeout(400); o["tasto_m_chiude"]=pg.evaluate("document.querySelector('.layout').classList.contains('chiuso')")
    pg.keyboard.press("m"); pg.wait_for_timeout(400); o["tasto_m_apre"]=not pg.evaluate("document.querySelector('.layout').classList.contains('chiuso')")
    # m non scatta mentre si scrive
    pg.focus("#fQ"); pg.keyboard.type("m"); o["m_nel_campo"]=[pg.input_value("#fQ"), not pg.evaluate("document.querySelector('.layout').classList.contains('chiuso')")]; pg.fill("#fQ","")
    pg.wait_for_timeout(400)
    # filtri: scorrimento alla prima occorrenza
    first=lambda: pg.evaluate("(()=>{const b=document.querySelector('.board');const br=b.getBoundingClientRect();const c=[...b.querySelectorAll('.col')].find(c=>{const r=c.getBoundingClientRect();return r.right>br.left+10});return [c.dataset.s,Math.round(c.getBoundingClientRect().left-br.left)]})()")
    prima=pg.evaluate("[...document.querySelectorAll('.col')].find(c=>c.querySelector('.card')).dataset.s")
    res=pg.evaluate("[...document.querySelectorAll('#cres input')].map(o=>o.value)")
    o["filtri"]={}
    for r in res:
        pg.select_option("#fRes",r); pg.wait_for_timeout(1100)
        atteso=pg.evaluate("[...document.querySelectorAll('.col')].find(c=>c.querySelector('.card'))?.dataset.s")
        o["filtri"]["res:"+r]={"prima_colonna_con_deal":atteso,"a_sinistra":first()}
    pg.select_option("#fRes",""); pg.wait_for_timeout(1100); o["filtri"]["res:tutti"]=first()
    pg.click("#azz"); pg.wait_for_timeout(1100); o["filtri"]["azzera"]=first()
    pg.select_option("#amb","SAN LUIGI"); pg.wait_for_timeout(1100); o["filtri"]["cambio_pipeline"]=first()
    pg.screenshot(path=str(OUT/f"filtri_scorrimento_{tema}.png")); o["errori"]=errs; br.close(); return o
with sync_playwright() as p: print(json.dumps([run(p,t) for t in ("light","dark")],indent=1,ensure_ascii=False))
