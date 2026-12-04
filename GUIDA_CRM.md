# Guida al CRM Citiculture — metodo e lezioni

> **Metodo** — non descrive com'è il sito (quello sta nei documenti di stato dell'arte: `MAPPA_DOCUMENTAZIONE.md` §2.2) né cosa c'è da fare (`CODA_PRODUZIONE.md`). Raccoglie **come si lavora** al CRM: le idee su cui è costruito, gli errori da non ripetere, come lo si ricostruisce, come si tiene la documentazione. Riscritta il 4/12/2026; la guida di prima (com'era il programma il 29/11, con la storia) è in `storia/GUIDA_CRM_fino_al_2026-12-04.md`.
>
> **Numeri delle sezioni prima del 4/12**: §15 → ora §2 · §13 → §3 · §18 → §4 · §19 → §5. Le altre sezioni (file, dati, viste, scheda, stile, prove, contatti, azioni) descrivevano lo stato del programma: oggi quello sta in `DOCUMENTO_GENERALE_CRM.md`, `MODELLO_E_REGOLE.md`, `ARCHITETTURA.md`, `STILI.md`, `GUIDA_PROVE.md`.

## 1. A cosa serve

Tre usi:
1. **Capire perché** il CRM è fatto così, prima di cambiarlo.
2. **Non ripetere** errori già fatti.
3. **Copiare le idee** in altri programmi, o ricostruire il CRM se si perdesse.

## 2. Le idee su cui è costruito (riusabili altrove)

1. **Dati fissi + modifiche sovrapposte + fotografia per l'Annulla.** I dati di partenza non si toccano; ogni modifica è una sovrapposizione salvata a parte; prima di ogni gesto si fa una fotografia dello stato, e «Annulla» (avviso con pulsante, Ctrl+Z) la rimette (`toast(messaggio, annulla)` in `stile/stile-paolo.js`). Online la stessa idea regge: `db.js` tiene le chiavi in memoria e salva solo le differenze.
2. **Un solo disegno.** Tutto si ridisegna da uno stato unico (`disegna()` in `crm.js`); si conservano solo scorrimento e focus.
3. **Motore di raggruppamento a campi** (`CAMPIG`): la stessa definizione serve a elenco e bacheca; un campo può avere più valori e il conteggio dichiara le duplicazioni.
4. **Il primo risultato a sinistra**: ricerca e filtri portano la prima occorrenza dove si legge per prima.
5. **Avanzamento a passo** tra le colonne invece di «la selezione diventa l'inizio».
6. **Indicatore compatto a soglia**: oltre un certo numero di colonne (`MAXTACCHE`), i segni uno per colonna diventano una barra-cursore con «a–b di N» (`scrubVai`).
7. **Scheda agganciata** non modale, con freccina, scorrimento tra elementi, chiusura con clic sul vuoto ed eccezioni esplicite.
8. **Trascinamento con linea di inserimento** nello spazio, valida a qualunque altezza del cursore.
9. **Filtri a spunte con riepilogo** («Tutti» / «N scelti») in riquadri apribili.
10. **Creazione da ogni vista, precompilata dal contesto**, con i filtri tolti da soli se nasconderebbero l'elemento nuovo.
11. **Pipeline come dati, non come codice**: nomi, stati e ruoli degli stati li cambia l'utente; le rinomine non toccano i dati.
12. **Chiusura con motivo (e cifra per il vinto)** come condizione, qualunque sia il gesto che chiude il deal.
13. **Conferme distruttive** con stile dedicato e testo esplicito su cosa succede ai dati collegati.
14. **Menu del tasto destro con sottomenu**, riusabile.
15. **Design system a variabili** con controllo del contrasto (`STILI.md`).
16. **Prove con browser senza finestra**, eventi simulati, zero errori in console, in tutti i temi (`GUIDA_PROVE.md`).
17. **Le regole decise dall'utente si scrivono con le sue parole** (`MODELLO_E_REGOLE.md`): quando qualcuno chiede di cambiarle, si sa che erano scelte, non dimenticanze.
18. **Il database controlla, non solo la pagina**: online ogni regola importante (chi vede, chi modifica, chiusure, standby, date) la verifica anche il database, così un errore della pagina non rovina i dati (`SCHEMA.md`).

## 3. Errori da non ripetere

