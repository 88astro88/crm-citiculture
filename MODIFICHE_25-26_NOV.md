# Modifiche realizzate — dal 25 al 28 novembre 2026

> **Cronologia.** Il titolo originale era «25 e 26 novembre 2026 (ultime 36 ore)» e il nome del file è rimasto quello; il contenuto arriva al 28/11, più la nota del 29/11 sulla documentazione. È storia: le voci restano scritte com'erano, con i nomi di allora («Cambio di rotta» = oggi «Variazione manuale»; «Da fare / Fatta / Fatte» = «DA FARE / COMPLETATA»; «Aperta / Vinta / Persa» = «Aperto / Vinto / Perso»; «Azioni 2» = area Azioni; «Sospeso» = «Standby»). Dove una voce è stata superata da una successiva c'è scritto tra parentesi. Lo stato di oggi: `MODELLO_E_REGOLE.md`, `ARCHITETTURA.md`.

## Pipeline
- **Categorie delle pipeline**: lista chiusa (Adozione, Location, Formazione), massimo 15, «Gestisci categorie» con rinomina trasversale. PIACENZA, SAN LUIGI, POLITECNICO = Adozione; GENOVA, MILANO = Location (MILANO creata con gli stati di PIACENZA).
- **Prospect obbligatorio** in ogni pipeline (primo stato, rinominabile, non eliminabile né spostabile). Schema base: Prospect, In corso, Vinto, Perso.
- **Esattamente uno stato di win e uno di fail** per pipeline, scelti da lista o creati sul posto, rinominabili; applicato una tantum alle pipeline esistenti.
- Negli elenchi di cambio stato: win in verde con ✔, fail in rosso con ⛔.
- **Intestazioni delle colonne** speciali: Prospect grigio a contrasto col tema, Win verde brillante con testo nero, Fail rosso brillante con testo bianco, titoli in grassetto.
- **Avvisi con conferma** se si cambia stato a deal vinti/persi o si riporta in Prospect un deal con azioni in uscita; le forzature sono registrate (nota + registro `crm_forzature`).
- **Fail**: il motivo è sempre mostrato nella scheda, con l'azione o la nota che l'ha generato; fail manuale dalla scheda chiede le cause e le salva come nota.
- **Deal in più pipeline**: i 5 importati sono stati separati (un deal per pipeline, copie con «copia di»); pulsante «Presente in altri N deal» con popup per azienda/contatto.

