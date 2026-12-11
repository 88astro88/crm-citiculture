# Integrazione con Outlook (Microsoft 365): calendario e posta di ogni utente

Scritto il 4/12/2026 su richiesta di Paolo: «devo creare un'app che consenta la sincronizzazione del calendario utente e delle mail utente
per utilizzare il CRM ciascuno coi suoi contatti; non posso ancora lavorare all'interfaccia, ma mi occorre produrre immediatamente
un'app da far autorizzare da Outlook».

**Stato**: guida per registrare l'app su Microsoft. Niente ancora costruito nel CRM. **Nessun segreto in questo file.**

**App registrata il 4/12/2026** da Paolo (tenant singolo Citiculture, piattaforma Web, URI di ritorno del §2). Codici pubblici (non segreti):
- ID applicazione (client): `388a4c45-9e94-4940-8748-e63daa857251`
- ID directory (tenant): `fee2ea84-e48a-4298-b528-f7316f8f734d`

~~Da fare ancora sul portale: segreto client (§2.5, solo in Supabase), permessi (§2.6) e consenso amministratore (§2.7).~~ (4/12) Segreto client creato; in Supabase (Edge Functions → Secrets) Paolo ha salvato `MS_CLIENT_SECRET`, `MS_CLIENT_ID`, `MS_TENANT_ID`. Da fare ancora: permessi (§2.6) e consenso amministratore (§2.7).

## 1. Come funziona, in breve

- **L'app.** Su Microsoft si registra un'app, «CRM Citiculture», nel tenant Microsoft 365 di Citiculture.
- **Il collegamento.** Ogni utente collega **il proprio** account Outlook al CRM, una volta, con il pulsante «Collega Outlook» (interfaccia da fare). L'app usa permessi **delegati**: legge e scrive solo nella casella e nel calendario di chi l'ha collegata, mai in quelli degli altri.
- **Dove passa tutto.** Il collegamento passa da una funzione su Supabase (Edge Function), che conserva cifrato il «refresh token» di Microsoft. La sincronizzazione gira lì, anche quando il CRM è chiuso. La pagina del CRM non vede mai i token.
- **Cosa entra nel CRM.**
  - **Posta.** Solo i messaggi scambiati con contatti che sono nel CRM. Diventano azioni «email» sul deal del contatto: data, oggetto, chi scrive a chi.
  - **Calendario.** Gli appuntamenti con quei contatti diventano azioni. Gli appuntamenti fissati dal CRM finiscono nel calendario Outlook.
  - **Contatti di Outlook.** Si possono importare, a richiesta.

## 2. Registrare l'app (lo fa Paolo, da amministratore Microsoft 365)

Serve un account **amministratore** del Microsoft 365 di Citiculture. Ci vogliono circa 10 minuti.

1. Apri **https://entra.microsoft.com** ed entra con l'account amministratore.
2. Vai su **Identità → Applicazioni → Registrazioni app → Nuova registrazione**.
3. Compila:
   - **Nome**: `CRM Citiculture`.
   - **Tipi di account supportati**: «**Solo account in questa directory organizzativa**» (solo Citiculture, tenant singolo).
   - **URI di reindirizzamento**: piattaforma **Web**, indirizzo
     `https://kfkmxzrkbyrkcdairmiv.supabase.co/functions/v1/ms-ritorno`
4. Premi **Registra**. Nella pagina «Panoramica» annota due codici. Non sono segreti e puoi mandarli a Claude:
   - **ID applicazione (client)**;
   - **ID directory (tenant)**.
5. **Certificati e segreti → Segreti client → Nuovo segreto client**:
   - Descrizione `CRM Supabase`, scadenza **24 mesi**. Segnati la data di scadenza: alla scadenza va rinnovato.
   - Copia subito il **Valore**: Microsoft lo mostra una volta sola.
   - **Non mandarlo in chat e non scriverlo in nessun file.** Va incollato direttamente in Supabase: **Project Settings → Edge Functions → Secrets → Add new secret**, nome `MS_CLIENT_SECRET`.
