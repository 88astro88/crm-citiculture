# Prova delle regole di SCRITTURA (crm_salva e regole riga per riga), solo sullo schema «prova» (30/11/2026).
# Ogni caso: si entra «come» un utente (identità finta), si chiama crm_salva come farebbe la pagina, si guarda se passa o è rifiutato.
# Tutto in una transazione annullata alla fine. Uso: py -3 prova_scritture.py   Esito in esito_prova_scritture.txt
import os, sys, json, uuid, datetime
from db import collega, nascondi, dai_accesso

QUI = os.path.dirname(os.path.abspath(__file__))
ESITO = os.path.join(QUI, "esito_prova_scritture.txt")
righe = ["Prova delle regole di scrittura, schema prova - " + datetime.datetime.now().strftime("%d/%m/%Y %H:%M:%S"), ""]
errori = []
SCHEMA = sys.argv[sys.argv.index("--schema") + 1] if "--schema" in sys.argv else "prova"   # 2/12 (voce 64): anche «collaudo»
c = collega(); c.run("set search_path to " + SCHEMA); c.run("begin")
U = {s: {"id": i, "auth": str(uuid.uuid4())} for i, s in c.run("select id, sigla from utente")}
for s, u in U.items(): dai_accesso(c, u["auth"], u["id"])
# 2/12 (voce 64): col modello nuovo (013-015) LB ha un'utenza col preset Utente: crea deal solo nelle pipeline che vede (A4 «visibili»)
# e modifica solo i contatti propri (C2 «proprie»). Valori di partenza ancora da confermare con Paolo (voce 64).
NUOVO = c.run("select to_regclass('utenza') is not null")[0][0]


def salva(sigla, ops):
    """crm_salva come la chiamerebbe la pagina di quell'utente: (True, risultato) oppure (False, messaggio)"""
    c.run("savepoint s"); c.run("set local role authenticated")
    c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": U[sigla]["auth"], "role": "authenticated"}))
    try:
        r = c.run("select crm_salva(cast(:j as jsonb))", j=json.dumps(ops))[0][0]; c.run("release savepoint s"); c.run("reset role"); return True, r
    except Exception as e:
        c.run("rollback to savepoint s"); c.run("reset role")
        m = e.args[0] if e.args else e; m = m.get("M", str(m)) if isinstance(m, dict) else str(m); return False, m


def caso(nome, atteso, esito):
    ok = esito[0] == atteso
    righe.append("  %-4s %-70s %s" % ("ok" if ok else "NO", nome, ("passa" if esito[0] else "rifiutato: " + esito[1][:110])))
    if not ok: errori.append(nome)


def uno(sql, **k): return c.run(sql, **k)[0]


