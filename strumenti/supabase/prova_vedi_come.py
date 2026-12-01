# Prova di «Vedi come» (migrazione 012, 1/12/2026). Dentro una transazione annullata alla fine: non cambia nulla.
# Per ogni persona attiva confronta, tabella per tabella, quello che legge entrando lei con quello che legge il superadmin «vedendo come» lei.
# Controlla anche: scritture rifiutate con l'intestazione; un utente non superadmin che manda l'intestazione viene respinto.
# Uso: py -3 prova_vedi_come.py [--schema prova]
import sys, json, uuid
from db import collega, nascondi

SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "public"
TAB = ["pipeline", "pipeline_stato", "deal", "deal_collaboratore", "deal_azienda", "deal_contatto", "deal_etichetta", "azione", "azione_collegamento",
       "azienda", "contatto", "azienda_contatto", "recapito", "utente", "registro"]
esito, sbagli = [], 0
c = collega(timeout=120)
try:
    c.run("set search_path to " + SCHEMA); c.run("begin")
    AUTH = {}
    for i, s in c.run("select id, sigla from utente"):
        AUTH[s] = str(uuid.uuid4()); c.run("update utente set auth_id = cast(:a as uuid) where id = :i", a=AUTH[s], i=i)
    sup = c.run("select sigla from utente where ruolo = 'superadmin' and attivo order by id limit 1")[0][0]
    persone = c.run("select sigla, codice, ruolo from utente where attivo order by id")

    def come(sigla, vedi=None):
        c.run("savepoint q"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": AUTH[sigla], "role": "authenticated", "email": "x@x"}))
        c.run("select set_config('request.headers', :h, true)", h=json.dumps({"x-crm-vedi-come": vedi} if vedi else {}))

    def fine(): c.run("rollback to savepoint q"); c.run("reset role")

    def conta(sigla, vedi=None):
        come(sigla, vedi)
        try: return {t: c.run("select count(*) from " + t)[0][0] for t in TAB}
        finally: fine()

    for sig, cod, ruolo in persone:
        vero, finto = conta(sig), conta(sup, cod)
        diff = {t: (vero[t], finto[t]) for t in TAB if vero[t] != finto[t]}
        if diff: sbagli += 1
        esito.append("%s %s: %s" % (sig, "UGUALE" if not diff else "DIVERSO", "deal %d, pipeline %d, azioni %d, aziende %d" % (vero["deal"], vero["pipeline"], vero["azione"], vero["azienda"]) if not diff else diff))

    # scritture rifiutate in «Vedi come» (anche il superadmin che vede come sé stesso)
    for t, sql in (("deal", "update deal set titolo = titolo"), ("azienda", "update azienda set nome = nome"), ("pipeline", "update pipeline set nome = nome")):
        come(sup, c.run("select codice from utente where sigla = :s", s=sup)[0][0])
        try: c.run(sql); esito.append("SCRITTURA su %s: ACCETTATA (sbagliato)" % t); sbagli += 1
        except Exception as e: esito.append("scrittura su %s rifiutata: %s" % (t, (e.args[0].get("M") if e.args and isinstance(e.args[0], dict) else str(e))[:80]))
        finally: fine()

    # un utente non superadmin non può usare l'intestazione
    altro = [p for p in persone if p[2] != "superadmin"]
    if altro:
        come(altro[0][0], persone[0][1])
        try: c.run("select count(*) from deal"); esito.append("%s con l'intestazione: ACCETTATO (sbagliato)" % altro[0][0]); sbagli += 1
        except Exception as e: esito.append("%s con l'intestazione: respinto (%s)" % (altro[0][0], (e.args[0].get("M") if e.args and isinstance(e.args[0], dict) else str(e))[:70]))
        finally: fine()
except Exception as e:
    esito.append("ERRORE: " + nascondi(e)); sbagli += 1
finally:
    try: c.run("rollback")
    except Exception: pass
print("\n".join(esito)); print("ESITO:", "OK" if not sbagli else "%d problemi" % sbagli)
sys.exit(1 if sbagli else 0)
