# Integrazione calendario Outlook — cosa serve per i prossimi passi

> **Documento programmatico** (aggiornato il 10/12/2026 sul codice di `main` al commit 911e7f0), per la chat dell'integrazione Outlook. Raccoglie solo quello che serve per costruire i passi ancora da fare del calendario (voce 72 di `LISTA_LAVORI_CRM.md`, ordine di Paolo del 5/12). Cronaca di quanto costruito: `INTEGRAZIONE_OUTLOOK.md` §5 e §7. Registrazione dell'app, permessi e decisioni sulla posta: `INTEGRAZIONE_OUTLOOK.md` §1–§4.
>
> Il sapere viene dal Calendario unificato, l'app personale di Paolo (`C:\Users\paolo\Desktop\calendario-unificato`, da leggere, non da modificare), che legge e scrive già Outlook e Google. Le cose di Microsoft Graph segnate «da verificare» vanno controllate sulla documentazione Microsoft prima di costruire.

## 1. La regola

**Il calendario è uno solo: l'area Azioni** (Agenda task, Settimana, Mese). Gli eventi di Outlook ci entrano come un livello in più, accanto alle azioni; non si costruisce un secondo calendario né si usa una libreria esterna. Il livello Outlook va pensato come **un fornitore tra altri**, così Google o un link iCal si aggiungeranno senza rifare le viste.

## 2. Da dove si parte (10/12)

- **Chi**: ogni utente può collegare il proprio Outlook dal menu della sigla; in «Vedi come» niente Outlook.
- **Permesso**: `Calendars.ReadWrite` (funzioni `ms-collega` e `ms-ritorno`).
- **Lettura**: `me/calendarView` del calendario principale, da 3 mesi prima a 12 mesi dopo, ora di Roma; si rilegge tutto il periodo a ogni giro (niente delta query), all'apertura (al massimo ogni 5 minuti), ogni 15 minuti a pagina aperta e con «Aggiorna ora». A CRM chiuso non gira niente. Copia in `evento_outlook` (con titolo, orari, luogo, privato, «mostra come», organizzatore, link web, link della call, serie, partecipanti), visibile solo al proprietario.
- **Nelle viste**: selettore «Solo task / Tutti gli impegni / Solo il mio calendario» in Settimana e Mese; l'Agenda task mostra solo task. Eventi come riquadri trasparenti con bordo tratteggiato grigio; pulsanti e moduli di Outlook col bordo tratteggiato blu.
- **Scrittura, due strade**:
  - *evento semplice* nel calendario principale («Aggiungi evento semplice», «+ Evento», menu del giorno): titolo, inizio, fine o tutto il giorno, luogo, promemoria (spento di partenza), «Collega a Deal» che scrive il deal nel testo; niente invitati, niente call;
  - *calendario «CRM Citiculture»* in Outlook di ogni utente collegato, con le task: lo scrive il CRM e comanda il CRM (le modifiche fatte in Outlook si annullano, gli eventi che il CRM non conosce si tolgono).
- **Da evento ad azione**: «Salva come azione» dal menu dell'evento (clic o tasto destro); l'azione ricorda l'evento, che poi non compare due volte.
- **Scritture affidabili già fatte**: al massimo 3 chiamate insieme per casella, un giro alla volta per persona (migrazione 019), solo le differenze, giro che si ferma a circa 110 secondi e riprende dopo.

## 3. I passi ancora da fare

### Passo 1 — Distinguere azioni ed eventi (in parte fatto)
Oggi: eventi trasparenti col bordo tratteggiato grigio; pulsanti e moduli di Outlook col bordo tratteggiato blu. **10/12, sul ramo `outlook-calendario`**: pannello «Calendari» con un colore per calendario (sfondo tenue, barra piena, bordo tratteggiato) e livelli accendibili (`LISTA_LAVORI_CRM.md` voce 72). Il colore del livello non deve confondersi con i colori di stato delle azioni (`crm-colori.css`). Con più fornitori: un colore per calendario, testo scuro su colori chiari, livelli accendibili.

