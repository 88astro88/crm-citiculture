# Prova dell'esportazione in Excel (21/12/2026, migrazione 028, esporta.js). Tutto in una transazione annullata alla fine: non cambia nulla.
# Database: permesso D6 per utenza (no / visibile / tutto), crm_esporta_tutto solo con «tutto», registro scritto, l'utenza non si cambia da sé.
# Pagina online con il finto Supabase: chi non è amministratore apre Impostazioni › «Esporta e importa»; il file ha i deal che vede, non di più;
# il superamministratore trova D6 nella scheda dell'utenza.
# Uso: py -3 prova_esporta.py [--schema prova]
import sys, os, json, uuid, io, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import openpyxl
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"
RADICE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PAGINA = "file:///" + RADICE.replace("\\", "/").replace(" ", "%20") + "/CRM_online.html?schema=" + SCHEMA + "&utente="
esito, sbagli = [], 0
def ok(cond, testo):
    global sbagli
    if not cond: sbagli += 1
    esito.append(("OK  " if cond else "NO  ") + testo)

c = collega(timeout=120); c.run("set search_path to " + SCHEMA); c.run("begin")
def come(auth):
    c.run("set local role authenticated")
    c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": auth, "role": "authenticated", "email": "x@x"}))
    c.run("select set_config('request.headers', '{}', true)")
def prova(sql, **k):   # esegue come l'utente scelto; restituisce il valore o il testo dell'errore
    c.run("savepoint s")
    try: r = c.run(sql, **k)[0][0]; c.run("release savepoint s"); return r
    except Exception as e:
        c.run("rollback to savepoint s"); a0 = e.args[0] if e.args else e; return "ERRORE: " + (a0.get("M", str(a0)) if isinstance(a0, dict) else str(a0))
