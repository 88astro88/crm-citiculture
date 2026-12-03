# Carica nel CRM il «Punto pipeline Piacenza – 2 dicembre 2026» (3/12/2026, richiesta di Paolo: «vai carica!»).
# Scrive COME PAOLO (superadmin): valgono le regole del database e il registro firma lui. Una sola transazione: se qualcosa
# non va, non resta nulla. Non si rilancia due volte (controlla che la call del 30/11 con Cantine 4 Valli non ci sia già).
# Uso: py -3 carica_punto_piacenza.py [--prova]        (--prova fa tutto e poi annulla)
#      con la rete che blocca la porta 5432: CRM_DB_PORTA=6543 py -3 carica_punto_piacenza.py …
import sys, json
from db import collega, nascondi

PROVA = "--prova" in sys.argv
fatto = []

c = collega(timeout=120)
try:
    c.run("begin"); c.run("set local search_path to public")
    q = lambda sql, **k: c.run(sql, **k)
    q1 = lambda sql, **k: (c.run(sql, **k) or [[None]])[0][0]
    auth = q1("select auth_id::text from utenza where superadmin")
    q("set local role authenticated")
    q("select set_config('request.jwt.claims', :j, true)", j=json.dumps({"sub": auth, "role": "authenticated"}))
    if q1("select crm_super()") is not True: raise SystemExit("Non riesco a scrivere come superadmin")
    P = {s: i for s, i in q("select sigla, id from utente")}
    ST = {n: i for n, i in q("select s.nome, s.id from pipeline_stato s join pipeline p on p.id = s.pipeline_id where p.nome = 'PIACENZA'")}

    def deal(cod): return q1("select id from deal where codice = :c and eliminato_il is null", c=cod)
    def ts(g, ora="00:00"): return "%s %s" % (g, ora)   # ora di Roma
    def contatto(cod_deal, nome, cognome, azienda, ruolo=None, email=None, tel=None):
        d = deal(cod_deal)
        k = q1("select id from contatto where lower(nome) = lower(:n) and lower(cognome) = lower(:c) and eliminato_il is null", n=nome, c=cognome)
        if not k:
            k = q1("""insert into contatto (codice, nome, cognome, creato_da, origine) values ('CT-' || lpad(nextval('crm_seq_contatto')::text, 6, '0'), :n, :c, :p, 'punto Piacenza 2/12')
                      returning id""", n=nome, c=cognome, p=P["PA"]); fatto.append("  + contatto %s %s" % (nome, cognome))
        if azienda:
            q("insert into azienda_contatto (azienda_id, contatto_id, ruolo) values (:a, :k, :r) on conflict do nothing", a=azienda, k=k, r=ruolo)
        if not q1("select 1 from deal_contatto where deal_id = :d and contatto_id = :k", d=d, k=k):
            q("insert into deal_contatto (deal_id, contatto_id, ordine) values (:d, :k, coalesce((select max(ordine) + 1 from deal_contatto where deal_id = :d), 0))", d=d, k=k)
            fatto.append("  + %s %s nel deal %s" % (nome, cognome, cod_deal))
        for tipo, v in (("email", email), ("cell", tel)):
            if v and not q1("select 1 from recapito where contatto_id = :k and lower(valore) = lower(:v)", k=k, v=v):
                q("insert into recapito (contatto_id, tipo, valore, principale) values (:k, :t, :v, true)", k=k, t=tipo, v=v); fatto.append("  + recapito %s di %s %s" % (tipo, nome, cognome))
        return k
    def azione(cod_deal, tipo, quando, testo, chi="PA", fatta=True, dire=None, solo_data=True, contatti=(), modalita=None):
        d = deal(cod_deal)
        a = q1("""insert into azione (codice, tipo, direzione, quando, solo_data, deal_id, assegnata_a, autore, descrizione, modalita, stato, completata_il, origine)
                  values ('AC-' || lpad(nextval('crm_seq_azione')::text, 6, '0'), :t, :dir, cast(:w as timestamp) at time zone 'Europe/Rome', :sd, :d, :u, :u, :x, :m,
                          :st, case when :f then cast(:w as timestamp) at time zone 'Europe/Rome' end, 'manuale') returning id""",
               t=tipo, dir=dire, w=quando, sd=solo_data, d=d, u=P[chi], x=testo, m=modalita, st="completata" if fatta else "da_fare", f=fatta)
        for k in contatti: q("insert into azione_contatto (azione_id, contatto_id) values (:a, :k) on conflict do nothing", a=a, k=k)
        fatto.append("  + %s %s %s %s: %s" % (cod_deal, "fatta" if fatta else "DA FARE", tipo, quando[:10], testo[:70])); return a
    def da_fare(cod_deal, simile):   # la cosa da fare aperta di quel deal il cui testo contiene «simile»
        r = q("select id, to_char(quando at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI') from azione where deal_id = :d and stato = 'da_fare' and not eliminata and descrizione ilike :s",
              d=deal(cod_deal), s="%" + simile + "%")
        if len(r) != 1: raise SystemExit("%s: cosa da fare «%s» trovata %d volte" % (cod_deal, simile, len(r)))
        return r[0]
    def superata(cod_deal, simile, quando, perche):   # come «segna fatta» nella pagina: quando = il giorno in cui è stata fatta, prima = la data prevista
        i, prima = da_fare(cod_deal, simile)
        q("""update azione set stato = 'completata', prevista_il = quando, quando = cast(:w as timestamp) at time zone 'Europe/Rome',
             completata_il = cast(:w as timestamp) at time zone 'Europe/Rome', descrizione = descrizione || ' — ' || :p where id = :i""", w=quando, p=perche, i=i)
        fatto.append("  ✓ %s: «%s…» (prevista %s) fatta il %s" % (cod_deal, simile, prima[:10], quando[:10]))
    def rimanda(cod_deal, simile, quando, testo, tipo=None):   # come «sposta» nella pagina: nuova data, una riprogrammazione in più
        i, prima = da_fare(cod_deal, simile)
        q("""update azione set quando = cast(:w as timestamp) at time zone 'Europe/Rome', solo_data = false, n_riprogrammazioni = n_riprogrammazioni + 1,
             descrizione = :x, tipo = coalesce(:t, tipo) where id = :i""", w=quando, x=testo, t=tipo, i=i)
        fatto.append("  → %s: da fare spostata dal %s al %s: %s" % (cod_deal, prima[:10], quando[:10], testo[:70]))
    def stato(cod_deal, nome, motivo=None):
        d = deal(cod_deal); s = ST[nome]
        if nome == "Perso":
            q("""update deal set stato_prima_chiusura_id = stato_id, stato_id = :s, stato_dal = now(), chiusa_il = now(), chiusura_motivo = :m where id = :d""", s=s, m=motivo, d=d)
        else:
            q("update deal set stato_id = :s, stato_dal = now() where id = :d", s=s, d=d)
        fatto.append("  ■ %s → %s" % (cod_deal, nome))

    if q1("select count(*) from azione where deal_id = :d and tipo = 'meeting'", d=deal("DL-060296")):
        raise SystemExit("Sembra già caricato (c'è già la call di Cantine 4 Valli): non rifaccio nulla.")
    PROSSIMO = "2026-12-04 09:00"   # i solleciti: domani mattina

    fatto.append("Cantine 4 Valli")
    pf = q1("select id from contatto where nome = 'Paola' and cognome = 'Ferrari'")
    gp = contatto("DL-060296", "Giulia", "Perini", 1597, "Resp. Marketing e Comunicazione")
    contatto("DL-060296", "Paolo", "Perini", 1597, "Enologo")
    azione("DL-060296", "meeting", ts("2026-11-30", "15:00"), "Call Teams con Luca, Giulia Perini (Resp. Marketing e Comunicazione) e Paola Ferrari. L'orario delle 15 l'ha proposto Giulia Perini, Luca ha confermato.",
           chi="LB", solo_data=False, contatti=[x for x in (gp, pf) if x], modalita="Da remoto")
    azione("DL-060296", "nota", PROSSIMO, "Chiedere a Luca com'è andata la call del 30/11 e qual è il seguito concordato", fatta=False, solo_data=False)

    fatto.append("Cantina Valtidone")
    sa = contatto("DL-060632", "Silvia", "Azzalin", 1609, None, email="azzalin@cantinavaltidone.it")
    azione("DL-060632", "email", ts("2026-11-24"), "Risposta di Silvia Azzalin: la Direzione ha valutato il progetto e per ora non è interessata.", dire="entrata", contatti=[sa])
    superata("DL-060632", "ricontattare Alessandro Chiapparoli", ts("2026-11-18"), "fatto con l'email del 18/11 ad Azzalin")
    superata("DL-060632", "Follow-up per la call", ts("2026-11-24"), "ha risposto il 24/11: non interessati")
    stato("DL-060632", "Perso", "La Direzione ha valutato il progetto e per ora non è interessata (email di Silvia Azzalin, 24/11/2026)")

    fatto.append("Airbank")
    bm = q1("select id from contatto where nome = 'Barbara' and cognome = 'Mazzoni'")
    azione("DL-058289", "email", ts("2026-11-23"), "Barbara Mazzoni: no per ragioni di budget, il progetto supera le loro possibilità.", dire="entrata", contatti=[bm])
    azione("DL-058289", "email", ts("2026-11-23"), "Caterina ha risposto a Barbara Mazzoni.", chi="CM", dire="uscita", contatti=[bm])

    fatto.append("Cementi Rossi")
    azione("DL-058217", "nota", ts("2026-11-20"), "Maria Grazia Torlaschi ha accettato il collegamento su LinkedIn (20/11); nessun messaggio ancora inviato.")
    superata("DL-058217", "ricontattare Maria Grazia Torlaschi", ts("2026-11-20"), "invito al collegamento del 20/11, accettato")
    rimanda("DL-058217", "Follow-up su LinkedIn", PROSSIMO, "Scrivere a Maria Grazia Torlaschi su LinkedIn (ha accettato il collegamento il 20/11)", "li_dm")

    fatto.append("Alberti Germano e Santi Romano")
    azione("DL-061951", "nota", ts("2026-11-23"), "Stefano Alberti ha accettato il collegamento su LinkedIn (23/11); nessun messaggio ancora inviato.")
    rimanda("DL-061951", "Follow-up su LinkedIn", PROSSIMO, "Scrivere a Stefano Alberti su LinkedIn (ha accettato il collegamento il 23/11)", "li_dm")

    fatto.append("Raja")
    superata("DL-053943", "chiamata (4.11.26)", ts("2026-11-20"), "superata dal sollecito via email del 20/11")
    rimanda("DL-053943", "Follow-up su Raja", PROSSIMO, "Secondo sollecito a Raja, meglio al telefono (silenzio dal 20/11)", "tel")

    for cod, nome, vecchia in (("DL-058293", "Drillmec", "prossimo follow-up entro"), ("DL-059878", "Bolzoni", "prossimo follow-up entro"),
                               ("DL-060623", "Fondazione di Piacenza e Vigevano", "follow-up a Mezzadri")):
        fatto.append(nome)
        superata(cod, vecchia, ts("2026-11-20"), "fatto con l'email del 20/11")
        rimanda(cod, "Follow-up via email", PROSSIMO, "Secondo giro di email: nessuna risposta all'aggiornamento del 20/11 (12 giorni)", "email")
    contatto("DL-059878", "Luciana", "Manco", 1593)

    fatto.append("CTP Italy")
    superata("DL-060625", "ricontattare Agostino Emanuele", ts("2026-11-20"), "messaggio diretto su LinkedIn del 20/11")
    rimanda("DL-060625", "Follow-up su LinkedIn", PROSSIMO, "Follow-up su LinkedIn ad Agostino Emanuele: nessuna risposta al messaggio del 20/11", "li_dm")

    fatto.append("Crédit Agricole")
    ba = contatto("DL-059877", "Bianca", "Arduini", 1592, "Startup Manager, Le Village by CA Parma", email="Bianca.Arduini2@credit-agricole.it", tel="+39 335 7776176")
    contatto("DL-059877", "Beatrice", "Rossetti", 1592, "Coordinamento SCO e Le Village, Crédit Agricole Italia")
    contatto("DL-059877", "Eleonora", "Coppola", 1592)
    contatto("DL-059877", "Paola", "Cottica", 1592)
    azione("DL-059877", "email", ts("2026-11-04"), "Caterina a Bianca (cc Luca, Paolo): ringraziamento per la call, presentazione della vigna di Piacenza da girare alla collega della Sostenibilità, articolo di Libertà e servizi TV; chiesto il loro materiale.",
           chi="CM", dire="uscita", contatti=[ba])
    azione("DL-059877", "email", ts("2026-11-20"), "Paolo a Bianca (cc Luca, Caterina): arrivata l'assegnazione ufficiale del Comune; chiesto il materiale su Le Village. Nessuna risposta.", dire="uscita", contatti=[ba])
    rimanda("DL-059877", "follow up email (13.11.26)", PROSSIMO, "Secondo sollecito a Bianca Arduini: chiedere se la collega della Sostenibilità ha visto la presentazione", "email")
    stato("DL-059877", "Da rilanciare")

    fatto.append("BasicNet (pipeline GENERALE, non spostato)")
    ar = q1("select id from contatto where nome = 'Anna' and cognome = 'Rossi'")
    azione("DL-052797", "email", ts("2026-11-20"), "Aggiornamento ad Anna Rossi: San Luigi e assegnazione ufficiale di Piacenza. Nessuna risposta.", dire="uscita", contatti=[ar])
    azione("DL-052797", "email", PROSSIMO, "Secondo giro di email ad Anna Rossi (12 giorni senza risposta)", fatta=False, solo_data=False)

    fatto.append("Inviti LinkedIn ancora in attesa → Attivati")
    for cod in ("DL-060944", "DL-060636", "DL-060624", "DL-060943", "DL-060626", "DL-060633", "DL-060945"):
        stato(cod, "Attivati")
    fatto.append("Invito LinkedIn non consentito → Da rilanciare")
    for cod, testo in (("DL-060638", "LinkedIn non consente l'invito a Maria Laura Grilli (20/11): provare un altro canale."),
                       ("DL-060635", "LinkedIn non consente l'invito a Nicola Parenti (20/11): provare un altro canale."),
                       ("DL-060628", "LinkedIn non consente l'invito a Paolo Dallagiovanna (20/11); l'invito a Sabrina è in attesa da settembre: provare un altro canale.")):
        azione(cod, "nota", ts("2026-11-20"), testo); stato(cod, "Da rilanciare")

    q("reset role")
    print("\n".join(fatto))
    if PROVA: c.run("rollback"); print("\nPROVA: tutto annullato, nel CRM non è cambiato nulla.")
    else: c.run("commit"); print("\nFATTO: caricato nel CRM.")
except SystemExit as e:
    c.run("rollback"); print("\n".join(fatto)); print("ANNULLATO:", e); sys.exit(1)
except Exception as e:
    try: c.run("rollback")
    except Exception: pass
    print("\n".join(fatto)); print("ERRORE (annullato tutto):", nascondi(e)); sys.exit(1)
