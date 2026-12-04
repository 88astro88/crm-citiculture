# Prova: team del deal con un campo per ruolo (Collaboratori, A supporto) e tendina di caselle (4/12/2026, richiesta di Paolo).
# Pagina online con il finto Supabase dentro una transazione annullata alla fine: non cambia nulla nel database.
# Uso: py -3 prova_team_deal.py [--schema prova]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
QUI = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.dirname(os.path.dirname(QUI))
URL = "file:///" + RADICE.replace("\\", "/").replace(" ", "%20") + "/CRM_online.html?schema=" + SCHEMA + "&utente="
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
        pg.goto(URL + sup); attendi(pg, PRONTA, 120); J = pg.evaluate
        d = J("(function(){var d=CRM_API.deals().filter(function(x){return x.resp&&x.collab.length})[0];return {id:d.id,resp:d.resp,collab:d.collab.slice(),ruoli:d.ruoli||{}}})()")
        altri = J("CRM_API.utenti().map(function(u){return u.nome})")
        nuovo = [n for n in altri if n != d["resp"] and n not in d["collab"]][0]; spost = d["collab"][0]
        J("CRM_API.schedaDeal(%s)" % json.dumps(d["id"])); pg.wait_for_timeout(300); pg.click("#sch [data-sv=m]"); pg.wait_for_timeout(200)
        ok(pg.query_selector('#schB summary[data-som="collaboratore"]') is not None and pg.query_selector('#schB summary[data-som="supporto"]') is not None, "due campi: Collaboratori e A supporto")
        ok(pg.query_selector("#schB select[data-tm]") is None, "niente più una tendina per persona")
        pg.click('#schB summary[data-som="collaboratore"]'); pg.wait_for_timeout(100)
        pg.check('#schB input[data-tr="collaboratore"][value="%s"]' % nuovo); pg.wait_for_timeout(50)
        ok(nuovo in pg.inner_text('#schB summary[data-som="collaboratore"]'), "spuntato %s: compare nel riepilogo di Collaboratori" % nuovo)
        pg.check('#schB input[data-tr="collaboratore"][value="%s"]' % spost); pg.wait_for_timeout(50)
        ok(not pg.is_checked('#schB input[data-tr="supporto"][value="%s"]' % spost), "%s spuntato in Collaboratori: tolto da A supporto" % spost)
        if SHOT: pg.screenshot(path=SHOT + "team_1.png")
        pg.click("#schSalva"); pg.wait_for_timeout(400)
        r = J("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return {collab:d.collab,ruoli:d.ruoli||{}}})(%s)" % json.dumps(d["id"]))
        ok(nuovo in r["collab"] and r["ruoli"].get(nuovo) == "collaboratore" and r["ruoli"].get(spost) == "collaboratore", "salvato: %s e %s collaboratori (%s)" % (nuovo, spost, r))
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
