# Prova degli accessi (30/11/2026): «Password dimenticata?» con codice via email, e accesso creato dal superamministratore
# dalla finestra Utenti. Pagina online sullo schema «prova» (transazione annullata alla fine). Le parti di Supabase Auth
# (invio del codice, verifica, cambio password) e la funzione dei server «crm-accessi» sono finte: la prova controlla che
# la pagina le chiami nel modo giusto e si comporti bene con le risposte. La funzione vera si prova dopo averla installata.
import os, sys, json, uuid, re, datetime
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
from db import collega, nascondi, dai_accesso

QUI = os.path.dirname(os.path.abspath(__file__)); CRM = os.path.abspath(os.path.join(QUI, "..", ".."))
ESITO = os.path.join(QUI, "esito_prova_accessi.txt")
righe = ["Prova degli accessi, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]; errori = []
ORDINI = {"utente": "id", "utente_visibilita": "utente_id", "utente_pipeline": "utente_id,pipeline_id", "pipeline_categoria": "ordine,id", "pipeline": "ordine,id", "pipeline_stato": "pipeline_id,ordine",
          "deal": "id", "deal_collaboratore": "deal_id,utente_id", "deal_azienda": "deal_id,ordine", "deal_contatto": "deal_id,ordine", "deal_etichetta": "deal_id,nome",
          "azienda": "id", "contatto": "id", "azienda_contatto": "azienda_id,contatto_id", "recapito": "id", "indirizzo": "id", "valutazione": "id",
          "rapporto_social": "utente_id,contatto_id", "consenso": "contatto_id,tipo", "azienda_progetto": "azienda_id,pipeline_id",
          "azione": "id", "azione_contatto": "azione_id,contatto_id", "azione_azienda": "azione_id,azienda_id", "azione_collegamento": "azione_id,gestisce_azione_id",
          "azione_tipo": "ordine", "registro": "id desc"}
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"   # 2/12 (voce 64): anche «collaudo»
c = collega(timeout=60); c.run("set search_path to " + SCHEMA); c.run("begin")
AUTH = {}
for i, s in c.run("select id, sigla from utente"):
    AUTH[s] = str(uuid.uuid4()); dai_accesso(c, AUTH[s], i)
VISTO = {"recover": [], "verify": [], "user": [], "funzione": []}
CODICE = "246810"


def servitore(stato):
    def come():
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": AUTH[stato["sigla"]], "role": "authenticated", "email": "x@x"}))
    def servi(route):
        u = urlparse(route.request.url); p = u.path
        def ok(x, st=200): route.fulfill(status=st, content_type="application/json", body=x if isinstance(x, str) and x[:1] in "[{" else json.dumps(x))
        try:
            corpo = {}
            try: corpo = json.loads(route.request.post_data or "{}")
            except Exception: pass
            if p == "/auth/v1/recover": VISTO["recover"].append(corpo); return ok({})
            if p == "/auth/v1/verify":
                VISTO["verify"].append(corpo)
                return ok({"access_token": "f", "refresh_token": "f", "expires_in": 3600, "user": {"email": corpo.get("email")}}) if corpo.get("token") == CODICE else ok({"msg": "Token has expired or is invalid"}, 403)
            if p == "/auth/v1/user": VISTO["user"].append(corpo); return ok({"id": "x"})
            if p.startswith("/auth/v1/"): return ok({"access_token": "f", "refresh_token": "f", "expires_in": 3600, "user": {"email": "x@x"}})
            if p == "/functions/v1/crm-accessi": VISTO["funzione"].append(corpo); return ok({"ok": True, "creato": True})
            m = re.match(r"^/rest/v1/rpc/([a-z_]+)$", p)
            if m:
                f = m.group(1); come()
                try:
                    if f == "crm_salva": r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(corpo.get("ops", [])))[0][0]; c.run("release savepoint q")
                    elif f in ("crm_deal_altri", "crm_cestino_ripristini", "crm_registro_mio"): r = c.run("select coalesce(json_agg(x), '[]') from %s() x" % f)[0][0]; c.run("rollback to savepoint q")
                    else: r = c.run("select %s()" % f)[0][0]; c.run("rollback to savepoint q")
                    c.run("reset role")
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role"); a0 = e.args[0] if e.args else e
                    return ok({"message": a0.get("M", str(a0)) if isinstance(a0, dict) else str(a0)}, 400)
                if hasattr(r, "isoformat"): r = r.isoformat()
                return ok(r if not isinstance(r, (dict, list)) else json.dumps(r))
            m = re.match(r"^/rest/v1/([a-z_]+)$", p)
            if m and m.group(1) in ORDINI:
                t = m.group(1); q = {k: v[0] for k, v in parse_qs(u.query).items()}; dove = " where x.id = " + q["id"][3:] if re.match(r"^eq\.\d+$", q.get("id", "")) else ""
                come(); r = c.run("select coalesce(json_agg(x order by %s), '[]') from %s x%s" % (", ".join("x." + o for o in ORDINI[t].split(",")), t, dove))[0][0]
                c.run("rollback to savepoint q"); c.run("reset role"); return ok(r if isinstance(r, str) else json.dumps(r))
            ok({"message": "non previsto"}, 404)
        except Exception as e:
            ok({"message": nascondi(e)}, 500)
    return servi