## Azioni (area con il fulmine, storico nel deal)
- **Registro unico** di log e cose da fare; catalogo tipi (LinkedIn, Facebook, Instagram, email, telefonata, SMS/WhatsApp, meeting, evento, nota; «Altro» eliminato), direzione uscita/entrata con icone a freccia.
- Azioni **solo sui deal**, data obbligatoria, contatto scelto con 4 tasti (Ultimo, Contatti del deal, Contatti dell'azienda, Nuovo); «Nuovo» apre il popup del contatto e, se serve, dell'azienda (senza scatole cinesi).
- **Scheda deal**: anteprima «Ultime azioni» e pulsante «Gestisci Azioni e Task» che apre il pannello (comandi a sinistra, storico a destra); la scheda non esce dallo schermo; intestazioni delle finestre fisse.
- **Data passata**: avviso e marcatura permanente «Inserita retroattivamente».
- **Stati semplificati**: Da fare · In attesa · Fatta; «non fatto» = da fare; le annullate si eliminano. **Esito** a tre voci In attesa · Risposta · Fail, con popup «Registra risposta» (solo tipi in entrata, tendina per cambiare lo stato del deal, da Prospect propone lo step dopo) e popup Fail (messaggio = motivo). Ogni nuova azione può cambiare lo stato del deal.
- **Azioni 2** (versione di prova): viste Agenda, Settimana, Mese; Agenda a colonne con «Oggi» fisso, apertura su oggi, aggiornamento al cambio di giorno, trascinamento che cambia stato (colonna) e giorno (riga); filtri e raggruppamenti.

## Regole su date e stati (sera del 25)
- **In ritardo / Programmata** derivato dalla scadenza (sostituisce «Scaduta»); «Rimanda…» eliminato.
- **Azioni in entrata** mai future né «da fare»; **nessuna azione futura già fatta** (avviso che obbliga a portare la data a oggi o prima). Migrazione una tantum `crm_azdata_v2` (0 casi).
- **Agenda**: giorni dal più recente, «Senza data» in fondo; interruttore «Mostra future» fisso in alto; frecce ▲▼ per scorrere un giorno alla volta; filtro Tutte/In ritardo/Future solo in Settimana e Mese; **righe senza pulsanti** (stato e giorno si cambiano trascinando, un clic apre la modifica).

## Oggi (26/11)
- **Interruttore «Fatta»** al posto del pulsante (menù dell'azione e righe dell'elenco del deal); interruttore **«Ripresa»** per le azioni in entrata.
- **Azioni in entrata «Da riprendere» / «Ripresa»** (v1 derivato: ripresa se c'è un'azione in uscita o programmata successiva, oppure a mano).
- **Agenda: switch «Solo task list»** (Da fare + In attesa + ricevute da riprendere) / **Tutto** (tre colonne, anche passate, fatte e ricevute).
- **Deal fermi**: badge «Fermo» su tessere/bacheca e banner con «Fissa un'azione» nella scheda (14+ giorni senza attività né azioni programmate; esclusi sospesi, chiusi e «Non assegnati»; oggi 22 deal su 396).

## Documentazione e test
- `AZIONI.md` con sezione «Stato attuale», `GUIDA_CRM.md` §17, `SCHEMA.md`, `LEGGIMI.md`, `QUESTIONI_APERTE.md` aggiornati; copie precedenti in `strumenti/doc_prima_26-11/`.
- Test in `strumenti/`: `verifica_crm_agenda_regole.py`, `verifica_crm_26nov.py`, `verifica_crm_agenda_dnd.py`, `verifica_crm_azioni.py`, `verifica_crm_azioni2.py` (tutti senza errori in console).
- Da fare ancora: `NOTE_PASSAGGIO_PYTHON.md`, fasce orarie degli utenti, avvisi su cambio pipeline e fail su deal chiuso.

## Forzature come «Cambio di rotta» (26/11 pomeriggio)
- Nuovo tipo di azione di sistema `forz` (automatico, immutabile, icona frecce incrociate, violetto, badge «Automatica»); fuori da Agenda e calendario, non conta come attività.
- Avviso «Attenzione» con **motivo obbligatorio** (pulsante disattivato finché non scrivi) per: vinto/perso riaperto, esito cambiato su deal chiuso, ritorno in Prospect (ora anche con sole comunicazioni ricevute), annullo risposta/fail.
- **Cambio di pipeline**: motivo obbligatorio nel popup «Sposta»; la traccia «Da «pipeline · stato» a «pipeline · stato»» resta nel deal; eliminando una pipeline ogni deal spostato riceve la traccia con motivo automatico.
- Vecchie note «Forzatura» convertite (`crm_azdata_v3`). Test: `strumenti/verifica_crm_forzature.py` (tutti i controlli ok, nessun errore in console). File modificati: `azioni.js`, `crm.js`, `crm.css`; copie in `strumenti/*_v20.bak`, `crm_js_v13.bak`, `crm_css_v17.bak`.
- Non ancora fatto: Follow-up/Fail annullato della ricevuta (dipendono dalla riprogettazione delle azioni in entrata).

## Azioni in entrata: riprogettazione (26/11 pomeriggio)
- Ricevuta sempre «In attesa di risposta»; selettore Lascia in sospeso · Follow-up · Fail; Fail con motivo precompilato; blocco «Chiudi anche le ricevute da rispondere» nel form (acceso per comunicazioni e incontri, spento per note ed eventi); tornare indietro = Cambio di rotta con motivo («Follow-up annullato», «Fail annullato»).
- «Registra risposta» crea una ricevuta In attesa di risposta. Tolti l'interruttore Ripresa e lo stato «Da riprendere». Conversione dati `crm_azdata_v4`.
- «Sospeso» → «Standby» in tutta l'interfaccia.
- Test `strumenti/verifica_crm_ricevute.py` (tutti i controlli ok, nessun errore in console). Backup: `strumenti/azioni_js_v21.bak`.
- (26/11) Interruttore Da fare ⇄ Fatta: la scelta non attiva sta opaca a sinistra; niente badge «Fatta» quando c'è l'interruttore (resta in Agenda, dove le righe non hanno pulsanti). Il badge «Follow-up» ha la spunta verde ✔.
- (26/11) Badge «IN RITARDO»: a destra, maiuscolo, bordo e testo nel colore di dettaglio, sfondo trasparente.
- (26/11) Pannello «Azioni e task»: un'azione esistente si apre in sola visualizzazione (pulsante occhio); la matita abilita la modifica. L'azione aperta a sinistra è evidenziata (bordo) nello storico a destra. Test: strumenti/verifica_crm_vista_modifica.py.
- (26/11) Pannello «Azioni e task», colonna destra: in cima «Azione attuale» (quella aperta a sinistra), sotto «Storico azioni precedenti» con le altre azioni del deal.
- (26/11) BOZZA «Disposizione nuova» del pannello «Azioni e task»: l'azione attuale è una barra a tutta larghezza in cima (interruttore Da fare ⇄ Fatta fuori dal riquadro, a sinistra; occhio/matita nel riquadro; tutti i dettagli, compresi contatti, contatti del deal e azienda); in modifica il modulo si apre sotto, con Ultimo / Contatti del deal / Contatti dell'azienda / + Nuovo come prima; sotto, «Storico azioni precedenti». Il contenuto «contatti» non è cambiato. Il pulsante «Disposizione: nuova / classica» nell'intestazione del pannello torna alla disposizione di prima (scelta salvata in `crm_azp_lay`, valori `a` = classica, `b` = nuova). Backup della disposizione classica: `strumenti/azioni_js_v25_layout_classico.bak`, `crm_css_v22_layout_classico.bak`, `CRM_html_v_layout_classico.bak`. Test aggiornati (`verifica_crm_vista_modifica.py` verificato su entrambe le disposizioni; `verifica_crm_prospect_avvisi.py` ora risponde dal pannello, perché le righe dell'Agenda non hanno pulsanti).
- (26/11) Disposizione nuova: «Storico azioni precedenti» è un toggle a tutta larghezza (chiuso all'apertura). Aperto, nasconde azione attuale e modulo e usa tutta la larghezza con la lista su più colonne; «Mostra annullate» sta dentro. Disposizione classica invariata. Backup: `strumenti/azioni_js_v26.bak`, `crm_css_v23.bak`.
- (26/11) Disposizione nuova: la finestra è grande quanto serve (940 px, altezza a contenuto) e raggiunge la dimensione piena (1120 px, scorrimento) solo con lo storico aperto o con un modulo lungo. Backup `strumenti/crm_css_v24.bak`.
- (26/11) Disposizione nuova: la finestra è ancorata in alto (3% dal bordo) e cresce verso il basso; con lo storico aperto l'azione attuale resta visibile e la lista scorre sotto (larghezza fissa 980 px). Sostituisce la regola «piena solo con lo storico aperto». Backup `strumenti/crm_css_v25.bak`.
- (26/11) Disposizione nuova, azione attuale: niente riquadro nel riquadro né colore di stato (la sezione superiore è la task, a tutta larghezza con margini ai lati); occhio/matita restano in alto a destra; in modifica il blocco sotto ha il titolo «Modifica task». Corretto un token CSS inesistente (--s-5 → --s-6). Backup `strumenti/azioni_js_v27.bak`, `crm_css_v26.bak`.
- (26/11 sera) Disposizione nuova, rifinitura: titolo «Azioni e task · Deal: X · Pipeline: Y» (etichette in rosso), tolta la scritta «Azione attuale»; Da fare / Fatta diventa un selettore grande in alto a sinistra (due voci dentro il pulsante, quella attiva è in rilievo); occhio/matita a destra, colore di dettaglio; «Descrizione» (ex «Testo») già nella parte alta; «Assegnata a» nell'intestazione diventa il menu a tendina in modifica (il campo omonimo del modulo è nascosto); contatti trasposti (colonna a sinistra con Ultimo contatto / Contatti del deal / Contatti dell'azienda / + Nuovo, a destra l'elenco con casella e nome sulla stessa riga); sfondi del modulo uniformati; margini più larghi e `scrollbar-gutter: stable` per evitare sfalsamenti quando compare la barra; parte superiore sticky. Backup `strumenti/azioni_js_v28.bak`, `crm_css_v27.bak`.
- (26/11 sera) Agenda: «Da fare» e «In attesa» sono ora un'unica colonna larga due, con intestazione unica («Azioni da fare: N · Azioni in attesa: M», fondo azzurro) e «Fatte» con intestazione grigia ben distinta; linea verticale sottile tra Da fare e In attesa e più spessa prima di Fatte. «In attesa» = ricevute aperte (badge «In attesa di risposta», ora a pillola) + azioni in uscita fatte con esito «In attesa». Trascinamento: da Da fare a In attesa (e viceversa) non si può; da Fatte verso sinistra decide la direzione (ricevuta → In attesa, ricevuta chiusa = «Ricevuta riaperta» con motivo; uscita → Da fare). Una ricevuta aperta non va in Fatte (si chiude con Follow-up/Fail). Corretto anche un difetto di larghezza: le schede sbordavano dalla colonna (`grid-template-columns: minmax(0,1fr)`). Test: `verifica_crm_agenda_dnd.py` esteso. Backup `strumenti/azioni_js_v29.bak`, `crm_css_v28.bak`.
- (26/11 sera) Agenda: «In attesa» contiene SOLO ricevute aperte (azioni che arrivano dall'esterno); le azioni in uscita già fatte, anche con esito «In attesa», stanno in «Fatte» con il loro badge di esito; «Da fare» contiene solo azioni in uscita. Nessuno scambio per trascinamento tra Da fare e In attesa. Titolo del pannello: etichette (Deal, Pipeline, Contatto) nel colore del testo, valori nel colore di dettaglio; aggiunto il contatto dell'azione. Sezione alta sticky senza lo «scattino» (padding spostato dentro il blocco fisso). Backup `strumenti/azioni_js_v30.bak`, `crm_css_v29.bak`.
- (26/11 sera) Agenda: tolto il divisorio verticale tra «Da fare» e «In attesa di risposta» (resta quello spesso prima di «Fatte»); la colonna e il filtro si chiamano «In attesa di risposta». Backup `strumenti/azioni_js_v31.bak`, `crm_css_v30.bak`.
- (26/11 sera) Agenda, barra: ↑ Oggi ↓ (come nelle altre viste; frecce piatte nel colore di sfondo con icona di dettaglio) e subito a destra due interruttori: «Nascondi azioni completate» (di default spento: Fatte visibili) e «Mostra azioni future» (di default spento). Tolto «Solo task list». Trascinando tra Da fare e In attesa di risposta non compare più il bordo tratteggiato né alcun messaggio. Le vecchie preferenze salvate su future/completate vengono ignorate una volta (chiave `v2`). Test adattati (`agenda_dnd`, `agenda_regole`). Backup `strumenti/azioni_js_v32.bak`, `crm_css_v31.bak`.
- (26/11 sera) Agenda, trascinamento: feedback a linee. Se cambia solo il giorno (spostamento in verticale) si accende la riga divisoria orizzontale in alto alla riga di arrivo; se cambia solo la colonna si accende la linea verticale sul lato sinistro della cella; se cambiano entrambi, entrambe. Niente più riquadro tratteggiato. Backup `strumenti/azioni_js_v33.bak`, `crm_css_v32.bak`.
- (26/11 sera) Agenda, trascinamento: nella doppia colonna a sinistra si può rilasciare anche sull'altra mezza colonna: l'azione resta nella propria sottocolonna (Da fare o In attesa di risposta) e cambia solo il giorno; si accende la riga divisoria, non la linea verticale. Da Fatte verso sinistra decide sempre la direzione. Backup `strumenti/azioni_js_v34.bak`.
- (26/11 sera, tardi) Agenda: **colonna singola**. Le colonne totali sono sempre due: «attive» (a sinistra, larga) e «Fatte»; con «Nascondi azioni completate» resta solo quella di sinistra. Dentro la colonna di sinistra ci sono Da fare, ricevute aperte e i deal «In attesa di follow up». Il trascinamento sulla colonna di sinistra cambia al più il giorno; da Fatte decide la direzione (uscita → Da fare, ricevuta → ricevuta aperta).
- (26/11 sera, tardi) Agenda: **quattro filtri a pallino con contatore** (Tutte · Da fare · Senza risposta · In attesa di follow up) al posto dell'intestazione «Azioni da fare / in attesa di risposta»; «Senza risposta» = ricevute ancora aperte (la vecchia colonna «In attesa di risposta»); «Tutte» = somma delle tre. Il filtro scelto è ricordato. Il contatore ha spazio per tre cifre.
- (26/11 sera, tardi) **Stato «In attesa di follow up» (calcolato, mai salvato)**: un deal è «senza follow up» se è aperto (non vinto, non perso, non in standby, non «Non assegnati»), la sua ultima azione è fatta e non ha né azioni in uscita da fare/programmate né ricevute aperte (le «Cambio di rotta» non contano). Si conta per deal, non per azione; la scheda sta sul giorno dell'ultima azione fatta, mostra pipeline, stato, deal, ultima azione e il pulsante «Fissa follow-up» (apre «Azioni e task» del deal). Funzione `senzaSeguito(id)` in `azioni.js`.
- (26/11 sera, tardi) Deal **vinti o persi**: le loro azioni non fatte non compaiono più in «Azioni 2» (non sono da fare né in attesa); restano solo le fatte come storico. Funzione `chiuso(d)`.
- (26/11 sera, tardi) Schede dell'Agenda orizzontali (deal, tipo, testo, contatto e badge sulla stessa linea). Test aggiornato: `strumenti/verifica_crm_agenda_dnd.py` (contatori, filtri, schede). Backup: `strumenti/azioni_js_v35.bak`, `strumenti/crm_css_v33.bak`.
- (26/11 sera, tardi, 2) Agenda: le due colonne («attive» e «Fatte») sono larghe uguali e ogni colonna mette più schede sulla stessa riga (le schede tornano verticali); «Fatte» visibili di default (preferenze di vista azzerate una volta, `v3`). Badge in maiuscolo con bordo: IN RITARDO, SENZA FOLLOW-UP, SENZA RISPOSTA (quest'ultimo al posto di «In attesa di risposta», ovunque nell'app); filtri a pillola tutti con bordo (Tutte · Da fare · Senza risposta · Senza follow-up), a una riga da 1500 px in su.
- (26/11 sera, tardi, 2) Barra di ricerca e selettori **non si spostano più** passando tra Agenda, Settimana e Mese (il gruppo Tutte/Scadute/Future resta riservato ma invisibile in Agenda). Settimana e Mese **vuoti**: causa un vecchio stato salvato delle caselle «Mostra» (chiavi di un'altra versione, tutte spente); ora le chiavi mancanti valgono «acceso» e se sono tutte spente si riaccendono. Backup: `strumenti/azioni_js_v36.bak`, `strumenti/crm_css_v34.bak`.
- (26/11 sera, tardi, 3) Settimana/Mese: frecce nel colore di dettaglio come in Agenda; il filtro Tutte/Scadute/Future non viene più ricordato e parte sempre da «Tutte». Backup: `strumenti/azioni_js_v37.bak`, `strumenti/crm_css_v35.bak`.
- (26/11 sera, tardi, 4) Tessere: in Agenda il titolo è icona (a sinistra) · prospect · pipeline · azione; in Settimana e Mese icona e testo a sinistra, «ora · prospect · pipeline · azione» (in Settimana va a capo). La Settimana occupa tutta l'altezza della pagina. Backup: `strumenti/azioni_js_v38.bak`, `strumenti/crm_css_v36.bak`.
- (26/11 sera, tardi, 5) Pannello «Azioni e task» (disposizione nuova): il titolo non dice più «Azioni e task» ma icona + nome del tipo di azione, poi Deal · Pipeline · Contatto. La sezione non sticky («Modifica task») ha un fondo diverso da quella sticky e le righe divisorie sono tolte. La scheda «Senza follow-up» dell'Agenda non ha più il pulsante: il clic apre il pannello sull'ultima azione del deal, dove in cima compare l'avviso «Senza follow-up» con il pulsante «Fissa follow-up» (apre una nuova azione, data di domani alle 9:00). Backup: `strumenti/azioni_js_v39.bak`, `strumenti/crm_css_v37.bak`.
- (27/11) **Standby dell'intero deal dal modifica-task**: nel modulo di un'azione esistente (accanto a «Elimina azione» e «Nuova») c'è il pulsante «Metti il deal in standby» / «Togli dallo standby» (non compare sui deal vinti o persi). In entrambi i casi si apre il popup «Attenzione» con motivo obbligatorio; l'effetto è quello dell'interruttore Standby della scheda del deal (stesso attributo del deal, tessere e righe evidenziate) e in più nasce una nota di sistema **«Cambio di rotta»**, immutabile, come le altre azioni controintuitive: «Deal in standby» (Da «Attivo» a «Standby», motivo) e «Standby tolto» (Da «Standby» a «Attivo», motivo e, di seguito, il motivo che aveva lo standby). Nel titolo del pannello compare l'etichetta STANDBY; l'annullamento del toast ripristina tutto. Un deal in standby non entra tra i «Senza follow-up». Nuove funzioni in `crm.js` (`CRM_API.standby`, `CRM_API.impostaStandby`) e in `azioni.js` (`standbyDeal`, `stbBtn`). Test: `strumenti/verifica_crm_standby_azione.py`. Backup: `strumenti/azioni_js_v40.bak`, `strumenti/crm_js_v40.bak`, `strumenti/crm_css_v38.bak`.

## 27/11 — Settimana a fasce orarie
- Vista Settimana riscritta come calendario a griglia: righe orarie 07:00–23:00, chip nella fascia della propria ora, scroll verticale, intestazione giorni sticky, linea rossa "adesso" nella colonna di oggi, scroll automatico all'ora corrente.
- Fascia fissa in alto "Senza orario" (azioni senza ora; 00:00 e il 23:00 segnaposto della migrazione contano come senza orario).
- Fascia compressa "Prima delle 7 · N" (azioni con ora scritta prima delle 07:00), si apre con un clic. Dopo le 23 non esiste.
- Più di 3 azioni nella stessa fascia: se ne vedono 3 + "+N altri", che espande sul posto ("Meno" per richiudere).
- Doppio clic su una fascia = nuova azione a quell'ora; "+" nell'intestazione del giorno = nuova azione nel giorno.
- Test: verifica_crm_azioni2.py aggiornato alla nuova struttura (.wk-*).

## 27/11 — Gestita = azione successiva collegata
- Nuovo campo `lega` sull'azione: elenco delle azioni precedenti che essa gestisce. `gestita(a)` è calcolata (esiste un'azione successiva non annullata che la elenca, oppure `origA`/`chiusaDa` storici). Nuove funzioni: `gestita`, `gestitaDa`, `nonGestite`, `riapriDa`.
- Form nuova azione (in uscita): checklist «Gestisce le azioni precedenti» con tutte le azioni non gestite del deal (ricevute aperte + uscite fatte senza seguito), più recenti in alto. Ricevute: «Risponde a…», spente di default e accese solo se arrivo dal loro pulsante Follow-up. Uscite: «Conta come follow-up di…», accesa di default l'ultima. Pulsante «Visualizza» per vedere il testo dell'azione precedente.
- Annullando/eliminando un'azione che ne gestiva altre: tornano non gestite e si crea in automatico la nota di sistema «Azione annullata» (nessun popup, nessun motivo da scrivere).
- Migrazione una tantum `crm_azdata_v5`: ogni uscita fatta e ogni ricevuta chiusa con follow-up viene collegata alla prima azione successiva del deal. Il conteggio resta in `localStorage.crm_azdata_v5` ({uscite, ricevute, senzaSuccessore}).
- Pulizia del vecchio modello (migrazione `crm_azdata_v6`): spariti `esito`, `chiusa`, `chiusaDa`, `ripresa`, `origA`. Stato calcolato dai collegamenti: `gestita`, `chiusaDi` (follow-up / fail), `esitoDi` (in attesa / risposta / fail), `inAp` (ricevuta senza risposta). Le ricevute sono sempre «fatte»; sono «senza risposta» finché nessuna azione le gestisce (e il deal non è chiuso).
- Rimossi: selettore Esito nel form, popup del motivo per annullare una risposta o un fail, pulsante «Lascia in sospeso» attivo, riapertura manuale delle ricevute. Per riaprire si annulla l'azione che le gestiva (nota automatica «Azione annullata»). I pulsanti Follow-up / Fail / Risposta restano come azioni; gli stati si leggono dai collegamenti.
- Fail su ricevuta: crea la nota «Causa del fail» collegata alla ricevuta (prima la marcava con `chiusa: fail`).
- Test aggiornati: ricevute, forzature (riapertura senza popup), collegamenti. Backup: `strumenti/azioni_js_v43.bak`.
- Test: `verifica_crm_collegamenti.py` (nuovo).
- Backup: `strumenti/azioni_js_v42.bak`, `crm_js_v41.bak`, `crm_css_v40.bak`.

## 27/11 — Agenda: «Attive» e «Fatte» per gestione
- Colonna sinistra con titolo «Attive» (a sinistra) e pillole filtro allineate a destra; stesso titolo a sinistra di «Fatte». Pillole più compatte: una sola riga anche a 1280 px.
- Etichette: IN RITARDO · MANCA FOLLOW-UP · ATTENDE RISPOSTA (i titoli delle pillole restano «Senza risposta» / «Senza follow-up»).
- A sinistra ora ci sono anche le azioni fatte che non hanno né follow-up né risposta (`manca(a)`: fatta, non ricevuta, deal aperto/assegnato/non in standby, nessuna azione collegata). Spariscono le tessere derivate «ultima azione» e i doppioni in Fatte. In «Fatte» restano solo le azioni gestite al 100%.
- Segnare «Fatta» (interruttore o trascinamento da Da fare a Fatte) apre subito il pannello con il follow-up già collegato; se lo chiudi senza salvare, l'azione resta a sinistra con MANCA FOLLOW-UP. Le tessere «manca follow-up» non si trascinano.
- Tolto il badge «Fatta» nell'Agenda (resta il bordo verde).
- Padding a destra (Agenda, Settimana, Mese, Anagrafiche, Calendario) così il contenuto non finisce sotto la barra di scorrimento.
- Migrazione `crm_azdata_v7`: le azioni fatte vengono collegate alla successiva del deal (per data, poi sigla) o a una già programmata: resta «manca follow-up» solo l'ultima.
- Backup: `strumenti/azioni_js_v45.bak`, `crm_css_v42.bak`.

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


## Primo piano ed Esc delle finestre (27/11)
- Un solo ordine per tutte le finestre aperte: prima il livello (50 base, 60 pannello azione, 70 secondarie, 80 avvisi), poi l'ordine di apertura; `window.dialogInCima()` in `stile/stile-paolo.js`.
- Nello stesso livello l'ultima aperta sta davanti (z-index = livello, le precedenti scendono di uno); bordo, spegnimento delle altre e tasto Esc usano la stessa funzione.
- Prima Esc chiudeva l'ultima finestra nel codice della pagina (con «Chiusura del deal» sopra il pannello azione chiudeva il pannello).
- Test: `strumenti/verifica_crm_livelli.py`. Backup: `strumenti/stile_paolo_js_pre_ordine.bak`.

## Standby dalla scheda deal (28/11)
- L'interruttore «Standby» della scheda lascia ora la stessa nota «Cambio di rotta» del «Gestisci deal»: «Deal in standby» (creata alla prima lettera del motivo e aggiornata mentre si scrive, senza ridisegnare la scheda) e «Standby tolto» (col vecchio motivo), anche se lo standby era stato messo dal pannello.
- Se si scrive un motivo, lo si cancella e si spegne l'interruttore, la nota aperta viene chiusa con «Standby tolto»; acceso e spento senza motivo non lascia tracce.
- Codice: `standbyScheda()` in `azioni.js` (esposta come `CRM_AZ.standbyScheda`), chiamata da `crm.js` (input del motivo, `togliSosp`, interruttore spento su bozza). Test: `strumenti/verifica_crm_standby_scheda.py`. Backup: `strumenti/azioni_js_v63.bak`, `strumenti/crm_js_v63.bak`.

## «Attivati» e deal senza azioni (28/11)
- **Schema:** dopo il Prospect, secondo stato obbligatorio «Attivati» (aperto) in tutte le pipeline: nome rinominabile, non eliminabile né spostabile (come il Prospect); migrazione una tantum (`PP.attivati`) e schema base; messaggio di validità se il secondo stato non è aperto.
- **Preselezione dello stato:** su un deal in Prospect, ogni azione di contatto (gruppi «Altri canali» e «Incontri», quindi email, telefonata, SMS, meeting, evento; in entrata o in uscita; fatta o programmata) preseleziona «Attivati» nel campo «Stato del deal» del modulo e della risposta. Le note interne e le automatiche no. Reversibile: il messaggio dopo il salvataggio ha «Annulla». Funzione `contatto(t)` in `azioni.js`.
- **Tessera «Nessuna azione»:** in Agenda, un deal aperto, assegnato, non in standby, senza nessuna azione e non in Prospect compare in «Senza follow-up» con badge «Manca follow-up»; titolo «Nessuna azione», data «deal dal …» (creazione). Le copie in altre pipeline sono escluse (le azioni stanno sul deal originale). Non trascinabile; il clic sulla tessera o sul badge apre il pannello azioni del deal con il follow-up. Funzione `virtuali()` in `azioni.js`; non salvata. Un Prospect con azioni segue la logica normale. **(Superato la sera del 28/11: le tessere «Nessuna azione» sono state tolte; un deal senza azioni non compare in Agenda. `virtuali()` esiste ancora ma restituisce un elenco vuoto.)**
- Test: `strumenti/verifica_crm_attivati.py` (26 controlli). Aggiornati `gestisci_deal` e `standby_azione` (scelgono solo tessere reali). Backup: `strumenti/azioni_js_v64.bak`, `strumenti/crm_js_v64.bak`.

## Nuova azione: sempre «da fare», sempre orizzontale (28/11)
- Una nuova azione nasce **«da fare»** (interruttore «Fatta» spento), qualunque sia la data. Prima era «fatta» se la data era adesso o passata.
- Se la salvi con «Fatta» acceso (in uscita, data non futura) compare un avviso nel modulo: «Hai segnato l'azione come già fatta…» con due scelte, **«Sì, è già fatta»** (salva come fatta) e **«No, segna da fare»** (salva da fare). Per le azioni in entrata non c'è avviso (sono sempre fatte). Per la data futura resta il blocco di prima.
- Il testo sotto il modulo segue l'interruttore («Sarà registrata come da fare / già fatta»).
- La finestra «Nuova azione» è **sempre in disposizione orizzontale**, anche prima di scegliere il deal (prima restava a due colonne e poi saltava). Sotto: «Scegli il deal per vedere qui il suo storico».
- Corretto un mio errore: un commento nel codice delle tessere «Nessuna azione» escludeva male i deal in Prospect.
- Test nuovo `verifica_crm_nuova_non_fatta.py` (9 controlli). Aggiornate le prove che creavano azioni dal modulo contando sul vecchio default: `conferma_fatta`, `vista_modifica`, `collegamenti`, `prec_unico`, `agenda_gestite`, `forzature`, `ricevute`, `prospect_avvisi`. Backup `strumenti/azioni_js_v65.bak`, `azioni_js_v66.bak`.
- (28/11 pomeriggio) «Storico azioni precedenti» ora si chiama **«Lista azioni associate»** e il pannello si apre con la lista già aperta. L'interruttore «Stato» della nuova azione è ora due mezze pillole **DA FARE / COMPLETATA** (selezionata piena, l'altra a colori invertiti), grande e ben visibile. Backup `strumenti/azioni_js_v67.bak`, `azioni_js_v68.bak`, `crm_css_v_pre_seg.bak`.

## Scadenze a giorni e azioni programmate (28/11)
- **Scadenza a giorni.** Un'azione da fare con data di oggi è «**Da fare oggi**» per tutta la giornata, anche se l'ora è passata. «In ritardo» scatta solo dal giorno dopo. Prima scattava all'ora esatta (una nuova azione con ora di adesso era subito «in ritardo»).
- **Programmata = già gestita.** Un'azione da fare con data **dopo oggi** sta in **«Gestite»** (badge «Programmata»): è già in agenda, non c'è nulla da decidere. Alla sua data passa da sola in «Da gestire» («Da fare oggi»). Prima stava in «Da gestire» e non si poteva spostare in «Gestite» (messaggio «Un'azione futura non può essere gestita o in attesa»: tolto).
- Trascinamento: una programmata cambia solo giorno, mai colonna; spostare in una data futura un'azione da fare la rende programmata; un'azione già completata non può avere data futura (avviso).
- «Mostra anche azioni future» ora significa «date dopo oggi» (le azioni di oggi si vedono sempre).
- Test nuovo `verifica_crm_programmate.py` (9 controlli). Backup `strumenti/azioni_js_v69.bak`.
- (28/11) Agenda: le azioni programmate (con «Mostra anche azioni future») stanno **in fondo** alla lista, dalla più vicina alla più lontana; la vista si apre sempre su «Oggi» in cima. Tolto il CSS non più usato `.cal-grid.sett`. Backup `strumenti/azioni_js_v70.bak`, `crm_css_v_pre_H.bak`.

## Prove automatiche: esecutore con esito chiaro (28/11)
- Nuovo `strumenti/esegui_prove.py <cartella CRM> [nomi]`: lancia le prove e scrive per ognuna **OK / BASE / FALLITA / ERRORE**. OK = controlli con valori attesi; BASE = la prova stampa solo un riepilogo e si controlla che non ci siano errori della pagina; FALLITA = un controllo non torna; ERRORE = eccezione o prova troppo lenta.
- Aggiunti i valori attesi a `agenda_regole`, `26nov`, `agenda_dnd`, `standby_azione`, `filtri_checklist`, `bacheca_raggruppamenti`.
- Le prove che cercavano un file temporaneo andato perso (`/tmp/t/verifica.py`, solo per il controllo dei contrasti) ora girano senza quel controllo.
- Spostate in `strumenti/obsoleti/`: `stato_azioni`, `esito_fail`, `agenda_dnd2` (cercavano il vecchio menu «Stato» e colonne che non esistono più; i casi sono coperti da `nuova_non_fatta`, `programmate`, `agenda_gestite`, `rispondi`).
- Stato: 23 OK con controlli, 19 BASE, 2 ERRORE note (`menu_filtri`, `pipeline_gestione`: obsolete, falliscono anche col codice di prima). **(Superato la sera del 28/11: tutte le prove hanno controlli veri, `menu_filtri` e `pipeline_gestione` riscritte, 45 su 45 OK.)**
- (28/11) Agenda: con «Pipeline = Tutte» compaiono di nuovo anche i deal «Non assegnati» (344 deal su 396 lo sono: importati senza pipeline). La regola che li escludeva tornerà quando saranno assegnati (punto T). Contatti e Aziende non hanno filtro Pipeline e mostrano tutto. Backup `strumenti/azioni_js_v71.bak`.
- (28/11) Pannello azione, modulo in scrittura: sfondo inerte (`body.az-mod`, `pointer-events: none` su rail, aside e main); clic fuori / X / Esc con modifiche non salvate (confronto con la fotografia presa a fine `rendiL`) mostrano l'avviso nel riquadro `#azRetro` (Salva, Scarta e chiudi, Continua a modificare); senza modifiche chiudono subito. Invio nei campi a riga singola salva, Ctrl+Invio nella descrizione. Pannello in sola lettura invariato. Prova: `strumenti/verifica_crm_modulo_inerte.py` (19 controlli). Backup `strumenti/azioni_js_v72.bak`, `strumenti/crm_css_v_pre_mod.bak`.
- (28/11) Scheda deal: occhio / matita / Salva (campi `titolo, origine, fine, desc` aggiunti a `KCAMPI`, salvati in `crm_campi`); in modifica il resto della scheda è inerte, sfondo inerte (`body.sch-mod`), avviso con modifiche non salvate; prova `verifica_crm_scheda_modifica.py` (15 controlli). Pannello azione: occhio / matita / Salva in colonna (`.az-vmw`), Salva in fondo solo per le azioni nuove; riquadro «In ritardo» con «Segna come COMPLETATA»; liste azioni dalla meno recente alla più recente **(poi invertite lo stesso giorno: dalla più recente, vedi sotto)**; titolo della lista in stile «ULTIME AZIONI». Altro: trascinamento del pannello senza salto (regola `transform` solo con `.center`), freccina della scheda con bordo, finestre con intestazione e corpo con scorrimento solo nel corpo. Backup: `azioni_js_v74/v75.bak`, `crm_js_v_pre_schedaedit.bak`.

- Avviso modifiche non salvate (pannello azione): ora conta anche spuntare/togliere contatti, azioni collegate (precedenti) e nome del nuovo contatto (istSnap in azioni.js). Test: verifica_crm_modulo_inerte.py 11b/11c.

- Pannello azione: tolta la matita dalle tessere dello storico; clic sulla tessera = apre l azione in visualizzazione. Scheda deal: ultime azioni con badge e comandi attivi (DA FARE/COMPLETATA, esito, matita che apre direttamente in modifica); clic sulla riga apre quella azione. (AC fatta)

- Storico azioni in ordine discendente (scheda deal e pannello azione; «Adesso» tra future e passate). Bacheca: «Colonne per» offre di nuovo Pipeline (crm.js, cambiaGr e riempiGr).

- Stato del deal: tendina Aperta / Standby / Vinta / Persa (azioni.js dealBox/gestisciDeal) nel pannello azione e barra fissa in fondo alla scheda deal; «Aperta» da un deal chiuso lo riapre nello stato da cui era stato chiuso (campo pr in chius). Tolto il vecchio interruttore Standby con motivo nella scheda (resta la riga del motivo). Test standby_scheda riscritto, sospeso archiviato in strumenti/obsoleti. **(Le voci della tendina sono poi passate al maschile: Aperto / Standby / Vinto / Perso.)**

## 28/11 sera — ultime modifiche prima della documentazione
Voci della lista lavori tra parentesi. Tutte ricontrollate sul codice il 29/11.
- **Diciture DA FARE / COMPLETATA ovunque** (Y): pulsanti, interruttori, badge, avvisi e messaggi. Nel codice il valore salvato resta `esec` = `pianificata` / `fatta`.
- **«Cambio di rotta» → «Variazione manuale»** (AJ): nome del tipo di sistema, badge (prima «Automatica») e testi degli avvisi; suggerimento del badge: «Cambio di stato forzato fuori dal flusso normale: motivo e data registrati». Aggiornate le prove.
- **Tendina «Stato del deal» al maschile** (AK): Aperto / Standby / Vinto / Perso. Nel codice le chiavi restano `aperta`, `stb`, `vinto`, `perso`.
- **Azioni senza data** (AI): le note importate senza data prendono la data di creazione del deal (`datAuto`), con il badge «DATA PRESUNTA» e un avviso nel modulo; salvando, la data è confermata. 45 azioni, di cui 11 da fare, che risultano in ritardo.
- **Deal senza azioni fuori dall'Agenda** (P): tolte le tessere «Nessuna azione» della mattina; i dati dei deal non sono stati toccati (337 deal su 396 non hanno azioni).
- **Scheda deal con intestazione colorata** (Z): angolo con icona, «DEAL» e nome del deal, come nel pannello azione.
- **Selettore di vista** (AD): Elenco, Pipeline, Bacheca su una riga.
- **Salva (floppy)** accanto a occhio e matita (AH): compare dopo il clic sulla matita, non in sola visualizzazione.
- **Prove** (S): tutte e 45 con controlli veri; `menu_filtri` e `pipeline_gestione` riscritte; serie completa 45 su 45 OK.
- Scritto `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` per il lavoro di documentazione (voce 21).

## 29/11 — Documentazione (nessuna modifica al codice)
- **Inventario**: ogni documento confrontato con il codice; risultato in `INVENTARIO_DOCUMENTAZIONE.md`. Copie dei documenti di prima in `strumenti/doc_prima_29-11/`.
- **Aggiornati** i dieci documenti esistenti: il superato è segnato (barrato o riquadro «Superato»), non cancellato. `GUIDA_CRM.md` riportata allo stato del codice e rinumerata; `AZIONI.md` con un riassunto dello stato in testa e la storia sotto.
- **Nuovi**: `CLAUDE.md` (router), `ARCHITETTURA.md`, `MODELLO_E_REGOLE.md`, `GUIDA_PROVE.md`, `PASSAGGIO_PYTHON_SUPABASE.md`.
- **Documento generale** (29/11 mattina, su richiesta di Paolo): `DOCUMENTO_GENERALE_CRM.md`, con linguaggi e tecniche, alberatura, aree e funzioni, regole comuni di interazione (sfondo acceso / spento / inerte, finestre, sei tipi di avviso, mouse, tastiera), oggetti con **automatismi** e **interattività**, note per il web e per il client desktop, cose da fare. Indicazione di Paolo: il CRM dovrà funzionare sul web da browser ed eventualmente con un client desktop (lista lavori, voce 28).
- **Emerso dall'inventario** (lista lavori, voci AM e AN): la vista di apertura dell'area Azioni non segue la decisione del 28/11 (apre Mese, poi ricorda l'ultima); nel codice restano pezzi non più usati.

## 29/11 — Menu del tasto destro sul deal (voce 29)
- **«Apri deal»** al posto di «Apri scheda» (`crm.js`, `menuDeal`).
- **«Stato ›»** con Standby, Vinto, Perso (`statoSub`): chiama `CRM_AZ.gestisci`, quindi stesse finestre della tendina «Stato del deal» (motivo, cifra, Variazione manuale). Voci spente sui deal chiusi e quando la pipeline non ha lo stato di win o di fail; suggerimento a destra («Attuale», «Deal chiuso», «Chiede il motivo»…). Nella richiesta Paolo ha scritto «Vinta, Persa»: usato il maschile del 28/11, da confermare (AP).
- **«Elimina…»** in fondo, in rosso, dopo un separatore (`eliminaDeal`): finestra «Attenzione» con conferma, senza motivo (`confermaAv`; da confermare, AQ); il deal sparisce da tutte le viste, «Annulla» nel messaggio; l'id va nella chiave nuova `crm_eliminati` e al caricamento il deal non entra più in `deals`. Le sue azioni restano salvate ma non compaiono (`azioni.js`, `tutte()` salta le azioni nuove di un deal che non c'è; le importate spariscono col deal). Lancia `crm-stato`.
- **Menu di `stile-paolo.js`**: voci `disabled` (visibili, spente, saltate dalle frecce) e, nei sottomenu, anche `hint` e `danger`; CSS `.ctx button:disabled` in `stile-paolo.css`. Aggiunta locale rispetto alla fonte del Calendario unificato.
- Backup: `strumenti/crm_js_v85.bak`, `azioni_js_v85.bak`, `stile_paolo_js_v85.bak`, `stile_paolo_css_v85.bak`. `node --check` a posto sui tre file `.js`.
- Prova nuova `strumenti/verifica_crm_menu_deal.py` (17 controlli), **non lanciata**: per scelta di Paolo le prove le gira lui, tutte insieme (AR).
- Documenti aggiornati: `ARCHITETTURA.md` (numeri di riga di `crm.js` e `stile/`, chiave `crm_eliminati`, evento, `openMenu`), `DOCUMENTO_GENERALE_CRM.md` (§2, §5.1, §7.1, §7.4, §7.5, §8, §10.3, §10.4), `MODELLO_E_REGOLE.md` (§2 punto 10 superato, §5, §11), `GUIDA_CRM.md` (§4, §7.5), `AZIONI.md` (riassunto, punto 13), `GUIDA_PROVE.md`, `PASSAGGIO_PYTHON_SUPABASE.md` (§5.1). Copie di prima in `strumenti/doc_prima_29-11b/`.
- (29/11, dopo) Paolo conferma **Vinto / Perso** nel sottomenu (AP chiusa) e decide che per i deal eliminati **servono log e cestino**: scritto solo nei documenti, tra le cose da fare (AQ). Nessuna modifica al codice.

## 29/11 — Menu del tasto destro sulle azioni (voce 30)
- `azioni.js`, nuovo blocco prima di «una riga/tessera»: `menuAzione` con Apri azione · Modifica · Stato › (DA FARE, COMPLETATA, via `agisci`) · Gestisci › (esito delle uscite completate o Lascia in sospeso / Follow-up / Fail delle ricevute) · Crea follow-up / Rispondi (sempre presente) · Sposta data › (Oggi, Domani, Fra una settimana, Scegli data…: `spostaData`, conta come rinvio `riprog`) · Apri deal · Elimina azione…. Voci spente con il motivo a destra (`percheDeal` per i deal non attivi).
- Dove: tessere di Agenda (`[data-azr]`), Settimana e Mese (`[data-azid]`), righe «Ultime azioni» della scheda deal (`[data-az-open]`); non dentro il pannello `#azP`. Sul vuoto di un giorno (Agenda, Mese) o di una fascia (Settimana): menu «Questo giorno» › Nuova azione.
- **Eliminare un'azione chiede il motivo** (decisione di Paolo), anche dal pulsante «Elimina azione» del pannello (`eliminaAzione`); nasce la Variazione manuale nuova `azione_eliminata` («Azione eliminata», con tipo, data, stato, motivo e testo dell'azione). «Annulla» toglie tutto.
- Scostamento dalla proposta: COMPLETATA su un'azione futura **non** è spenta, perché l'interruttore la permette già (segnandola la data diventa adesso). «Gestisci ›» è spenta anche sui tipi senza esito (note, incontri, eventi) e, per le ricevute, sui deal in standby o non assegnati: è la regola che il programma applica già (`inAp`).
- `stile-paolo.js`: una voce spenta con sottomenu non lo apre.
- Backup `strumenti/azioni_js_v86.bak`, `stile_paolo_js_v86.bak`; `node --check` a posto. Prova nuova `strumenti/verifica_crm_menu_azioni.py` (22 controlli con il 2b), **non lanciata** (AR).
- Documenti aggiornati: `DOCUMENTO_GENERALE_CRM.md` (§2, §5.2, §6.7, §7.3), `MODELLO_E_REGOLE.md` (§7.6, §8), `ARCHITETTURA.md` (§1, §4, §7), `AZIONI.md` (riassunto, punti 14–15), `GUIDA_CRM.md` (§17), `GUIDA_PROVE.md`, lista lavori (voce 30).
- (29/11, dopo) Menu delle azioni: in alto a destra lo stato in maiuscolo, senza colori, «COMPLETATA» o «DA FARE» (nessuna scritta sulle Variazioni manuali). `openMenu` (`stile-paolo.js`) accetta come titolo `{text, tag}`; CSS `.ctx-title.con-tag`, `.ctx-tt`, `.ctx-tag` in `stile-paolo.css`. Backup `azioni_js_v87`, `stile_paolo_js_v87`, `stile_paolo_css_v87.bak`. Controllo nuovo 2b nella prova `menu_azioni` (da lanciare). Verificato a vista con una sonda: immagine `verifica/menu_azione_tag.png`.
- (29/11) Segnalazione di Paolo: segnando COMPLETATA dal menu un'azione di oggi non sono comparsi l'avviso e il follow-up. Con una sonda (Agenda e scheda deal, anche col deal Drillmec) l'avviso compare e il «Sì» apre il follow-up. Avviso e follow-up per regola valgono solo sui **deal attivi** (aperto, in una pipeline vera, non in standby): sui deal «Non assegnati», chiusi o in standby non compaiono, ed è lo stesso con l'interruttore. In attesa di sapere da Paolo su quale azione è successo (punto AS).
- (29/11) Menu del tasto destro: tolto il bordo di focus sulle voci (`.ctx button:focus-visible { box-shadow: none; }` in `stile-paolo.css`); resta lo sfondo. Backup `stile_paolo_css_v88.bak`. Punto AS chiarito: le azioni di A. & B. Prosciutti stanno su un deal «Non assegnati», non attivo.
- (29/11) Scheda del deal, prima apertura: segnalato da Paolo un «flash» tutta a sinistra prima di andare al suo posto (Pipeline, EGO Energy). Non riprodotto con la sonda. Correzione difensiva in `scheda()`: la finestra si apre con opacità 0 e senza animazione, si posiziona, si riposiziona nei due fotogrammi successivi e poi compare con l'animazione `appear`. Verificato con la sonda che i due fotogrammi sono invisibili e poi parte la comparsa. Numero di righe di `crm.js` invariato. Backup `strumenti/crm_js_v86.bak`. Da verificare da Paolo (punto AT). Tentativo di guardarlo nel Chrome di Paolo non consentito.
- (29/11) Punto AT verificato da Paolo: la scheda non fa più il flash.

## 29/11 — Barra dell'area Azioni (voce 34)
- Filtri a casella raccolti in una **tendina** (`filtri2` in `azioni.js`): pulsante con icona, «Tutte» / nome del filtro / «N filtri» e il conteggio; il pannello contiene le stesse cinque caselle (`data-agf`, stessa logica di prima) e resta aperto scegliendo; si chiude con clic fuori o Esc (`chiudiFdd`, `AZ2.fOpen`). Icona nuova `filter`.
- I due interruttori sempre al fianco della tendina; **barra su una riga** di 48 px; titolo del periodo (Settimana, Mese) spostato **in fondo a destra**, dopo i comandi; comandi che non si stringono mai. Verificato con una sonda: «Oggi», tendina e interruttori alle stesse coordinate in Agenda, Settimana e Mese.
- **Sticky**: la barra del Mese resta in cima (`#vAz2 > .cal-bar`), e anche i giorni della settimana del Mese (`.cal-dow`, con `.cal-grid` in `overflow: clip`). Agenda e Settimana lo erano già.
- CSS in un blocco nuovo in fondo a `crm.css`. Backup `azioni_js_v88.bak`, `crm_css_v84.bak`.
- Prove: `barra_filtri` aggiornata (2, 3 e nuovi 3b, 3c, 3d); in `agenda_dnd`, `azioni2`, `gestisci_deal`, `standby_azione` un aiuto apre la tendina prima di cliccare un filtro. Copie di prima `*_py_v_pre_tendina.bak`. Non lanciate (AR).

## 29/11 — «Cerca per» senza Pipeline (voce 35)
- `CRM.html`: tolta l'opzione «Pipeline» da `#fScope`. `crm.js`: tolti il ramo `pipeline` di `corrisponde`, il salto automatico alla pipeline che corrispondeva in `cerca()`, il segnaposto e l'indice `_s.pipeline`. Restano Tutto, Deal, Azienda, Contatto, Etichetta. `crm.js` passa da 1494 a 1489 righe (numeri in `ARCHITETTURA.md` aggiornati).
- Prova `trascinamento_ricerca`: tolta la ricerca per pipeline, aggiunto il controllo che l'opzione non esista; valore atteso aggiornato in `esegui_prove.py`. Backup `crm_js_v87.bak`, `CRM_html_v87.bak`, `esegui_prove_v2.bak`, `verifica_crm_trascinamento_ricerca_py_v_pre_pip.bak`. Non lanciata (AR).
- (29/11) Etichetta: Paolo decide di tenerla per le prossime importazioni e di eliminarla dopo (lista lavori, voce 36).

## 29/11 — Segno dei filtri attivi a menu chiuso (voce 37)
- `crm.js`: `segnoFiltri(pulsante, n)` scrive `data-nf` e il suggerimento; chiamata a fine `disegna()` per `#menuToggle`; esposta in `CRM_API`. `azioni.js`: chiamata a fine `disegna2()` per `#menuToggle4`. `crm.css`: pallino col numero (`::after`) solo con `.layout.chiuso`.
- Conta i filtri laterali diversi da quelli di partenza; la ricerca no. Contatti e Aziende esclusi.
- Backup `crm_js_v88.bak`, `azioni_js_v89.bak`, `crm_css_v85.bak`. Prova nuova `verifica_crm_segno_filtri.py` (10 controlli, provata una volta come sonda: OK). Immagine `verifica/sonda/badge_filtri.png`.
- (29/11) Nota di Paolo: per scelte come quali filtri mostrare serviranno forse strumenti di personalizzazione, per l'amministratore o per l'utente (lista lavori, voce 38).

## 29/11 — Filtri laterali uniformi e Categoria (voce 39, punto AF)
- `azioni.js`, `lato2`: stessi filtri nelle tre viste, in quest'ordine: Assegnata a, **Categoria** (nuova, `AZ2.cat`), Pipeline (ristretta alla categoria), Status del deal (solo con una pipeline scelta), Canale, **Tipo** (ora anche in Agenda, ristretto al canale), Direzione. **Esito tolto** da Settimana e Mese. `lista2` applica Categoria e Tipo in tutte le viste; «Azzera filtri» e il segno sul pulsante del menu contano anche Categoria e Tipo.
- `crm.js`: filtro **Categoria** in testa ai filtri dei Deal (`S.fl.cat`, salvato in `crm_vista`), attivo in Elenco e Bacheca, nascosto in Pipeline; con una categoria scelta Pipeline propone solo le sue pipeline; «Azzera filtri» la toglie; conta nel segno dei filtri.
- Backup `crm_js_v89.bak`, `azioni_js_v90.bak`. Prova nuova `verifica_crm_filtri_laterali.py` (11 controlli, provata una volta come sonda: OK); `segno_filtri` corretta (usa `#azz`). Da lanciare nella serie (AR).
- (29/11) Segnata la richiesta di un'area solo per l'amministratore dove creare le categorie di pipeline (lista lavori, voce 40).

## 29/11 — «Cerca per» nell'area Azioni (voce 41)
- `CRM.html`: nella casella di ricerca delle Azioni il menu «Cerca per» (`#az2Scope`): Tutto, Deal, Azienda, Contatto, Testo, Categoria, Pipeline. `azioni.js`: `SC2`, `PH2`, `testoCerca2` (dove cerca ogni voce); «Tutto» cerca dove cercava prima. Riparte da «Tutto» a ogni apertura, come nei Deal. `crm.css`: lo stesso aspetto del menu dei Deal.
- Backup `CRM_html_v88.bak`, `azioni_js_v91.bak`, `crm_css_v86.bak`. Prova nuova `verifica_crm_cerca_azioni.py` (9 controlli, provata una volta come sonda: OK). Immagine `verifica/sonda/cerca_azioni.png`.

## 29/11 — Capitolo estetico (voce 15)
- **Pannello azione senza azione aperta**: il riquadro in cima (`#azPE`) non fa più da cornice scura al solo pulsante «Aggiungi azione» (CSS).
- **Schede di contatto e azienda**: angolo colorato con icona e «CONTATTO» / «AZIENDA» + nome, come la scheda del deal (`titoloAnag` in `anag.js`, CSS per `#anagD`).
- **Interruttori**: pista, pallino e movimento erano già uguali; ora anche i colori (spento `--c-text-3`, che segue il tema: prima era un grigio fisso; acceso `--c-accent`) e il peso della scritta. Eccezione voluta: le mezze pillole dello Stato del modulo di nuova azione.
- **Sforamenti**: sonda su tutte le aree e viste, quattro temi, larghezze 1024–1500 px, con scheda e pannello aperti. Trovato un solo sforamento vero: la barra delle Azioni (fatta oggi) sotto i 1280 px. Corretto con scritte corte degli interruttori e, sotto, solo gli interruttori (container query sulla barra). Corretti anche gli schiacciamenti delle barre in alto: casella di ricerca mai sotto 120 px, «Cerca per» senza scritta sotto i 1300 px anche nelle Azioni, selettore della pipeline a 110 px, conteggio nascosto sotto i 1100 px. Immagini in `verifica/sonda/`. Regole in `DOCUMENTO_GENERALE_CRM.md` §6.7b.
- **Nice to have**: nuovo capitolo §12 in fondo a `DOCUMENTO_GENERALE_CRM.md`, con §12.1 Animazioni (passaggio tra pannelli; scivolamento della scheda deal).
- Prova `barra_filtri`: il controllo 4 legge le scritte lunghe (`span.lg`); copia di prima `verifica_crm_barra_filtri_py_v_pre_corte.bak`.
- Backup: `crm_css_v87.bak`, `crm_css_v88.bak`, `azioni_js_v92.bak`, `anag_js_v9.bak`. Nota: copiando il backup di `anag.js` ho scritto per errore anche su `strumenti/anag_js_v1.bak`; se c'era una versione più vecchia con quel nome, la versione del 23/11 resta in `strumenti/archivio/2026-11-23/anag.js`.

## 29/11 — AM, AO, AS
- **AM**: l'area Azioni si apre sempre su Agenda (`azioni.js`: `AZ2.vista` parte da `ag`, la vista salvata non si rilegge). Prova `azioni2` aggiornata: apertura su Agenda e, dopo il ricaricamento partendo da Mese, di nuovo Agenda. Backup `azioni_js_v93.bak`, `esegui_prove_v3.bak`.
- **AO**: `agenda_regole`, `relazioni`, `vista_modifica` salvano l'immagine in `verifica/` invece che in `/tmp`. Copie di prima `*_py_v_pre_AO_AM.bak`.
- **AS** chiuso senza modifiche: un deal senza pipeline a regime non esiste (entra in pipeline come Prospect senza azioni); da gestire nell'importazione (voce 33). Regola scritta in `MODELLO_E_REGOLE.md` §2 punto 11.
- AN unito alla pulizia degli stili (voce 15).

## 29/11 pomeriggio — Serie completa delle prove (AR)
- 50 prove: 46 OK al primo lancio, `bacheca_colonne` rossa solo sotto carico. Corrette due prove nuove scritte male (`menu_azioni` controllo 3, `menu_deal` 10b) e un difetto vero: a 1200 px la casella di ricerca allargata in mattinata (min 340 px) schiacciava a zero le tacche della pipeline (`progresso_ricerca`). Ora: ricerca almeno 282 px in Pipeline e Bacheca sotto i 1300 px, testo almeno 100 px; tacche visibili da 1152 px. Rilanciate le prove della barra e della ricerca: OK. Risultato 50/50. Backup `crm_css_v89.bak`.
- Ambiente: `chromium-headless-shell` non scaricabile; sostituito con uno script che usa il Chromium completo (`GUIDA_PROVE.md` §9).

## 29/11 — Tempi e attese: campi, comandi, etichetta sulle azioni (voce 42)
- **Deal** (`crm.js`): «Data fine» diventa **Scadenza** (facoltativa, solo data; in vista «superata da N giorni», `scadTxt`); nuovo campo **Obiettivo economico** (€, facoltativo, `obiettivo` in `KCAMPI`, `obTxt`). Si modificano con la matita.
- **Stati di pipeline** (`crm.js`): **durata massima** facoltativa, interruttore + giorni accanto a ogni stato aperto da «Attivati» in poi, in Gestione pipeline; campo `g` negli stati di `crm_pipe` (0 = spenta); passa anche da copia, duplica, salvataggio. La scheda mostra «N giorni (max M)». `maxStato`, `CRM_API.maxStato`, `CRM_API.giorniStato`.
- **Azioni** (`azioni.js`): **attesa massima** facoltativa nel modulo (interruttore + giorni), campo `att` (999 = spenta, valore di partenza). Etichetta **AZIONE FERMA** (`ferma`): un debito aperto oltre l'attesa (In ritardo dalla data dell'azione, Manca follow-up dal completamento, Attende risposta dalla ricezione), solo su deal attivi; vince sull'etichetta di partenza, stessa classe di In ritardo (`conf`), compresa nel filtro «Scadute» e nel colore delle tessere di Settimana e Mese.
- Backup `crm_js_v90.bak`, `azioni_js_v94.bak`, `crm_css_v90.bak`. Prova nuova `verifica_crm_tempi.py` (14 controlli): OK; rilanciate 16 prove vicine: OK. Immagine `verifica/sonda/durata_stati.png`.
- Prossimo passo: etichette sulla tessera del deal (voce 43).

