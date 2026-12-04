# Client di posta e CRM — elenco funzioni

Copia del documento scritto con Claude il 3/12/2026. Sono ipotesi di sviluppo, non decisioni: le voci «Da definire» sono ancora aperte. Materiale di supporto (riferimenti, note tecniche): `RIFERIMENTI_E_NOTE_TECNICHE.md`. Il Modulo 4 (Vivaio) si collega a `COLTIVAZIONE.md`.

> **Ambito di questo documento (4/12/2026, decisione di Paolo).** Qui lavora la chat degli **sviluppi teorici**: ipotesi sul software oltre alle sole funzioni del CRM.
> Le cose **decise o da costruire** stanno in **`CODA_PRODUZIONE.md`**, dove lavora la chat di **produzione**.
> Quando Paolo decide un'ipotesi, qui si segna «→ in produzione (data)» e la voce passa nella coda; il resto rimane qui.
> Le copie di entrambi i documenti stanno su MEGA in `00.SKILLMASTER\CITICULTURE\CRM\`; gli originali sono nella cartella del CRM.

Due moduli in un solo documento: un client di posta (desktop + server, senza AI) agganciato al CRM, e il miglioramento del CRM con milestone che muovono la pipeline.

## Modulo 1 — Mail pompata

- Più account (Gmail, Outlook) in un'unica posta
- Archivio proprio e ricerca unica su tutti gli account
- Regole valide su tutti gli account, con anteprima e annullamento
- Coda di invio: finestre orarie, ritmo, annulla o modifica prima dell'invio
- Invio condizionato: il sollecito non parte se è arrivata risposta
- Controlli prima dell'invio: allegato mancante, campi vuoti, destinatari
- Invio a molti, uno per uno, con variabili e stato per destinatario
- Allegati come archivio: vista unica, versioni, salvataggio automatico in cartelle
- PEC con ricevute agganciate al messaggio inviato
- Assenze e rimbalzi riconosciuti, follow-up in pausa
- Dividere e unire thread a mano
- Stati del thread con scadenza di risposta
- Cestino con memoria e registro delle operazioni
- Statistiche sui tempi di risposta
- Note private su messaggi e thread

## Aggancio al CRM

- Conversazione per deal in formato chat, con note e cambi di stadio nella stessa timeline
- Vista progetto: le conversazioni di tutti i deal collegati, con etichetta per deal
- Coda "da smistare" per le email non associate
- Calendario con livelli e filtri: appuntamenti, task, follow-up, date chiave
- Collegamento nei due sensi tra eventi del calendario e deal
- Tracciamento delle comunicazioni: ogni email e appuntamento registrato sul deal, con ultimo contatto e giorni senza risposta
- Chi è in copia: azienda e ruolo dal CRM

## Modulo 2 — Miglioramento CRM

- Milestone tipizzate al posto delle azioni generiche in/out (es. presentazione inviata, call fatta)
- Ogni milestone ha una regola: sposta subito il deal di stadio e crea il task successivo
- Entrata/uscita resta come attributo della milestone
- Milestone registrata con un clic, o proposta dal programma (email con allegato inviata, evento concluso) e confermata da te
- Storico delle milestone per deal, con i tempi tra una e l'altra
- Progetti con più deal, complementari o in concorrenza: il deal vinto guida il progetto
- Task di realizzazione dopo la vendita, con responsabile, scadenza e stato
- Milestone di progetto separate da quelle di vendita
- Da definire: elenco completo delle milestone e stadio che ognuna attiva
- Legame azioni-stadi nei due sensi: alcune azioni fondamentali per condurre un deal (invio di una presentazione, chiacchierata di persona) provocano un avanzamento in pipeline
- Nel verso opposto, alcuni livelli di avanzamento non si spiegano senza certe azioni: lo stadio va collegato all'azione che lo giustifica
- Da definire: se un deal che arriva a uno stadio senza l'azione collegata viene solo segnalato o impedito

### Note sul CRM esistente

- Richiesta di innalzamento dei privilegi: chi ha accesso in lettura, modifica o gestione a un contenuto può chiedere lettura, modifica o gestione
- La richiesta va alla prima persona con privilegi di gestione su quel contenuto. Poiché persone e utenti non coincidono nel modello, risale all'utente che gestisce quella persona
- ~~Aggiunta di un contatto a un deal: i controlli non bastano, è stato possibile creare il contatto senza email; problema sia di campi obbligatori sia di interfaccia~~ → **va bene così** (Paolo, 4/12)
- ~~Da definire: quali campi sono obbligatori quando si aggiunge un contatto a un deal e cosa chiede l'interfaccia in quel momento~~ (superata dalla risposta qui sopra)
- ~~Tile azione: aprendo un'azione con descrizione lunga e andando in modifica, la sezione fissa del tile diventa troppo ampia; serve un limite oltre il quale il testo descrittivo resta compresso di base e si può espandere~~ → **in produzione e fatto il 4/12** (voce 73.4)
- ~~Salvataggio di un contatto: manca il pulsante Salva; Invio va bene come tasto e va standardizzato in tutto il CRM~~ → **fatto il 4/12** (voce 73.2)
- ~~Errore al secondo tentativo di salvataggio: "NON SALVATO: duplicate key value violates unique constraint recapito_principale_ct"~~ → **verificato e corretto il 4/12** (voce 73.1, migrazione 016): non era il doppio clic ma l'ordine delle modifiche quando si cambia il recapito principale
- ~~Da capire: come evitare questo problema di doppio salvataggio~~ (risolto, vedi sopra)
- Adattività: il CRM ha importanti problemi di adattamento alla larghezza; nel pannello del deal il contenuto esce dai margini, compare una barra di scorrimento orizzontale e a sinistra etichette e testi sono tagliati (sezione azioni, descrizione) → **in produzione il 4/12**: capitolo `ADATTIVITA_E_MOBILE.md`, voce 73.5
- Reportistica: al CRM manca una sezione di report, da realizzare e molto dinamica ("superdinamica")
- Da definire: quali report e quali dimensioni di analisi
- ~~Barre di scorrimento laterali di ciascuna colonna della pipeline: graficamente da rivedere, risultano più ingombranti del necessario; soluzione da trovare~~ → **fatto il 4/12** (voce 73.6): un filo sottile che, col mouse sopra, mostra un pallino da trascinare (idea di Paolo)

## Modulo 3 — Project management (bozza)

- Un progetto per ogni deal finanziato (per esempio Piacenza), con più deal collegabili
- Tappe non necessariamente in ordine cronologico: luogo trovato, luogo assegnato, finanziato, forniture ordinate, installato
- Ogni tappa ha un controllo di completamento, che non blocca le altre
- Work package per tappa, con responsabile, scadenza e criterio di completamento
- Ordini e forniture su bacheca (da ordinare, ordinato, in consegna, arrivato, installato), con data prevista contro data necessaria
- Dipendenze e cammino critico come livello leggero
- Barra di completamento: tappe affiancate una dopo l'altra, sempre arrotondate, senza posizioni fisse. Lunghezza totale pari alla percentuale del progetto, ogni tappa proporzionale al proprio completamento. Verde se completa, colore d'allarme se incompleta. A zero: un pallino
- Da definire: colore d'allarme in base alla percentuale o alle scadenze
- Altre viste: elenco progetti, timeline, work package ad albero, vista per persona, calendario, lista di ciò che è in ritardo
- Incrocio con il CRM: copertura del budget dai deal vinti, il controllo "finanziato" si accende da solo

### Logiche (ipotesi)

- Completamento a cascata: articoli e work package alimentano la tappa, le tappe alimentano la barra del progetto
- Controllo di tappa: condizioni sì/no, alcune manuali e altre automatiche (per esempio dal CRM)
- Date: data prevista e data in cui serve, il ritardo segnala cosa slitta senza bloccare
- Dipendenze: avvisi di default, blocchi solo dove c'è un vincolo fisico
- Ordini e forniture: stato, fornitore, data confermata e data necessaria per articolo, la tappa "Forniture ordinate" si completa in base agli articoli confermati
- Responsabilità: un solo responsabile per work package, se è una persona senza utente avvisi e richieste vanno all'utente che la gestisce
- Copertura del budget: i deal vinti riempiono la tappa "Finanziato", quelli in trattativa si vedono a parte

### Filosofie (ipotesi)

- Tappe con check non bloccante (stage-gate)
- Work package con un responsabile
- Kanban per ordini e forniture, con limite di lavori in corso per colonna
- Cammino critico leggero per le date
- Ispirazione da PRINCE2 per il rapporto con il finanziamento: a ogni tappa il progetto ha ancora senso economico?
- Fuori: Scrum e OKR

## Modulo 4 — Vivaio (relazioni non commerciali)

- Binario parallelo alla pipeline, guidato dalla relazione e non dalla vendita: comunicazione neutra o precommerciale
- Per ogni persona o azienda: tipo di relazione, temperatura, cadenza di contatto desiderata, ultimo contatto (dal client di posta), prossimo tocco
- Vista principale "da coltivare": chi ha superato la propria cadenza, in ordine di ritardo
- Tocchi neutri (articolo, invito, auguri, presentazione) registrati come tocchi e non come milestone: non muovono la pipeline e non sporcano le statistiche di vendita
- Passaggio alla pipeline con un clic: nasce il deal e la storia resta; percorso inverso per i deal fermi o persi, che tornano nel vivaio
- Tocchi via posta con i modelli del client e un tetto di frequenza per contatto
- Incrocio con le cadenze naturali: i nostri eventi e le nostre comunicazioni standard fanno da tocchi già pronti, da combinare con quelli personalizzati
- Da definire: come incrociare cadenze naturali (eventi, comunicazioni standard) e cadenze personalizzate
- Riferimenti: CRM personali (Dex, Clay, Monica, folk) per cadenza e promemoria; moves management del non profit (Salesforce, Blackbaud) per il tocco senza richiesta e il calendario di coltivazione; HubSpot per separare stato della relazione e stato del deal

## Prima di implementare

- Definire l'elenco completo delle milestone e lo stadio che ognuna attiva (Modulo 2)
- Decidere la regola del colore di allarme della barra: per percentuale o per scadenze (Modulo 3)
- Decidere come incrociare cadenze naturali e personalizzate nel vivaio (Modulo 4)
