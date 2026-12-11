# Le prove di oggi (strumenti/verifica_crm_*.py) sulla PAGINA ONLINE, senza toccarle (30/11/2026).
# Python carica questo file da solo all'avvio se la sua cartella è nel PYTHONPATH (lo fa esegui_online.py).
# Con CRM_ONLINE=prova:
#  - ogni pagina CRM.html?utente=XX diventa CRM_online.html?schema=prova (entrando come XX);
#  - le chiamate a Supabase le serve questo processo dallo schema «prova», COME quell'utente (ruolo authenticated + identità finta:
#    valgono le regole riga per riga vere e crm_salva vera), in UNA transazione che alla fine si annulla: il database di prova resta com'era;
#  - quando la prova chiude il browser, si aspetta che i salvataggi siano finiti, si riapre la pagina e si controlla che ciò che c'era
#    a video sia esattamente ciò che il database restituisce (esito in CRM_ONLINE_ESITI/<prova>.json).
import os, sys
if os.environ.get("CRM_ONLINE"):
    import json, re, uuid, atexit, time
    from urllib.parse import urlparse, parse_qs
    QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sys.path.insert(0, QUI)
    from db import collega, nascondi, dai_accesso
    import playwright.sync_api as P

    SCHEMA = os.environ["CRM_ONLINE"]
    PROVA = os.path.basename(sys.argv[0]).replace("verifica_crm_", "").replace(".py", "")
    ESITI = os.environ.get("CRM_ONLINE_ESITI", "")
    ORDINI = {"utente": "id", "utente_visibilita": "utente_id", "utente_pipeline": "utente_id,pipeline_id", "pipeline_categoria": "ordine,id", "pipeline": "ordine,id", "pipeline_stato": "pipeline_id,ordine",
              "deal": "id", "deal_collaboratore": "deal_id,utente_id", "deal_azienda": "deal_id,ordine", "deal_contatto": "deal_id,ordine", "deal_etichetta": "deal_id,nome",
              "azienda": "id", "contatto": "id", "azienda_contatto": "azienda_id,contatto_id", "recapito": "id", "indirizzo": "id", "valutazione": "id",
              "rapporto_social": "utente_id,contatto_id", "consenso": "contatto_id,tipo", "azienda_progetto": "azienda_id,pipeline_id",
              "azione": "id", "azione_contatto": "azione_id,contatto_id", "azione_azienda": "azione_id,azienda_id", "azione_collegamento": "azione_id,gestisce_azione_id",
              "azione_tipo": "ordine", "registro": "id desc",
              # 2/12 (voce 64): modello nuovo degli accessi; se lo schema non ha queste tabelle la risposta è 404, come in Supabase
              "utenza": "id", "utenza_persona": "utenza_id,persona_id", "pipeline_accesso": "utenza_id,pipeline_id", "ruolo_parete": "ruolo,permesso",
              "messaggio": "id desc", "eccezione": "id desc"}
    S = {"c": None, "sigla": "PA", "auth": {}, "email": {}, "salvate": 0, "errori_salva": []}

    def db():
        if S["c"] is None:
            c = collega(timeout=60); c.run("set search_path to " + SCHEMA); c.run("begin")
            for i, sig, em in c.run("select id, sigla, email from utente"):
                a = str(uuid.uuid4()); S["auth"][sig] = a; S["email"][sig] = em or "prova@prova"
                dai_accesso(c, a, i)   # 2/12 (voce 64): col modello nuovo anche l'utenza (db.py)
            c.run("savepoint browser")   # ogni browser della prova riparte da qui (come una prova offline riparte da un browser vuoto)
            S["c"] = c
        return S["c"]

    def fine():
        if S["c"] is not None:
            try: S["c"].run("rollback")
            except Exception: pass
    atexit.register(fine)

    def come(c):
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": S["auth"][S["sigla"]], "role": "authenticated", "email": S["email"][S["sigla"]]}))

    def risposta(route, stato, corpo):
        route.fulfill(status=stato, content_type="application/json", body=corpo if isinstance(corpo, str) else json.dumps(corpo))

    def servi(route):
        u = urlparse(route.request.url); p = u.path; c = db()
        try:
            if p.startswith("/auth/v1/"):
                return risposta(route, 200, {"access_token": "finto", "refresh_token": "finto", "expires_in": 3600, "user": {"email": "prova@prova"}})
            m = re.match(r"^/rest/v1/rpc/([a-z_]+)$", p)
            if m:
                f = m.group(1); corpo = json.loads(route.request.post_data or "{}")
                come(c)
                try:
                    if f == "crm_salva": r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(corpo.get("ops", [])))[0][0]; S["salvate"] += 1
                    elif f in ("crm_deal_altri", "crm_registro_mio"): r = c.run("select coalesce(json_agg(x), '[]') from %s() x" % f)[0][0]
                    elif f == "crm_cestino_ripristini": r = c.run("select coalesce(json_agg(x), '[]') from crm_cestino_ripristini() x")[0][0]
                    elif f in ("crm_collega_utente", "crm_ultima_altrui"): r = c.run("select %s()" % f)[0][0]
                    elif f == "crm_outlook_stato": r = c.run("select crm_outlook_stato()")[0][0]   # 4/12 (voce 72): calendario Outlook
                    elif f == "crm_outlook_eventi": r = c.run("select crm_outlook_eventi(cast(:a as date), cast(:b as date))", a=corpo.get("p_da"), b=corpo.get("p_a"))[0][0]
                    elif f == "crm_outlook_calendari": r = c.run("select crm_outlook_calendari()")[0][0]   # 10/12 (voce 72, migrazione 020)
                    elif f == "crm_outlook_calendario_imposta": c.run("select crm_outlook_calendario_imposta(:i, cast(:a as boolean), :k)", i=corpo.get("p_id"), a=corpo.get("p_acceso"), k=corpo.get("p_colore")); r = None
                    else: raise Exception("funzione non prevista: " + f)
                    if f == "crm_salva": c.run("release savepoint q")
                    else: c.run("rollback to savepoint q")
                    c.run("reset role")
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role")
                    msg = getattr(e, "args", [""])[0]; msg = msg.get("M", str(msg)) if isinstance(msg, dict) else str(e)
                    if f == "crm_salva":
                        dett = []
                        for o in corpo.get("ops", []):
                            if o.get("op") == "del" and o.get("id"):
                                r0 = c.run("select codice, tipo, creato_il, autore, now() from %s where id = :i" % o["t"], i=o["id"]) if o["t"] == "azione" else c.run("select codice, creato_il, now() from %s where id = :i" % o["t"], i=o["id"]) if o["t"] == "deal" else []
                                dett.append("%s %s %s" % (o["t"], o["id"], r0))
                        S["errori_salva"].append(msg[:300] + (" · cancellazioni: " + "; ".join(dett)[:400] if dett else "") + " · ops: " + json.dumps([{k: o.get(k) for k in ("t", "op", "id", "ver", "v")} for o in corpo.get("ops", [])], ensure_ascii=False)[:700])
                    return risposta(route, 400, {"code": "P0001", "message": msg})
                if hasattr(r, "isoformat"): r = r.isoformat()
                return risposta(route, 200, r if isinstance(r, str) and r[:1] in "[{" else json.dumps(r))
            m = re.match(r"^/rest/v1/([a-z_]+)$", p)
            if m and m.group(1) in ORDINI:
                t = m.group(1); q = {k: v[0] for k, v in parse_qs(u.query).items()}; dove = ""
                if re.match(r"^eq\.\d+$", q.get("id", "")): dove = " where x.id = " + q["id"][3:]
                come(c)
                try: r = c.run("select coalesce(json_agg(x order by %s), '[]') from %s x%s" % (", ".join("x." + o for o in ORDINI[t].split(",")), t, dove))[0][0]
                except Exception as e:
                    c.run("rollback to savepoint q"); c.run("reset role")
                    if "does not exist" in str(e): return risposta(route, 404, {"code": "PGRST205", "message": "tabella %s assente" % t})
                    raise
                c.run("rollback to savepoint q"); c.run("reset role")
                return risposta(route, 200, r if isinstance(r, str) else json.dumps(r))
            return risposta(route, 404, {"message": "non previsto: " + p})
        except Exception as e:
            try: c.run("rollback to savepoint q"); c.run("reset role")
            except Exception: pass
            return risposta(route, 500, {"message": nascondi(e)})

    PRONTA = "window.CRM_API && window.CRM_AZ && window.CRM_ANAG && window.CRM_DB && document.querySelector('#dbSola') && !document.querySelector('#dbV')"
    INIT = "try { localStorage.setItem('crm_auth', JSON.stringify({access_token:'finto', refresh_token:'finto', expires_at: 4102444800, email:'prova@prova'})); } catch (e) {}"

    def prepara(ctx):
        if getattr(ctx, "_crm_online", False): return
        ctx._crm_online = True; ctx.add_init_script(INIT); ctx.route("https://*.supabase.co/**", servi)

    _np, _nc, _goto, _rel, _close = P.Browser.new_page, P.Browser.new_context, P.Page.goto, P.Page.reload, P.Browser.close
    def new_context(self, *a, **k): ctx = _nc(self, *a, **k); prepara(ctx); return ctx
    def new_page(self, *a, **k):
        ctx = new_context(self, **{x: y for x, y in k.items()}); pg = ctx.new_page(); return pg
    def finisci_salvataggi(pg):   # come uscire prima di rientrare con un altro utente: i salvataggi in corso finiscono
        try:
            if "CRM_online.html" not in pg.url or not pg.evaluate("!!window.CRM_DB"): return
            for _ in range(100):
                st = pg.evaluate("CRM_DB.salvataggio()")
                if not st["inSospeso"] or st["bloccato"]: return
                pg.wait_for_timeout(100)
        except Exception: pass
    def goto(self, url, *a, **k):
        finisci_salvataggi(self)
        if "CRM.html" in url:
            q = parse_qs(urlparse(url).query); S["sigla"] = (q.get("utente") or ["PA"])[0].upper()
            url = url.replace("CRM.html?", "CRM_online.html?schema=" + SCHEMA + "&").replace("CRM.html", "CRM_online.html?schema=" + SCHEMA)
            prepara(self.context)
        r = _goto(self, url, *a, **k)
        if "CRM_online.html" in url: self.wait_for_function(PRONTA, timeout=60000)
        return r
    def reload(self, *a, **k):
        finisci_salvataggi(self)
        r = _rel(self, *a, **k)
        if "CRM_online.html" in self.url: self.wait_for_function(PRONTA, timeout=60000)
        return r

    FOTO = r"""() => {
      const S = a => (a || []).slice().sort();
      const deals = CRM_API.tuttiDeals().map(d => { const p = (d.pl || [])[0] || ""; const e = CRM_AZ.etichettaDeal(d.id, p);
        return { id: d.id, titolo: d.titolo, pipeline: p, stato: CRM_API.stato(d, p), esito: CRM_API.esito(d), resp: d.resp || "", collab: S(d.collab), az: (d.az || []).slice(), ct: (d.ct || []).slice(),
          origine: d.origine || "", tag: S(d.tag), creato: (d.creato || "").slice(0, 16), fine: d.fine || "", obiettivo: d.obiettivo == null || d.obiettivo === "" ? null : Number(d.obiettivo), desc: d.desc || "",
          standby: CRM_API.standby(d.id), copia_di: d.copia_di || "", prossima: CRM_AZ.prossima(d.id) || "", etichetta: e ? e.k : "", eliminato: CRM_API.eliminato(d.id) }; });
      const azioni = CRM_AZ.tutte().map(a => ({ id: a.id, tipo: a.tipo, dir: a.dir || "", quando: a.quando || "", deal: a.deal, esec: a.esec, datAuto: !!a.datAuto, testo: a.testo || "",
        oggetto: a.oggetto || "", mod: a.mod || "", assegnata: a.assegnata || "", lega: S(a.lega), deriv: a.deriv || "", eseguita: a.eseguita || "", prev: a.prev || "", retro: !!a.retro,
        ct: S(a.ct), az: S(a.az), att: a.att || 999, fz: a.fz ? [a.fz.k, a.fz.da, a.fz.a] : null, gestita: CRM_AZ.gestita(a.id), manca: CRM_AZ.manca(a.id) }));
      const pipe = CRM_API.pipeline().map(p => ({ p, cat: CRM_API.categoria(p), stati: CRM_API.stati(p).map(s => s + ":" + CRM_API.tipo(s)) }));
      const anag = {}; ["az", "ct"].forEach(t => { const st = CRM_ANAG.stato(); anag[t] = CRM_ANAG.righe(t).map(x => { const r = x.r, c = {};
        Object.keys(r).sort().forEach(k => { if (k !== "k" && k.charAt(0) !== "_") c[k] = r[k]; });
        return { k: x.k, campi: JSON.stringify(c), leg: (x.leg || []).map(l => l.a + "|" + l.c + "|" + (l.princ ? 1 : 0) + "|" + (l.att ? 1 : 0) + "|" + (l.ruolo || "")).sort() }; });
        anag[t + "_canc"] = S((st.canc || {})[t]); });
      const ut = CRM_UT.utenti().map(u => [u.id, u.nome, u.sigla, u.ruolo, !!u.attivo, S(u.vede), !!u.nonAss].join("|"));
      return { deals, azioni, pipe, anag, ut, cestino: CRM_UT.cestino().filter(x => x.stato === "cestino").map(x => x.tipo + ":" + x.rif).sort() };
    }"""

    def confronta(a, b, codici):
        tr = lambda x: codici.get(x, x) if isinstance(x, str) else x
        diff = []
        def norm(f):
            f = json.loads(json.dumps(f))
            for d in f["deals"]: d["id"] = tr(d["id"]); d["copia_di"] = tr(d["copia_di"])
            for x in f["azioni"]: x["id"] = tr(x["id"]); x["deal"] = tr(x["deal"]); x["lega"] = sorted(tr(y) for y in x["lega"])
            f["cestino"] = sorted(":".join([c.split(":", 1)[0], tr(c.split(":", 1)[1])]) for c in f["cestino"])
            f["deals"] = {d["id"]: d for d in f["deals"]}; f["azioni"] = {x["id"]: x for x in f["azioni"]}
            for t in ("az", "ct"): f["anag"][t] = {x["k"]: x for x in f["anag"][t]}
            return f
        A, B = norm(a), norm(b)
        for sez in ("deals", "azioni"):
            for k in sorted(set(A[sez]) | set(B[sez])):
                if k not in B[sez]: diff.append("%s %s: a video sì, dopo la rilettura no" % (sez, k)); continue
                if k not in A[sez]: diff.append("%s %s: dopo la rilettura sì, a video no" % (sez, k)); continue
                for f in A[sez][k]:
                    if A[sez][k][f] != B[sez][k][f]: diff.append("%s %s, %s: a video %r · riletto %r" % (sez, k, f, A[sez][k][f], B[sez][k][f]))
        for t in ("az", "ct"):
            for k in sorted(set(A["anag"][t]) | set(B["anag"][t])):
                if A["anag"][t].get(k) != B["anag"][t].get(k): diff.append("%s «%s»: a video %s · riletto %s" % (t, k, json.dumps(A["anag"][t].get(k), ensure_ascii=False)[:200], json.dumps(B["anag"][t].get(k), ensure_ascii=False)[:200]))
            if A["anag"][t + "_canc"] != B["anag"][t + "_canc"]: diff.append("%s eliminate: %s · %s" % (t, A["anag"][t + "_canc"], B["anag"][t + "_canc"]))
        for k in ("pipe", "ut", "cestino"):
            if A[k] != B[k]: diff.append("%s: a video %s · riletto %s" % (k, json.dumps(A[k], ensure_ascii=False)[:300], json.dumps(B[k], ensure_ascii=False)[:300]))
        return diff

    BROWSER = []
    def verifica(self):
        if getattr(self, "_crm_verificato", False): return
        self._crm_verificato = True
        esito = {"prova": PROVA, "pagine": []}
        try:
            for ctx in list(self.contexts):
                for pg in list(ctx.pages):
                    try:
                        if "CRM_online.html" not in pg.url or not pg.evaluate("!!(window.CRM_DB && window.CRM_API)"): continue
                    except Exception: continue
                    for _ in range(100):
                        st = pg.evaluate("CRM_DB.salvataggio()")
                        if not st["inSospeso"] or st["bloccato"]: break
                        pg.wait_for_timeout(100)
                    st = pg.evaluate("CRM_DB.salvataggio()"); f1 = pg.evaluate(FOTO); cod = pg.evaluate("CRM_DB._codici()"); url = pg.url
                    c2 = _nc(self); prepara(c2); p2 = c2.new_page(); _goto(p2, url); p2.wait_for_function(PRONTA, timeout=60000)
                    f2 = p2.evaluate(FOTO); c2.close()
                    esito["pagine"].append({"salvataggi": st["salvati"], "bloccato": st["bloccato"], "differenze": confronta(f1, f2, cod)})
        except Exception as e:
            esito["errore"] = nascondi(e)
        esito["errori_salva"] = S["errori_salva"]; esito["chiamate_salva"] = S["salvate"]
        if ESITI:
            os.makedirs(ESITI, exist_ok=True); json.dump(esito, open(os.path.join(ESITI, PROVA + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    def close(self, *a, **k):
        verifica(self); return _close(self, *a, **k)
    _launch = P.BrowserType.launch
    def launch(self, *a, **k):
        if S["c"] is not None: S["c"].run("rollback to savepoint browser")
        b = _launch(self, *a, **k); BROWSER.append(b); return b
    from playwright.sync_api._context_manager import PlaywrightContextManager as CM
    _exit = CM.__exit__
    def exit_(self, *a):   # le prove escono dal blocco «with sync_playwright()» senza chiudere il browser: il controllo si fa qui
        for b in BROWSER:
            try:
                if b.is_connected(): verifica(b)
            except Exception: pass
        return _exit(self, *a)
    CM.__exit__ = exit_
    P.Browser.new_context, P.Browser.new_page, P.Page.goto, P.Page.reload, P.Browser.close, P.BrowserType.launch = new_context, new_page, goto, reload, close, launch