def chk(nome, ok, dett=""):
    righe.append("  %-4s %s%s" % ("ok" if ok else "NO", nome, (" · " + str(dett)[:200]) if dett else ""))
    if not ok: errori.append(nome)


def attendi(pg, js, secondi=20):
    for _ in range(int(secondi * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False


PRONTA = "!!(window.CRM_API && window.CRM_DB && document.querySelector('#dbSola') && !document.querySelector('#dbV'))"
URL = "file:///" + CRM.replace("\\", "/") + "/CRM_online.html?schema=prova"
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        # 1. Password dimenticata (senza accesso salvato: parte dalla pagina di accesso)
        st = {"sigla": "LB"}; ctx = br.new_context(viewport={"width": 1300, "height": 850}); ctx.route("https://*.supabase.co/**", servitore(st)); pg = ctx.new_page()
        pg.goto(URL); attendi(pg, "!!document.querySelector('#dbF')")
        chk("0 senza l'interruttore (config.js, recuperoPassword: false) «Password dimenticata?» non c'è", not pg.evaluate("!!document.querySelector('#dbDim')"))
        pg.goto(URL + "&recupero=1"); attendi(pg, "!!document.querySelector('#dbF')")
        chk("1 la pagina di accesso ha «Password dimenticata?»", pg.evaluate("!!document.querySelector('#dbDim')"))
        pg.fill("#dbF [name=email]", "lb@citiculture.com"); pg.click("#dbDim"); attendi(pg, "!!document.querySelector('#dbR')")
        chk("2 chiede l'email, già compilata", pg.input_value("#dbR [name=email]") == "lb@citiculture.com")
        pg.click("#dbR button[type=submit]"); attendi(pg, "!!document.querySelector('#dbC')")
        chk("3 manda la richiesta del codice per quell'email", VISTO["recover"] == [{"email": "lb@citiculture.com"}], VISTO["recover"])
        pg.fill("#dbC [name=codice]", "111111"); pg.fill("#dbC [name=pw]", "nuova123"); pg.fill("#dbC [name=pw2]", "nuova123"); pg.click("#dbC button[type=submit]")
        attendi(pg, "!!document.querySelector('#dbC .err')")
        chk("4 codice sbagliato: lo dice e non entra", "Codice sbagliato" in pg.inner_text("#dbC .err") and not VISTO["user"], pg.inner_text("#dbC .err"))
        pg.fill("#dbC [name=codice]", CODICE); pg.fill("#dbC [name=pw]", "nuova123"); pg.fill("#dbC [name=pw2]", "diversa1"); pg.click("#dbC button[type=submit]")
        attendi(pg, "!!document.querySelector('#dbC .err')")
        chk("5 password diverse: lo dice", "non coincidono" in pg.inner_text("#dbC .err"))
        pg.fill("#dbC [name=codice]", CODICE); pg.fill("#dbC [name=pw]", "nuova123"); pg.fill("#dbC [name=pw2]", "nuova123"); pg.click("#dbC button[type=submit]")
        entrato = attendi(pg, PRONTA, 60)
        chk("6 codice giusto: verifica il codice, salva la password nuova ed entra nel CRM", entrato and VISTO["verify"][-1] == {"type": "recovery", "email": "lb@citiculture.com", "token": CODICE} and VISTO["user"] == [{"password": "nuova123"}], [VISTO["verify"][-1:], len(VISTO["user"])])
        ctx.close()
        # 2. Il superamministratore crea l'accesso dalla finestra Utenti
        st = {"sigla": "PA"}; ctx = br.new_context(viewport={"width": 1300, "height": 850}); ctx.route("https://*.supabase.co/**", servitore(st))
        ctx.add_init_script("localStorage.setItem('crm_auth', JSON.stringify({access_token:'f',refresh_token:'f',expires_at:4102444800,email:'x@x'}))")
        pg = ctx.new_page(); pg.goto(URL + "&utente=PA"); attendi(pg, PRONTA, 60)
        pg.evaluate("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300); pg.click('#utB tr[data-ut="U-CM"]'); pg.wait_for_timeout(200)
        chk("7 PA: nella scheda c'è il riquadro «Accesso al CRM» con la password", "accesso al crm" in pg.inner_text("#utF").lower() and pg.query_selector("#utF [name=pwN]") is not None)
        pg.fill("#utF [name=email]", "prova.cm@citiculture.com"); pg.fill("#utF [name=pwN]", "abc"); pg.click("#utF button[type=submit]"); pg.wait_for_timeout(200)
        chk("8 password troppo corta: rifiutata", "almeno 6" in pg.inner_text("#utErr") and not VISTO["funzione"], pg.inner_text("#utErr"))
        pg.fill("#utF [name=pwN]", "provvisoria1"); pg.click("#utF button[type=submit]")
        attendi(pg, "!!document.querySelector('.toast') && document.querySelector('.toast').textContent.indexOf('Accesso al CRM creato') >= 0", 20)
        chk("9 salva l'utente e chiede alla funzione dei server di creare l'accesso", VISTO["funzione"] == [{"azione": "imposta_accesso", "email": "prova.cm@citiculture.com", "password": "provvisoria1", "schema": "prova"}], VISTO["funzione"])
        chk("10 l'email è salvata nel database prima della chiamata", c.run("select email from utente where codice = 'U-CM'")[0][0] == "prova.cm@citiculture.com")
        chk("11 il messaggio dice di comunicare la password", "comunicala tu" in pg.inner_text(".toast"))
        ctx.close()
        # 3. Un utente normale non vede il campo
        st = {"sigla": "LB"}; ctx = br.new_context(viewport={"width": 1300, "height": 850}); ctx.route("https://*.supabase.co/**", servitore(st))
        ctx.add_init_script("localStorage.setItem('crm_auth', JSON.stringify({access_token:'f',refresh_token:'f',expires_at:4102444800,email:'x@x'}))")
        pg = ctx.new_page(); pg.goto(URL + "&utente=LB"); attendi(pg, PRONTA, 60)
        pg.evaluate("CRM_UT.apriUtenti()"); pg.wait_for_timeout(300)
        chk("12 LB (utente): la finestra Utenti non si apre o non ha il campo password", not pg.evaluate("!!document.querySelector('#utF [name=pwN]')"))
        br.close()
except Exception as e:
    errori.append("ERRORE: " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era."); righe.append("ESITO: " + ("OK" if not errori else "ROSSO: " + "; ".join(errori)))
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
