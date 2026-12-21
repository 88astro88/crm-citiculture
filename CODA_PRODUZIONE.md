# Coda di produzione del CRM

Documento aperto il 4/12/2026 su richiesta di Paolo: tutte le cose **decise o da costruire** del CRM, in un solo posto, con lo stato verificato sul codice e sulla lista lavori.

**Due documenti, due chat** (Paolo, 4/12): in uno «ci si fanno le seghe mentali» su cosa il software potrebbe fare e le idee si affinano; quando un'idea è matura passa qui, nel **calendario di produzione**.

| Documento | Ambito | Chi ci lavora |
|---|---|---|
| **`CODA_PRODUZIONE.md`** (questo) | cose da costruire, correggere, decidere per costruirle | la chat di **produzione** |
| **`IPOTESI_SVILUPPO_POSTA_E_CRM.md`** | ipotesi di sviluppo del software: posta, milestone, project management, Vivaio, report… | la chat degli **sviluppi teorici** |

**Regole:**
- Un'ipotesi passa in questa coda solo quando Paolo la decide. Nel documento delle ipotesi si segna «→ in produzione, data»; qui si aggiunge come voce nuova.
- Il dettaglio storico di ogni voce resta in `LISTA_LAVORI_CRM.md`, con lo stesso numero.
- I deal dubbi stanno in `CASI_DUBBI_DEAL.md`, solo nella cartella locale e fuori da git perché contiene nomi di clienti.
- Su MEGA (`00.SKILLMASTER\CITICULTURE\CRM\`) ci sono le copie di questo documento e di quello delle ipotesi, con la data. **Gli originali sono nella cartella del CRM** (`99. SVILUPPO\99 APPLICATIVI\CRM`, copia git).

Stato al **4/12/2026 sera**.

---

## Ordine di lavoro: tipo e priorità

**Tipo:**
- **Correzione**: qualcosa che non va come deve (difetto o dato sbagliato).
- **Miglioramento**: qualcosa che c'è, o è deciso, e va completato o fatto meglio.
- **Possibilità**: qualcosa che si potrebbe fare, da provare o da decidere.

**Priorità:**
- **1** = subito;
- **2** = le prossime;
- **3** = quando c'è tempo.

**Priorità confermate da Paolo il 4/12/2026** («l'importante è che ci sia segnato tutto, poi lo rivediamo mano a mano»). Le voci aggiunte dopo hanno la priorità **proposta** finché Paolo non la conferma; si segna «(proposta)» accanto al numero.

| Pr. | Tipo | Voce | Cosa | Perché questa priorità |
|---|---|---|---|---|
| 1 | Correzione | — | Controllo a mano del sito vero | Dopo le pubblicazioni del 2–4/12 nessuno l'ha guardato. |
| 1 | Correzione | — | Legami mancanti del punto Piacenza (elenco da mostrare a Paolo) | Ci sono azioni che mostrano MANCA FOLLOW-UP per errore. |
| ~~1~~ | ~~Miglioramento~~ | 72 | ~~Outlook: costruire la parte su Supabase mentre si aspetta il consenso di Elena~~ **Fatto il 6/12**: consenso dato, calendario in sola lettura in produzione. Prossimi passi 1–7 in `LISTA_LAVORI_CRM.md` voce 72 e `INTEGRAZIONE_OUTLOOK.md` §6 (il 3 è fatto). | |
| 1 | Miglioramento | — | Copia notturna del database | Oggi la copia si fa a mano, prima delle operazioni grosse. |
| 1 (proposta) | Correzione | 63 | Chiedere a Caterina se tra le 8:30 e le 15 dell'1/12 ha visto «NON SALVATO» | Se sì, ha perso dati da rifare. |
| ~~1 (proposta)~~ | ~~Miglioramento~~ | 72 | ~~Rispondere per scritto alle tre domande di Elena, con l'elenco di chi deve potersi collegare a Outlook~~ **Superato il 6/12**: consenso dato. | |
| 2 | Correzione | T | 16 deal «Non assegnati», poi la regola «Pipeline = Tutte esclude i Non assegnati» | Chiude il lavoro del 4/12. |
| ~~2~~ | ~~Correzione~~ | D | ~~Prova `barra_filtri`, controllo 3c~~ **Risolto il 7/12**: era la prova (finestra troppo alta), non il CRM. | |
| 2 | Correzione | 73.5 | Segnalazione del 3/12 sulla scheda del deal che esce dai margini (riprodurla) | Serve la schermata con lo zoom. |
| 2 | Miglioramento | 64 | Modello accessi, passo 8: riconciliazione e pulizia | Obbligatorio, ma «dopo qualche giorno di uso vero». |
| 2 | Miglioramento | — | «Password dimenticata» e Site URL di Supabase | Servono quando i colleghi usano il CRM da soli. |
| 2 | Miglioramento | 81 | ~~Export in Excel~~ online il 21/12; **API e MCP pronti sul ramo, non pubblicati** (21/12: aspettano l'ok di Paolo e tre decisioni, voce 81); poi **import** (con la voce 33: assegnazione forzata) | Decisioni di Paolo del 21/12 nella voce 81. |
| 2 | Possibilità | 68 | San Luigi e Politecnico | Da decidere: tocca 347 deal. |
| 2 (proposta) | Correzione | — | Casi dubbi sui deal (`CASI_DUBBI_DEAL.md`): 8 deal forse nella pipeline sbagliata, 23 deal senza nessuna informazione | Da rivedere insieme. |
| 2 (proposta) | Correzione | AI | 49 azioni con «data presunta» (40 completate, 9 da fare) | Le date vere le sa chi ha lavorato il deal. |
| 2 (proposta) | Correzione | — | Marco Fontebasso vede 371 deal perché controlla altre persone: è voluto? | Basta un sì o un no. |
| 3 | Miglioramento | 73.5 | Adattività per il telefono | Prima le decisioni su cosa si fa dal telefono. |
| 3 | Miglioramento | 11 | Regole «Avverti / Impedisci» sulle anagrafiche | Da rivedere col modello accessi nuovo. |
| 3 | Miglioramento | 11 | Uso vero di fusi e fasce orarie | Oggi tutti lavorano con l'ora italiana. |
| 3 | Miglioramento | 40 | Categorie delle pipeline nelle Impostazioni | Il permesso c'è già; manca solo dove sta il comando. |
| 3 | Miglioramento | 36 | Eliminare il campo Etichetta | Solo dopo l'ultima importazione da Mokapen. |
| 3 (proposta) | Correzione | 67 | Sedi messe il 4/12 a 66 aziende, prese da conoscenza generale: verificarle | Servono solo se si usano per decidere la pipeline. |
| 3 (proposta) | Miglioramento | 57 | Priorità di Mokapen (Alta / Media / Bassa) non caricata: manca il campo nel database | Da decidere se serve. |
| 3 | Possibilità | — | Domanda di collegamento quando si crea o si modifica un'azione | Sospesa da Paolo il 3/12. |
| 3 | Possibilità | — | «Da gestire»: confermare che basta la catena dell'1/12 | Basta un sì o un no. |
| 3 | Possibilità | 25 | Navigazione fissa (prova, sezione D) | Non prioritaria (Paolo, 4/12). |
| 3 | Possibilità | 38 / 45 | Personalizzazione di filtri e viste | Più avanti. |
| 3 | Possibilità | 21 / 28 | Documentazione unica; eventuale client desktop | Aperte. |

Le schede qui sotto danno lo stato di ogni voce.

---

## A. In attesa di altri

| # | Cosa | Stato | Prossimo passo |
|---|---|---|---|
| 72 | **Integrazione Outlook** (posta e calendario di ogni utente) | App «CRM Citiculture» registrata; i tre segreti sono in Supabase. Al controllo delle 17 del 4/12 su Entra c'era **solo `User.Read`**: permessi e consenso dell'amministratrice (Elena) ancora da fare. | Mandare a Elena le risposte scritte alle sue tre domande (delegato con `offline_access`; ogni utente la propria casella; indirizzo di ritorno) e l'elenco di chi deve potersi collegare. Intanto Claude può costruire tabella e funzioni su Supabase. Guida: `INTEGRAZIONE_OUTLOOK.md`. **4/12 sera**: primo passo (calendario in sola lettura nelle viste Settimana e Mese) costruito sul ramo `outlook-calendario`, ~~da provare col calendario vero di Paolo su `collaudo`~~ (`INTEGRAZIONE_OUTLOOK.md` §5). ~~Al controllo delle 17 del 4/12 … solo `User.Read`~~ **Superato il 6/12**: consenso dell'amministratrice dato; migrazione 017 su `public`, funzioni pubblicate, calendario in sola lettura in produzione (Settimana e Mese, selettore «Solo task / Tutti gli impegni», «Agenda task» solo task). Prossimi passi 1–7: `LISTA_LAVORI_CRM.md` voce 72 e `INTEGRAZIONE_OUTLOOK.md` §6 (il 3 è fatto). **10/12**: pannello «Calendari» costruito sul ramo `outlook-calendario` (migrazione 020 su `prova` e `collaudo`); ~~da fare con l'ok di Paolo: pubblicare `ms-collega`, prova col calendario vero su `collaudo`, 020 su `public`, unione in `main`.~~ **Fatto l'11/12**: `ms-collega` pubblicata (il calendario CRM lo scrive solo `public`), provato su `collaudo`, migrazioni 020 e 021 su `public`, unione in `main` e push; in più nome dell'account rinominabile e «Calendari»/«Filtri» a fisarmonica con cornice. ~~Da decidere: mostrare i calendari condivisi (non serve un nuovo permesso).~~ **Deciso da Paolo il 10/12: no**, restano nascosti (`CONDIVISI = false`); gli bastano gli eventi a cui è invitato, che arrivano nel calendario principale. **Deciso da Paolo il 10/12**: l'azione nata da un evento Outlook segue l'evento quando cambia in Outlook (da costruire; `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` §4). |

## B. Pronte da costruire (già decise)

| # | Cosa | Stato verificato |
|---|---|---|
| 64 | **Modello accessi, passo 8: riconciliazione e pulizia** | Il primo tempo è attivo su `public` dal 2/12. Il passo 8 è obbligatorio e ha il suo elenco nella voce 64: `utente` → `persona`; `crm-accessi` legge `utenza`; via le tabelle `utente_visibilita` e `utente_pipeline`; semplificare il controllo delle pipeline assegnate; togliere `crm_anag_c('elimina')`; prove del modello di prima. Più il tema **«responsabile senza utente»**. |
| — | **Legami mancanti del punto Piacenza del 2/12** | Alcune azioni «superate» non sono collegate alla successiva e mostrano MANCA FOLLOW-UP (per esempio la nota Rajapack del 4/11). Si prepara l'**elenco**, si mostra a Paolo e si scrive solo dopo il suo ok. |
| T | **Regola «Pipeline = Tutte esclude i Non assegnati»** in Agenda e nell'area Deal | 285 deal su 301 sono stati collocati il 4/12, ne restano 16 (in `CASI_DUBBI_DEAL.md`). Oggi «Tutte» li include ancora (`azioni.js`, commento «per ora»). La regola si rimette quando i 16 sono collocati. |
| 33 | **Assegnazione forzata in importazione**: niente azioni senza data né deal senza pipeline | In parte coperta da «Da sistemare». Va messa negli strumenti di importazione: vedi «Import ed export» qui sotto. |
| 11 | **Regole sulle anagrafiche «Avverti / Impedisci»** | Decise il 29/11, mai costruite. Vanno riviste alla luce del modello accessi del 2/12, che ha già messaggi ed eccezioni. |
| 11 | **Uso vero di fusi e fasce orarie** degli utenti | I campi ci sono (`utente.fuso_orario`, `fascia_oraria`) e si scrivono nella finestra delle persone, ma nessuna funzione li usa: le azioni usano l'orologio del computer (`azioni.js`). |
| 40 | **Categorie delle pipeline nell'area admin** | In parte. «Gestisci categorie» la vede solo chi ha il permesso (superadmin o gestione «tutte»), ma sta ancora nella gestione delle pipeline e non nelle Impostazioni. |
| 36 | **Eliminare il campo Etichetta** (`tag`, «Cerca per: Etichetta», raggruppamento in Bacheca) | Si fa dopo l'ultima importazione da Mokapen, perché fino ad allora l'etichetta dice in quale pipeline va il deal. |
| D | ~~**Prova `barra_filtri`, controllo 3c** (Mese, barra e giorni in cima scorrendo)~~ | ~~Fallisce già da prima dell'1/12. Da capire se è la prova o il programma.~~ **Risolto il 7/12**: la prova usa una finestra bassa. |
| 73.5 | **Adattività e mobile** | Capitolo aperto in `ADATTIVITA_E_MOBILE.md`. Al computer la scheda del deal resta nei margini; sul telefono esce. La segnalazione del 3/12 va riprodotta: zoom o scala di Windows? |
| 76 | **Mail dal CRM con il proprio Outlook** | 11/12, in `main`: nuova azione senza tipo; con Email in uscita il pannello si allarga e compare la colonna della mail (A, Cc, Oggetto, Testo, allegati; Programma invio, Salva bozza, Gestisci firme ancora finti). Invio vero costruito sul ramo `claude/project-thread-14t8qo`: da accendere con i permessi su Entra, la pubblicazione di `ms-collega`/`ms-ritorno` e della pagina, poi «Ricollega». Da fare dopo: bozza, invio programmato, firme, allegati, risposte (`LISTA_LAVORI_CRM.md` voce 76). **18/12**: invio vero acceso (consenso di Emerald del 17/12, funzioni ripubblicate, Ricollega e prova di Paolo riusciti); ~~firme~~ fatte (migrazione 023). ~~Bozza, invio programmato (etichetta PROGRAMMATA, poi COMPLETATA da sola), A, Cc e codici della conversazione nell'azione~~ fatti il 18/12 (migrazione 024, `ms-collega` v13). Restano le risposte (punto 6, da decidere). **21/12**: la mail di un collega non si modifica né si elimina (punto 8), fatto e pubblicato (main a210737); migrazione 025 applicata su `prova` e `public` il 21/12. ~~Risposte (punto 6)~~ **fatte il 21/12**: tracciamento della posta di Outlook (collegamento automatico, «Da collegare», «Altre», scarta nel cestino, non tracciati, domini delle aziende), migrazione 026 su `prova` e `public`, `ms-collega` v14. |
| 80 | **Interruttore admin «Mail dal CRM»** | ~~14/12~~ pubblicato il 14/12: accende o spegne per tutti la colonna della mail; interruttore e colonna da spenta solo per il superamministratore. |
| — | **Controllo a mano del sito vero** | Dopo le pubblicazioni del 2–4/12 non è mai stato verificato: modello accessi, CHECK DATE, tessere, Team, pipeline nella scheda, Salva nelle schede, touchpad. |
| — | **Sicurezza e servizio** | Copia notturna del database; Site URL di Supabase; «Password dimenticata» da attivare. *La chiave segreta di Supabase non va revocata: deciso da Paolo il 2/12.* |

## C. Da decidere prima di costruire (Paolo)

| # | Domanda | Note |
|---|---|---|
| 68 | **Deal San Luigi validi anche per il Politecnico** | Tre strade: una pipeline sola con un criterio; una copia del deal («Duplica»); una regola nuova (deal in più pipeline, oppure «vale anche per»). |
| — | **«Da gestire»: azioni completate importate senza follow-up** | Domanda dell'1/12, con tre strade: gestite se dopo c'è un'altra azione; tutte gestite; lasciare così. Nel frattempo la ricarica da Mokapen dell'1/12 ha **collegato in catena** le azioni di ogni deal: ogni completata è gestita dalla successiva, quindi «Manca follow-up» resta solo sull'ultima. Da confermare se basta. |
| — | **Domanda di collegamento quando si crea o si modifica un'azione** (all'ultima, a una dell'elenco, a tutte le precedenti) | Sospesa da Paolo il 3/12 («non sviluppare, aspetta»). Da decidere: domanda obbligatoria, oppure riquadro sempre visibile anche in modifica. |
| — | ~~**Import ed export**~~ | ~~Rimandato il 4/12.~~ **Deciso da Paolo il 21/12** (voce 81): un Excel con Deal, Contatti, Aziende, Azioni; export per tutti su ciò che vedono, «tutto» solo se lo dà il superadmin; l'import usa lo stesso file. |
| 72 | **Outlook**: permessi, contenuto della posta, persone fuori dal CRM, informativa | `INTEGRAZIONE_OUTLOOK.md` §4. |
| 73.5 | **Telefono**: tutto, consultazione più azioni rapide, o sola lettura? App installabile? Tablet? | `ADATTIVITA_E_MOBILE.md` §4. |
| 38 / 45 | **Personalizzazione** per amministratore o utente (filtri, viste preferite) | Più avanti, dopo il resto. |
| 21 / 28 | **Documentazione unica; eventuale client desktop** | Aperte. Il client desktop di posta è nelle ipotesi (Modulo 1). |

## D. Prove (da sperimentare, non prioritarie)

Cose che Paolo vuole **provare** prima di decidere se tenerle. Si fanno su una versione a parte o dietro un interruttore, senza cambiare il CRM di tutti finché non sono decise.

| # | Prova | Cosa si vuole capire | Come |
|---|---|---|---|
| 25 | **Navigazione fissa** (descritta da Paolo il 4/12) | Se i tanti menu a comparsa (tasto destro sulle tessere, sottomenu di Sposta e Stato, tendine, menu della sigla e della rotellina) funzionerebbero meglio come un **menu di navigazione fisso**, sempre visibile. Paolo non è sicuro che sia meglio. | Proposta di Claude, da decidere: un prototipo con una barra o colonna fissa che raccoglie gli stessi comandi del deal o dell'azione selezionati, accanto al CRM di oggi, da confrontare sugli stessi casi (spostare un deal, cambiare stato, registrare un'azione). |

## E. Fatte di recente (per orientarsi; il dettaglio è nella lista lavori)

- **1/12**: ricarica da Mokapen (57), matita su aziende e contatti (59), «A supporto» (60), «Vedi come» (61), azienda e contatti dalla scheda del deal (62), contatori dei codici (63).
- **2–3/12**: modello accessi, primo tempo (64); punto Piacenza; barra «Stato del deal» in modifica; CHECK DATE.
- **4/12**:
  - tessere (65); cartella di lavoro riportata in `99 APPLICATIVI\CRM` (66);
  - 285 deal collocati (67); spostare chiuso o in standby (69); Team a due campi (70); pipeline nella scheda (71);
  - difetti del 3/12 (73): Salva e Invio, descrizione compressa, barre delle colonne, migrazione 016, touchpad.
- **7/12**: azioni completate nel passato (74), segnalazione di Caterina: corretto il rimbalzo dei due avvisi che impediva di salvare una nuova azione passata già completata; «Segna come completata» su un'azione passata tiene la sua data («No, completata oggi» per portarla ad adesso); la data di registrazione resta a parte.
- **7/12**: Outlook in scrittura e per tutti gli utenti (72): «Nuovo evento», «Salva come azione», calendario «CRM Citiculture» con le task (senza promemoria, comanda il CRM). Migrazione 018. Resta da provare col calendario vero dopo «Ricollega».
- **10/12**: pannello azione (72): pulsante aperto ben visibile; evento con «Collega a Deal» e ricerca del deal; ricerca del deal anche nella nuova azione; menu degli eventi Outlook anche col tasto destro. Da confermare con Paolo cosa deve fare il collegamento al deal.
- **11/12**: l'anteprima del deal non sborda più a destra con i nomi lunghi di aziende e contatti (75).
- **11/12**: un deal nuovo con un contatto nuovo non blocca più il salvataggio online con «riferimenti non risolti» (77).
- **11/12**: bollini «senza contatto» e «senza azienda» sulle tessere; un deal senza nessuno dei due sta solo in Prospect (78). I 17 già fuori da Prospect restano dove sono (Paolo); aperto: Perso per i deal vuoti.
- **11/12**: strumento «Deal incompleti» nel menu della sigla (79).

## F. Fuori dal CRM, ma aperte con Microsoft (per non perderle)

- **Connettore Microsoft 365 di Claude**: autorizzato da Elena per Paolo e Alberto. Va scollegato e ricollegato, poi va fatta la prova che chiede lei: cercare un documento su SharePoint e far creare una bozza di email senza inviarla.
- **ChatGPT Business**: l'autorizzazione su Microsoft va avviata dal pannello del workspace e poi approvata da Elena, in una chiamata di circa 15 minuti.

## G. Non qui: nel documento delle ipotesi

Sono materia della chat degli sviluppi teorici finché Paolo non le decide:
- client di posta (Modulo 1) e aggancio della posta al CRM oltre all'integrazione Outlook di base;
- milestone tipizzate e legame azioni-stadi (Modulo 2);
- project management (Modulo 3);
- Vivaio (Modulo 4, voce AL: oggi c'è solo l'icona);
- reportistica;
- richiesta di più privilegi.