## 29/11 primo pomeriggio — Etichetta del deal (voce 43) e «Revisione» (voce 44)
- **Etichetta del deal** (`azioni.js`: `ultimaAz`, `debitoAz`, `etichettaDeal`; `crm.js`: `etD`, `etH`, `etC` al posto di `fermoH`): una sola etichetta accanto ai giorni nello stato (pipeline, bacheca, elenco): VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO · etichetta dell'ultima azione · niente. Limite A e caso «Manca follow-up» come deciso da Paolo. Tessere vinte con bordo verde e tinta, perse con bordo rosso, scadute/ferme con bordo arancio scuro. Riquadro della scheda: «Deal scaduto» / «Deal fermo» col dettaglio, al posto di «Deal fermo da N giorni».
- **Tolta la regola dei 14 giorni**: `fermo`, `FERMO_GG` (anche da `CRM_AZ`), badge «Fermo» (stile lasciato commentato in `crm.css` come superato).
- **«Variazione manuale» → «Revisione»** (decisione di Paolo): testi del programma, prove e documenti correnti; chiave `forz` invariata.
- Backup `crm_js_v91.bak`, `azioni_js_v95.bak`, `crm_css_v91.bak`, `anag_js_v10.bak`, `CRM_html_v89.bak`, prove toccate `*_py_v29-11.bak`. Prova nuova `verifica_crm_etichette_deal.py` (12 controlli): OK; `26nov` aggiornata alla nuova etichetta; rilanciate `26nov`, `menu_azioni`, `forzature`, `menu_deal`, `ricevute`, `standby_azione`, `tempi`, `gestisci_deal`, `progresso_ricerca`: tutte OK. Immagine `verifica/sonda/etichette_deal.png`.
- Documenti: MODELLO §7.8 e §8, DOCUMENTO_GENERALE §6 e §7.6, GUIDA_CRM, AZIONI (riassunto), ARCHITETTURA (funzioni e righe), GUIDA_PROVE, PASSAGGIO_PYTHON_SUPABASE, LISTA (43, 44).
- 29/11: AQ, deciso da Paolo che l'eliminazione di un deal chiederà un motivo obbligatorio; si fa insieme a log e cestino, non ora.

