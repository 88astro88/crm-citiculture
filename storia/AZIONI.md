# AZIONI (activity log) — catalogo dei tipi di azione

> **Documento di storia** — spostato in `storia/` il 4/12/2026. Racconta come sono nate le regole delle azioni (25–29/11). Il riassunto «stato al 28/11» qui sotto è superato: le regole delle azioni di oggi sono in `MODELLO_E_REGOLE.md` §7–§8, il comportamento a schermo in `DOCUMENTO_GENERALE_CRM.md`.

> **Come leggere questo file (29/11/2026).** Le regole di oggi sulle azioni stanno in `MODELLO_E_REGOLE.md` (§7 azioni, §8 variazioni manuali): quella è la fonte. Qui trovi prima un riassunto dello stato al 28/11, verificato sul codice, poi la **storia delle decisioni** in ordine di data, lasciata com'era. Dove la storia dice altro, vale il riassunto. Copia della versione precedente: `strumenti/doc_prima_29-11/AZIONI.md`.

## Stato al 28/11/2026 (riassunto, verificato sul codice il 29/11)

1. **Registro unico**: ciò che è stato fatto e ciò che c'è da fare, sempre su un deal, sempre con data e ora. 14 tipi nel catalogo più sotto, più il tipo di sistema «Revisione»: 15 in tutto.
2. **Stato salvato**: solo **DA FARE** o **COMPLETATA**. Si calcolano: «DA FARE oggi», «In ritardo» (dal giorno dopo la scadenza), «Programmata» (data dopo oggi), «Manca follow-up», «Attende risposta», l'esito di un'uscita (In attesa · Risposta · Fail).
3. **Gestita** = un'azione successiva la elenca nel proprio `lega` (follow-up per un'uscita, risposta per una ricevuta). I campi `esito`, `chiusa`, `chiusaDa`, `ripresa` non esistono più.
4. **Nuova azione**: nasce in uscita e DA FARE; salvarla COMPLETATA chiede conferma. Una ricevuta è sempre completata e mai futura; una futura non può essere completata; una data passata resta segnata «Inserita retroattivamente».
5. **Segnare COMPLETATA** un'azione da fare (deal attivo) avvisa che serve uno step successivo e apre il follow-up già collegato. Il blocco «Gestisce le azioni precedenti» del modulo scrive i collegamenti.
6. **Ricevute**: selettore Lascia in sospeso · Follow-up · ⛔ Fail. **Uscite completate**: esito In attesa · Risposta · ⛔ Fail, con «Registra risposta».
7. **Azioni senza data**: non esistono. Le 45 note importate senza data hanno la data di creazione del deal e il badge «DATA PRESUNTA».
8. **Pannello azione**: azione aperta in cima (occhio / matita / Salva, selettore DA FARE / COMPLETATA, tendina «Stato del deal»: Aperto / Standby / Vinto / Perso), sotto la «Lista azioni associate» dalla più recente, con il divisore «Adesso». Modulo in scrittura = sfondo inerte, avviso con modifiche non salvate.
9. **Area Azioni** (una sola): Agenda, Settimana, Mese. Barra comune con cinque filtri a casella (Tutte · In scadenza oggi · Scadute · Senza risposta · Senza follow-up), dal 29/11 raccolti in una tendina, e due interruttori al suo fianco («Mostra solo azioni ancora da gestire», «Mostra anche azioni future»); barra su una riga, sempre in cima, nella stessa posizione nelle tre viste. Ricerca con «Cerca per» come nei Deal (29/11): Tutto, Deal, Azienda, Contatto, Testo, Categoria, Pipeline. Filtri laterali uguali nelle tre viste (29/11): Assegnata a, Categoria, Pipeline, Status del deal, Canale, Tipo, Direzione; niente Esito. Agenda a due colonne, **«Da gestire»** e **«Gestite»**; le programmate sono gestite e stanno in fondo. Un deal senza azioni non compare.
10. **Revisione** (ex «Variazione manuale», ex «Cambio di rotta», ex «Forzatura»): traccia automatica, con motivo e data, di ogni cambio fuori dal percorso normale.
11. **Stato del deal dalle azioni**: su un deal in Prospect ogni azione di contatto preseleziona «Attivati».
12. ~~**Deal fermi**: 14 giorni senza attività né azioni da fare; oggi 22.~~ Dal 29/11 **etichetta del deal**: VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO · etichetta dell'ultima azione · niente (`MODELLO_E_REGOLE.md` §7.8).
13. **Deal eliminati** (29/11): le azioni di un deal eliminato dal tasto destro restano salvate ma non compaiono più da nessuna parte (`tutte()` le salta); tornano se si annulla l'eliminazione.
14. **Eliminare un'azione** (29/11): chiede sempre il motivo (dal pannello e dal tasto destro); resta la Revisione «Azione eliminata».
15. **Tasto destro su un'azione** (29/11): Apri azione · Modifica · Stato › · Gestisci › · Crea follow-up / Rispondi · Sposta data › · Apri deal · Elimina azione…, voci spente col motivo; sul vuoto di un giorno «Questo giorno» › Nuova azione. Dettagli in `DOCUMENTO_GENERALE_CRM.md` §7.3.
16. **Attesa massima** (29/11): facoltativa su ogni azione; un debito aperto oltre l'attesa diventa **AZIONE FERMA**, che vince e si comporta come In ritardo.

### Parole cambiate

| Nelle sezioni di storia qui sotto | Oggi |
|---|---|
| «Da fare» / «Fatta» / «Fatte», interruttore «Fatta» | DA FARE / COMPLETATA |
| «Non fatta», «Pianificata», «Da confermare», «Scaduta» | DA FARE; «In ritardo» è calcolato |
| tre colonne Da fare · In attesa · Fatte; colonna «Attive» | due colonne «Da gestire» · «Gestite» |
| «Da riprendere» / «Ripresa», interruttore «Ripresa» | «Attende risposta» / gestita dai collegamenti |
| badge «In attesa di risposta», «SENZA RISPOSTA» | badge «Attende risposta»; filtro «Senza risposta» |
| «In attesa di follow up», «SENZA FOLLOW-UP» | badge «Manca follow-up»; filtro «Senza follow-up» |
| «Forzatura», «Cambio di rotta», badge «Automatica» | «Variazione manuale» |
| casistiche «Risposta annullata», «Fail annullato», «Follow-up annullato» | «Azione annullata», «Azione riaperta» |
| «Sospeso» | «Standby» |
| area Azioni col fulmine, «Azioni 2 (prova)» | area Azioni, una sola (27/11) |
| pannello «Azioni e task», «Storico azioni precedenti» | pannello azione, «Lista azioni associate» |
| «Gestisci deal» con i pulsanti Vinta / Persa / Standby | tendina «Stato del deal»: Aperto / Standby / Vinto / Perso |
| «Solo task list», «Nascondi azioni completate», «Mostra solo task list» | «Mostra solo azioni ancora da gestire» |
| «Mostra future», «Mostra azioni future» | «Mostra anche azioni future» |
| filtro Tutte / Scadute / Future; pillole Tutte · Da fare · Senza risposta · Senza follow-up | cinque filtri a casella combinabili |
| pulsante «Rimanda…», stato «Annullata» | tolti: la data si cambia trascinando o modificando; le azioni si eliminano |
| tessera «Nessuna azione» per i deal senza azioni | tolta il 28/11 sera |
| «data di adesso o passata = Fatta» | una nuova azione nasce sempre DA FARE (28/11) |
| «Schema base: Prospect, In corso, Vinto, Perso» | Prospect, **Attivati**, In corso, Vinto, Perso (28/11) |
| «il clic sul badge non fa nulla, da gestire» | chiuso: il clic sulla tessera apre il pannello dell'azione |
| «34 azioni fatte senza data, in Senza data» | data presunta = creazione del deal (28/11) |
| vista Calendario dei deal, «calendario adeguato» | tolta il 27/11 |

---

