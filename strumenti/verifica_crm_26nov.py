# Verifica 26/11 (29/11: «deal fermi» = nuova etichetta DEAL FERMO/SCADUTO): interruttore Fatta, azioni in entrata da riprendere, Agenda task list/tutto, deal fermi
import sys
from playwright.sync_api import sync_playwright
root = sys.argv[1]; R = {}; ERR = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 860})
    sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__))); import _prove_email; _prove_email.aggancia(pg)   # 11/12: nuova azione senza tipo (Email scelta dalla prova)

    _oc = pg.click   # lo storico del pannello è a scomparsa (chiuso all'apertura): lo apro prima di cliccare sulle sue righe
    def _click(sel, **k):
        if isinstance(sel, str) and (sel.startswith("#azP ") or sel.startswith("#azPR")) and ("az-r" in sel or "data-azr" in sel or "[data-az-act" in sel or "[data-az-id" in sel):
            pg.evaluate("(function(){var b=document.querySelector('#azSto'); if(b && b.getAttribute('aria-expanded')==='false') b.click();})()")
        return _oc(sel, **k)
    pg.click = _click
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(900)
    # deal fermi
    R["deal_fermi"] = pg.evaluate("(function(){var n=0,tot=0;CRM_API.deals().forEach(function(d){tot++;if((function(e){return e&&(e.k==='fermo'||e.k==='scad')})(CRM_AZ.etichettaDeal(d.id)))n++});return [n,tot]})()")
    R["tessere_con_badge_fermo"] = pg.evaluate("document.querySelectorAll('.card .det.fermo, .card .det.scaduto').length")
    fid = pg.evaluate("(function(){var r=CRM_API.deals().filter(function(d){return (function(e){return e&&(e.k==='fermo'||e.k==='scad')})(CRM_AZ.etichettaDeal(d.id))})[0];return r&&r.id})()")
    R["fermo_esempio"] = fid
    pg.click("#bPipeline"); pg.wait_for_timeout(500)
    R["badge_fermo_in_pipeline"] = pg.evaluate("document.querySelectorAll('.card .det.fermo, .card .det.scaduto').length")
    pg.evaluate("CRM_API.schedaDeal('%s')" % fid); pg.wait_for_timeout(500)
    R["banner_nella_scheda"] = pg.evaluate("(document.querySelector('#sch .az-fermo')||{}).innerText")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    # agenda
    pg.click("#rAzioni"); pg.click("#bAz2A"); pg.wait_for_timeout(500)
    R["task_default_colonne"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-colh'),function(c){return c.textContent.trim()})")
    R["switch_task_aria"] = pg.get_attribute("#vAz2 [data-ag=vis]", "aria-checked")
    R["righe_senza_pulsanti"] = pg.evaluate("document.querySelectorAll('#vAz2 .az-bd button').length")
    pg.click("#vAz2 [data-ag=vis]"); pg.wait_for_timeout(300)
    R["tutto_colonne"] = pg.evaluate("[].map.call(document.querySelectorAll('#vAz2 .az2-colh'),function(c){return c.textContent.trim()})")
    # entrata da riprendere: crea azione in entrata su un deal con azioni passate
    did = pg.evaluate("(function(){var d=CRM_API.deals().filter(function(d){return !(function(e){return e&&(e.k==='fermo'||e.k==='scad')})(CRM_AZ.etichettaDeal(d.id))&&CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0];return d.id})()")
    pg.click("#az2Nuovo"); pg.wait_for_timeout(300)
    pg.evaluate('d=>CRM_AZ.scegliDeal(d)', did); pg.click('[data-dirsw="in"]'); pg.fill('#azPL [data-f="testo"]', 'ricevuta test'); pg.wait_for_timeout(100)
    R["switch_fatta_nascosto_in_entrata"] = not pg.is_visible('#azPL [data-fchk="esec"]')
    pg.click("#azSalva"); pg.wait_for_timeout(400)
    R["entrata"] = pg.evaluate("(function(id){var t=CRM_AZ.perDeal(id),a=t[t.length-1];return [a.dir,a.esec,'']})", did)
    # in task list compare
    # interruttore sulla riga e ripresa
    pg.click("#azPX"); pg.wait_for_timeout(200)
    aid = pg.evaluate("(function(id){var t=CRM_AZ.perDeal(id);return t[t.length-1].id})", did)
    R["riga_in_entrata_switch"] = pg.evaluate("(function(id){var r=document.querySelector('[data-azr=\"'+id+'\"] [data-az-act=ripresa]');return r&&r.getAttribute('aria-checked')})", aid)
    pg.evaluate("(function(id){var r=document.querySelector('[data-azr=\"'+id+'\"] [data-az-act=ripresa]');r&&r.click()})", aid); pg.wait_for_timeout(300)
    # task list: l'entrata da riprendere sta in Da fare
    pg.click("#vAz2 [data-ag=vis]") if pg.get_attribute("#vAz2 [data-ag=vis]", "aria-checked") == "false" else None
    pg.wait_for_timeout(200)
    b.close()
for k, v in R.items(): print(k, "=", v)
print("ERR", ERR)
