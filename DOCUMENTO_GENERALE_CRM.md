# CRM Citiculture — documento generale di sviluppo e implementazione

Scritto il 29/11/2026, su richiesta di Paolo. Ogni affermazione sul programma è stata controllata sul codice di oggi (`CRM.html`, `crm.js`, `anag.js`, `azioni.js`, `crm.css`, `stile/`). Le parti sul futuro sono indicate come **decisione**, **indicazione** o **proposta**.

**A cosa serve.** È il documento da cui si capisce tutto il progetto in una lettura: con che cosa è fatto, com'è organizzato, come si comporta, dove deve andare. Gli altri documenti approfondiscono un pezzo ciascuno (§11).

**Come è fatto.** 1 il progetto in breve · 2 linguaggi e tecniche · 3 alberatura · 4 come gira oggi · 5 aree e funzioni · 6 interazione: regole comuni · 7 oggetti e funzioni, con automatismi e interattività · 8 automatismi del sistema · 9 implementazione futura: web e client desktop · 10 cose da fare, progetti, passi futuri · 11 dove approfondire.

**Due parole usate in tutto il documento.**
- **Automatismi**: ciò che il programma fa da solo, senza che nessuno lo chieda, come conseguenza di un gesto o del tempo che passa.
- **Interattività**: come risponde lo schermo a ciò che fai. Cosa è cliccabile e cosa no, cosa si apre e cosa si chiude, quali avvisi compaiono, cosa blocca e cosa lascia passare.

---

## 1. Il progetto in breve

- **Che cos'è.** Il CRM interno di Citiculture, pensato per sostituire Mokapen (decisione del 20/11).
- **Com'è oggi.** Una pagina che si apre con doppio clic su `CRM.html`. Nessun server, nessuna installazione, nessun login. I dati di partenza sono i 389 deal del report Mokapen del 28/10/2026; tutto ciò che l'utente cambia resta nel suo browser.
- **Cosa fa.** Quattro aree: **Deal** (Elenco, Pipeline, Bacheca), **Azioni** (Agenda, Settimana, Mese), **Contatti**, **Aziende**. Una quinta, Team, è prevista e non c'è ancora.
- **Cosa manca per usarlo davvero in più persone.** Un posto condiviso per i dati, gli utenti, il registro di chi ha fatto cosa, l'importazione dei dati veri di contatti e aziende (§9, §10).
- **Numeri di oggi.** 396 deal (344 «Non assegnati»), 7 pipeline, 159 azioni, 351 aziende, 357 contatti, 45 prove automatiche.

## 2. Linguaggi e tecniche

Il programma è fatto solo di ciò che un browser capisce da solo. **Nessuna libreria esterna, nessun framework, nessun passo di costruzione**: `CRM.html` carica due fogli di stile e cinque file JavaScript, tutti nella cartella. Non scarica nulla da internet.

| Linguaggio | Dove | Come è usato |
|---|---|---|
| **HTML5** | `CRM.html` (197 righe) | Solo lo scheletro: aree, barre, 14 finestre `<dialog>`. Il contenuto lo scrive il JavaScript. Elementi usati apposta: `<dialog>` per le finestre (aperte in modo non modale, con `show()`), `<details>` per i filtri a caselle, attributi `hidden`, `inert`, `aria-…` per l'accessibilità. |
| **CSS** | `stile/stile-paolo.css` (433 righe), `crm.css` (996) | **Token**: colori, spazi, raggi, dimensioni del testo e tempi sono variabili (`var(--…)`, presenti in circa 680 righe); nelle regole non si scrive mai un valore a mano. **Temi**: quattro (Chiaro, Sabbia, Salvia, Scuro) scelti con `data-theme` sulla pagina. Disposizione con griglie e flex. Tecniche recenti: `color-mix()` per le tinte, `:has()` per reagire allo stato della pagina, `scrollbar-gutter`. Rispetto di `prefers-reduced-motion`. Carattere: Segoe UI, poi quello di sistema. |
| **JavaScript** | `crm.js` (1493), `azioni.js` (1052), `anag.js` (360), `stile/stile-paolo.js` (292) | Tutta la logica. I tre file del CRM sono **funzioni immediate** (IIFE) scritte in stile ES5 (`var`, `function`, `"use strict"`): niente moduli, niente classi, niente variabili globali tranne tre oggetti pubblici (`CRM_API`, `CRM_ANAG`, `CRM_AZ`). `stile-paolo.js` usa JavaScript più recente (`const`, `let`, parametri predefiniti). Lo schermo si costruisce componendo testo HTML e assegnandolo con `innerHTML`, sempre passando i dati da `esc()` per non rompere la pagina. |
| **SVG** | dentro i file JavaScript | Le icone: disegni a tratto, raccolti in `ICONS`, inseriti con `icon(nome)`. Niente immagini, niente emoji. |
| **JSON** | `crm_dati.js`, `localStorage` | I dati importati sono un oggetto JSON assegnato a `window.CRM_DATI`. Le modifiche dell'utente sono salvate come testo JSON in 27 chiavi `crm_…` più `tema`. |
| **Python** | `strumenti/` | Non fa parte del programma: serve a **generare i dati** (`genera_crm.py`, con `csv` e `openpyxl`) e a **provare il programma** (45 prove con Playwright, lanciate da `esegui_prove.py`). |