1. **Nomi di funzione ripetuti nello stesso modulo**: in JavaScript una funzione dichiarata due volte sostituisce l'altra senza errori (successe con `posiziona`, e il trascinamento smise di funzionare). → Nomi univoci; per regressioni strane, confronto con le versioni precedenti in git.
2. **Una sostituzione di testo che commenta il resto della riga** → dopo ogni modifica, `node --check` sul file.
3. **Contrasto troppo basso** su testo piccolo dentro tessere colorate → colore mescolato al testo.
4. **Selezione troppo debole** → bordo d'accento, non solo una tinta.
5. **Barra troppo stretta** quando si aggiunge un pulsante → etichette che spariscono sotto una soglia, pulsanti flessibili.
6. **Chiedere «cosa ne pensi?» quando Paolo chiede di fare** → le modifiche chieste si fanno; si chiede solo se la richiesta è ambigua o irreversibile.
7. **Elementi tolti dalla pagina ma ancora cercati dal codice** (`$("#…")` orfani) → dopo un cambio di struttura cercarli tutti.
8. **Pulsanti con `aria-disabled="true"`**: le prove con Playwright aspettano all'infinito → `force` o clic da codice.
9. **Prove legate a un elemento che si sposta** (per esempio il selettore «Cerca per») → quando si sposta un controllo, si aggiornano le prove che lo usano.
10. **Dati generati**: `crm_dati.js` si rigenera con `strumenti/genera_crm.py`; un nome cambiato solo nel codice (es. «Non assegnati») torna indietro alla rigenerazione.
11. **Controlli ripetuti uno per colonna**: funzionano con 6 colonne, si rompono con 300 → ogni controllo ripetuto ha una soglia e una forma compatta.
12. **Documentazione rimasta indietro**: due volte (23→28/11 e 29/11→4/12) i documenti hanno continuato a dichiarare «stato attuale» per un programma che non esisteva più. → I documenti di stato si scrivono **guardando il sito** (codice e database), non riassumendo i documenti di prima; la cronaca non entra nei documenti di stato; le cose da fare stanno solo nei documenti programmatici (§5).
13. **Ambiente delle prove che cambia** (macchina, sistema, percorsi): una prova rossa perché manca il browser non è un errore del programma → prima di lanciare, seguire `GUIDA_PROVE.md`.
14. **Prove lanciate in background o troppe insieme** → in primo piano, al massimo 4 esecutori (`CLAUDE.md` §4).

## 4. Come ricostruire da zero

**Ripristinare** (il caso normale):
1. Il codice e i documenti sono su GitHub (`88astro88/crm-citiculture`): `git clone`.
2. Il database si ricrea con le migrazioni (`strumenti/supabase/applica_migrazioni.py`) e i dati si ricaricano da una copia fatta con `copia_database.py` o da un'esportazione Mokapen (`VERSIONE_ONLINE.md` §4).
3. Il sito si ripubblica da solo al primo invio su `main`.

**Ricostruire il programma da capo** (ordine consigliato, se si volesse rifarlo altrove):
1. Dati e stile: `crm_dati.js` (da `strumenti/genera_crm.py`) e `stile/`.
2. Scheletro della pagina e stile.
3. Stato unico, lettura dei dati, filtri, `disegna()` con la sola vista Elenco.
4. Persistenza a sovrapposizione + Annulla.
5. Vista Pipeline con trascinamento, linea di inserimento, ordine manuale.
6. Scheda agganciata (dopo che almeno due viste hanno tessere).
7. Navigazione tra le colonne (tacche, frecce, barra compatta).
8. Nuovo deal da ogni vista.
9. Motore di raggruppamento → «Visualizza per» → Bacheca.
10. Filtri a spunte.
11. Pipeline personalizzabili, sposta/duplica, chiusure, tempo nello stato.
12. Aree Contatti e Aziende, poi Azioni (hanno bisogno delle funzioni pubbliche di `crm.js`).
13. Utenti e accessi, poi la versione online (`db.js`) e il database con le sue regole.
14. A ogni passo le prove, in tutti i temi.

## 5. Come tenere la documentazione

**Tre famiglie di documenti** (decisione di Paolo, 4/12/2026; elenco completo in `MAPPA_DOCUMENTAZIONE.md`):
- **Stato dell'arte**: com'è il sito oggi. Si scrive e si corregge **guardando codice e database**. Niente cronaca, niente cose da fare, niente barrati: quando una cosa cambia, si riscrive la frase.
- **Programmatici**: cosa fare, cosa decidere, idee (`LISTA_LAVORI_CRM.md`, `CODA_PRODUZIONE.md`, `IPOTESI_…` e gli altri). Qui le voci fatte si barrano con la data.
- **Storia**: cronologia e documenti superati (`storia/`, la cronologia, `git log`). Non si correggono: si leggono.

**Dopo ogni modifica al programma:**
1. `LISTA_LAVORI_CRM.md` e `CODA_PRODUZIONE.md`: barrare, aggiungere.
2. Il documento di stato della parte toccata, riscrivendo le frasi che non sono più vere:
   - regola → `MODELLO_E_REGOLE.md`;
   - cosa vede e fa chi usa il CRM → `DOCUMENTO_GENERALE_CRM.md`;
   - file, funzione pubblica, evento, chiave salvata, sistemazione dei dati, numeri → `ARCHITETTURA.md`;
   - tabella, campo, funzione o regola del database, migrazione → `SCHEMA.md`;
   - pubblicazione, servizi, script del database → `VERSIONE_ONLINE.md`;
   - aspetto, colori, schermi → `STILI.md`;
   - prove → `GUIDA_PROVE.md`.
3. Una riga datata nella cronologia.
4. Un errore istruttivo → §3 qui; un'idea riusabile → §2 qui.
5. Un documento nuovo → una riga in `MAPPA_DOCUMENTAZIONE.md` e, se serve, nel router `CLAUDE.md` §3.

Ogni affermazione si controlla sul codice (ricerca nel testo, apertura nel browser) o sul database, non sul ricordo.