# Storia delle decisioni (testo originale, in ordine di data)

> **Superato il 28/11.** Il riquadro qui sotto apriva il file fino al 28/11 e dichiarava le sezioni A–F «fonte di verità». Non lo sono più: valgono il riassunto qui sopra e `MODELLO_E_REGOLE.md`. Le sezioni A–F restano come fotografia del 26/11.
> ~~**STATO ATTUALE (aggiornato il 26/11/2026, pomeriggio).** Questa sezione è la fonte di verità: dove le sezioni più sotto dicono altro (esito positivo/negativo, «Non fatta», «Rimanda», «Da confermare», pulsanti sulle righe) valgono le regole di qui. Il resto del file resta come storico delle decisioni.~~

## A. Stati di un'azione — testo del 26/11
- **Completamento** (3 colonne dell'Agenda): **Da fare** · **In attesa** · **Fatta**. «Non fatto» = «da fare». Le azioni annullate non esistono: si eliminano.
- **In ritardo / Programmata**: campo **derivato**, non salvato, solo per le azioni da fare, calcolato sulla scadenza (con data e ora passate = In ritardo). Sostituisce «Scaduta» e «Da confermare». Il pulsante «Rimanda…» non esiste più: la data si cambia trascinando o modificando.
- **Esito** (menù unico, solo comunicazioni in uscita già fatte): **In attesa · Risposta · Fail**. In attesa di default per i canali asincroni; nessun esito di default per telefonata, meeting, eventi, note.
  - *Risposta* apre il popup «Registra risposta»: solo tipi in entrata, data, testo e tendina per cambiare lo stato del deal (da Prospect propone lo step successivo, modificabile). Crea l'azione in entrata collegata.
  - *Fail* apre il popup con messaggio obbligatorio (max 300): diventa il **motivo** del fail, crea l'azione in entrata e porta il deal nello stato di fail. Il motivo è mostrato in evidenza nella scheda del deal, con l'azione o la nota che l'ha generato. Fail manuale dalla scheda: chiede le cause, salvate come nota.
  - Cambiare esito annulla (con traccia) le azioni in entrata derivate.

- **Interruttore «Fatta»**: al posto del pulsante, sia nel menù della singola azione (modifica) sia sulle righe dell'elenco «Azioni e task» della scheda deal. Acceso = fatta. Con data futura non si può accendere (avviso). Non esiste sulle azioni in entrata.
- **Azioni in entrata — Da riprendere / Ripresa (v1, derivato)**: un'azione ricevuta è **«Da riprendere»** finché sul deal non c'è un'azione successiva nostra (in uscita) o programmata; poi diventa **«Ripresa»** da sola. A mano: interruttore **«Ripresa»** sulla riga (elenco del deal) e nel menù dell'azione («Lavoro ripreso, non serve altro»). Non si applica alle risposte di tipo fail né ai deal chiusi (vinti/persi). Campo salvato: `ripresa` = "si" solo se forzata a mano.

## B. Regole su date e direzione — testo del 26/11
- **Azioni in entrata**: sempre già avvenute; mai future, mai «da fare». Provare a salvarne una con data futura apre un avviso (si può solo mettere la data ad adesso o cambiarla). Bloccati anche il trascinamento in «Da fare» e «Ripristina».
- **Nessuna azione futura può essere «fatta»**: se la si sceglie a mano con data futura, l'avviso obbliga a portare la data a oggi o prima. Il pulsante «Fatta» su un'azione futura la porta ad adesso.
- **Default alla creazione**: data futura → Da fare (Programmata); data di adesso o passata → Fatta (con avviso di retroattività se passata); in entrata → sempre Fatta. La data di default del form è adesso.
- **Data obbligatoria** per tutte le azioni; data passata → conferma e marcatura «Inserita retroattivamente» permanente. Le azioni stanno sempre su un deal.
- Migrazioni una tantum nel browser: `crm_azdata_v1` (da fare senza data → oggi 23:00), `crm_azdata_v2` (in entrata future/da fare → fatte; fatte con data futura → data di esecuzione o adesso; sui dati attuali 0 casi).

## C. Stato del deal collegato alle azioni — testo del 26/11
- Ogni pipeline ha **Prospect** (primo stato, obbligatorio, rinominabile, non eliminabile né spostabile), esattamente **uno stato di win** (verde, ✔) e **uno di fail** (rosso, ⛔), scelti da lista o creati sul posto; rinominabili. Schema base: Prospect, In corso, Vinto, Perso. Intestazioni in pipeline: Prospect grigio a contrasto, Win verde brillante/testo nero, Fail rosso brillante/testo bianco, in grassetto.
- Registrando una nuova azione si può cambiare lo stato del deal (con azione in entrata e deal in Prospect propone lo step dopo).
- **Avvisi con conferma** quando si cambia stato a un deal vinto/perso o si riporta in Prospect un deal con azioni in uscita; se confermi (scrivendo il motivo, obbligatorio) la **forzatura** è registrata come «Cambio di rotta» nel deal (+ registro `crm_forzature`). Vedi la sezione «Forzature = Cambio di rotta» qui sotto.

## D. Area Azioni 2 (versione di prova accanto alle aree attuali) — testo del 26/11
- Viste: **Agenda**, Settimana, Mese. Agenda: una riga per giorno, **dal più recente al meno recente** («Senza data» in fondo), tre colonne Da fare · In attesa · Fatte, si apre su oggi (salvo scorrimento) e si aggiorna al cambio di giorno.
- **Task list / Tutto**: interruttore «Solo task list» (acceso di default). **Task list** = due colonne, Da fare (comprese le azioni in entrata «da riprendere») e In attesa; **Tutto** = tre colonne, anche passate, fatte e ricevute. Scelta ricordata tra le sessioni.
- Barra fissa in alto: **Oggi**, frecce ▲▼ (un giorno alla volta: ▲ più recente, ▼ precedente) e interruttore **Mostra future** (le future stanno solo in «Da fare»; ricordato tra le sessioni). In Agenda il filtro Tutte/In ritardo/Future non c'è; resta in Settimana e Mese. Restano filtri e raggruppamenti.
- **Righe dell'Agenda senza pulsanti**: lo stato e il giorno si cambiano **trascinando** (colonna = stato, riga = giorno; ora mantenuta, 09:00 se manca); un clic sulla riga apre l'azione per modificarla. Nell'elenco «Azioni e task» della scheda deal i pulsanti (Fatta, esito, matita) restano.

## E. Deal fermi (v1, 26/11) — testo del 26/11
- Un deal è **«fermo»** se: è in uno stato aperto, non è sospeso, non è nei «Non assegnati», non ha azioni da fare/programmate e l'ultima attività (azione fatta o, senza azioni, ultimo aggiornamento) risale a **14 giorni o più** (`FERMO_GG` in `azioni.js`).
- Alert: badge **«Fermo»** sulle tessere (pipeline, bacheca) e banner nella scheda del deal («Deal fermo da N giorni… prosegui o fissa un follow-up») con pulsante **«Fissa un'azione»**. Sui dati attuali: 22 deal su 396.
- Da decidere: soglia configurabile, filtro «Fermi» negli elenchi, eventuale notifica.

## F. Ancora da fare (appunti di Paolo) — testo del 26/11
1. **Fasce orarie degli utenti** e relative scadenze (oggi vale l'orologio del browser).
2. Rivedere con Paolo le v1 di oggi: regola «Ripresa» (conta solo azioni in uscita o programmate successive; le note no), soglia dei 14 giorni, filtro «Fermi», Agenda («da migliorare»).
3. «Cambio di rotta»: restano da collegare Follow-up annullato e Fail annullato della ricevuta (dopo la riprogettazione delle azioni in entrata).
4. 34 azioni «fatte» importate senza data (vanno in «Senza data»); azioni importate a 00:00 risultano in ritardo da mezzanotte.


Stato: BOZZA 2, dettata da Paolo il 25/11/2026 (elenco ancora incompleto: "il resto lo dico dopo").
Decisione di metodo: si procede con l'activity log (registro di fatti datati, non modificabili se non con traccia). Event sourcing e automazioni (trigger) vengono dopo.

## Direzione come attributo
La direzione (**in uscita** = lo facciamo noi / **in entrata** = lo fa l'altro) è un attributo di ogni azione, non parte del tipo. Esempio: "richiesta di collegamento" in uscita = l'abbiamo chiesta noi; in entrata = ce l'ha chiesta lui. Vale per tutti i tipi di sotto.

## Catalogo (lista chiusa, modificabile)

| Gruppo | Tipo di azione | Note |
|---|---|---|
| LinkedIn | Richiesta di collegamento generica | |
| LinkedIn | Richiesta di collegamento personalizzata | |
| LinkedIn | Messaggio InMail | da confermare: "messaggio in mail" = InMail |
| LinkedIn | Messaggio diretto | |
| Facebook | Richiesta di collegamento | |
| Facebook | Messaggio diretto | |
| Instagram | Richiesta di collegamento | |
| Instagram | Messaggio diretto | |
| Altri canali | Email | |
| Altri canali | Telefonata | |
| Altri canali | SMS / WhatsApp | |
| Incontri | Meeting | in presenza o da remoto (modalità = attributo) |
| Incontri | Evento | occasione di incontro |
| Note | Nota | testo libero, senza direzione né stato: registra ciò che non ha lasciato traccia (es. com'è andato un meeting, «aspettiamo da loro», «fai questo») |

## Da definire
- Altri social/canali (il resto dell'elenco lo detta Paolo).
- Esiti, durata, note.
- Se la modalità del meeting (presenza/remoto) è un campo o due tipi.
- Separazione tra tipo di soggetto e stadio della relazione (base per le automazioni).

## Stato e azioni di ritorno (decisione di Paolo, 25/11/2026)
- Le azioni **digitali in uscita** (LinkedIn, Facebook, Instagram, email, telefonata, SMS/WhatsApp) hanno un **indicatore di stato**:
  - richieste di collegamento: In attesa / Accettata / Rifiutata;
  - messaggi, email, telefonate: In attesa / Risposto.
- **Evento**: nessuno stato (è solo un'occasione di incontro). Meeting: nessuno stato per ora.
- Un pulsante sull'azione in uscita cambia lo stato. Cambiandolo **si crea automaticamente l'azione in entrata collegata** (es. «Risposta ricevuta», «Richiesta accettata»), con data di oggi modificabile. Si registrano quindi sia le azioni in uscita sia quelle in entrata.
- Annullando lo stato si annulla (con traccia) l'azione in entrata che ne era derivata.
- Ogni azione che può avere un contenuto (messaggio, email, conversazione, nota di telefonata) ha un campo testo.

## Tabella `azione` (bozza colonne)
id, data_ora, tipo, canale, direzione, stato, azione_origine_id (azione in uscita da cui deriva una in entrata), contatto_id, azienda_id, deal_id, pipeline, oggetto (email), testo (contenuto/nota), modalita (meeting: presenza/remoto), luogo, durata, esito, origine (manuale/importata/regola), autore, annullata (+ motivo, data), creata_il, modificata_il.

## Esito e stato (revisione 25/11/2026, sostituisce la sezione sopra dove diverge)
- **Tutte le comunicazioni** (messaggi, richieste di collegamento, email, telefonate, SMS/WhatsApp) hanno un **esito**: positivo / negativo. Le etichette cambiano per tipo (Accettata/Rifiutata, Risposto/Non risposto).
- **Comunicazioni asincrone** (social, email, SMS/WhatsApp): stato iniziale predefinito **In attesa**, poi passa a esito positivo o negativo.
- **Telefonata** (sincrona): nessun «In attesa»; l'esito si indica subito (Risposto / Non risposto).
- **Meeting ed Evento**: nessuno stato né esito; solo il testo che descrive com'è andata.
- **Nota**: azione libera di solo testo, unidirezionale, inserita a mano da chi compila il CRM; compare nella timeline della relazione.
- L'esito positivo di un'azione asincrona in uscita crea l'azione in entrata collegata (vedi sopra). Per le telefonate l'esito non genera azioni in entrata (da confermare).

## Azioni = log + cose da fare (decisione di Paolo, 25/11/2026)
Un solo registro per ciò che è stato fatto e ciò che c'è da fare.
- Ogni azione e ogni nota può avere una **scadenza** (data e ora) ed essere **assegnata** a un utente (es. Caterina). Se la data è nel futuro, l'azione è una **task** (stato di esecuzione «Pianificata»).
- **Stato di esecuzione** (separato dall'esito): Pianificata / Fatta / Non fatta. Dalla scheda del deal e dalla lista delle azioni si segna «fatta» o «non fatta».
- Quando la data prevista **arriva**, l'azione registrata come futura mostra una **richiesta di conferma**: fatta (ora / in altra data), non fatta, rimandata (nuova scadenza). Dopo «Fatta» partono esito e stato asincrono («In attesa») come da regole sopra.
- **Area «Azioni»**: lista unica filtrabile per incrocio di filtri (utente assegnato, pipeline, deal, contatto, azienda, tipo, canale, stato di esecuzione, esito, periodo, con scadenza o senza).
- **Fuso orario**: orari salvati in modo assoluto (UTC); fuso predefinito Europe/Rome; ogni utente può impostare il proprio fuso e la propria fascia oraria di lavoro (preferenza utente).
- Colonne in più nella tabella `azione`: assegnata_a, scadenza, stato_esecuzione, eseguita_il (data effettiva), riprogrammata_da. Tabella `utente`: fuso_orario, fascia_oraria.
- Da verificare: se esiste già nel CRM un concetto di task/scadenza sul deal, va fuso con questo.


## Stato di realizzazione (25/11/2026)
Costruiti in `azioni.js`: catalogo (15 tipi), registro con migrazione delle azioni Mokapen, storico e task nel deal, conferma alla scadenza, esito con azione in entrata derivata, area Azioni (lista/bacheca, filtri), calendario adeguato. Test: `strumenti/verifica_crm_azioni.py`.
Da fare: fuso orario per utente (area Team), azioni senza deal nel calendario, filtro «categoria pipeline», integrazione email, poi automazioni (regola sul prospect).


## Revisione 25/11/2026 (sera): azioni solo sui deal, pannello dedicato, retroattività
- Le azioni si registrano **sempre su un deal** (niente azioni senza deal). Il contatto proposto è quello del deal («Tutti i contatti del deal» o uno in particolare); in elenco anche gli altri contatti della stessa azienda, oppure «+ Nuovo contatto…» (per ora il nome resta solo sull'azione).
- Nella **scheda del deal** non c'è più la lista completa né la scelta del tipo: solo un'anteprima (fino a 2 da fare + le ultime 3 fatte) e, sotto, il pulsante evidente **«Azioni e task»**.
- Il pannello **Azioni e task** (finestra grande, sopra la scheda): a sinistra i comandi per aggiungere (tipo, direzione, data e ora, contatto, assegnata a, oggetto, modalità, esito, testo); a destra lo storico scorribile con la data in colonna, la linea «Adesso» tra programmate e passate, i pulsanti Fatta/Non fatta/Rimanda e l'esito.
- **Data retroattiva**: se si registra o si sposta un'azione a un **giorno passato**, compare un avviso da confermare. L'azione resta marcata «Inserita retroattivamente il gg/mm/aaaa hh:mm» (campi `retroattiva` e `registrata_retro_il`).

## Revisione 25/11/2026 (sera, 2): icone, «Altro» tolto, data obbligatoria
- Il tipo **«Altro» non esiste più**: per tutto il resto c'è la Nota.
- **Data e ora obbligatorie** per ogni azione (anche le note).
- **Icone per tipo con la direzione**: busta (email, InMail), fumetto (messaggi diretti, SMS/WhatsApp), cornetta (telefonata) e persona con «+» (richieste di collegamento) hanno una freccia → in uscita e ← in entrata (la cornetta usa la freccia di chiamata in uscita/entrata); Instagram usa l'aeroplanino, rivolto a destra in uscita e a sinistra in entrata; Meeting = due persone, Evento = bandierina, Nota = foglio.
- L'intestazione di ogni finestra (scheda del deal compresa) resta fissa mentre si scorre.
- Il tipo si sceglie da un menu a tendina personalizzato con le icone (frecce di direzione comprese, secondo la direzione scelta); tastiera: frecce, Invio, Esc.
- Una sola lista per il tipo: ogni comunicazione compare due volte, «in uscita» e «in entrata» (con la freccia giusta); non cè più un campo Direzione a parte.

- 2026-11-25 · Pannello: pulsante largo «Aggiungi azione» (apre/chiude il modulo); in cima al modulo l'interruttore «In uscita | In entrata» (default in uscita) che orienta le icone; lista dei tipi con una sola voce per tipo, senza testo di direzione; Meeting/Evento/Nota sempre presenti; cambiando direzione il tipo resta; aprendo un'azione esistente il modulo si apre da solo; dopo il salvataggio torna il solo pulsante.

- 2026-11-25 (sera) · Contatto dell'azione a 4 tasti: Ultimo (dallo storico, preselezionato) · Contatti del deal (checkbox) · Contatti dell'azienda (checkbox) · + Nuovo; più contatti per azione. Pulsante «Aggiungi azione» con fulmine e stato aperto evidenziato; colonna sinistra più larga con barra di scorrimento riservata. Scheda deal: «Ultime azioni» e pulsante «Aggiungi/Gestisci azioni» in colore accento (hover: contorno, icona e testo in accento).

- 2026-11-25 (sera) · Fatta / Non fatta per TUTTE le azioni (note incluse): campo «Stato» nel modulo (default Fatta; Da fare se la data è futura, finché non lo si cambia a mano), badge «Fatta» nelle righe, pulsante «Non fatta» sulle fatte e «Fatta» sulle non fatte (la data non cambia).

- 2026-11-25 (notte) · **Azioni 2 (prova)**: nuova area (icona calendario nella colonna delle aree), accanto ad Azioni e al calendario dei deal, che restano intatti. Si apre sul **Calendario** (mese/settimana, «+» su ogni giorno per una nuova azione alla data, clic su un'azione per modificarla) e ha la vista **Agenda** a tre colonne: Da fare · In attesa (inviti/messaggi in uscita senza risposta) · Fatte. Filtri: Mostra (Da fare, In attesa, Fatte, Non fatte, Annullate), assegnata, pipeline, status, canale, tipo, direzione, esito, periodo (solo Agenda). Raggruppamenti (solo Agenda, dentro ogni colonna): pipeline e status, assegnata, tipo, nessuno; quello per scadenza non c'è. Verifica: `strumenti/verifica_crm_azioni2.py`.
- Cambiando visualizzazione (Elenco/Pipeline/Calendario/Bacheca) l'anteprima del deal si chiude.

- 2026-11-25 (notte) · «+ Nuovo» contatto, nel modulo azione: apre il popup «Nuovo contatto» (deal precompilato e bloccato; nome, cognome, azienda, ruolo). L'azienda si sceglie tra quelle del deal, le altre, oppure «+ Nuova azienda…» che apre il popup «Nuova azienda» (nome, tipo, settore, città, sito: niente contatti, niente altri annidamenti; l'azienda viene creata solo al salvataggio del contatto). Il contatto è creato in anagrafica, legato all'azienda, aggiunto ai contatti del deal (e l'azienda alle aziende del deal) e selezionato nell'azione. Blocca i doppioni per nome. Regola per i futuri punti d'ingresso (azienda nuova da un deal → contatto): `apriNuovoContatto({azFissa})` non permette di creare altre aziende. Verifica: `strumenti/verifica_crm_nuovo_contatto.py`.

- 2026-11-25 (notte, 2) · **Stati semplificati**: «non fatta» = «da fare» (lo stato «Non fatta» non esiste più: chi lo aveva torna «Da fare»; la data passata la rende «Scaduta»). **Le azioni annullate non esistono: si eliminano** («Elimina azione», con «Annulla» nel toast per tornare indietro).
- **Azioni 2**: viste Agenda · Settimana · Mese (di partenza: Mese). Agenda = 3 colonne (Da fare · In attesa · Fatte), ognuna divisa per **giorno** (numero, giorno della settimana, Oggi/Domani/Ieri, intestazione di mese). Interruttore **Tutte | Scadute | Future** in barra, valido in tutte le viste (Scadute = da fare con data passata; Future = data futura). Nell'Agenda niente filtri di stato e niente raggruppamenti diversi dal giorno; nella Settimana/Mese restano «Mostra: Da fare, In attesa, Fatte».

- 2026-11-25 (notte, 3) · Agenda di Azioni 2 rifatta come **righe-giorno**: una riga per giorno che attraversa le tre colonne (Da fare · In attesa · Fatte) con la linea di separazione continua; un solo scorrimento, intestazione colonne fissa; pulsante **Oggi** (e all'apertura dell'Agenda) porta la riga di oggi subito sotto l'intestazione (la riga di oggi c'è sempre, anche vuota).

## 2026-11-25 — Agenda: Oggi sticky, apertura su oggi, drag & drop
- Bottone "Oggi" nello stile dei bottoni del calendario, fisso in alto insieme all'intestazione delle colonne.
- Tolto il bordo colorato in testa alle colonne.
- L'agenda si apre su oggi (salvo scorrimento successivo).
- Trascinando un'azione in un'altra colonna cambia lo stato (Da fare / In attesa / Fatte), con "Annulla" nel toast.

## 2026-11-25 — Trascinamento su riga e colonna; date mancanti
- Il trascinamento in Agenda cambia il giorno (riga) e lo stato (colonna). Il giorno cambia mantenendo l'ora; senza ora, 09:00. Un giorno futuro è consentito solo in «Da fare».
- Migrazione una tantum (crm_azdata_v1): le azioni da fare senza data hanno oggi alle 23:00.

## 2026-11-25 — Esito a 3 voci, risposta/fail, win/fail nelle pipeline
- Esito dell'azione: In attesa · Risposta · Fail (menu unico). Positivo/negativo eliminati.
- Popup "Registra risposta" (tipo, data, testo, tendina stato del deal); "Fail": messaggio obbligatorio = motivo del fail; il deal passa allo stato di fail.
- Fail a mano dalla scheda: la descrizione delle cause diventa anche una nota (azione) collegata.
- Scheda del deal in fail: blocco rosso con motivo e azione/nota che l'ha generato.
- Pipeline: esattamente uno stato di win e uno di fail (scelti da elenco o creati sul posto); colonne rinominabili.
- Elenchi di stati: win con V verde, fail con divieto rosso.

## 2026-11-25 — Prospect obbligatorio, avvisi di forzatura, risposte in entrata
- Registra risposta: solo tipi in entrata. Se il deal è in Prospect, lo stato proposto è lo step dopo (modificabile).
- Nuova azione: tendina "Stato del deal" (con azione in entrata e deal in Prospect propone lo step dopo).
- Prospect obbligatorio in ogni pipeline (primo stato, non rinominabile né eliminabile). Schema base: Prospect, In corso, Vinto, Perso.
- Avviso con conferma quando si cambia stato a un deal vinto/perso o si riporta in Prospect un deal con azioni in uscita. Se confermi: nota "Forzatura" nel deal + registro crm_forzature. Annullando lo spostamento, la forzatura viene tolta.

## 2026-11-25 — Intestazioni Prospect/Win/Fail; Prospect rinominabile
- Intestazioni delle tre colonne speciali in pipeline: Prospect grigio a contrasto col tema (chiaro: grigio chiaro/testo nero; scuro: grigio scuro/testo chiaro), Win verde brillante/testo nero, Fail rosso brillante/testo bianco; titoli in grassetto. Solo le intestazioni.
- Il Prospect è il primo stato della pipeline (non più il nome fisso): si può rinominare, non eliminare né spostare.

## 2026-11-25 — Regole su date e stati; Agenda per giorno dal più recente
- «In ritardo» / «Programmata»: campo derivato per le azioni da fare, calcolato sulla scadenza (non salvato). Sostituisce «Scaduta».
- Azioni in entrata: mai future e sempre già avvenute (mai «da fare»). Se provi a salvarne una con data futura appare un avviso: si può solo impostare la data ad adesso o cambiarla. Anche il trascinamento e «Ripristina» sono bloccati per le azioni in entrata.
- Un'azione futura non può essere «fatta»: se la scegli a mano con data futura l'avviso obbliga a portare la data a oggi o prima. Con «Fatta» sul pulsante, la data diventa adesso.
- Migrazione una tantum (crm_azdata_v2): in entrata future/da fare → fatte; fatte con data futura → data di esecuzione o adesso. Sui dati attuali: 0 casi.
- Agenda: giorni dal più recente al meno recente («Senza data» in fondo); un solo interruttore «Mostra future» nella barra fissa (le future stanno solo in «Da fare»); filtro Tutte/Scadute/Future nascosto in Agenda (resta in Settimana e Mese); frecce ▲▼ per scorrere un giorno alla volta. Restano filtri e raggruppamenti.
- DA AFFRONTARE: fasce orarie degli utenti e relative scadenze (ora oggi si usa l'orologio del browser; serve un fuso orario per utente).
- Tolto il pulsante «Rimanda…» dalle azioni (residuo): la data si cambia trascinando o modificando.
- Agenda di Azioni 2: righe senza pulsanti; lo stato si cambia solo trascinando; cliccando la riga si apre la modifica dell'azione.

## Forzature = «Cambio di rotta» (26/11 pomeriggio)
Una **forzatura** non è più una nota: è un'**azione di sistema** (tipo `forz`, «Cambio di rotta») che nasce **solo in automatico** quando un evento cambia rotta a un deal. Non si crea a mano, non si modifica, non si cancella (resta valido il toast «Annulla» subito dopo l'operazione).
- **Aspetto**: icona con due frecce incrociate, riga/tessera violetta, badge «Automatica». Compare nello storico del deal; **non** in Agenda, né nel calendario dei deal; **non** conta come attività commerciale (non toglie lo stato «Fermo»).
- **Contenuto**: titolo della casistica (`oggetto`), «Da … a …» (`mod`), **motivo scritto da chi forza** (`testo`, obbligatorio) e struttura `fz {k, da, a}`.
- **Casistiche già attive**: Deal riaperto dopo la vittoria · Deal riaperto dopo il fail · Esito cambiato su deal chiuso (vinto ↔ perso) · Ritorno in Prospect (ora anche con sole comunicazioni ricevute, non solo con azioni in uscita) · Cambio di pipeline (motivo obbligatorio nel popup «Sposta»; anche quando una pipeline viene eliminata: motivo automatico) · Risposta annullata · Fail annullato (da esito sulla riga o trascinando in Agenda; dal form dell'azione l'esito risposta/fail non si cambia più).
- **Ancora da fare**: Follow-up annullato e Fail annullato della ricevuta, che dipendono dalla riprogettazione delle azioni in entrata (non ancora realizzata).
- Le vecchie note «Forzatura» sono state convertite una tantum (`crm_azdata_v3`).
- Convenzione: annullare non cancella mai il passato (nessun cambio retroattivo): si aggiunge un nuovo «Cambio di rotta».

## Azioni in entrata (ricevute) — nuovo modello (26/11 pomeriggio)
Sostituisce «Da riprendere / Ripresa» e l'interruttore Ripresa (tolti).
- Una ricevuta nasce sempre **«In attesa di risposta»** (azione da fare con data di oggi o passata; le date future restano vietate). Non esiste «In ritardo» per le ricevute. Sta nella colonna/lista **Da fare** e non fa scadere il deal.
- Selettore a tre voci sulla ricevuta (nel pannello del deal; in Agenda le righe non hanno pulsanti): **Lascia in sospeso** (voce di partenza, non fa nulla) · **Follow-up** · **⛔ Fail**.
  - **Follow-up** apre il form di una nuova azione in uscita collegata. Salvando, la ricevuta diventa fatta (`chiusa = followup`).
  - **Fail** apre un popup con il motivo precompilato dal testo ricevuto: il deal passa allo stato di fail, la ricevuta si chiude (`chiusa = fail`) e resta come causa.
- **Nuovo form di azione**: se il deal ha ricevute da rispondere compare «Chiudi anche le ricevute in attesa di risposta» con un interruttore per ciascuna. Di default **acceso** per comunicazioni e incontri, **spento** per note ed eventi; la ricevuta da cui arrivi con Follow-up è sempre accesa. Salvare una nuova azione chiude le ricevute accese.
- **Tornare indietro** (Lascia in sospeso su una ricevuta già chiusa) = «Cambio di rotta» con motivo obbligatorio: «Follow-up annullato» / «Fail annullato». L'azione di follow-up creata resta; lo stato del deal non cambia da solo.
- «Registra risposta» su un'azione in uscita crea una ricevuta **In attesa di risposta** (la risposta negativa/fail resta chiusa).
- Una ricevuta non si sposta di colonna trascinandola in Agenda (solo cambio di giorno, mai nel futuro).
- Conversione una tantum (`crm_azdata_v4`): ricevute già seguite da un'azione successiva → chiuse (follow-up); le altre → In attesa di risposta; deal chiusi → invariate. (Sui dati reali: nessuna ricevuta, quindi nessun effetto.)
- Rinominato **«Sospeso» → «Standby»** (solo il nome: scheda, tessere, tooltip).
- Test: `strumenti/verifica_crm_ricevute.py`.
- Nel pannello «Azioni e task» un'azione esistente si apre in **visualizzazione** (occhio); la **matita** abilita la modifica. L'azione aperta è evidenziata nello storico.

## Disposizione del pannello «Azioni e task» (26/11, bozza)
Una sola disposizione (dal 27/11 la «classica» è stata eliminata, insieme al pulsante e alla preferenza salvata `crm_azp_lay`):
- **Azione attuale in cima:** azione attuale in cima a tutta larghezza (interruttore Da fare ⇄ Fatta a sinistra, fuori dal riquadro; occhio/matita nel riquadro; tipo, direzione, badge, data, contatti, azienda, assegnata a, esito, testo). In modifica il modulo si apre sotto il riquadro, con i pulsanti Ultimo / Contatti del deal / Contatti dell'azienda / + Nuovo. Sotto: «Storico azioni precedenti».
Da decidere con Paolo: come distribuire comandi e visualizzazione tra le due aree.

- Storico (disposizione nuova): toggle a tutta larghezza, chiuso di default; aperto mostra la lista su più colonne al posto di azione attuale e modulo.

- Rinomina: «Testo» → «Descrizione» (obbligatoria per i tipi che lo richiedono); «Ultimo» → «Ultimo contatto».

- Agenda: colonna unica «Da fare / In attesa» + «Fatte»; ricevute aperte in «In attesa»; regole di trascinamento come in MODIFICHE_25-26_NOV.md.

- «In attesa» in Agenda = solo ricevute aperte; le uscite fatte stanno in Fatte (con badge esito).

## 2026-11-26 (sera, tardi) — Agenda a colonna singola e «In attesa di follow up»
- Colonne totali sempre due: «attive» (Da fare + ricevute aperte + deal senza follow up) e «Fatte». Con «Mostra solo task list» (ex «Nascondi azioni completate» resta solo la prima.
- Quattro filtri a pallino con contatore in testa alla colonna di sinistra: **Tutte · Da fare · Senza risposta · In attesa di follow up**.
- **«In attesa di follow up»** è uno stato derivato per deal: deal aperto (non vinto/perso/standby/«Non assegnati»), ultima azione fatta, nessuna azione programmata dopo e nessuna ricevuta aperta. Salvare un'azione fatta senza seguito è permesso: il deal entra in questa lista finché non si fissa un'azione successiva o lo si chiude.
- Un deal **vinto o perso** è chiuso: non è mai «da fare», «in attesa di risposta» né «in attesa di follow up»; le sue azioni restano solo tra le fatte.

## 2026-11-27 — Standby del deal dal modifica-task
- Pulsante nel modulo di modifica di un'azione: «Metti il deal in standby» / «Togli dallo standby». Motivo obbligatorio in entrambi i casi (popup «Attenzione»).
- Ogni passaggio crea una nota di sistema «Cambio di rotta» (tipi «Deal in standby» e «Standby tolto»), uguale per forma alle altre; togliendo lo standby la nota riporta anche il vecchio motivo, che altrimenti andrebbe perso.
- Il deal in standby non compare tra i «Senza follow-up» e non ha il pulsante se è vinto o perso.
- Aperto: l'interruttore Standby nella scheda del deal (che c'era già) per ora NON crea la nota «Cambio di rotta».

## 27/11 — Settimana a fasce orarie
Griglia 07–23 con fasce "Senza orario" (in alto) e "Prima delle 7" (compressa). Chip = ora · prospect · pipeline · azione. Limite 3 chip per cella, poi "+N altri" espandibile. Doppio clic sulla fascia crea un'azione a quell'ora. Il 23:00 della migrazione `crm_azdata_v1` è trattato come "senza orario".

## 27/11 — Gestita / non gestita (collegamenti)
Un'azione è gestita se un'azione successiva la elenca in `lega` (follow-up per le uscite, risposta per le ricevute). Nel form di nuova azione il blocco «Gestisce le azioni precedenti» (riga compatta + Cambia → checkbox) scrive questi collegamenti. Se l'azione successiva viene annullata, la precedente torna non gestita e il deal riceve la nota automatica «Azione annullata». Fail, Win e Standby restano eventi del deal innescati dall'azione.

Nota 27/11 (pulizia): non esistono più i campi `esito`, `chiusa`, `chiusaDa` salvati; `esitoDi(a)` e `chiusaDi(a)` sono calcolati dai collegamenti (`lega`). Una ricevuta è «senza risposta» se nessuna azione la gestisce e il deal è aperto.

## 27/11 — Agenda: intestazioni, badge «in debito», hover
- Intestazioni «Attive» e «Fatte» identiche (altezza 40px, stesso sfondo, bordo e corpo del titolo). Filtro selezionato: un solo contorno pulito, niente doppio anello.
- Badge a tre colori, tutti allineati a destra della tessera: IN RITARDO (ambra) · MANCA FOLLOW-UP (rosso) · ATTENDE RISPOSTA (viola). Il pallino della pillola «Senza risposta» è ora viola, coerente col badge.
- Hover: il badge si inverte (colore pieno) e propone l'azione opposta: IN RITARDO → «Segna fatta» · MANCA FOLLOW-UP → «Crea follow-up» · ATTENDE RISPOSTA → «Crea risposta». Larghezza fissa (nessun salto di layout). **Per ora il clic non fa nulla.**
- **DA GESTIRE**: cosa succede dopo il clic sul badge (i passi successivi: apertura del pannello con follow-up/risposta già collegato, segnare fatta con relativo follow-up, ecc.). Da decidere con Paolo.
- Codice: `bdg()` in `azioni.js` (markup `.az-b.hv` con `.b1`/`.b2`), blocco finale di `crm.css`. Backup: `strumenti/azioni_js_v46.bak`, `crm_css_v46.bak`. Script di prova: `strumenti/shot_agenda.py` (screenshot con hover).

## 27/11 — Agenda: «Da gestire», interruttori rinominati, intestazioni
- La colonna sinistra si chiama **«Da gestire»** (prima «Attive»). Le pillole filtro restano Tutte · Da fare · Senza risposta · Senza follow-up.
- Interruttori sopra le colonne: «Nascondi azioni completate» → **«Mostra solo task list»** (di default spento: si vedono entrambe le colonne; acceso nasconde «Fatte»); «Mostra azioni future» → **«Mostra anche azioni future»** (spento di default).
- Intestazioni su due righe: titolo in alto a sinistra, stesso margine in «Da gestire» e «Fatte» (prima «Fatte» era attaccato al bordo); pillole sotto, allineate a destra, con più padding interno (2px 7px) e poca distanza (4px). Una riga sola non ci stava: titolo + 4 pillole superano la larghezza della colonna a 1500 px. Se si vuole una riga sola: accorciare le etichette delle pillole.
- Le due intestazioni hanno sempre la stessa altezza (si stira «Fatte»).
- Backup: `strumenti/azioni_js_v47.bak`, `crm_css_v47.bak`. Script: `strumenti/misura_header.py` (misure e screenshot a 1500/1366/1280).

## 27/11 — Pulizia pannello e filtri Agenda; hover corretto
- **Disposizione «classica» del pannello eliminata**: via il pulsante «Disposizione: …» dall'intestazione, la variabile `LAY`, le diramazioni nel codice, la regola CSS `#azLay` e la chiave `localStorage.crm_azp_lay` (viene cancellata all'avvio anche se era rimasta salvata). Il pannello ha solo la disposizione con l'azione attuale in cima.
- **Hover dei badge (correzione)**: IN RITARDO → «**Gestisci**» (prima avevo scritto «Segna fatta» per un'errata lettura), MANCA FOLLOW-UP → «Crea follow-up», ATTENDE RISPOSTA → «Rispondi». Il clic continua a non fare nulla; gli step successivi sono da definire.
- **Filtri della colonna sinistra in Agenda**: tolti «Tipo» ed «Esito» (restano Assegnata a, Pipeline, Status del deal, Canale, Direzione). In Agenda un eventuale valore di Tipo/Esito rimasto dalle altre viste non filtra più. In Settimana e Mese restano.
- **DA GESTIRE**: filtri coerenti per Agenda, Settimana e Calendario (oggi diversi tra le tre viste).
- Backup: `strumenti/azioni_js_v48.bak`, `crm_css_v48.bak`, `CRM_html_v48.bak`.

## 27/11 — Avviso «segna come completata» e titolo «(Follow-up)»
- Segnare **Fatta** un'azione in uscita da fare (interruttore o trascinamento in «Fatte») mostra prima un avviso: «Per ogni azione segnata come completata è necessario stabilire uno step successivo (follow-up). Sei sicuro di volerla segnare come completata?», (la casella «Non mostrare più» è stata tolta, vedi sotto).
- **Annulla**: l'azione resta da fare, non cambia nulla. **Sì**: l'azione diventa fatta e si apre il pannello di nuova azione già collegata alla precedente.
- Titolo del pannello aperto in questo modo: «… (Follow-up)» in coda. È solo un'indicazione a video (`PN.suff`), non viene salvata né compare nello storico.
- L'avviso non compare quando non serve un seguito (deal chiuso, in standby, azione annullata) e non riguarda le ricevute (hanno già Follow-up / Fail).
- Aperto: creando un'azione già «fatta» non si propone ancora il follow-up.
- Codice: `confermaFatta()` e `servSeguito()` in `azioni.js`, finestra `#cfD` in `CRM.html`/`crm.css`. Test: `strumenti/verifica_crm_conferma_fatta.py`. Backup: `strumenti/azioni_js_v49.bak`, `CRM_html_v49.bak`.

## 27/11 — Follow-up: avviso sempre, «Fissa follow-up», badge senza hover nel pannello
- **Avviso «segna come completata» sempre attivo**: tolta per ora la casella «Non mostrare più» (e cancellata la chiave `crm_az_cf`). L'avviso compare ogni volta che una azione in uscita da fare diventa fatta.
- **Anche dal modulo di modifica** (stato Fatta + «Salva» su un'azione da fare): stesso avviso e, con «Sì», dopo il salvataggio si apre il pannello del follow-up già collegato, con titolo «(Follow-up)». Prima da lì non compariva nulla (era il buco segnalato da Paolo).
- **«Fissa follow-up»** (banner «Senza follow-up» nel pannello dell'azione): usa lo stesso pannello di «segna fatta» (collegato all'ultima azione senza seguito, titolo «(Follow-up)», data predefinita domani 09:00) invece del vecchio modulo senza collegamenti.
- **Badge nel pannello dell'azione singola**: «Manca follow-up», «In ritardo» e «Attende risposta» sono solo etichette, senza hover (c'è già il pulsante «Fissa follow-up»). L'hover resta sulle tessere di Agenda e liste.
- Aperto: creando direttamente un'azione già «fatta» non si propone ancora il follow-up.
- Test: `verifica_crm_conferma_fatta.py` esteso (modulo di modifica, Fissa follow-up, badge senza hover). Backup: `strumenti/azioni_js_v50.bak`.

## 27/11 — Pannello: nuova azione in disposizione orizzontale
- Anche **la creazione di una nuova azione** (compreso il follow-up proposto dopo «segna fatta» e «Fissa follow-up») usa la disposizione orizzontale: il modulo sta a tutta larghezza in cima (nel box `#azPE`), lo storico è a scomparsa sotto (chiuso all'apertura). Prima solo l'azione già esistente era orizzontale; la nuova restava a due colonne (modulo a sinistra, storico a destra).
- Nel modulo di creazione resta visibile l'interruttore «Stato» (Da fare/Fatta), che sulle azioni esistenti è invece nella barra in alto.
- Checklist «Gestisce le azioni precedenti»: interruttore, testo e «Visualizza» sulla stessa riga.
- Test: i controlli che cliccano le righe dello storico aprono prima lo storico (`strumenti/verifica_crm_*.py`); `collegamenti` aggiornato per l'avviso «segna come completata». Backup: `strumenti/azioni_js_v51.bak`, `crm_css_v51.bak`.
- Nota: con una ricevuta appena creata il modulo successivo parte su «In entrata» (la direzione resta quella usata per ultima) e la checklist non compare finché non si torna su «In uscita».

## 27/11 — Risposte: gestione analoga al follow-up
- Ricevuta senza risposta (ATTENDE RISPOSTA): sulla tessera (Agenda, liste) all'hover il badge si inverte e propone «**Rispondi**» (il clic non fa ancora nulla, come per gli altri badge). Nel pannello dell'azione singola il badge è solo un'etichetta e compare il banner «Senza risposta» con il pulsante «**Crea risposta**» (come «Fissa follow-up» per le uscite).
- «Crea risposta» e il pulsante «Follow-up» della ricevuta aprono la nuova azione in uscita già collegata alla ricevuta, con titolo del pannello «… (**Rispondi**)» (solo a video, non salvato).
- Test: `strumenti/verifica_crm_rispondi.py` (nuovo). Backup: `strumenti/azioni_js_v52.bak`.
- Nota: il pulsante «Follow-up» nel selettore della ricevuta (Lascia in sospeso · Follow-up · Fail) conserva il nome; il badge della ricevuta chiusa resta «✔ Follow-up». Da uniformare se si vuole un solo termine per «risposta».

## 27/11 — Blocco unico «Gestisce le azioni precedenti»
- Al posto delle due righe «Risponde a» / «Conta come follow-up di» c'è **un solo blocco**, che compare solo se il deal ha azioni precedenti non gestite (ricevute senza risposta e azioni in uscita senza follow-up).
- Con **una sola** azione non gestita: una riga con interruttore, etichetta «Risposta a» o «Follow-up di», data e anteprima del testo (140 caratteri).
- Con **più azioni**: riga compatta di riepilogo («Follow-up di Nota del 09/09/2026» / «2 azioni selezionate (su 3)») e pulsante **Cambia**, che apre l'elenco con una **checkbox per riga** (più recente in alto). «Visualizza» non esiste più: l'anteprima del testo è già sotto ogni riga. Si possono spuntare una, alcune o tutte: quelle spuntate vengono scritte in `lega` della nuova azione.
- **Preselezione**: aprendo da «Crea risposta» / «Follow-up» della ricevuta si spunta solo quella ricevuta; negli altri casi (Aggiungi azione, Fissa follow-up, dopo «segna fatta») si spunta solo l'**ultima azione in uscita non gestita**; le ricevute restano spente finché non le spunti.
- Titolo (solo a video): con la selezione corrente il suffisso è «(Rispondi)» se tra le spuntate c'è una ricevuta, altrimenti «(Follow-up)»; se il pannello è stato aperto con un suffisso esplicito resta quello.
- **Storico già aperto** quando si apre il pannello di un deal (prima di «Aggiungi azione»), con il toggle per chiuderlo.
- Test: `strumenti/verifica_crm_prec_unico.py` (nuovo); `collegamenti` aggiornato (etichette «Follow-up di» / «Risposta a», anteprima al posto di Visualizza). Backup: `strumenti/azioni_js_v53.bak`, `crm_css_v52.bak`.

## 27/11 — Contatto dell'azione: selezione indipendente dalla lista
- Le schede «Ultimo contatto · Contatti del deal · Contatti dell'azienda · + Nuovo» sono ora **in riga** (pillole) e l'elenco è un riquadro con righe evidenziate al passaggio e per i contatti spuntati (prima: pila verticale di tasti).
- **La scelta non cambia consultando un'altra lista**: cambia solo spuntando o togliendo una checkbox (prima «Ultimo contatto» sostituiva la selezione).
- Le liste sono **complete**: «Ultimo contatto» mostra l'ultimo contatto del deal come checkbox; «Contatti del deal» tutti i contatti del deal (più eventuali scelti da fuori); «Contatti dell'azienda» i contatti del deal e quelli degli altri deal della stessa azienda. Un contatto già scelto compare sempre spuntato in ogni lista che lo contiene.
- Il contatto creato con «+ Nuovo» si aggiunge alla selezione (prima la sostituiva).
- Test: `strumenti/verifica_crm_contatti_sel.py` (nuovo); script di controllo visivo `shot_contatti.py`. Backup: `azioni_js_v54.bak`, `crm_css_v53.bak`.

## 27/11 — Badge fissi negli storici
- Nello storico del pannello (righe delle azioni precedenti del deal) i badge «In ritardo», «Manca follow-up», «Attende risposta» sono **etichette fisse**: niente hover, niente testo alternativo, non cliccabili. L'hover resta solo sulle tessere dell'Agenda e delle liste. Nel pannello della singola azione erano già fissi.
- Test: `strumenti/verifica_crm_badge_storico.py` (nuovo). Backup: `azioni_js_v55.bak`.

## 27/11 — Deal in standby (e non assegnati): le ricevute non sono più «Senza risposta»
- Una ricevuta resta «in attesa di risposta» solo se il deal è **attivo** (aperto, assegnato, non in standby), come già per «Manca follow-up» sulle uscite. Con il deal vinto, perso, **in standby** o non assegnato la ricevuta non è più «Attende risposta»: niente badge, niente banner «Senza risposta», fuori dalla colonna «Da gestire» e dal conteggio «Senza risposta». Riprende a contare quando il deal torna attivo.
- Backup: `azioni_js_v56.bak`.

## 27/11 — Agenda: «Da gestire» / «Gestite» e trascinamento
- La colonna destra dell'Agenda si chiama **«Gestite»** (prima «Fatte») e contiene tutto ciò che non è «da gestire». L'interruttore in alto è **«Mostra solo azioni ancora da gestire»** (prima «Mostra solo task list»; spento di default; acceso nasconde «Gestite»). «Mostra anche azioni future» invariato. In Settimana/Mese i filtri restano «Fatte» ecc.
- **Trascinamento sempre possibile** tra le due colonne, anche per le azioni «Manca follow-up» (prima non erano trascinabili). Il percorso dipende dallo stato dell'azione:
  - **Da gestire → Gestite**: azione da fare → avviso «segna come completata» e, se confermi, pannello del follow-up già collegato; uscita **senza follow-up** → pannello del follow-up già collegato «(Follow-up)»; ricevuta **senza risposta** → pannello «(Rispondi)». Se annulli, l'azione resta dov'era.
  - **Gestite → Da gestire**: azione fatta non gestita → torna «da fare»; azione **già gestita** (ha un follow-up o una risposta collegati) → **riapertura per forzatura**: l'azione successiva resta (non viene annullata), si toglie solo il collegamento (`lega`) e nello storico del deal compare la nota di sistema «Azione riaperta» («Gestita» → «Senza follow-up» / «Senza risposta»); l'azione torna in «Da gestire». Con «Annulla» (toast) si ripristina. Non si riapre un fail né un'azione di un deal non attivo (chiuso, standby, non assegnato): messaggio breve.
  - Stessa colonna: si cambia solo il giorno.
- Test: `strumenti/verifica_crm_agenda_gestite.py` (nuovo); `agenda_dnd` aggiornato (un'azione già gestita trascinata a sinistra ora si riapre per forzatura invece di tornare «da fare»). Backup: `azioni_js_v57.bak`, `crm_css_v54.bak`.
- Nota: le azioni da fare di deal **chiusi** restano fuori dall'Agenda (non sono in nessuna delle due colonne), come prima.

## 27/11 — Barra comune di filtri (Agenda, Settimana, Mese)
- I filtri dell'intestazione «Da gestire» non stanno più nella colonna: sono in una **barra comune** sopra le viste, **dopo la navigazione** (frecce e «Oggi», con il titolo del periodo in Settimana/Mese) e **prima delle due spunte**: **Tutte · In scadenza oggi · Scadute · Senza risposta · Senza follow-up**, ciascuno con il suo conteggio. Le due spunte «Mostra solo azioni ancora da gestire» e «Mostra anche azioni future» stanno nella stessa posizione in tutte e tre le viste. Le intestazioni di colonna dell'Agenda sono ora semplici: «Da gestire n» e «Gestite n».
- Significato: **In scadenza oggi** = azioni da fare con data di oggi; **Scadute** = da fare già scadute (in ritardo); **Senza risposta** = ricevute aperte; **Senza follow-up** = uscite fatte senza seguito. In **Agenda** il filtro agisce sulla sola colonna «Da gestire» (come prima); in **Settimana e Mese** agisce su tutte le azioni mostrate.
- Il vecchio filtro **Tutte / Scadute / Future** di Settimana e Mese è stato **tolto**. Il filtro scelto (`ft`) è uno solo e resta cambiando vista; il valore vecchio «Da fare» viene letto come «Tutte».
- Le due spunte ora funzionano **anche in Settimana e Mese**: di default le azioni future non si vedono (in tutte le viste) finché non si accende «Mostra anche azioni future»; «Mostra solo azioni ancora da gestire» nasconde le gestite. I conteggi dei filtri non dipendono dal filtro attivo.
- Test: `strumenti/verifica_crm_barra_filtri.py` (nuovo); `azioni2`, `agenda_dnd`, `agenda_regole` aggiornati. Backup: `azioni_js_v58.bak`, `crm_css_v55.bak`, `CRM_html_v50.bak`.

## 27/11 — Filtri a checkbox combinabili
- I cinque filtri della barra comune sono **checkbox**. «**Tutte**» (acceso di default, e quando nessun altro è acceso) significa tutto e **spegne gli altri**; accendere uno dei quattro filtri (**In scadenza oggi · Scadute · Senza risposta · Senza follow-up**) spegne «Tutte»; si possono accendere **più filtri insieme** e il risultato è la **somma (unione)** delle liste; spegnendo l'ultimo si torna a «Tutte». Vale in Agenda (sulla colonna «Da gestire»), Settimana e Mese; la scelta resta cambiando vista e dopo il ricaricamento (`fs` in `crm_az2`; il vecchio valore singolo `ft` viene letto come un solo filtro acceso).
- Test: `verifica_crm_barra_filtri.py` esteso (6b–6f); `agenda_dnd` e `azioni2` adattati. Backup: `azioni_js_v59.bak`, `crm_css_v56.bak`.


## Sezione Azioni unica (27 nov)
- La vecchia sezione Azioni (fulmine) è stata eliminata del tutto, compreso lo stato salvato `crm_az_vista`. Resta una sola area «Azioni» (ex «Azioni 2 (prova)»): Agenda · Settimana · Mese.
- Il pulsante sta nel menu a sinistra subito sotto Deal; l'icona è il calendario con il fulmine sovrapposto.
- La vista Calendario dei deal è stata tolta: nei deal restano Elenco, Pipeline, Bacheca (il tasto rapido 3 = Bacheca).
- Test: `verifica_crm_azioni` e `verifica_crm_calendario_nuovo` ritirati (.obsoleto); gli altri usano `#rAzioni`.


## «Gestisci deal» nel pannello azione (27 nov)
- Nel modulo di modifica di un'azione, sotto Da fare/Fatta: «Gestisci deal: <nome> · <Aperta/Vinto/Perso/In standby> · <pipeline>» e sotto i tre pulsanti Vinta, Persa, Standby.
- Vinta/Persa spostano il deal nel suo stato di chiusura con i flussi esistenti (motivo e cifra; il fail lascia la nota). Standby usa il flusso già esistente col motivo obbligatorio. Deal chiuso: pulsanti disattivati. Pipeline «Non assegnati»: Vinta/Persa disattivati.
- Sostituisce il vecchio pulsante «Metti il deal in standby» (id `azStb` ora nel blocco).
- Corretto lo z-index di «Chiusura del deal» (70), che altrimenti si apriva dietro al pannello azione.
- Test: `verifica_crm_gestisci_deal.py`.

## Livelli delle finestre (27 nov, prova)
- Solo il livello più vicino (finestra in primo piano o, senza finestre, il pannello di lavoro) è a colori e bordato; il resto, pannello di lavoro compreso, è spento. Resta com'è la barra stretta delle aree. In `stile/stile-paolo.js/.css`.

## 28/11 — ultime decisioni (riassunto; dettaglio in `MODIFICHE_25-26_NOV.md`)
- **Standby dalla scheda** con la stessa traccia del pannello; poi l'interruttore della scheda è stato tolto e sostituito dalla tendina «Stato del deal».
- **«Attivati»** secondo stato obbligatorio; ogni azione di contatto su un deal in Prospect lo preseleziona.
- **Nuova azione sempre DA FARE**, con avviso se la si salva COMPLETATA; modulo sempre orizzontale; «Lista azioni associate» al posto di «Storico azioni precedenti».
- **Scadenza a giorni** («DA FARE oggi» per tutta la giornata, in ritardo dal giorno dopo) e **programmata = già gestita** (colonna «Gestite», in fondo all'Agenda).
- **Modulo in scrittura**: sfondo inerte; uscita con modifiche non salvate; Invio salva.
- **Storico in ordine discendente** nella scheda del deal e nel pannello azione; nella scheda badge e comandi attivi, nel pannello tessere che si aprono con un clic.
- **Tendina «Stato del deal»** (Aperto / Standby / Vinto / Perso) nel pannello azione e in fondo alla scheda.
- **Diciture**: DA FARE / COMPLETATA ovunque; «Variazione manuale» al posto di «Cambio di rotta».
- **Azioni senza data**: data di creazione del deal e badge «DATA PRESUNTA».
- **Deal senza azioni**: non compaiono in Agenda; tolte le tessere «Nessuna azione» introdotte la mattina.
- **Agenda, filtro Pipeline «Tutte»**: include per ora anche i «Non assegnati».
- Punto aperto: la vista di apertura dell'area (lista lavori, voce AM).
