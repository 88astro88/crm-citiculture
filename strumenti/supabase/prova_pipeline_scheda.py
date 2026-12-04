# Prova: nella scheda del deal, pipeline e stato restano attivi anche in modifica; il nome della pipeline apre il menu delle altre pipeline
# con le loro colonne (4/12/2026, richiesta di Paolo). Pagina online con il finto Supabase, transazione annullata alla fine.
# Uso: py -3 prova_pipeline_scheda.py [--schema prova]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
RADICE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAGINA = "file:///" + RADICE.replace("\\", "/").replace(" ", "%20") + "/CRM_online.html?schema=" + SCHEMA + "&utente="
SHOT = os.environ.get("CRM_SHOT", "")
esito, sbagli = [], 0
def ok(cond, testo):
    global sbagli
    if not cond: sbagli += 1
    esito.append(("OK  " if cond else "NO  ") + testo)

c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
try:
    AUTH = identita(c); sup = c.run("select u.sigla from utente u where u.ruolo = 'superadmin' and u.attivo order by u.id limit 1")[0][0]
    with sync_playwright() as pw:
        br = pw.chromium.launch(); visto = {}; err = []
        ctx = br.new_context(viewport={"width": 1400, "height": 1000}); ctx.add_init_script(SESSIONE)
        ctx.route("https://*.supabase.co/**", servitore(c, AUTH, {"sigla": sup}, visto)); pg = ctx.new_page()
        pg.on("pageerror", lambda e: err.append(str(e)[:200]))
        pg.goto(PAGINA + sup); attendi(pg, PRONTA, 120); J = pg.evaluate
        d = J("(function(){var d=CRM_API.deals().filter(function(x){return x.pl.length===1&&x.pl[0]!=='Non assegnati'&&CRM_API.esito(x)==='aperto'})[0];return {id:d.id,p:d.pl[0],s:CRM_API.stato(d,d.pl[0]),t:d.titolo}})()")
        J("CRM_API.schedaDeal(%s)" % json.dumps(d["id"])); pg.wait_for_timeout(300); pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(200)
        pg.fill("#schB input[data-ed=titolo]", d["t"] + " (prova)")
        ok(J("!document.querySelector('#schB .pl-tab').inert"), "in modifica la riga Pipeline/Stato resta attiva")
        # 1. stato cambiato in modifica: il titolo scritto e non salvato resta
        altro = J("(function(p,s){return [].map.call(document.querySelectorAll('#schB select[data-pip] option'),function(o){return o.value}).filter(function(x){return x!==s&&CRM_API.tipo(x)==='aperto'})[0]})(%s,%s)" % (json.dumps(d["p"]), json.dumps(d["s"])))
        pg.select_option("#schB select[data-pip]", altro); pg.wait_for_timeout(500)
        s2 = J("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return CRM_API.stato(d,d.pl[0])})(%s)" % json.dumps(d["id"]))
        ok(s2 == altro, "stato cambiato in modifica: %s → %s" % (d["s"], s2))
        ok(pg.input_value("#schB input[data-ed=titolo]").endswith("(prova)"), "il titolo scritto e non salvato è rimasto")
        # 2. pulsante della pipeline → menu delle altre pipeline con le colonne
        pg.click("#schB [data-plc]"); pg.wait_for_timeout(250)
        voci = J("[].map.call(document.querySelectorAll('.ctx')[0].querySelectorAll('button, [role=menuitem]'),function(b){return b.textContent.trim()})")
        pos = J("(function(){var m=document.querySelector('.ctx').getBoundingClientRect(),b=document.querySelector('#schB [data-plc]').getBoundingClientRect();return [Math.round(m.left-b.left),Math.round(m.top-b.bottom)]})()")
        ok(voci and len(voci) >= 2, "il pulsante apre il menu delle pipeline (%s)" % ", ".join(v.replace("›", "") for v in voci))
        ok(abs(pos[0]) <= 10 and 0 <= pos[1] <= 12, "il menu si apre sotto il pulsante (scarto %s px)" % pos)
        if SHOT:
            pg.hover(".ctx [role=menuitem] >> nth=0"); pg.wait_for_timeout(300); pg.screenshot(path=SHOT + "pipeline_menu.png")
        dest = voci[0].replace("›", "").strip()
        pg.hover(".ctx [role=menuitem] >> nth=0"); pg.wait_for_timeout(300)
        prima = J("[].map.call(document.querySelectorAll('.ctx'),function(m){return m.querySelectorAll('[role=menuitem]').length})")
        ok(len(prima) >= 2 and prima[1] >= 3, "il sottomenu mostra le colonne della pipeline (%d voci)" % (prima[1] if len(prima) > 1 else 0))
        J("(function(){var m=document.querySelectorAll('.ctx')[1];m.querySelector('[role=menuitem]').click()})()"); pg.wait_for_timeout(300)
        ok(J("document.querySelector('#spD').open") and J("document.querySelector('#spF select[name=dest]').value") == dest, "scelta la colonna: si apre «Sposta» con la pipeline %s" % dest)
        ok(J("document.querySelector('#sch').open"), "la scheda non si è chiusa cliccando nel menu")
        pg.fill("#spF textarea[name=motivo]", "prova dal pulsante della pipeline"); pg.click("#spOk"); pg.wait_for_timeout(500)
        p2 = J("(function(id){return CRM_API.deals().filter(function(x){return x.id===id})[0].pl[0]})(%s)" % json.dumps(d["id"]))
        ok(p2 == dest, "deal spostato in %s" % p2)
        ok(J("!!document.querySelector('#schB input[data-ed=titolo]')") and pg.input_value("#schB input[data-ed=titolo]").endswith("(prova)"), "la scheda è ancora in modifica con il titolo non salvato")
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(2500)
        ok(not visto.get("rifiuti"), "il database ha accettato i salvataggi %s" % (visto.get("rifiuti") or ""))
        ok(not err, "nessun errore nella pagina %s" % err)
        br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    c.run("rollback")
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