### Passo 4 — Call
- Il link c'è già: `evento_outlook.link_call` (da `onlineMeeting.joinUrl`); nelle viste ancora non si usa.
- Molte call non hanno `onlineMeeting` ma un link nel testo o nel luogo: il Calendario unificato riconosce 23 servizi anche dentro i Safe Links di Outlook (`CALL_SERVICES`, `unwrapLinks`, `callButton` in `static/index.html`). Per farlo nel CRM bisogna leggere anche il corpo dell'evento, che oggi non si copia.
- Linguetta con la telecamera sul bordo del riquadro: un clic entra nella call senza aprire altro (non sotto la mezz'ora, non nel Mese).
- Creare una riunione Teams con Graph: `isOnlineMeeting: true`, `onlineMeetingProvider: "teamsForBusiness"` (da verificare).

### Passo 5 — Inviti e riepilogo prima di mandare
Oggi il CRM non manda inviti: l'evento semplice non ha invitati. Con Graph creare un evento con invitati manda gli inviti, una modifica dell'organizzatore manda l'aggiornamento, eliminare una riunione manda la disdetta; non c'è «salva senza avvisare» (da verificare). Quindi ogni scrittura su una riunione è un invio, e prima c'è **il riepilogo** (decisione di Paolo del 23/11 nel Calendario unificato):
- compare alla creazione con invitati o call e a ogni cambio di titolo, orario, luogo, invitati o call, anche col trascinamento; non per le sole note;
- mostra titolo, orario, calendario, luogo, link della call, invitati con le risposte, note, cosa è cambiato (col valore di prima), cosa partirà e a quante persone;
- pulsanti «Genera invito» / «Invia aggiornamento» / «Salva» e **«Continua a modificare»**, già selezionato (un Invio per sbaglio non manda niente; Esc = Continua); dopo un trascinamento «Continua» rimette l'evento al suo posto;
- codice da cui partire: `reviewEvent`, `recapWhen`, `#recapDlg` in `static/index.html`.

Per modificare eventi esistenti (oggi non si può dal CRM) servono i **quattro modi di modifica**:
- *tuo senza invitati*: tutto modificabile;
- *riunione organizzata da te*: tutto modificabile, ma le modifiche partono agli invitati → riepilogo;
- *riunione ricevuta*: si risponde o si rifiuta; cosa si può cambiare sulla propria copia è da verificare con Graph;
- *sola lettura*: per esempio eventi privati.
Le serie ricorrenti si modificano solo come singola occorrenza.

Regole per scrivere su riunioni vere:
- mai ripetere da soli una scrittura che manda email; per la creazione `transactionId` contro i doppioni (da verificare); dopo un errore si **rilegge l'evento** prima di riprovare;
- errori temporanei → si riprova; definitivi → «Riprova» e «Annulla modifica»; stato «in attesa» / «errore» visibile;
- Ctrl+Z solo sugli eventi semplici, mai su riunioni e serie;
- mandare a Graph **solo i campi cambiati**: riscrivere il corpo di un invito Teams lo rovina (è HTML col link della call dentro).

### Passo 6 — Spostamenti tra Gmail e Outlook
Nel Calendario unificato: `providers/google.py`, `app.py` (`transfer`), `links.py` (`reconcile`: comanda l'originale, l'altra parte riceve una domanda), `LEGGIMI.md` «Spostare un evento…». I calendari personali li vede solo il proprietario.

### Passo 7 — Il resto
Da definire con Paolo.

## 4. Decisioni che spettano a Paolo

1. Il calendario «CRM Citiculture» toglie anche gli eventi aggiunti a mano? (proposta di Claude: solo quelli scritti dal CRM; voce 72).
2. Le scelte prese da Claude il 7/12, da confermare (`INTEGRAZIONE_OUTLOOK.md` §7): deal proposto solo se unico; evento nuovo «occupato»; finestre delle task (90 giorni indietro, 400 avanti).
3. ~~Se serve anche un calendario condiviso di Citiculture (altri permessi, `Calendars.Read.Shared`, e un nuovo consenso).~~ **Deciso da Paolo il 10/12: no**, i calendari condivisi restano nascosti (`CONDIVISI = false`): gli bastano le riunioni a cui è invitato, che stanno nel calendario principale.
4. ~~Se le azioni create da un evento devono seguire l'evento quando cambia in Outlook (oggi no: l'azione resta com'è).~~ **Deciso da Paolo il 10/12: sì**, l'azione nata da un evento segue l'evento quando cambia in Outlook. Da costruire (non ancora fatto).

## 5. Regole per le prove con il calendario vero

- **Nessun invito vero**: con Graph una riunione con invitati manda l'invito anche a indirizzi inventati. Solo eventi senza invitati o con il solo indirizzo di chi prova.
- Eventi di prova riconoscibili (come «Prova CRM – da cancellare») e cancellati subito dopo; mai toccare riunioni dei colleghi.
- Fuso orario provato d'inverno e d'estate.
- Nessuna chiave o token in chat o nei documenti.
