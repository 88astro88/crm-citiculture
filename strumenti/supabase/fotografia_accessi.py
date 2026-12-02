# Fotografia degli accessi (2/12/2026, voce 64): per ogni utente con accesso, cosa vede e cosa modifica, con le regole vere del database.
# Serve a confrontare PRIMA e DOPO le migrazioni del modello nuovo: le differenze le approva Paolo.
# Non cambia nulla: tutto in una transazione annullata alla fine.
# Uso: py -3 fotografia_accessi.py --schema collaudo --nome prima      → import/foto_accessi_collaudo_prima.json (+ riassunto a video)
#      py -3 fotografia_accessi.py --confronta prima dopo [--schema collaudo]   → elenco delle differenze
import os, sys, json, re
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "collaudo"
if not re.match(r"^[a-z_]+$", SCHEMA) or SCHEMA == "public": raise SystemExit("Schema non valido (public non si usa qui)")
def file_foto(nome): return os.path.join(QUI, "import", "foto_accessi_%s_%s.json" % (SCHEMA, nome))


def scatta(nome):
    c = collega(timeout=300)
    c.run("set search_path to " + SCHEMA)
    c.run("begin")
    # gli utenti con accesso: nel modello di oggi le righe di «utente» con auth_id; nel nuovo la tabella «utenza» (se c'è)
    nuova = c.run("select to_regclass('utenza') is not null")[0][0]
    if nuova:
        chi = c.run("select p.sigla, z.auth_id::text from utenza z join utente p on p.id = z.persona_id where z.auth_id is not null and z.attivo order by p.sigla")
    else:
        chi = c.run("select sigla, auth_id::text from utente where auth_id is not null and attivo order by sigla")
    foto = {}
    for sigla, auth in chi:
        c.run("savepoint f")
        c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": auth, "role": "authenticated"}))
        vede = sorted(r[0] for r in c.run("select codice from deal where eliminato_il is null"))
        try:
            c.run("savepoint m")
            mod = sorted(r[0] for r in c.run("update deal set titolo = titolo where eliminato_il is null returning codice"))
            c.run("rollback to savepoint m")
        except Exception as e:
            c.run("rollback to savepoint m"); mod = ["ERRORE: " + str(e)[:200]]
        pip = sorted(r[0] for r in c.run("select nome from pipeline"))
        n_ct = c.run("select count(*) from contatto where eliminato_il is null")[0][0]
        n_az = c.run("select count(*) from azienda where eliminato_il is null")[0][0]
        n_ac = c.run("select count(*) from azione")[0][0]
        c.run("rollback to savepoint f"); c.run("reset role")
        foto[sigla] = {"deal_visti": vede, "deal_modificabili": mod, "pipeline": pip, "contatti": n_ct, "aziende": n_az, "azioni": n_ac}
    c.run("rollback"); c.close()
    os.makedirs(os.path.join(QUI, "import"), exist_ok=True)
    json.dump(foto, open(file_foto(nome), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Fotografia «%s» dello schema %s:" % (nome, SCHEMA))
    for s, f in foto.items():
        print("  %-3s deal visti %4d · modificabili %4d · pipeline %d (%s) · contatti %d · aziende %d · azioni %d"
              % (s, len(f["deal_visti"]), len(f["deal_modificabili"]), len(f["pipeline"]), ", ".join(f["pipeline"]), f["contatti"], f["aziende"], f["azioni"]))


def confronta(a, b):
    A = json.load(open(file_foto(a), encoding="utf-8")); B = json.load(open(file_foto(b), encoding="utf-8"))
    print("Differenze tra «%s» e «%s» (schema %s):" % (a, b, SCHEMA))
    for s in sorted(set(A) | set(B)):
        x, y = A.get(s), B.get(s)
        if x is None or y is None: print("  %s: %s" % (s, "compare solo dopo" if x is None else "non c'è più")); continue
        for k in ("deal_visti", "deal_modificabili", "pipeline"):
            meno = sorted(set(x[k]) - set(y[k])); piu = sorted(set(y[k]) - set(x[k]))
            if meno or piu:
                print("  %s %s: %d → %d   tolti %d %s   aggiunti %d %s" % (s, k, len(x[k]), len(y[k]), len(meno), meno[:15], len(piu), piu[:15]))
        for k in ("contatti", "aziende", "azioni"):
            if x[k] != y[k]: print("  %s %s: %d → %d" % (s, k, x[k], y[k]))


try:
    if "--confronta" in sys.argv:
        i = sys.argv.index("--confronta"); confronta(sys.argv[i + 1], sys.argv[i + 2])
    else:
        scatta(sys.argv[sys.argv.index("--nome") + 1] if "--nome" in sys.argv else "prima")
except Exception as e:
    print("ERRORE: " + nascondi(str(e))); sys.exit(1)
