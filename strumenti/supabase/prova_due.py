# Prova dell'uso in due (30/11/2026), sulla pagina online e sullo schema «prova» (transazione annullata alla fine).
# Tre pagine aperte insieme: PA e LB modificano lo stesso deal; AC guarda soltanto.
# Attesi: la prima modifica si salva; la seconda (fatta su dati ormai vecchi) viene RIFIUTATA e la pagina lo dice;
# AC, tornando sulla finestra, vede l'avviso «Altre persone hanno modificato il CRM»; riaprendo, il database ha la prima modifica.
import os, sys, json, uuid, re, datetime
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__)); CRM = os.path.abspath(os.path.join(QUI, "..", ".."))
ESITO = os.path.join(QUI, "esito_prova_due.txt")
righe = ["Prova dell'uso in due, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]; errori = []
ORDINI = {"utente": "id", "utente_visibilita": "utente_id", "utente_pipeline": "utente_id,pipeline_id", "pipeline_categoria": "ordine,id", "pipeline": "ordine,id", "pipeline_stato": "pipeline_id,ordine",
          "deal": "id", "deal_collaboratore": "deal_id,utente_id", "deal_azienda": "deal_id,ordine", "deal_contatto": "deal_id,ordine", "deal_etichetta": "deal_id,nome",
          "azienda": "id", "contatto": "id", "azienda_contatto": "azienda_id,contatto_id", "recapito": "id", "indirizzo": "id", "valutazione": "id",
          "rapporto_social": "utente_id,contatto_id", "consenso": "contatto_id,tipo", "azienda_progetto": "azienda_id,pipeline_id",
          "azione": "id", "azione_contatto": "azione_id,contatto_id", "azione_azienda": "azione_id,azienda_id", "azione_collegamento": "azione_id,gestisce_azione_id",
          "azione_tipo": "ordine", "registro": "id desc"}
c = collega(timeout=60); c.run("set search_path to prova"); c.run("begin")
AUTH = {}
for i, s in c.run("select id, sigla from utente"):
    AUTH[s] = str(uuid.uuid4()); c.run("update utente set auth_id = cast(:a as uuid) where id = :i", a=AUTH[s], i=i)


def servitore(sigla):
    def come():
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": AUTH[sigla], "role": "authenticated", "email": "x@x"}))
    def servi(route):
        u = urlparse(route.request.url); p = u.path
        def ok(x): route.fulfill(status=200, content_type="application/json", body=x if isinstance(x, str) and x[:1] in "[{" else json.dumps(x))
        try:
            if p.startswith("/auth/v1/"): return ok({"access_token": "f", "refresh_token": "f", "expires_in": 3600, "user": {"email": "x@x"}})
            m = re.match(r"^/rest/v1/rpc/([a-z_]+)$", p)
            if m:
                f = m.group(1); corpo = json.loads(route.request.post_data or "{}"); come()
                try:
                    if f == "crm_salva": r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(corpo.get("ops", [])))[0][0]; c.run("release savepoint q")
                    elif f in ("crm_deal_altri", "crm_registro_mio"): r = c.run("select coalesce(json_agg(x), '[]') from %s() x" % f)[0][0]; c.run("rollback to savepoint q")
                    elif f == "crm_cestino_ripristini": r = c.run("select coalesce(json_agg(x), '[]') from crm_cestino_ripristini() x")[0][0]; c.run("rollback to savepoint q")
                    else: r = c.run("select %s()" % f)[0][0]; c.run("rollback to savepoint q")
                    c.run("reset role")
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role"); a0 = e.args[0] if e.args else e
                    return route.fulfill(status=400, content_type="application/json", body=json.dumps({"message": a0.get("M", str(a0)) if isinstance(a0, dict) else str(a0)}))
                if hasattr(r, "isoformat"): r = r.isoformat()
                return ok(r if not isinstance(r, (dict, list)) else json.dumps(r))
            m = re.match(r"^/rest/v1/([a-z_]+)$", p)
            if m and m.group(1) in ORDINI:
                t = m.group(1); q = {k: v[0] for k, v in parse_qs(u.query).items()}; dove = " where x.id = " + q["id"][3:] if re.match(r"^eq\.\d+$", q.get("id", "")) else ""
                come(); r = c.run("select coalesce(json_agg(x order by %s), '[]') from %s x%s" % (", ".join("x." + o for o in ORDINI[t].split(",")), t, dove))[0][0]
                c.run("rollback to savepoint q"); c.run("reset role"); return ok(r if isinstance(r, str) else json.dumps(r))
            route.fulfill(status=404, body="{}")
        except Exception as e:
            route.fulfill(status=500, content_type="application/json", body=json.dumps({"message": nascondi(e)}))
    return servi


def chk(nome, ok, dett=""):
    righe.append("  %-4s %s%s" % ("ok" if ok else "NO", nome, (" · " + str(dett)[:200]) if dett else ""))
    if not ok: errori.append(nome)