try:
    ok(c.run("select count(*) from information_schema.columns where table_schema = :s and table_name = 'utenza' and column_name = 'd6_esporta'", s=SCHEMA)[0][0] == 1, "colonna utenza.d6_esporta presente (migrazione 028)")
    AUTH = identita(c)
    sup = c.run("select u.sigla from utenza z join utente u on u.id = z.persona_id where z.superadmin")[0][0]
    alt = c.run("select u.sigla from utenza z join utente u on u.id = z.persona_id where not z.superadmin and z.attivo and z.eliminato_il is null and z.preset <> 'admin' order by u.id limit 1")[0][0]
    ok(c.run("select bool_and(d6_esporta = 'visibile') from utenza")[0][0], "tutte le utenze partono da «visibile»")
    # superamministratore
    come(AUTH[sup])
    ok(prova("select crm_esporta_permesso()") == "tutto", "superadmin: permesso «tutto»")
    t = prova("select crm_esporta_tutto(cast('{\"fogli\":[\"Deal\"]}' as jsonb))")
    ok(isinstance(t, dict) and len(t.get("deal", [])) > 0 and "auth_id" not in (t.get("utente") or [{}])[0], "superadmin: crm_esporta_tutto dà i deal (e niente auth_id delle persone)")
    c.run("reset role")
    n_reg = c.run("select count(*) from registro where tabella = 'esportazione'")[0][0]
    ok(n_reg == 1, "registro: una riga «esportazione» dopo crm_esporta_tutto (%s)" % n_reg)
    # un utente qualsiasi: «visibile»
    come(AUTH[alt])
    ok(prova("select crm_esporta_permesso()") == "visibile", "%s: permesso «visibile»" % alt)
    ok(str(prova("select crm_esporta_tutto()")).startswith("ERRORE") , "%s: crm_esporta_tutto rifiutata" % alt)
    ok(not str(prova("select crm_esporta_registra('visibile', '{}')")).startswith("ERRORE"), "%s: registra «visibile» accettata" % alt)
    ok(str(prova("select crm_esporta_registra('tutto', '{}')")).startswith("ERRORE"), "%s: registra «tutto» rifiutata" % alt)
    r = prova("with x as (update utenza set d6_esporta = 'tutto' where persona_id = (select id from utente where sigla = :s) returning 1) select count(*) from x", s=alt)
    ok(r == 0 or str(r).startswith("ERRORE"), "%s: non si dà «tutto» da sé (%s)" % (alt, r))
    c.run("reset role")
    c.run("update utenza set d6_esporta = 'tutto' where persona_id = (select id from utente where sigla = :s)", s=alt)
    come(AUTH[alt])
    t = prova("select crm_esporta_tutto()")
    c.run("reset role")   # i deal si contano con i diritti pieni, non con quelli dell'utente
    nd = c.run("select count(*) from deal where eliminato_il is null")[0][0]
    ok(isinstance(t, dict) and len(t["deal"]) == nd, "%s con «tutto»: crm_esporta_tutto dà tutti i %d deal (ricevuti: %s)" % (alt, nd, len(t["deal"]) if isinstance(t, dict) else str(t)[:300]))
    c.run("update utenza set d6_esporta = 'no' where persona_id = (select id from utente where sigla = :s)", s=alt)
    come(AUTH[alt])
    ok(prova("select crm_esporta_permesso()") == "no" and str(prova("select crm_esporta_registra('visibile', '{}')")).startswith("ERRORE"), "%s con «no»: niente esportazione" % alt)
    c.run("reset role")
    c.run("update utenza set d6_esporta = 'visibile' where persona_id = (select id from utente where sigla = :s)", s=alt)
    come(AUTH[alt]); vis = prova("select count(*) from deal where eliminato_il is null"); c.run("reset role")
    # pagina
    with sync_playwright() as pw:
        br = pw.chromium.launch(); visto = {}; err = []; stato = {"sigla": alt}
        ctx = br.new_context(viewport={"width": 1400, "height": 1000}, accept_downloads=True); ctx.add_init_script(SESSIONE)
        ctx.route("https://*.supabase.co/**", servitore(c, AUTH, stato, visto)); pg = ctx.new_page()
        pg.on("pageerror", lambda e: err.append(str(e)[:200]))
        pg.goto(PAGINA + alt); attendi(pg, PRONTA, 120); attendi(pg, "!!window.CRM_ESPORTA && CRM_ESPORTA.permesso()", 20); J = pg.evaluate
        pg.click("#rImpost"); pg.wait_for_timeout(300)
        voci = J("[].map.call(document.querySelectorAll('.ctx button'),function(b){return b.textContent})")
        ok(any("Esporta e importa" in v for v in voci), "%s: Impostazioni si apre con «Esporta e importa» (%s)" % (alt, voci))
        J("[].filter.call(document.querySelectorAll('.ctx button'),function(b){return /Esporta e importa/.test(b.textContent)})[0].click()"); pg.wait_for_timeout(500)
        with pg.expect_download(timeout=60000) as dl: pg.click("#exVai")
        f = os.path.join(tempfile.mkdtemp(), dl.value.suggested_filename); dl.value.save_as(f)   # openpyxl vuole l'estensione .xlsx
        ok(f.endswith(".xlsx"), "file scaricato con nome .xlsx (%s)" % dl.value.suggested_filename)
        wb = openpyxl.load_workbook(f)
        nd_file = wb["Deal"].max_row - 1
        ok(nd_file == vis, "%s: nel file i deal che vede (%d), non di più (database: %d)" % (alt, nd_file, vis))
        reg = visto.get("crm_esporta_registra") or []
        ok(reg and reg[-1].get("p_ambito") == "visibile", "%s: esportazione scritta nel registro" % alt)
        ok(c.run("select count(*) from registro where tabella = 'esportazione' and campo = 'visibile'")[0][0] >= 2, "registro: righe «visibile» nel database")
        ctx.close()
        # superamministratore: D6 nella scheda dell'utenza
        stato["sigla"] = sup; ctx = br.new_context(viewport={"width": 1400, "height": 1000}); ctx.add_init_script(SESSIONE)
        ctx.route("https://*.supabase.co/**", servitore(c, AUTH, stato, visto)); pg = ctx.new_page(); pg.on("pageerror", lambda e: err.append(str(e)[:200]))
        pg.goto(PAGINA + sup); attendi(pg, PRONTA, 120); J = pg.evaluate
        cod = J("CRM_UT.perSigla(%s).id" % json.dumps(alt))
        J("CRM_ACC.apriUtenti()"); pg.wait_for_timeout(300); pg.click('#accUtD [data-pu="%s"]' % cod); pg.wait_for_timeout(300)
        ok(J("(document.querySelector('#puZ [name=d6_esporta]')||{}).value") == "visibile", "superadmin: D6 «ciò che vede» nella scheda di %s" % alt)
        if not J("document.querySelector('#puZ [name=email]').value"): pg.fill("#puZ [name=email]", "prova.esporta@example.com")   # nello schema di prova l'utenza può non avere email: la scheda la chiede
        pg.select_option("#puZ [name=d6_esporta]", "tutto"); pg.click("#puZ button[type=submit]"); pg.wait_for_timeout(2500)
        e_sch = J("(document.querySelector('#puZErr')||{}).textContent||''")
        ok(c.run("select d6_esporta from utenza where persona_id = (select id from utente where sigla = :s)", s=alt)[0][0] == "tutto", "superadmin: D6 «tutto» salvato per %s (errore nella scheda: «%s», rifiuti %s)" % (alt, e_sch, visto.get("rifiuti")))
        ok(not err, "nessun errore nella pagina %s" % err)
        br.close()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    try: c.run("reset role")
    except Exception: pass
    c.run("rollback")
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
