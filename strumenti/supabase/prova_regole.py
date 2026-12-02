# Prova delle regole riga per riga (RLS), SOLO sullo schema «prova" (30/11/2026).
# Per ogni utente si entra nel database «come lui» (ruolo authenticated + identità di Auth finta) e si confronta ciò che vede
# con la regola vede() di utenti.js, rifatta qui riga per riga. Tutto in una transazione che alla fine si ANNULLA.
# Uso: py -3 prova_regole.py      Esito in esito_prova_regole.txt
# 2/12/2026 (voce 64): prova del MODELLO DI PRIMA degli accessi. Su uno schema con il modello nuovo (migrazioni 013-015) non si applica
# e si ferma subito: lì valgono prova_modello_accessi.py (database) e prova_accessi_pagina.py (pagina).
import os, sys, json, uuid, datetime
from db import collega, nascondi, dai_accesso

QUI = os.path.dirname(os.path.abspath(__file__))
ESITO = os.path.join(QUI, "esito_prova_regole.txt")
righe = ["Prova delle regole di lettura, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
errori = []


def fine():
    righe.append(""); righe.append("ESITO: " + ("OK" if not errori else "ROSSO, %d errori" % len(errori)))
    righe.extend("  " + e for e in errori[:40])
    t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t); sys.exit(0 if not errori else 1)


def controlla(nome, atteso, trovato):
    ok = atteso == trovato
    righe.append("  %-4s %-48s atteso %-6s trovato %s" % ("ok" if ok else "NO", nome, atteso, trovato))
    if not ok: errori.append(nome + ": atteso " + str(atteso) + ", trovato " + str(trovato))


SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"   # 2/12 (voce 64): anche «collaudo»
c = collega(); c.run("set search_path to " + SCHEMA); c.run("begin")
if c.run("select to_regclass('utenza') is not null")[0][0]: print("NON SI APPLICA: lo schema " + SCHEMA + " ha il modello nuovo degli accessi (013-015). Vedi prova_modello_accessi.py."); c.run("rollback"); sys.exit(0)
try:
    U = {r[0]: {"id": r[0], "codice": r[1], "ruolo": r[2], "attivo": r[3]} for r in c.run("select id, codice, ruolo, attivo from utente")}
    perc = {u["codice"]: u for u in U.values()}
    # scenario di prova: identità di Auth finte; LB vede i deal di AC; MF vede i «Non assegnati»; AC è collaboratore di un deal non suo
    for u in U.values():
        u["auth"] = str(uuid.uuid4()); dai_accesso(c, u["auth"], u["id"])
    c.run("insert into utente_visibilita values (:a, :b)", a=perc["U-LB"]["id"], b=perc["U-AC"]["id"])
    c.run("update utente set vede_non_assegnati = true where codice = 'U-MF'"); perc["U-MF"]["nonAss"] = True
    d0 = c.run("select id from deal where responsabile_id <> :ac and not exists (select 1 from deal_collaboratore where deal_id = deal.id) limit 1", ac=perc["U-AC"]["id"])[0][0]
    c.run("insert into deal_collaboratore values (:d, :u)", d=d0, u=perc["U-AC"]["id"])
    vis = {}
    for a, b in c.run("select utente_id, responsabile_id from utente_visibilita"): vis.setdefault(a, set()).add(b)
    deal = c.run("select d.id, d.responsabile_id, d.creato_da, p.speciale, d.creato_il > now() - interval '10 minutes' from deal d join pipeline p on p.id = d.pipeline_id")
    coll = {}
    for d, u in c.run("select deal_id, utente_id from deal_collaboratore"): coll.setdefault(d, set()).add(u)
    attivi = {u["id"] for u in U.values() if u["attivo"]}
    az_per_deal = {}
    for i, d in c.run("select id, deal_id from azione"): az_per_deal.setdefault(d, []).append(i)
    n_az, n_ct = c.run("select (select count(*) from azienda), (select count(*) from contatto)")[0]

    def vede(u, d):   # vede() di utenti.js, rifatta qui
        did, resp, creato_da, speciale, appena = d
        if u["ruolo"] == "superadmin": return True
        if resp == u["id"] or creato_da == u["id"] or u["id"] in coll.get(did, ()): return True
        if resp in vis.get(u["id"], ()): return True
        if coll.get(did, set()) & vis.get(u["id"], set()): return True   # 011: una persona che controlla è a supporto
        return bool(u.get("nonAss")) and (speciale or resp is None or resp not in attivi)

    def modifica(u, d):   # 011: responsabile (o chi controlla il responsabile) modifica; a supporto vede soltanto
        did, resp, creato_da, speciale, appena = d
        if u["ruolo"] == "superadmin": return True
        if resp == u["id"] or resp in vis.get(u["id"], ()): return True
        if creato_da == u["id"] and (resp is None or appena): return True
        return bool(u.get("nonAss")) and (speciale or resp is None or resp not in attivi)

    def come(u):
        c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": u["auth"] if u else str(uuid.uuid4()), "role": "authenticated", "email": "x@x"}))

    for cod in sorted(perc):
        u = perc[cod]; attesi = {d[0] for d in deal if vede(u, d)}
        righe.append(cod + " (" + u["ruolo"] + ")")
        come(u)
        trovati = {r[0] for r in c.run("select id from deal")}
        controlla("deal visibili (stessi id di vede())", len(attesi), len(trovati) if trovati == attesi else "diversi: " + str(len(trovati)))
        controlla("azioni visibili = azioni dei suoi deal", sum(len(az_per_deal.get(d, [])) for d in attesi), c.run("select count(*) from azione")[0][0])
        controlla("aziende (tutte)", n_az, c.run("select count(*) from azienda")[0][0])
        controlla("contatti (tutti)", n_ct, c.run("select count(*) from contatto")[0][0])
        controlla("registro leggibile (c'è almeno una riga)", u["ruolo"] == "superadmin", c.run("select count(*) from registro")[0][0] > 0)
        controlla("crm_io() = il suo id", u["id"], c.run("select crm_io()")[0][0])
        altri = c.run("select coalesce(sum(n), 0) from crm_deal_altri() where tipo = 'azienda'")[0][0]
        c.run("reset role")
        nasc = {d[0] for d in deal if not vede(u, d)}
        n_altri = sum(1 for (da,) in c.run("select deal_id from deal_azienda") if da in nasc)
        controlla("deal di altri (solo il numero) per azienda", n_altri, int(altri))
        come(u)
        try:
            c.run("savepoint s"); n = c.run("update deal set titolo = titolo where true returning id"); c.run("release savepoint s")
            controlla("scrittura diretta solo sui deal che può modificare (011: a supporto no)", len({d[0] for d in deal if modifica(u, d)}), len(n))
        except Exception as e:
            c.run("rollback to savepoint s"); controlla("scrittura rifiutata", "rifiutata", "rifiutata")
        c.run("reset role")
    righe.append("Sconosciuto (account di Auth senza utente)")
    come(None)
    controlla("deal visibili", 0, c.run("select count(*) from deal")[0][0])
    controlla("contatti visibili", 0, c.run("select count(*) from contatto")[0][0])
    controlla("utenti visibili", 0, c.run("select count(*) from utente")[0][0])
    c.run("reset role")
    righe.append("Senza accesso (anon)")
    c.run("set local role anon")
    for t in ("deal", "azione", "utente", "registro"):
        try:
            c.run("savepoint s"); n = c.run("select count(*) from " + t)[0][0]; c.run("release savepoint s"); controlla(t + " leggibili", 0, n)
        except Exception:
            c.run("rollback to savepoint s"); controlla(t + " leggibili", "rifiutato", "rifiutato")
    c.run("reset role")
except Exception as e:
    errori.append("ERRORE: " + type(e).__name__ + ": " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
    righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era.")
fine()
