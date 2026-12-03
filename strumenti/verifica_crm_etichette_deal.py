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
        if(['scad','chk','fermo','ferma','rip','conf','sf',''].indexOf(k)<0) bad.push([d.id,k,'?']);
        if(k==='chk' && !CRM_AZ.inAgenda(d.id)) bad.push([d.id,k,'check date senza agenda']);
        if((k==='scad'||k==='fermo') && CRM_AZ.inAgenda(d.id)) bad.push([d.id,k,'scaduto/fermo con agenda']);
        if((k==='scad'||k==='chk') && !(String(d.fine||'').slice(0,10)<o)) bad.push([d.id,k,'scadenza non superata']);
        var u=CRM_AZ.ultimaAz(d.id); if(u && u.tipo==='forz') bad.push([d.id,'ultima è una Revisione']);
      }); return {bad:bad.slice(0,5),nbad:bad.length,cnt:cnt};})()""")
    chk("2 vinto/perso/standby/Non assegnati seguono l'ordine e le etichette ammesse (%s)" % R["cnt"], R["nbad"] == 0)
    # VINTO batte tutto: forzo un deal vinto in memoria con scadenza superata
    v = ev("(function(){var d=CRM_API.deals().filter(function(d){return CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='vinto'})[0]; if(!d) return null; var f=d.fine; d.fine='2020-01-01'; var e=CRM_AZ.etichettaDeal(d.id); d.fine=f; return e&&e.k})()")
    chk("3 deal vinto con scadenza superata resta VINTO", v in ("vinto", None))
    # DEAL SCADUTO: deal attivo con ultima azione in debito (o programmata nel futuro, limite A) e scadenza superata
    s = ev("""(function(){var l=CRM_API.deals().filter(function(d){var e=CRM_AZ.etichettaDeal(d.id);return e&&['ferma','rip','conf','sf'].indexOf(e.k)>=0&&!CRM_AZ.inAgenda(d.id)}); var d=l[0]; if(!d) return null; var f=d.fine; d.fine='2020-01-01';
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
    # 3/12: limiti del deal sempre controllati; CHECK DATE; DEAL FERMO solo senza agenda
    O = ev("(function(){var t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')})()")
    Z = ev("""(function(){var r={}, att=function(d){var p=d.pl[0];return p!=='Non assegnati'&&CRM_API.tipo(CRM_API.stato(d,p))==='aperto'&&!CRM_API.sospeso(d.id)};
      var ds=CRM_API.deals().filter(att), vuoto=ds.filter(function(d){return !CRM_AZ.perDeal(d.id).filter(function(a){return !a.ann&&a.tipo!=='forz'}).length})[0],
          ag=ds.filter(function(d){return CRM_AZ.inAgenda(d.id)})[0];
      if(!ag){ ag=ds.filter(function(d){return CRM_AZ.perDeal(d.id).some(function(a){return !a.ann&&a.tipo!=='forz'})})[0];   // i dati offline sono vecchi: un'azione diventa «in agenda» per la prova
        if(ag){var x=CRM_AZ.perDeal(ag.id).filter(function(a){return !a.ann&&a.tipo!=='forz'})[0]; window.__ag={a:x,esec:x.esec,quando:x.quando,dir:x.dir}; x.esec='pianificata'; x.dir='out'; x.quando='2099-01-01 09:00';}}
      var mx=CRM_API.maxStato, gs=CRM_API.giorniStato, k=function(d){var e=CRM_AZ.etichettaDeal(d.id);return e?e.k:''};
      if(vuoto){var f=vuoto.fine; vuoto.fine='2020-01-01'; r.vs=k(vuoto); vuoto.fine=null; CRM_API.maxStato=function(){return 5}; CRM_API.giorniStato=function(){return 40}; r.vf=k(vuoto); CRM_API.maxStato=mx; CRM_API.giorniStato=gs; vuoto.fine=f;}
      if(ag){var f2=ag.fine; ag.fine='2020-01-01'; var e=CRM_AZ.etichettaDeal(ag.id); r.as=e&&e.k; r.at=e&&e.t; ag.fine=null; CRM_API.maxStato=function(){return 5}; CRM_API.giorniStato=function(){return 40}; r.af=k(ag);
        var a=CRM_AZ.inAgenda(ag.id), q=a.quando; a.quando='%s 23:59'; r.oggi=k(ag); ag.fine='2020-01-01'; r.oggiS=k(ag); ag.fine=null; a.quando=q; CRM_API.maxStato=mx; CRM_API.giorniStato=gs; ag.fine=f2; r.id=ag.id;}
      r.vuoto=!!vuoto; r.ag=!!ag; return r})()""" % O)
    chk("12 deal senza azioni + scadenza superata → DEAL SCADUTO (%s)" % Z, Z.get("vuoto") and Z.get("vs") == "scad")
    chk("13 deal senza azioni + durata massima superata → DEAL FERMO", Z.get("vuoto") and Z.get("vf") == "fermo")
    chk("14 azione in agenda + scadenza superata → CHECK DATE", Z.get("ag") and Z.get("as") == "chk" and Z.get("at") == "Check date")
    chk("15 azione in agenda + durata massima superata → niente DEAL FERMO", Z.get("ag") and Z.get("af") not in ("fermo", "scad", "chk"))
    chk("16 azione di oggi: conta come agenda (niente fermo; con scadenza → CHECK DATE)", Z.get("ag") and Z.get("oggi") not in ("fermo", "scad") and Z.get("oggiS") == "chk")
    if Z.get("id"):
        pg.click("#bPipeline"); pg.wait_for_timeout(300)
        ev("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0]; d.fine='2020-01-01'; CRM_API.schedaDeal(id)})(%s)" % J(Z["id"])); pg.wait_for_timeout(600)
        bx = ev("(function(){var b=document.querySelector('#sch .az-fermo.az-chk');if(!b)return null;return [b.querySelector('b').textContent, getComputedStyle(b).borderTopStyle, !!b.querySelector('[data-sch-scad]'), b.textContent.indexOf('01/01/2020')>=0]})()")
        chk("17 scheda: riquadro «Check date» tratteggiato con «Sposta la scadenza» (%s)" % bx, bx and bx[0].strip() == "Check date" and bx[1] == "dashed" and bx[2] and bx[3])
        pg.click("#sch [data-sch-scad]"); pg.wait_for_timeout(300)
        chk("18 «Sposta la scadenza» apre la matita col cursore sulla scadenza", ev("document.body.classList.contains('sch-mod') && document.activeElement && document.activeElement.dataset.ed==='fine'"))
        pg.click("#sch [data-sv=v]"); pg.wait_for_timeout(200)
        cd = ev("(function(id){var c=document.querySelector('#vPipeline .card[data-id=\"'+id+'\"]');if(!c)return null;var b=c.querySelector('.det.chkdate');return [c.classList.contains('et-chk'), !!b, b&&getComputedStyle(b).borderTopStyle, b&&b.textContent]})(%s)" % J(Z["id"]))
        chk("19 tessera: bordo et-chk ed etichetta CHECK DATE tratteggiata (%s)" % cd, cd is None or (cd[0] and cd[1] and cd[2] == "dashed"))
        ev("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0]; d.fine=null})(%s)" % J(Z["id"])); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    ev("(function(){var g=window.__ag;if(g){g.a.esec=g.esec;g.a.quando=g.quando;g.a.dir=g.dir;}})()")
    # Revisione
    chk("10 il tipo di sistema si chiama «Revisione»", ev("CRM_AZ.tipi.filter(function(t){return t.k==='forz'})[0].n") == "Revisione")
    chk("11 nessun testo «Variazione manuale» nella pagina", ev("document.body.innerText.indexOf('Variazione manuale')<0"))
    pg.screenshot(path=root + "/verifica/sonda/etichette_deal.png")
    b.close()
chk("nessun errore in console", not ERR)
if "-v" in sys.argv: print(OK)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
