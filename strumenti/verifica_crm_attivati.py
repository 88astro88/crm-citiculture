# Verifica: secondo stato obbligatorio «Attivati» (schema, editor pipeline), preselezione dello stato con le azioni di contatto, nessuna tessera «Nessuna azione» in Agenda (decisione 28/11)
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(900)
    # 1 schema
    st = pg.evaluate("CRM_API.pipeline().map(function(p){return [p, CRM_API.stati(p)[0], CRM_API.stati(p)[1], CRM_API.tipo(CRM_API.stati(p)[1])]})")
    chk("1 ogni pipeline: Prospect, poi Attivati (aperto)", all(x[1] == "Prospect" and x[2] == "Attivati" and x[3] == "aperto" for x in st))
    # 2 editor
    pg.click("#gestPip"); pg.wait_for_timeout(250); pg.click('#pipB .pip-nome[data-p="PIACENZA"]'); pg.wait_for_timeout(250)
    r = pg.evaluate("""(function(){var rr=[].slice.call(document.querySelectorAll('#pipB .pst-r')); var f=function(i,a){var b=rr[i].querySelector('[data-act='+a+']'); return b?b.disabled:null};
      return {n1:rr[1].querySelector('.pst-n').value, d1:[f(1,'su'),f(1,'giu'),f(1,'del')], d2su:f(2,'su'), d0:[f(0,'su'),f(0,'giu'),f(0,'del')], t1:rr[1].querySelector('.pst-n').title.slice(0,14)}})()""")
    chk("2 riga 2 = Attivati, senza su / giù / elimina", r["n1"] == "Attivati" and r["d1"] == [True, True, True])
    chk("3 la terza non può salire sopra Attivati", r["d2su"] is True)
    chk("4 tooltip che spiega il secondo stato", r["t1"].startswith("Secondo stato"))
    pg.fill('#pipB .pst-r[data-i="1"] .pst-n', "Contattati"); pg.click("#pipSalva"); pg.wait_for_timeout(300)
    chk("5 rinominabile: Attivati → Contattati in PIACENZA", pg.evaluate("CRM_API.stati('PIACENZA')[1]") == "Contattati" and pg.evaluate("CRM_API.stati('GENERALE')[1]") == "Attivati")
    pg.evaluate("document.querySelector('#pipD').open && document.querySelector('#pipD').close()")
    pg.click("#gestPip"); pg.wait_for_timeout(250); pg.click("#pipNuova"); pg.wait_for_timeout(250)
    nn = pg.evaluate("[].map.call(document.querySelectorAll('#pipB .pst-r .pst-n'),function(i){return i.value})")
    chk("6 nuova pipeline: schema base con Prospect, Attivati, …", nn[:2] == ["Prospect", "Attivati"] and "In corso" in nn)
    pg.evaluate("document.querySelector('#pipD').close()")
    # 3 preselezione stato
    def deal_vuoto(pl_diversa=None):
        return pg.evaluate("""(function(){var l=CRM_API.deals().filter(function(d){return !d.copia_di && d.pl[0]!=='Non assegnati' && d.pl[0]!=='PIACENZA' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto' && !CRM_API.sospeso(d.id) && CRM_AZ.perDeal(d.id).length===0}); return l.length?[l[0].id,l[0].pl[0]]:null})()""")
    dv = deal_vuoto(); chk("7 trovato un deal aperto senza azioni per la prova", dv)
    did, dpl = dv
    pg.evaluate("(CRM_API.sposta(%s, 'Prospect'), 0)" % J(did)); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
    chk("8 deal portato in Prospect", pg.evaluate("CRM_API.stato(CRM_API.deals().filter(function(d){return d.id===%s})[0], %s)" % (J(did), J(dpl))) == "Prospect")
    def apri_nuova(tipo=None, dirs=None):
        pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
        pg.evaluate("CRM_AZ.nuova(%s)" % J(did)); pg.wait_for_selector("#azP[open]"); pg.click("#azAdd")
        if tipo: pg.click("#azTB"); pg.click('#azTL2 [data-tv=%s]' % tipo)
        if dirs: pg.click('#azPL [data-dirsw=%s]' % dirs)
        pg.wait_for_timeout(200)
    sel = lambda: pg.evaluate("document.querySelector('#azPL [data-f=stato]').value")
    apri_nuova("nota"); chk("9 nota interna: resta Prospect", sel() == "Prospect")
    apri_nuova("email", "out"); chk("10 email in uscita: Attivati", sel() == "Attivati")
    apri_nuova("email", "in"); chk("11 email ricevuta: Attivati", sel() == "Attivati")
    apri_nuova("tel", "out"); chk("12 telefonata: Attivati", sel() == "Attivati")
    apri_nuova("meeting"); chk("13 meeting: Attivati", sel() == "Attivati")
    apri_nuova("evento"); chk("14 evento: Attivati", sel() == "Attivati")
    # 4 salvataggio programmato (data futura) + annullamento
    apri_nuova("email", "out"); pg.fill('#azPL [data-f=testo]', "Prima mail programmata")
    pg.evaluate("(function(){var q=document.querySelector('#azPL [data-f=quando]'); q.value=new Date(Date.now()+30*864e5).toISOString().slice(0,10)+'T10:00';   /* 11/12: data futura calcolata (prima fissa al 10/12/2026, ormai passata) */ q.dispatchEvent(new Event('input',{bubbles:true}))})()"); pg.wait_for_timeout(200)
    pg.click("#azSalva"); pg.wait_for_timeout(600)
    stt = lambda: pg.evaluate("CRM_API.stato(CRM_API.deals().filter(function(d){return d.id===%s})[0], %s)" % (J(did), J(dpl)))
    chk("15 salvata un'email programmata: il deal passa in Attivati", stt() == "Attivati")
    tb = pg.evaluate("[].map.call(document.querySelectorAll('.toast button'),function(b){return b.innerText})")
    chk("16 c'è un «Annulla» per riportarlo indietro", any("nnulla" in x for x in tb))
    pg.click(".toast button"); pg.wait_for_timeout(400)
    chk("17 Annulla riporta il deal in Prospect", stt() == "Prospect")
    # 5 deal già avanti: nessun cambio
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
    pg.evaluate("(CRM_API.sposta(%s, 'Interessato'), 0)" % J(did)); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
    apri_nuova("email", "out"); chk("18 deal già in «Interessato»: resta lì", sel() == "Interessato")
    # 6 Agenda: tessere «Nessuna azione»
    pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
    pg.evaluate("(CRM_API.sposta(%s, 'Prospect'), 0)" % J(did)); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('dialog[open]').forEach(function(d){d.close()})")
    pg.click("#rAzioni"); pg.wait_for_timeout(300); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    att = pg.evaluate("""(function(){var n=0, ids=[]; CRM_API.deals().forEach(function(d){ if(d.copia_di||d.pl[0]==='Non assegnati'||CRM_API.tipo(CRM_API.stato(d,d.pl[0]))!=='aperto'||CRM_API.sospeso(d.id))return; if(CRM_AZ.perDeal(d.id).length) return; var sd=CRM_API.statiDeal(d.id); if(sd.cur===sd.stati[0].n) return; n++; ids.push(d.id)}); return [n,ids]})()""")
    nv = pg.evaluate("document.querySelectorAll('#vAz2 .az-r.virt').length")
    chk("19 nessuna tessera «Nessuna azione» in Agenda: un deal senza azioni non compare (%s)" % nv, nv == 0)
    chk("20 il Prospect senza azioni non ha tessera", pg.evaluate("!document.querySelector('#vAz2 .az-r.virt')"))
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