## 29/11 pomeriggio — Vivaio e Impostazioni, prove vecchie (S), residui (AN), pulizia degli stili (15)
- **Colonna delle aree** (`CRM.html`, `crm.js`, `crm.css`): icona Vivaio (piantina, `#rVivaio`) in cima, sopra Deal; icona Impostazioni (rotellina, `#rImpost`) in fondo. Entrambe inattive (spente, senza effetto al passaggio, come Team). Decisione di Paolo: Impostazioni esiste per tutti, contenuti solo dell'amministratore.
- **S**: prove ritirate e residui spostati in `strumenti/obsoleti/` (`LEGGIMI_OBSOLETI.md`).
- **15, pulizia degli stili**: `crm.css` senza dichiarazioni sovrascritte (−113) né regole vuote (−27); nuovo foglio `crm-colori.css` con tutti i colori che hanno un significato (caricato fra `stile-paolo.css` e `crm.css`); nuovo documento `STILI.md`; strumenti di verifica in `strumenti/stili/`. Stili calcolati prima/dopo: identici.
- **AN, residui**: vedi la voce AN della lista (tolti vecchio interruttore Standby, `virtuali`, `riprendere`, `rimanda` del vecchio pulsante, «Forzatura», `annullata`; commenti; `<div>` chiuso; titolo con 396 deal). Prova `26nov` aggiornata (non usa più `riprendere`).
- Backup: `CRM_html_v90.bak`, `crm_js_v92.bak`, `crm_css_v92.bak`, `azioni_js_v96.bak`, `anag_js_v11.bak`. Serie completa: 52 su 52 OK (due rosse sotto carico, OK rilanciate). Immagine `verifica/sonda/rail_aree.png`.
- Segnato (voce 45): pannello delle viste preferite per utente.
- Documenti: `STILI.md` (nuovo), `CLAUDE.md` (rimando), `ARCHITETTURA.md` (file, ordine di caricamento, righe), `GUIDA_CRM.md` §11 e file, `DOCUMENTO_GENERALE_CRM.md` §5.6–5.7 e §10, `GUIDA_PROVE.md` §7 e §9, `LISTA_LAVORI_CRM.md`.
- 29/11 sera: deciso da Paolo il percorso online: prima gli utenti (offline, con la forma dei dati di Supabase), poi database multiutente su Supabase con programma Python locale. Segnato in PASSAGGIO_PYTHON_SUPABASE §2 e voce 11.
- 29/11 sera: decisioni di Paolo sugli utenti (visibilità per responsabili e Non assegnati; anagrafiche visibili a tutti; regole Avverti / Impedisci sulle anagrafiche). Segnate nella voce 11.

