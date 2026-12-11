# Verifica: Agenda a due colonne «Da gestire» / «Gestite»: nomi, interruttore, trascinamento (alert, follow-up, risposta, riapertura con nota senza annullare)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    # il default di una nuova azione è «da fare»: nelle prove, salvando dal modulo si segna «Fatta» (data non futura) e si conferma l'avviso
    _c0 = pg.click
    def _cf(sel, **k):
        if sel == "#azSalva":
            pg.evaluate("(function(){var c=document.querySelector('#azPL [data-fchk=esec]'); var q=document.querySelector('#azPL [data-f=quando]'); if(c && !c.checked && q && q.value && new Date(q.value)<=new Date()){c.checked=true; c.dispatchEvent(new Event('change',{bubbles:true})); c.dispatchEvent(new Event('input',{bubbles:true}));}})()")
            r = _c0(sel, **k); pg.wait_for_timeout(250)
            pg.evaluate("(function(){var b=document.querySelector('#azFattaSi'); var r=document.querySelector('#azRetro'); if(b && r && !r.hidden) b.click();})()")
            return r
        return _c0(sel, **k)
    pg.click = _cf

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    ids = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'}).slice(0,3).map(function(d){return d.id})")
    d = ids[1]
    def nuova(testo, dirs="out"):
        pg.evaluate("CRM_AZ.nuova(%s)" % J(d)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
        pg.click('#azPL [data-dirsw=%s]' % dirs); pg.fill('#azPL [data-f=testo]', testo)
    def salva(): pg.click("#azSalva"); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#azP').close()"); pg.wait_for_timeout(200)
    nuova("Uscita uno"); salva(); nuova("Uscita due"); salva(); nuova("Ricevuta", "in"); salva()
    def az(t): return [a for a in pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)) if a.get("testo") == t][0]
    U1, U2, R = az("Uscita uno")["id"], az("Uscita due")["id"], az("Ricevuta")["id"]
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#az2T [data-az2t=tutte]').click()") if pg.evaluate("!!document.querySelector('#az2T [data-az2t=tutte]')") else None
    pg.click("#vAz2 [data-ag=oggi]"); pg.wait_for_timeout(200)
    chk("1 colonna «Gestite» e interruttore rinominato", pg.evaluate("!!document.querySelector('#vAz2 .az2-fatta') && /Gestite/.test(document.querySelector('#vAz2 h3.az2-fatta').innerText) && /Mostra solo azioni ancora da gestire/.test(document.querySelector('#vAz2').innerText) && !/Mostra solo task list/.test(document.querySelector('#vAz2').innerText)"))
    def lato(i): return pg.evaluate("(function(id){var r=document.querySelector('#vAz2 .az-r[data-azr=\"'+id+'\"]');return r?r.closest('.az2-c').dataset.k:null})", i)
    chk("2 U2 (senza follow-up) a sinistra, U1 (gestita) a destra, ricevuta a sinistra", lato(U2) == "att" and lato(U1) == "fatta" and lato(R) == "att")
    chk("3 le azioni «Da gestire» sono trascinabili (anche senza follow-up)", pg.evaluate("[].every.call(document.querySelectorAll('#vAz2 .az-r[data-azr=\"%s\"], #vAz2 .az-r[data-azr=\"%s\"]'),function(r){return r.draggable})" % (U2, R)))
    def drag(i, k):
        pg.evaluate("""(a)=>{var id=a[0],k=a[1];var r=document.querySelector('#vAz2 .az-r[data-azr="'+id+'"]');var dt=new DataTransfer();
          r.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
          var c=r.closest('.az2-day').querySelector('.az2-c.az2-'+(k==='fatta'?'fatta':'att'));
          c.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
          c.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}""", [i, k]); pg.wait_for_timeout(300)
    chiudi = lambda: pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(x){x.close()})")
    # uscita senza follow-up → Gestite: pannello del follow-up già collegato
    drag(U2, "fatta")
    chk("3b senza follow-up: compare l'avviso, il pannello non è ancora aperto", pg.evaluate("document.querySelector('#cfD').open && document.querySelector('#cfB').innerText.indexOf('non ha un follow-up')>=0 && !document.querySelector('#azP').open"))
    pg.click("#cfAnn"); pg.wait_for_timeout(150)
    chk("3c annulla nell'avviso: U2 resta a sinistra, nessun pannello", lato(U2) == "att" and not pg.evaluate("document.querySelector('#azP').open"))
    drag(U2, "fatta"); pg.click("#cfSi"); pg.wait_for_timeout(300)
    chk("4 senza follow-up → Gestite: si apre il pannello (Follow-up)", pg.evaluate("document.querySelector('#azP').open && document.querySelector('#azPT').innerText.endsWith('(Follow-up)')") and pg.evaluate("[].some.call(document.querySelectorAll('#azPL [data-fprec]'),function(c){return c.checked && c.dataset.fprec===%s})" % J(U2)))
    chiudi(); pg.wait_for_timeout(150)
    chk("5 annullato: U2 resta a sinistra", lato(U2) == "att")
    # ricevuta → Gestite: pannello di risposta
    drag(R, "fatta")
    chk("5b ricevuta senza risposta: compare l'avviso", pg.evaluate("document.querySelector('#cfD').open && document.querySelector('#cfB').innerText.indexOf('senza risposta')>=0 && !document.querySelector('#azP').open"))
    pg.click("#cfSi"); pg.wait_for_timeout(300)
    chk("6 ricevuta → Gestite: si apre il pannello (Rispondi) con la ricevuta spuntata", pg.evaluate("document.querySelector('#azP').open && document.querySelector('#azPT').innerText.endsWith('(Rispondi)')") and pg.evaluate("[].some.call(document.querySelectorAll('#azPL [data-fprec]'),function(c){return c.checked && c.dataset.fprec===%s})" % J(R)))
    chiudi(); pg.wait_for_timeout(150)
    chk("7 annullato: la ricevuta resta a sinistra", lato(R) == "att")
    # azione gestita → Da gestire: scollegata, nota nello storico, nessuna azione annullata
    n_forz0 = pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).length" % J(d))
    drag(U1, "att")
    A = pg.evaluate("CRM_AZ.perDeal(%s)" % J(d)); u1 = [a for a in A if a["id"] == U1][0]; u2 = [a for a in A if a["id"] == U2][0]
    chk("8 U1 torna a sinistra (senza follow-up)", lato(U1) == "att")
    chk("9 U2 non è stata annullata e non gestisce più U1", not u2.get("ann") and U1 not in (u2.get("lega") or []))
    chk("10 nota «Azione riaperta» nello storico", pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz'}).length" % J(d)) == n_forz0 + 1 and pg.evaluate("CRM_AZ.perDeal(%s).some(function(a){return a.tipo==='forz' && a.oggetto==='Azione riaperta'})" % J(d)))
    b.close()
print(json.dumps({"ERR": ERR}, ensure_ascii=False))
print([n for n, v in OK if not v] and "FALLITI: %s" % [n for n, v in OK if not v] or "FALLITI: []")
print(OK)
