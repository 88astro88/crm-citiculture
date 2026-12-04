# CRM Citiculture — modello dei dati e regole di comportamento

Scritto il 29/11/2026 leggendo il codice. Descrive ciò che il programma fa oggi, con i nomi usati nel codice tra parentesi. Dove una regola nasce da una decisione di Paolo c'è la data; la storia delle decisioni è in `AZIONI.md` e `MODIFICHE_25-26_NOV.md`.
Dove stanno i file, le funzioni e le chiavi salvate: `ARCHITETTURA.md`.

## 1. Le cose di cui parla il CRM

| Cosa | Che cos'è | Dove vive oggi |
|---|---|---|
| **Deal** | Una trattativa con un'azienda per uno scopo. | `crm_dati.js` (389 importati) più `crm_nuovi` (creati e copie) |
| **Pipeline** | Un ambiente di vendita con i suoi stati (PIACENZA, SAN LUIGI…). | `crm_pipe` |
| **Stato** | Una colonna della pipeline, di tipo aperto, vinto o perso. | `crm_pipe` |
| **Azienda**, **Contatto** | Anagrafiche, ricavate dai nomi scritti nei deal. | `crm_anag` |
| **Legame azienda–contatto** | Chi lavora dove, con ruolo. | ricavato dai deal, più `crm_anag.leg` |
| **Azione** | Una cosa fatta o da fare su un deal: registro unico. | note importate nei deal, più `crm_azioni` |
| **Chiusura** | Motivo (e cifra) di un deal vinto o perso. | `crm_chiusure` |
| **Standby** | Deal aperto messo in pausa, con un motivo. | `crm_sosp` |
| **Revisione** | Traccia automatica di un cambio fuori dal percorso normale. | un'azione di tipo `forz` |
| **Utente** | Paolo Astrua (PA), Luca Balbiano (LB), Alberto Cardile (AC), Caterina Massa (CM), Marco Fontebasso (MF). | `crm_dati.js`, `meta.utenti` |

Non esiste un login: gli utenti servono come responsabile, a supporto e assegnatario. Il programma non sa chi lo sta usando.

## 2. Deal

**Campi** (`crm_dati.js`): `id`, `idm` (id Mokapen), `titolo`, `az[]` (aziende), `ct[]` (contatti), `resp` (responsabile), `collab[]`, `stato`, `esito`, `prio` (ignorato dal 20/11), `origine`, `tag[]`, `pl[]` (pipeline), `creato`, `agg` (aggiornato), `fine`, `desc`, `azioni[]`, `scad`. I creati hanno in più `_nuovo` e, se sono copie, `copia_di`.

**Regole**
1. **Un deal sta in una sola pipeline** (decisione del 20 e 23/11). `pl` è un elenco solo per compatibilità con i dati importati; il programma usa `pl[0]`.
2. Per avere lo stesso lavoro in un'altra pipeline il deal si **duplica**: la copia è un deal a sé (`NUOVO-nnn`, con `copia_di`), senza azioni, senza scadenza e senza standby, che restano sull'originale. Oppure si **sposta**: stesso deal, altra pipeline.
3. I 5 deal importati con più pipeline sono stati separati al primo avvio: l'originale tiene la prima, le altre 7 sono copie. Per questo il file ha 389 deal e l'app 396.
4. **Identificativi**: `DL-` più il numero Mokapen per gli importati; `NUOVO-001…` per creati e copie (provvisorio, vale solo nel browser).
5. Aziende e contatti del deal sono **nomi**: lo stesso nome in due deal è la stessa azienda o persona. Più aziende e più contatti per deal, e viceversa.
6. **Esito** (aperto, vinto, perso) non è un campo: è il tipo dello stato in cui il deal si trova.
7. **Scadenza** (`scad`) non è un campo: è la data della prossima azione da fare del deal.
8. **Tempo nello stato**: dall'ultimo cambio di stato fatto nell'app (`crm_quando`); per i deal mai spostati, dalla data di aggiornamento del file (approssimato). Sulle tessere «N g», rosso da 30 giorni.
9. **Campi modificabili dalla scheda** (matita): titolo, responsabile, persone a supporto, origine, data fine, descrizione. Dall'1/12 la matita accanto al nome di un'azienda o di un contatto (scheda del deal, pannello azione, schede di aziende e contatti) apre la sua scheda per modificarlo. ~~Aziende e contatti si aggiungono creando un contatto da un'azione.~~ (superato l'1/12: azienda e contatti si gestiscono anche dalla scheda del deal, §11.17) Il titolo non può essere vuoto.
11. **Deal senza pipeline** (regola di Paolo, 29/11): a regime non esiste. Un deal nasce **dentro una pipeline, come Prospect, senza azioni**; prima di allora non esiste. Per questo i deal «Non assegnati» non sono «attivi» e le loro azioni non ricevono avvisi né follow-up: non va cambiato. I 344 deal importati senza pipeline si sistemano nell'importazione (voci 33 e T).
10. ~~Un deal creato non si può cancellare (solo «Annulla» subito dopo la creazione).~~ **Superato il 29/11**: ogni deal (importato, creato o copia) si elimina dal tasto destro, «Elimina…» (richiesta di Paolo del 29/11). Regole com'è oggi: conferma nella finestra «Attenzione», ~~senza motivo (motivo obbligatorio: da decidere, voce AQ)~~ **dal 29/11 con motivo obbligatorio**; «Annulla» nel messaggio subito dopo; ~~**da fare**: log delle eliminazioni e cestino da cui ripristinare~~ **fatto il 29/11**: registro e cestino (§11), da cui il deal si ripristina; il deal sparisce da tutte le viste e dai conteggi, le sue azioni non compaiono più; dati, azioni e legami restano salvati (`crm_eliminati`), quindi l'eliminazione è reversibile dal cestino; le copie del deal restano. L'eliminazione non lascia una Revisione (il deal non c'è più per mostrarla).

**Scadenza e obiettivo economico** (29/11, decisioni di Paolo): facoltativi, si scrivono nella scheda con la matita. La scadenza è il campo che si chiamava «Data fine», solo data; superata, la scheda dice «superata da N giorni». L'obiettivo economico è in euro. Servono all'etichetta «DEAL SCADUTO» (da fare).

**Deal attivo** (`dealAttivo`): aperto, assegnato a una pipeline vera (non «Non assegnati»), non in standby. Molte regole delle azioni valgono solo per i deal attivi.

## 3. Pipeline e stati

0. **Durata massima di uno stato** (29/11, decisione di Paolo): facoltativa, in giorni, si accende in Gestione pipeline accanto agli stati aperti da «Attivati» in poi (non sul Prospect, non su Vinto e Perso). La scheda del deal la mostra accanto al tempo nello stato: «40 giorni (max 30)». Serve all'etichetta «DEAL FERMO» del deal (da fare).

1. Ogni pipeline ha un nome unico (senza il segno `|`), una categoria facoltativa e un elenco ordinato di stati. Ogni stato ha un nome e un tipo: **aperto**, **vinto** (win) o **perso** (fail).
2. **Stati obbligatori**: il primo è il **Prospect** (mai contattato), il secondo è **«Attivati»** (contattato almeno una volta; 28/11). Entrambi aperti, rinominabili, non eliminabili né spostabili. Poi gli altri stati aperti, a scelta. Infine esattamente **uno stato di win e uno di fail**.
3. Gli stati aperti stanno prima di win e fail. I nomi degli stati non si ripetono dentro una pipeline. **Uno stesso nome di stato ha lo stesso tipo in tutte le pipeline** (limite del programma: la mappa `TIPO` va dal nome al tipo).
4. Pipeline nuova: parte da Prospect, Attivati, In corso, Vinto, Perso (`SCHEMA_BASE`), oppure copiando gli stati di un'altra. Le pipeline nate dai dati importati hanno i 12 stati di Mokapen più «Attivati».
5. Eliminando uno stato che contiene deal si sceglie in quale stato spostarli.
6. **«Non assegnati»** è la pipeline speciale: non si elimina e non si rinomina, non ha categoria, e riceve i deal delle pipeline eliminate. I suoi deal non sono «in lavorazione»: non possono essere vinti o persi dalla tendina, non sono mai fermi, le loro azioni non risultano mai «manca follow-up» o «attende risposta». Oggi contiene 344 deal su 396 (lista lavori, voce T).
7. **Eliminare una pipeline non elimina i deal**: vanno in «Non assegnati» (stato con lo stesso nome, altrimenti il primo dello stesso tipo) e ognuno riceve una Revisione «Cambio di pipeline» con motivo automatico. Non si può annullare.
8. **Categorie**: lista chiusa, al massimo 15, di partenza Adozione, Location, Formazione. Rinominare una categoria la cambia in tutte le pipeline che la usano. Raggruppa le pipeline nel selettore in barra ed è un raggruppamento possibile in elenco e bacheca.
9. Il nome della pipeline è l'etichetta dei suoi deal: PIACENZA è la pipeline, i suoi deal sono «deal di PIACENZA».

