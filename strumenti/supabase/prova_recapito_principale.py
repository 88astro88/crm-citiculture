# Prova del difetto «NON SALVATO: duplicate key … recapito_principale_ct» (4/12/2026). Scheda di un contatto: si aggiunge un secondo
# recapito dello stesso tipo e lo si fa diventare «principale» (la pagina toglie il segno al primo). Il database deve accettare.
# Pagina online con il finto Supabase dentro una transazione annullata alla fine: non cambia nulla.
# Uso: py -3 prova_recapito_principale.py [--schema prova]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
RADICE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAGINA = "file:///" + RADICE.replace("\\", "/").replace(" ", "%20") + "/CRM_online.html?schema=" + SCHEMA + "&utente="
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
        # un contatto con una sola email, principale
        k = J("""(function(){var S=CRM_ANAG.stato(),ks=Object.keys(S.ct);for(var i=0;i<ks.length;i++){var r=S.ct[ks[i]].rec||[];var e=r.filter(function(x){return x.t==='email'});if(e.length===1&&e[0].p)return ks[i];}return null})()""")
        ok(bool(k), "trovato un contatto con una sola email principale (%s)" % k)
        J("CRM_ANAG.modifica('ct', %s)" % json.dumps(k)); pg.wait_for_timeout(300)
        pg.click("#addRec"); pg.wait_for_timeout(150)
        n = J("document.querySelectorAll('#anagB .rec-r').length")
        pg.fill("#anagB .rec-r >> nth=%d >> input[type=text]" % (n - 1), "prova.principale@example.com"); pg.press("#anagB .rec-r >> nth=%d >> input[type=text]" % (n - 1), "Tab")
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(1500)
        r1 = list(visto.get("rifiuti") or [])
        ok(not r1, "secondo indirizzo aggiunto e salvato %s" % r1)
        pg.check("#anagB .rec-r >> nth=%d >> input[data-rf=p]" % (n - 1)); pg.wait_for_timeout(300)
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(2000)
        r2 = list(visto.get("rifiuti") or []); stato = J("CRM_DB.salvataggio()")
        ok(not r2 and not stato["bloccato"], "il nuovo indirizzo diventa principale e il database accetta (rifiuti %s, blocco «%s»)" % (r2, stato["bloccato"]))
        db = c.run("""select r.valore, r.principale from recapito r join contatto k on k.id = r.contatto_id
                      where r.tipo = 'email' and (k.nome || ' ' || coalesce(k.cognome, '')) = :n order by r.id""", n=k)
        ok(sum(1 for v, p in db if p) == 1 and any(v == "prova.principale@example.com" and p for v, p in db), "nel database un solo principale, quello nuovo (%s)" % db)
        # verso opposto: torna principale il primo indirizzo (l'ordine delle modifiche si inverte)
        pg.check("#anagB .rec-r >> nth=0 >> input[data-rf=p]"); pg.wait_for_timeout(300)
        J("CRM_DB.salvaOra()"); pg.wait_for_timeout(2000)
        r3 = list(visto.get("rifiuti") or []); stato = J("CRM_DB.salvataggio()")
        ok(not r3 and not stato["bloccato"], "il primo indirizzo torna principale e il database accetta (rifiuti %s, blocco «%s»)" % (r3, stato["bloccato"]))
        ok(not err, "nessun errore nella pagina %s" % err)
        br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    c.run("rollback")
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
