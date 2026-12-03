# Verifica: tendina «Stato del deal» (Aperta / Standby / Vinta / Persa) fissa in fondo alla scheda deal; lo standby passa dal motivo obbligatorio e lascia la nota «Cambio di rotta»; etichette fisse
import sys, json
from playwright.sync_api import sync_playwright
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
J = json.dumps
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("pageerror", lambda e: ERR.append(str(e))); pg.on("console", lambda m: ERR.append(m.text) if m.type == "error" else None)
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    d = pg.evaluate("CRM_API.deals().filter(function(d){return d.pl[0]!=='Non assegnati' && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[2].id")
    note = lambda: pg.evaluate("CRM_AZ.perDeal(%s).filter(function(a){return a.tipo==='forz' && a.fz && /^standby/.test(a.fz.k)}).map(function(a){return [a.fz.k,a.testo]})" % J(d))
    def scegli(k):
        pg.click("#schBar [data-dbxm]"); pg.wait_for_timeout(120); pg.click("#schBar [data-dbx=%s]" % k)
    lab = lambda: pg.inner_text("#schBar .dbx-lab").strip()
    pg.evaluate("CRM_API.schedaDeal(%s)" % J(d)); pg.wait_for_selector("#sch[open]"); pg.wait_for_timeout(300)
    chk("1 tendina con quattro stati, a etichette fisse", pg.evaluate("[].map.call(document.querySelectorAll('#schBar [data-dbx] span'),function(x){return x.innerText.trim()}).join()") == "Aperto,Standby,Vinto,Perso")
    chk("2 la barra sta sotto il corpo che scorre", pg.evaluate("document.querySelector('#schBar').getBoundingClientRect().top >= document.querySelector('#schB').getBoundingClientRect().bottom - 1"))
    chk("3 stato «Aperta», menu chiuso all'inizio", lab() == "Aperto" and pg.evaluate("document.querySelector('#schBar .dbx-menu').hidden"))
    n0 = len(note())
    scegli("stb"); pg.wait_for_timeout(300)
    chk("4 Standby chiede il motivo (obbligatorio)", pg.evaluate("document.querySelector('#avD').open && document.querySelector('#avSi').disabled"))
    pg.fill("#avM", "In ferie fino a gennaio"); pg.click("#avSi"); pg.wait_for_timeout(400)
    N = note()
    chk("5 standby attivo e nota «Deal in standby» col motivo", pg.evaluate("CRM_API.standby(%s)" % J(d)) and len(N) == n0 + 1 and N[-1][0] == "standby" and "In ferie fino a gennaio" in N[-1][1])
    chk("6 tendina su «Standby», voce spuntata", lab() == "Standby" and pg.evaluate("document.querySelector('#schBar [data-dbx=stb]').classList.contains('sel')"))
    chk("7 la scheda mostra il motivo dello standby", "In ferie fino a gennaio" in pg.inner_text("#schB .sosp-mot"))
    scegli("aperta"); pg.wait_for_timeout(300); pg.fill("#avM", "Riprendiamo"); pg.click("#avSi"); pg.wait_for_timeout(400)
    N = note()
    chk("8 secondo clic: standby tolto con nota «Standby tolto»", pg.evaluate("CRM_API.standby(%s)" % J(d)) is None and len(N) == n0 + 2 and N[-1][0] == "standby_tolto")
    chk("9 scegliendo «Aperta» si toglie lo standby e la tendina torna su «Aperta»", lab() == "Aperto")
    scegli("perso"); pg.wait_for_timeout(400)
    chk("10 Persa apre la finestra di chiusura (motivo)", pg.evaluate("document.querySelector('#chiuD').open"))
    pg.evaluate("document.querySelector('#chiuD').close()")
    pg.click("#schBar [data-dbxm]"); pg.wait_for_timeout(100); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    chk("10b Esc chiude solo il menu, non la scheda", pg.evaluate("document.querySelector('#sch').open && document.querySelector('#schBar .dbx-menu').hidden"))
    # modifica della scheda: la barra si spegne
    pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(300)
    chk("11 in modifica della scheda la barra resta attiva (3/12)", pg.evaluate("getComputedStyle(document.querySelector('#schBar')).pointerEvents") != "none")
chk("nessun errore in console", not ERR)
f = [n for n, v in OK if not v]; print("FALLITI:", f); print(len(OK), "controlli | errori:", ERR[:3])