Oggi: PIACENZA, SAN LUIGI, POLITECNICO (Adozione); GENOVA, MILANO (Location); GENERALE e Non assegnati (senza categoria).

## 4. Cambiare stato a un deal

Si può fare trascinando la tessera, dalla tendina «Stato del deal», da un'azione (campo «Stato del deal» del modulo, «Registra risposta», Fail). Tutte le strade passano dagli stessi controlli (`sposta` → `conChiusura`).

| Passaggio | Cosa chiede | Cosa resta |
|---|---|---|
| Da aperto ad aperto | niente | lo stato nuovo, con «Annulla» nel messaggio |
| Da aperto a **vinto** | motivo (obbligatorio, fino a 300 caratteri) e cifra (obbligatoria, anche 0) | chiusura `{m, i, q, pr}` |
| Da aperto a **perso** | descrizione delle cause (obbligatoria, fino a 300) | chiusura, più una nota «Causa del fail» nello storico |
| Da chiuso ad aperto (**riapertura**) | finestra «Attenzione» con motivo obbligatorio (fino a 400) | la chiusura viene tolta; Revisione «Deal riaperto dopo la vittoria» o «Deal riaperto dopo il fail» |
| Da vinto a perso o viceversa | «Attenzione» con motivo, poi i dati della nuova chiusura | Revisione «Esito cambiato su deal chiuso» |
| **Ritorno in Prospect** di un deal che ha già comunicazioni completate, in uscita o ricevute | «Attenzione» con motivo | Revisione «Ritorno in Prospect» |
| **Cambio di pipeline** (sposta) | motivo obbligatorio nel modulo «Sposta» (fino a 400); si sceglie cosa il deal porta con sé (responsabile, persone a supporto, referenti) | Revisione «Cambio di pipeline»; ~~un deal chiuso, spostato, si riapre~~ (superato il 4/12) **dal 4/12 (Paolo): spostare un deal lo riapre, tranne se nella pipeline di arrivo lo metti Vinto, Perso o in Standby: lì sarà vinto, perso o in standby** (se era già chiuso allo stesso modo tiene motivo e cifra; altrimenti li chiede; lo standby chiede il motivo) |

Principi (26/11):
- **Niente cambi retroattivi silenziosi.** Ogni passo indietro chiede perché, e il perché resta nello storico, non modificabile.
- **«Annulla» subito dopo resta libero**: annulla anche la chiusura e la Revisione, come se nulla fosse successo.
- Dopo ogni cambio di stato parte l'evento `crm-stato`.

**Passaggio automatico ad «Attivati»** (28/11). Su un deal in Prospect, ogni azione di contatto (tutti i tipi tranne la Nota e la Revisione; in uscita o in entrata; completata o programmata) propone «Attivati» nel campo «Stato del deal» del modulo e di «Registra risposta». È una preselezione, modificabile prima di salvare e annullabile dopo. Prospect significa mai contattato.

## 5. La tendina «Stato del deal»

Sta in fondo alla scheda del deal e in cima al pannello azione (`dealBox`, `gestisciDeal`). Quattro voci, al maschile dal 28/11:

| Voce | Quando è disponibile | Cosa fa |
|---|---|---|
| **Aperto** | sempre | Su un deal in standby toglie lo standby. Su un deal chiuso lo riapre nello stato da cui era stato chiuso (campo `pr`) o, se manca, nel primo stato aperto, con la finestra «Attenzione». |
| **Standby** | solo deal aperti | Mette in standby (o lo toglie, se c'è già), chiedendo sempre il motivo. |
| **Vinto** | deal aperti, in una pipeline che ha lo stato di win; non per «Non assegnati» | Porta il deal nello stato di win (motivo e cifra). |
| **Perso** | come sopra, con lo stato di fail | Porta il deal nello stato di fail (cause). |

Nel modulo di una **nuova** azione la tendina non c'è: Vinto e Perso non si mettono in creazione (28/11).

**Dal tasto destro (29/11).** Il menu del deal ha «Stato ›» con **Standby, Vinto, Perso**: chiamano `CRM_AZ.gestisci` come la tendina, quindi stesse finestre e stesse tracce. Disponibilità come in tabella (sui deal chiusi tutte spente; per riaprire si usa «Aperto» della tendina, che nel menu non c'è). In standby la voce Standby dice «Attuale · clic per toglierlo». Al maschile, come la tendina: confermato da Paolo il 29/11 (voce AP).

## 6. Standby

1. È un attributo del deal aperto, non uno stato della pipeline: il deal resta nella sua colonna. Vale solo con un motivo (fino a 300 caratteri).
2. Si mette e si toglie dalla tendina. In entrambi i casi il motivo è obbligatorio e nasce una Revisione: «Deal in standby» (da «Attivo» a «Standby») e «Standby tolto» (che riporta anche il motivo che aveva lo standby).
3. Effetti: il deal non è attivo. Quindi non è mai fermo, le sue azioni completate non risultano «manca follow-up», le sue ricevute non risultano «attende risposta». Tessere e righe hanno un aspetto dedicato (tinta e righe diagonali) e mostrano il motivo al passaggio del mouse; nel titolo del pannello azione compare «STANDBY».
4. Nel codice si chiama ancora «sosp» (da «Sospeso», nome fino al 26/11).

## 7. Azioni

### 7.1 Catalogo dei tipi (lista chiusa, `TIPI`)

| Gruppo | Tipo | Codice | Natura | In più |
|---|---|---|---|---|
| LinkedIn | Richiesta di collegamento generica | `li_gen` | invito | |
| LinkedIn | Richiesta di collegamento personalizzata | `li_per` | invito | |
| LinkedIn | Messaggio InMail | `li_inm` | messaggio | |
| LinkedIn | Messaggio diretto | `li_dm` | messaggio | |
| Facebook | Richiesta di collegamento | `fb_rc` | invito | |
| Facebook | Messaggio diretto | `fb_dm` | messaggio | |
| Instagram | Richiesta di collegamento | `ig_rc` | invito | |
| Instagram | Messaggio diretto | `ig_dm` | messaggio | |
| Altri canali | Email | `email` | messaggio | campo Oggetto |
| Altri canali | Telefonata | `tel` | comunicazione diretta | |
| Altri canali | SMS / WhatsApp | `sms` | messaggio | |
| Incontri | Meeting | `meeting` | incontro | campo Modalità (In presenza / Da remoto) |
| Incontri | Evento | `evento` | incontro | |
| Note | Nota | `nota` | solo testo | descrizione obbligatoria |
| Sistema | Revisione | `forz` | automatica | mai creata né modificata a mano |

**Comunicazioni** = inviti, messaggi e telefonate (`comm`): solo loro hanno una **direzione**, in uscita (lo facciamo noi) o in entrata (lo fa l'altro). Incontri e note non hanno direzione.

### 7.2 Campi di un'azione (`vuota()`)

`id` (`AZ-<idDeal>-<n>` per le importate, `AZ-N0001…` per le nuove), `tipo`, `dir` (`out`, `in` o vuoto), `quando` (`aaaa-mm-gg hh:mm`, ora del computer), `deal`, `ct[]`, `az[]`, `assegnata`, `oggetto`, `mod`, `testo` (a video «Descrizione»), `esec` (`pianificata` = DA FARE, `fatta` = COMPLETATA), `eseguita` (quando è stata segnata completata), `prev` (data prevista prima del completamento), `riprog`, `retro` e `retroIl` (inserita retroattivamente, e quando), **`lega[]`** (le azioni precedenti che questa gestisce), `deriv` (`risp`, `fail`, `failnota`: nata da una risposta, da un fail, o nota con le cause di un fail), `ann` (eliminata), `imp` (importata), `creata`, `datAuto` (data presunta), `fz {k, da, a}` (solo Revisione). I campi `autore` e `durata` esistono ma non vengono compilati.

### 7.3 Regole di base

1. **Un solo registro** per ciò che è stato fatto e ciò che c'è da fare (25/11).
2. Un'azione sta **sempre su un deal**.
3. **Data e ora obbligatorie.** L'ora 00:00 significa «solo la data».
4. **Lo stato salvato è uno solo: DA FARE oppure COMPLETATA.** Tutto il resto si calcola (§7.4).
5. Una **nuova azione nasce DA FARE e in uscita** (28/11). Salvarla come COMPLETATA (se non è una ricevuta) chiede conferma: «Sì, è già COMPLETATA» oppure «No, segna DA FARE».
6. Un'azione **in entrata** (ricevuta) è sempre COMPLETATA e **mai futura**: l'abbiamo già ricevuta.
7. Un'azione **futura non può essere COMPLETATA**. Se si prova, il programma propone «Imposta ad adesso» o «Cambia la data».
8. **Data passata**: registrare un'azione con una data passata, o portarla a un giorno passato dal modulo, chiede conferma e la segna per sempre «Inserita retroattivamente il …» (lo spostamento per trascinamento in Agenda cambia la data senza questo segno).
9. **Azioni senza data non esistono** (28/11). Le note importate senza data prendono la data di creazione del deal, con il badge «DATA PRESUNTA» e un avviso nel modulo; salvando, la data si considera confermata (`datAuto` torna falso). Oggi sono 45.
10. **Eliminare** un'azione non la cancella: la nasconde (`ann`), insieme alle risposte e ai fail nati da lei. Nella lista del pannello compare «Mostra annullate (n)». Le azioni che lei gestiva tornano non gestite e il deal riceve la Revisione «Azione annullata».
11. **Contatto dell'azione**: uno o più, scelti da quattro schede (Ultimo contatto, Contatti del deal, Contatti dell'azienda, + Nuovo). «+ Nuovo» crea il contatto in anagrafica, lo lega all'azienda scelta o creata al volo e lo aggiunge al deal. Dal popup dell'azienda non si creano altri contatti, e un contatto nato per un'azienda nuova non può creare altre aziende (niente scatole cinesi).
12. **Assegnatario**: di partenza il responsabile del deal.

### 7.4 Stati calcolati

| A video | Regola | Funzione |
|---|---|---|
| **DA FARE oggi** | da fare, con la data di oggi: vale per tutta la giornata, anche se l'ora è passata | `fase` |
| **In ritardo** | da fare, con data precedente a oggi (scatta dal giorno dopo). Non esiste per le ricevute | `ritardo` |
| **Programmata** | da fare, non ricevuta, con data dopo oggi. È considerata già gestita: è in agenda | `progr` |
| **Gestita** | un'azione successiva la elenca nel proprio `lega`, oppure è lei stessa un fail | `gestita` |
| **Manca follow-up** | completata, non ricevuta, non di sistema, non gestita, su un deal attivo. Vale anche per le note | `manca` |
| **Attende risposta** | ricevuta non gestita su un deal attivo | `inAp` |
| **Azione ferma** (29/11) | un debito (In ritardo, Manca follow-up, Attende risposta) aperto da più giorni dell'**attesa massima** dell'azione, su un deal attivo. Si conta dalla data dell'azione (In ritardo), dal completamento (Manca follow-up), dalla ricezione (Attende risposta). Vince sull'etichetta di partenza e si comporta in tutto come In ritardo: stesso aspetto, colonna «Da gestire», filtro «Scadute». Un seguito pianificato, a qualunque data, toglie il debito, quindi l'azione non diventa ferma. Con l'attesa spenta (999, di partenza) non esiste | `ferma`, `attGG` |
| **Esito** di una comunicazione in uscita completata | Fail se è gestita da un fail; Risposta se è gestita da una risposta; «In attesa» per i messaggi senza risposta; nessun esito per inviti e telefonate senza risposta | `esitoDi` |
| **Ricevuta chiusa** | «✔ Follow-up» se è gestita da un'azione; «⛔ Fail» se è gestita da un fail | `chiusaDi` |

Un'azione programmata conta come gestione anche se poi va in ritardo: il collegamento resta (27/11).

**Attesa massima** (29/11, decisioni di Paolo): facoltativa, su tutti i tipi di azione, si accende nel modulo e ci si mette il numero di giorni; spenta di partenza (nel programma 999, non visibile). Non esiste un'etichetta «In attesa»: il debito si vede subito come prima, e l'attesa dice solo dopo quanti giorni diventa «Azione ferma».

### 7.5 Follow-up e risposte

1. **Segnare COMPLETATA** un'azione da fare (non ricevuta) su un deal attivo mostra l'avviso: «Per ogni azione segnata come completata è necessario stabilire uno step successivo (follow-up)». Con «Annulla» non cambia nulla. Con «Sì» l'azione diventa completata e si apre subito una nuova azione già collegata, con il titolo «(Follow-up)». Vale dall'interruttore, dal modulo di modifica, dal riquadro «In ritardo» e dal trascinamento in «Gestite».
2. Completando un'azione in un giorno diverso da quello previsto, la data diventa adesso e la data prevista resta in `prev`.
3. **Blocco «Gestisce le azioni precedenti»** nel modulo di una nuova azione che non sia una ricevuta: elenca le azioni non gestite del deal (ricevute senza risposta e azioni senza follow-up). Con una sola c'è un interruttore; con più d'una una riga di riepilogo e «Cambia», che apre le caselle. Preselezione: la ricevuta da cui si arriva, se si arriva da «Rispondi»; altrimenti solo l'ultima azione in uscita non gestita. Le azioni spuntate finiscono nel `lega` della nuova azione, che così le gestisce.
4. **Ricevuta**: ha un selettore a tre voci, «Lascia in sospeso» (com'è di partenza), «Follow-up» (apre la risposta in uscita già collegata, titolo «(Rispondi)») e «⛔ Fail» (il deal va in fail; il motivo è precompilato con il testo ricevuto; la ricevuta resta come causa).
5. **Esito di un'uscita completata**: «Risposta» apre «Registra risposta» (solo tipi in entrata, data non futura, testo, stato del deal da cambiare); nasce una ricevuta collegata, che a sua volta attende risposta. «Fail» apre «Registra risposta negativa»: il testo è obbligatorio, diventa il motivo del fail e il deal passa allo stato di fail.
6. **Togliere una gestione**: se si elimina l'azione che ne gestiva un'altra, o si riapre un'azione gestita trascinandola in «Da gestire», la precedente torna non gestita e nello storico resta una Revisione automatica («Azione annullata» o «Azione riaperta»), senza moduli da compilare.
7. Fail, Vinto e Standby non sono stati dell'azione: sono eventi del deal che si possono innescare da un'azione (27/11).

### 7.6 Il pannello azione (`#azP`)

- Si apre dal pulsante «Aggiungi/Gestisci azioni» della scheda, da una tessera dell'area Azioni, da «+ Azione».
- **Azione esistente**: in cima, a tutta larghezza, l'azione aperta con il selettore DA FARE / COMPLETATA, la tendina «Stato del deal» e occhio / matita / Salva. Si apre in sola visualizzazione; la matita apre il modulo «Modifica task» sotto. Riquadri di avviso, quando servono: «In ritardo» (pulsante «Segna come COMPLETATA»), «Senza follow-up» (pulsante «Fissa follow-up»: nuova azione per domani alle 9:00), «Senza risposta» (pulsante «Crea risposta»).
- **Nuova azione**: stesso modulo, sempre in orizzontale; direzione «In uscita», stato DA FARE, data di adesso.
- **Lista azioni associate**: le altre azioni del deal, dalla più recente; un divisore «Adesso» separa le future dalle passate. Clic su una tessera = apre quell'azione.
- **Modulo in scrittura** (nuova azione o matita): lo sfondo è inerte. Clic fuori, X o Esc con modifiche non salvate chiedono Salva / Scarta e chiudi / Continua a modificare. Invio salva (nella descrizione, Ctrl+Invio).
- Una Revisione non si apre in modifica.
- Senza un'azione aperta il pannello mostra solo il pulsante «Aggiungi azione», senza riquadro attorno (29/11).
- **Elimina azione** (pulsante del modulo, e dal 29/11 anche dal tasto destro): chiede sempre un **motivo** nella finestra «Attenzione» (decisione di Paolo del 29/11); elimina anche le risposte nate dall'azione, riapre le azioni che gestiva (nota «Azione annullata») e lascia la Revisione «Azione eliminata». «Annulla» nel messaggio toglie tutto.
- **Tasto destro su un'azione** (29/11): voci e regole in `DOCUMENTO_GENERALE_CRM.md` §7.3. Decisioni di Paolo: ordine delle voci, «Gestisci ›» unica che cambia secondo l'azione, «Crea follow-up / Rispondi» sempre presente (spenta quando non serve), «Sposta data ›», niente «Nuova azione su questo deal», niente «Duplica», del deal solo «Apri deal». Niente menu nella «Lista azioni associate» del pannello.

### 7.7 Area Azioni

**Cosa mostra.** Tutte le azioni non eliminate, tranne: le Revisioni; le azioni non completate dei deal vinti o persi; le azioni con data dopo oggi, finché non si accende «Mostra anche azioni future». Un deal senza azioni non compare (28/11: a regime è un Prospect).

**Barra comune alle tre viste.** Navigazione; cinque filtri a casella, combinabili per somma: Tutte · In scadenza oggi (da fare con data di oggi) · Scadute (in ritardo) · Senza risposta (ricevute che attendono risposta) · Senza follow-up (completate cui manca il follow-up); due interruttori: «Mostra solo azioni ancora da gestire» e «Mostra anche azioni future». A sinistra, dal 29/11 uguali nelle tre viste (decisione di Paolo): Assegnata a, Categoria, Pipeline, Status del deal (solo con una pipeline scelta), Canale, Tipo, Direzione; Esito tolto. Categoria restringe le pipeline proposte, Canale i tipi; con una categoria scelta i «Non assegnati» non compaiono. ~~In Settimana e Mese anche Tipo ed Esito~~ (fino al 29/11). Il filtro Pipeline «Tutte» include anche i «Non assegnati» (28/11, per ora). Dal 29/11 i cinque filtri stanno in una **tendina** («Tutte», il nome del filtro o «N filtri», con il conteggio), con i due interruttori sempre al fianco: la barra è su una riga sola, alta 48 px, sempre in cima (anche nel Mese, dove restano in cima anche i giorni della settimana), e «Oggi», tendina e interruttori stanno nello stesso punto in Agenda, Settimana e Mese; il titolo del periodo (Settimana, Mese) sta in fondo a destra.

**Agenda.** Due colonne, una riga per giorno.
- **Da gestire**: azioni da fare di oggi o in ritardo, ricevute che attendono risposta, completate cui manca il follow-up. I filtri agiscono solo su questa colonna.
- **Gestite**: completate e gestite, programmate, e le completate dei deal non attivi.
- Ordine dei giorni: oggi e i passati dal più recente; poi «Senza data»; in fondo i giorni futuri dal più vicino. La riga di oggi c'è sempre. Si mostrano al massimo 400 azioni.
- Le tessere non hanno pulsanti: un clic apre il pannello. I badge «in debito» (In ritardo, Manca follow-up, Attende risposta) al passaggio del mouse mostrano l'azione opposta (Gestisci, Crea follow-up, Rispondi).

**Trascinamento in Agenda** (riga = giorno, colonna = stato):

| Che cosa si trascina | Dove | Effetto |
|---|---|---|
| Qualsiasi azione | altro giorno, stessa colonna | cambia la data; l'ora resta (9:00 se mancava) |
| Programmata | ovunque | cambia solo il giorno |
| Da fare | giorno futuro | diventa programmata |
| Completata | giorno futuro | rifiutato: un'azione completata non può essere futura |
| Ricevuta | giorno futuro | rifiutato |
| Da fare | da «Da gestire» a «Gestite» | avviso «segna come completata», poi il follow-up |
| Completata senza follow-up | da «Da gestire» a «Gestite» | avviso, poi il pannello del follow-up; resta dov'è finché il follow-up non è salvato |
| Ricevuta senza risposta | da «Da gestire» a «Gestite» | avviso, poi il pannello della risposta |
| Completata e gestita | da «Gestite» a «Da gestire» | riapertura: si toglie il collegamento, le azioni successive restano, Revisione «Azione riaperta». Rifiutato per un fail o se il deal non è attivo |
| Completata non gestita (succede con i deal non attivi) | da «Gestite» a «Da gestire» | torna DA FARE (le risposte nate da lei vengono eliminate) |
| Ricevuta di un deal non attivo | da «Gestite» a «Da gestire» | rifiutato: il deal non è attivo |

**Settimana.** Fasce orarie dalle 7 alle 23; in alto «Senza orario» (ore 00:00, e 23:00 usato come segnaposto dalle vecchie sistemazioni), poi «Prima delle 7», compressa. Al massimo 3 azioni per cella, poi «+N altri». Doppio clic su una fascia = nuova azione a quell'ora. **Mese.** Al massimo 4 azioni per giorno, poi «+N altri». In entrambe, il «+» del giorno crea un'azione (oggi: adesso; un altro giorno: alle 9:00).

**Vista di apertura.** ~~La prima volta Mese; poi l'ultima usata.~~ Dal 29/11 (decisione di Paolo, voce AM) l'area si apre **sempre su Agenda**, su «Oggi»; in futuro l'utente potrà scegliere la sua vista di apertura (voce 38).

### 7.8 Etichetta del deal, deal fermi e senza seguito

L'**etichetta del deal** (29/11, decisione di Paolo) è una sola, scelta in quest'ordine: 1) **VINTO** / **PERSO** (deal chiuso); 2) **STANDBY**; 3) **DEAL SCADUTO**: l'ultima azione è in debito e la scadenza del deal (`fine`) è superata; 4) **DEAL FERMO**: l'ultima azione è in debito e il deal sta nello stato da più giorni della durata massima dello stato; 5) l'etichetta dell'ultima azione in debito: **AZIONE FERMA**, **ATTENDE RISPOSTA**, **IN RITARDO**, **MANCA FOLLOW-UP**; 6) niente. Se valgono sia «scaduto» sia «fermo», vince **DEAL SCADUTO**.
- **Ultima azione** = la più recente per data e ora, programmate comprese, escluse le Revisioni e le eliminate.
- ~~**Un'azione programmata nel futuro non salva il deal** (limite A): se la scadenza o la durata massima sono già superate, l'etichetta resta DEAL SCADUTO / DEAL FERMO.~~ **Superato il 3/12 (decisioni di Paolo):**
  - i limiti del deal si controllano **sempre**, anche se il deal non ha azioni o ha solo un'azione da fare oggi;
  - **in agenda** = almeno un'azione da fare in uscita con data da oggi in poi (le ricevute non contano; `inAgenda`);
  - scadenza superata: con agenda **CHECK DATE** (etichetta tratteggiata, arancio chiaro, icona calendario; riquadro «Check date» nella scheda con «Sposta la scadenza», che apre la matita sulla scadenza), senza agenda **DEAL SCADUTO**;
  - durata massima superata: con agenda **niente**, senza agenda **DEAL FERMO**;
  - ordine: VINTO/PERSO · STANDBY · DEAL SCADUTO / CHECK DATE · DEAL FERMO · etichetta dell'ultima azione · niente. CHECK DATE non è un debito: nell'Agenda non porta nulla tra le «Da gestire».
