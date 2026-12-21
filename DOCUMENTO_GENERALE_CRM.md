# CRM Citiculture — documento generale: che cos'è e cosa vede chi lo usa

> **Stato dell'arte** — descrive il CRM com'è l'11/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–021), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/DOCUMENTO_GENERALE_CRM_fino_al_2026-12-04.md`.

È il documento da cui si capisce il CRM in una lettura e la fonte su **cosa vede e cosa fa chi lo usa**: aree, viste, schede, finestre, avvisi, mouse, tastiera, automatismi visibili. Le regole fini (quando un'azione è in ritardo, chi può fare cosa, come si calcolano le etichette) stanno in `MODELLO_E_REGOLE.md`; come è fatto il codice in `ARCHITETTURA.md`.

Due parole usate in tutto il documento:
- **automatismo**: ciò che il programma fa da solo, come conseguenza di un gesto o del tempo che passa;
- **interattività**: come risponde lo schermo (cosa è cliccabile, cosa si apre, quali avvisi compaiono, cosa blocca).

---

## 1. Il CRM in breve

| | |
|---|---|
| **A cosa serve** | Il CRM interno di Citiculture, al posto di Mokapen: trattative (deal) divise in pipeline e stati, azioni fatte e da fare su ogni deal, anagrafica di contatti e aziende. |
| **Chi lo usa** | Le persone del team, ognuna con la sua utenza e un profilo (Superadmin, Admin, Referente, Utente, Freelance). Cosa vede e modifica ognuno lo decide il database: `MODELLO_E_REGOLE.md` (utenti e accessi). |
| **Dove si usa** | Dal web: `https://crm-citiculture.citiculture.workers.dev`, dietro due cancelli (§2.1). I dati stanno nel database Supabase; ogni modifica si salva lì subito. |
| **Versione offline** | `CRM.html` aperta con doppio clic: stessi schermi, dati di `crm_dati.js` e modifiche salvate nel browser. Serve per le prove automatiche e come riferimento, non per lavorare (§2.5). |
| **Aree** | Deal, Azioni, Contatti, Aziende; più Cestino e Impostazioni. Vivaio e Team ci sono solo come voci spente (§3.4). |

Come è pubblicato e collegato al database: `VERSIONE_ONLINE.md`. File, moduli e ordine di caricamento: `ARCHITETTURA.md`.

## 2. Accesso e intestazione

### 2.1 Entrare

1. **Cancello di Cloudflare** (Cloudflare Access): chiede l'email e manda un codice. Passano gli indirizzi `@citiculture.com` e quelli aggiunti a mano (`VERSIONE_ONLINE.md` §5).
2. **Accesso del CRM** (`db.js`, funzione `login`): una pagina piena con «CRM Citiculture», Email, Password e **Entra**. Messaggi possibili: «Email o password sbagliate.», «Accesso non riuscito: …». Il pulsante «Password dimenticata?» c'è nel codice ma è spento (`recuperoPassword: false` in `config.js`).
3. **Attesa**: «Collegamento al database…», poi «Lettura dei dati…». Se l'account non corrisponde a nessuna persona attiva: «Questo account non corrisponde a nessun utente attivo del CRM. Chiedi al responsabile del programma.», con **Riprova** ed **Esci**. Se la lettura fallisce: «Non riesco a leggere il database: …».
4. **Dopo l'accesso** si parte dall'area Deal, vista Pipeline. Le volte dopo (stessa scheda del browser, sessione ancora valida) si riapre l'ultima area usata.
5. **Sessione**: resta valida in quel browser finché non si esce. Se scade: «Sessione scaduta: entra di nuovo.»

### 2.2 La colonna delle aree

Stretta, a sinistra, sempre visibile. Dall'alto:

| Icona | Cosa fa |
|---|---|
| **Vivaio** (piantina) | Spenta, «Vivaio (in arrivo)». Non fa nulla. |
| **Deal** | Area Deal (§3.1). |
| **Azioni** (calendario con fulmine) | Area Azioni (§3.2). |
| **Contatti**, **Aziende** | Aree delle anagrafiche (§3.3). |
| **Cestino** | Per tutti: finestra Cestino (§3.5). |
| **Sigla** di chi usa il CRM | Menu personale (sotto). |
| **Rotellina** (Impostazioni) | Menu delle Impostazioni per chi ne ha (§3.5); per gli altri è spenta e opaca. Per il superadmin porta il numero degli elementi «Da sistemare». |

**Menu della sigla.** In testa nome e profilo (in maiuscolo). Voci:
- **Messaggi** (con «N nuovi»): inviti nei deal e avvisi di veto (§3.5);
- **Cambia password**: password attuale, nuova, ripetuta (almeno 6 caratteri);
- **Il mio registro**: le proprie azioni e quelle sulle proprie cose (non per il superadmin, che ha il Registro completo);
- **Deal incompleti** (con il numero): deal senza azienda, senza contatto, senza pipeline o senza responsabile, in quattro schede con ricerca; chi amministra vede tutti i deal, gli altri i propri (responsabile, team o creati da loro); il titolo apre il deal;
- **Vedi come…** (solo superadmin): sottomenu con le persone attive che hanno un'utenza (§2.4);
- **Esci**.

### 2.3 L'avviso di salvataggio

In basso al centro c'è sempre una piccola pillola (`db.js`, funzione `statoSalva`) che dice a che punto è il salvataggio:

| Testo | Quando | Si può cliccare? |
|---|---|---|
| «Salvataggio…» | Una modifica sta partendo o è in viaggio | No |
| «Salvato» | Tutto è nel database | No |
| «Modifiche in attesa: nessuna connessione, riprovo» (arancione) | Manca la rete: riprova da solo ogni 5 secondi, la modifica non si perde | No |
| «NON SALVATO: … · clic per ricaricare (l'ultima modifica si perde)» (rosso) | Il database ha rifiutato: «qualcun altro ha cambiato gli stessi dati», «non hai il permesso per questa modifica» o un altro motivo. Da lì non si salva più nulla | Sì: ricarica la pagina |
| «NON SALVATO: errore interno (…) · riprovo alla prossima modifica» (rosso) | La pagina non è riuscita a preparare il salvataggio e non ha mandato nulla: riprova alla modifica successiva e, se riesce, torna «Salvato» | No, se alla modifica dopo torna «Salvato»; altrimenti ricarica |
| «Altre persone hanno modificato il CRM · clic per ricaricare» | Controllo ogni 2 minuti e al ritorno sulla scheda: qualcun altro ha scritto dopo l'ultima lettura | Sì: ricarica |

Se si prova a chiudere la scheda mentre un salvataggio è in corso o in attesa, il browser chiede conferma.

### 2.4 Vedi come

Il superadmin sceglie dal menu della sigla «Vedi come…» e una persona: si apre una **scheda nuova** del browser.
- In cima una barra arancione a righe, sempre visibile: «VEDI COME · Nome (sigla) · sola visualizzazione: qui non si salva nulla» e il pulsante **Chiudi questa scheda**. Anche il titolo della scheda comincia con «VEDI COME».
- Si vede esattamente quello che vede quella persona: lo decide il database.
- Deal e azioni si aprono in sola lettura («Vedi come: sola visualizzazione, qui non si modifica nulla.»). Se si cambia comunque qualcosa (per esempio un campo di un'azienda), la pillola in basso diventa rossa: «Vedi come: sola visualizzazione · questa modifica NON viene salvata».
- «Esci» in questa scheda chiude la scheda, non l'accesso del superadmin.

### 2.5 La versione offline

`CRM.html` con doppio clic mostra gli stessi schermi, con queste differenze:
- l'accesso è una finestra «Accesso al CRM» con un elenco di utenti e la password, controllata nel browser («Accesso provvisorio, nel browser…»);
- niente pillola di salvataggio: tutto si salva nel browser; in fondo all'area Deal una barra dice quanti spostamenti e deal nuovi stanno «solo in questo browser», con **Azzera spostamenti**;
- «Vedi come…» cambia utente nella stessa scheda, senza password;
- il registro e il cestino stanno nel browser; non c'è il modello degli accessi del database (niente Messaggi, Eccezioni, Da controllare, Team del deal).

## 3. Le aree

In ogni area: a sinistra il **menu laterale** (filtri e scelte, nascondibile), in alto la **barra degli strumenti**, sotto il contenuto. In fondo al menu laterale la scelta del **tema** (Chiaro, Sabbia, Salvia, Scuro).

### 3.1 Deal

**Barra degli strumenti** (da sinistra): pulsante del menu laterale · selettore della pipeline (solo nella vista Pipeline) · rotellina «Gestisci le pipeline» · ricerca con «Cerca per» e conteggio · indicatore di posizione tra le colonne (Pipeline e Bacheca) · **Nuovo deal**.

**Le tre viste** (pulsanti nel menu laterale; tasti 1, 2, 3):

| Vista | Com'è |
|---|---|
| **Elenco** | Tabella: Deal, Azienda, Contatti, Pipeline, Stato, Nello stato, Resp., Scadenza, Aggiornato. Clic su un'intestazione = ordina (di nuovo = verso opposto). «Visualizza per»: «Raggruppa per» e «Poi per» (due livelli), gruppi che si chiudono e si aprono con un clic o con Invio. |
| **Pipeline** | Una pipeline alla volta, scelta dal selettore in barra (pipeline raggruppate per categoria; in fondo «GESTISCI ⚙» apre la gestione). Una colonna per stato, ognuna con il numero dei deal e un «+». Le intestazioni di Prospect, vinto e perso hanno colori fissi. |
| **Bacheca** | Colonne per un campo a scelta («Colonne per»: Responsabile di partenza; anche Esito, Pipeline, Categoria della pipeline, Azienda, Contatto, Origine, Etichetta, Scadenza, Creazione o Aggiornamento per mese; mai Stato) e, facoltativo, «Raggruppa per» a corsie. Le colonne si riordinano trascinando l'intestazione. |

Nella vista Pipeline e in Bacheca: **indicatore di posizione** scelto con il pulsante «Stile» (Tacche, Frecce, Nessuno; in Bacheca sempre tacche); con più di 16 colonne le tacche diventano una barra da cliccare o trascinare. Pulsanti **Inizio**, freccia indietro, freccia avanti. Clic su una tacca porta in vista quella colonna.

**Filtri** (menu laterale, a caselle): Categoria, Pipeline, Stato, Responsabile, Esito (di partenza «Aperti»). Ogni filtro chiuso mostra un riepilogo («Tutte», il nome, «N scelti»). Con una categoria scelta, Pipeline propone solo le sue. Nella vista Pipeline Categoria e Pipeline spariscono (vale il selettore in barra) ed Esito parte vuoto, così le colonne vinto e perso restano piene. **Azzera filtri** in fondo. Con il menu chiuso, il pulsante del menu porta il numero dei filtri attivi.

**Ricerca.** Una casella con «Cerca per»: Tutto (titolo, aziende, contatti, descrizione, azioni), Deal, Azienda, Contatto, Etichetta. Riparte da «Tutto» a ogni apertura. Accanto, il numero di deal trovati. In Pipeline e Bacheca, dopo una ricerca o un filtro, la prima colonna con risultati scorre a sinistra.

**La tessera** (Pipeline e Bacheca): titolo e, a destra, le iniziali del responsabile in un cerchio; alla sua sinistra, cerchi della stessa misura con l'omino sbarrato in rosso («Deal senza contatto») o l'azienda sbarrata («Deal senza azienda») se il deal non li ha; sotto contatti o azienda; in basso a sinistra la data della prossima azione da fare e i giorni nello stato («N g», rossi da 30 giorni), a destra l'**etichetta del deal**. Etichette possibili, una sola per deal: VINTO, PERSO, STANDBY, CHECK DATE, DEAL SCADUTO, DEAL FERMO, AZIONE FERMA, ATTENDE RISPOSTA, IN RITARDO, MANCA FOLLOW-UP (quando valgono: `MODELLO_E_REGOLE.md`). Un deal in standby ha tinta e righe diagonali; il motivo compare passando il mouse. La tessera del deal di cui è aperta la scheda resta evidenziata. Nell'Elenco le stesse informazioni stanno nelle colonne.

**La scheda del deal** (finestra `#sch`): si apre con un clic sulla tessera o sulla riga, agganciata accanto alla tessera con una freccina; segue la tessera se la vista scorre; cliccando un'altra tessera scivola su quella. Contenuto, dall'alto:
- in testa «DEAL» e il titolo; sotto, **Pipeline** e **Stato**: il nome della pipeline è un pulsante che apre il menu delle altre pipeline con le loro colonne (spostare da lì apre la finestra «Sposta»); lo stato è una tendina, e sceglierne un altro sposta il deal;
- pulsanti «Sposta in un'altra pipeline…» e «Duplica…»; se l'azienda o i contatti compaiono in altri deal, il pulsante «PRESENTE IN N ALTRI DEAL · visualizza» (finestra «Altri deal», per azienda o per contatto, con clic per aprirli);
- i dati: Responsabile, Team (Collaboratori e A supporto), Aziende, Contatti (con la matita accanto a ogni nome, §3.3), Origine, Creato, Aggiornato, Scadenza, Obiettivo economico, Nello stato (con il massimo dello stato, se c'è), Copia di / Copie, Id;
- a destra occhio, matita e (in modifica) Salva (§4.5);
- per un deal chiuso il riquadro VINTO (con la cifra) o FAIL, con il motivo, la data e il pulsante «Modifica»; per uno in standby il motivo;
- per DEAL SCADUTO e DEAL FERMO un riquadro con «Fissa un'azione»; per CHECK DATE un riquadro che spiega che la scadenza è passata ma c'è un'azione in agenda;
- «Ultime azioni» (fino a quattro, con clic per aprirle) e il pulsante grande «Aggiungi/Gestisci azioni», che apre il pannello azione;
- la Descrizione;
- in fondo la tendina **Stato del deal**: Aperto, Standby, Vinto, Perso, ognuna con un suggerimento («Chiede il motivo», «Chiede motivo e cifra», «Riapre il deal»…); le voci che non si possono usare sono spente.

**Scheda in modifica** (matita): compaiono i campi Titolo, Responsabile, Team, Azienda (una sola: campo con suggerimenti e «Aggiungi», × per toglierla), Contatti (più di uno: «Contatti dell'azienda», «Cerca», «+ Nuovo»; × per toglierli), Origine, Scadenza, Obiettivo economico, Descrizione. Le domande su azienda e contatti compaiono in un riquadro dentro la scheda («Vuoi associarlo anche all'azienda …?»; «Vuoi associarla a uno o più contatti del deal?») e finché sono aperte Salva risponde «Rispondi prima alla domanda su azienda e contatti». Titolo vuoto: «Il titolo del deal non può essere vuoto.». Il **Team**: due tendine a caselle, «Collaboratori» (vedono e modificano) e «A supporto» (vedono); una persona sta in un solo ruolo. Chi non gestisce il team può solo togliere sé stesso. Chi cambia il responsabile da sé a un altro sceglie «Il tuo ruolo dopo il passaggio»: Collaboratore, A supporto o «Disconnettimi del tutto» (con un avviso del browser).

**Deal che si vede soltanto.** Al posto di occhio e matita «Solo lettura» e la nota «Vedi questo deal ma non lo modifichi: lo modifica il responsabile (…)». Niente Sposta o Duplica, stato bloccato, niente tendina Stato del deal. Trascinarlo dà il messaggio «Questo deal lo vedi soltanto: lo modifica il responsabile.».

**Nuovo deal** (pulsante, tasto N, «+» di una colonna, doppio clic o tasto destro sul vuoto di una colonna o di una cella della Bacheca): finestra con Titolo (obbligatorio), Pipeline e Stato, Azienda (una sola, con suggerimenti), Contatto (più nomi separati da «;»), Responsabile, Scadenza, Origine, Note. Si apre già compilata con ciò che si sa dal punto di partenza (stato della colonna, responsabile o pipeline della cella). Propone solo le pipeline dove si possono creare deal; se non ce n'è nessuna lo dice in un messaggio. Senza azienda e senza contatto il deal nasce solo nel primo stato della pipeline («Prospect»; in un altro stato il modulo lo dice e non crea). Se mancano azienda o contatto chiede conferma («Sì, lo so: crea il deal» / «No, torno al modulo»). Le schede dell'azienda e dei contatti scritti che non esistono ancora nascono insieme al deal e, con azienda e contatti non ancora legati, a quali contatti associare l'azienda. Se lo stato scelto è vinto o perso, prima chiede motivo e cifra. Dopo: si apre la scheda del nuovo deal e, se i filtri l'avrebbero nascosto, i filtri si tolgono («… creato (filtri tolti per mostrarlo)»).

**Cambiare stato.** Si fa trascinando la tessera in un'altra colonna (una linea mostra dove finirà; nella stessa colonna si cambia l'ordine), dalla tendina Stato della scheda, dalla tendina Stato del deal, dal tasto destro, o da un'azione. Qualunque strada apre le stesse finestre:
- verso vinto o perso: «Deal vinto» (Perché? fino a 300 caratteri, Cifra in €, obbligatoria anche 0) o «Deal perso (fail)» (descrizione delle cause, che diventa anche una nota);
- riaprire un deal chiuso, cambiargli esito o riportare in Prospect un deal già contattato: finestra **Attenzione** con il motivo obbligatorio, che resta nello storico come «Revisione»;
- se si rinuncia, la tessera torna dov'era.

**Standby**: dalla tendina Stato del deal o dal tasto destro (Stato › Standby), sempre con la finestra Attenzione e il motivo. Il deal resta nella sua colonna.

**Sposta / Duplica in un'altra pipeline** (finestra `#spD`): pipeline di destinazione, stato (spostando anche Vinto e Perso, sotto «Chiuso»), per lo spostamento la casella «In standby» con il motivo; «Cosa si porta dietro»: responsabile, a supporto, referenti (contatti, con «Aggiungi un altro contatto…»); per la copia il titolo. Un riquadro spiega cosa succede al deal con la scelta fatta. Spostando serve il motivo («Perché cambi pipeline?»), che resta come Revisione. La copia nasce senza azioni, scadenza e standby.

**Elimina.** Dal tasto destro, «Elimina…»: finestra Attenzione con il nome, la pipeline, quante azioni spariscono con lui e se ha copie (che restano); il motivo è obbligatorio e finisce nel cestino. Dopo, messaggio con «Annulla». Per chi non può eliminarlo la voce è spenta: «lo elimina il responsabile».

**Gestione delle pipeline** (rotellina in barra o «GESTISCI» nel selettore; solo per chi ne ha il permesso, altrimenti «Le pipeline le gestisce il responsabile del programma.»): elenco delle pipeline, creazione, nome, categoria, stati (nome, tipo aperto / vinto / perso, ordine, durata massima facoltativa in giorni, mai sul Prospect), stato di win e di fail, duplicazione («copia gli stati, senza deal»), eliminazione (i deal vanno nei «Non assegnati»; non si annulla). Tasto destro su una pipeline: Duplica, Elimina…. Da lì anche **Gestisci categorie** (lista chiusa). Le regole: `MODELLO_E_REGOLE.md`.

### 3.2 Azioni

L'area per il lavoro di tutti i giorni. Si apre sempre sulla vista **Agenda task** (pulsante col fulmine; nel resto del documento, in breve, «Agenda»).

**Barra degli strumenti**: pulsante del menu laterale · ricerca con «Cerca per» (Tutto, Deal, Azienda, Contatto, Testo, Categoria, Pipeline; riparte da «Tutto») e conteggio · viste **Agenda task** (icona con il fulmine), **Settimana**, **Mese** · **+ Azione** (tasto N). In Settimana e Mese, nella seconda riga dopo i due interruttori, il selettore **Solo task / Tutti gli impegni / Solo il mio calendario** (bordato nel colore di dettaglio; solo online, solo con Outlook collegato): di partenza «Solo task»; la scelta resta nel browser. «Solo il mio calendario» mostra gli appuntamenti di Outlook senza le azioni. Con poco spazio le scritte diventano «Task / Tutto / Mio».

**Barra della vista**, nello stesso punto nelle tre viste: frecce e **Oggi** · la tendina dei **filtri rapidi** (Tutte, In scadenza oggi, Scadute, Senza risposta, Senza follow-up, ognuno con il suo numero; si possono accendere più filtri insieme; il pulsante mostra «Tutte», il nome del filtro o «N filtri»; resta aperta mentre si sceglie, si chiude con un clic fuori o con Esc) · gli interruttori **Mostra solo azioni ancora da gestire** e **Mostra anche azioni future** · a destra il titolo del periodo.

**Filtri laterali**, uguali nelle tre viste: Assegnata a, Categoria, Pipeline (solo quelle della categoria), Status del deal (solo con una pipeline scelta), Canale, Tipo (solo quelli del canale), Direzione, **Azzera filtri**.

| Vista | Com'è |
|---|---|
| **Agenda task** | Due colonne, **Da gestire** e **Gestite**, con il loro numero; una riga per giorno, con l'intestazione del mese. In alto oggi e i giorni passati (dal più recente), poi «Senza data», in fondo i giorni futuri. Frecce su e giù: un giorno alla volta; Oggi riporta a oggi. I filtri rapidi agiscono sulla sola colonna Da gestire. Con «solo da gestire» la colonna Gestite sparisce. Al massimo 400 azioni («restringi i filtri»). |
| **Settimana** | Sette giorni con le fasce orarie dalle 7 alle 23; in cima «Senza orario», poi «Prima delle 7» (chiusa, con il numero, si apre con un clic). Fino a 3 azioni per fascia, poi «+N altri». Una linea rossa segna l'ora attuale; aprendo la vista si scorre all'ora corrente. «+» su ogni giorno. |
| **Mese** | Calendario del mese, fino a 4 azioni per giorno, poi «+N altri». «+» su ogni giorno. |

**Calendario Outlook** (solo online, per ogni utente). Dal menu della sigla, «Collega Outlook» porta alla pagina di accesso Microsoft; dopo, la voce diventa «Outlook» con l'account collegato e «Aggiorna ora», «Ricollega», «Scollega». Con «Tutti gli impegni» gli appuntamenti del **proprio** calendario Microsoft 365 compaiono in **Settimana** e **Mese** accanto alle azioni (con «Solo il mio calendario» da soli), nella loro fascia oraria (quelli di tutto il giorno in «Senza orario»), come riquadri neutri con il bordo tratteggiato e l'icona del calendario. Un clic (o il tasto destro) su un appuntamento apre un piccolo menu: **«Salva come azione»** apre il pannello dell'azione già compilato (Meeting; data e ora dell'evento; testo = titolo e luogo; DA FARE se l'evento è futuro, COMPLETATA se è passato, con l'avviso delle azioni completate nel passato; gli invitati che sono contatti del CRM già scelti; il deal proposto se quei contatti stanno in un solo deal attivo); dopo il salvataggio l'evento non compare più due volte. «Apri in Outlook» lo apre in Outlook sul web. Gli appuntamenti non sono azioni: niente pannello diretto, niente menu dell'azione, niente trascinamento, non contano nei numeri e non sentono i filtri. Nessun appuntamento diventa azione da solo, nemmeno gli inviti.

**Evento semplice** (solo con Outlook collegato). In cima al pannello azione due pulsanti della stessa larghezza: «Aggiungi azione» e **«Aggiungi evento semplice»**, con il bordo blu di Outlook; quello aperto è pieno del suo colore (arancio o blu), l'altro è grigio. Il secondo apre, nello stesso posto del modulo dell'azione e senza finestre sopra, il modulo dell'evento: in cima la spunta **«Collega a Deal»** (col fulmine), che apre la ricerca del deal; poi titolo, tutto il giorno, inizio, fine, luogo, promemoria spento di partenza (interruttori come «Attesa massima»). Con un deal collegato, l'evento in Outlook ha nel testo «Deal: Titolo (Pipeline)», e «Salva come azione» su quell'evento (dallo stesso browser) propone quel deal; «Annulla» lo richiude. «+ Evento» nella barra dell'area Azioni e «Nuovo evento Outlook» nel menu del tasto destro su un giorno aprono il pannello («Nuovo evento») già sul modulo dell'evento; lì «Annulla» o la creazione chiudono il pannello. «Crea in Outlook» e scrive l'appuntamento nel **calendario principale** di Outlook di chi lo crea: non è un'azione del CRM. Aperto dall'Agenda task, il modulo avverte: «L'Agenda task mostra solo le task. Questo evento lo vedrai in Settimana e Mese.»; l'evento si può creare lo stesso.

**Pannello «Calendari»** (solo online, con Outlook collegato; in Settimana e Mese, in cima al menu laterale sopra i Filtri). «Calendari» e «Filtri» sono a fisarmonica: aprendone uno si chiude l'altro; di partenza sono aperti i Filtri, e la scelta resta nel browser. Si aprono e si chiudono scorrendo (anche con l'opzione di Windows che toglie le animazioni); ognuno dei due elenchi sta in una cornice grigio chiaro con gli angoli arrotondati, e la stessa cornice hanno i Filtri dell'Agenda task. L'account Microsoft (con l'etichetta «Outlook»; con un doppio clic sul nome o con la matita si rinomina, solo nel CRM e nel browser; vuoto torna l'indirizzo) e sotto i suoi calendari, ognuno con spunta, quadratino del colore e pallino a destra. La spunta dice se gli appuntamenti di quel calendario si vedono nel CRM (in Outlook non cambia niente); la spunta dell'account accende o spegne tutti i calendari (vuota, piena o a metà); un clic sul nome dell'account chiude o apre il gruppo. Di partenza sono accesi i calendari propri; il calendario «CRM Citiculture» c'è, spento e bloccato con il lucchetto (le task sono già nel CRM); i calendari condivisi dai colleghi non compaiono. Il colore di partenza è quello che il calendario ha in Outlook (se non ne ha, uno della tavolozza); un clic sul quadratino apre la tavolozza (12 colori, più «Colore di Outlook»). Gli appuntamenti prendono il colore del loro calendario: sfondo tenue e barra piena a sinistra, sempre con il bordo tratteggiato. Il pallino è verde se il calendario si legge, rosso se non si legge o non c'è più in Outlook (il motivo nel suggerimento); quello dell'account è rosso se qualcosa non va. I calendari spenti spariscono dall'elenco; «Mostra nascosti (n)» li fa ricomparire, grigi. Accendere un calendario fa rileggere Outlook. Spunte e colori stanno nel database, per persona; «Mostra nascosti» e il gruppo chiuso restano nel browser. Con «Solo task» il pannello avverte che gli appuntamenti si vedono con «Tutti gli impegni» o «Solo il mio calendario». La stessa riunione presente in più calendari si vede una volta sola (prima il calendario principale), con «anche in: …» nel suggerimento.

**Calendario «CRM Citiculture» in Outlook**. A ogni utente collegato il CRM crea in Outlook un calendario a parte, «CRM Citiculture», che si accende e si spegne dall'elenco dei calendari di Outlook. Contiene le task: le proprie azioni e quelle assegnate ad altri sui deal di cui si è responsabili (con la sigla davanti, per esempio «[LB] »), le DA FARE da 90 giorni prima a 400 giorni dopo e le COMPLETATE degli ultimi 30 giorni con «✓ » davanti; Revisioni e ricevute no; non ci sono le azioni nate da un proprio evento Outlook (l'evento c'è già). Tutti gli eventi sono **senza promemoria** e segnati **«libero»**. **Comanda il CRM**: un evento cambiato o cancellato in Outlook viene riscritto com'era al giro successivo, mentre un evento aggiunto a mano in quel calendario resta (si tolgono solo i doppioni scritti dal CRM, riconosciuti da un segno nascosto che il CRM mette sugli eventi che scrive). Il calendario si aggiorna pochi secondi dopo ogni salvataggio di azioni (per tutti gli utenti collegati interessati) e a ogni giro di lettura del calendario; scollegando Outlook il calendario viene tolto. **L'Agenda task non li mostra**: è la lista di lavoro, solo task; lì il selettore non c'è. Il CRM rilegge i calendari accesi nel pannello all'apertura (al massimo ogni 5 minuti) e ogni 15 minuti a pagina aperta, da 3 mesi prima a 12 mesi dopo. Ognuno vede solo il proprio calendario; in «Vedi come» non compare.

**Le tessere.** In Agenda: icona del tipo, deal, pipeline, nome dell'azione, direzione (↑ uscita, ↓ entrata), data, oggetto, testo, contatti, assegnatario e i badge (In ritardo, Attende risposta, Manca follow-up, Azione ferma, DA FARE oggi, Programmata, Ricevuta, DATA PRESUNTA, l'esito). Passando il mouse su un badge «in debito» compare il gesto che lo risolve (Gestisci, Rispondi, Crea follow-up). In Settimana e Mese: chip con ora, deal, pipeline, azione; colore per in ritardo, in attesa, fatta.