try:
    lb, pa = U["LB"]["id"], U["PA"]["id"]
    d_lb, v_lb = uno("select id, versione from deal where responsabile_id = :u and not exists (select 1 from deal_collaboratore where deal_id = deal.id) limit 1", u=lb)
    d_ac, v_ac = uno("select id, versione from deal where responsabile_id = :u and not exists (select 1 from deal_collaboratore where deal_id = deal.id and utente_id = :l) limit 1", u=U["AC"]["id"], l=lb)
    p_pia = uno("select id from pipeline where nome = 'PIACENZA'")[0]
    st_ap = uno("select id from pipeline_stato where pipeline_id = (select pipeline_id from deal where id = :d) and nome = 'Interessato'", d=d_lb)[0]
    vecchia = uno("select id from azione where creato_il < now() - interval '1 day' and deal_id = :d limit 1", d=d_lb) if c.run("select 1 from azione where creato_il < now() - interval '1 day' and deal_id = :d", d=d_lb) else None
    righe.append("Utente LB (utente)")
    caso("modifica il titolo di un suo deal", True, salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "ver": v_lb, "v": {"titolo": "Prova LB"}}]))
    caso("…e il registro lo firma con LB", True, (uno("select count(*) from registro where tabella = 'deal' and record_id = :r and campo = 'titolo' and utente_id = :u", r=str(d_lb), u=lb)[0] == 1, ""))
    caso("salva su una versione vecchia dello stesso deal (CONFLITTO)", False, salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "ver": v_lb, "v": {"titolo": "Di nuovo"}}]))
    caso("modifica un deal di AC che non vede", False, salva("LB", [{"t": "deal", "op": "upd", "id": d_ac, "ver": v_ac, "v": {"titolo": "Non mio"}}]))
    caso("aggiunge un'azione a un deal che non vede", False, salva("LB", [{"t": "azione", "op": "ins", "tmp": "azione:X", "v": {"tipo": "nota", "quando": "2026-11-30T10:00:00Z", "deal_id": d_ac, "descrizione": "x", "stato": "completata", "origine": "manuale"}}]))
    ok, r = salva("LB", [{"t": "azione", "op": "ins", "tmp": "azione:N1", "v": {"tipo": "nota", "quando": "2026-11-30T09:00:00Z", "deal_id": d_lb, "descrizione": "nota di prova", "stato": "completata", "origine": "manuale", "autore": lb, "creato_il": datetime.datetime.now(datetime.timezone.utc).isoformat()}}])
    caso("aggiunge un'azione a un suo deal (il codice lo dà il database)", True, (ok and str(r["tmp"]["azione:N1"]["codice"]).startswith("AC-"), str(r)))
    if ok: caso("annulla subito l'azione appena creata (cancellazione vera)", True, salva("LB", [{"t": "azione", "op": "del", "id": r["tmp"]["azione:N1"]["id"]}]))
    if vecchia: caso("cancella davvero un'azione vecchia (si elimina solo dal cestino)", False, salva("LB", [{"t": "azione", "op": "del", "id": vecchia[0]}]))
    caso("crea un deal a nome di un altro utente", False, salva("LB", [{"t": "deal", "op": "ins", "tmp": "deal:N", "v": {"titolo": "x", "pipeline_id": p_pia, "stato_id": uno("select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'", p=p_pia)[0], "creato_da": pa}}]))
    ok, r = salva("LB", [{"t": "deal", "op": "ins", "tmp": "deal:N", "v": {"titolo": "Nuovo di LB", "pipeline_id": p_pia, "stato_id": uno("select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'", p=p_pia)[0], "creato_da": lb, "responsabile_id": lb}},
                         {"t": "deal_contatto", "op": "ins", "v": {"deal_id": {"tmp": "deal:N"}, "contatto_id": uno("select min(id) from contatto")[0], "ordine": 0, "principale": True}}])
    caso("crea un suo deal con un contatto, in una chiamata (codice DL- dal database)" + (" [modello nuovo: no, PIACENZA non la vede]" if NUOVO else ""), not NUOVO, (ok and str(r["tmp"]["deal:N"]["codice"]).startswith("DL-"), str(r)))
    caso("rinomina una pipeline (solo il superamministratore)", False, salva("LB", [{"t": "pipeline", "op": "upd", "id": p_pia, "v": {"nome": "PIACENZA 2"}}]))
    caso("si fa superamministratore", False, salva("LB", [{"t": "utente", "op": "upd", "id": lb, "v": {"ruolo": "superadmin"}}]))
    caso("modifica un contatto (contatti e aziende: tutti)" + (" [modello nuovo: no, solo i propri]" if NUOVO else ""), not NUOVO, salva("LB", [{"t": "contatto", "op": "upd", "id": uno("select min(id) from contatto")[0], "v": {"note": "nota di LB"}}]))
    caso("chiude un suo deal come perso SENZA motivo", False, salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "v": {"stato_id": uno("select id from pipeline_stato where pipeline_id = (select pipeline_id from deal where id = :d) and ruolo = 'fail'", d=d_lb)[0]}}]))
    caso("tutto o niente: una modifica buona + una vietata non lasciano nulla", False, salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "v": {"descrizione": "buona"}}, {"t": "pipeline", "op": "upd", "id": p_pia, "v": {"nome": "X"}}]))
    caso("…e la modifica buona infatti non c'è", True, (uno("select coalesce(descrizione, '') from deal where id = :d", d=d_lb)[0] != "buona", ""))
    rev = c.run("select id from azione where tipo = 'forz' limit 1")
    if rev: caso("modifica una Revisione", False, salva("PA", [{"t": "azione", "op": "upd", "id": rev[0][0], "v": {"descrizione": "x"}}]))
    # 30/11 (AW): ripristini del cestino, solo a chi vede il deal
    ok1, r1 = salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "v": {"eliminato_il": "2026-11-30T10:00:00Z", "eliminato_da": lb, "eliminato_motivo": "prova AW"}}])
    ok2, r2 = salva("LB", [{"t": "deal", "op": "upd", "id": d_lb, "v": {"eliminato_il": None, "eliminato_da": None, "eliminato_motivo": None}}])
    def ripristini(sig):
        c.run("savepoint r"); c.run("set local role authenticated")
        c.run("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": U[sig]["auth"], "role": "authenticated"}))
        x = c.run("select motivo, eliminato_da, ripristinato_da from crm_cestino_ripristini() where tabella = 'deal' and record_id = :d", d=d_lb); c.run("rollback to savepoint r"); c.run("reset role"); return x
    caso("LB elimina e ripristina un suo deal: il ripristino è nel cestino, col motivo", True, (ok1 and ok2 and ripristini("LB") == [["prova AW", lb, lb]], str(ripristini("LB"))))
    caso("AC, che non vede quel deal, non vede neanche il suo ripristino", True, (ripristini("AC") == [], str(ripristini("AC"))))
    righe.append("Utente PA (superamministratore)")
    caso("rinomina una pipeline", True, salva("PA", [{"t": "pipeline", "op": "upd", "id": p_pia, "v": {"nome": "PIACENZA prova"}}]))
    caso("modifica un deal di chiunque", True, salva("PA", [{"t": "deal", "op": "upd", "id": d_ac, "v": {"descrizione": "PA"}}]))
    # forma della pipeline: il controllo scatta a fine transazione; qui lo si forza subito
    c.run("savepoint z")
    ok, r = salva("PA", [{"t": "pipeline_stato", "op": "upd", "id": uno("select id from pipeline_stato where pipeline_id = :p and ruolo = 'prospect'", p=p_pia)[0], "v": {"ordine": 50}}])
    try:
        c.run("set constraints all immediate"); forma = (True, "passa")
    except Exception as e:
        m = e.args[0] if e.args else e; forma = (False, m.get("M", str(m)) if isinstance(m, dict) else str(m))
    c.run("rollback to savepoint z")
    caso("sposta il Prospect in fondo alla pipeline (forma della pipeline)", False, forma)
except Exception as e:
    errori.append("ERRORE: " + type(e).__name__ + ": " + nascondi(e))
finally:
    try: c.run("rollback")
    except Exception: pass
righe.append(""); righe.append("Tutto annullato: lo schema prova è com'era.")
righe.append("ESITO: " + ("OK" if not errori else "ROSSO: " + "; ".join(errori)))
t = nascondi("\n".join(righe)); open(ESITO, "w", encoding="utf-8").write(t + "\n"); print(t)