6. **Autorizzazioni API → Aggiungi un'autorizzazione → Microsoft Graph → Autorizzazioni delegate**. Spunta:

   | Permesso | A cosa serve |
   |---|---|
   | `openid`, `profile`, `email` | sapere chi si collega |
   | `offline_access` | sincronizzare anche quando l'utente non è nel CRM (refresh token) |
   | `User.Read` | nome e indirizzo dell'utente |
   | `Mail.Read` | leggere la posta, per registrare le email con i contatti del CRM |
   | `Calendars.ReadWrite` | leggere il calendario e scriverci gli appuntamenti fissati dal CRM |
   | `Contacts.Read` | importare, a richiesta, i contatti di Outlook |

   Da aggiungere dopo, se serviranno:
   - `Mail.Send`, per mandare email dal CRM;
   - `Mail.ReadWrite`, per spostare o segnare i messaggi.

   Aggiungere un permesso più avanti si può: gli utenti dovranno solo riconfermare.
7. Sempre in **Autorizzazioni API**, premi **«Concedi consenso amministratore per Citiculture»** e conferma. Così i colleghi, collegandosi, non dovranno approvare i permessi uno per uno.
8. **Autenticazione**: controlla che l'URI di reindirizzamento sia esatto e che **«Consenti flussi client pubblici»** sia su **No**.

Fatto questo, l'app esiste ed è autorizzata. Il resto, cioè funzioni, tabella e pulsante, lo costruisce Claude.

## 3. Cosa resta da costruire (Claude), anche senza interfaccia

1. **Migrazione nuova** nel database:
   - tabella `collegamento_microsoft`: utenza, indirizzo email, tenant, refresh token **cifrato**, permessi concessi, data di collegamento, ultimo giro di sincronizzazione, «delta link» di posta e calendario;
   - lettura e scrittura riservate al sistema, mai alla pagina.
2. **Funzioni su Supabase**:
   - `ms-collega`: porta l'utente sulla pagina di accesso Microsoft;
   - `ms-ritorno`: riceve il codice, ottiene i token e salva il collegamento;
   - `ms-sincronizza`: posta e calendario in modo incrementale, con le «delta query» di Graph;
   - `ms-scollega`: revoca e cancella.
3. **Giro automatico**: la sincronizzazione parte ogni 15 minuti (cron di Supabase).
4. **Segreti** su Supabase:
   - `MS_CLIENT_ID` e `MS_TENANT_ID`, i due codici del punto 2.4;
   - `MS_CLIENT_SECRET`, lo mette Paolo;
   - una chiave per cifrare i token.
5. **Interfaccia (dopo)**:
   - «Collega Outlook» nel menu della sigla, con lo stato del collegamento;
   - nella scheda del deal, le email e gli appuntamenti arrivati da Outlook.

## 4. Decisioni di Paolo

1. **Permessi iniziali.** La proposta è il punto 2.6: posta in **sola lettura**, calendario in lettura e scrittura. In alternativa: tutto in sola lettura, oppure anche l'invio di email.
2. **Cosa si importa della posta.** La proposta è: solo oggetto, data, mittente e destinatari dei messaggi con contatti già nel CRM, **senza il testo**. In alternativa si importano anche il testo o gli allegati: più utile, ma più dati personali nel CRM.
3. **Contatti sconosciuti.** Le email con persone che non sono nel CRM:
   - si ignorano (proposta);
   - oppure finiscono in una lista «da valutare».
4. **Privacy.** Va scritta un'informativa interna per i colleghi: cosa legge il CRM, cosa conserva, come si scollega.
5. **Tenant.** Se qualcuno usa un Outlook personale, non Microsoft 365 di Citiculture, al punto 2.3 serve l'opzione «account in qualsiasi directory e account Microsoft personali».

## 5. Primo passo costruito: il calendario in sola lettura (4/12/2026 sera, ramo `outlook-calendario`)

Richiesta di Paolo: «proviamo a ficcarci dentro il calendario di Microsoft del superadmin; senza modificare l'aspetto della vista calendario del CRM, connettiamolo in modo che mostri anche gli eventi del mio calendario». Segue la proposta di `CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md` (un solo calendario: l'area Azioni, con Outlook come livello in più; prima la sola lettura).

**Cosa c'è** (sul ramo, non in `main`, nessun commit):
- **Migrazione 017** (`017_outlook_calendario.sql`), applicata su `prova` e `collaudo`, **non** su `public`:
  - `collegamento_microsoft`: chi ha collegato Outlook; il refresh token sta **cifrato nella cassaforte di Supabase (Vault)**, qui solo il suo codice;
  - `accesso_microsoft_in_corso`: il «biglietto» (state + PKCE) tra il clic e il ritorno da Microsoft;
  - `evento_outlook`: copia degli eventi, visibile **solo al proprietario**;
  - funzioni `crm_ms_*` riservate alle funzioni dei server (rifiutano la pagina), `crm_outlook_stato()` e `crm_outlook_eventi(da, a)` per la pagina.
