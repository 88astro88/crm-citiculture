# CRM Citiculture — guida alle prove automatiche

> **Stato dell'arte** — descrive il CRM com'è il 10/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–019), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/GUIDA_PROVE_fino_al_2026-12-04.md`.

Le prove dicono se il programma fa ancora ciò che deve dopo una modifica. Sono di tre tipi:

| Tipo | Dove | Che cosa apre | Quante |
|---|---|---|---|
| **Prove offline** | `strumenti/verifica_crm_<nome>.py` | `CRM.html` con i dati di `crm_dati.js`, nel browser | 64 |
| **Prove offline sulla pagina online** | le stesse, lanciate da `strumenti/supabase/esegui_online.py` | `CRM_online.html` collegata a uno schema di prova del database | — |
| **Prove del database e della pagina online** | `strumenti/supabase/prova_<nome>.py` | il database (come un certo utente) e/o `CRM_online.html` | 18 |

Le prove non lasciano tracce nei dati veri: quelle offline lavorano in un browser vuoto, quelle online in una transazione del database che alla fine si annulla.

## 1. Come sono fatte le prove offline

### 1.1 Una prova

- È un file Python che usa **Playwright**: apre un Chromium senza finestra, carica `CRM.html` da `file://`, fa clic, scrive e trascina come farebbe una persona, poi legge il risultato dalla pagina (`CRM_API`, `CRM_AZ`, `CRM_ANAG`, `CRM_UT` e il contenuto dello schermo).
- Riceve come unico argomento la **cartella del CRM** (quella che contiene `CRM.html`).
- Ogni prova parte da un **browser vuoto**: niente dati salvati, quindi vede i dati di partenza di `crm_dati.js`.
- **Entra con `?utente=<sigla>`** nell'indirizzo (quasi sempre `?utente=PA`, il superamministratore). Il parametro fa entrare senza password **solo** in un browser guidato da un programma (`navigator.webdriver`; lo legge `utenti.js` all'avvio). In un browser normale non ha effetto. Le prove `utenti`, `da_sistemare` e `pipeline_permessi` entrano anche come LB o AC; un `#pipeline` o `#elenco` in fondo all'indirizzo sceglie la vista di partenza.
- Raccoglie gli **errori della pagina**: le eccezioni (`pageerror`) e, nella maggior parte delle prove, anche i messaggi d'errore scritti in console.
- Alcune prove salvano immagini da guardare in `verifica/`, `verifica/sonda/` o `strumenti/shot/` (cartelle fuori da git).
- Sei prove (`menu_filtri`, `nuovo_da_area`, `scheda_agganciata`, `selezione`, `temi`, `trascinamento_ricerca`) caricano `strumenti/chkshim.py`: traduce i vecchi comandi «scegli dalla tendina» sui filtri `#fPip`, `#fSta`, `#fRes`, `#fEsi` in clic sulle caselle di oggi.
- Diverse prove girano due volte, con il sistema in tema **chiaro e scuro** (`color_scheme`), e danno un risultato per tema.

### 1.2 Come una prova dichiara l'esito

Due modi; ogni prova ne usa uno solo:

| Modo | Prove | Come funziona |
|---|---|---|
| **Elenco dei falliti** | 31 | La prova fa i suoi controlli (di solito con una funzione `chk(nome, condizione)`) e alla fine stampa `FALLITI: [...]` con i nomi dei controlli non tornati (vuoto se va tutto bene). Il controllo «nessun errore in console» sta di solito nell'elenco. |
| **Riepilogo con valori attesi** | 25 | La prova stampa solo ciò che ha letto (righe `chiave = valore`, oppure un oggetto JSON, uno per tema). I valori attesi stanno nel dizionario `ATTESI` dentro `strumenti/esegui_prove.py`, insieme al modo di leggere il riepilogo (`kv`, `js`, `j1`, `jl`, `testo`). |

### 1.3 Gli esiti dati da `esegui_prove.py`

`strumenti/esegui_prove.py` lancia le prove **una dopo l'altra**, ognuna in un processo Python a parte, legge ciò che stampa (in utf-8) e scrive una riga per prova: esito, nome, nota. In fondo `RIEPILOGO:` con il conteggio per esito.

