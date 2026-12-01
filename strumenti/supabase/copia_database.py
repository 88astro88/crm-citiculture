# Copia completa di uno schema del database in un file JSON (1/12/2026), prima di operazioni che sostituiscono i dati.
# Scrive import/copia_<schema>_<aaaa-mm-gg_hhmm>.json (dati personali: resta fuori da git, come tutto import/*.json).
# Uso: py -3 copia_database.py [--schema prova]
import os, sys, json, datetime, decimal
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
if not SCHEMA.replace("_", "").isalpha() or not SCHEMA.islower(): raise SystemExit("Nome di schema non valido")


def js(x):
    if isinstance(x, (datetime.datetime, datetime.date, datetime.time)): return x.isoformat()
    if isinstance(x, decimal.Decimal): return str(x)
    return str(x)


try:
    c = collega(timeout=180)
    c.run("begin transaction isolation level repeatable read read only")   # una fotografia coerente di tutte le tabelle
    tab = [t for (t,) in c.run("select table_name from information_schema.tables where table_schema = :s and table_type = 'BASE TABLE' order by 1", s=SCHEMA)]
    out = {"schema": SCHEMA, "copiato_il": datetime.datetime.now().isoformat(timespec="seconds"), "tabelle": {}}
    for t in tab:
        col = [n for (n,) in c.run("select column_name from information_schema.columns where table_schema = :s and table_name = :t order by ordinal_position", s=SCHEMA, t=t)]
        rows = c.run('select * from "%s"."%s"' % (SCHEMA, t))
        out["tabelle"][t] = {"colonne": col, "righe": rows}
    c.run("rollback"); c.close()
    os.makedirs(os.path.join(QUI, "import"), exist_ok=True)
    f = os.path.join(QUI, "import", "copia_%s_%s.json" % (SCHEMA, datetime.datetime.now().strftime("%Y-%m-%d_%H%M")))
    json.dump(out, open(f, "w", encoding="utf-8"), ensure_ascii=False, default=js)
    print("Copia fatta:", f)
    print(", ".join("%s %d" % (t, len(v["righe"])) for t, v in out["tabelle"].items()))
except Exception as e:
    print("ERRORE:", nascondi(e)); sys.exit(1)