**Il pannello azione** (finestra `#azP`): dove un'azione si guarda, si modifica, si crea. Si apre da una tessera, dal «+», da «Aggiungi/Gestisci azioni» della scheda del deal, dal tasto destro.
- **Titolo**: icona e tipo, «Deal: …», «Pipeline: …» e, se c'è, «STANDBY». Per una nuova: «Azioni e task · deal» o «Nuova azione», con «(Follow-up)» o «(Rispondi)» quando serve.
- **Azione esistente**: in alto il riquadro dell'azione, che si apre in sola lettura: interruttore DA FARE / COMPLETATA (per una ricevuta: Lascia in sospeso · Follow-up · ⛔ Fail), la tendina Stato del deal, occhio, matita e Salva; la descrizione (se lunga, chiusa su quattro righe con «Mostra tutto»); Oggetto, Modalità, Contatti, Altri contatti del deal, Azienda, «Assegnata a», Esito (per le uscite completate: In attesa · Risposta · ⛔ Fail), e «Inserita retroattivamente il …» o «Segnata COMPLETATA il …» se vale. Sotto, quando servono, i riquadri **In ritardo** («Segna come COMPLETATA»), **Senza follow-up** («Fissa follow-up»), **Senza risposta** («Crea risposta»). Con la matita il modulo compare sotto il riquadro («Modifica task»).
- **Il modulo**: Direzione (In uscita / In entrata), Deal (se non è già scelto: una **barra di ricerca**; si scrive una parte del nome o della pipeline e si sceglie dall'elenco, dove ogni deal è «Titolo (Pipeline)»; frecce e Invio per scegliere, Esc chiude l'elenco), Tipo (menu con le icone, orientate secondo la direzione), Stato (DA FARE / COMPLETATA), Data e ora (obbligatoria), Contatto (Ultimo contatto · Contatti del deal · Contatti dell'azienda · + Nuovo), «Gestisce le azioni precedenti» (l'ultima uscita senza follow-up, o la ricevuta da cui si risponde, già spuntata), Assegnata a, Attesa massima in giorni, Stato del deal (solo per una nuova azione; dopo un contatto su un deal in Prospect propone lo stato successivo), Oggetto (solo email), Modalità (solo meeting: In presenza / Da remoto), Descrizione. Sotto, una riga dice come sarà registrata («Sarà registrata come da fare.», «… come già COMPLETATA.», «Data passata: …»). Pulsanti: Elimina azione e Nuova (per un'azione esistente), Annulla, **Aggiungi** o **Salva**.
- **La mail**: una nuova azione parte senza tipo («Scegli il tipo…»). Con **Email in uscita** nel modulo (nuova azione o modifica) il pannello si allarga e da destra scorre dentro una colonna «Nuova email» (l'animazione c'è anche con «riduci movimento» di Windows): Da (l'account Outlook collegato; offline «solo nella versione online»), A (le email dei contatti spuntati, «Nome <indirizzo>»; sotto, in arancio, «Senza email: …» per chi non ne ha), Cc, Oggetto e il testo, che sono l'oggetto e la descrizione dell'azione (nel modulo quei due campi si nascondono), la firma e gli allegati scelti. La **firma** predefinita è già accesa in ogni mail nuova, con l'anteprima su fondo bianco: la spunta «Firma» la spegne per quella mail, la tendina (se se ne hanno più di una) ne sceglie un'altra. Ognuno ha le sue firme e vede solo quelle; ogni utente parte con una «Firma Citiculture» sul modello di quella di Caterina (nome in grassetto, ruolo, M telefono, A indirizzo, sito, avviso di riservatezza). In basso a destra: Allegati (apre la finestra dei file di Windows; i file compaiono con il peso e si tolgono con ×), Gestisci firme, Salva bozza, Programma invio e **Invia**. **Gestisci firme** apre la finestra con l'elenco delle proprie firme a sinistra e l'editor a destra: nome, testo formattato (si scrive o si incolla da Outlook; grassetti, colori e link restano, immagini e codice si tolgono), «Predefinita», Nuova firma, Elimina (con conferma), Salva. **Salva bozza** (solo online) mette la mail nelle Bozze di Outlook e salva l'azione DA FARE (A e oggetto possono mancare). **Programma invio** apre sotto la riga «giorno e ora» (di partenza domani alle 9:00) con Annulla e Programma: la mail va a Outlook con l'ora d'invio differito e Outlook la manda da solo a quell'ora; l'ora deve essere futura. L'azione si salva DA FARE a quell'ora e nell'elenco e nel pannello porta l'etichetta **«PROGRAMMATA gg/mm/aaaa hh:mm»**; passata l'ora diventa COMPLETATA da sola, con quell'ora (la segna la pagina di chi può modificare l'azione, all'apertura e ogni minuto). **Invia** (solo online, con Outlook collegato) manda la mail dalla propria casella Outlook, con A, Cc, oggetto, testo e allegati; con la firma accesa la mail parte formattata (testo e firma in HTML), senza firma come testo semplice (al massimo 3 MB in tutto); la copia resta nella Posta inviata di Outlook. Prima controlla deal, destinatari (indirizzi scritti male: «Indirizzo non valido: …»), oggetto e peso; se Outlook rifiuta, sotto la colonna compare in rosso «La mail non è partita.» col motivo e non si salva niente. Partita la mail, l'azione si salva COMPLETATA con la data e l'ora di adesso («Mail inviata da Outlook e registrata nel deal»). Offline Invia, Salva bozza e Programma dicono che la mail si manda solo dalla versione online. Con l'azione restano A, Cc, il modo (inviata, bozza, programmata), l'ora della programmata e i codici di Outlook della conversazione (per agganciare le risposte); il testo è la descrizione. La X in cima chiude la colonna (resta l'azione) e nel modulo compare «Scrivi la mail» per riaprirla. In entrata, in visualizzazione e per gli altri tipi la colonna non c'è. Online la colonna si accende e si spegne per tutti dal menu Impostazioni › «Mail dal CRM» (solo il superamministratore): spenta, la vede solo il superamministratore e gli altri registrano le Email come prima, con oggetto e descrizione nel modulo; gli altri vedono il cambio quando ricaricano la pagina.
- **Lista azioni associate** (a scomparsa): le altre azioni del deal, dalla più recente, con la linea «Adesso» tra future e passate e «Mostra annullate (N)». Un clic su una tessera apre quell'azione; qui il tasto destro non apre menu.

**Salvataggi che chiedono o rifiutano** (riquadro dentro il pannello): nuova azione già COMPLETATA («Sì, è già COMPLETATA» / «No, segna DA FARE»); azione COMPLETATA con data passata, nuova o portata a COMPLETATA dal modulo («Stai per salvare questa azione come COMPLETATA nel passato…»: «Sì, completata il …» / «No, completata oggi» / «Cambia la data»); data passata («Sì, registra» / «Cambia la data»: sarà «inserita retroattivamente»); ricevuta con data futura o azione futura già completata (bloccate finché non si cambia la data). Errori sotto il modulo: «Scegli il deal…», «Scegli il tipo.», «Indica la data e l'ora.», «Per questo tipo il testo è obbligatorio.», «Scrivi il nome del nuovo contatto.».

**Segnare COMPLETATA** (interruttore, tasto destro, trascinamento, riquadro In ritardo): finestra «Segna come completata» («… è necessario stabilire uno step successivo (follow-up). Sei sicuro…?»); confermando, si apre subito il pannello del follow-up, già collegato. Se l'azione è di un giorno passato la finestra chiede anche la data: «Sì, completata il …» o «No, completata oggi»; se è futura avvisa che la data diventa oggi.

**Registra risposta / Fail** (finestra `#rsD`): Deal, Tipo di risposta (solo in entrata), Data e ora, Testo (per il fail obbligatorio fino a 300 caratteri: diventa il motivo), Stato del deal; per il fail l'avviso che il deal passa allo stato di fail. «Fail sulla ricevuta» chiude il deal con il motivo precompilato dal testo ricevuto.

**Nuovo contatto / Nuova azienda al volo** (dal Contatto «+ Nuovo» o dal campo Azienda del pannello): Nome, Cognome, Azienda, Ruolo per il contatto; Nome, Tipo, Settore, Città, Sito per l'azienda. Nome già esistente: rifiutato con un messaggio. Il contatto creato si aggiunge al deal.

**Trascinare in Agenda**: cambiare riga cambia il giorno (si accende la linea orizzontale), cambiare colonna cambia lo stato (si accende la linea verticale).
- In **Gestite** un'azione non gestita: prima l'avviso «Gestisci l'azione» o «Gestisci la ricevuta», poi il pannello del follow-up o della risposta; finché non si salva resta dov'era.
- In **Da gestire** un'azione già gestita: si riapre e resta una Revisione «Azione riaperta». Rifiutato per un fail e per i deal non attivi.
- Rifiuti con messaggio: «Un'azione in entrata non può avere una data futura», «Un'azione già completata non può avere una data futura».

**Menu del tasto destro su un'azione** (tessere di Agenda, Settimana, Mese e «Ultime azioni» della scheda del deal). Titolo: tipo · deal, e a destra lo stato (COMPLETATA o DA FARE). Le voci ci sono sempre; quando non si possono usare sono spente con il motivo a destra.

| Voce | Cosa fa | Spenta quando (motivo) |
|---|---|---|
| Apri azione | Come il clic | mai |
| Modifica | Pannello già in modifica | Revisione («Non modificabile») |
| Stato › DA FARE · COMPLETATA | Come l'interruttore | Ricevuta («Ricevuta: sempre completata»), Revisione, voce attuale («Attuale») |
| Gestisci › | Uscita completata: In attesa · Registra risposta · ⛔ Fail. Ricevuta aperta: Lascia in sospeso · Follow-up · ⛔ Fail | «Prima segnala COMPLETATA», «Senza esito» (note, incontri, eventi), «Deal chiuso», «Già gestita», «Deal in standby», «Deal non assegnato», «Esito già registrato» |
| Crea follow-up / Rispondi | Pannello già collegato | «Prima segnala COMPLETATA», «Già gestita», deal non attivo |
| Sposta data › Oggi · Domani · Fra una settimana · Scegli data… | Cambia il giorno tenendo l'ora (9:00 se non c'era) | Ricevuta, COMPLETATA («Completata: cambia la data da Modifica»), Revisione, giorno attuale |
| Apri deal | Scheda del deal | «Senza deal» |
| Elimina azione… | Finestra Attenzione con motivo obbligatorio | Revisione |

Su un deal che si vede soltanto il menu ha solo «Apri azione» e «Lo vedi soltanto» spenta. **Tasto destro sul vuoto** di un giorno o di una fascia oraria: menu «Questo giorno» con «Nuova azione» (alle 9:00; adesso se è oggi; all'ora della fascia in Settimana).

**Revisione.** Le tracce automatiche nello storico del deal (cambi di stato forzati, standby, cambio di pipeline, azione eliminata o riaperta…) hanno un colore loro e il badge «Revisione»; non si aprono in modifica, non si eliminano e non compaiono in Agenda, Settimana e Mese.

### 3.3 Contatti e Aziende

Due aree con lo stesso schema; nel menu laterale un selettore **Contatti | Aziende**.

- **Barra**: pulsante del menu, ricerca («Cerca azienda, settore, sede, contatto, testo…» / «Cerca contatto, azienda, ruolo, recapito, testo…») con «N su M», **Nuova azienda** o **Nuovo contatto** (tasto N).
- **Menu laterale**: «Raggruppa per» (Aziende: Settore, Sede, Origine, Tipo, Responsabile; Contatti: Azienda, Ruolo, Origine, Responsabile); filtri Responsabile, Origine, Pertinenza, Potenziale, Raggiungibilità (Non valutata, almeno 2…5); caselle (Aziende: Senza contatti, Senza deal, Con deal aperti, Non valutate, Senza recapiti; Contatti: Senza azienda, Senza ruolo, Senza recapiti, Senza LinkedIn, Profilo da cercare, Non reinviare, Non valutati, Senza deal); **Azzera filtri**. Filtri e ricerca ripartono vuoti a ogni apertura.
- **Elenco**: Aziende: Azienda, Settore, Sede, Contatti, Deal (aperti / totale), Pert., Pot., Racc., Tot., Resp., Aggiornato. Contatti: Contatto, Azienda, Ruolo, Canali (icone), Deal, i tre voti, Tot., Resp., Aggiornato. Clic sulla riga = scheda; clic sull'intestazione = ordina; tasto destro = «Apri la scheda» / «Elimina…».
- **Scheda** (finestra `#anagD`): Valutazione (tre voti da 1 a 5, la X toglie il voto; il totale è il prodotto, su 125, solo con tutti e tre), Recapiti (con il principale), Contatti o Aziende collegate (con ruolo, principale, «lavora ancora qui»; aggiunta per nome), Deal collegati (con clic per aprirli; i deal che non si vedono compaiono solo come «N deal di altri responsabili»), Stato per progetto, Anagrafica, Note; per i contatti anche Rapporto LinkedIn per utente e Consensi.
- **Salvataggio**: ogni campo si registra appena lo si cambia; il pulsante **Salva** in testa (o Invio in un campo a una riga) chiude il campo in scrittura, manda subito al database e conferma «Salvato». Nome uguale a un'altra scheda: avviso sotto il campo.
- **Nuovo**: si apre una scheda vuota che diventa vera appena ha un nome; chiusa senza nome, sparisce.
- **Elimina**: conferma dentro la scheda, poi messaggio con «Annulla»; i deal non vengono toccati.
- **Matita accanto ai nomi**: nella scheda del deal, nel pannello azione e nelle schede stesse, accanto a ogni nome di azienda o contatto c'è una piccola matita che apre la sua scheda, davanti alla finestra da cui si parte; Esc la chiude e si torna dove si era.

### 3.4 Vivaio e Team

Non sono costruiti. Il **Vivaio** è un'icona spenta in cima alla colonna delle aree («Vivaio (in arrivo)»). **Team** è una voce spenta del menu Impostazioni («in arrivo»).

### 3.5 Impostazioni e finestre di servizio

**Menu Impostazioni**, versione online. La rotellina si apre per tutti: chi non è superadmin né Admin vi trova solo «Esporta e importa» (e «Indirizzi non tracciati» se ha la posta di Outlook).

| Voce | Cosa apre | Chi la vede |
|---|---|---|
| **Da sistemare** (con il numero) | Finestra dei dati incompleti | Superadmin |
| **Persone e accessi** | Persone, utenze, preset, pipeline assegnate, persone per cui agisce, password | Superadmin |
| **Eccezioni** (con «N da vedere») | Ruoli dati oltre il profilo, con Vista / Veto / Sblocca | Superadmin |
| **Da controllare** | Modifiche ed eliminazioni di contatti e aziende fatte da altri | Superadmin |
| **Esporta e importa** («Excel») | Finestra per scaricare un Excel con i dati e il modello vuoto per l'importazione (sotto) | Tutti (offline: «Esporta dati», il file `.json` del browser, solo superadmin) |
| **Team** | Spenta, «in arrivo» | Superadmin e Admin |
| **Registro** | Chi ha fatto cosa, tutto | Superadmin |
| **Il mio registro** | Le proprie righe del registro | Admin (gli altri lo hanno nel menu della sigla) |

Per Referente, Utente e Freelance la rotellina è spenta.

**Cestino** (icona nella colonna, per tutti): elenco di deal, azioni, aziende e contatti eliminati, con Tipo, Elemento, Eliminato il, Da, Motivo, Stato e **Ripristina**. Filtri: Tipo, Stato (Nel cestino, Ripristinati, Tutti), Chi (solo per chi vede gli autori), Dal, Al, Cerca. Chi ha eliminato lo vede solo chi ne ha il permesso, tranne quando è stato il superadmin («il responsabile del programma»). Ognuno vede le voci dei deal che vede, e tutte quelle di aziende e contatti. Il superadmin ha anche **Svuota cestino**: conferma del browser, poi tutto sparisce per sempre dal database (resta il registro) e la pagina si ricarica.

**Registro**: tabella Quando, Chi, Cosa, Dove, Prima, Dopo; filtri Chi (solo nel Registro completo), Cosa, Dal, Al, Cerca. Mostra le ultime 300 voci di quelle lette all'apertura del CRM.

**Da sistemare**: tre schede, «Deal senza pipeline», «Deal senza responsabile», «Azioni senza data» (anche quelle con la DATA PRESUNTA), ognuna con il numero e una frase che spiega. Ricerca, spunte e «Seleziona tutti quelli in elenco». Per i deal: **Colloca** (pipeline e stato), **Assegna** (responsabile), **Elimina…** (con motivo). Per le azioni: **Dai questa data** (data e ora; con una data futura le azioni già COMPLETATE non si spostano, e il messaggio lo spiega) e **Conferma la data presunta**. Ogni operazione mostra il messaggio con «Annulla». Clic sul titolo di un deal = la sua scheda.

**Esporta e importa** (solo online): riquadro **Esporta** con i fogli da mettere (Deal, Contatti, Aziende, Azioni, tutti spuntati), la **Pipeline** (Tutte o una), «Anche i deal vinti e persi» (spuntata) e **Scarica Excel**. Chi ha D6 «tutto il CRM» sceglie anche tra «Ciò che vedo» e «Tutto il CRM»; con D6 «no» il riquadro dice «Non hai il permesso di esportare: chiedilo al superamministratore.». Il file `CRM_Citiculture_export_<data>_<ora>.xlsx` ha sette fogli: **Info** (chi, quando, scelte, righe), **Deal**, **Contatti**, **Aziende**, **Azioni** (una riga per scheda, legate dai codici DL-, CT-, AZ-, AC-), **Istruzioni** (regole generali e, per ogni colonna, cosa contiene, se serve all'importazione, un esempio) e **Valori ammessi** (pipeline, stati, tipi di azione, persone e gli altri elenchi). Date AAAA-MM-GG e ore HH:MM di Roma; più valori nella stessa cella separati da «; ». Con una pipeline scelta, contatti e aziende sono solo quelli dei suoi deal; le azioni sono sempre quelle dei deal esportati; deal, azioni, aziende e contatti eliminati non ci sono. Sotto il pulsante, il nome del file e quante righe per foglio. Riquadro **Importa**: l'importazione non c'è ancora; **Scarica il modello vuoto** dà lo stesso file senza righe (`CRM_Citiculture_modello_import.xlsx`), pensato anche per farlo compilare a un'AI. Ogni esportazione va nel registro (Cosa «Esportazioni in Excel», Dove «Excel › ciò che vede» o «tutto il CRM», Dopo le righe per foglio).

**Persone e accessi**: a sinistra le persone (Sigla, Nome, Utenza, Stato), a destra la persona (Nome e cognome, Sigla) e la sua utenza (Email per entrare, Preset, utenza attiva, password, pipeline assegnate, persone per cui agisce). Messaggi: «Persona salvata.», «Utenza creata. Ora imposta la password per farla entrare.», «Utenza salvata. Le regole nuove valgono dal suo prossimo accesso.», «Accesso al CRM creato per …», «Password nuova impostata per …».

**Eccezioni**: tabella Quando, Deal, Persona, Ruolo dato, Prima, Profilo, Da, Stato; pulsanti **Vista**, **Veto** (con conferma del browser; il ruolo torna com'era) e **Sblocca**.

**Da controllare**: tabella Quando, Chi, Cosa, Dove, Prima, Dopo, con filtri Chi e Cerca. Solo consultazione: nessun pulsante.

**Messaggi** (menu della sigla): Quando, Messaggio, «Apri il deal»; i non letti in grassetto; «Segna tutti come letti». All'apertura del CRM, se ce ne sono di nuovi, un messaggio in basso lo dice.

## 4. Interazione comune

### 4.1 Lo sfondo ha tre stati

| Stato | Quando | Come si presenta | Cosa si può fare |
|---|---|---|---|
| **Acceso** | Nessuna finestra aperta | Colori pieni; righe, colonne, intestazioni si evidenziano al passaggio del mouse | Tutto |
| **Spento** | C'è almeno una finestra aperta | Menu laterale e pannello di lavoro con colori smorzati; niente evidenza al passaggio, tranne su pulsanti, tessere e chip. La colonna delle aree resta com'è | Si clicca ancora: un'altra tessera, un pulsante, il vuoto |
| **Inerte** | Si sta scrivendo: modulo di un'azione (nuova o in modifica), scheda del deal in modifica | Come spento | Nessun clic passa, nemmeno sulla colonna delle aree. Un clic fuori equivale a chiedere la chiusura (§4.4) |

### 4.2 Finestre e livelli

- Tutte le finestre sono **non modali**: il blocco, quando serve, è lo sfondo inerte.
- Si **trascinano** dall'intestazione, che resta ferma mentre il contenuto scorre. La scheda del deal, una volta trascinata, non segue più la tessera.
- **Livelli**, dal basso: base (scheda del deal, nuovo deal, sposta, pipeline, categorie, scheda di contatto o azienda, finestre di servizio) · pannello azione e «Altri deal» · finestre secondarie (chiusura del deal, risposta, nuovo contatto, nuova azienda) · Attenzione e «Segna come completata». La finestra di accesso sta sopra a tutto.
- Davanti sta la finestra di livello più alto e, a parità, l'ultima aperta. **Solo quella è a pieni colori e bordata** nel colore di dettaglio; le altre aperte sono spente.
- La scheda di un contatto o di un'azienda aperta con la matita sale al livello della finestra da cui si parte.
- **Esc** chiude la finestra davanti, passando dal suo controllo delle modifiche non salvate.
- Una finestra che sta sotto non si porta davanti con un clic.
- Cambiando vista o area la scheda del deal si chiude. Non la chiudono: barra degli strumenti, menu laterale, messaggi, menu del tasto destro.

### 4.3 I modi in cui il programma parla

| Tipo | Com'è | Blocca? | Esempi |
|---|---|---|---|
| **Messaggio con «Annulla»** | Fascia in basso, sparisce dopo 6 secondi (alcuni restano 10–12); pulsante «Annulla Ctrl+Z» | No | «Deal salvato», «… spostato in …», «Azione registrata», «Standby tolto» |
| **Messaggio semplice** | La stessa fascia, senza «Annulla» | No: la cosa non avviene, o è solo un'informazione | «Questo deal lo vedi soltanto…», «Il CRM resta aperto: per uscire chiudi la scheda del browser.» |
| **Pillola di salvataggio** | In basso al centro, sempre (§2.3) | Solo «NON SALVATO» ferma i salvataggi | «Salvato», «NON SALVATO: …» |
| **Riquadro dentro la finestra** | Compare nel modulo con due o tre scelte | Blocca solo il salvataggio o l'uscita; nel modulo dell'azione sparisce se cambi un campo | Data passata, «già COMPLETATA», modifiche non salvate, domande su azienda e contatti |
| **Finestra di conferma** | Piccola, in cima: Annulla / Sì | Finché non rispondi; chiuderla vale Annulla | «Segna come completata», «Gestisci l'azione» |
| **Finestra Attenzione** | Spiega il rischio; quasi sempre chiede un motivo obbligatorio (il pulsante resta spento finché non scrivi) | Come sopra; chiuderla vale «Rinuncia» | Riaprire un deal chiuso, ritorno in Prospect, standby, eliminare un deal o un'azione |
| **Finestra di chiusura** | Motivo (fino a 300 caratteri, con contatore) e cifra | Come sopra; chiuderla vale rinuncia | Deal vinto, deal perso |
| **Avviso del browser** | La finestrella standard del browser | Sì | «Svuotare il cestino?», «Mettere il veto?», «Disconnettimi del tutto» |
| **Scossa** | La finestra trema | — | Si prova a salvare con un dato obbligatorio mancante, o a chiudere di nuovo con modifiche non salvate |

### 4.4 Modifiche non salvate

Nel nuovo deal, nella scheda del deal in modifica e nel modulo dell'azione, chiudere (X, Esc, clic fuori, occhio) quando si è scritto qualcosa fa comparire la scelta: **Salva** (o «Crea deal») · **Scarta** (o «Non creare», «Scarta e chiudi») · **Continua a modificare**. Riprovare a chiudere con la scelta già aperta fa tremare la finestra. Senza modifiche (anche se si è rimesso il valore di prima) la finestra si chiude subito. Nel pannello azione, con modifiche non salvate, non si passa a un'altra azione della lista: il pannello trema.

### 4.5 Guardare e modificare

Scheda del deal e azione esistente si aprono **in sola lettura** (occhio acceso). La **matita** passa alla modifica e solo allora compare **Salva**. Nei campi a riga singola **Invio salva**; nella descrizione Invio va a capo e si salva con **Ctrl+Invio**. Nei campi azienda e contatti della scheda del deal Invio aggiunge, non salva. Le schede di contatti e aziende non hanno occhio e matita: sono sempre modificabili per chi può.

### 4.6 Annulla

Ogni modifica mostra il messaggio con «Annulla». **Ctrl+Z** annulla l'ultima modifica anche dopo che il messaggio è sparito, finché non ne arriva un altro; non scatta mentre si scrive in un campo. Annullare rimette tutto ciò che quel gesto aveva cambiato, comprese le chiusure e le Revisioni nate insieme; online, l'annullamento è a sua volta salvato nel database. Dopo, i passi indietro passano dalle finestre Attenzione e lasciano traccia.

### 4.7 Mouse

| Gesto | Effetto |
|---|---|
| Clic su tessera o riga | Scheda (deal, contatto, azienda) o pannello (azione) |
| Clic su un'altra tessera con la scheda aperta | La scheda passa alla nuova |
| Clic nel vuoto con la scheda del deal aperta | La scheda si chiude (il clic prosegue) |
| Doppio clic sul vuoto di una colonna (Pipeline) o di una cella (Bacheca) | Nuovo deal già compilato |
| Doppio clic su una fascia oraria (Settimana) | Nuova azione a quell'ora |
| Tasto destro su tessera o riga | Menu dell'oggetto (deal, azione, contatto, azienda) |
| Tasto destro sul vuoto di una colonna o cella | Menu «Questa area» › Nuovo deal |
| Tasto destro sul vuoto di un giorno o di una fascia (Azioni) | Menu «Questo giorno» › Nuova azione |
| Trascinare una tessera in Pipeline | Cambia stato o ordine |
| Trascinare una tessera in Bacheca | Cambia il responsabile (o lo stato, con una sola pipeline scelta); per gli altri campi «… non si cambia trascinando» |
| Trascinare l'intestazione di una colonna in Bacheca | Riordina le colonne |
| Trascinare una tessera in Agenda | Cambia giorno e/o colonna (§3.2) |
| Passare su un badge «in debito» (Agenda) | Il badge si inverte e mostra il gesto che lo risolve |
| Passare su una tessera in standby | Il motivo dello standby |

**Menu del tasto destro sul deal**: Apri deal · Sposta in un'altra pipeline › (pipeline › stati aperti, poi Vinto e Perso con «arriva vinto/perso», poi «Standby…») · Duplica in un'altra pipeline › · Stato › Standby / Vinto / Perso (con il suggerimento a destra: «Attuale», «Deal chiuso», «Pipeline senza questo stato», «Chiede il motivo», «Chiede motivo e cifra») · Elimina… (rossa). Se non ci sono altre pipeline: «Nessun'altra pipeline». Per un deal che si vede soltanto: Apri deal e «Lo vedi soltanto» spenta.

Il trascinamento è quello del browser: **sugli schermi a tocco non funziona**; restano il tasto destro e le finestre. Lo scorrimento orizzontale a due dita sul touchpad non porta fuori dal CRM; se un altro comando prova a tornare indietro (Alt+←, tasto laterale del mouse) la pagina resta e compare «Il CRM resta aperto: per uscire chiudi la scheda del browser.».

### 4.8 Tastiera

| Tasto | Dove | Effetto |
|---|---|---|
| 1 · 2 · 3 | Deal | Elenco · Pipeline · Bacheca |
| N | Ogni area | Nuovo deal · nuova azione · nuovo contatto o nuova azienda |
| / | Deal | Va alla ricerca |
| M | Ogni area | Apre e chiude il menu laterale |
| Esc | Ovunque | Chiude il menu o la tendina aperta, altrimenti la finestra davanti |
| Ctrl+Z | Ovunque, non mentre si scrive | Annulla l'ultima modifica |
| Invio | Su una tessera o una riga | La apre; su una riga di gruppo la chiude o la apre |
| Invio · Ctrl+Invio | Nei moduli | Salva (Ctrl+Invio nella descrizione) |
| Frecce su e giù, Invio | Menu del tasto destro | Scorrono le voci (le spente si saltano) e scelgono |
| Freccia destra · sinistra | Menu del tasto destro | Apre · chiude un sottomenu |
| Frecce, Invio, Esc | Menu del tipo di azione | Scorrono, scelgono, chiudono |

Le scorciatoie a una lettera non scattano mentre si scrive in un campo né con un menu aperto.

### 4.9 Schermi stretti

Come cedono barre e campi quando manca spazio, temi e misure: `STILI.md` (tablet e tocco: `ADATTIVITA_E_MOBILE.md`).

## 5. Automatismi

Ciò che il CRM fa da solo. Le regole esatte dei calcoli: `MODELLO_E_REGOLE.md`.

| Quando | Cosa succede |
|---|---|
| **Prima di disegnare la pagina** | Il tema è quello scelto in quel browser; alla prima apertura segue chiaro o scuro del sistema operativo. |
| **All'apertura** | Si riapre l'ultima area; nei Deal l'ultima vista, la pipeline e i filtri; nelle Azioni sempre l'Agenda task, con i filtri rapidi e gli interruttori di prima (i filtri laterali ripartono vuoti); Contatti e Aziende ripartono senza filtri; «Cerca per» riparte da «Tutto». |
| **Dopo l'accesso** | Si parte dalla vista Pipeline dei Deal; se ci sono messaggi nuovi, un messaggio lo dice. |
| **A ogni modifica** | Salvataggio immediato nel database, una chiamata per gesto, con la pillola che ne dice lo stato (§2.3); senza rete riprova da solo. Il database scrive il registro di chi ha fatto cosa. |
| **A ogni modifica delle azioni** | Si ricalcolano la data della prossima azione da fare di ogni deal (colonna «Scadenza» dell'Elenco e data sulla tessera), le etichette dei deal e i badge delle azioni. |
| **Ogni minuto** (area Azioni aperta, pannello chiuso) e **tornando sulla scheda** | L'area Azioni si aggiorna; al cambio di giorno si ricalcolano scadenze e ritardi e si torna a oggi. |
| **Ogni 2 minuti e tornando sulla scheda** | Si controlla se altre persone hanno scritto; se sì, l'avviso «Altre persone hanno modificato il CRM». |
| **Nasce un'azione** | In uscita, DA FARE, data di adesso (o del giorno scelto), assegnata al responsabile del deal, con un contatto già scelto, firmata da chi la registra. |
| **Si segna COMPLETATA un'azione** | Un'azione passata tiene la sua data, salvo «No, completata oggi»; una futura prende la data di adesso; la data prevista resta in «data prevista». Il momento del clic resta come data di registrazione. Poi si propone il follow-up già collegato. |
| **Contatto su un deal in Prospect** | Lo stato proposto nel pannello diventa quello successivo. |
| **Il tempo passa** | Una cosa da fare diventa «in ritardo» dal giorno dopo la sua data; una programmata entra in «Da gestire» alla sua data; un debito oltre l'attesa massima diventa AZIONE FERMA; un deal oltre la scadenza o la durata massima dello stato prende la sua etichetta. |
| **Cambi fuori dal percorso normale** | Nasce da sola una **Revisione** nello storico del deal, con il motivo: riapertura o cambio d'esito, ritorno in Prospect, cambio di pipeline, standby messo o tolto, azione eliminata o riaperta, eliminazione di un'azione che ne gestiva altre («Azione annullata»). |
| **Fail** | Il motivo diventa anche una nota «Causa del fail»; un fail registrato da una risposta chiude il deal. |
| **Chiusura e riapertura** | Chiudendo si ricorda lo stato di prima; riaprendo il deal torna lì e motivo e cifra si tolgono. |
| **Eliminazione** | Deal, azioni, aziende e contatti eliminati vanno nel cestino con chi, quando e il motivo; le azioni di un deal eliminato spariscono con lui. |
| **Nuovo deal nascosto dai filtri** | I filtri si tolgono, e il messaggio lo dice. |
| **Ricerca o filtro in Pipeline e Bacheca** | La prima colonna con risultati scorre a sinistra. |
| **Ruolo dato in un deal** (database) | Chi lo riceve trova un messaggio d'invito; se il ruolo supera il suo profilo, nasce un'eccezione per il superadmin. |
| **Un errore del programma** | Compare il messaggio «Si è verificato un errore: …». |

## 6. Dove approfondire

| Per sapere | Documento |
|---|---|
| Le regole: deal, pipeline, stati, azioni, etichette, scadenze, utenti, permessi | `MODELLO_E_REGOLE.md` |
| Com'è fatto il codice: file, moduli, funzioni pubbliche, eventi, chiavi salvate, misure | `ARCHITETTURA.md` |
| Il database: tabelle, campi, vincoli, funzioni, regole riga per riga, migrazioni | `SCHEMA.md` |
| La versione online: Cloudflare, Access, Supabase, pubblicazione, script | `VERSIONE_ONLINE.md` |
| Fogli di stile, colori, temi, schermi stretti | `STILI.md` |
| Tablet e tocco | `ADATTIVITA_E_MOBILE.md` |
| Le prove automatiche e come si lanciano | `GUIDA_PROVE.md` |
| Dove sta ogni documento e a cosa serve | `MAPPA_DOCUMENTAZIONE.md` |

Cosa manca: vedi `CODA_PRODUZIONE.md`.