- **Funzioni su Supabase** (da pubblicare dal pannello, «Verify JWT» spento): `ms-collega` (collega, sincronizza, scollega) e `ms-ritorno` (l'URI di ritorno registrato). Permessi chiesti a Microsoft: `openid profile email offline_access User.Read Calendars.Read` (solo lettura del calendario; la posta no).
- **Pagina**: `outlook.js` (solo versione online), voce «Collega Outlook» / «Outlook» nel menu della sigla (per ora solo il superamministratore). Gli eventi compaiono in **Settimana e Mese** accanto alle azioni, come riquadri neutri col bordo tratteggiato; un clic li apre in Outlook sul web. Non sono azioni: niente pannello, conteggi, filtri; non compaiono in Agenda.
- **Sincronizzazione**: all'apertura del CRM (al massimo ogni 5 minuti) e poi ogni 15 minuti a pagina aperta, da 3 mesi fa a 12 mesi avanti. Il giro automatico a CRM chiuso (cron) non c'è ancora: il database non ha `pg_cron`.

**Provato**: funzioni del database su `prova` e `collaudo` (token non leggibile dalla pagina, solo i propri eventi, ore giuste d'inverno, d'estate e al cambio d'ora, scollega che svuota la cassaforte); `verifica_crm_outlook.py` (16 controlli, con un database finto); prove offline e online dell'area Azioni, dei menu e degli accessi.

**Per provarlo col calendario vero (Paolo)**:
1. Supabase → Edge Functions → creare `ms-collega` e `ms-ritorno` incollando `supabase/functions/<nome>/index.ts`, con «Verify JWT» spento.
2. Supabase → Project Settings → Data API → «Exposed schemas»: aggiungere `collaudo` (è lo schema delle prove che ha il tuo account).
3. Aprire il CRM del ramo in locale su `collaudo`, «Collega Outlook» dal menu della sigla, entrare con l'account Microsoft.
Se Microsoft chiede l'approvazione dell'amministratore, serve prima il consenso di Elena per `Calendars.Read` (§2.7).

**Provato col calendario vero il 5/12/2026** (Paolo, schema `collaudo`): funzioni `ms-collega` e `ms-ritorno` pubblicate dal pannello (Verify JWT spento), `collaudo` aggiunto agli schemi esposti dell'API. Primo tentativo fallito per il segreto sbagliato in Supabase (era l'ID del segreto, non il Valore: AADSTS7000215); Paolo ha creato un segreto nuovo («CRM Supabase 2») e messo il Valore in `MS_CLIENT_SECRET`. Poi: collegamento riuscito, 88 eventi copiati (da fine agosto 2026 a fine dicembre 2027, 18 di tutto il giorno, 43 occorrenze di serie), token nella cassaforte. Microsoft ha restituito come concessi anche `Mail.Read`, `Calendars.ReadWrite` e `Contacts.Read`: il consenso amministratore sui permessi del §2.6 risulta dato.

**Ancora da fare**: con l'ok di Paolo, con l'ok di Paolo, migrazione 017 su `public` (dopo `copia_database.py`), commit e unione in `main`; documenti di stato dell'arte (`ARCHITETTURA`, `SCHEMA`, `VERSIONE_ONLINE`, `GUIDA_PROVE`) da riscrivere all'unione.

## 6. Prossimi passi del calendario (Paolo, 5/12/2026) e cosa c'è già nel Calendario unificato

Ordine di Paolo. **Quello che serve per i passi ancora da fare è in `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` (aggiornato il 10/12).** Per ognuno, il materiale da cui partire indicato da `CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md` (la guida scritta dalla chat del Calendario unificato; il codice di quell'app, in `C:\Users\paolo\Desktop\calendario-unificato`, non è ancora stato letto).

| # | Passo | Nel Calendario unificato |
|---|---|---|
| 1 | Distinguere eventi del CRM (azioni) e altri eventi | Livelli accendibili con colore per calendario, testo scuro su colori chiari; proposta: Outlook neutro con il bordo, senza confondersi coi colori di stato delle azioni (guida §3). Oggi: bordo tratteggiato e icona del calendario |
| 2 | Inserire eventi NON CRM dal calendario del CRM | Quattro modi di modifica `full / organizer / notes / none` (guida §4.2), serie solo per occorrenza; con Graph `Calendars.ReadWrite` (già concesso) e `transactionId` contro i doppioni (§4.4) |
| 3 | ~~Agenda dinamica = solo task, niente eventi personali~~ fatto il 6/12 | Pulsante «Agenda task» con il fulmine; selettore «Solo task / Tutti gli impegni» nella barra (di partenza «Solo task»); ~~in Agenda task fermo su «Solo task»~~ dal 6/12 sera in Agenda task il selettore non c'è |
| 4 | Call: link, entrare nella call | `CALL_SERVICES` (23 servizi), `unwrapLinks` (link dentro i Safe Links di Outlook), linguetta con la telecamera, `callButton` in `static/index.html`; con Graph c'è `onlineMeeting.joinUrl` (già copiato in `evento_outlook.link_call`) e la creazione di Teams con `isOnlineMeeting` (§4.5) |
| 5 | Inviti, rifacimento, riepilogo prima di mandare | `reviewEvent`, `recapWhen`, `#recapDlg` (decisione di Paolo del 23/11, §4.3): con Graph ogni modifica a una riunione manda email da sola, quindi riepilogo sempre |
| 6 | Sostituzioni/spostamenti tra Gmail e Outlook | `providers/google.py` (OAuth, Meet), `app.py` `transfer`, `links.py` `reconcile` (copie collegate), `LEGGIMI.md` «Spostare un evento…»; nel CRM serve impostare Outlook come «un fornitore tra altri» (guida §6) |

## 7. Secondo passo costruito: Outlook in scrittura e per tutti (7/12/2026)

Richiesta di Paolo: «fai tutto, fallo per tutti gli utenti… gli eventi, le task che vanno in Outlook sono di default senza notifica». Poi: un evento dall'Agenda task «non bloccarlo, ma avverti».

**Cosa c'è**:
- **Per tutti**: la voce «Collega Outlook» / «Outlook» nel menu della sigla c'è per ogni utente (prima solo il superamministratore).
- **Evento semplice** (non è un'azione): «Aggiungi evento semplice» accanto ad «Aggiungi azione», stessa larghezza, nel pannello azione; il modulo si apre nel pannello al posto di quello dell'azione (Paolo, 7/12: niente finestre sopra). «+ Evento» nella barra dell'area Azioni e «Nuovo evento Outlook» nel menu del tasto destro su un giorno aprono il pannello già sul modulo. Modulo semplice (titolo, tutto il giorno, inizio, fine, luogo, promemoria spento di partenza; dal 8/12, su richiesta di Paolo, niente frase di spiegazione e in cima la spunta «Collega a Deal» con la ricerca del deal: il deal va nel testo dell'evento, «Deal: Titolo (Pipeline)», e «Salva come azione» lo propone); l'evento va nel **calendario principale**, «occupato». Dall'Agenda task si può, con l'avviso che l'Agenda gestisce solo le task.
- **Salva come azione**: clic (dal 8/12 anche tasto destro) su un evento Outlook in Settimana o Mese → menu «Salva come azione» / «Apri in Outlook». Pannello compilato: Meeting, data dell'evento, titolo e luogo, DA FARE se futuro, COMPLETATA se passato (avviso della voce 74), invitati che sono contatti del CRM, deal se quei contatti stanno in un solo deal attivo. L'azione ricorda l'evento (`azione.outlook_evento`): l'evento non compare più due volte. Nessun evento (nemmeno un invito) diventa azione da solo.
- **Calendario «CRM Citiculture»** in Outlook di ogni utente collegato, creato dal CRM (colore verde acqua), da accendere e spegnere in Outlook: le proprie task e quelle dei deal di cui si è responsabili assegnate ad altri (sigla davanti); DA FARE da 90 giorni prima a 400 giorni dopo; COMPLETATE degli ultimi 30 giorni con «✓»; niente Revisioni, ricevute, eliminate; niente azioni nate da un proprio evento (c'è già). Tutte **senza promemoria** e **«libero»**. **Comanda il CRM**: a ogni giro gli eventi cambiati o cancellati in Outlook si riscrivono (confronto con una «firma» in `outlook_task`). Il calendario è del CRM: a ogni giro di controllo un evento che il CRM non conosce (un doppione, o uno aggiunto a mano in Outlook) viene tolto. Un solo giro di scrittura alla volta per persona (migrazione **019**): un giro che arriva mentre un altro scrive non fa nulla, e dalla pagina si riprova dopo 30 secondi. Le chiamate a Microsoft vanno 3 alla volta (Microsoft ne regge al massimo 4 per casella) e, se Microsoft dice di aspettare, si riprova. Si aggiorna 8 secondi dopo ogni salvataggio di azioni (per tutti gli utenti collegati interessati) e a ogni lettura del calendario (all'apertura, ogni 15 minuti, «Aggiorna ora»). «Scollega» toglie anche il calendario.
- **Database**: migrazione **018** (`018_outlook_scrittura.sql`). **Funzioni**: `ms-collega` riscritta (azioni `evento` e `task`; `sincronizza` aggiorna anche le task), `ms-ritorno` con il permesso nuovo. **Prove**: `verifica_crm_outlook.py` (offline) e `strumenti/supabase/prova_outlook_scrittura.py` (online su `prova`).

**Permessi**: le funzioni chiedono `Calendars.ReadWrite` (prima `Calendars.Read`). Sull'app «CRM Citiculture» di Entra il permesso `Calendars.ReadWrite` delegato, con il consenso dell'amministratore, c'era già dal 5/12 (§2). Chi era già collegato deve fare **«Ricollega»** dal menu della sigla: Microsoft rilascia un accesso con il permesso nuovo. Finché non lo fa, «Nuovo evento» e il calendario «CRM Citiculture» rispondono con un errore di permesso; la lettura continua.

**Scelte prese da Claude, da confermare**: deal proposto solo se unico; evento nuovo «occupato» nel calendario principale; finestre delle task: 90 giorni indietro per le DA FARE, 400 avanti; l'aggiornamento dopo un salvataggio parte dalla pagina di chi salva e scrive i calendari di tutti gli interessati (al massimo circa 110 secondi per giro; il resto al giro successivo).

## 8. Mandare la posta dal CRM (11/12/2026, voce 76)

Richiesta di Paolo: «ogni volta che viene fatta un'azione di mail sia possibile all'utente scriverla direttamente dal CRM col suo indirizzo Outlook»; poi «rendiamola intanto capace di inviare». Cosa fa la pagina: `DOCUMENTO_GENERALE_CRM.md` (pannello azione, «La mail»); cosa resta da fare: `LISTA_LAVORI_CRM.md` voce 76.

**Permessi da aggiungere su Entra** (lo fa un amministratore Microsoft 365, circa 2 minuti):
1. https://entra.microsoft.com → **Identità → Applicazioni → Registrazioni app → CRM Citiculture**.
2. **Autorizzazioni API → Aggiungi un'autorizzazione → Microsoft Graph → Autorizzazioni delegate**: cercare e spuntare **`Mail.Send`** e **`Mail.ReadWrite`** → «Aggiungi autorizzazioni».
3. Sempre in Autorizzazioni API: **«Concedi consenso amministratore per Citiculture»** → Sì. Nella colonna «Stato» tutte le righe devono diventare verdi («Concesso per Citiculture»).

**Ordine**: prima i permessi su Entra, poi la pubblicazione di `ms-collega` e `ms-ritorno` (all'accesso chiedono anche la posta: senza il consenso, «Collega» e «Ricollega» si fermerebbero sulla richiesta di approvazione dell'amministratore), poi la pagina. Chi è già collegato fa **«Ricollega»**; finché non lo fa il calendario va come prima e «Invia» risponde «Manca il permesso di mandare la posta: ricollega Outlook».

**Come funziona**: `ms-collega`, azione `mail`, rinnova l'accesso con i soli permessi della posta e chiama `POST /me/sendMail` (copia nella Posta inviata). Microsoft risponde 202 senza il codice del messaggio: per riconoscere poi le risposte servirà la strada bozza → invio (`Mail.ReadWrite`). Un solo tentativo, mai ripetuto da solo. Testo semplice: la firma di Outlook non si aggiunge. In `prova` e `collaudo` la mail va solo al proprio indirizzo.

**Prove con la posta vera**: solo mail a se stessi, con oggetto riconoscibile («Prova CRM – da cancellare»); mai a clienti o colleghi.