| Esito | Quando |
|---|---|
| **OK** | Prova con valori attesi: tutti i controlli di `ATTESI` tornano (la nota dice quanti). Prova con elenco: `FALLITI: []`, oppure la prova scrive `TUTTO OK`. |
| **FALLITA** | Almeno un controllo non torna: la nota dice quali. Oppure, per una prova senza esito dichiarato, la pagina ha dato errori. |
| **ERRORE** | La prova si è interrotta (un `Traceback` o un codice d'uscita diverso da zero), ha superato **110 secondi** (`troppo lenta`), oppure il suo riepilogo non si lascia leggere. La nota riporta l'ultima riga dell'errore. |
| **BASE** | La prova non dichiara un esito, ma riporta gli errori della pagina e sono vuoti: si sa solo che non ci sono errori. Oggi nessuna prova è in questo caso. |
| **SENZA ESITO** | La prova non dichiara un esito e non riporta gli errori. Non deve succedere. |

Ordine con cui l'esecutore decide: prima l'interruzione (ERRORE); poi, se la prova è in `ATTESI`, i valori attesi; altrimenti `FALLITI:`; poi `TUTTO OK`; infine BASE o SENZA ESITO.

## 2. Preparare l'ambiente (Windows, il PC dove si lavora)

| Che cosa | Come |
|---|---|
| Python | si chiama con `py -3` |
| Playwright | `py -3 -m pip install --user playwright` |
| Chromium per Playwright | `py -3 -m playwright install chromium` (finisce in `%LOCALAPPDATA%\ms-playwright`) |
| pg8000 (solo prove online) | `py -3 -m pip install --user pg8000` |
| Lettere accentate e «…» | impostare `PYTHONIOENCODING=utf-8` prima di lanciare (l'esecutore lo passa già alle singole prove, ma la sua stessa stampa ne ha bisogno) |
| Cartelle delle immagini | in una copia appena presa da git mancano `verifica/`, `verifica/sonda/` e `strumenti/shot/`: crearle, altrimenti le prove che ci salvano un'immagine si fermano con ERRORE |
| Collegamento al database (solo prove online) | la stringa di collegamento sta in `%LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt`, il certificato di Supabase (`prod-ca-2021.crt`) nella stessa cartella o in `strumenti/supabase/`; li legge `strumenti/supabase/db.py`. Se la rete blocca la porta 5432: `CRM_DB_PORTA=6543`. Dettagli in `VERSIONE_ONLINE.md` §4. |

Controlli rapidi:

```
py -3 -c "import playwright, pg8000; print('ok')"
py -3 -c "import playwright,os;print(os.path.dirname(playwright.__file__))"
```

**Node non è installato.** Per `node --check` si usa il `node.exe` che Playwright porta con sé, nella sottocartella `driver` della cartella stampata dal secondo comando (sul PC di lavoro: `%APPDATA%\Python\Python314\site-packages\playwright\driver\node.exe`):

```
# Git Bash
NODE="$(py -3 -c "import playwright,os;print(os.path.dirname(playwright.__file__))")/driver/node.exe"
"$NODE" --check crm.js
```

Senza browser l'errore è «Executable doesn't exist»: è l'ambiente, non il programma.

## 3. Lanciare le prove offline

Dalla cartella del CRM (quella con `CRM.html`):

```
# PowerShell
$env:PYTHONIOENCODING = "utf-8"
py -3 strumenti/esegui_prove.py "$PWD" [nome ...]

# Git Bash
PYTHONIOENCODING=utf-8 py -3 strumenti/esegui_prove.py "$PWD" [nome ...]
```

- Senza nomi le lancia tutte (in ordine alfabetico). I nomi sono la parte dopo `verifica_crm_` (`menu_deal`, `26nov`, …).
- Una prova si può anche lanciare da sola: `py -3 strumenti/verifica_crm_<nome>.py "<cartella CRM>"`; stampa il suo riepilogo o `FALLITI:`, senza l'esito dell'esecutore.

**Regole**

1. **In primo piano**, mai in background.
2. **Al massimo 4 esecutori insieme**; meglio 2 o 3. Sotto carico compaiono falsi rossi (prove troppo lente): una prova rossa isolata si rilancia da sola prima di crederci.
3. **Mai `pkill -f esegui_prove`**: chiude anche la shell che l'ha lanciato.
4. Ogni prova ha al massimo 110 secondi; un gruppo dura la somma delle sue prove. Lanciarle **a gruppi di nomi** e dare alla chiamata un tempo massimo sufficiente (lo strumento Bash di Claude arriva a 10 minuti).

## 4. Le 64 prove offline

Colonna **E**: `F` = dichiara l'elenco dei falliti, `A` = valori attesi in `esegui_prove.py`. «(2 temi)» = gira in tema chiaro e scuro.

### 4.1 Area Deal: viste, ricerca, navigazione (13)

| Nome | E | Cosa controlla |
|---|---|---|
| `progresso_ricerca` | A | Barra di ricerca su una riga senza sovrapposizioni, conteggio intero dentro la cornice; indicatore a tacche di partenza, a nastro, nessuno (scelta ricordata); in Elenco la navigazione sparisce. (2 temi) |
| `trascinamento_ricerca` | A | La ricerca trova per deal, azienda, contatto, etichetta; «Cerca per» non offre Pipeline. (2 temi) |
| `navigazione` | A | Frecce tra le colonne a passi uguali; «Inizio» torna a 0; pulsante spento a fine corsa; nascosta in Elenco, visibile in Pipeline; contrasto almeno 4,5. (2 temi) |
| `avanzamento_colonne` | A | La freccia avanza di una colonna alla volta; a sinistra torna all'inizio. (2 temi) |
| `selezione` | A | Tessera selezionata con la scheda aperta; dopo uno spostamento lo stato cambia; chiusa la scheda la selezione sparisce. (2 temi) |
| `scheda_agganciata` | A | Scheda agganciata alla tessera senza coprirla, anche durante lo scorrimento e cambiando tessera; riagganciata dopo un trascinamento; chiusa da clic nel vuoto ed Esc, non dal trascinamento di una tessera. (2 temi) |
| `bacheca_raggruppamenti` | A | Tre pulsanti di vista su una riga; cinque colonne in bacheca; gruppi visibili e comprimibili; la scheda si apre; niente gruppi nella vista Pipeline. (2 temi) |
| `bacheca_colonne` | A | «Colonne per» offre Pipeline, «Poi per» anche; una colonna spostata cambia l'ordine, che resta dopo il ricaricamento. (2 temi) |
| `bacheca_navigazione` | A | Frecce tonde, tacche, sfondi uguali in bacheca e pipeline; avanzamento di una colonna. (2 temi) |
| `bacheca_separatori` | A | «Poi per»: pipeline sì, stato no; «Colonne per» di partenza sul responsabile; separatori dentro lo spazio tra le colonne. (2 temi) |
| `bacheca_scrub` | A | Con molte colonne le tacche diventano una barra compatta su una riga, a tutte le larghezze; un clic a metà della barra fa saltare la vista. |
| `nuovo_da_area` | A | Doppio clic o menu su una colonna della pipeline o della bacheca aprono il nuovo deal precompilato (pipeline, responsabile della colonna); in Elenco il doppio clic apre la scheda; tasto N. (2 temi) |
| `relazioni` | A | Ogni deal ha una sola pipeline, la copia vive a parte («copia di»); pulsante «PRESENTE IN … ALTRI DEAL» con il popup e l'apertura dell'altro deal; stessi deal dopo il ricaricamento. |

### 4.2 Filtri e menu laterale (4)

| Nome | E | Cosa controlla |
|---|---|---|
| `menu_filtri` | A | Menu «Stile» con tre voci (l'ultima «Nessuno»), chiuso da Esc; pannello laterale che si chiude allargando la bacheca, si riapre, scelta ricordata; tasto M. (2 temi) |
| `filtri_checklist` | A | Filtri a caselle: «Azzera» riporta allo stato iniziale; scelta multipla («2 scelti»); scelte conservate passando a Elenco. (2 temi) |
| `filtri_laterali` | F | Deal: Categoria primo filtro, solo categorie usate, restringe le pipeline, nascosto in vista Pipeline, tolto da «Azzera». Azioni: stessi filtri nello stesso ordine nelle tre viste, senza Esito; Categoria restringe Pipeline, Canale restringe Tipo; due filtri segnati sul pulsante. |
| `segno_filtri` | F | A menu chiuso il pulsante del menu mostra quanti filtri laterali sono attivi, nei Deal e nelle Azioni; a menu aperto no; «Azzera filtri» lo toglie. |

### 4.3 Scheda del deal, stato, standby, etichette (7)

| Nome | E | Cosa controlla |
|---|---|---|
| `scheda_modifica` | F | Occhio / matita / Salva; campi modificabili; in modifica sfondo inerte ma pipeline e stato attivi; avviso con modifiche non salvate («Continua», «Scarta»); titolo vuoto non salva; Invio salva; modifiche presenti dopo il ricaricamento; standby messo dalla scheda in modifica senza perdere i campi scritti. |
| `standby_scheda` | F | Barra «Stato del deal» in fondo alla scheda con quattro stati; Standby con motivo obbligatorio e nota; secondo clic o «Aperta» lo tolgono; Persa apre la chiusura; Esc chiude solo il menu; barra attiva anche in modifica. |
| `standby_azione` | A | Standby dal pannello azione: motivo obbligatorio, nota «Deal in standby», deal fuori da «senza follow-up», nota «Standby tolto». |
| `gestisci_deal` | F | Blocco «Stato del deal» in cima al pannello azione (anche in sola lettura): Standby, poi tolto; Persa apre la chiusura; deal perso: Standby/Vinta/Persa spente, riapertura attiva. |
| `menu_deal` | F | Tasto destro sul deal: «Apri deal»; sottomenu «Stato» (Standby, Vinto, Perso) attivo sui deal aperti e spento sui chiusi; Standby col motivo e la Revisione; «Elimina…» ultima, in rosso, con motivo obbligatorio e numero di azioni; rinuncia; eliminazione anche delle azioni; «Annulla»; resta eliminato dopo il ricaricamento; nel cestino col motivo e chi. |
| `etichette_deal` | F | Una sola etichetta per tessera nell'ordine Vinto/Perso · Standby · Deal scaduto · Deal fermo · etichetta dell'ultima azione; vinto con scadenza superata resta vinto; DEAL SCADUTO e DEAL FERMO senza azioni; CHECK DATE con un'azione in agenda; riquadro «Check date» e «Sposta la scadenza» nella scheda; il tipo di sistema si chiama «Revisione». |
| `tempi` | F | Durata massima degli stati (non su Prospect, Vinto, Perso; salvata e ricaricata); scadenza e obiettivo economico nella scheda; attesa massima delle azioni spenta di partenza (999), accendibile; AZIONE FERMA che vince su IN RITARDO, in «Da gestire» e nel filtro Scadute. |

### 4.4 Pipeline e stati (6)

| Nome | E | Cosa controlla |
|---|---|---|
| `pipeline_gestione` | F | Crea una pipeline, duplica un deal in essa, chiusura Vinto con motivo e cifra obbligatori, rinomina, elimina (con il deal copia), stato dopo il ricaricamento. |
| `pipeline_categorie` | A | Categorie di base e gruppi nel selettore; rinomina su tutte le pipeline della categoria; limite di 15 categorie. |
| `pipeline_permessi` | F | PA vede la rotellina, la voce GESTISCI e la finestra delle pipeline; LB no (la prova entra con le due sigle). |
| `attivati` | F | «Attivati» secondo stato obbligatorio (fisso, rinominabile); schema base delle pipeline nuove; le azioni di contatto portano un Prospect in Attivati, la nota no; «Annulla»; un deal già avanti resta dov'è; nessuna tessera «Nessuna azione» in Agenda. |
| `prospect_avvisi` | A | Schema base degli stati; stato proposto Attivati dopo un contatto; tipi di risposta presenti; avviso sul deal perso (rinuncia o riapertura) e sul ritorno in Prospect. |
| `forzature` | F | Revisione: motivo obbligatorio, azione di sistema senza pulsanti, tipo non sceglibile, assente dall'Agenda; Ritorno in Prospect; nota «Azione annullata»; cambio di pipeline con motivo; sistemazione dei dati v3 eseguita. |

### 4.5 Pannello azione: modulo e regole (14)

| Nome | E | Cosa controlla |
|---|---|---|
| `nuova_non_fatta` | F | Nuova azione DA FARE di partenza, modulo orizzontale anche senza deal; «Fatta» acceso chiede conferma con due scelte; ricevute sempre fatte; domani resta da fare. |
| `completata_passato` | F | Azione COMPLETATA nel passato: nuova con un solo avviso («Sì, completata il …» / «No, completata oggi»); «Segna come completata» su un'azione passata tiene la data o la porta ad adesso (vecchia in `prev`); su una futura la data diventa oggi, con avviso; da Modifica su un'azione importata stesso avviso, data tenuta, `eseguita` = oggi, «Segnata COMPLETATA il …» nel dettaglio. |
| `conferma_fatta` | F | Segnare COMPLETATA chiede conferma; «Annulla» non cambia nulla; «Sì» apre il follow-up con titolo «(Follow-up)»; banner «Fissa follow-up»; badge del pannello senza passaggio del mouse. |
| `collegamenti` | F | Gestita = azione successiva collegata: proposta e preselezione nel blocco «Gestisce le azioni precedenti», anteprima, follow-up collegato, nota «Azione annullata», badge MANCA FOLLOW-UP, sistemazione dei dati v5. |
| `prec_unico` | F | Blocco unico con più azioni non gestite: riga compatta con «Cambia», caselle, preselezione dell'ultima uscita o della ricevuta da «Rispondi», titolo «(Rispondi)», gestione di entrambe. |
| `ricevute` | F | Ricevute «Attende risposta», mai in ritardo; Lascia in sospeso · Follow-up · Fail; la nota non le chiude; riapertura come Revisione; «Standby» nella scheda. |
| `rispondi` | F | «Rispondi» al passaggio sulla tessera, «Crea risposta» nel pannello, titolo «(Rispondi)», risposta collegata e ricevuta gestita. |
| `programmate` | F | Scadenza a giorni (oggi = DA FARE OGGI, in ritardo dal giorno dopo); programmate (future) già gestite, visibili con l'interruttore; trascinarle in «Da gestire» non le cambia. |
| `contatti_sel` | F | Contatti dell'azione: liste complete, scelta che non cambia consultando un'altra lista, salvataggio dei contatti spuntati. |
| `nuovo_contatto` | A | «+ Nuovo» contatto dall'azione, nuova azienda al volo; avvisi su nome vuoto e doppione; chiusura dei popup giusti; contatto e deal collegati. |
| `nuovo_deal_contatto_nuovo` | A | «Nuovo deal» con un contatto (e un'azienda) che non esistono ancora: le schede nascono subito e il salvataggio online non si blocca su «riferimenti non risolti»; bollino «Deal senza azienda»; senza nessuno dei due il deal nasce solo in Prospect e non cambia stato (provarla anche con `esegui_online.py`) |
| `deal_incompleti` | A | «Deal incompleti» dal menu della sigla: quattro schede, conteggi giusti, chi amministra vede tutto e gli altri solo i propri, il titolo apre il deal (online solo col primo utente) |
| `vista_modifica` | F | Un'azione esistente si apre in sola visualizzazione, evidenziata nello storico; la matita abilita la modifica e il salvataggio. |
| `modulo_inerte` | F | Modulo in scrittura: sfondo inerte; clic fuori, X, Esc con modifiche non salvate chiedono conferma, senza modifiche chiudono; Invio va a capo nella descrizione, Ctrl+Invio e Invio nei campi a riga singola salvano; sola lettura senza sfondo inerte. |
| `badge_storico` | F | Nello storico del pannello i badge sono fissi; in Agenda hanno il passaggio del mouse. |
| `menu_azioni` | F | Tasto destro su un'azione: otto voci nell'ordine deciso, titolo, stato; voci spente col motivo; Sposta data (Domani tiene l'ora, Annulla); Modifica; Elimina con motivo obbligatorio (dal menu e dal pannello), Revisione «Azione eliminata», Annulla; niente menu nella lista del pannello; Revisione con Modifica ed Elimina spente; «Questo giorno» › Nuova azione. |

### 4.6 Area Azioni (9)

| Nome | E | Cosa controlla |
|---|---|---|
| `azioni2` | A | Tre viste (Agenda, Settimana, Mese); scheda chiusa al cambio vista; Agenda a due colonne («Da gestire», «Gestite») con righe a tutta larghezza; oggi in cima; dopo il ricaricamento riparte da Agenda. |
| `barra_filtri` | F | Barra comune alle tre viste (navigazione, tendina dei filtri, due interruttori) nella stessa posizione e alta 48 px; nel Mese barra e giorni fermi in cima; Esc chiude la tendina; filtri che si sommano, «Tutte» che li spegne; filtro conservato cambiando vista. |
| `cerca_azioni` | F | «Cerca per» dell'area Azioni: sette voci, ricerca per deal, pipeline, categoria, testo; testo grigio che segue la scelta; vale cambiando vista; riparte da «Tutto» dopo il ricaricamento. |
| `agenda_regole` | A | Frecce per giorno; interruttore fisso in alto; future nascoste di partenza; ricevuta futura bloccata e data riportata ad adesso; completata futura bloccata; nessuna anomalia dopo la sistemazione dei dati. |
| `agenda_dnd` | A | «Oggi» in alto all'apertura; pulsante fisso; trascinamento tra le colonne con la regola dell'uscita; contatori («Tutte» = somma); due colonne. |
| `agenda_gestite` | F | «Da gestire» / «Gestite»: trascinamenti con avviso, follow-up, risposta; annullamenti; riapertura con nota «Azione riaperta». |
| `26nov` | A | Righe dell'Agenda senza pulsanti; interruttore «solo da gestire» spento; ricevuta già completata. Legge anche i deal con etichetta DEAL FERMO / DEAL SCADUTO. |
| `outlook` | F | Calendario Outlook (`outlook.js`, caricato a mano con un `CRM_DB` finto, senza rete): selettore «Solo task / Tutti gli impegni / Solo il mio calendario» (di partenza «Solo task», senza eventi; la scelta resta; «Solo il mio calendario» in Mese e Settimana: appuntamenti sì, azioni no; barra su una riga da 1100 a 1920 px, scritte lunghe a 1920), eventi in Settimana nella fascia giusta, tutto il giorno in «Senza orario», 23:00 non in «Senza orario», privato senza titolo, conteggio invariato, niente pannello al clic (si apre Outlook sul web), Mese sì, Agenda no (niente selettore; pulsante «Agenda task» con il fulmine), chiamate all'avvio, voce del menu della sigla, «Aggiorna ora», scollega (niente selettore). Dal 7/12: clic su un evento → menu «Salva come azione» / «Apri in Outlook»; «Salva come azione» da un evento futuro (DA FARE) e passato (COMPLETATA alla data dell'evento), evento non più doppio; «+ Evento»; nel pannello «Aggiungi azione» e «Aggiungi evento semplice» della stessa larghezza; modulo dell'evento nel pannello (nessuna finestra sopra, stessa larghezza), senza promemoria, chiamata `evento`; «+ Evento» apre il pannello «Nuovo evento» sul modulo, «Annulla» lo chiude; avviso solo dall'Agenda task; chiamata `task` dopo i salvataggi di azioni. Dal 8/12: tasto destro sull'evento (stesso menu); pulsante aperto pieno e l'altro spento; nel modulo dell'evento niente frase, spunta «Collega a Deal», ricerca con risultati «Titolo (Pipeline)», `nota` «Deal: …» e chiave `crm_outlook_deal`; nel modulo dell'azione ricerca del deal scrivendo, «Nessun deal trovato», Esc chiude solo l'elenco. Le prove che sceglievano il deal dalla tendina usano `CRM_AZ.scegliDeal`. |
| `outlook_calendari` | F | Pannello «Calendari» (`outlook.js` con un `CRM_DB` finto, migrazione 020): in cima al menu laterale in Settimana; righe (principale, propri accesi, «CRM Citiculture» spento e bloccato col lucchetto, sparito; non gli spenti né i condivisi); spunta dell'account a tre stati; eventi solo dei calendari accesi; colore sull'evento (barra di 3 px); «anche in»; pallini verde e rosso; «Mostra nascosti»; accendere (salva, mostra, rilegge Outlook) e spegnere; tavolozza senza toccare la spunta; colore salvato e usato; gruppo chiuso; «Calendari» e «Filtri» a fisarmonica (di partenza «Filtri»), in una cornice grigio chiaro (anche i Filtri dell'Agenda task), con l'apertura che scorre; account rinominato con doppio clic o matita (vuoto = indirizzo); avviso con «Solo task»; niente pannello in Agenda task. |
| `posta` | F | Nuova azione senza tipo («Scegli il tipo.» al salvataggio); con Email in uscita il pannello si allarga con l'animazione (anche con «riduci movimento») e a destra compare la colonna della mail; Oggetto e Descrizione del modulo nascosti; pulsanti in basso a destra (Allegati, Gestisci firme, Salva bozza, Programma invio, Invia); A con le email dei contatti; Oggetto e Testo salvati nell'azione; Programma invio, Salva bozza, Gestisci firme senza effetto; Invia offline lo dice; con un Outlook finto: indirizzo scritto male rifiutato, errore di Outlook mostrato senza salvare, invio riuscito con A, Cc, oggetto, testo e allegati e azione salvata COMPLETATA adesso; allegato scelto e tolto; X e «Scrivi la mail»; in entrata e in visualizzazione niente colonna. Immagini `strumenti/shot/posta_<tema>.png`. (2 temi) Con l'interruttore «Mail dal CRM» spento (Outlook finto) Email resta senza colonna, con Oggetto e Descrizione nel modulo; riacceso, la colonna torna. |

### 4.7 Contatti e aziende (1)

| Nome | E | Cosa controlla |
|---|---|---|
| `anagrafiche` | A | Aree Contatti e Aziende: scheda, collegamenti ai deal, tre voti e totale, salvataggio dei campi, nuova azienda, elimina e annulla, bozza scartata, gruppi dei contatti, area ricordata, riga unica a 1200 px; nell'area Azioni deal nascosto nelle liste laterali. |

### 4.8 Utenti, «Da sistemare», esportazione e chiavi (4)

| Nome | E | Cosa controlla |
|---|---|---|
| `utenti` | F | Accesso offline (`utenti.js`): pagina di accesso, password salvate solo come impronta, utente senza password, password sbagliata e giusta, «Esci»; PA vede tutto; LB vede i suoi deal e, con la visibilità concessa, quelli di AC e i non assegnati; deal a supporto in sola lettura; Impostazioni secondo il ruolo; firma delle azioni e registro; cestino con «chi l'ha fatto» secondo il ruolo; ripristino. |
| `da_sistemare` | F | Area «Da sistemare»: tre gruppi e numero sulla rotellina; Colloca con Annulla; deal senza responsabile nascosto a chi non vede i non assegnati, poi riassegnato; data a un'azione (futura su una completata: non spostata, con spiegazione); conferma della data presunta; eliminazione in blocco nel cestino con motivo. |
| `esporta` | F | Esportazione in Excel (`esporta.js`, caricato a mano con un `CRM_DB` finto, senza rete; il file scaricato si apre con openpyxl): voce «Esporta e importa» nelle Impostazioni; finestra con quattro fogli spuntati e la pipeline; superadmin senza scelta «ciò che vedo / tutto»; file `CRM_Citiculture_export_….xlsx` con i fogli Info, Deal, Contatti, Aziende, Azioni, Istruzioni, Valori ammessi; deal eliminati fuori; nome con caratteri speciali, pipeline, stato, responsabile, azienda, contatto, cifra come numero, ultima e prossima azione; contatti anche senza deal con email e cellulare; aziende con dominio, email generica, città e legami; azioni con data e ora di Roma e «Gestisce»; Istruzioni e Valori ammessi pieni; riga d'intestazione bloccata e filtro; registro con ambito e righe; una pipeline senza chiusi e senza Azioni; nessun foglio scelto; modello vuoto; D6 «tutto» (scelta, dati da `crm_esporta_tutto`, nessuna seconda riga di registro), «ciò che vedo» (tabelle rilette e registro), «no» (niente pulsante, rifiuto anche chiamando `esporta`). |
| `chiavi` | F | Chiavi API e MCP (`chiavi.js`, caricato a mano con un `CRM_DB` finto, senza rete): voce nelle Impostazioni solo per il superadmin; finestra con gli indirizzi del server MCP e dell'API (con `?schema=`), colonna Persona e scelta della persona; nuova chiave senza nome rifiutata; chiave intestata a un'altra persona, avviso «senza D7»; chiave mostrata una volta, anche nell'indirizzo MCP, e sparita alla riapertura; revoca con conferma; persona con 5 attive segnata; chi non è superadmin non ha né voce né pulsanti |

### 4.9 Aspetto e finestre (2)

| Nome | E | Cosa controlla |
|---|---|---|
| `temi` | A | Tema di partenza uguale a quello del sistema; quattro temi (Chiaro, Sabbia, Salvia, Scuro) applicati; scelta ricordata; pulsanti dentro la colonna. |
| `livelli` | F | Livelli e primo piano delle finestre: davanti il livello più alto, a parità l'ultima aperta; bordo ed Esc seguono la stessa regola; nessun residuo a finestre chiuse. |

**Nuova azione senza tipo (11/12).** Le prove che aprono una nuova azione e davano per scontato «Email» chiamano `strumenti/_prove_email.py` (`aggancia(pg)`): dopo «Aggiungi azione», prima di scrivere nel modulo e di salvare sceglie Email dal menu dei tipi, se nessun tipo è scelto, e chiude la colonna della mail.

## 5. Quali prove lanciare dopo una modifica

| Parte toccata | Prove offline | Prove online |
|---|---|---|
| `crm.js`: viste, ricerca, filtri, navigazione | §4.1 e §4.2 | — |
| `crm.js`: scheda del deal, stato, standby, etichette | §4.3 | `prova_scheda_contatti`, `prova_pipeline_scheda`, `prova_sposta_chiuso`, `prova_team_deal` |
| `crm.js`: pipeline e stati | §4.4, più `gestisci_deal`, `standby_scheda`, `menu_deal` | `prova_sposta_chiuso`, `prova_pipeline_scheda` |
| `azioni.js`: pannello azione | §4.5, più `attivati`, `forzature` | — |
| `azioni.js`: area Azioni | §4.6, più `programmate`, `badge_storico` | — |
| `outlook.js`, `supabase/functions/ms-*` (solo online) | `outlook`, `outlook_calendari` | `prova_outlook_scrittura`, `esegui_online.py` su `menu_deal`, `menu_azioni`; con il calendario vero: collegare dal menu della sigla su `?schema=collaudo` |
| Menu del tasto destro, menu di `stile/stile-paolo.js` | `menu_deal`, `menu_azioni`, `nuovo_da_area`, `menu_filtri` | — |
| `anag.js` | `anagrafiche`, `nuovo_contatto`, `contatti_sel`, `nuovo_deal_contatto_nuovo` | `prova_recapito_principale`, `prova_scheda_contatti` |
| `utenti.js` | `utenti`, `da_sistemare`, `pipeline_permessi` | `prova_accessi`, `prova_vedi_come_pagina`, `esegui_online.py` su `menu_deal`, `da_sistemare` |
| `dasistemare.js` | `da_sistemare` | `esegui_online.py` su `da_sistemare` |
| `accessi.js` (solo online) | — | `prova_accessi_pagina`, `prova_team_deal`, `prova_esporta` |
| `esporta.js` (solo online) | `esporta` | `prova_esporta` |
| `chiavi.js` (solo online) | `chiavi` | — (la funzione `crm-api` si prova con un database locale, `strumenti/supabase/locale/prova_api_locale.py`, vedi `strumenti/supabase/locale/LEGGIMI.md`) |
| `db.js`, `config.js` (solo online) | — | `esegui_online.py` su un gruppo di prove, `prova_due`, `prova_accessi` |
| `stile/`, `crm.css`, `crm-colori.css` | `temi`, `livelli`, `navigazione`, `progresso_ricerca`, `bacheca_scrub` (più la verifica degli stili, `STILI.md`) | — |
| Una migrazione del database | — | `prova_scritture`, `prova_modello_accessi`, `prova_vedi_come`, `prova_due`, e le prove della pagina che usano la parte toccata |
| Prima di chiudere una sessione di lavoro | tutte e 64 | quelle della parte toccata |

Prima di pubblicare (cioè prima del `git push` su `main`): le prove della parte toccata, offline e online.

## 6. Prove online

### 6.1 Come funzionano

- **Niente resta scritto.** Ogni prova si collega al database (`strumenti/supabase/db.py`, `collega()`), sceglie uno schema (`set search_path`), apre una transazione e alla fine la **annulla** (`rollback`): lo schema resta com'era.
- **Gli schemi.** `prova` e `collaudo` sono copie di lavoro con tutte le migrazioni; `public` sono i dati veri. Alcune prove lavorano di partenza su `public`, sempre dentro la transazione annullata: leggono i dati veri ma non lasciano nulla. Gli schemi sono descritti in `VERSIONE_ONLINE.md` §4.
- **Entrare «come» un utente.** Per ogni persona la prova crea, dentro la transazione, un'identità di Supabase Auth finta (`db.dai_accesso`: scrive `auth_id` sulla persona e sulla sua utenza; se la persona non ha un'utenza, gliene crea una col preset Utente). Poi interroga il database con il ruolo `authenticated` e quell'identità: valgono le **regole riga per riga vere** e la **`crm_salva` vera**.
- **Il finto Supabase.** Le prove della pagina aprono `CRM_online.html` della stessa cartella (generata da `strumenti/supabase/genera_online.py`: è `CRM.html` con `config.js` e `db.js` al posto di `crm_dati.js` e delle parti) con `?schema=…&utente=…`. Le chiamate della pagina a Supabase non escono dal PC: Playwright le intercetta e le serve `strumenti/supabase/finto_supabase.py` (`servitore`) interrogando lo schema come l'utente scelto. Serve le letture delle tabelle; le funzioni che scrivono `crm_salva`, `crm_veto`, `crm_sblocca`, `crm_svuota_cestino`, `crm_esporta_registra`, `crm_esporta_tutto` (il loro effetto resta fino alla fine della transazione; oggetti ed elenchi negli argomenti passano come JSON); le funzioni di sola lettura (`crm_deal_altri`, `crm_cestino_ripristini`, `crm_registro_mio` e le altre senza argomenti); risponde in finto ad Auth e alle funzioni dei server (`/functions/v1/`). Passa anche l'intestazione `x-crm-vedi-come`. Una tabella che lo schema non ha riceve 404, come da Supabase.
- **Esito.** Ogni `prova_*.py` stampa una riga `OK` / `NO` per controllo e una riga finale (`ESITO: OK` oppure `ESITO: N problemi`, o un riepilogo equivalente); diverse scrivono anche `esito_<prova>.txt` in `strumenti/supabase/` (fuori da git).
- **Si lanciano a mano, in primo piano, una alla volta**: `py -3 strumenti/supabase/prova_<nome>.py [--schema <schema>]`.

### 6.2 Le prove offline sulla pagina online: `esegui_online.py`

```
py -3 strumenti/supabase/esegui_online.py "<cartella CRM>" nome [nome …]            # schema prova
py -3 strumenti/supabase/esegui_online.py --schema collaudo "<cartella CRM>" nome …
```

- Lancia `esegui_prove.py` con le prove offline indicate, **senza cambiarle**: mette nel `PYTHONPATH` la cartella `strumenti/supabase/online_shim/`, e Python carica da solo `sitecustomize.py` (attivo solo con la variabile `CRM_ONLINE`, che `esegui_online.py` imposta allo schema scelto).
- `sitecustomize.py` cambia Playwright nel processo della prova: ogni `CRM.html?utente=XX` diventa `CRM_online.html?schema=<schema>`, entrando come XX; le chiamate a Supabase le serve dallo schema, come quell'utente, in **una transazione per prova**, annullata alla fine; ogni nuovo browser della prova riparte dallo stesso punto (come una prova offline riparte da un browser vuoto); prima di cambiare pagina aspetta che i salvataggi in corso finiscano. Serve le funzioni `crm_salva`, `crm_deal_altri`, `crm_registro_mio`, `crm_cestino_ripristini`, `crm_collega_utente`, `crm_ultima_altrui`, `crm_outlook_stato`, `crm_outlook_eventi`, `crm_outlook_calendari`, `crm_outlook_calendario_imposta`.
- **Controllo di rilettura.** Quando la prova chiude il browser (o esce dal blocco di Playwright), per ogni pagina online aperta: aspetta la fine dei salvataggi, fotografa ciò che il programma ha in memoria (deal con stato, esito, team, etichetta, standby, prossima azione; azioni con «gestita» e «manca follow-up»; pipeline e stati; schede di contatti e aziende con i legami; utenti; cestino), riapre la pagina e confronta con ciò che il database restituisce. Esito in `strumenti/supabase/esiti_online/<prova>.json` (fuori da git).
- Per ogni prova una riga: esito dei controlli (come `esegui_prove.py`), `rilettura OK` o `rilettura NO`, numero di salvataggi, e sotto gli eventuali salvataggi rifiutati, blocchi e differenze. In fondo `RIEPILOGO: {'ok': …, 'rosse': …}`: è OK solo una prova con controlli OK **e** rilettura OK.
- Tempo massimo per tutto il gruppo: 900 secondi. Lanciare poche prove per volta.
- Non hanno senso online: `utenti` (prova l'accesso offline con password di `utenti.js`, che online è sostituito da Supabase Auth) e le prove che cambiano dati in memoria senza salvarli (la rilettura non li può ritrovare).

### 6.3 Le prove di `strumenti/supabase/`

Colonna **Su**: D = solo database; P = pagina online con il finto Supabase. **Schema** = schema di partenza (`--schema` lo cambia, dove c'è).

| Prova | Su | Schema | Cosa controlla |
|---|---|---|---|
| `prova_collegamento.py` | D | — | Solo lettura: trova la stringa e il certificato, si collega, legge versione, ora, tabelle. Esito in `esito_prova_collegamento.txt`. |
| `prova_modello_accessi.py` | D | `collaudo` (rifiuta `public`) | Il modello degli accessi: conversione (CM Admin); cosa vedono e modificano superadmin, Admin, Utente, Freelance; ruoli nel team (responsabile, collaboratore, a supporto) e cosa permette ognuno; passaggio di mano e «Disconnettimi»; nessuna aggiunta automatica al team; corridoio (si vede, non dà permessi); spostamento tra pipeline; inviti, eccezioni, veto e messaggi; pipeline propria del Freelance; assegnazioni solo del superadmin; contatti visibili e modificabili (importati, creati da sé); svuota cestino solo superadmin; «Vedi come»; utenze e persone; registro proprio e firma. |
| `prova_scritture.py` | D | `prova` | Regole di scrittura chiamando `crm_salva` come la pagina: LB modifica un suo deal (il registro lo firma), è fermato su una versione vecchia (CONFLITTO), non tocca deal che non vede né vi aggiunge azioni; crea un'azione (codice dal database) e la annulla subito, ma non cancella le vecchie; non crea deal a nome d'altri; crea un suo deal con un contatto in una chiamata; non rinomina pipeline, non si fa superamministratore, non chiude un deal senza motivo; tutto o niente; Revisione non modificabile; eliminazione e ripristino nel cestino, invisibile a chi non vede il deal; PA rinomina pipeline e modifica tutto; la forma della pipeline è difesa. |
| `prova_vedi_come.py` | D | `public` | Per ogni persona attiva confronta, tabella per tabella, ciò che legge entrando lei con ciò che legge il superadmin «vedendo come» lei; con l'intestazione ogni scrittura è rifiutata; un non superadmin con l'intestazione è respinto. |
| `prova_due.py` | P | `prova` | Uso in due con tre pagine: PA mette in standby un deal; LB, con i dati vecchi, è fermato e la pagina lo dice; AC vede «Altre persone hanno modificato il CRM»; LB ricarica e toglie lo standby; il registro firma entrambi; ripristino dal cestino visto da tutti e due. |
| `prova_accessi.py` | P | `prova` | «Password dimenticata?» (assente se `config.js` ha `recuperoPassword: false`; codice sbagliato, password diverse, codice giusto) e accesso creato dal superadmin (riquadro «Accesso al CRM», password corta rifiutata, email salvata prima della chiamata, messaggio); LB non ha il campo password. Auth e funzione `crm-accessi` sono finte. |
| `prova_accessi_pagina.py` | P | `collaudo` | Pagina con il modello degli accessi: per ogni utenza i deal visti sono quelli del database; team dalla scheda con invito ed eccezione; passaggio di mano col menu «il tuo ruolo» e «Disconnettimi»; sola lettura a supporto; il collaboratore non elimina; «Nuovo deal» senza pipeline propria; veto, «Persone e accessi», «Da controllare», «Svuota cestino» solo per il superadmin. |
| `prova_vedi_come_pagina.py` | P | `public` | Per ogni persona attiva non superadmin: la pagina aperta come lei e come il superadmin con `?vedicome=` mostra gli stessi deal, pipeline, aziende, contatti e azioni; barra e titolo; sola lettura senza salvataggi; il menu «Vedi come…» apre una scheda nuova. |
| `prova_scheda_contatti.py` | P | `public` | Azienda e contatti nella scheda del deal e nel «Nuovo deal»: aggiunta da ricerca e nuovo contatto, domanda «associarlo all'azienda?», Salva bloccato con una domanda aperta, legami sì/no nel database, cambio di azienda con scelta dei contatti, conferma del deal vuoto, una sola azienda. |
| `prova_pipeline_scheda.py` | P | `public` | Nella scheda in modifica pipeline e stato restano attivi; cambiare stato non perde il titolo scritto; il nome della pipeline apre sotto il pulsante il menu delle pipeline con le colonne nel sottomenu; la scelta apre «Sposta» con la pipeline giusta; la scheda resta in modifica. |
| `prova_sposta_chiuso.py` | P | `public` | Spostare un deal in un'altra pipeline: un perso resta perso senza chiedere il motivo; un aperto che arriva Perso chiede il motivo; arrivo in Standby con motivo obbligatorio; un perso verso uno stato aperto si riapre; voci Vinto e Perso nella finestra. |
| `prova_team_deal.py` | P | `public` | Team del deal: due campi (Collaboratori, A supporto) con caselle, niente tendina per persona; riepilogo; una persona in un solo ruolo; salvataggio nel database. |
| `prova_recapito_principale.py` | P | `public` | Scheda di un contatto: secondo indirizzo email aggiunto e reso principale, poi di nuovo il primo; il database accetta e tiene un solo principale. Su `prova` non trova un contatto adatto. |
| `prova_esporta.py` | P | `prova` | Esportazione (migrazione 028): colonna D6, tutte le utenze a «visibile»; superadmin «tutto», `crm_esporta_tutto` con i deal e senza `auth_id`, riga «esportazione» nel registro; un utente: «visibile», `crm_esporta_tutto` e «registra tutto» rifiutate, non si dà «tutto» da sé; con «tutto» riceve tutti i deal; con «no» niente. Pagina come quell'utente: Impostazioni con «Esporta e importa», nel file esattamente i deal che vede, registro scritto. Pagina come superadmin: D6 nella scheda dell'utenza, «tutto» salvato. |
| `prova_outlook_scrittura.py` | P | `prova` | Outlook in scrittura (migrazione 018) con un utente non superamministratore collegato (collegamento ed eventi finti nella transazione; funzioni Microsoft finte): voce del menu, «+ Evento», pulsante sdoppiato; «Salva come azione» da un evento con un invitato che è un contatto (Meeting DA FARE, contatto e deal proposti, `outlook_evento` nel database); evento non più doppio; chiamata `task` dopo il salvataggio; `crm_ms_task` come servizio (numero atteso, segno di completata, esclusa l'azione nata dal proprio evento) e rifiutata alla pagina. |
| `prova_confronto.py [SIGLA] [--cestino]` | P | `prova` (fisso) | Confronta `CRM.html` caricata con un'esportazione del browser e `CRM_online.html`: deal, azioni, pipeline, schede, legami, cestino. Richiede `strumenti/supabase/import/crm_esportazione_*.json` (fuori da git, dati personali): senza quel file si ferma subito. |
| `prova_regole.py` | D | `prova` | Regole riga per riga del modello di accesso precedente. **Su uno schema con le migrazioni 013–015 scrive «NON SI APPLICA» e si ferma**: oggi tutti gli schemi le hanno. |
| `prova_profili.py` | D | `prova` | Profili Freelance e Referente e tipi di utente del modello precedente. Come sopra: «NON SI APPLICA». |
| `prova_profili_pagina.py` | P | `prova` | Profili nella finestra Utenti del modello precedente. Come sopra: «NON SI APPLICA». |

### 6.4 Lo schema `collaudo`

`py -3 strumenti/supabase/ricrea_collaudo.py [--prova] [--da-prova]` rifà da capo lo schema `collaudo`: lo elimina, applica le migrazioni fino alla 012 (`applica_migrazioni.py --fino 12`), ci copia i dati di `public` (che legge soltanto; con `--da-prova` quelli di `prova`, per le prove scritte su quei dati) con `copia_in_collaudo.py`, poi applica le migrazioni dalla 013 in poi. Con `--prova` lancia subito `prova_modello_accessi.py --schema collaudo`. A differenza delle prove, **scrive** sul database (lo schema `collaudo`): si lancia solo quando serve.

## 7. File che non sono prove

| File | Che cos'è |
|---|---|
| `strumenti/esegui_prove.py` | L'esecutore delle prove offline (§1.3). |
| `strumenti/chkshim.py` | Traduce i vecchi comandi sui filtri a tendina in clic sulle caselle (§1.1). |
| `strumenti/supabase/esegui_online.py`, `online_shim/sitecustomize.py` | Le prove offline sulla pagina online (§6.2). |
| `strumenti/supabase/finto_supabase.py`, `db.py` | Il finto Supabase e il collegamento al database, usati dalle prove online (§6.1). |
| `strumenti/supabase/ricrea_collaudo.py` | Rifà lo schema `collaudo` (§6.4). Gli altri script di `strumenti/supabase/` sono in `VERSIONE_ONLINE.md`. |
| `strumenti/shot_agenda.py`, `shot_barra.py`, `shot_contatti.py`, `shot_pipeline.py`, `misura_header.py` | Strumenti «a vista»: fanno immagini o misure da guardare, non danno un esito. |
| `strumenti/stili/` (`css_morte.py`, `stili_dump.py`, `stili_conf.py`) | Verifica degli stili, spiegata in `STILI.md`. |
| `strumenti/obsoleti/` | Prove ritirate, con `LEGGIMI_OBSOLETI.md` che dice perché ognuna è lì (`verifica_crm.py`, `verifica_crm_esito_fail.py`, `verifica_crm_stato_azioni.py`, `verifica_crm_agenda_dnd2.py`, `prova_futura.py`, `prova_hover_sotto.py`, `verifica_tmp_old.py`, due `.obsoleto`). `esegui_prove.py` non le vede; non si rilanciano. |

## 8. Scrivere o cambiare una prova

1. **Nome e argomento.** `strumenti/verifica_crm_<nome>.py`, con la cartella del CRM come primo argomento; entra con `?utente=PA` (o un'altra sigla se serve).
2. **Dichiarare l'esito**: o `FALLITI: [...]` alla fine, o un riepilogo con i valori attesi aggiunti in `ATTESI` dentro `esegui_prove.py`. Solo valori stabili: niente conteggi che cambiano con i dati.
3. **Riportare gli errori della pagina** (`pageerror` e console): nel controllo «nessun errore in console», o nel campo `errori` / riga `ERR [...]` del riepilogo.
4. **Dati.** Le prove offline leggono `crm_dati.js`, e alcune cercano deal, aziende o contatti precisi: se i dati si rigenerano, quelle prove vanno controllate. Una prova che ha bisogno di un caso lo cerca nei dati (e se non c'è lo dice), invece di fissare un codice.
5. **Immagini** solo in `verifica/` o `verifica/sonda/` dentro la cartella del CRM, mai in un percorso fisso del sistema.
6. **Cose già imparate:**
   - `add_init_script` gira a **ogni** caricamento della pagina: se scrive in `localStorage` rimette quel valore anche dopo un ricaricamento. Va bene per una scelta fissa (il tema), non per dati che la prova cambia.
   - Il trascinamento nativo non si pilota con il mouse senza finestra: si mandano eventi sintetici (`new DragEvent('dragover', {dataTransfer, clientX, clientY})`).
   - Dopo ogni ridisegno serve un'attesa esplicita (`wait_for_timeout`): le animazioni durano da 180 a 800 ms.
   - Un pulsante con `aria-disabled="true"` fa attendere Playwright all'infinito: usare `force` o un clic da `evaluate`.
   - Una finestra non modale aperta copre i pulsanti: chiuderla prima.
   - Il modulo azione in scrittura rende inerte lo sfondo e ignora i clic «non veri» fuori dal modulo (`isTrusted`).
   - Lo storico del pannello azione è chiuso all'apertura: aprirlo (`#azSto`) prima di cliccare sulle sue righe.
   - `page.evaluate("CRM_API.impostaStandby(…)")` restituisce la funzione di annullamento e Playwright la **esegue**: scrivere `void …`.
   - Con il finto Supabase aspettare a passi con `wait_for_timeout` (o `finto_supabase.attendi`), non con `wait_for_function`.
7. **Prove online nuove**: usare `finto_supabase.py` (`identita`, `servitore`, `attendi`, `PRONTA`, `SESSIONE`), aprire `CRM_online.html` della cartella in cui si trova la prova, accettare `--schema`, lavorare dentro `begin` … `rollback`, stampare `ESITO:`. Mai `public` per uno script che scrive senza annullare.
8. Quando una decisione cambia il comportamento, la prova si aggiorna insieme al codice; una prova che non ha più senso si sposta in `strumenti/obsoleti/` (con una riga in `LEGGIMI_OBSOLETI.md`), non si cancella.

Cosa manca: vedi `CODA_PRODUZIONE.md`.
