# Copia i dati di public nello schema «collaudo» (2/12/2026, voce 64: nuovo modello di accessi).
# Lo schema collaudo serve a provare le migrazioni del modello nuovo (013 e seguenti) sui dati veri, senza toccare public
# e senza cambiare lo schema «prova», su cui contano le prove di sempre.
# Prima: py -3 applica_migrazioni.py --schema collaudo   (crea lo schema con le stesse migrazioni di public)
# Poi:   py -3 copia_in_collaudo.py                       (svuota collaudo e ci copia i dati di public; public la LEGGE soltanto)
# Tutto in una transazione: alla fine confronta i conti tabella per tabella; se non tornano, annulla.
import os, sys, datetime
from db import collega, nascondi

QUI = os.path.dirname(os.path.abspath(__file__))
DEST = "collaudo"
SORG = "prova" if "--da-prova" in sys.argv else "public"   # 2/12: --da-prova copia i dati di prova (per le prove vecchie, scritte su quei dati)
ESITO = os.path.join(QUI, "esito_copia_in_collaudo.txt")
righe = ["Copia di " + SORG + " in " + DEST + " - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]


def fine(cod):
    open(ESITO, "w", encoding="utf-8").write(nascondi("\n".join(righe)) + "\n"); print(nascondi("\n".join(righe))); sys.exit(cod)


try:
    c = collega(timeout=300)
    fatte_p = [r[0] for r in c.run("select numero from %s.schema_migrazione order by 1" % SORG)]
    fatte_d = [r[0] for r in c.run("select numero from %s.schema_migrazione order by 1" % DEST)]
    if fatte_p != fatte_d:
        righe.append("ERRORE: le migrazioni non coincidono (%s %s, %s %s): prima applica_migrazioni.py --schema %s" % (SORG, fatte_p, DEST, fatte_d, DEST)); fine(1)
    tab = [t for (t,) in c.run("select tablename from pg_tables where schemaname = :s and tablename <> 'schema_migrazione' order by 1", s=SORG)]
    c.run("begin")
    c.run("set local session_replication_role = replica")   # niente trigger né controlli dei legami durante la copia: i dati vengono già coerenti da public
    c.run("select set_config('crm.registro', 'no', true)")
    c.run("truncate %s restart identity cascade" % ", ".join('%s."%s"' % (DEST, t) for t in tab))
    for t in tab:
        col = [n for (n,) in c.run("select column_name from information_schema.columns where table_schema = :s and table_name = :t and is_generated = 'NEVER' order by ordinal_position", s=SORG, t=t)]
        lista = ", ".join('"%s"' % x for x in col)
        ident = c.run("select count(*) from information_schema.columns where table_schema = :s and table_name = :t and is_identity = 'YES' and identity_generation = 'ALWAYS'", s=DEST, t=t)[0][0]
        c.run('insert into %s."%s" (%s) %s select %s from %s."%s"' % (DEST, t, lista, "overriding system value" if ident else "", lista, SORG, t))
    # contatori: identità e codici leggibili ripartono da dove sono in public
    for (t, col) in c.run("select table_name, column_name from information_schema.columns where table_schema = :s and is_identity = 'YES'", s=DEST):
        c.run("select setval(pg_get_serial_sequence('%s.\"%s\"', '%s'), greatest(coalesce((select max(\"%s\") from %s.\"%s\"), 0), 1))" % (DEST, t, col, col, DEST, t))
    for (s,) in c.run("select sequencename from pg_sequences where schemaname = :s and sequencename like 'crm_seq_%'", s=SORG):
        c.run("select setval('%s.%s', (select last_value from %s.%s))" % (DEST, s, SORG, s))
    diff = []
    for t in tab:
        a = c.run('select count(*) from %s."%s"' % (SORG, t))[0][0]; b = c.run('select count(*) from %s."%s"' % (DEST, t))[0][0]
        righe.append("%-22s %6d" % (t, b) + ("" if a == b else "   DIVERSO da public (%d)" % a))
        if a != b: diff.append(t)
    if diff:
        c.run("rollback"); righe += ["", "ERRORE: conti diversi, annullato: " + ", ".join(diff)]; fine(1)
    c.run("commit")
    righe += ["", "COPIA FATTA: " + DEST + " ha i dati di " + SORG + ". " + SORG + " non è stato modificato."]
    fine(0)
except SystemExit:
    raise
except Exception as e:
    righe.append("ERRORE: " + nascondi(str(e))); fine(1)
