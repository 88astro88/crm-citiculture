# Prova di confronto, fase «sola lettura» del passo 4 (30/11/2026).
# Apre DUE pagine in Chromium e confronta ciò che il programma ha in memoria, deal per deal, azione per azione:
#   A) CRM.html di oggi (offline) con i dati dell'esportazione del browser messi nel suo localStorage;
#   B) CRM_online.html?schema=prova, che legge dal database di prova.
# Le chiamate di B a Supabase non escono dal PC: le serve questo script interrogando lo schema «prova» COME l'utente scelto
# (ruolo authenticated + identità finta, quindi con le regole riga per riga vere). Nessuna password, nessun dato vero toccato:
# tutto in una transazione annullata alla fine.
# Uso: py -3 prova_confronto.py [SIGLA]      (di partenza PA; con un'altra sigla controlla anche cosa vede quell'utente)
import os, sys, json, uuid, glob, re, datetime, traceback
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__)); CRM = os.path.abspath(os.path.join(QUI, "..", ".."))
ARG = [a for a in sys.argv[1:] if not a.startswith("--")]
SIGLA = (ARG[0] if ARG else "PA").upper()
CESTINO = "--cestino" in sys.argv   # variante: un deal e un'azione eliminati nel database di prova (poi annullato) devono stare nel cestino della pagina online
ESITO = os.path.join(QUI, "esito_prova_confronto" + ("" if SIGLA == "PA" else "_" + SIGLA) + ("_cestino" if CESTINO else "") + ".txt")
ESCLUSI_DEAL = {"DL-054283"}; ESCLUSE_AZ = {"AZ-N0001", "AZ-N0002", "AZ-N0003", "AZ-N0004", "AZ-N0005"}   # dati di prova esclusi dall'importazione (30/11)
# Differenze attese, con il motivo
ATTESE = {("DL-058295", "prossima"): "oggi la prossima azione è una delle 4 email «TEST» escluse dall'importazione"}
righe = ["Confronto pagina di oggi / pagina online (schema prova, utente %s) - %s" % (SIGLA, datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S")), ""]
errori = []
ORDINI = {"utente": "id", "utente_visibilita": "utente_id", "pipeline_categoria": "ordine,id", "pipeline": "ordine,id", "pipeline_stato": "pipeline_id,ordine",
          "deal": "id", "deal_collaboratore": "deal_id,utente_id", "deal_azienda": "deal_id,ordine", "deal_contatto": "deal_id,ordine", "deal_etichetta": "deal_id,nome",
          "azienda": "id", "contatto": "id", "azienda_contatto": "azienda_id,contatto_id", "recapito": "id", "indirizzo": "id", "valutazione": "id",
          "rapporto_social": "utente_id,contatto_id", "consenso": "contatto_id,tipo", "azienda_progetto": "azienda_id,pipeline_id",
          "azione": "id", "azione_contatto": "azione_id,contatto_id", "azione_azienda": "azione_id,azienda_id", "azione_collegamento": "azione_id,gestisce_azione_id",
          "azione_tipo": "ordine", "registro": "id desc"}

# Cosa si legge dal programma, uguale nelle due pagine
FOTO = r"""() => {
  const S = a => (a || []).slice().sort();
  const deals = CRM_API.deals().map(d => { const p = (d.pl || [])[0] || ""; const e = CRM_AZ.etichettaDeal(d.id, p);
    return { id: d.id, titolo: d.titolo, pipeline: p, stato: CRM_API.stato(d, p), esito: CRM_API.esito(d), resp: d.resp || "", collab: S(d.collab),
      az: (d.az || []).slice(), ct: (d.ct || []).slice(), origine: d.origine || "", tag: S(d.tag), creato: (d.creato || "").slice(0, 16), fine: d.fine || "",
      desc: d.desc || "", standby: CRM_API.standby(d.id), copia_di: d.copia_di || "", prossima: CRM_AZ.prossima(d.id) || "", etichetta: e ? e.k : "" }; });
  const azioni = CRM_AZ.tutte().map(a => ({ id: a.id, tipo: a.tipo, dir: a.dir || "", quando: a.quando || "", deal: a.deal, esec: a.esec, datAuto: !!a.datAuto,
    testo: a.testo || "", assegnata: a.assegnata || "", lega: S(a.lega), deriv: a.deriv || "", eseguita: a.eseguita || "", prev: a.prev || "",
    gestita: CRM_AZ.gestita(a.id), manca: CRM_AZ.manca(a.id), esito: String(CRM_AZ.esitoDi ? CRM_AZ.esitoDi(a.id) || "" : "") }));
  const pipe = CRM_API.pipeline().map(p => ({ p, cat: CRM_API.categoria(p), stati: CRM_API.stati(p).map(s => s + ":" + CRM_API.tipo(s)) }));
  const anag = {};
  ["az", "ct"].forEach(t => { anag[t] = CRM_ANAG.righe(t).map(x => ({ k: x.k, nome: x.nome, ndeal: x.dl.length, aperti: x.nap,
    leg: (x.leg || []).map(l => l.a + "|" + l.c + "|" + (l.princ ? 1 : 0) + "|" + (l.att ? 1 : 0) + "|" + (l.ruolo || "")).sort(), origine: x.r.origine || "",
    altri: CRM_ANAG.altri(t, x.k) })); });
  return { deals, azioni, pipe, anag, io: CRM_UT.ioId(), cestino: CRM_UT.cestino().length, registro: CRM_UT.registro().map(x => x.k + " " + x.p + " " + x.a + "→" + x.b), nascosti: CRM_API.tuttiDeals().length - CRM_API.deals().length };
}"""


def fine():
    righe.append(""); righe.append("ESITO: " + ("OK" if not errori else "ROSSO, %d differenze o errori" % len(errori)))
    righe.extend("  " + e for e in errori[:60])
    if len(errori) > 60: righe.append("  … e altre %d" % (len(errori) - 60))
    t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t); sys.exit(0 if not errori else 1)


# ---------- A: la pagina di oggi ----------
_esp = sorted(glob.glob(os.path.join(QUI, "import", "crm_esportazione_*.json")))
if not _esp: sys.exit("Manca il file esportato dal browser (import/crm_esportazione_*.json): non è in git perché contiene dati personali. La prova confronta la pagina offline con quella online; dopo il passaggio al web usare esegui_online.py.")
esp = _esp[-1]
E = json.load(open(esp, encoding="utf-8"))["dati"]
init = "if (!sessionStorage.getItem('_caricato')) { const D = %s; for (const k in D) localStorage.setItem(k, typeof D[k] === 'string' ? D[k] : JSON.stringify(D[k])); sessionStorage.setItem('_caricato', '1'); }" % json.dumps(E, ensure_ascii=False)

c = collega(); c.run("set search_path to prova"); c.run("begin")
try:
    U = {r[1]: {"id": r[0], "codice": r[2], "email": r[3]} for r in c.run("select id, sigla, codice, email from utente")}
    if SIGLA not in U: errori.append("sigla sconosciuta: " + SIGLA); fine()
    finti = {s: str(uuid.uuid4()) for s in U}
    for s, u in U.items(): c.run("update utente set auth_id = cast(:a as uuid) where id = :i", a=finti[s], i=u["id"])
    io = U[SIGLA]
    if CESTINO:
        c.run("update deal set eliminato_il = now(), eliminato_da = :u, eliminato_motivo = 'prova del cestino' where codice = 'DL-052780'", u=U["PA"]["id"])
        c.run("update azione set eliminata = true, eliminata_il = now(), eliminata_da = :u, eliminata_motivo = 'prova del cestino' where codice = 'AC-000002'", u=U["PA"]["id"])
    mappa = {(t, e): r for t, e, r in c.run("select tabella, id_esterno, record_id from import_mappa")}
    codici = {"deal": dict(c.run("select id, codice from deal")), "azione": dict(c.run("select id, codice from azione"))}

    def come_utente():
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": finti[SIGLA], "role": "authenticated", "email": io["email"] or "prova@prova"}))

    def servi(route):   # finto Supabase: risponde dallo schema prova, con le regole dell'utente
        u = urlparse(route.request.url); p = u.path
        try:
            if p.startswith("/auth/v1/token"):
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"access_token": "finto", "refresh_token": "finto", "expires_in": 3600, "user": {"email": "prova@prova"}}))
            if p == "/rest/v1/rpc/crm_collega_utente":
                come_utente(); r = c.run("select crm_collega_utente()")[0][0]; c.run("rollback to savepoint q"); c.run("reset role")
                return route.fulfill(status=200, content_type="application/json", body=json.dumps(r))
            if p == "/rest/v1/rpc/crm_ultima_altrui":
                come_utente(); r = c.run("select crm_ultima_altrui()")[0][0]; c.run("rollback to savepoint q"); c.run("reset role")
                return route.fulfill(status=200, content_type="application/json", body=json.dumps(r))
            if p == "/rest/v1/rpc/crm_cestino_ripristini":
                come_utente(); r = c.run("select coalesce(json_agg(x), '[]') from crm_cestino_ripristini() x")[0][0]; c.run("rollback to savepoint q"); c.run("reset role")
                return route.fulfill(status=200, content_type="application/json", body=r if isinstance(r, str) else json.dumps(r))
            if p == "/rest/v1/rpc/crm_deal_altri":
                come_utente(); r = c.run("select coalesce(json_agg(x), '[]') from crm_deal_altri() x")[0][0]; c.run("rollback to savepoint q"); c.run("reset role")
                return route.fulfill(status=200, content_type="application/json", body=r if isinstance(r, str) else json.dumps(r))
            m = re.match(r"^/rest/v1/([a-z_]+)$", p)
            if m and m.group(1) in ORDINI:
                t = m.group(1); q = dict(x.split("=", 1) for x in u.query.split("&") if "=" in x); dove = ""
                if re.match(r"^eq\.\d+$", q.get("id", "")): dove = " where x.id = " + q["id"][3:]   # unico filtro usato da db.js
                come_utente()
                r = c.run("select coalesce(json_agg(x order by %s), '[]') from %s x%s" % (", ".join("x." + o for o in ORDINI[t].split(",")), t, dove))[0][0]
                c.run("rollback to savepoint q"); c.run("reset role")
                return route.fulfill(status=200, content_type="application/json", body=r if isinstance(r, str) else json.dumps(r))
            return route.fulfill(status=404, content_type="application/json", body=json.dumps({"message": "non previsto nella prova: " + p}))
        except Exception as e:
            try: c.run("rollback to savepoint q"); c.run("reset role")
            except Exception: pass
            return route.fulfill(status=500, content_type="application/json", body=json.dumps({"message": nascondi(e)}))

    with sync_playwright() as pw:
        br = pw.chromium.launch()
        def apri(url, prima=None, rotte=False):
            ctx = br.new_context(viewport={"width": 1400, "height": 900}); pg = ctx.new_page(); err = []
            pg.on("console", lambda m: err.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: err.append(str(e)))
            if prima: ctx.add_init_script(prima)
            if rotte: ctx.route("https://*.supabase.co/**", servi)
            pg.goto(url); return ctx, pg, err
        base = "file:///" + CRM.replace("\\", "/")
        # A
        ctxA, A, errA = apri(base + "/CRM.html?utente=" + SIGLA, init)   # la pagina di oggi, entrando come lo stesso utente (regola vede() di oggi)
        A.reload(); A.wait_for_function("window.CRM_API && window.CRM_AZ && window.CRM_ANAG", timeout=30000); fa = A.evaluate(FOTO); ctxA.close()
        # B: prima la pagina di accesso (email e password finte, la risposta è del finto Supabase), poi i dati
        ctxB, B, errB = apri(base + "/CRM_online.html?schema=prova", None, True)
        B.wait_for_selector("#dbF", timeout=15000)
        B.fill("#dbF [name=email]", "prova@prova"); B.fill("#dbF [name=pw]", "finta"); B.click("#dbF button")
        B.wait_for_function("window.CRM_API && window.CRM_AZ && window.CRM_ANAG && !document.querySelector('#dbV')", timeout=60000)
        fb = B.evaluate(FOTO); sola = B.inner_text("#dbSola")
        B.screenshot(path=os.path.join(CRM, "verifica", "online_lettura_%s.png" % SIGLA))
        ctxB.close(); br.close()

    righe.append("Pagina online: utente %s, avviso «%s»" % (fb["io"], sola))
    righe.append("Cestino: oggi %d, online %d · Registro online: %d righe %s" % (fa["cestino"], fb["cestino"], len(fb["registro"]), fb["registro"][:3]))
    if CESTINO:
        ok = fb["cestino"] == 2 and "DL-052780" not in {d["id"] for d in fb["deals"]} and "AC-000002" not in {a["id"] for a in fb["azioni"]}
        righe.append("Variante cestino: 2 voci nel cestino, deal e azione tolti dagli elenchi: " + ("sì" if ok else "NO"))
        if not ok: errori.append("variante cestino non riuscita")
        fine()
    if fb["cestino"] != fa["cestino"]: errori.append("cestino diverso")
    if fb["io"] != io["codice"]: errori.append("utente in uso %s invece di %s" % (fb["io"], io["codice"]))
    for n, l in (("pagina di oggi", errA), ("pagina online", errB)):
        l = [x for x in l if "favicon" not in x]
        if l: errori.append("errori in console, " + n + ": " + " | ".join(l[:3]))

    # ---------- confronto ----------
    def nuovo_id_deal(i): return codici["deal"].get(mappa.get(("deal", i)), i)
    def nuovo_id_az(i): return codici["azione"].get(mappa.get(("azione", i)), i)
    # A, portata nei codici del database e limitata a ciò che l'utente vede secondo il database
    vis_deal = {d["id"] for d in fb["deals"]}
    da = {}
    for d in fa["deals"]:
        if d["id"] in ESCLUSI_DEAL: continue
        d = dict(d, id=nuovo_id_deal(d["id"]), copia_di=nuovo_id_deal(d["copia_di"]) if d["copia_di"] else "")
        da[d["id"]] = d
    db_ = {d["id"]: d for d in fb["deals"]}
    righe.append("Deal visibili: oggi %d (senza i dati di prova), online %d" % (len(da), len(db_)))
    righe.append("Deal di altri, non visibili: oggi %d (la pagina li conta per Contatti e Aziende), online %d" % (fa["nascosti"], fb["nascosti"]))
    for k in sorted(set(da) | set(db_)):
        if k not in db_: errori.append("deal %s c'è oggi, non online" % k); continue
        if k not in da: errori.append("deal %s c'è online, non oggi" % k); continue
        for f in da[k]:
            if da[k][f] != db_[k][f] and (k, f) in ATTESE: righe.append("  differenza attesa: deal %s, %s (%s)" % (k, f, ATTESE[(k, f)])); continue
            if da[k][f] != db_[k][f]: errori.append("deal %s, %s: oggi %r · online %r" % (k, f, da[k][f], db_[k][f]))
    aa = {}
    for a in fa["azioni"]:
        if a["id"] in ESCLUSE_AZ or a["deal"] in ESCLUSI_DEAL: continue
        a = dict(a, id=nuovo_id_az(a["id"]), deal=nuovo_id_deal(a["deal"]), lega=sorted(nuovo_id_az(x) for x in a["lega"]))
        if a["deal"] in da: aa[a["id"]] = a
    ab = {a["id"]: a for a in fb["azioni"]}
    righe.append("Azioni: oggi %d, online %d" % (len(aa), len(ab)))
    for k in sorted(set(aa) | set(ab)):
        if k not in ab: errori.append("azione %s c'è oggi, non online" % k); continue
        if k not in aa: errori.append("azione %s c'è online, non oggi" % k); continue
        for f in aa[k]:
            if aa[k][f] != ab[k][f]: errori.append("azione %s, %s: oggi %r · online %r" % (k, f, aa[k][f], ab[k][f]))
    righe.append("Pipeline: oggi %d, online %d" % (len(fa["pipe"]), len(fb["pipe"])))
    if fa["pipe"] != fb["pipe"]: errori.append("pipeline diverse: oggi %s · online %s" % (json.dumps(fa["pipe"], ensure_ascii=False)[:300], json.dumps(fb["pipe"], ensure_ascii=False)[:300]))
    for t, nome in (("az", "aziende"), ("ct", "contatti")):
        xa = {x["k"]: x for x in fa["anag"][t]}; xb = {x["k"]: x for x in fb["anag"][t]}
        righe.append("%s: oggi %d, online %d" % (nome.capitalize(), len(xa), len(xb)))
        for k in sorted(set(xa) | set(xb)):
            if k not in xb: errori.append("%s «%s» c'è oggi, non online" % (nome, k)); continue
            if k not in xa: errori.append("%s «%s» c'è online, non oggi" % (nome, k)); continue
            for f in xa[k]:
                if xa[k][f] != xb[k][f]: errori.append("%s «%s», %s: oggi %r · online %r" % (nome, k, f, xa[k][f], xb[k][f]))
except Exception as e:
    errori.append("ERRORE: " + type(e).__name__ + ": " + nascondi(e) + " · " + nascondi(traceback.format_exc().splitlines()[-2]))
finally:
    try: c.run("rollback")
    except Exception: pass
fine()