- **Caso particolare**: deal attivo, ultima azione senza debito (per esempio una risposta negativa dopo una riapertura) e nulla in programma → **MANCA FOLLOW-UP**.
- I deal non attivi («Non assegnati») mostrano solo VINTO, PERSO o STANDBY.
- **Aspetto**: VINTO bordo sinistro verde, etichetta verde e leggera tinta; PERSO bordo rosso, etichetta rossa, testo spento; STANDBY righe violette (come prima) ed etichetta violetta; DEAL SCADUTO / DEAL FERMO arancio scuro, bordo e etichetta; le etichette d'azione con gli stessi colori dell'Agenda. Al passaggio del mouse il dettaglio (per esempio «Nello stato «Triage» da 40 g (max 30) · Ultima azione: in ritardo (12/11/2026)»). Le stesse informazioni restano nella scheda del deal; per DEAL SCADUTO / DEAL FERMO la scheda mostra il riquadro con «Fissa un'azione».
- Funzione: `etichettaDeal(id, pipeline)` in `azioni.js` (restituisce `{k, t, tip}`; `k` = `vinto`, `perso`, `stb`, `scad`, `fermo`, `ferma`, `rip`, `conf`, `sf`).


- ~~**Deal fermo** (`fermo`): deal attivo, senza azioni da fare e senza ricevute in attesa, la cui ultima attività (ultima azione non di sistema già avvenuta; senza azioni, la data di aggiornamento o di creazione) risale a 14 giorni o più (`FERMO_GG`). Badge «Fermo» sulle tessere, riquadro «Deal fermo da N giorni» con «Fissa un'azione» nella scheda. Oggi 22.~~ **Superato il 29/11**: tolta la regola dei 14 giorni (`fermo`, `FERMO_GG`, badge «Fermo»); al suo posto l'etichetta del deal qui sopra.
- **Senza seguito** (`senzaSeguito`): deal attivo in cui tutte le azioni sono completate e nessuna ricevuta attende risposta. Fa comparire il riquadro «Senza follow-up» nel pannello.