def attendi(pg, js, secondi=20):   # attesa a passi: wait_for_function non lascia rispondere il finto Supabase di questo script
    for _ in range(int(secondi * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False


PRONTA = "window.CRM_API && window.CRM_DB && document.querySelector('#dbSola') && !document.querySelector('#dbV')"
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch(); url = "file:///" + CRM.replace("\\", "/") + "/CRM_online.html?schema=prova&utente="
        def pagina(sig):
            ctx = br.new_context(viewport={"width": 1300, "height": 850}); ctx.add_init_script("localStorage.setItem('crm_auth', JSON.stringify({access_token:'f',refresh_token:'f',expires_at:4102444800,email:'x@x'}))")
            ctx.route("https://*.supabase.co/**", servitore(sig)); pg = ctx.new_page(); pg.goto(url + sig); pg.wait_for_function(PRONTA, timeout=60000); return pg
        A, B, C = pagina("PA"), pagina("LB"), pagina("AC")
        d = B.evaluate("CRM_API.deals().filter(function(d){return d.resp==='Luca Balbiano' && !CRM_API.sospeso(d.id) && CRM_API.tipo(CRM_API.stato(d,d.pl[0]))==='aperto'})[0].id")
        righe.append("Deal di prova: " + d)
        A.evaluate("void CRM_API.impostaStandby(%s, 'Standby messo da PA')" % json.dumps(d)); attendi(A, "CRM_DB.salvataggio().salvati > 0 || !!CRM_DB.salvataggio().bloccato")
        sa = A.evaluate("CRM_DB.salvataggio()")
        chk("PA mette in standby il deal: salvato", sa["salvati"] > 0 and not sa["bloccato"], sa)
        B.evaluate("void CRM_API.impostaStandby(%s, 'Standby messo da LB')" % json.dumps(d))
        attendi(B, "!!CRM_DB.salvataggio().bloccato || CRM_DB.salvataggio().salvati > 0")
        sb = B.evaluate("CRM_DB.salvataggio()"); testo = B.inner_text("#dbSola")
        chk("LB, che aveva i dati di prima, viene fermato: niente sovrascrittura", bool(sb["bloccato"]), sb)
        chk("…e la pagina di LB lo dice, con «clic per ricaricare»", "NON SALVATO" in testo and "ricaricare" in testo, testo)
        C.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); attendi(C, "document.querySelector('#dbSola').textContent.indexOf('Altre persone') >= 0")
        chk("AC, tornando sulla finestra, vede che altri hanno modificato", "Altre persone" in C.inner_text("#dbSola"), C.inner_text("#dbSola"))
        B.click("#dbSola"); B.wait_for_function(PRONTA, timeout=60000)
        chk("LB ricarica e vede lo standby di PA", B.evaluate("CRM_API.standby(%s)" % json.dumps(d)) == "Standby messo da PA", B.evaluate("CRM_API.standby(%s)" % json.dumps(d)))
        B.evaluate("void CRM_API.impostaStandby(%s, null)" % json.dumps(d)); attendi(B, "CRM_DB.salvataggio().salvati > 0 || !!CRM_DB.salvataggio().bloccato")
        chk("…ora LB può togliere lo standby: salvato", not B.evaluate("CRM_DB.salvataggio().bloccato"), B.evaluate("CRM_DB.salvataggio()"))
        reg = c.run("select u.sigla, r.campo from registro r join utente u on u.id = r.utente_id where r.tabella = 'deal' and r.campo = 'standby' order by r.id")
        chk("il registro firma le due modifiche: PA e LB", [x[0] for x in reg] == ["PA", "LB"], reg)
        # 30/11 (AW): ripristini nel cestino anche dopo il ricaricamento
        d2 = B.evaluate("CRM_API.deals().filter(function(d){return d.resp==='Luca Balbiano' && d.id!==%s})[0].id" % json.dumps(d))
        n0 = B.evaluate("CRM_DB.salvataggio().salvati")
        B.evaluate("void CRM_API.eliminaMolti([%s], 'prova AW')" % json.dumps(d2)); attendi(B, "CRM_DB.salvataggio().salvati > %d" % n0)
        A.reload(); attendi(A, PRONTA, 60)
        A.evaluate("CRM_UT.apriCestino()"); A.wait_for_timeout(300)
        n1 = A.evaluate("CRM_DB.salvataggio().salvati")
        A.click('#cesB [data-rip="C-deal-%s"]' % d2); attendi(A, "CRM_DB.salvataggio().salvati > %d" % n1)
        chk("PA ripristina dal cestino il deal eliminato da LB", A.evaluate("CRM_API.deals().some(function(x){return x.id===%s})" % json.dumps(d2)))
        B.reload(); attendi(B, PRONTA, 60)
        v = B.evaluate("CRM_UT.cestino().filter(function(x){return x.rif===%s}).map(function(x){return [x.stato, x.m, x.u, x.ru, !!x.q, !!x.rq]})" % json.dumps(d2))
        chk("LB ricarica: nel cestino «Ripristinato», col motivo, chi ha eliminato (LB) e chi ha ripristinato (PA)", v == [["ripristinato", "prova AW", "U-LB", "U-PA", True, True]], v)
        A.reload(); attendi(A, PRONTA, 60)
        v2 = A.evaluate("CRM_UT.cestino().filter(function(x){return x.rif===%s}).length" % json.dumps(d2))
        chk("…e PA lo vede anche lui dopo aver ricaricato", v2 == 1, v2)
        br.close()
except Exception as e:
    errori.append("ERRORE: " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era."); righe.append("ESITO: " + ("OK" if not errori else "ROSSO: " + "; ".join(errori)))
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