## 29/11 sera — Utenti, registro, cestino (voci 11 e AQ)
- **Nuovo `utenti.js`** (caricato fra `stile-paolo.js` e `crm.js`, espone `CRM_UT`): utenti con ruolo (Paolo superamministratore), «Chi sei?» alla prima apertura, sigla in basso a sinistra (cambia utente, cestino), visibilità dei deal per utente, registro di chi ha fatto cosa (aggancio a `localStorage.setItem` sulle chiavi dei dati), cestino.
- **Colonna delle aree**: tolta l'icona Team; Team e Utenti sono voci delle **Impostazioni** (solo amministratori); Registro solo per il superamministratore.
- **`crm.js`**: al caricamento restano solo i deal visibili (gli altri in `nascosti`, usati da Contatti e Aziende); `creato_da` sui deal nuovi e duplicati; `nuovoId` conta tutti i deal creati; eliminare un deal chiede il motivo e lo mette nel cestino; `CRM_API.tuttiDeals`, `eliminato`, `ripristinaDeal`; eliminazioni di prima messe nel cestino.
- **`azioni.js`**: firma `autore` sulle azioni nuove; eliminare un'azione la mette nel cestino; `CRM_AZ.annullata`, `ripristina`.
- **`anag.js`**: aziende e contatti da tutti i deal (anche non visibili); nella scheda i deal degli altri solo come numero; eliminazione nel cestino con la scheda; `CRM_ANAG.cancellato`, `ripristina`.
- **Stili**: in fondo a `crm.css` (sigla, finestre, tabelle), solo variabili.
- **Prove**: tutte aprono con `?utente=PA`; nuova `verifica_crm_utenti.py` (19 controlli); `menu_deal` aggiornata. Serie completa 53 su 53 OK.
- Backup: `CRM_html_v91.bak`, `crm_js_v93.bak`, `azioni_js_v97.bak`, `anag_js_v12.bak`, `crm_css_v93.bak`, prove in `strumenti/prove_prima_utenti/`. Immagini `verifica/sonda/ut_*.png`, `utenti_cestino.png`.
- Documenti: `MODELLO_E_REGOLE.md` §11 (nuovo) e §2, `ARCHITETTURA.md`, `DOCUMENTO_GENERALE_CRM.md` §5.5, §5.7, §5.8, §10, `PASSAGGIO_PYTHON_SUPABASE.md` §8, `GUIDA_PROVE.md`, `STILI.md`, `CLAUDE.md`, `LISTA_LAVORI_CRM.md`.
- **29/11 sera, accesso con password** (richiesta di Paolo, uso transitorio): «Chi sei?» sostituito da una pagina di accesso (utente + password) che copre il CRM; accesso valido finché il browser resta aperto (`sessionStorage`); sigla › Cestino, Cambia password, «Vedi come…» (superamministratori), Esci. Password mai scritte: solo sale e impronta PBKDF2-SHA256; impronte iniziali di PA e CM in `utenti.js`. Caterina Massa superamministratrice. Il superamministratore dà o cambia la password dalla finestra Utenti; nel registro le password compaiono come «•••». `?utente=` vale solo nelle prove automatiche. Prova `utenti` aggiornata: 25 controlli OK; 10 prove vicine OK. Backup `utenti_js_v1.bak`, `CRM_html_v92.bak`, `crm_css_v94.bak`, `verifica_crm_utenti_py_v1.bak`.
- 29/11 sera (decisioni di Paolo): dopo l'accesso con la password si parte sempre dall'area Deal, vista Pipeline; il **Cestino** ha un'icona propria, per tutti, subito sopra la sigla (tolto dal menu della sigla). Prova `utenti`: 27 controlli OK; `navigazione`, `temi`, `livelli` OK. Backup `utenti_js_v2.bak`, `CRM_html_v93.bak`, `crm_css_v95.bak`.
- 29/11 sera: prova di collegamento a Supabase riuscita (strumenti/supabase/PROVA_COLLEGAMENTO.bat, prova_collegamento.py; esito in esito_prova_collegamento.txt): Postgres 17, database vuoto. Password solo in AppData; certificato prod-ca-2021.crt accanto allo script; verifica del certificato attiva.