**Funzioni del browser su cui il programma conta**: `localStorage` (salvataggio), trascinamento HTML5 (`draggable`, `dataTransfer`), `matchMedia` (tema del sistema), `MutationObserver` (livelli delle finestre), `requestAnimationFrame` e `setInterval` (scorrimenti e aggiornamento dell'Agenda ogni minuto), `toLocaleDateString` (date in italiano).

**Scelte di fondo, e perché.**
1. **Pagina statica**: zero attrito, copiabile ovunque, provabile con un browser senza finestra. Il prezzo è che i dati non sono condivisi.
2. **Dati fissi più modifiche sovrapposte**: i dati importati non si toccano mai; ogni modifica è salvata a parte e sovrapposta in lettura. Rende banale l'«Annulla» e il ritorno all'originale.
3. **Un solo ridisegno**: a ogni cambio si ridisegna tutta la vista da uno stato unico. Con qualche centinaio di deal è immediato ed evita incoerenze.
4. **Ciò che si può calcolare non si salva**: esito, scadenza, in ritardo, gestita, fermo si ricavano al momento.
5. **Niente dipendenze**: nulla da aggiornare, nulla che si rompa da fuori.

Regole per chi scrive codice: `ARCHITETTURA.md` §14 e `GUIDA_CRM.md` §13.

## 3. Alberatura del progetto

```
CRM/
├── CRM.html                    la pagina
├── crm.css                     componenti del CRM
├── crm.js                      area Deal                      → window.CRM_API
├── anag.js                     aree Contatti e Aziende        → window.CRM_ANAG
├── azioni.js                   azioni, pannello, area Azioni  → window.CRM_AZ
├── crm_dati.js                 dati importati (generato, non si modifica a mano)
├── CRM_DATI.xlsx               gli stessi dati in 15 fogli, da guardare (generato)
├── stile/
│   ├── stile-paolo.css         token, temi, componenti comuni
│   └── stile-paolo.js          avvisi, finestre, menu, icone, scorciatoie, livelli
│
├── CLAUDE.md                   da dove partire: cosa leggere per ogni lavoro
├── DOCUMENTO_GENERALE_CRM.md   questo documento
├── LISTA_LAVORI_CRM.md         stato dei lavori (unica fonte)
├── ARCHITETTURA.md             file, moduli, funzioni pubbliche, chiavi salvate
├── MODELLO_E_REGOLE.md         dati e regole di comportamento
├── GUIDA_CRM.md                perché è fatto così, errori, idee riusabili
├── AZIONI.md                   azioni: stato e storia delle decisioni
├── GUIDA_PROVE.md              le 45 prove
├── PASSAGGIO_PYTHON_SUPABASE.md   progetto del database e degli utenti
├── SCHEMA.md                   bozza delle tabelle
├── CAMPI_CONTATTI_AZIENDE.md   campi delle anagrafiche
├── NOTE_PASSAGGIO_PYTHON.md    le venti avvertenze di Paolo
├── COLTIVAZIONE.md             appunti rimandati
├── QUESTIONI_APERTE.md         riflessioni dal 20 al 26/11
├── LEGGIMI.md                  cronologia 20–23/11
├── MODIFICHE_25-26_NOV.md      cronologia 25–29/11
├── INVENTARIO_DOCUMENTAZIONE.md   confronto documenti e codice del 29/11
├── PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md   passaggio di consegne del 28/11
│
├── strumenti/
│   ├── genera_crm.py           rigenera crm_dati.js e CRM_DATI.xlsx dal CSV di Mokapen
│   ├── esegui_prove.py         lancia le prove e ne dà l'esito
│   ├── verifica_crm_*.py       le 45 prove
│   ├── chkshim.py              adattatore per le prove più vecchie
│   ├── *.bak                   copie di sicurezza del codice (234)
│   ├── archivio/<data>/        copie complete funzionanti (2026-11-20, -23, -29)
│   ├── doc_prima_*/            documenti prima delle revisioni
│   ├── obsoleti/               prove ritirate
│   └── shot/, verifica/        immagini di lavoro
├── verifica/                   immagini prodotte dalle prove
├── demo/                       prove di stile del 20/11
└── _to_delete/                 file messi da parte, da cancellare
```

Fuori dalla cartella: lo stile di origine (`Desktop\calendario-unificato\stile`) e i report di Mokapen (`07. COMMERCIALE\02 - COMMERCIALE\CHECK CRM - PAOLO`).

**Come i file dipendono l'uno dall'altro.**

```
crm_dati.js ──► crm.js ──► anag.js ──► azioni.js
                  ▲           ▲            │
stile-paolo.js ───┴───────────┴────────────┘   (tutti usano toast, finestre, menu, icone)
```

`crm.js` legge i dati e offre `CRM_API`. `anag.js` usa `CRM_API` e offre `CRM_ANAG`. `azioni.js` usa entrambe e offre `CRM_AZ`, che `crm.js` richiama per disegnare le azioni nella scheda del deal. L'ordine di caricamento in `CRM.html` è quindi obbligato.

## 4. Come gira oggi

1. **Avvio.** `CRM.html` sceglie il tema prima di disegnare. `crm.js` legge `CRM_DATI`, legge dal browser pipeline, spostamenti, campi modificati, deal creati, standby, chiusure, e li sovrappone ai dati. `anag.js` ricava aziende e contatti dai nomi nei deal. `azioni.js` costruisce il registro delle azioni dalle note importate più quelle salvate, e applica le sistemazioni dei dati non ancora fatte in quel browser.
2. **Disegno.** `disegna()` in `crm.js` ridisegna l'area Deal; `disegna2()` in `azioni.js` l'area Azioni; `disegna()` in `anag.js` le anagrafiche.
3. **Modifica.** Ogni gesto cambia i dati in memoria, li salva subito nella chiave giusta, ridisegna e mostra il messaggio con «Annulla».
4. **Chiusura.** Non c'è niente da salvare: è già tutto nel browser. Riaprendo la pagina **dallo stesso percorso e con lo stesso browser** si ritrova tutto; da un altro percorso o un altro browser si riparte dai dati importati.

Dettaglio di funzioni, eventi e chiavi: `ARCHITETTURA.md`.

## 5. Aree e funzioni

La colonna stretta di icone a sinistra sceglie l'area; resta sempre visibile. L'ultima area aperta viene ricordata.

### 5.1 Area Deal

| Funzione | Cosa fa |
|---|---|
| **Elenco** | Tabella dei deal: Deal, Azienda, Contatti, Pipeline, Stato, Nello stato, Responsabile, Scadenza, Aggiornato. Ordinabile da ogni intestazione. «Visualizza per»: due livelli di raggruppamento, gruppi comprimibili. |
| **Pipeline** | Una pipeline alla volta, scelta dal selettore in barra. Una colonna per stato; tessere trascinabili tra le colonne e dentro la colonna. Intestazioni di Prospect, win e fail con colori fissi. |
| **Bacheca** | Colonne per un campo a scelta (Responsabile di partenza; anche Esito, Pipeline, Categoria, Azienda, Contatto, Origine, Etichetta, mese di scadenza, creazione, aggiornamento; mai Stato), con un secondo raggruppamento facoltativo a corsie. Colonne riordinabili. |
| **Filtri** | A caselle: Categoria (dal 29/11), Pipeline, Stato, Responsabile, Esito (di partenza «Aperti»). Uguali in Elenco e Bacheca; con una categoria scelta, Pipeline propone solo le sue pipeline; in Pipeline Categoria e Pipeline lasciano il posto al selettore in barra. «Azzera filtri». |
| **Ricerca** | Una casella, con «Cerca per»: Tutto, Deal, Azienda, Contatto, Etichetta (~~Pipeline~~ tolto il 29/11 su richiesta di Paolo: la pipeline si sceglie dal selettore in barra o dal filtro). In Pipeline e Bacheca porta a sinistra la prima colonna con risultati. |
| **Scheda del deal** | Finestra agganciata alla tessera: pipeline e stato, dati, ultime azioni, descrizione, tendina «Stato del deal». Modificabile con la matita. |
| **Nuovo deal** | Dal pulsante, dal tasto N, dal «+» di una colonna, con doppio clic o tasto destro su una colonna. Precompilato dal punto in cui nasce. |
| **Sposta / Duplica** | Porta il deal in un'altra pipeline, o ne crea una copia là, scegliendo cosa si porta dietro. |
| **Menu del tasto destro sul deal** (29/11) | Su tessera o riga: Apri deal · Sposta in un'altra pipeline › · Duplica in un'altra pipeline › · Stato › (Standby, Vinto, Perso) · Elimina… |
| **Elimina deal** (29/11) | Dal menu del tasto destro: conferma, poi il deal sparisce da tutte le viste con le sue azioni; «Annulla» nel messaggio in basso. |
| **Gestione pipeline** | Dall'ingranaggio: crea, rinomina, riordina, duplica, elimina pipeline; nomi, ordine e tipo degli stati; stato di win e di fail; categoria. |
| **Gestione categorie** | Lista chiusa, fino a 15; rinomina su tutte le pipeline. |
| **«Presente in altri deal»** | Dalla scheda: gli altri deal della stessa azienda o dello stesso contatto. |
| **Navigazione tra colonne** | Tacche, frecce, «Inizio»; oltre 16 colonne una barra compatta. |
| **Barra in basso** | Dice quante modifiche stanno «solo in questo browser»; «Azzera spostamenti». |

### 5.2 Area Azioni

| Funzione | Cosa fa |
|---|---|
| **Agenda** | Due colonne, «Da gestire» e «Gestite», una riga per giorno. È la lista di lavoro. |
| **Settimana** | Sette giorni a fasce orarie, dalle 7 alle 23, con «Senza orario» in alto. |
| **Mese** | Calendario del mese, fino a 4 azioni per giorno. |
| **Barra comune** | Navigazione; filtri Tutte · In scadenza oggi · Scadute · Senza risposta · Senza follow-up, con i conteggi; interruttori «Mostra solo azioni ancora da gestire» e «Mostra anche azioni future». Dal 29/11 i cinque filtri stanno in una **tendina** («Tutte», il nome del filtro o «N filtri», con il conteggio), con i due interruttori sempre al fianco: la barra è su una riga sola, alta 48 px, sempre in cima (anche nel Mese, dove restano in cima anche i giorni della settimana), e «Oggi», tendina e interruttori stanno nello stesso punto in Agenda, Settimana e Mese; il titolo del periodo (Settimana, Mese) sta in fondo a destra. La tendina si chiude con un clic fuori o con Esc; scegliendo un filtro resta aperta. |
| **Ricerca** (29/11) | Una casella con «Cerca per», come nei Deal: Tutto, Deal, Azienda, Contatto, Testo (oggetto e descrizione dell'azione), Categoria, Pipeline. Riparte da «Tutto» a ogni apertura; vale per Agenda, Settimana e Mese; il testo grigio della casella segue la scelta. |
| **Filtri a sinistra** | Dal 29/11 uguali, nello stesso ordine, in Agenda, Settimana e Mese: Assegnata a, Categoria, Pipeline (solo quelle della categoria scelta), Status del deal (solo con una pipeline scelta), Canale, Tipo (solo quelli del canale scelto), Direzione, «Azzera filtri». ~~Esito~~ tolto (decisione di Paolo). Con una categoria scelta i deal «Non assegnati» non compaiono. |
| **Pannello azione** | La finestra dove un'azione si guarda, si modifica, si crea; contiene anche la lista delle altre azioni del deal e la tendina «Stato del deal». Si apre anche dalla scheda del deal. |
| **Registra risposta / Fail** | Finestre per registrare che cosa ha risposto l'altro, o che la trattativa è finita. |
| **Nuovo contatto / Nuova azienda** | Creazione al volo, da dentro un'azione. |
| **Menu del tasto destro sulle azioni** (29/11) | Su tessere di Agenda, Settimana, Mese e righe «Ultime azioni» della scheda deal: Apri azione · Modifica · Stato › · Gestisci › · Crea follow-up / Rispondi · Sposta data › · Apri deal · Elimina azione… (§7.3). Sul vuoto di un giorno: «Questo giorno» › Nuova azione. |

### 5.3 Aree Contatti e Aziende

| Funzione | Cosa fa |
|---|---|
| **Elenco** | Tabella ordinabile con ricerca, «Raggruppa per», filtri (responsabile, origine, i tre voti, caselle come «Senza contatti», «Senza LinkedIn», «Non reinviare»). |
| **Scheda** | Anagrafica, valutazione a tre voti, recapiti, legami con ruolo, deal collegati, note; per il contatto anche LinkedIn per utente e consensi. |
| **Nuovo, Elimina** | Nuovo crea una bozza che diventa scheda vera quando ha un nome. Elimina chiede conferma; i deal restano. |

### 5.4 Comuni a tutte le aree

Tema (quattro, in fondo al menu), menu laterale nascondibile (tasto M; dal 29/11, a menu chiuso, nelle aree Deal e Azioni il pulsante del menu porta un numero con i filtri laterali attivi), messaggi con «Annulla», menu del tasto destro, finestre trascinabili.

### 5.5 Area Team

~~Solo l'icona, inerte, nella colonna delle aree.~~ Dal 29/11 sera è una voce delle **Impostazioni** (solo amministratori), ancora inattiva («in arrivo»).

### 5.6 Area Vivaio (29/11)

Solo l'icona (una piantina con due foglie), inerte, **in cima** alla colonna delle aree, sopra Deal. Sarà il Vivaio (voce AL; `COLTIVAZIONE.md`).

### 5.7 Impostazioni (29/11)

Rotellina **in fondo** alla colonna delle aree. Decisione di Paolo: esiste **per tutti**, ma i contenuti sono **solo degli amministratori**; per gli altri è spenta. Dal 29/11 sera apre un menu con **Utenti**, **Team** (in arrivo) e **Registro** (solo superamministratore). In futuro anche la creazione delle categorie di pipeline (voce 40).

### 5.8 Utenti, cestino e registro (29/11 sera)

**Automatismi.** Al primo avvio il CRM chiede «Chi sei?»; poi mostra a ciascuno solo i deal che può vedere (responsabile o a supporto, creati da lui, responsabili e non assegnati concessi dal superamministratore). Contatti e aziende li vedono tutti; nella scheda i deal degli altri compaiono solo come numero. Ogni azione nuova è firmata; ogni scrittura finisce nel registro; ogni eliminazione (deal, azione, azienda, contatto) finisce nel cestino.

**Interattività.** In fondo alla colonna di sinistra, dall'alto: **Cestino** (per tutti), **sigla** di chi usa il CRM (clic → Cambia password, «Vedi come…» per i superamministratori, Esci), rotellina delle Impostazioni. Dopo l'accesso con la password si parte dalla Pipeline. Il **cestino** (per tutti) si filtra per tipo, stato, periodo, testo e, per gli amministratori, per chi; «Ripristina» rimette l'elemento. **Chi** ha eliminato lo vedono solo gli amministratori, tranne quando è stato il superamministratore («il responsabile del programma»). **Utenti** (Impostazioni): elenco e scheda; il superamministratore crea, modifica e disattiva, e sceglie per ognuno quali deal vede. **Registro** (Impostazioni, solo superamministratore): chi, quando, cosa, prima e dopo, con filtri. Regole complete: `MODELLO_E_REGOLE.md` §11.

### 5.9 Da sistemare (29/11 sera)

**Automatismi.** I deal senza pipeline o senza responsabile e le azioni senza data (o con data presunta) finiscono qui e spariscono agli utenti senza il permesso «Non assegnati»; il loro numero compare sulla rotellina delle Impostazioni (solo superamministratori). **Interattività.** Impostazioni › Da sistemare: tre schede, ricerca, spunte e «seleziona tutti»; Colloca (pipeline e stato), Assegna (responsabile), Dai questa data / Conferma la data presunta, Elimina… con motivo. Ogni operazione si annulla dal messaggio. Clic sul nome apre la scheda del deal.

## 6. Interazione: regole comuni

Valgono in tutto il programma. Le particolarità di ogni oggetto sono nel §7.

### 6.1 Lo sfondo ha tre stati

| Stato | Quando | Come si presenta | Cosa si può fare |
|---|---|---|---|
| **Acceso** | Nessuna finestra aperta | Colori pieni, righe e colonne si evidenziano al passaggio del mouse | Tutto |
| **Spento** | C'è almeno una finestra aperta | Menu e pannello di lavoro con colori smorzati; **niente evidenza al passaggio** su righe, colonne, intestazioni, giorni, filtri; restano evidenziati solo pulsanti e tessere. La colonna delle aree resta com'è | Si può ancora fare clic: su un'altra tessera, su un pulsante, sul vuoto |
| **Inerte** | Si sta scrivendo: modulo di un'azione (nuova o in modifica), scheda del deal in modifica | Come spento | **Nessun clic passa**, nemmeno sulla colonna delle aree. Un clic fuori dal modulo dell'azione equivale a chiederne la chiusura |

Perché: quando scrivi, un clic sbagliato sullo sfondo non deve far perdere ciò che hai scritto né aprire un'altra cosa a metà.

### 6.2 Le finestre

- Sono tutte **non modali**: non bloccano di per sé il resto. Il blocco, quando serve, è lo sfondo inerte.
- Si **trascinano** dall'intestazione, che resta fissa mentre il contenuto scorre.
- **Quale sta davanti**: quella di livello più alto e, a parità, l'ultima aperta. Livelli: scheda del deal, nuovo deal, sposta, pipeline, categorie, scheda anagrafica (base) · pannello azione, «altri deal» · chiusura, risposta, nuovo contatto, nuova azienda · «Attenzione» e conferme (in cima).
- **Solo la finestra davanti è a colori e bordata** nel colore di dettaglio; le altre finestre aperte sono spente.
- **Esc chiude la finestra davanti**, passando dal suo controllo delle modifiche non salvate.
- **Non esiste il clic per portare davanti una finestra che sta sotto** (scartato da Paolo il 28/11: rischio di compilare due moduli insieme e salvarli nell'ordine sbagliato).

### 6.3 I sei modi in cui il programma ti parla

| Tipo | Com'è fatto | Blocca? | Esempi |
|---|---|---|---|
| **Messaggio con «Annulla»** | Fascia in basso, sparisce dopo 6 secondi; pulsante «Annulla», oppure Ctrl+Z | No | «Deal spostato in …», «Azione registrata» |
| **Messaggio di rifiuto** | La stessa fascia, senza «Annulla» | No: la cosa semplicemente non avviene | «Un'azione in entrata non può avere una data futura» |
| **Riquadro dentro la finestra** | Compare nel modulo, con due o tre scelte | Blocca solo il salvataggio o l'uscita; nel modulo dell'azione, se cambi un campo sparisce | Data passata, azione futura già completata, «già COMPLETATA?», modifiche non salvate |
| **Finestra di conferma** | Finestra piccola in cima, Sì / Annulla | Finché non rispondi l'azione non parte; chiuderla vale «Annulla» | «Segna come completata», «Gestisci l'azione» |
| **Finestra «Attenzione»** | Spiega perché il passo è dubbio e chiede un **motivo obbligatorio**; il pulsante di conferma è spento finché non scrivi | Come sopra; chiuderla vale «Rinuncia» | Riaprire un deal chiuso, tornare in Prospect, mettere o togliere lo standby |
| **Conferma distruttiva** | Colore di pericolo, dice cosa succede ai dati collegati e se si può annullare | Come sopra | Eliminare una pipeline (non annullabile), eliminare un contatto o un'azienda |

In più, la **scossa**: la finestra trema quando provi a proseguire e manca qualcosa di obbligatorio.

### 6.4 Modifiche non salvate

Dove c'è un modulo (nuovo deal, scheda del deal in modifica, modulo dell'azione), chiudere con X, Esc o clic fuori quando hai scritto qualcosa fa comparire la scelta **Salva / Scarta / Continua a modificare**. Senza modifiche, la finestra si chiude subito. Nelle schede di contatti e aziende non serve: ogni campo si salva appena lo cambi.

### 6.5 Guardare e modificare

Scheda del deal e azione esistente si aprono **in sola lettura** (occhio). La **matita** passa alla modifica; solo allora compare **Salva**. Nei campi a riga singola **Invio salva**; nella descrizione Invio va a capo e si salva con **Ctrl+Invio**.

### 6.6 Annulla

Ogni modifica mostra il messaggio con «Annulla» per 6 secondi. Ctrl+Z annulla l'ultima modifica anche dopo che il messaggio è sparito, finché non arriva un altro messaggio. Annullare ripristina tutto ciò che quel gesto aveva cambiato, comprese chiusure e variazioni manuali nate insieme. Dopo, non si torna indietro in silenzio: i passi indietro passano dalla finestra «Attenzione» e lasciano traccia.

### 6.7 Mouse

| Gesto | Effetto |
|---|---|
| Clic su una tessera o riga | Apre la scheda (deal, contatto, azienda) o il pannello (azione) |
| Clic su un'altra tessera, con la scheda aperta | La scheda scivola sulla nuova, senza richiudersi |
| Clic nel vuoto | Chiude la scheda del deal (il clic prosegue sul suo bersaglio) |
| Doppio clic sul vuoto di una colonna (Pipeline, Bacheca) | Nuovo deal precompilato |
| Doppio clic su una fascia oraria (Settimana) | Nuova azione a quell'ora |
| Tasto destro su una tessera o riga | Menu dell'oggetto |
| Tasto destro sul vuoto di una colonna | Menu «Nuovo deal» |
| Tasto destro sul vuoto di un giorno o di una fascia oraria (area Azioni, 29/11) | Menu «Questo giorno» con «Nuova azione» per quel giorno (alle 9:00, adesso se è oggi, all'ora della fascia in Settimana) |
| Trascinamento | Cambia stato, ordine, responsabile, giorno, secondo la vista (§7) |
| Passaggio su un badge «in debito» (Agenda) | Il badge si inverte e mostra il gesto che lo risolve |

Il trascinamento è quello del browser: **su schermi a tocco non funziona**. Restano il tasto destro e le finestre.

### 6.7b Schermi stretti (29/11)

Le barre restano su una riga anche su schermi stretti: le misure sono state provate a 1024, 1152, 1280, 1366 e 1500 pixel di larghezza, nei quattro temi, in tutte le aree e viste, con la scheda del deal e il pannello azione aperti, senza nulla che esca dal bordo destro o venga tagliato. Cosa cede quando manca spazio:
- **Area Azioni, barra dei comandi**: le scritte degli interruttori si accorciano («Solo da gestire», «Anche future»); se manca ancora spazio restano solo gli interruttori, con la scritta intera nel suggerimento.
- **Sotto i 1300 px**: sparisce la scritta «Cerca per» (resta il menu) anche nell'area Azioni, come già nei Deal; la casella di ricerca non scende mai sotto 100 px; il selettore della pipeline mostra il nome (110 px); nella vista Pipeline e in Bacheca la ricerca tiene almeno 282 px (con il conteggio dentro) e le tacche restano visibili da 1152 px in su.
- **Sotto i 1100 px**: il conteggio dei risultati accanto alla ricerca non si mostra.

### 6.8 Tastiera

| Tasto | Dove | Effetto |
|---|---|---|
| 1 · 2 · 3 | Deal | Elenco · Pipeline · Bacheca |
| N | Ogni area | Nuovo deal, nuova azione, nuovo contatto o azienda |
| / | Deal | Va alla ricerca |
| M | Ogni area | Apre e chiude il menu laterale (chiuso, il pulsante mostra quanti filtri laterali sono attivi: Deal e Azioni) |
| Esc | Ovunque | Chiude la finestra davanti, o il menu aperto |
| Frecce su e giù, freccia destra e sinistra, Invio | Menu del tasto destro | Scorrono le voci (le spente si saltano), aprono e chiudono i sottomenu, scelgono; la voce scelta ha lo sfondo acceso, senza bordo (29/11) |
| Ctrl+Z | Ovunque | Annulla l'ultima modifica (finché non arriva un altro messaggio); non scatta mentre si scrive |
| Invio | Su una tessera o riga | La apre |
| Invio / Ctrl+Invio | Nei moduli | Salva |
| Frecce, Invio, Esc | Menu del tipo di azione | Scorre, sceglie, chiude |

Le scorciatoie a lettera non scattano mentre si scrive in un campo.

## 7. Oggetti e funzioni

Per ogni oggetto: **che cos'è**, **funzioni** (cosa ci si può fare), **automatismi**, **interattività**. Le regole complete, con le eccezioni, sono in `MODELLO_E_REGOLE.md`: qui c'è ciò che serve per capire come si comporta.

### 7.1 Deal

**Che cos'è.** Una trattativa con un'azienda per uno scopo. Sta in una sola pipeline e in uno stato di quella pipeline. Ha titolo, aziende, contatti, responsabile, persone a supporto, origine, date, descrizione; dal 29/11, facoltativi, **scadenza** (solo data, ex «Data fine») e **obiettivo economico** (€). 389 importati (`DL-…`) più creati e copie (`NUOVO-…`).

**Funzioni.** Creare; aprire la scheda; modificare titolo, responsabile, persone a supporto, origine, data fine, descrizione; cambiare stato; chiudere come vinto o perso; riaprire; mettere e togliere lo standby; spostare o duplicare in un'altra pipeline; vedere gli altri deal della stessa azienda o persona; aggiungere azioni. Non si può cancellare.

**Automatismi.**
- **Esito** (aperto, vinto, perso): non si imposta, è il tipo dello stato.
- **Scadenza**: è la data della prossima azione da fare, ricalcolata a ogni modifica delle azioni.
- **Tempo nello stato**: riparte a ogni cambio di stato; «N g» sulla tessera, rosso da 30 giorni.
- ~~**Fermo**: dopo 14 giorni senza attività e senza azioni da fare compare il badge «Fermo» e, nella scheda, il riquadro con «Fissa un'azione».~~ Superato il 29/11.
- **Etichetta del deal** (29/11): sulla tessera una sola etichetta, in quest'ordine: VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO · etichetta dell'ultima azione (AZIONE FERMA, ATTENDE RISPOSTA, IN RITARDO, MANCA FOLLOW-UP) · niente. Regole complete in `MODELLO_E_REGOLE.md` §7.8. Per DEAL SCADUTO e DEAL FERMO la scheda mostra il riquadro con «Fissa un'azione».
- **Da Prospect ad «Attivati»**: registrando un'azione di contatto su un deal in Prospect, lo stato proposto diventa «Attivati».
- **Chiusura**: chiudendo, il programma ricorda lo stato di prima, per riaprire lì. Un fail salva le cause anche come nota nello storico. Un fail registrato da un'azione chiude il deal.
- **Riapertura**: toglie motivo e cifra della chiusura e lascia una Revisione.
- **Nuovo deal**: riceve un codice, si apre la sua scheda e, se i filtri lo nasconderebbero, i filtri vengono tolti (il messaggio lo dice).
- **Copia**: nasce senza azioni, senza scadenza e senza standby.
- **Pipeline eliminata**: i suoi deal passano in «Non assegnati», con una Revisione.
- **Stato che non esiste più**: il deal viene letto nel primo stato aperto della pipeline.

**Interattività.**
- **Tessera o riga**: clic = scheda; tasto destro = menu (dal 29/11: **Apri deal** (~~Apri scheda~~), Sposta in un'altra pipeline, Duplica in un'altra pipeline, con le pipeline e i loro stati aperti nei sottomenu; **Stato ›** Standby / Vinto / Perso, con gli stessi passaggi della tendina «Stato del deal», voci spente quando non si possono usare e suggerimento a destra («Attuale», «Deal chiuso», «Pipeline senza questo stato», «Chiede il motivo»…); in fondo, dopo un separatore, **Elimina…** in rosso).
- **Eliminazione** (29/11): «Elimina…» apre la finestra «Attenzione» con il nome del deal, la pipeline, quante azioni spariscono con lui e se ha copie (che restano); si conferma con «Sì, elimina il deal» o si rinuncia, senza motivo da scrivere. Dopo, il messaggio in basso ha «Annulla». Se la scheda del deal o il pannello azione erano aperti, si chiudono. Con la scheda aperta la tessera ha il bordino nel colore di dettaglio. In standby: tinta e righe diagonali, motivo al passaggio del mouse.
- **In Pipeline**: si trascina in un'altra colonna (cambia stato) o nella stessa (cambia ordine); una linea mostra dove finirà. Trascinare in win, in fail, fuori da uno stato chiuso o indietro in Prospect fa partire le stesse finestre di ogni altro cambio di stato; se rinunci, la tessera torna dov'era.
- **In Bacheca**: trascinare cambia il responsabile; per gli altri campi compare «non si cambia trascinando».
- **Scheda**: si apre già al suo posto (dal 29/11 resta invisibile per i primi due fotogrammi, mentre si posiziona, poi compare con la sua animazione); agganciata alla tessera con una freccina, la segue se la vista scorre, scivola su un'altra tessera se la clicchi. La chiudono Esc, la X, un clic nel vuoto, il cambio di vista. Non la chiudono: barra degli strumenti, menu laterale, messaggi, menu del tasto destro.
- **Scheda in modifica** (matita): il resto della scheda e lo sfondo diventano inerti; Salva, Invio o Ctrl+Invio; uscendo con modifiche: Salva / Scarta / Continua a modificare. Titolo vuoto: rifiutato, con la scossa.
- **Tendina «Stato del deal»** in fondo alla scheda: Aperto / Standby / Vinto / Perso; le voci non disponibili sono spente (§7.4, §7.5).
- **Nuovo deal**: finestra con il solo titolo obbligatorio; chiudendola dopo aver scritto compare Crea deal / Non creare / Continua a modificare.

### 7.2 Pipeline, stati, categorie

**Che cos'è.** La pipeline è un ambiente di vendita (PIACENZA, SAN LUIGI…) con i suoi stati in ordine. Ogni stato è di tipo aperto, vinto o perso. La categoria (Adozione, Location, Formazione…) raggruppa pipeline simili. «Non assegnati» è la pipeline speciale per i deal senza casa. Dal 29/11 ogni stato aperto da «Attivati» in poi può avere una **durata massima** facoltativa (giorni), impostata in Gestione pipeline.

**Funzioni.** Creare, rinominare, riordinare, duplicare, eliminare una pipeline; aggiungere, rinominare, riordinare, eliminare stati; indicare lo stato di win e quello di fail; assegnare una categoria; gestire le categorie (fino a 15).

**Automatismi.**
- **Stati obbligatori**: Prospect al primo posto e «Attivati» al secondo ci sono sempre; in una pipeline nuova partono Prospect, Attivati, In corso, Vinto, Perso.
- **Un solo win e un solo fail**: aprendo in modifica una pipeline che ne ha di più, quelli in più diventano aperti.
- **Aperti prima dei chiusi**: salvando, gli stati aperti vengono messi prima di win e fail.
- **Rinomina**: il nuovo nome di una pipeline o di uno stato si propaga a deal, ordini, filtri salvati. Rinominare una categoria la cambia in tutte le pipeline che la usano.
- **Eliminare uno stato con deal dentro**: chiede dove spostarli.
- **Eliminare una pipeline**: i deal vanno in «Non assegnati» (stato con lo stesso nome, altrimenti il primo dello stesso tipo).

**Interattività.**
- **Selettore in barra**, solo nella vista Pipeline, con le pipeline raggruppate per categoria e la voce «GESTISCI». Nelle altre viste la pipeline è un filtro a sinistra.
- **Colonna**: «+» nell'intestazione, doppio clic o tasto destro sul vuoto = nuovo deal in quello stato. Intestazioni di Prospect, win e fail in grassetto con colori fissi in tutti i temi.
- **Navigazione**: tacche (una per colonna, accese quelle in vista), frecce tonde, «Inizio», pulsante «Stile» (tacche, frecce, nessuno). Clic sulla prima tacca fuori vista a destra = avanza di una colonna.
- **Finestra di gestione**: tasto destro su una pipeline = Duplica / Elimina. Salvare con dati non validi mostra il motivo (nome doppio, stato senza nome, win o fail mancante…).
- **Eliminare una pipeline**: finestra con intestazione e bordo nel colore di pericolo e la scritta che non si può annullare.
- «Non assegnati» non si rinomina e non si elimina.

### 7.3 Azione

**Che cos'è.** Una cosa fatta o da fare su un deal: un messaggio, una telefonata, un incontro, una nota. Un solo registro per passato e futuro. Ha tipo (15), direzione (in uscita / in entrata, solo per le comunicazioni), data e ora, contatti, assegnatario, descrizione, e uno stato salvato: DA FARE o COMPLETATA. Dal 29/11 può avere un'**attesa massima** facoltativa (giorni): un debito rimasto aperto oltre l'attesa diventa **AZIONE FERMA** (`MODELLO_E_REGOLE.md` §7.4).

**Funzioni.** Creare; guardare; modificare; segnare COMPLETATA o riportare a DA FARE; registrare una risposta o un fail; rispondere a una ricevuta; collegarla alle azioni precedenti che gestisce; spostarla di giorno; eliminare (dal 29/11 con motivo obbligatorio).

**Automatismi.**
- **Alla nascita**: in uscita, DA FARE, data di adesso, assegnata al responsabile del deal, con un contatto già scelto (l'ultimo usato nelle azioni del deal; se non c'è, il primo contatto del deal).
- **Ricevuta**: è sempre COMPLETATA.
- **In ritardo**: una cosa da fare lo diventa da sola dal giorno dopo la scadenza; per tutto il giorno della scadenza è «DA FARE oggi».
- **Programmata**: una cosa da fare con data dopo oggi è considerata già gestita; alla sua data passa da sola in «Da gestire».
- **Gestita, manca follow-up, attende risposta, esito**: mai impostati a mano, si ricavano dai collegamenti tra azioni e dallo stato del deal.
- **Segnando COMPLETATA**: se il giorno non è quello previsto, la data diventa adesso e quella prevista viene ricordata; poi il programma propone subito il follow-up, già collegato.
- **Collegamenti**: nel modulo di una nuova azione, l'ultima uscita senza follow-up (o la ricevuta da cui arrivi) è già spuntata in «Gestisce le azioni precedenti».
- **Eliminando**: spariscono anche le risposte nate da lei; le azioni che gestiva tornano non gestite e nasce la nota «Azione annullata». Dal 29/11 serve un motivo (finestra «Attenzione», dal menu e dal pannello) e nasce una Revisione «Azione eliminata» con il motivo e il testo dell'azione; «Annulla» nel messaggio toglie tutto.
- **Data passata**: segnata per sempre «Inserita retroattivamente».
- **Senza data** (solo importate): prende la data di creazione del deal, con «DATA PRESUNTA».
- **Deal non attivo** (chiuso, in standby, non assegnato): le sue azioni smettono di risultare «manca follow-up» o «attende risposta»; quelle non completate di un deal chiuso spariscono dall'area Azioni.
- **Agenda**: si aggiorna ogni minuto e al cambio di giorno.

**Interattività.**
- **In Agenda**: le tessere non hanno pulsanti. Clic = pannello dell'azione. Trascinare: la riga cambia il giorno, la colonna cambia lo stato; una linea orizzontale o verticale mostra cosa cambierà. Passando sui badge In ritardo, Manca follow-up, Attende risposta compare il gesto che li risolve (Gestisci, Crea follow-up, Rispondi).
- **Trascinare in «Gestite»** un'azione che non lo è: prima un avviso che spiega cosa serve, poi il pannello del follow-up o della risposta; finché non salvi resta dov'era.
- **Trascinare in «Da gestire»** un'azione già gestita: si riapre, con una nota nello storico. Rifiutato per un fail e per i deal non attivi.
- **Spostamenti rifiutati**, con un messaggio: una ricevuta o un'azione completata in un giorno futuro.
- **In Settimana e Mese**: clic = pannello; «+» del giorno e doppio clic su una fascia = nuova azione; «+N altri» allarga la cella.
- **Nella scheda del deal** («Ultime azioni»): clic sulla riga = apre l'azione; interruttore DA FARE / COMPLETATA, esito e matita sono attivi.
- **Pannello azione**: si apre in sola lettura; la matita apre il modulo sotto. Con il modulo in scrittura lo sfondo è inerte. Nella «Lista azioni associate» un clic su una tessera apre quell'azione (se hai modifiche non salvate, il pannello trema e non cambia).
- **Riquadri di avviso nel pannello**, ognuno con il suo pulsante: «In ritardo» (Segna come COMPLETATA), «Senza follow-up» (Fissa follow-up), «Senza risposta» (Crea risposta).
- **Salvataggi che chiedono conferma**: nuova azione già COMPLETATA; data passata. **Salvataggi bloccati** finché non correggi: ricevuta futura, futura già completata, deal o data mancanti, descrizione mancante per una Nota.
- **Segnare COMPLETATA**: finestra «serve uno step successivo, sei sicuro?»; con Annulla non cambia nulla.
- **Ricevuta**: selettore Lascia in sospeso · Follow-up · Fail. **Uscita completata**: esito In attesa · Risposta · Fail; scelta una risposta o un fail, l'esito non si cambia più da lì.
- **Tipo di azione**: menu con le icone, orientate secondo la direzione; frecce, Invio, Esc.
- **Tasto destro su un'azione** (29/11; tessere di Agenda, Settimana, Mese e righe «Ultime azioni» della scheda deal; **non** nella «Lista azioni associate» del pannello). Titolo: tipo · deal, e in alto a destra lo stato dell'azione in maiuscolo, senza colori: COMPLETATA o DA FARE (niente sulle Revisioni; 29/11). Le voci ci sono sempre; quando non si possono usare sono spente, con il motivo a destra.

| Voce | Cosa fa | Spenta quando (motivo a destra) |
|---|---|---|
| Apri azione | Come il clic | mai |
| Modifica | Pannello già in modifica | Revisione («Non modificabile») |
| Stato › DA FARE · COMPLETATA | Come l'interruttore (COMPLETATA chiede il follow-up) | ricevuta («Ricevuta: sempre completata»); Revisione; la voce attuale («Attuale») |
| Gestisci › | Uscita completata: In attesa · Registra risposta · ⛔ Fail. Ricevuta aperta: Lascia in sospeso · Follow-up · ⛔ Fail | uscita DA FARE («Prima segnala COMPLETATA»); tipo senza esito, cioè note, incontri, eventi («Senza esito»); deal chiuso; ricevuta già gestita o deal non attivo («Già gestita», «Deal in standby», «Deal non assegnato»); esito già registrato |
| Crea follow-up (uscite) / Rispondi (ricevute) | Pannello del follow-up o della risposta, già collegato | quando non serve: «Prima segnala COMPLETATA», «Già gestita», deal non attivo |
| Sposta data › Oggi · Domani · Fra una settimana · Scegli data… | Cambia il giorno tenendo l'ora (9:00 se non c'era); «Scegli data…» apre il pannello sulla data; conta come rinvio | ricevuta, azione COMPLETATA («Completata: cambia la data da Modifica»), Revisione; il giorno attuale |
| Apri deal | Scheda del deal | — |
| Elimina azione… (rossa) | Motivo obbligatorio, poi come sopra | Revisione |

  Nota: COMPLETATA su un'azione futura non è spenta, come nell'interruttore: segnandola, la data diventa adesso.

### 7.4 Chiusura (vinto, perso)

**Che cos'è.** I dati che accompagnano un deal chiuso: motivo, cifra per il vinto, data.

**Automatismi.** Il motivo di un fail diventa una nota «Causa del fail». Se il fail nasce da una risposta, il testo della risposta è il motivo. La scheda di un deal chiuso mostra in evidenza motivo, cifra e l'azione che ha generato il fail.

**Interattività.** Qualunque strada porti a win o fail (trascinamento, tendina, azione, tasto destro Stato › Vinto / Perso dal 29/11) apre la stessa finestra: motivo obbligatorio fino a 300 caratteri con contatore, cifra obbligatoria per il vinto (anche 0). Chiudere la finestra = rinuncia, e il deal resta dov'era. Dalla scheda si può correggere il motivo («Modifica»). Vinto e Perso non compaiono nel modulo di una nuova azione.

### 7.5 Standby

**Che cos'è.** Un deal aperto messo in pausa, con un motivo. Non è uno stato: il deal resta nella sua colonna.

**Automatismi.** Mettere e togliere lo standby lascia una Revisione; togliendolo, la nota riporta anche il motivo che aveva. Finché dura, il deal non è fermo e le sue azioni non risultano in debito.

**Interattività.** Si mette e si toglie dalla tendina «Stato del deal» (scheda e pannello azione) e, dal 29/11, dal tasto destro sul deal (Stato › Standby): sempre con la finestra «Attenzione» e il motivo obbligatorio. La voce è spenta sui deal chiusi. Tessere e righe cambiano aspetto; nel titolo del pannello azione compare «STANDBY».

### 7.6 Revisione

(Fino al 28/11 «Variazione manuale», prima ancora «Cambio di rotta»; rinominata il 29/11.)

**Che cos'è.** La traccia, nello storico del deal, di un cambio fatto fuori dal percorso normale: titolo, «da … a …», motivo, data.

**Automatismi.** Nasce solo da sola, quando: si riapre un deal chiuso o gli si cambia esito; si riporta in Prospect un deal già contattato; si cambia pipeline; si mette o toglie lo standby; si elimina o si riapre un'azione che ne gestiva un'altra; si elimina una pipeline. Sparisce solo se annulli subito l'operazione.

**Interattività.** Non si crea, non si apre in modifica, non si elimina. Ha un colore suo e il badge «Revisione» con il suggerimento al passaggio del mouse. Non compare nell'area Azioni.

### 7.7 Contatto e azienda

**Che cos'è.** Le anagrafiche. Nascono dai nomi scritti nei deal; lo stesso nome in due deal è la stessa scheda. Tra azienda e contatto c'è un legame con ruolo.

**Funzioni.** Cercare, filtrare, raggruppare; aprire la scheda e compilarla; dare i tre voti; aggiungere recapiti; modificare i legami; creare; eliminare; aprire i deal collegati. Creazione al volo da un'azione.

**Automatismi.**
- A ogni apertura, i nomi nuovi comparsi nei deal diventano schede.
- I legami si ricavano dai deal con una sola azienda: tutti i suoi contatti sono legati a lei.
- L'origine di partenza è quella più frequente nei suoi deal.
- Il totale della valutazione è il prodotto dei tre voti, e c'è solo con tutti e tre.
- Un contatto creato da un'azione viene aggiunto al deal (e così la sua azienda) e scelto nell'azione.
- Una bozza chiusa senza nome viene scartata.

**Interattività.**
- **Elenco**: clic sulla riga = scheda; clic sull'intestazione = ordina; tasto destro = Apri la scheda / Elimina…
- **Scheda**: finestra trascinabile; **ogni campo si salva appena lo cambi**, senza pulsante Salva. Nei voti, la X toglie il voto. Clic su un deal collegato = apre quel deal.
- **Nome già esistente**: compare un avviso sotto il campo; nella creazione al volo da un'azione il salvataggio è rifiutato.
- **Elimina**: conferma dentro la scheda, poi messaggio con «Annulla». I deal non vengono toccati.
- **Creazione al volo**: dal popup dell'azienda non si creano altri contatti, e un contatto nato per un'azienda nuova non può creare altre aziende.

### 7.8 Utente

**Che cos'è.** Oggi solo un elenco di cinque nomi con sigla, usato per responsabile, persone a supporto e assegnatario. Il programma non sa chi lo sta usando.

**Automatismi e interattività.** Nessuno. L'area Team è un'icona inerte. Fusi orari, preferenze per utente e registro di chi ha fatto cosa arrivano con il database (§9, §10).

## 8. Automatismi del sistema

Non riguardano un oggetto in particolare.

| Quando | Cosa succede da solo |
|---|---|
| Prima apertura in un browser | Il tema segue quello del sistema operativo, finché non ne scegli uno. |
| Prima apertura in un browser | Le sistemazioni dei dati: «Attivati» in ogni pipeline, categorie iniziali, pipeline MILANO, separazione dei deal con più pipeline, sette passaggi sulle azioni. Ognuna gira una volta sola (`ARCHITETTURA.md` §11). |
| A ogni apertura | Si riapre l'ultima area usata, con l'ultima vista e gli ultimi filtri (quelli di Contatti e Aziende no: ripartono vuoti). «Cerca per» riparte da «Tutto». L'area Azioni invece riparte sempre da **Agenda** (dal 29/11). |
| A ogni modifica | Salvataggio immediato nel browser e messaggio con «Annulla». |
| Ricerca o filtro in Pipeline e Bacheca | La prima colonna con risultati va a sinistra. |
| Cambio di vista | La scheda del deal si chiude. |
| Eliminazione di un deal (29/11) | Il deal non si carica più (`crm_eliminati`); le sue azioni restano salvate ma non compaiono in nessuna vista né nei conteggi; i suoi dati non si cancellano. |
| Ogni minuto, e tornando sulla finestra | L'area Azioni si aggiorna; al cambio di giorno si ricalcolano scadenze e ritardi. |
| Un errore del programma | Compare un messaggio a video (e la pagina prova a mandarlo a un server, che oggi non c'è). |

## 9. Implementazione futura: web e client desktop

**Indicazione di Paolo (29/11):** il CRM dovrà funzionare **sul web, usato da un browser**, ed **eventualmente anche attraverso un client desktop**.
Nota: lo schema deciso il 20/11 era diverso nell'ordine (un programma Python avviato da un'icona, che parla con Supabase). Le due cose non si escludono: quel programma è una delle forme possibili del client desktop (§9.4). Resta da confermare che il web venga per primo. Il progetto del database e degli utenti è in `PASSAGGIO_PYTHON_SUPABASE.md`; qui ci sono le note che riguardano il **modo di arrivare all'utente**.

### 9.1 Cosa è già pronto per il web

- Il programma è già una pagina web: HTML, CSS e JavaScript senza dipendenze. Messo su un qualsiasi spazio web, si apre da un indirizzo invece che da un file.
- Tutta l'interfaccia (viste, finestre, trascinamento, temi, scorciatoie) non cambia.
- Le regole stanno in funzioni riconoscibili, e le tre aree parlano tra loro solo attraverso `CRM_API`, `CRM_ANAG`, `CRM_AZ`.

### 9.2 Cosa manca, e perché non basta «metterlo online»

| Problema | Perché conta |
|---|---|
| **I dati sono dentro la pagina** (`crm_dati.js`) | Chiunque abbia l'indirizzo scaricherebbe tutti i deal, le aziende e i nomi. Serve un accesso con login prima di mostrare qualsiasi dato. |
| **Le modifiche stanno nel browser di chi le fa** | Sul web ognuno vedrebbe solo le proprie. Serve un database condiviso. |
| **Nessun utente** | Non si sa chi fa cosa; niente permessi. |
| **I controlli sono solo nella pagina** | Con un database condiviso i vincoli che proteggono i dati vanno ripetuti dal lato del database. |
| **Due persone sullo stesso deal** | Serve una regola per i salvataggi in contemporanea e un modo di vedere le modifiche dell'altro. |
| **Dati personali** | Nomi e recapiti di persone: accesso riservato, dati in Europa, consensi. |
| **Schermi piccoli e a tocco** | La pagina è pensata per uno schermo da computer (le prove la misurano da 1200 a 1500 punti di larghezza) e il trascinamento non funziona al tocco. Da telefono oggi non è usabile. |
| **Browser** | Usa tecniche recenti (`:has()`, `color-mix()`, `inert`, `<dialog>`): servono browser aggiornati. Da provare su quelli che userete. |
| **Dati di oggi** | Ciò che è stato fatto finora in un browser va esportato prima, e l'esportazione non esiste ancora. |

### 9.3 Il passo che rende possibile tutto il resto (proposta)

**Separare nella pagina il «dove stanno i dati» dal resto.** Oggi letture e scritture su `localStorage` sono sparse in testa alle sezioni di `crm.js`, in `azioni.js` (`tutte`, `mod`, `aggiungi`, `salva`) e in `anag.js` (`salva`, `sync`). Raccoglierle dietro poche funzioni (leggi tutto, salva questa modifica) permette di avere **la stessa interfaccia con tre depositi diversi**:
1. il browser, come oggi (resta per le prove e per lavorare senza rete);
2. un servizio sul web, per l'uso in più persone;
3. un programma locale, per il client desktop.

È lavoro sul codice esistente, senza cambiare ciò che l'utente vede, e si può verificare con le 45 prove.

### 9.4 Le strade possibili

**Per il web** (da scegliere):

| Strada | Com'è | A favore | Contro |
|---|---|---|---|
| **A. Pagina + Supabase diretto** | La pagina parla con Supabase dal browser: login, database, permessi riga per riga | Nessun server da mantenere; coerente con il piano gratuito e con Supabase già scelto | Le regole di protezione vanno scritte nel database; meno libertà per importazioni e automazioni |
| **B. Pagina + un nostro servizio + database** | Un programma (per esempio in Python) su un server riceve le richieste della pagina e parla con il database | Regole, importazioni, registro e automazioni in un posto solo | Serve un server sempre acceso: un costo e una cosa in più da curare |

Con la strada A la pagina contiene solo la chiave pubblica del servizio; la protezione sta nel login e nei permessi del database. La chiave che dà tutti i poteri non va mai nella pagina.

**Per il client desktop** (eventuale, il contenitore lo sceglie Paolo: avvertenza 19):

| Forma | Com'è | Cosa aggiunge |
|---|---|---|
| **1. Finestra dedicata sul sito** | Un'icona apre il sito in una finestra senza barre del browser | Un'icona e una finestra propria. Stesso codice, zero lavoro in più. Serve la rete. |
| **2. Programma che contiene la pagina** | Un piccolo programma installato che mostra la stessa pagina | Come sopra, più l'accesso a file e cartelle del computer (per esempio per le importazioni). |
| **3. Programma locale con i suoi dati** | Lo schema del 20/11: programma Python sul computer, che serve la pagina e parla con il database | Può lavorare anche con un database locale. Lavorare senza rete e poi riallineare i dati è la parte difficile: da fare solo se serve davvero. |

### 9.5 Ordine consigliato (proposta)

1. Decidere: web per primo? strada A o B? serve lavorare senza rete?
2. Esportazione dei dati dal browser.
3. Separazione del deposito dei dati nella pagina (§9.3), con le prove verdi.
4. Schema del database e importazione (`PASSAGGIO_PYTHON_SUPABASE.md` §5 e §7).
5. Login e utenti; poi lettura dal database; poi scritture, una parte alla volta.
6. Uso in due, registro, fusi orari.
7. Messa sul web con un indirizzo.
8. Client desktop, nella forma più semplice che basta.
9. Uso da telefono e tocco, se serve: è un lavoro a parte sull'interfaccia.

## 10. Cose da fare, progetti, passi futuri

Fotografia del 29/11. **La fonte resta `LISTA_LAVORI_CRM.md`**: se le due non coincidono, vale quella.

### 10.1 Aperte nella lista lavori

| Voce | Cosa |
|---|---|
| 11 | **Utenti**: ~~registro di chi ha fatto cosa, ruoli, visibilità, cestino~~ fatti offline il 29/11 sera (§5.8); restano le regole Avverti / Impedisci sulle anagrafiche, l'uso vero dei fusi orari e il passaggio a Supabase. Prima: fusi e fasce orarie, registro di chi ha fatto cosa, area Team. |
| 15 | ~~**Punto estetico**~~ chiuso il 29/11: ultima parte, la pulizia degli stili, fatta (`STILI.md`). |
| 21 | **Documentazione**: fatta il 29/11; resta la revisione della distribuzione dei comandi nel pannello azione. |
| 25 | **Navigazione fissa** (da discutere). |
| S | ~~**Prove**~~ chiusa il 29/11: prove vecchie archiviate in `strumenti/obsoleti/` (`LEGGIMI_OBSOLETI.md`). |
| T | **Deal «Non assegnati»**: 344 su 396 da assegnare a una pipeline; poi «Tutte» torna a escluderli. |
| AF | **Filtri uniformi** in tutte le viste. |
| AL | **Sezione Vivaio** (da discutere; forse lo stesso tema della coltivazione). Dal 29/11 c'è l'icona inattiva (§5.6). |
| AN | ~~**Residui nel codice**~~ ripuliti il 29/11. |
| AQ | ~~**Deal eliminati: log e cestino**~~ fatto il 29/11 sera, con motivo obbligatorio (§5.8). (deciso da Paolo il 29/11). Un registro di ogni eliminazione (quale deal, quando, chi quando ci saranno gli utenti) e un cestino da cui vedere e ripristinare i deal eliminati. Oggi c'è solo l'«Annulla» del messaggio e la chiave `crm_eliminati`. Resta da decidere se il motivo è obbligatorio. |

### 10.2 Progetti

1. **Database condiviso, web, client desktop** (§9; `PASSAGGIO_PYTHON_SUPABASE.md`).
2. **Dati veri di contatti e aziende**: export da Mokapen, file di Caterina, LinkedIn; ricerca dei doppioni e unione delle schede (`CAMPI_CONTATTI_AZIENDE.md`).
3. **Dati freschi dei deal** e convivenza con Mokapen finché non si spegne: importazione ripetibile, codici univoci (`SCHEMA.md` §3.6 e §3.7).
4. **Coltivazione / Vivaio**: le aziende che si seguono senza una trattativa (`COLTIVAZIONE.md`).
5. **Automazioni vere** sulle azioni (oggi ci sono solo proposte e tracce): rimandate dopo la gestione delle azioni (25/11).
6. **Integrazioni** (posta elettronica, LinkedIn, chatbot per importare e aggiornare i contatti): previste, non progettate.
7. **Impostazioni e viste salvate per utente**: area Impostazioni per tutti con contenuti solo dell'amministratore (§5.7); un **pannello dove ogni utente salva le sue viste preferite** (segnalato da Paolo il 29/11, voce 45).

### 10.3 Piccole cose note

~~Eliminare un deal creato per errore~~ (fatto il 29/11, dal tasto destro, per tutti i deal); percorsi non lineari tra gli stati; un nome di stato con tipi diversi in pipeline diverse; soglia dei 14 giorni configurabile e filtro «Fermi»; stesso trattamento «sfondo inerte» per le schede di contatti e aziende; `GUIDA_CRM.md` da tenere allineata a ogni giro.

### 10.4 Decisioni che aspettano Paolo

~~motivo obbligatorio per eliminare un deal (AQ)~~ (deciso il 29/11: sì, da fare con log e cestino) · Vivaio (AL) · web per primo, e strada A o B (§9) · se esistono già dati veri in un browser · le altre domande di `PASSAGGIO_PYTHON_SUPABASE.md` §13.

## 11. Dove approfondire

| Per sapere | Documento |
|---|---|
| Cosa leggere per un certo lavoro, cosa non fare mai | `CLAUDE.md` |
| Cosa c'è da fare, oggi | `LISTA_LAVORI_CRM.md` |
| Funzioni, eventi, chiavi salvate, righe del codice | `ARCHITETTURA.md` |
| Tutte le regole, con le eccezioni | `MODELLO_E_REGOLE.md` |
| Perché una cosa è fatta così, errori già pagati, idee da riusare | `GUIDA_CRM.md` |
| La storia delle decisioni sulle azioni | `AZIONI.md` |
| Le idee non urgenti | §12 qui sotto |
| Le prove | `GUIDA_PROVE.md` |
| Database, utenti, migrazione | `PASSAGGIO_PYTHON_SUPABASE.md`, `SCHEMA.md`, `NOTE_PASSAGGIO_PYTHON.md` |
| Campi di contatti e aziende | `CAMPI_CONTATTI_AZIENDE.md` |
| Cronologia | `LEGGIMI.md` (20–23/11), `MODIFICHE_25-26_NOV.md` (25–29/11) |

## 12. Nice to have (sviluppi non urgenti)

Cose decise come utili ma non necessarie: si fanno quando il resto è a posto. Ogni voce dice da dove viene.

### 12.1 Animazioni

| Voce | Com'è oggi | Cosa si vorrebbe | Origine |
|---|---|---|---|
| **Passaggio tra pannelli** | Quando un pannello si chiude e ne compare un altro (per esempio dopo aver salvato una nuova azione) il cambio è secco. | Un'animazione fluida tra il pannello che si chiude e quello che si apre. | Lista lavori, punto R poi voce 15; spostata qui il 29/11 da Paolo. |
| **Scheda del deal che cambia tessera** | Con la scheda aperta, cliccando un'altra tessera la scheda salta di colpo al nuovo posto. Era previsto (20/11) che scivolasse per circa un quinto di secondo: nel codice la scheda viene posizionata due volte, prima senza animazione (in `schedaCorpo`) poi con (in `scheda`), e la prima annulla la seconda. Correzione: una riga. | Lo scivolamento previsto. | Segnalato da Claude il 29/11; Paolo: «lascia così», messo qui il 29/11. |

**Aggiunta 1/12: matita su aziende e contatti.** Accanto a ogni nome di azienda o contatto nella scheda del deal, nel pannello azione e nelle schede di aziende e contatti c'è una piccola matita: apre la scheda di quell'azienda o contatto, già modificabile, davanti alla finestra da cui si parte (anche sopra il pannello azione). Esc la chiude e si torna dove si era. Aprirla non salva nulla; si salva cambiando un campo, come sempre nelle schede di aziende e contatti.

**Aggiunta 1/12: «Vedi come».** Dal menu della sigla il superamministratore sceglie «Vedi come…» e una persona: si apre una **scheda nuova** del browser con in cima una barra arancione a righe, sempre visibile: «VEDI COME Nome (sigla) · sola visualizzazione: qui non si salva nulla» e il pulsante «Chiudi questa scheda»; anche il titolo della scheda comincia con «VEDI COME». Si vede esattamente quello che vede quella persona (lo decide il database). Deal e azioni si aprono in sola lettura; se si prova a cambiare qualcosa (per esempio un campo di un'azienda) il riquadro in basso diventa rosso: «Vedi come: sola visualizzazione · questa modifica NON viene salvata».

**Aggiunta 1/12: azienda e contatti dalla scheda del deal.** Con la matita della scheda, «Azienda» e «Contatti» diventano gestibili. Azienda: una sola; un campo con suggerimenti e «Aggiungi», la × per toglierla. Contatti: più di uno; tre modi per aggiungerli come nel pannello azione («Contatti dell'azienda», «Cerca» mentre si scrive, «+ Nuovo» con nome e cognome; Invio aggiunge, non salva), la × per toglierli. Domande in un riquadro azzurro dentro la scheda: «Stai associando X a questo deal. Vuoi associarlo anche all'azienda Y?» (Sì, associa / No) e, aggiungendo un'azienda a un deal con contatti, «Vuoi associarla a uno o più contatti del deal?» con l'elenco dei contatti e le loro aziende di oggi (Associa i selezionati / Nessuno). Finché c'è una domanda aperta, Salva mostra «Rispondi prima alla domanda su azienda e contatti». Nel «Nuovo deal»: campo Azienda con suggerimenti e una sola azienda; senza azienda o contatto un riquadro chiede conferma; con azienda e contatti non legati chiede l'associazione.

**Aggiunta 4/12: uscire per sbaglio.** Lo scorrimento orizzontale a due dita sul touchpad non porta più fuori dal CRM. Se un altro comando del browser prova a tornare indietro (Alt+←, tasto laterale del mouse), la pagina resta e compare l'avviso «Il CRM resta aperto: per uscire chiudi la scheda del browser». Nella scheda di contatti e aziende c'è il pulsante Salva (anche Invio); nel pannello azione la descrizione lunga parte chiusa con «Mostra tutto»; nella vista Pipeline la barra di ogni colonna è un filo che, col mouse sopra, mostra un pallino da trascinare.
