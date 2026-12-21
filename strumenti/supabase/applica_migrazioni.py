# Applica le migrazioni numerate di migrazioni/ al database Supabase (30/11/2026).
# Ognuna in una transazione: o passa tutta o non resta nulla. Quelle già fatte stanno in schema_migrazione e non ripassano.
# Uso:  py -3 applica_migrazioni.py                  schema public (dati veri)
#       py -3 applica_migrazioni.py --schema prova   schema di prova (decisione di Paolo del 30/11)
#       … --elenco                                    dice solo cosa è fatto e cosa manca
#       … --fino N                                    si ferma alla migrazione N compresa (2/12: per lo schema collaudo)
import os, sys, re, glob, datetime
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
if not re.match(r"^[a-z_]+$", SCHEMA): raise SystemExit("Nome di schema non valido")
ESITO = os.path.join(QUI, "esito_migrazioni" + ("" if SCHEMA == "public" else "_" + SCHEMA) + ".txt")
righe = ["Migrazioni, schema " + SCHEMA + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]

# Ogni funzione dello schema cerca le tabelle solo nel suo schema (poi public): così le stesse funzioni valgono in public e in prova
FISSA_FUNZIONI = """do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = current_schema() loop
    execute format('alter function %s set search_path = %I, public', f.sig, current_schema());
  end loop; end $$;"""


def fine(codice=0):
    t = nascondi("\n".join(righe))
    open(ESITO, "w", encoding="utf-8").write(t + "\n")
    print(t)
    sys.exit(codice)


try:
    c = collega()
    if SCHEMA != "public":
        c.run("create schema if not exists " + SCHEMA)
    c.run("set search_path to " + SCHEMA)
    c.run("create table if not exists schema_migrazione (numero integer primary key, nome text not null, applicata_il timestamptz not null default now())")
    fatte = {r[0] for r in c.run("select numero from schema_migrazione")}
    files = sorted(glob.glob(os.path.join(QUI, "migrazioni", "[0-9][0-9][0-9]_*.sql")))
    for f in files:
        nome = os.path.basename(f); n = int(nome[:3])
        if "--fino" in sys.argv and n > int(sys.argv[sys.argv.index("--fino") + 1]):
            righe.append("non ora    " + nome); continue
        if n in fatte:
            righe.append("già fatta  " + nome); continue
        if "--elenco" in sys.argv:
            righe.append("DA FARE    " + nome); continue
        sql = open(f, encoding="utf-8").read()
        try:
            c.execute_simple("begin;\n" + sql + "\n;insert into schema_migrazione (numero, nome) values (" + str(n) + ", '" + nome.replace("'", "''") + "');\ncommit;")
            righe.append("APPLICATA  " + nome)
        except Exception as e:
            try: c.run("rollback")
            except Exception: pass
            righe.append("ERRORE in " + nome + ": " + str(e)); righe.append("Nessuna modifica di questa migrazione è rimasta."); fine(1)
    if "--elenco" not in sys.argv:
        c.execute_simple(FISSA_FUNZIONI)
        if SCHEMA != "public":   # in public i permessi di base li dà Supabase; in uno schema nuovo vanno dati (RLS resta il filtro)
            c.execute_simple("grant usage on schema {s} to authenticated; grant select, insert, update, delete on all tables in schema {s} to authenticated; "
                             "grant usage, select on all sequences in schema {s} to authenticated; grant execute on all functions in schema {s} to authenticated;".format(s=SCHEMA))
        # funzioni che chiama SOLO la funzione dei server (chiave di servizio), mai la pagina
        c.execute_simple("do $$ begin if to_regprocedure('crm_accesso_impostato(text, uuid, uuid, boolean)') is not null then "
                         "revoke execute on function crm_accesso_impostato(text, uuid, uuid, boolean) from public, anon, authenticated; "
                         "grant execute on function crm_accesso_impostato(text, uuid, uuid, boolean) to service_role; end if; end $$;")
        c.execute_simple("do $$ begin if to_regprocedure('crm_api_accesso(text)') is not null then "   # 21/12 (029): la chiama solo crm-api
                         "revoke execute on function crm_api_accesso(text) from public, anon, authenticated; end if; end $$;")
    tab = c.run("select tablename, rowsecurity from pg_tables where schemaname = :s order by 1", s=SCHEMA)
    righe += ["", "Tabelle nello schema " + SCHEMA + ": " + str(len(tab)),
              "Senza protezione RLS: " + (", ".join(t[0] for t in tab if not t[1]) or "nessuna")]
    c.close()
except SystemExit:
    raise
except Exception as e:
    righe.append("ERRORE: " + type(e).__name__ + ": " + str(e)); fine(1)
fine(0)
