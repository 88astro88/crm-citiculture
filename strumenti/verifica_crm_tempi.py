# Verifica (29/11): tempi e attese. Deal: scadenza (ex «Data fine») e obiettivo economico facoltativi; stati di pipeline: durata massima facoltativa
# (da «Attivati», non sul Prospect); azioni: attesa massima facoltativa (spenta = 999) e «AZIONE FERMA» quando un debito resta aperto oltre l'attesa.
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA#pipeline"); pg.wait_for_timeout(800)
    ev = pg.evaluate
    # --- durata massima degli stati
    pg.click("#gestPip"); pg.wait_for_timeout(400)
    righe = ev("[].map.call(document.querySelectorAll('#pipD .pst-r'),function(r){return [r.querySelector('.pst-n').value, !!r.querySelector('.pst-gon')]})")
    chk("1 durata massima: non sul Prospect né su Vinto/Perso, sì da Attivati", righe[0][1] is False and righe[1][1] is True and all(not r[1] for r in righe if r[0] in ("Vinto", "Perso")))
    r = pg.locator("#pipD .pst-r").nth(1); r.locator(".pst-gon").check(); r.locator(".pst-gv").fill("20")
    ev("[].filter.call(document.querySelectorAll('#pipD button'),function(b){return /^Salva/.test(b.textContent.trim())})[0].click()"); pg.wait_for_timeout(400)
    p0 = ev("CRM_API.pipeline()[0]")
    chk("2 la durata dello stato si salva", ev("CRM_API.maxStato(%s,'Attivati')" % J(p0)) == 20)
    ev("document.querySelector('#pipD').close()")
    pg.reload(); pg.wait_for_timeout(800)
    chk("3 e resta dopo il ricaricamento", ev("CRM_API.maxStato(%s,'Attivati')" % J(p0)) == 20)
    # --- scadenza e obiettivo del deal
    d = ev("CRM_API.deals().filter(function(d){return d.pl[0]===%s})[0].id" % J(p0))
    ev("CRM_API.schedaDeal(%s)" % J(d)); pg.wait_for_timeout(400)
    dt = lambda: ev("[].map.call(document.querySelectorAll('#sch dl dt'),function(t){return t.textContent})")
    chk("4 scheda: righe Scadenza e Obiettivo economico (Data fine rinominata)", "Scadenza" in dt() and "Obiettivo economico" in dt() and "Data fine" not in dt())
    pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(300)
    pg.fill('#sch [data-ed="fine"]', "2026-01-10"); pg.fill('#sch [data-ed="obiettivo"]', "12000")
    ev("(document.querySelector('#sch [data-sv=s]')||document.querySelector('#schSalva')).click()"); pg.wait_for_timeout(400)
    txt = ev("[].map.call(document.querySelectorAll('#sch dl dt'),function(t){return t.textContent+'='+t.nextElementSibling.textContent}).join('|')")
    chk("5 scadenza passata: «superata da N giorni»; obiettivo in euro", "10/01/2026 superata da" in txt and "€ 12.000" in txt)
    ev("document.querySelector('#sch').close()")
    # --- attesa massima e AZIONE FERMA
    a = ev("(function(){var lim=new Date(Date.now()-6*864e5).toISOString().slice(0,10); var l=CRM_AZ.tutte().filter(function(a){return a.esec!=='fatta'&&a.dir!=='in'&&a.tipo!=='forz'&&a.quando&&a.quando.slice(0,10)<lim}).filter(function(a){var d=CRM_API.deals().filter(function(x){return x.id===a.deal})[0];return d&&d.pl[0]!=='Non assegnati'&&CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'&&!CRM_API.sospeso(d.id)}); return l[0]?{id:l[0].id,deal:l[0].deal}:null})()")
    chk("6 c'è un'azione in ritardo da più di 5 giorni su un deal attivo", a)
    badge = lambda: ev("(function(){var e=document.querySelector('#sch [data-az-open=%s] .az-b.conf'); return e?e.querySelector('.b1').textContent:''})()" % J(a["id"]))
    ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_timeout(400)
    chk("7 senza attesa: IN RITARDO", badge() == "In ritardo")
    ev("(function(){var el=document.querySelector('#sch [data-az-open=%s]'); var r=el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5}))})()" % J(a["id"])); pg.wait_for_timeout(200)
    ev("[].filter.call(document.querySelectorAll('.ctx > button'),function(b){return b.querySelector('span').textContent==='Modifica'})[0].click()"); pg.wait_for_timeout(400)
    chk("8 modulo: attesa massima spenta di partenza", ev("!document.querySelector('#azAttOn').checked && document.querySelector('#azPL [data-f=att]').disabled"))
    pg.click("label:has(#azAttOn)"); pg.wait_for_timeout(150)
    chk("9 accendendola si sceglie il numero di giorni", ev("!document.querySelector('#azPL [data-f=att]').disabled"))
    pg.fill('#azPL [data-f="att"]', "2")
    ev("(function(){var h=document.querySelector('#azPL [data-f=esec]'), c=document.querySelector('#azPL [data-fchk=esec]'); if(h) h.value='pianificata'; if(c) c.checked=false;})()")
    ev("(document.querySelector('#azSalva2')||document.querySelector('#azSalva')).click()"); pg.wait_for_timeout(500)
    chk("10 attesa salvata (2 giorni)", ev("CRM_AZ.tutte().filter(function(x){return x.id===%s})[0].att" % J(a["id"])) == 2)
    ev("document.querySelector('#azP').open && document.querySelector('#azP').close()"); ev("CRM_API.schedaDeal(%s)" % J(a["deal"])); pg.wait_for_timeout(400)
    chk("11 debito aperto oltre l'attesa: AZIONE FERMA (vince su IN RITARDO, stesso aspetto)", badge() == "Azione ferma")
    pg.click("#rAzioni"); pg.wait_for_timeout(500)
    ev("(function(){var m=document.querySelector('#vAz2 .az2-fmenu'); if(m && m.hidden) document.querySelector('#vAz2 .az2-fbtn').click();})()"); pg.wait_for_timeout(150)
    pg.click("#vAz2 [data-agf=scadute]"); pg.wait_for_timeout(300)
    chk("12 Agenda: l'azione ferma sta in «Da gestire» e nel filtro Scadute", ev("!!document.querySelector('#vAz2 .az2-att [data-azr=%s]')" % J(a["id"])))
    chk("13 nuova azione: attesa spenta (999)", ev("CRM_AZ.tutte().filter(function(x){return !x.imp}).every(function(x){return x.id===%s || !x.att || x.att===999})" % J(a["id"])))
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