## 29/11 sera — «Da sistemare» (voce 47)
- Nuovo `dasistemare.js` (dopo `azioni.js`, espone `CRM_DS`) e finestra `#dsD`: area dei superamministratori in Impostazioni › Da sistemare, con il numero sulla rotellina. Tre gruppi: deal senza pipeline, deal senza responsabile (vuoto o non utente attivo), azioni senza data o con data presunta. Operazioni in blocco con Annulla: Colloca, Assegna, Dai questa data, Conferma la data presunta, Elimina… (motivo, cestino).
- `crm.js`: `CRM_API.colloca`, `assegnaResp`, `eliminaMolti`. `azioni.js`: `CRM_AZ.senzaData`, `datiMolte`. `utenti.js`: voce di menu; regola di visibilità: senza responsabile = come i non assegnati.
- Prova nuova `verifica_crm_da_sistemare.py` (14 controlli) OK; `utenti` aggiornata (27) OK; altre 8 prove vicine OK. Backup `crm_js_v94.bak`, `azioni_js_v98.bak`, `utenti_js_v3.bak`, `CRM_html_v94.bak`, `crm_css_v96.bak`. Immagine `verifica/sonda/da_sistemare.png`.
- 29/11 sera: documenti allineati anche per «Da sistemare» e accesso: STILI.md (mappa righe crm.css), CLAUDE.md (rimando), GUIDA_CRM.md.
- 29/11 sera: Impostazioni › Esporta dati (superamministratori): file JSON con tutte le chiavi crm_ del browser, per l'importazione in Supabase. Backup utenti_js_v4.bak. Provato con una sonda (download riuscito).
- 29/11 sera: nuovo PASSAGGIO_CONSEGNE_SUPABASE.md per la sessione di Claude Code (git e database).

