# Finto Supabase per le prove della pagina online (30/11/2026): risponde alle chiamate della pagina interrogando lo schema «prova»
# COME l'utente scelto (ruolo authenticated + identità finta: regole riga per riga vere, crm_salva vera), dentro la transazione della prova.
# Auth e funzioni dei server sono finte. Uso:
#   c = collega(); c.run("set search_path to prova"); c.run("begin"); AUTH = identita(c)
#   stato = {"sigla": "PA"}; ctx.route("https://*.supabase.co/**", servitore(c, AUTH, stato, visto))
import json, re, uuid
from urllib.parse import urlparse, parse_qs
from db import nascondi, dai_accesso

ORDINI = {"utente": "id", "utente_visibilita": "utente_id", "utente_pipeline": "utente_id,pipeline_id", "pipeline_categoria": "ordine,id", "pipeline": "ordine,id",
          "pipeline_stato": "pipeline_id,ordine", "deal": "id", "deal_collaboratore": "deal_id,utente_id", "deal_azienda": "deal_id,ordine", "deal_contatto": "deal_id,ordine",
          "deal_etichetta": "deal_id,nome", "azienda": "id", "contatto": "id", "azienda_contatto": "azienda_id,contatto_id", "recapito": "id", "indirizzo": "id",
          "valutazione": "id", "rapporto_social": "utente_id,contatto_id", "consenso": "contatto_id,tipo", "azienda_progetto": "azienda_id,pipeline_id",
          "azione": "id", "azione_contatto": "azione_id,contatto_id", "azione_azienda": "azione_id,azienda_id", "azione_collegamento": "azione_id,gestisce_azione_id",
          "azione_tipo": "ordine", "registro": "id desc",
          # 2/12 (voce 64): tabelle del modello nuovo degli accessi; se lo schema non le ha, la risposta è 404 come in Supabase
          "utenza": "id", "utenza_persona": "utenza_id,persona_id", "pipeline_accesso": "utenza_id,pipeline_id", "ruolo_parete": "ruolo,permesso",
          "messaggio": "id desc", "eccezione": "id desc"}
SCRIVONO = ("crm_salva", "crm_veto", "crm_sblocca", "crm_svuota_cestino", "crm_esporta_registra", "crm_esporta_tutto")   # 21/12: le esportazioni scrivono il registro   # funzioni che scrivono: il loro effetto resta (dentro la transazione della prova)
SESSIONE = "localStorage.setItem('crm_auth', JSON.stringify({access_token:'f',refresh_token:'f',expires_at:4102444800,email:'x@x'}))"


def identita(c, crea=True):
    """Un'identità di Auth finta per ogni utente dello schema prova (dentro la transazione)."""
    a = {}
    for i, s in c.run("select id, sigla from utente"):   # 2/12 (voce 64): col modello nuovo anche l'utenza (db.dai_accesso)
        a[s] = str(uuid.uuid4()); dai_accesso(c, a[s], i, crea)
    return a


def argomenti(corpo):   # 21/12: argomenti per nome; oggetti ed elenchi viaggiano come testo JSON (vedi segnaposto)
    return {k: (json.dumps(v) if isinstance(v, (dict, list)) else v) for k, v in corpo.items() if re.match(r"^[a-z_]+$", k)}


def segnaposto(k, v):
    return "%s => cast(:%s as jsonb)" % (k, k) if isinstance(v, str) and v[:1] in "[{" else "%s => :%s" % (k, k)


def servitore(c, AUTH, stato, visto=None):
    visto = visto if visto is not None else {}
    intest = {}
    def come():
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": AUTH[stato["sigla"]], "role": "authenticated", "email": "x@x"}))
        c.run("select set_config('request.headers', :h, true)", h=json.dumps(intest))   # 1/12: «Vedi come» (x-crm-vedi-come), come fa PostgREST
    def servi(route):
        u = urlparse(route.request.url); p = u.path
        intest.clear(); v = route.request.headers.get("x-crm-vedi-come")
        if v: intest["x-crm-vedi-come"] = v
        def ok(x, st=200): route.fulfill(status=st, content_type="application/json", body=x if isinstance(x, str) and x[:1] in "[{" else json.dumps(x))
        try:
            corpo = {}
            try: corpo = json.loads(route.request.post_data or "{}")
            except Exception: pass
            if p.startswith("/auth/v1/"): visto.setdefault(p, []).append(corpo); return ok({"access_token": "f", "refresh_token": "f", "expires_in": 3600, "user": {"email": "x@x"}})
            if p.startswith("/functions/v1/"): visto.setdefault(p, []).append(corpo); return ok({"ok": True, "creato": True})
            m = re.match(r"^/rest/v1/rpc/([a-z_]+)$", p)
            if m:
                f = m.group(1); come()
                try:
                    if f == "crm_salva":
                        r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(corpo.get("ops", [])))[0][0]; c.run("release savepoint q"); visto.setdefault("salva", []).append(corpo)
                    elif f in SCRIVONO:   # con argomenti per nome (crm_veto, crm_sblocca)
                        arg = argomenti(corpo)
                        r = c.run("select %s(%s)" % (f, ", ".join(segnaposto(k, v) for k, v in arg.items())), **arg)[0][0]; c.run("release savepoint q"); visto.setdefault(f, []).append(corpo)
                    elif f in ("crm_deal_altri", "crm_cestino_ripristini", "crm_registro_mio"): r = c.run("select coalesce(json_agg(x), '[]') from %s() x" % f)[0][0]; c.run("rollback to savepoint q")
                    else:   # 7/12: con argomenti per nome se la pagina li manda (crm_outlook_eventi)
                        arg = argomenti(corpo)
                        r = c.run("select %s(%s)" % (f, ", ".join(segnaposto(k, v) for k, v in arg.items())), **arg)[0][0]; c.run("rollback to savepoint q")
                    c.run("reset role")
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role"); a0 = e.args[0] if e.args else e
                    msg = a0.get("M", str(a0)) if isinstance(a0, dict) else str(a0); visto.setdefault("rifiuti", []).append(msg)
                    return ok({"message": msg}, 400)
                if hasattr(r, "isoformat"): r = r.isoformat()
                return ok(r if not isinstance(r, (dict, list)) else json.dumps(r))
            m = re.match(r"^/rest/v1/([a-z_]+)$", p)
            if m and m.group(1) in ORDINI:
                t = m.group(1); q = {k: v[0] for k, v in parse_qs(u.query).items()}; dove = " where x.id = " + q["id"][3:] if re.match(r"^eq\.\d+$", q.get("id", "")) else ""
                come()
                try: r = c.run("select coalesce(json_agg(x order by %s), '[]') from %s x%s" % (", ".join("x." + o for o in ORDINI[t].split(",")), t, dove))[0][0]
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role")
                    if "does not exist" in str(e): return ok({"message": "tabella %s assente" % t, "code": "PGRST205"}, 404)
                    raise
                c.run("rollback to savepoint q"); c.run("reset role"); return ok(r if isinstance(r, str) else json.dumps(r))
            ok({"message": "non previsto"}, 404)
        except Exception as e:
            ok({"message": nascondi(e)}, 500)
    return servi


def attendi(pg, js, secondi=20):
    for _ in range(int(secondi * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False


PRONTA = "!!(window.CRM_API && window.CRM_DB && document.querySelector('#dbSola') && !document.querySelector('#dbV'))"