## 8. Revisione

Azione di sistema (`forz`), nata il 26/11 come «Cambio di rotta», rinominata il 28/11 «Variazione manuale» e il 29/11 «Revisione» (decisione di Paolo). Non conta per l'etichetta del deal. Regole:
1. Si crea **solo in automatico**; non si crea, non si modifica e non si elimina a mano. Si toglie solo con «Annulla» subito dopo l'operazione che l'ha generata.
2. Contiene: titolo della casistica (`oggetto`), «Da … a …» (`mod`), motivo (`testo`), data, e la struttura `fz {k, da, a}`.
3. Compare nello storico del deal, con il badge «Revisione» e il suggerimento «Cambio di stato forzato fuori dal flusso normale: motivo e data registrati». **Non** compare nell'area Azioni, non conta come attività (non toglie lo stato di fermo), non può mancarle un follow-up.

| Casistica (`fz.k`) | Titolo | Motivo |
|---|---|---|
| `chiuso` | Deal riaperto dopo la vittoria · Deal riaperto dopo il fail · Esito cambiato su deal chiuso | scritto da chi forza |
| `prospect` | Ritorno in Prospect | scritto da chi forza |
| `pipeline` | Cambio di pipeline | scritto da chi sposta; automatico se la pipeline è stata eliminata |
| `standby`, `standby_tolto` | Deal in standby · Standby tolto | scritto da chi lo mette o lo toglie |
| `azione_annullata` | Azione annullata | automatico |
| `azione_riaperta` | Azione riaperta | automatico |
| `azione_eliminata` (29/11) | Azione eliminata («mod»: tipo e data dell'azione, DA FARE o COMPLETATA) | scritto da chi elimina, più il testo dell'azione |
| `vecchia` | Forzatura (registrata prima del cambio) | note convertite dalla sistemazione v3 |

Le forzature sugli stati sono scritte anche nel registro `crm_forzature`.

## 9. Contatti e aziende

1. Nascono dai nomi nei deal e si possono creare a mano o al volo da un'azione. La chiave è il nome com'è scritto nei deal e non cambia. Non c'è ancora la ricerca di doppioni né l'unione di due schede; nella creazione al volo da un'azione il programma rifiuta un nome già esistente.
2. **Legami** azienda–contatto: ricavati dai deal con una sola azienda (tutti i suoi contatti sono legati a lei), più quelli fatti a mano. Il **ruolo** sta sul legame, insieme a «principale», «lavora ancora qui», dal / al.
3. **Valutazione** (aziende e contatti): tre voti da 1 a 5, Pertinenza, Potenziale, Raggiungibilità. Il totale è il **prodotto** (da 1 a 125) e c'è solo con tutti e tre i voti (24/11).
4. **Tipi di azienda**: Cliente, Prospect, Fornitore, Partner, Istituzione. Dimensione: Micro, Piccola, Media, Grande. Settore: testo libero.
5. **Recapiti**: illimitati, 13 tipi (email, email generica, cellulare, telefono fisso, centralino, sito, LinkedIn profilo, Sales Navigator, link di ricerca LinkedIn, Facebook, Instagram, X, altro).
6. Solo sul contatto: data di nascita, lingue, rapporto LinkedIn per utente (grado, stato della richiesta), «da cercare», «non reinviare» con motivo, quattro consensi (Privacy, Marketing, Newsletter, Terzi: nomi provvisori).
7. Eliminare una scheda non tocca i deal.
8. Oggi le schede hanno solo i nomi: i recapiti e il resto vanno importati (`CAMPI_CONTATTI_AZIENDE.md`).

## 10. Principi che valgono ovunque

1. **Ogni modifica si può annullare subito** (avviso con «Annulla», anche Ctrl+Z).
2. **I dati importati non si toccano mai**: si sovrappongono le modifiche.
3. **Ciò che si può calcolare non si salva** (esito, scadenza, in ritardo, gestita, fermo, totale della valutazione).
4. **Il passato non si riscrive**: gli annullamenti lasciano traccia.
5. **Le conferme distruttive** hanno uno stile dedicato e dicono cosa succede ai dati collegati.
6. Il fuso orario è quello del computer: le fasce orarie per utente non esistono ancora (lista lavori, voce 11).

## 11. Utenti, visibilità, registro, cestino (29/11, decisioni di Paolo)

Offline (oggi) tutto sta nel browser e non c'è password: è un funzionamento «sulla fiducia», che serve a fissare le regole. Le stesse regole diventeranno, con Supabase e i login veri, regole del database (`PASSAGGIO_PYTHON_SUPABASE.md` §8–§9). Codice: `utenti.js` (`CRM_UT`).

1. **Utenti** (`crm_utenti`): nome, sigla (2–3 lettere, unica), email (servirà per il login), **ruolo**, attivo/disattivato (un utente non si cancella, così il registro resta leggibile), visibilità, fuso orario (di partenza Europe/Rome), fascia oraria di lavoro. All'inizio i 5 del report Mokapen; Paolo Astrua è il superamministratore ~~e, dal 29/11 sera, anche **Caterina Massa** (decisione di Paolo; i superamministratori possono essere più di uno)~~ **Superato il 30/11 (decisione di Paolo): l'unico superamministratore è Paolo; Caterina Massa è utente** (già così nel database; la versione offline in `utenti.js` la tiene ancora superamministratrice, verrà sostituita dall'accesso con Supabase). **Dal 30/11 pipeline, stati e categorie li modifica solo il superamministratore.**
2. **Ruoli**: **superamministratore** (fa tutto, crea e modifica gli utenti e le loro password, legge il registro; compare a tutti come «il responsabile del programma»); **amministratore** (vede le Impostazioni e la finestra Utenti senza poterla modificare, vede nel cestino chi ha eliminato cosa); **utente**.
3. ~~**Chi sta usando il CRM**: la prima volta il programma chiede «Chi sei?»…~~ **Dal 29/11 sera, accesso con password** (uso transitorio, richiesta di Paolo): una **pagina di accesso** (utente + password) copre il CRM finché non si entra; l'accesso dura finché il browser resta aperto; **Esci** dalla sigla in basso a sinistra. **Dopo l'accesso si parte sempre dall'area Deal, vista Pipeline** (decisione di Paolo, 29/11 sera). Le password **non sono scritte da nessuna parte**: si tengono solo sale e impronta (PBKDF2-SHA256). Le prime due (PA, CM) le ha scelte Paolo; agli altri la dà un superamministratore dalla finestra Utenti; ognuno la cambia da sigla › «Cambia password» (almeno 4 caratteri). Un utente senza password non entra. Il superamministratore può **«Vedi come…»** un altro utente senza la sua password. Limite: i dati restano nel browser, quindi tiene fuori chi non ha la password ma non chi sa usare gli strumenti del browser; la protezione vera arriva con il database. Nell'indirizzo `?utente=PA` entra senza password **solo** in un browser guidato dalle prove automatiche.
4. *(Superato dall'1/12 sera, quando sarà implementato, dal §11.18.)* **Visibilità dei deal**: il superamministratore vede tutto. Ogni altro utente vede: i deal di cui è **responsabile o a supporto** e quelli che ha **creato**; i deal dei **responsabili** che il superamministratore ha scelto per lui (uno o più); i deal **non assegnati**, se il superamministratore glielo ha concesso. Un deal che non vede, per lui non esiste: elenco, pipeline, bacheca, Azioni, ricerca, conteggi, filtri. Le regole valgono dalla sua apertura successiva del CRM.
5. **Contatti e aziende**: ognuno li vede **tutti**. Nella scheda, i deal che l'utente non vede compaiono solo come numero («N deal di altri responsabili»), senza dettagli. **Da fare**: le regole sulle anagrafiche che il superamministratore può mettere (**Avverti** / **Impedisci**, voce 11 della lista): tutte partono aperte, è l'amministratore che limita; con «Impedisci» basta il messaggio.
6. **Modifiche**: ogni utente modifica tutto ciò che vede; ogni modifica resta firmata nel registro.
7. **Firma**: ogni azione nuova (comprese le Revisioni) porta `autore` = chi l'ha registrata; ogni deal nuovo o duplicato porta `creato_da`.
8. **Registro** (`crm_registro`): ogni scrittura dei dati (non delle preferenze di vista) lascia una riga per ogni campo cambiato: quando, chi, cosa, dove, prima, dopo. Si aggiunge e basta. Nel browser si tengono le ultime 6.000 righe. Lo legge **solo il superamministratore** (Impostazioni › Registro), con filtri per chi, cosa, periodo e testo.
9. **Cestino** (`crm_cestino`; dal 29/11 sera **icona propria, per tutti, subito sopra la sigla** in basso a sinistra): deal, azioni, aziende e contatti eliminati, con quando, motivo e chi; filtri per tipo, stato (nel cestino / ripristinati / tutti), periodo, testo e, per gli amministratori, chi. **Ripristina** rimette l'elemento al suo posto e la voce resta come «Ripristinato il … da …». **Chi ha eliminato o ripristinato lo vedono solo gli amministratori**; se è stato il superamministratore, lo vedono tutti, come «il responsabile del programma». Un utente vede nel cestino le anagrafiche e i deal (e le loro azioni) che può vedere. «Annulla» subito dopo un'eliminazione la toglie anche dal cestino, come se nulla fosse.
10. **Eliminare un deal chiede il motivo** (obbligatorio; voce AQ), che resta nel cestino. Le eliminazioni di prima del 29/11 sono entrate nel cestino senza autore («non registrato»).
10b. **Accessi nella versione online** (30/11, decisioni di Paolo): l'accesso al CRM è email e password di Supabase, dietro il cancello di Cloudflare. Il **superamministratore** crea l'accesso di un utente e gli assegna una password provvisoria dalla finestra Utenti; può dargliene una nuova quando vuole; **non può leggerle** (nessuno può: si tiene solo l'impronta). L'utente la cambia da sigla › «Cambia password». Se la dimentica, «Password dimenticata?» nella pagina di accesso: riceve un codice via email e ne sceglie una nuova (**spento per ora**, decisione di Paolo del 30/11: finché la posta non è configurata, la password nuova la assegna il superamministratore).
11. **Esporta dati** (29/11 sera, solo superamministratori, Impostazioni › Esporta dati): scarica un file `crm_esportazione_<data>_<ora>.json` con tutto ciò che il browser ha salvato (chiavi `crm_…`), per portarlo nel database.
11b. **Impostazioni** (rotellina in fondo alla colonna di sinistra): esiste per tutti, ma i contenuti sono solo degli amministratori: **Utenti**, **Team** (in arrivo), **Registro** (solo superamministratore). Per gli altri la rotellina è spenta.
12. **Da sistemare** (29/11 sera, richiesta di Paolo, `dasistemare.js`): area dei **superamministratori** (Impostazioni › Da sistemare; il numero degli elementi da sistemare compare sulla rotellina) per i dati la cui visibilità è compromessa, soprattutto dopo un'importazione. Tre gruppi: **deal senza pipeline** («Non assegnati»), **deal senza responsabile** (vuoto, oppure non è un utente attivo), **azioni senza data** (vuota o DATA PRESUNTA). Finché sono da sistemare **gli altri utenti non li vedono**, salvo il permesso «Non assegnati». Operazioni su più elementi insieme (spunte, «seleziona tutti» compresi quelli non mostrati): **Colloca** in pipeline e stato; **Assegna** responsabile; **Dai questa data** (con ora) o **Conferma la data presunta** (dal 30/11, decisione di Paolo: con una data **futura** si spostano solo le azioni DA FARE; quelle già COMPLETATE restano come sono, rimangono da sistemare, e il messaggio spiega perché: una cosa già fatta non può avere una data futura, §7.3.7); **Elimina…** con motivo (nel cestino). Ogni operazione ha «Annulla» e resta nel registro. Contatti e aziende incompleti non ci sono (decisione di Paolo: solo ciò la cui visibilità è compromessa).

## 12. Punti aperti

Solo in `LISTA_LAVORI_CRM.md`. Quelli che toccano il modello: 11 (utenti, fusi orari, registro di chi ha fatto cosa), T (deal «Non assegnati»), AF (filtri uniformi), AL (Vivaio), AM (vista di apertura dell'area Azioni), AQ (eliminazione dei deal: log e cestino da fare, motivo da decidere). Riflessioni non ancora decise: `QUESTIONI_APERTE.md`, `COLTIVAZIONE.md`.

### 11.13 Profili (30/11/2026, notte, decisione di Paolo)
> **Superato il 30/11 notte (tardi)** dal §11.14 (tipi di utente).

Ogni utente ha un profilo che compila i suoi permessi; i permessi si possono poi cambiare a mano. Il superamministratore vede e fa tutto.
| Profilo | Deal che vede | Pipeline che vede | Gestione pipeline | Contatti e aziende | Crea deal |
|---|---|---|---|---|---|
| **Utente** (come prima) | i propri + responsabili scelti + non assegnati se concesso | tutte | nessuna | tutti | sì |
| **Freelance** | solo i propri | solo le proprie | solo le proprie (le crea e modifica le sue) | solo i propri (creati da lui o dei suoi deal) | sì |
| **Referente** | tutti quelli delle pipeline assegnate (più i propri) | solo quelle assegnate (elenco a scelta) | nessuna | tutti | sì |
«Non assegnati» e le pipeline dei propri deal restano sempre visibili; i deal non assegnati degli altri solo con il permesso apposito. Le categorie le gestisce solo chi gestisce tutte le pipeline.

### 11.14 Tipi di utente (30/11/2026, notte tardi, decisione di Paolo)
> **Superato l'1/12 sera** (da implementare) dal §11.18: i preset restano come posizione di partenza, con gli interruttori del §11.18 punto 8. Descrive ancora il programma di oggi.

Ogni utente ha un **tipo**: sceglierne uno compila i permessi; si possono poi cambiare a mano e il tipo diventa «Personalizzato». Il «ruolo» nella trattativa (responsabile, a supporto) è un'altra cosa e verrà dopo.
| Tipo | Deal che vede | Pipeline che vede | Gestisce pipeline e categorie | Contatti e aziende | Utenti | Registro | Da sistemare |
|---|---|---|---|---|---|---|---|
| **Superadmin** (solo Paolo) | tutti | tutte | sì | tutti | gestisce | tutto | sì |
| **Admin** | tutti | tutte | sì | tutti | in sola lettura | proprio | no |
| **Referente** | tutti quelli delle pipeline assegnate | solo le assegnate | no | tutti | no | proprio | no |
| **Utente** | solo i propri | solo le assegnate | no | tutti | no | proprio | no |
| **Freelance** | solo i propri | solo le proprie | solo le proprie | solo i propri | no | proprio | no |
Tutti creano deal. **Registro proprio**: le azioni fatte dall'utente e quelle degli altri sulle sue cose; se le ha fatte il superamministratore si legge solo «fatta da superadmin»; i nomi dei colleghi si vedono (confermato da Paolo il 30/11). Nel cestino chi ha eliminato lo vedono Superadmin e Admin. Gli utenti di prima della 010 restano «Personalizzato» con i permessi che avevano, finché Paolo non sceglie il tipo.

### 11.15 Persone, accessi e ruolo nel deal (30/11/2026, notte tardi, decisione di Paolo)
> **Superato l'1/12 sera** (da implementare) dal §11.18: il «controllo» diventa «l'utente gestisce più persone», «a supporto» si divide in collaboratore (Modifica) e a supporto (Vede). Descrive ancora il programma di oggi.

- **Persona** (Marco, Luca, Alberto…): può essere responsabile o a supporto di un deal anche se non entra mai nel CRM (responsabile «nominale»).
- **Accesso** (utenza): il superadmin lo associa a una persona; tipo di utente e permessi valgono quando quella persona entra.
- **Controllo**: il superadmin dà a un'utenza il controllo di altre persone (es. l'utenza di Caterina controlla Luca, Alberto e Caterina). Sui deal di cui quelle persone sono **responsabili** l'utenza agisce da responsabile: vede e modifica. Dove sono **a supporto**, vede soltanto. Ognuno controlla sempre sé stesso; una persona può essere controllata da più utenze.
- **Ruolo nel deal**: **responsabile** = titolare dei permessi, modifica tutto; **a supporto** = vede, non modifica (né il deal né le sue azioni).
- **Non peius**: i permessi dell'utenza vincono sul ruolo. Chi vede «tutti» i deal (Admin) o «tutti quelli delle sue pipeline» (Referente) li modifica anche dove è solo a supporto.

### 11.16 «Vedi come» (1/12/2026, decisione di Paolo)

Solo il superamministratore. Apre **una scheda nuova**, in **sola visualizzazione**, con una barra in cima che lo dice. In quella scheda si vede **esattamente** quello che vede la persona scelta, perché le regole le applica il database con i permessi di quella persona. Non si salva nulla: né la pagina né il database lo permettono. La scheda di partenza resta con l'accesso del superamministratore.

### 11.17 Azienda e contatti del deal (1/12/2026, decisione di Paolo)

1. **Una sola azienda per deal** (per ora). I deal importati con più aziende le mostrano tutte; per aggiungerne un'altra bisogna toglierle.
2. **Più contatti per deal**; un contatto può essere legato a più aziende.
3. Dalla scheda del deal (in modifica) si aggiungono e si tolgono azienda e contatti, come nel pannello azione (contatti dell'azienda, ricerca, nuovo).
4. **Contatto aggiunto a un deal che ha un'azienda**, se non è già legato a lei: si chiede «Vuoi associarlo anche all'azienda?».
5. **Azienda aggiunta a un deal che ha contatti**: si chiede a quali contatti associarla, mostrando le aziende a cui ognuno è già legato.
6. **Nuovo deal senza azienda o senza contatto**: si chiede conferma («Sì, lo so» / «No, torno al modulo»). Con azienda e contatti non legati, si chiede l'associazione.
7. Le risposte «no» si ricordano: la regola automatica «deal con una sola azienda → i suoi contatti sono di quell'azienda» non le scavalca.

### 11.18 Accessi, utenti, persone e ruoli: modello nuovo (1/12/2026 sera, decisioni di Paolo; **da implementare**)

> Supera, quando sarà implementato, i §11.4, §11.13, §11.14 e §11.15. Il diario delle decisioni, con le domande e le risposte, è nella voce 64 di `LISTA_LAVORI_CRM.md`; il piano di lavoro è nella stessa voce.

**1. Le tre cose.**
- **Utente**: chi entra nel CRM, con login. Ha **un profilo**. Gli utenti li vede e li gestisce **solo il superadmin**.
- **Persona**: il nome che compare sui deal. **Non ha login.** Tutti gli utenti vedono tutte le persone (per invitarle); crearle, modificarle e disattivarle lo fa **solo il superadmin**. Le persone **non si eliminano**: si disattivano e restano nello storico.
- **Ruolo**: una persona nel team di un deal: **responsabile** (uno solo, sempre presente), **collaboratore** (n), **a supporto** (n).

**2. Utenti e persone.**
1. Il legame è **molti a molti**: un utente può gestire più persone, una persona può essere gestita da più utenti.
2. Ogni utente ha **almeno una persona**, la propria, che nasce con il suo nome e cognome.
3. L'utente **eredita i ruoli e le eccezioni** delle persone che gestisce.
4. Una persona senza utente (Luca, Alberto, Marco…) è solo un'etichetta, ma **va affidata a un utente** (di base il superadmin), che agisce per lei. Così ogni responsabile ha qualcuno che lo rappresenta.

**3. Livelli.** **Nessuno · Vede · Modifica · Gestisce**, uguali per deal, azioni, contatti, aziende. Sono sinonimi dei ruoli: **a supporto = Vede**, **collaboratore = Modifica**, **responsabile = Gestisce**. Niente gruppi.
- **Vede**: vede tutto del deal (dati, tutte le azioni con i dettagli, storico, contatti, aziende) e **non tocca niente**: nessun campo, casella o interruttore, né nel deal né nelle azioni.
- **Modifica**: compila e modifica tutto il deal e le sue azioni, **cambia lo stato**. Contatti e aziende li vede, li modifica solo se il profilo glielo permette.
- **Gestisce**: in più invita e toglie persone dal team, cambia il responsabile (indicando sempre il nuovo).
- **Spostare un deal** in una pipeline che il proprio profilo non vede: non si può.
- **Azioni passate e future**: nessuna differenza, perché l'eliminazione lascia traccia (cestino e azione di sistema «Azione eliminata», che non si elimina).

**4. Il calcolo.** Su ogni deal il livello di un utente è **il più alto** tra:
- quello che gli dà il **profilo** (le pipeline: A1, A2, A3);
- quello che gli danno i **ruoli** delle persone che gestisce.

Il ruolo **non è mai in peius**: alza il livello su quel deal, non toglie mai niente al profilo, e non dà funzioni del profilo (registro, Manutenzione…).

**5. Eredità e corridoio.**
- **Verso il basso**: il livello su una pipeline vale per tutti i suoi deal e le loro azioni. **Deal e azioni vanno insieme**: non si condivide una singola azione. Invitare una persona da un'azione la invita al deal.
- **Verso l'alto (corridoio)**: chi ha accesso a un deal vede la sua pipeline **solo in lettura e solo con i deal a cui ha accesso**.
- **Di lato**: chi ha accesso a un deal ne vede tutti i contatti e le aziende, qualunque sia la sua opzione contatti (**vince il ruolo**). Uscito dal team, non li vede più, salvo quelli creati da lui.

**6. Discrezione.**
- Ogni numero (conteggi, totali, somme) conta **solo ciò che l'utente vede**. Nelle pipeline viste in parte resta solo il conteggio dei **suoi** deal.
- Ricerca, Agenda, area Azioni e schede di contatti e aziende contano solo il visibile. «N deal di altri responsabili» sparisce.
- Dove l'utente può avere parte delle cose, una **«i» cerchiata** spiega al passaggio del mouse: «Questo elemento potrebbe essere interessato anche da operazioni a cui non hai accesso».

**7. Pannello «Gestisci team»** (nel deal e nell'azione).
1. Mostra il responsabile, i collaboratori e chi è a supporto. Si invita scegliendo le persone, e per ognuna c'è un comando semplice: collaboratore o a supporto.
2. **Il responsabile** può fare tutto. Lo nomina o lo sostituisce il responsabile stesso, un Admin o il superadmin; si può togliere solo indicando prima il nuovo. **Chi crea un deal ne è il responsabile**, se non ne indica un altro.
3. **Il collaboratore** modifica quanto il responsabile, ma **non toglie il responsabile e non invita nessuno**. Può **togliere sé stesso**.
4. Aggiungere, togliere e cambiare il ruolo di collaboratori e a supporto lo fanno il responsabile, l'Admin e il superadmin.
5. Il **superadmin** assegna accessi a utenti, persone, profili (**una tantum**: a chi ha quel profilo in quel momento) e ruoli. L'**Admin assegna solo ruoli**.

**8. Profili.** Un preset è solo la **posizione di partenza**. I nomi restano: **Superadmin** (solo Paolo), **Admin**, **Referente**, **Utente**, **Freelance**. Se si cambia un interruttore, l'utente resta nel suo preset con il segno «modificato».

| # | Interruttore | Superadmin | Admin | Referente | Utente | Freelance |
|---|---|---|---|---|---|---|
| A1 | Livello sulle pipeline | Gestisce tutte | Modifica tutte | Modifica le assegnate | Nessuno (solo i suoi deal) | Gestisce le proprie |
| A2 | Pipeline che nasceranno | Gestisce | Modifica | Nessuno | Nessuno | Nessuno |
| A3 | «Non assegnati» | Gestisce | Modifica | Nessuno | Nessuno | Nessuno |
| A4 | Dove crea deal (nessuna parte / «Non assegnati» / pipeline che vede / tutte) | tutte | tutte | le assegnate | le assegnate | le proprie |
| A5 | Elimina deal | sì | *da decidere* | *da decidere* | *da decidere* | *da decidere* |
| B1 | Gestione pipeline | crea, modifica, elimina | modifica, non crea | nessuna | nessuna | le proprie (crea e modifica; gli si assegnano in Gestisce) |
| B2 | Categorie delle pipeline | tutto | vede, assegna, crea; non modifica né cancella | no | no | no |
| C1 | Contatti e aziende: vede (creati da lui / a cui ha accesso / tutti) | tutti | tutti | tutti | a cui ha accesso | a cui ha accesso |
| C2 | Contatti e aziende: modifica | tutti | tutti | tutti (tutto ciò che vede) | creati da lui | *da decidere* |
| C3 | Contatti e aziende: crea | sì | sì | sì | sì | sì |
| C4 | Contatti e aziende: elimina | sì | sì | sì | no | *da decidere* |
| D2 | Registro (nessuno / proprio / tutto) | tutto | proprio | proprio | proprio | proprio |
| D3 | Cestino: vede chi ha eliminato | sì | sì | no | no | no |
| D4 | Cestino: ripristina | sì | *da decidere* | *da decidere* | *da decidere* | *da decidere* |

- **Solo del superadmin**, non sono interruttori: utenti; creare e modificare le persone; **Manutenzione** (la lista delle cose da riparare, già «Da sistemare»); esporta dati; veto e registro dei veti; elenco delle eccezioni; parete dei ruoli; «Vedi come».
- **Le etichette dei deal** non sono un interruttore: la tabella non è usata.
- **Fuso orario e fascia oraria** sono impostazioni personali, non permessi.
- **Contatti e aziende importati** (Mokapen) sono del superadmin, che li può modificare; vanno segnalati. La regola «ognuno modifica i suoi» va rivista.

**9. Assegnare le pipeline.**
- Si assegnano **dalla scheda della pipeline o da quella dell'utente**.
- **Creare una pipeline obbliga ad assegnarla**, e **creare un utente obbliga a decidere le sue pipeline**.
- Ogni assegnazione ricorda **chi l'ha data**: quella data dal superadmin la può ridurre o togliere solo lui.

**10. Parete dei ruoli.**
- È una tabella di interruttori **uguale per tutti** che dice cosa può fare ogni ruolo: modificare i dati, cambiare lo stato, creare ed eliminare azioni, eliminare il deal, invitare, vedere lo storico.
- La gestisce **solo il superadmin**. Ogni modifica vale per tutti i deal insieme, quindi prima di salvare il programma ne mostra l'effetto («riguarda N deal e M utenti»).
- I valori di base sono quelli del punto 7. Quelli ancora aperti sono nella voce 64 della lista lavori.

**11. Eccezioni e veto.** Il principio è **fidarsi e guidare, non impedire**.
1. **Eccezione**: qualcuno dà a una persona un ruolo che supera il profilo del suo utente (per esempio un Freelance fatto collaboratore di un deal non suo). Creare un deal ed esserne responsabile non è un'eccezione.
2. Le eccezioni **non si bloccano**: si registrano e compaiono nell'elenco del superadmin.
3. Il superadmin può mettere il **veto**: la modifica viene **annullata** e torna com'era. Da quel momento solo lui può sbloccarla. Tutto resta nel registro e nel **registro dei veti**, visibile solo a lui.
4. **Veto sulla nomina di un responsabile**: torna responsabile chi aveva fatto la nomina, che riceve il messaggio «Non è stato possibile mantenere questa modifica: «…». Rivolgiti al superadmin».

**12. Casistica.**

| Evento | Chi | Cosa succede, cosa resta |
|---|---|---|
| Crea utente | superadmin | Due strade. **Da una persona esistente**: ne eredita i campi come proposta modificabile e i ruoli. **Persona nuova**: nome e cognome obbligatori, e se esistono già il programma lo dice e propone la persona esistente. Poi preset, email e password provvisoria, pipeline. Se la persona era gestita da un altro utente, il programma chiede: «passa al nuovo utente o resta anche a Y?» (§2.1). |
| Disattiva utente | superadmin | Non entra più. Le sue persone passano in gestione al superadmin, che può affidarle ad altri. Tutto resta alle persone e il registro resta firmato. Si può riattivare. |
| Elimina utente | superadmin | Come «disattiva» ma non si riattiva; il programma consiglia di disattivare. Il nome resta nel registro e nelle firme. Le persone restano. |
| Crea persona | superadmin | Nome e cognome, controllo dei doppioni, selettore per affidarla subito a un utente (facoltativo; di base il superadmin). |
| Affida una persona a un altro utente | superadmin | Il nuovo utente eredita i ruoli; il vecchio li perde, se non li ha per altre vie. I deal non cambiano. |
| Togli una persona a un utente | superadmin | Se è l'**unica**: non si può, e il programma lo dice: «Non puoi togliere questa persona: l'utente resterebbe senza. Puoi disattivare o eliminare l'utente». |
| Disattiva persona | superadmin | Si indica **subito** chi la sostituisce nei deal di cui è responsabile: senza sostituto la disattivazione non avviene. Resta in tutti gli storici. |
| Elimina persona | — | Non si può: si disattiva. |
| Nomina, cambia o togli il responsabile | responsabile, Admin, superadmin | Si toglie solo indicando il nuovo. Storico e registro. |
| Aggiungi, togli o cambia collaboratori e a supporto | responsabile, Admin, superadmin; il collaboratore toglie sé stesso | Chi esce perde l'accesso al deal e ai suoi contatti (salvo quelli creati da lui); il suo lavoro resta. |
| Veto | superadmin | §11. |

**13. Deal senza responsabile.** Non devono esistere: finiscono nella **Manutenzione** del superadmin. Quelli che oggi hanno già una pipeline restano dove sono, per ora.

**14. Quello che vede il superadmin.**
- Una **scheda per ogni utente e persona**: profilo, eccezioni e revisioni, e i deal in cui è responsabile, collaboratore e a supporto.
- Gli elenchi dei deal sono **per persona**, perché i ruoli stanno sulle persone.
- Resta «Vedi come» (§11.16).

**15. Messaggi e registro.**
- Niente notifiche vere (né email né campanella), per ora: bastano **messaggi e contatori** nel programma dove c'è la lista delle cose da riparare, più il registro. Il messaggio d'invito all'utente invitato rientra qui.
- Il **registro** registra tutto e va **filtrato bene**: chi, persona, deal, pipeline, operazione, periodo, eccezioni, veti.
- Da migliorare: oggi la pagina carica solo le ultime 6.000 righe, quindi i filtri vanno fatti fare al database.
- Più avanti: un sistema di notifiche per il superadmin, per livelli, ruoli, utenti e situazioni.

**16. Conversione dei dati di oggi** (alla prima applicazione).
- La colonna `auth_id` e i permessi passano dalla persona all'utente.
- Ogni «controllo» (`utente_visibilita`) diventa «l'utente gestisce quella persona» (Caterina gestisce Luca e Alberto).
- Gli «a supporto» di oggi diventano **a supporto = Vede**.
- **Marco**: si toglie l'utente, la persona resta, e le persone che controllava passano al superadmin.
- Utenti al momento della conversione: **Paolo, Ben, Caterina**.

**Aggiunta 2/12/2026 notte (decisioni di Paolo, fatte nel database e nella pagina; voce 64):**
- **Chi passa la mano** sceglie il suo ruolo nel deal: Collaboratore (preselezionato), A supporto, oppure «Disconnettimi del tutto» (con avviso). Nessuna aggiunta automatica.
- **Corridoio**: restringe la vista, non dà permessi (niente deal creati in una pipeline vista solo come corridoio).
- **A5**: vince il ruolo. Il collaboratore non elimina il deal anche se il profilo lo permetterebbe.
- **Freelance**: C2 «quelli a cui ha accesso»; C4 «i propri» (eliminare = mettere nel cestino).
- **Cestino**: ognuno ripristina ciò che ha eliminato e ciò a cui ha accesso (D4 sì); **solo il superadmin lo svuota**, e svuotare elimina del tutto (resta il registro).
- **Da controllare** (superadmin): modifiche ed eliminazioni di contatti e aziende fatte da altri. Solo consultazione: nessun pulsante, nessuna azione automatica.
- **Pipeline assegnate**: le cambia solo il superadmin. **Persone e accessi**: solo il superadmin.
- **Caterina** è Admin.
