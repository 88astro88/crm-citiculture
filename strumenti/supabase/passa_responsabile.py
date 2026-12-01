# Passa tutti i deal di una persona a un'altra, lasciando la prima a supporto (1/12/2026, richiesta di Paolo: LB -> CM).
# Passa anche le azioni della prima persona su quei deal. Una sola transazione con i conti alla fine: se non tornano annulla.
# Uso: py -3 passa_responsabile.py <sigla_da> <sigla_a> [--prova]   (--prova fa tutto e poi annulla)
import sys
from db import collega, nascondi

DA, A = sys.argv[1].upper(), sys.argv[2].upper()
PROVA = "--prova" in sys.argv

try:
    c = collega(timeout=120); c.run("set search_path to public"); c.run("begin")
    q = lambda sql, **k: c.run(sql, **k)[0][0]
    da = q("select id from utente where sigla = :s", s=DA); a = q("select id from utente where sigla = :s", s=A)
    n_deal = q("select count(*) from deal where responsabile_id = :u", u=da)
    n_az = q("select count(*) from azione x join deal d on d.id = x.deal_id where d.responsabile_id = :u and x.assegnata_a = :u", u=da)
    n_a_prima = q("select count(*) from deal where responsabile_id = :u", u=a)
    print("Deal di %s: %d, azioni sue su quei deal: %d; deal di %s prima: %d" % (DA, n_deal, n_az, A, n_a_prima))

    c.run("""update azione x set assegnata_a = :a from deal d
             where d.id = x.deal_id and d.responsabile_id = :da and x.assegnata_a = :da""", a=a, da=da)
    c.run("""insert into deal_collaboratore (deal_id, utente_id)
             select id, :da from deal where responsabile_id = :da on conflict do nothing""", da=da)
    c.run("""delete from deal_collaboratore dc using deal d
             where d.id = dc.deal_id and d.responsabile_id = :da and dc.utente_id = :a""", a=a, da=da)  # chi diventa responsabile non resta anche a supporto
    c.run("update deal set responsabile_id = :a where responsabile_id = :da", a=a, da=da)

    ok = [("deal di " + DA, q("select count(*) from deal where responsabile_id = :u", u=da), 0),
          ("deal di " + A, q("select count(*) from deal where responsabile_id = :u", u=a), n_a_prima + n_deal),
          ("ex deal di %s con %s a supporto" % (DA, DA), q("select count(distinct deal_id) from deal_collaboratore where utente_id = :u", u=da), None),
          ("azioni di %s su deal di %s" % (DA, A), q("select count(*) from azione x join deal d on d.id = x.deal_id where d.responsabile_id = :a and x.assegnata_a = :da", a=a, da=da), 0)]
    sbagliati = [t for t in ok if t[2] is not None and t[1] != t[2]]
    if q("select count(distinct deal_id) from deal_collaboratore where utente_id = :u", u=da) < n_deal: sbagliati.append(("supporto", "manca", ""))
    for t in ok: print("  %s: %s" % (t[0], t[1]))
    if sbagliati or PROVA:
        c.run("rollback"); print("ANNULLATO" + (" (prova)" if PROVA and not sbagliati else ": conti che non tornano %s" % sbagliati))
    else:
        c.run("commit"); print("FATTO")
except Exception as e:
    print("ERRORE:", nascondi(e)); sys.exit(1)