## 30/11/2026 — database Supabase (passo 2, 3 e inizio del 4)
- Mattina: tabelle create su Supabase (migrazioni 001–004) e dati importati (395 deal, 159 azioni, 98 collegamenti, 351 aziende, 357 contatti; esclusi i dati di prova). Schema `prova` con gli stessi dati. Caterina Massa diventa utente; pipeline modificabili solo dal superamministratore (Paolo). Voci 48 e 49 di `LISTA_LAVORI_CRM.md`.
- Passo 4, sola lettura: migrazione 005 (accesso e regole di lettura), `config.js`, `db.js`, `CRM_online.html` (generata), `utenti.js` (Esci e Cambia password con Supabase). Prove `prova_regole` e `prova_confronto` OK; `ARCHITETTURA.md` §15, `GUIDA_PROVE.md` §10.
- Pomeriggio: versione online completa in lettura: «N deal di altri» in Contatti e Aziende, registro e cestino letti dal database (`db.js`, `anag.js`, `utenti.js`); `esegui_prove.py` legge in utf-8 su Windows. Prove: 54 su 54 OK, `prova_confronto` OK (anche variante cestino).
- Sera: **scritture online** (decise e provate da Claude su richiesta di Paolo): migrazione 006 su `prova` e `public`; `db.js` salva le differenze dopo ogni gesto con `crm_salva`, versioni, avvisi (Salvato, in attesa, NON SALVATO, altri hanno modificato); `crm.js` nasconde online la barra «solo in questo browser». Prove: 51/54 sulla pagina online con rilettura, `prova_scritture`, `prova_due`, `prova_regole`, `prova_confronto` OK. `ARCHITETTURA.md` §15.1, `GUIDA_PROVE.md` §10.1.
- Sera, dopo le risposte di Paolo: AV (gestione pipeline solo al superamministratore, interruttore `PIPE_TUTTI`), AU («Dai questa data» futura sposta solo le DA FARE, con spiegazione), AW verificato (ripristini del cestino visibili solo fino al ricaricamento; restano nel registro). Prove OK offline e online.
- Sera: AW fatto, ripristini del cestino ricostruiti dal registro (migrazione 007 su `prova` e `public`, `db.js`). Prove OK.
- Notte: git (`C:\dev\crm`, repository privato su GitHub) e sito su Cloudflare con cancello Access; da ora si lavora solo nel repository (`CLAUDE.md` §0).
- 30/11 notte (richiesta di Paolo): Agenda, colonne «Da gestire» e «Gestite» ben distinte anche nei giorni vuoti: ogni cella ha fondo e bordo propri (`crm.css`, regola `.az2-c`). Prove dell'Agenda e `temi` OK, dichiarazioni morte 0.
- Notte: accessi dal CRM (il superamministratore crea gli accessi e assegna password dalla finestra Utenti, funzione dei server `crm-accessi`, migrazione 008) e «Password dimenticata?» con codice via email. Da installare nel pannello di Supabase: la funzione, la posta aziendale (SMTP), il modello dell'email.
- Notte: profili e permessi (Utente, Freelance, Referente, personalizzabili), migrazione 009 su `prova` e `public`, finestra Utenti, gestione pipeline e «Nuovo deal» secondo i permessi.
- Notte tardi (decisione di Paolo): **tipo di utente** al posto del profilo (Superadmin, Admin, Referente, Utente, Freelance o Personalizzato), permessi in più (utenti, registro, Da sistemare, autori nel cestino), registro proprio per chi non è superamministratore. Migrazione 010 su `prova` e `public`. Prove OK.
- Notte tardi (decisione di Paolo): **persone e accessi**. Le persone non sono per forza utenti; il superadmin associa l'accesso a una persona e le dà il controllo di altre persone; nel deal il responsabile modifica, chi è a supporto vede soltanto (non peius: vincono i permessi dell'utenza). Migrazione 011 su `prova` e `public`; finestra «Persone e accessi»; scheda del deal e azioni in sola lettura per chi è a supporto. Prove OK.
- 1/12 (richiesta di Paolo): pulsante «+ Pipeline» a destra del titolo «CRM Citiculture», solo per chi può creare pipeline e solo nell'area Deal. Prove OK.
- 1/12 (Paolo): il pulsante «+ Pipeline» usa il colore del tema (classe `primary`, come «Nuovo deal»: blu, verde petrolio, blu ardesia, arancione sullo scuro).
- 1/12 (segnalazione di Paolo): nell'Agenda, nel suo Chrome, i giorni con azioni scadute perdevano la colonna «Da gestire» e le Gestite finivano sotto di lei. Causa: il blocco pubblicità nasconde la classe `scad`. Rinominate le classi (`az2-scaduta`, `dt-scad`, `det scaduto`); provato anche simulando il blocco. Prove OK; `barra_filtri` 3c fallisce già da prima.
- 1/12, 8:25 (richiesta di Paolo): **ricarica completa dei deal da Mokapen** sul database online. Tolti i dati vecchi (395 deal, 159 azioni, 351 aziende, 357 contatti; copia in `strumenti/supabase/import/copia_public_2026-12-01_0825.json`), caricati da `deal_completo.csv` 629 deal, 616 azioni, 549 aziende, 601 contatti. Benedict non aveva creato nulla da tenere. Nuovi script `copia_database.py` e `ricarica_mokapen.py`. Pagina online controllata (PA: 629 deal, nessun errore).
- 1/12, 11:10 (richiesta di Paolo): i 255 deal di Luca Balbiano passano a Caterina Massa come responsabile, Luca a supporto; le 245 azioni di Luca su quei deal passano a Caterina. Copia prima in `strumenti/supabase/import/copia_public_2026-12-01_1110.json`. Nuovo script `passa_responsabile.py`. Pagina online controllata come CM: Dierre visibile, nessun errore.
- 1/12 (Caterina e Paolo): **matita accanto ai nomi di aziende e contatti** (scheda del deal, pannello azione, schede di aziende e contatti) per aprirne la scheda e modificarli; **«A supporto» ovunque** (registro: «A supporto dei deal»; documenti attuali). Copie: `strumenti/anag_v1.bak`, `crm_v4.bak`, `azioni_v3.bak`, `utenti_v2.bak`, `crm_css_v4.bak`. Prove: anagrafiche, nuovo_contatto, scheda_modifica, scheda_agganciata, utenti, livelli, azioni2, contatti_sel tutte OK; pagina online provata come PA.
- 1/12, 14:00 (decisione di Paolo): **«Vedi come» in una scheda nuova, sola visualizzazione, con barra in cima**; le regole le applica il database (migrazione 012, applicata su prova e public; copia di prima `strumenti/supabase/import/copia_public_2026-12-01_1401.json`). Copie: `strumenti/db_v2.bak`, `utenti_v3.bak`, `crm_v5.bak`, `azioni_v4.bak`, `finto_supabase_v1.bak`. Prove OK: prova_vedi_come e prova_vedi_come_pagina (prova e public), prova_regole, prova_profili, prova_scritture, prova_accessi; utenti, scheda_modifica, livelli, anagrafiche, azioni2, navigazione.
- 1/12, 15:00 (Caterina e Paolo): **azienda (una sola) e contatti gestiti dalla scheda del deal**, con le domande di associazione; **«Nuovo deal»** con una sola azienda e conferma se manca azienda o contatto. **Corretti i contatori dei codici** rimasti indietro dopo la ricarica del mattino (contatti, aziende e azioni nuovi venivano rifiutati). Copie: `strumenti/anag_v2.bak`, `crm_v6.bak`, `crm_css_v5.bak`, `CRM_online_v4.bak`, `CRM_html_v4.bak`, `ricarica_mokapen_v1.bak`. Nota: copiando ho sovrascritto per errore `CRM_online_v1.bak` e `CRM_html_v1.bak`; ricostruite da git (primo commit del 30/11, coerente con la v2 delle 00:07). Prove OK: prova_scheda_contatti; scheda_modifica, scheda_agganciata, nuovo_da_area, nuovo_contatto, anagrafiche, contatti_sel, relazioni, menu_deal; prova_profili_pagina, prova_due.
- 4/12 (Paolo): **cartella di lavoro riportata in `99 APPLICATIVI\CRM`** (copia git in pari con GitHub, con il materiale fuori da git di `C:\dev\crm`); **grafica delle tessere** rifatta (cerchio con le iniziali in alto a destra, etichetta in basso a destra). Copie `strumenti/crm_v7.bak`, `crm_css_v6.bak`. Prove OK: 26nov, etichette_deal, bacheca_colonne, bacheca_navigazione, bacheca_raggruppamenti, bacheca_scrub, bacheca_separatori, avanzamento_colonne, temi, selezione.
- 4/12, 15:35 (Paolo): **285 deal «Non assegnati» collocati nelle pipeline** (scelta primaria), Illumia a Paolo, città e provincia su 66 aziende senza indirizzo; restano 16 deal da decidere. Voci 67 e 68 della lista. Copia di prima: `strumenti/supabase/import/copia_public_2026-12-04_1535.json`.
- 4/12 sera (Paolo): **spostare un deal in un'altra pipeline lo riapre, tranne se lo metti Vinto, Perso o in Standby** nella pipeline di arrivo (voce 69).
- 4/12 sera (Paolo): **team del deal con un campo per ruolo** (Collaboratori, A supporto) e tendina di caselle; tre prove online corrette perché non aprissero più la vecchia cartella `C:/dev/crm` (voce 70).
- 4/12 sera (Paolo): **pipeline e stato attivi anche nella scheda in modifica; il nome della pipeline apre il menu delle altre pipeline con le colonne**; separatore nei sottomenu corretto (voce 71).
- 4/12 sera, ramo `outlook-calendario` (Paolo): **calendario Outlook in sola lettura nelle viste Settimana e Mese**, primo passo della voce 72: migrazione 017 su `prova` e `collaudo`, funzioni `ms-collega` e `ms-ritorno`, `outlook.js` (`INTEGRAZIONE_OUTLOOK.md` §5). Non in `main`.
- 4/12 sera (Paolo): difetti del 3/12 (voce 73): Salva e Invio nelle schede di contatti e aziende; descrizione lunga dell'azione compressa; barre delle colonne a filo con pallino; **migrazione 016 su `public`** (niente più «NON SALVATO … recapito_principale_ct»); niente più «indietro» col touchpad a due dita, guardia leggera per gli altri casi; capitolo `ADATTIVITA_E_MOBILE.md`.
- 6/12, ramo `outlook-calendario` (Paolo): **«Agenda» diventa «Agenda task» con il fulmine; selettore «Solo task / Tutti gli impegni»** nella barra dell'area Azioni (di partenza «Solo task», la scelta resta nel browser; in Agenda task fermo su «Solo task»); con il selettore le scritte della barra si accorciano prima, perché il titolo della settimana resti intero (voce 72, passo 3).
- 6/12 sera, ramo `outlook-calendario` (Paolo: «leva lo switch da agenda»): **in Agenda task il selettore «Solo task / Tutti gli impegni» non c'è più**; resta in Settimana e Mese.
- 7/12 (Caterina, regola di Paolo): **azioni completate nel passato** (voce 74). Una nuova azione con data passata e già COMPLETATA non si salvava (i due avvisi si rimandavano l'uno all'altro): ora un solo avviso con «Sì, completata il …» / «No, completata oggi». «Segna come completata» su un'azione passata tiene la sua data (prima diventava sempre adesso); su una futura la data diventa oggi, con avviso. `eseguita` (`completata_il`) è sempre il momento della registrazione; nel dettaglio «Segnata COMPLETATA il …». `azioni.js` (copia `azioni_v8.bak`), prova `verifica_crm_completata_passato`.
- 7/12 (Paolo, voce 72): **Outlook in scrittura e per tutti gli utenti**. Pulsante sdoppiato «Aggiungi azione | Nuovo evento» e «+ Evento» (evento semplice nel calendario principale, senza promemoria; dall'Agenda task con l'avviso che l'Agenda gestisce solo task); «Salva come azione» da un evento Outlook; calendario «CRM Citiculture» in Outlook con le task proprie e dei propri deal (completate con «✓», senza promemoria, «libero», comanda il CRM). Migrazione 018; `ms-collega` e `ms-ritorno` con `Calendars.ReadWrite`.
- 7/12 sera (Paolo, voce 72): prova col calendario vero dopo «Ricollega». Corretti: troppe chiamate insieme a Microsoft (3 alla volta, con nuovo tentativo) e doppioni nel calendario «CRM Citiculture» da due giri contemporanei (migrazione 019, un giro alla volta; i giri di controllo tolgono gli eventi che il CRM non conosce). Funzioni pubblicate da Claude dal pannello di Supabase.
- 7/12 sera (Paolo): nel pannello azione «Aggiungi azione» e «Aggiungi evento semplice» della stessa larghezza; il modulo dell'evento Outlook sta nel pannello, non più in una finestra sopra; «+ Evento» apre il pannello già sul modulo.
- 7/12 sera (Paolo): selettore «Solo task / Tutti gli impegni / **Solo il mio calendario**»: con la terza scelta Settimana e Mese mostrano solo gli appuntamenti Outlook.
- 7/12 sera: prova `barra_filtri` 3c corretta (con pochi dati il Mese non scorreva; ora finestra bassa). 57 prove offline su 57 OK.
- 7/12 sera (Paolo): «Aggiungi azione» e «Aggiungi evento semplice» della stessa altezza in ogni stato.
- 8/12 (Paolo): i pulsanti in cima al pannello azione non si stringono più quando si apre un modulo.
- 10/12 (Paolo, richiesta dell'8/12): nel pannello azione il pulsante aperto è pieno del suo colore e l'altro grigio; il modulo dell'evento Outlook perde la frase di spiegazione e ha in cima «Collega a Deal» con la ricerca del deal («Titolo (Pipeline)»; il deal va nel testo dell'evento e «Salva come azione» lo propone); il deal di una nuova azione si cerca scrivendo, non più da una tendina; «Salva come azione» / «Apri in Outlook» anche col tasto destro. Funzione `ms-collega` ripubblicata. Prove offline tutte OK; online `menu_azioni` (404 in console) e `agenda_regole` rosse anche col codice di prima.
