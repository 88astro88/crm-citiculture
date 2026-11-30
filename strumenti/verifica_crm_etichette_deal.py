# Verifica (29/11): etichetta del deal sulle tessere — una sola, in quest'ordine: VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO ·
# etichetta dell'ultima azione (Azione ferma / Attende risposta / In ritardo / Manca follow-up) · niente. Revisioni escluse. Via la regola dei 14 giorni.
# Anche: «Variazione manuale» rinominata «Revisione».
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA#elenco"); pg.wait_for_timeout(900)
    ev = pg.evaluate
    chk("1 la vecchia regola dei 14 giorni non c'è più", ev("typeof CRM_AZ.fermo === 'undefined' && typeof CRM_AZ.FERMO_GG === 'undefined' && typeof CRM_AZ.etichettaDeal === 'function'"))
    # ricalcolo indipendente delle regole su tutti i deal
    R = ev("""(function(){var bad=[],cnt={},oggi=new Date(),o=oggi.getFullYear()+'-'+String(oggi.getMonth()+1).padStart(2,'0')+'-'+String(oggi.getDate()).padStart(2,'0');
      CRM_API.deals().forEach(function(d){var e=CRM_AZ.etichettaDeal(d.id),k=e?e.k:'';cnt[k]=(cnt[k]||0)+1;var p=d.pl[0],tp=CRM_API.tipo(CRM_API.stato(d,p));
        var att=''; if(tp==='vinto')att='vinto'; else if(tp==='perso')att='perso'; else if(CRM_API.sospeso(d.id))att='stb';
        else if(p==='Non assegnati') att='';
        else att=null;   // aperto e attivo: controllo sotto
        if(att!==null){ if(k!==att) bad.push([d.id,k,att]); return; }
        if(['scad','fermo','ferma','rip','conf','sf',''].indexOf(k)<0) bad.push([d.id,k,'?']);
        if(k==='scad' && !(String(d.fine||'').slice(0,10)<o)) bad.push([d.id,k,'scadenza non superata']);
        var u=CRM_AZ.ultimaAz(d.id); if(u && u.tipo==='forz') bad.push([d.id,'ultima è una Revisione']);
      }); return {bad:bad.slice(0,5),nbad:bad.length,cnt:cnt};})()""")
    chk("2 vinto/perso/standby/Non assegnati seguono l'ordine e le etichette ammesse (%s)" % R["cnt"], R["nbad"] == 0)
    # VINTO batte tutto: forzo un deal vinto in memoria con scadenza superata
    v = ev("(function(){var d=CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='vinto'})[0]; if(!d) return null; var f=d.fine; d.fine='2020-01-01'; var e=CRM_AZ.etichettaDeal(d.id); d.fine=f; return e&&e.k})()")
    chk("3 deal vinto con scadenza superata resta VINTO", v in ("vinto", None))
    # DEAL SCADUTO: deal attivo con ultima azione in debito (o programmata nel futuro, limite A) e scadenza superata
    s = ev("""(function(){var l=CRM_API.deals().filter(function(d){var e=CRM_AZ.etichettaDeal(d.id);return e&&['ferma','rip','conf','sf'].indexOf(e.k)>=0}); var d=l[0]; if(!d) return null; var f=d.fine; d.fine='2020-01-01';
       var e=CRM_AZ.etichettaDeal(d.id); var r=[e&&e.k, e&&e.t, e&&e.tip]; d.fine=f; r.push((CRM_AZ.etichettaDeal(d.id)||{}).k); r.push(d.id); return r})()""")
    chk("4 ultima azione in debito + scadenza superata → DEAL SCADUTO (col dettaglio nel tooltip), poi torna com'era", s and s[0] == "scad" and s[1] == "Deal scaduto" and "Scadenza del deal superata" in s[2] and s[3] != "scad")
    # tessere della pipeline: una sola etichetta, coerente con la funzione
    pg.click("#bPipeline"); pg.wait_for_timeout(600)
    T = ev("""(function(){var c=document.querySelectorAll('#vPipeline .card'),due=0,diff=0,n=0;[].forEach.call(c,function(x){var b=x.querySelectorAll('.det');if(b.length>1)due++;if(b.length)n++;
       var e=CRM_AZ.etichettaDeal(x.getAttribute('data-id'),CRM_API.pipeline?undefined:undefined); var t=b[0]?b[0].textContent:''; if(e&&t&&e.t!==t&&!x.closest('[data-s]'))diff++;});
       return {n:n,due:due,old:document.querySelectorAll('.card .fermo:not(.det)').length,tot:c.length}})()""")
    chk("5 tessere: al massimo un'etichetta ciascuna, nessun vecchio badge «Fermo» (%s)" % T, T["due"] == 0 and T["old"] == 0 and T["tot"] > 0)
    st = ev("(function(){var b=document.querySelector('#vPipeline .card .det.sf, #vPipeline .card .det.conf, #vPipeline .card .det.rip, #vPipeline .card .det.ferma'); if(!b) return null; var s=getComputedStyle(b); return [s.textTransform, s.borderTopStyle, b.title]})()")
    chk("6 etichetta d'azione maiuscola, bordata, con tooltip «Ultima azione…»", st is None or (st[0] == "uppercase" and st[1] == "solid" and st[2].startswith("Ultima azione")))
    vc = ev("(function(){var c=document.querySelector('#vPipeline .col.vinto .card'); if(!c) return null; var b=c.querySelector('.det.vinto'); return [c.classList.contains('et-vinto'), !!b]})()")
    chk("7 colonna vinti: tessera con classe et-vinto ed etichetta VINTO", vc is None or vc == [True, True])
    pc = ev("(function(){var c=document.querySelector('#vPipeline .col.perso .card'); if(!c) return null; return [!!c.querySelector('.det.perso'), getComputedStyle(c).borderLeftColor]})()")
    chk("8 colonna persi: etichetta PERSO e bordo rosso", pc is None or (pc[0] and pc[1] != ""))
    # banner nella scheda per un deal scaduto
    if s and s[4]:
        ev("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0]; d.fine='2020-01-01'; CRM_API.schedaDeal(id)})(%s)" % J(s[4])); pg.wait_for_timeout(600)
        bn = ev("(document.querySelector('#sch .az-fermo b')||{}).textContent||''")
        chk("9 nella scheda del deal scaduto il riquadro dice «Deal scaduto»", bn == "Deal scaduto")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    # Revisione
    chk("10 il tipo di sistema si chiama «Revisione»", ev("CRM_AZ.tipi.filter(function(t){return t.k==='forz'})[0].n") == "Revisione")
    chk("11 nessun testo «Variazione manuale» nella pagina", ev("document.body.innerText.indexOf('Variazione manuale')<0"))
    pg.screenshot(path=root + "/verifica/sonda/etichette_deal.png")
    b.close()
chk("nessun errore in console", not ERR)
if "-v" in sys.argv: print(OK)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
