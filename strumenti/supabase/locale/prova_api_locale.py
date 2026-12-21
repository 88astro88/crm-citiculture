# Prova della funzione dei server «crm-api» (API e MCP, migrazione 029) su un database PostgreSQL LOCALE, senza Supabase.
# Serve: PostgreSQL 16 in locale (utente postgres, password in PGPASSWORD), deno. Non tocca mai il database vero.
# Uso:  python3 strumenti/supabase/locale/prova_api_locale.py            ricrea il database «crm_api_prova», avvia la funzione, prova
#       PGPASSWORD=… PGHOST=localhost: come per psql
# Ricrea: finto Supabase (1_finto_supabase.sql) → migrazioni 001… nello schema prova → permessi (2_permessi.sql) → dati di prova (3_dati.sql).
import os, sys, glob, json, subprocess, time, urllib.request, urllib.error
QUI = os.path.dirname(os.path.abspath(__file__)); MIG = os.path.join(QUI, "..", "migrazioni")
FUN = os.path.join(QUI, "..", "..", "..", "supabase", "functions", "crm-api", "index.ts")
DB = "crm_api_prova"; PORTA = 8000; URL = "http://localhost:%d" % PORTA
OK = []
def chk(n, v): OK.append((n, bool(v)))
def psql(sql, db=DB):
    r = subprocess.run(["psql", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-At", "-q"], input=sql, capture_output=True, text=True)
    if r.returncode: raise SystemExit("psql: " + r.stderr[-800:])
    return r.stdout.strip()
def come(sigla, sql):   # una chiamata come l'account di sigla (ruolo authenticated)
    a = psql("select z.auth_id from prova.utenza z join prova.utente u on u.id = z.persona_id where u.sigla = '%s'" % sigla)
    r = subprocess.run(["psql", "-U", "postgres", "-d", DB, "-At", "-q"], capture_output=True, text=True,
                       input="set search_path to prova; begin; set local role authenticated;\nselect set_config('request.jwt.claims', '{\"sub\":\"%s\",\"role\":\"authenticated\"}', true) \\gset\n"
                             "select set_config('request.headers', '{}', true) \\gset\n%s;\ncommit;" % (a, sql))
    return r.stdout.strip(), r.stderr.strip()
def chiave(sigla, nome):   # la crea il superamministratore (PA) per la persona di sigla
    z = psql("select z.id from prova.utenza z join prova.utente u on u.id = z.persona_id where u.sigla = '%s'" % sigla)
    out, err = come("PA", "select crm_api_chiave_nuova('%s', %s)->>'chiave'" % (nome, z))
    if not out.startswith("crm_"): raise SystemExit("chiave non creata: " + err)
    return out
def post(corpo, k, via="/?schema=prova"):
    q = urllib.request.Request(URL + via, data=json.dumps(corpo).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer " + k})
    try:
        with urllib.request.urlopen(q, timeout=30) as r: t = r.read(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")
def api(k, op, **a): return post(dict(op=op, **a), k)[1]

# 1. database da capo
psql("drop database if exists %s" % DB, "postgres"); psql("create database %s" % DB, "postgres")
psql(open(os.path.join(QUI, "1_finto_supabase.sql"), encoding="utf-8").read())
for f in sorted(glob.glob(os.path.join(MIG, "[0-9][0-9][0-9]_*.sql"))):
    psql("set search_path to prova;\n" + open(f, encoding="utf-8").read())
psql(open(os.path.join(QUI, "2_permessi.sql"), encoding="utf-8").read())
psql(open(os.path.join(QUI, "3_dati.sql"), encoding="utf-8").read())
KPA, KLB = chiave("PA", "Prova PA"), chiave("LB", "Prova LB")
# 2. la funzione
env = dict(os.environ, SUPABASE_DB_URL="postgres://postgres:%s@%s:5432/%s" % (os.environ.get("PGPASSWORD", ""), os.environ.get("PGHOST", "localhost"), DB))
srv = subprocess.Popen(["deno", "run", "--allow-net", "--allow-env", "--allow-read", FUN], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)   # Deno.serve: porta 8000
try:
    for _ in range(60):
        try: urllib.request.urlopen(URL, timeout=2); break
        except Exception: time.sleep(0.5)
    with urllib.request.urlopen(URL, timeout=10) as r: g = json.loads(r.read())
    chk("1 GET: elenco delle 16 operazioni", g.get("ok") and len(g["operazioni"]) == 16)
    st, r = post({"op": "chi_sono"}, "crm_" + "0" * 64)
    chk("2 chiave sconosciuta: rifiutata", st == 400 and not r["ok"] and "non valida" in r["errore"])
    r = api(KLB, "chi_sono"); chk("3 chi_sono con la chiave di LB", r["ok"] and r["risultato"]["sigla"] == "LB")
    r = api(KLB, "deal", codice="DL-000001"); chk("4 LB (a supporto) vede DL-000001", r["ok"] and r["risultato"]["codice"] == "DL-000001")
    r = api(KLB, "deal", codice="DL-000002"); chk("5 LB non vede DL-000002 (di CM)", not r["ok"])
    r = api(KLB, "crea_azione", deal="DL-000001", tipo="Email", quando="2026-12-01 10:00", oggetto="x")
    chk("6 LB a supporto non scrive sul deal: messaggio chiaro", not r["ok"] and "Non hai il permesso" in r["errore"])
    r = api(KPA, "crea_azione", deal="DL-000001", tipo="email", quando="2026-12-01 10:00", oggetto="Invito prova", descrizione="Mandato")
    chk("7 PA: azione nel passato = completata", r["ok"] and r["risultato"]["stato"] == "completata"); ac1 = r["risultato"]["codice"]
    r = api(KPA, "crea_azione", deal="DL-000001", tipo="email", quando="2099-01-04", gestisce=ac1)
    chk("8 PA: azione nel futuro = da fare, legata alla precedente", r["ok"] and r["risultato"]["stato"] == "da fare"); ac2 = r["risultato"]["codice"]
    chk("9 contatto principale del deal e legame nel database", psql("set search_path to prova; select count(*) from azione_contatto ac join azione a on a.id = ac.azione_id where a.codice = '%s'" % ac1) == "1"
        and psql("set search_path to prova; select count(*) from azione_collegamento k join azione a on a.id = k.azione_id where a.codice = '%s'" % ac2) == "1")
    r = api(KPA, "completa_azione", codice=ac2, quando="2026-12-20"); chk("10 completa_azione", r["ok"] and r["risultato"]["stato"] == "completata")
    r = api(KPA, "crea_contatto", nome="Mario", cognome="Rossi", email="MARIO@rossivini.it"); chk("11 contatto con email già nota: nessun doppione", r["ok"] and r["risultato"].get("esiste") and r["risultato"]["codice"] == "CT-000001")
    r = api(KPA, "crea_azienda", nome="Altro nome", domini="rossivini.it"); chk("12 azienda con dominio già noto: nessun doppione", r["ok"] and r["risultato"].get("esiste"))
    r = api(KPA, "crea_azienda", nome="Nuova Prova Srl", domini="nuovaprova.it", citta="Piacenza"); chk("13 crea_azienda", r["ok"] and r["risultato"]["codice"].startswith("AZ-")); az = r["risultato"]["codice"]
    r = api(KPA, "crea_contatto", nome="Anna", cognome="Verdi", azienda=az, email="anna@nuovaprova.it"); chk("14 crea_contatto collegato all'azienda", r["ok"]); ct = r["risultato"]["codice"]
    r = api(KPA, "crea_deal", titolo="Nuova Prova · Cavallerizza", pipeline="PIACENZA", azienda=az, contatto=ct); chk("15 crea_deal in Prospect", r["ok"] and r["risultato"]["stato"] == "Prospect"); dl = r["risultato"]["codice"]
    r = api(KPA, "aggiungi_recapito", scheda=ct, tipo="cellulare", valore="+39 333 0000000"); chk("16 aggiungi_recapito", r["ok"])
    r = api(KPA, "cerca", testo="nuovaprova"); chk("17 cerca per dominio", r["ok"] and json.dumps(r["risultato"]).count(az) >= 1)
    r = api(KPA, "agenda", da="2026-01-01", a="2099-12-31", stato="tutte"); chk("18 agenda", r["ok"])
    pa = psql("set search_path to prova; select id from utente where sigla = 'PA'")
    chk("19 registro: le scritture risultano di PA", psql("set search_path to prova; select count(*) from registro where tabella = 'deal' and operazione = 'crea' and utente_id = %s" % pa) != "0")
    # MCP
    st, r = post({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}}, KPA, "/mcp?schema=prova")
    chk("20 MCP initialize", st == 200 and r["result"]["serverInfo"]["name"] == "crm-citiculture")
    st, r = post({"jsonrpc": "2.0", "method": "notifications/initialized"}, KPA, "/mcp?schema=prova"); chk("21 MCP notifica: 202 senza corpo", st == 202)
    st, r = post({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, KPA, "/mcp?schema=prova")
    chk("22 MCP tools/list: 16 strumenti, sola lettura segnata", len(r["result"]["tools"]) == 16 and [t for t in r["result"]["tools"] if t["name"] == "cerca"][0]["annotations"]["readOnlyHint"])
    st, r = post({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "deal", "arguments": {"codice": dl}}}, KPA, "/mcp?schema=prova")
    chk("23 MCP tools/call", not r["result"]["isError"] and dl in r["result"]["content"][0]["text"])
    st, r = post({"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "deal", "arguments": {"codice": "DL-999999"}}}, KPA, "/mcp?schema=prova")
    chk("24 MCP errore come isError", r["result"]["isError"])
    # chiavi: solo il superamministratore
    out, err = come("LB", "select crm_api_chiave_nuova('mia', (select id from utenza where persona_id = (select id from utente where sigla = 'LB')))")
    chk("29 LB non può crearsi una chiave", "solo il superamministratore" in err)
    out, _ = come("LB", "select crm_api_chiavi()"); chk("30 LB non vede le chiavi", json.loads(out)["chiavi"] == [])
    out, _ = come("PA", "select crm_api_chiavi()"); j = json.loads(out); chk("31 PA vede tutte le chiavi e le utenze", len(j["chiavi"]) == 2 and len(j["utenze"]) == 3)
    # stato del deal ed eliminazione
    r = api(KPA, "cambia_stato", deal=dl, stato="Perso"); chk("32 chiudere senza motivo: rifiutato", not r["ok"] and "motivo" in r["errore"])
    r = api(KPA, "cambia_stato", deal=dl, stato="Vinto", motivo="Firmato"); chk("33 vinto senza cifra: rifiutato", not r["ok"] and "cifra" in r["errore"])
    r = api(KPA, "cambia_stato", deal=dl, stato="Perso", motivo="Non interessati"); chk("34 Perso con motivo", r["ok"] and r["risultato"]["stato"] == "Perso")
    chk("35 nel database: motivo e stato di prima", psql("set search_path to prova; select d.chiusura_motivo || '|' || s.nome from deal d join pipeline_stato s on s.id = d.stato_prima_chiusura_id where d.codice = '%s'" % dl) == "Non interessati|Prospect")
    r = api(KPA, "cambia_stato", deal=dl, stato="Prospect"); chk("36 riaprire senza motivo: rifiutato", not r["ok"])
    r = api(KPA, "cambia_stato", deal=dl, stato="Attivati", motivo="Ci hanno richiamato"); chk("37 riaperto con motivo, «Revisione» nello storico", r["ok"]
        and psql("set search_path to prova; select count(*) from azione a join deal d on d.id = a.deal_id where d.codice = '%s' and a.tipo = 'forz'" % dl) == "1"
        and psql("set search_path to prova; select coalesce(chiusura_motivo, 'vuoto') from deal where codice = '%s'" % dl) == "vuoto")
    r = api(KPA, "cambia_stato", deal=dl, stato="Vinto", motivo="Firmato", importo=1200); chk("38 Vinto con cifra", r["ok"])
    r = api(KPA, "elimina", codice=ac1); chk("39 eliminare senza motivo: rifiutato", not r["ok"])
    r = api(KPA, "elimina", codice=ac1, motivo="Doppione"); chk("40 azione nel cestino", r["ok"] and psql("set search_path to prova; select eliminata_motivo from azione where codice = '%s'" % ac1) == "Doppione")
    r = api(KLB, "elimina", codice="DL-000001", motivo="prova"); chk("41 LB a supporto non elimina il deal", not r["ok"] and "permesso" in r["errore"].lower())
    r = api(KPA, "elimina", codice=dl, motivo="Prova finita"); chk("42 deal nel cestino", r["ok"] and psql("set search_path to prova; select eliminato_motivo from deal where codice = '%s'" % dl) == "Prova finita")
    r = api(KPA, "deal", codice=dl); chk("43 il deal eliminato non si legge più", not r["ok"])
    # permessi e tetto
    psql("set search_path to prova; update utenza set d7_api = false where persona_id = (select id from utente where sigla = 'LB')")
    r = api(KLB, "chi_sono"); chk("25 D7 spento: la chiave di LB non entra più", not r["ok"] and "D7" in r["errore"])
    psql("set search_path to prova; update api_chiave set giorno = (now() at time zone 'Europe/Rome')::date, chiamate_giorno = 2000 where nome = 'Prova PA'")
    r = api(KPA, "chi_sono"); chk("26 tetto giornaliero raggiunto", not r["ok"] and "tetto" in r["errore"])
    psql("set search_path to prova; update api_chiave set chiamate_giorno = 0, revocata_il = now() where nome = 'Prova PA'")
    r = api(KPA, "chi_sono"); chk("27 chiave revocata", not r["ok"] and "revocata" in r["errore"])
    chk("28 la pagina non può chiamare crm_api_accesso", psql("select has_function_privilege('authenticated', 'prova.crm_api_accesso(text)', 'execute')") == "f")
finally:
    srv.terminate(); srv.wait(10)
F = [n for n, v in OK if not v]
for n, v in OK: print(("OK  " if v else "NO  ") + n)
print("FALLITI:", F)
sys.exit(1 if F else 0)
