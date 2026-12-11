# Verifica (11/12/2026, Paolo): nuova azione senza tipo di partenza; con Email in uscita il pannello azione si allarga e a destra compare
# la colonna della mail (Da, A, Cc, Oggetto, Testo, firma, allegati; in basso a destra Allegati, Gestisci firme, Salva bozza, Programma invio, Invia).
# Oggetto e Testo della colonna sono quelli dell'azione. Invia, Programma invio, Salva bozza e Gestisci firme non fanno ancora nulla.
# L'animazione c'è anche con «riduci movimento». Immagini in strumenti/shot/posta_<tema>.png. (2 temi)
import sys, json, os
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch()
    for tema in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 1600, "height": 950}, reduced_motion="reduce", color_scheme=tema); pg = ctx.new_page()
        pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
        pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
        pg.evaluate("document.documentElement.dataset.theme=%s" % J(tema))
        d = pg.evaluate("""(function(){var l=CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'});
          var c=l.filter(function(d){return (d.ct||[]).some(function(k){return CRM_ANAG.email(k)})}); return (c[0]||l[0]).id})()""")
        T = " [" + tema + "]"
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd"); pg.wait_for_timeout(300)
        chk("1 nuova azione: nessun tipo scelto" + T, pg.evaluate("document.querySelector('#azPL [data-f=tipo]').value===''") and "Scegli il tipo" in pg.inner_text("#azTBn"))
        chk("2 senza tipo la colonna della mail non c'è" + T, not pg.evaluate("document.querySelector('#azP').classList.contains('azp-mail')") and not pg.is_visible("#azM"))
        pg.fill("#azPL [data-f=testo]", "x"); pg.click("#azSalva"); pg.wait_for_timeout(200)
        chk("3 salvare senza tipo: «Scegli il tipo.»" + T, pg.is_visible("#azErr") and "Scegli il tipo" in pg.inner_text("#azErr"))
        pg.fill("#azPL [data-f=testo]", "")
        w0 = pg.evaluate("document.querySelector('#azP').getBoundingClientRect().width")
        pg.click("#azTB"); pg.click("#azTL2 [data-tv=email]")
        pg.wait_for_timeout(120); mezzo = pg.evaluate("document.querySelector('#azP').getBoundingClientRect().width")
        pg.wait_for_timeout(500)
        w1 = pg.evaluate("document.querySelector('#azP').getBoundingClientRect().width")
        chk("4 Email in uscita: la colonna della mail compare" + T, pg.evaluate("document.querySelector('#azP').classList.contains('azp-mail')") and pg.is_visible("#azM"))
        chk("5 il pannello si allarga" + T, w1 > w0 + 300)
        chk("6 si allarga con un'animazione, anche con «riduci movimento»" + T, w0 + 5 < mezzo < w1 - 5)
        chk("7 la colonna sta a destra, dentro il pannello" + T, pg.evaluate("(function(){var p=document.querySelector('#azP').getBoundingClientRect(),m=document.querySelector('#azM').getBoundingClientRect();return Math.abs(m.right-p.right)<3 && m.left>p.left+500})()"))
        chk("8 nel modulo Oggetto e Descrizione si nascondono" + T, not pg.is_visible("#azPL [data-f=oggetto]") and not pg.is_visible("#azPL [data-f=testo]"))
        lab = pg.evaluate("[].map.call(document.querySelectorAll('#azM .azm-f button'),function(b){return b.innerText.trim()})")
        chk("9 in basso a destra: Allegati, Gestisci firme, Salva bozza, Programma invio, Invia" + T, lab == ["Allegati", "Gestisci firme", "Salva bozza", "Programma invio", "Invia"])
        chk("10 i pulsanti stanno in basso a destra" + T, pg.evaluate("(function(){var m=document.querySelector('#azM').getBoundingClientRect(),i=document.querySelector('#azMInvia').getBoundingClientRect();return m.bottom-i.bottom<40 && m.right-i.right<40})()"))
        a0 = pg.input_value("#azMA"); em = pg.evaluate("(CRM_AZ.perDeal ? 0 : 0, (CRM_API.deals().filter(function(x){return x.id===%s})[0].ct||[]).map(function(k){return CRM_ANAG.email(k)}).filter(Boolean))" % J(d))
        chk("11 A: le email dei contatti scelti" + T, (not em) or any(e in a0 for e in em))
        pg.fill("#azMO", "Oggetto di prova"); pg.fill("#azMT", "Testo della mail di prova")
        chk("12 Oggetto e Testo finiscono nell'azione" + T, pg.input_value("#azPL [data-f=oggetto]") == "Oggetto di prova" and pg.input_value("#azPL [data-f=testo]") == "Testo della mail di prova")
        n0 = len(pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)))
        for k in ("#azMInvia", "#azMProg", "#azMBozza", "#azMFirme"): pg.click(k)
        pg.wait_for_timeout(200)
        chk("13 Invia, Programma invio, Salva bozza, Gestisci firme non fanno ancora nulla" + T, len(pg.evaluate("CRM_AZ.perDeal(%s)" % J(d))) == n0 and pg.is_visible("#azM") and not pg.is_visible("#azRetro"))
        f1 = os.path.join(root, "verifica", "posta_allegato.txt"); open(f1, "w", encoding="utf-8").write("prova")
        pg.set_input_files("#azMFile", [f1]); pg.wait_for_timeout(100)
        chk("14 Allegati: il file scelto compare" + T, "posta_allegato.txt" in pg.inner_text("#azMAll"))
        os.makedirs(os.path.join(root, "strumenti", "shot"), exist_ok=True); pg.screenshot(path=os.path.join(root, "strumenti", "shot", "posta_%s.png" % tema))
        pg.click("#azMAll [data-mtoglie]"); pg.wait_for_timeout(100)
        chk("15 la × toglie l'allegato" + T, not pg.is_visible("#azMAll"))
        pg.click("#azMX"); pg.wait_for_timeout(500)
        chk("16 la X chiude la colonna e rimette Oggetto e Descrizione, col testo scritto" + T, not pg.is_visible("#azM") and pg.is_visible("#azMApri") and pg.input_value("#azPL [data-f=testo]") == "Testo della mail di prova")
        pg.click("#azMApri"); pg.wait_for_timeout(500)
        chk("17 «Scrivi la mail» la riapre" + T, pg.is_visible("#azM") and pg.input_value("#azMT") == "Testo della mail di prova")
        pg.click("#azPL [data-dirsw=in]"); pg.wait_for_timeout(500)
        chk("18 Email in entrata: niente colonna" + T, not pg.is_visible("#azM"))
        pg.click("#azPL [data-dirsw=out]"); pg.wait_for_timeout(500)
        pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); if(c && c.checked){c.checked=false; c.dispatchEvent(new Event('change',{bubbles:true}));}})()")
        pg.click("#azSalva"); pg.wait_for_timeout(500)
        N = [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == "Testo della mail di prova"]
        chk("19 salvata: Email in uscita con oggetto e testo della colonna" + T, len(N) == 1 and N[0].get("tipo") == "email" and N[0].get("oggetto") == "Oggetto di prova")
        chk("20 salvata, la colonna si chiude" + T, not pg.is_visible("#azM"))
        if N:
            pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})"); pg.evaluate("CRM_AZ.apri(%s)" % J(N[0]["id"])) if pg.evaluate("typeof CRM_AZ.apri==='function'") else None
            pg.wait_for_timeout(400)
            chk("21 azione mail aperta in visualizzazione: niente colonna" + T, not pg.is_visible("#azM"))
        ctx.close()
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
