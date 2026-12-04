# Prova: spostare un deal in un'altra pipeline arrivando Vinto, Perso, in Standby o aperto (4/12/2026, regola di Paolo).
# Pagina online con il finto Supabase dentro una transazione annullata alla fine: non cambia nulla nel database.
# Uso: py -3 prova_sposta_chiuso.py [--schema prova]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from db import collega, nascondi
from finto_supabase import identita, servitore, attendi, PRONTA, SESSIONE

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
QUI = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.dirname(os.path.dirname(QUI))
URL = "file:///" + RADICE.replace("\\", "/").replace(" ", "%%20") + "/CRM_online.html?schema=%s&utente=%s"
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
        pg.goto(URL % (SCHEMA, sup)); attendi(pg, PRONTA, 120)
        J = pg.evaluate
        def deal(tipo):   # un deal di quel tipo, in una pipeline vera, con un'altra pipeline che ha Vinto e Perso
            return J("""(function(t){var d=CRM_API.deals().filter(function(d){return d.pl.length===1&&d.pl[0]!=='Non assegnati'&&CRM_API.esito(d)===t&&!CRM_API.sospeso(d.id)})[0];return d?{id:d.id,p:d.pl[0],t:d.titolo}:null})(%s)""" % json.dumps(tipo))
        def altra(p): return J("CRM_API.pipeline().filter(function(x){return x!==%s&&x!=='Non assegnati'})[0]" % json.dumps(p))
        def stato(id): return J("(function(id){var d=CRM_API.deals().filter(function(x){return x.id===id})[0];return [d.pl[0], CRM_API.stato(d,d.pl[0]), CRM_API.esito(d), CRM_API.standby(id)]})(%s)" % json.dumps(id))
        def apri(d):
            J("CRM_API.schedaDeal(%s)" % json.dumps(d["id"])); pg.wait_for_timeout(300); pg.click('#sch [data-sp="sposta"]'); pg.wait_for_timeout(250)
        def chiudi_scheda(): pg.keyboard.press("Escape"); pg.wait_for_timeout(150); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)

        # 1. deal perso → altra pipeline, Perso: resta perso, niente motivo chiesto
        d = deal("perso"); q = altra(d["p"]); apri(d)
        perso_q = J("(function(p){return CRM_API.statiPipeline?null:null})()")
        opts = J("[].map.call(document.querySelectorAll('#spF select[name=stato] option'),function(o){return o.textContent})")
        ok(any(o for o in opts if o in ("Perso", "Vinto")), "la finestra Sposta offre anche Vinto e Perso (%s)" % ", ".join(opts[-3:]))
        pg.select_option("#spF select[name=dest]", q); pg.wait_for_timeout(100)
        sp = J("[].filter.call(document.querySelectorAll('#spF select[name=stato] option'),function(o){return o.parentNode.tagName==='OPTGROUP'}).map(function(o){return o.value})")
        perso = [s for s in sp if s.lower().startswith("pers") or "fail" in s.lower()] or sp[-1:]
        pg.select_option("#spF select[name=stato]", perso[0]); pg.wait_for_timeout(100)
        ok("resta perso" in pg.inner_text("#spAvv"), "avviso: «il deal resta perso»")
        pg.fill("#spF textarea[name=motivo]", "prova: cambio pipeline di un deal perso"); pg.click("#spOk"); pg.wait_for_timeout(400)
        ok(not pg.is_visible("#chiuD"), "nessuna richiesta di motivo per un deal che resta perso")
        s = stato(d["id"]); ok(s[0] == q and s[2] == "perso", "deal perso spostato in %s e ancora perso (%s)" % (q, s))
        chiudi_scheda()
        # 2. deal aperto → Perso: chiede il motivo, poi arriva perso
        d = deal("aperto"); q = altra(d["p"]); apri(d)
        pg.select_option("#spF select[name=dest]", q); pg.wait_for_timeout(100)
        pg.select_option("#spF select[name=stato]", perso[0]); pg.wait_for_timeout(100)
        ok("arriva perso" in pg.inner_text("#spAvv"), "avviso: «il deal arriva perso: ti chiederò il motivo»")
        pg.fill("#spF textarea[name=motivo]", "prova: chiuso spostandolo"); pg.click("#spOk"); pg.wait_for_timeout(400)
        ok(pg.evaluate("document.querySelector('#chiuD').open"), "deal aperto messo Perso: chiede il motivo del fail")
        pg.fill("#chiuF textarea[name=motivo]", "prova: non interessati"); pg.click("#chiuOk"); pg.wait_for_timeout(500)
        s = stato(d["id"]); ok(s[0] == q and s[2] == "perso", "arrivato perso in %s (%s)" % (q, s))
        chiudi_scheda()
        # 3. deal aperto → standby: arriva in standby col motivo
        d = deal("aperto"); q = altra(d["p"]); apri(d)
        pg.select_option("#spF select[name=dest]", q); pg.check("#spF input[name=standby]"); pg.wait_for_timeout(100)
        pg.fill("#spF textarea[name=motivo]", "prova standby"); pg.click("#spOk"); pg.wait_for_timeout(200)
        ok("motivo dello standby" in pg.inner_text("#spErr"), "standby senza motivo: rifiutato")
        pg.fill("#spF textarea[name=sbMot]", "aspettiamo il budget 2027"); pg.click("#spOk"); pg.wait_for_timeout(400)
        s = stato(d["id"]); ok(s[0] == q and s[2] == "aperto" and s[3] == "aspettiamo il budget 2027", "arrivato in standby in %s (%s)" % (q, s))
        chiudi_scheda()
        # 4. deal perso → stato aperto: si riapre (come prima)
        d = deal("perso"); q = altra(d["p"]); apri(d)
        pg.select_option("#spF select[name=dest]", q); pg.wait_for_timeout(100)
        ok("si riapre" in pg.inner_text("#spAvv"), "deal perso verso uno stato aperto: avviso «si riapre»")
        pg.fill("#spF textarea[name=motivo]", "prova riapertura"); pg.click("#spOk"); pg.wait_for_timeout(400)
        s = stato(d["id"]); ok(s[0] == q and s[2] == "aperto", "riaperto in %s (%s)" % (q, s))
        chiudi_scheda()
        # 5. menu del tasto destro: sotto la pipeline ci sono Vinto/Perso/Standby…
        J("CRM_API.ridisegna()")
        J("location.hash=''"); pg.wait_for_timeout(200)
        voci = J("""(function(){var el=document.querySelector('#vElenco tr[data-id], .card[data-id]'); if(!el) return null; el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:300,clientY:300})); return [].map.call(document.querySelectorAll('.ctx button, .ctx [role=menuitem]'),function(b){return b.textContent.trim()})})()""")
        ok(voci and any("Sposta" in v for v in voci), "menu del tasto destro aperto (%s)" % (voci or [])[:4])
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
