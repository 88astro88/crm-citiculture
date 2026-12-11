# CRM Citiculture — da dove partire (router)

Questo file dice cosa leggere per ogni lavoro. Leggilo tutto, poi apri **solo** i documenti indicati per il lavoro che devi fare.

**Che cos'è.** Il CRM interno di Citiculture, che sostituisce Mokapen. Dal 30/11/2026 si usa dal web, con i dati in un database Supabase; la pagina parla direttamente con Supabase, senza un programma Python (`VERSIONE_ONLINE.md`). `CRM.html` aperta con doppio clic è la versione offline, usata dalle prove. Aree: Deal, Azioni, Contatti, Aziende.

## 0. Dove si lavora

- **Il programma vive in git**: repository privato `github.com/88astro88/crm-citiculture`, ramo `main`. Tutte le modifiche si fanno con commit. La copia di lavoro è la cartella del CRM (§6); `C:\dev\crm` è superata (4/12).
- **Il CRM si usa dal web**: `https://crm-citiculture.citiculture.workers.dev` (Cloudflare Workers, sotto il cancello Cloudflare Access; poi l'accesso del CRM con Supabase). Come è fatto e come si pubblica: `VERSIONE_ONLINE.md`.
- **Pubblicare = mandare su GitHub**: ogni `git push` su `main` fa ripubblicare il sito da Cloudflare (`strumenti/prepara_sito.py` mette online solo pagina, `.js` e `.css`: i documenti non vanno mai sul sito). Prima di mandare: le prove della parte toccata, offline e online (`GUIDA_PROVE.md` §5 e §6). Commit e pubblicazione solo con l'ok di Paolo.
- **Copie di sicurezza**: le conserva git (ogni commit è una versione); le copie `strumenti/<file>_vNN.bak` non si fanno più (decisione di Paolo, 10/12/2026). Quelle vecchie restano dove sono, fuori da git. Database: migrazioni numerate in `strumenti/supabase/migrazioni/`, prima su `prova`, poi su `public`.

## 1. Tre famiglie di documenti (decisione di Paolo, 4/12/2026)

Elenco completo, chi ci lavora e dove è finito ogni vecchio documento: **`MAPPA_DOCUMENTAZIONE.md`**.

1. **Stato dell'arte** — com'è il sito oggi. Scritti **guardando codice e database**, non riassumendo altri documenti. Niente cose da fare, niente cronaca, niente barrati: quando una cosa cambia si riscrive la frase.
   `DOCUMENTO_GENERALE_CRM.md` · `MODELLO_E_REGOLE.md` · `ARCHITETTURA.md` · `SCHEMA.md` · `VERSIONE_ONLINE.md` · `STILI.md` · `GUIDA_PROVE.md`
2. **Programmatici** — cosa fare, cosa decidere, idee. Le voci fatte si barrano con la data.
   - **`LISTA_LAVORI_CRM.md`**: registro dei lavori (numeri = richieste di Paolo, lettere = punti di Claude, ~~barrato~~ = fatto). **Da leggere sempre prima di toccare qualcosa.**
   - **`CODA_PRODUZIONE.md`**: cosa costruire, correggere o decidere, in che ordine. Chat di **produzione**.
   - **`IPOTESI_SVILUPPO_POSTA_E_CRM.md`** (con `RIFERIMENTI_E_NOTE_TECNICHE.md`): ipotesi di sviluppo. Chat degli **sviluppi teorici**. Un'ipotesi passa nella coda solo quando Paolo la decide.
   - `INTEGRAZIONE_OUTLOOK.md` e `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` (chat dell'integrazione Outlook), `ADATTIVITA_E_MOBILE.md`, `CAMPI_CONTATTI_AZIENDE.md`, `COLTIVAZIONE.md`.
   Copie di coda e ipotesi su MEGA in `00.SKILLMASTER\CITICULTURE\CRM\` (vale l'originale).
3. **Storia** — `storia/` (documenti superati, con le versioni dei documenti di stato fino al 4/12), la cronologia `MODIFICHE_25-26_NOV.md` (dal 25/11 al 4/12; il 2 e 3/12 solo in `git log`), `git log`. Non si prendono come stato attuale.

**Metodo**: `GUIDA_CRM.md` (idee su cui è costruito, errori da non ripetere, come ricostruire, come tenere la documentazione).

## 2. Regole di lavoro di Paolo

- Italiano, conciso, diretto. Rispondere a **ogni parte** di ogni messaggio.
- Quando chiede di fare una cosa, la si fa: niente «cosa ne pensi?». Si chiede solo se la richiesta è ambigua o irreversibile.
- Le **decisioni di prodotto sono sue**: Claude propone alternative, non sceglie al suo posto.
- «**rispondi non agire**» / «**fermo**» = nessuna modifica. «**segna**» = solo scrivere nella lista lavori, non fare.
- Mai impostare sveglie, allarmi o promemoria senza richiesta.
- Nelle liste le voci fatte si barrano (~~…~~); se lo chiede, le barrate in cima.
- Ogni affermazione nei documenti si verifica **sul codice o sul database**, non sul ricordo.
- Nei documenti programmatici e di storia ciò che è superato **si segna** (barrato o riquadro «Superato», con la data), non si cancella. Nei documenti di stato si riscrive.

## 3. Cosa leggere per ogni lavoro

| Se devi… | Leggi |
|---|---|
| Capire il CRM in una lettura: aree, cosa vede e fa chi lo usa | `DOCUMENTO_GENERALE_CRM.md` |
| Sapere come risponde lo schermo (sfondo, finestre, avvisi, mouse, tastiera) e cosa fa da solo | `DOCUMENTO_GENERALE_CRM.md` §4 e §5 |
| Capire com'è fatto il codice (file, moduli, funzioni pubbliche, eventi, chiavi salvate, numeri) | `ARCHITETTURA.md` |
| Capire com'è fatta la versione online, pubblicare, applicare una migrazione, copiare il database | `VERSIONE_ONLINE.md`, poi `ARCHITETTURA.md` §9 (`db.js`) |
| Sapere come deve comportarsi (deal, pipeline, stati, azioni, follow-up, standby, revisione) | `MODELLO_E_REGOLE.md` |
| Modificare l'area Azioni o il pannello azione | `MODELLO_E_REGOLE.md` §7 e §8, poi `ARCHITETTURA.md` §4.6 e §5.2; il perché delle scelte: `storia/AZIONI.md` |
| Modificare viste, filtri, scheda, pipeline dei deal | `DOCUMENTO_GENERALE_CRM.md` §3.1, `MODELLO_E_REGOLE.md` §2–§6, `ARCHITETTURA.md` §4.4 e §5.1; prima, `GUIDA_CRM.md` §3 (errori da non ripetere) |
| Modificare Contatti e Aziende | `MODELLO_E_REGOLE.md` §9 e §11.5, `ARCHITETTURA.md` §4.5; proposta dei campi non ancora fatti: `CAMPI_CONTATTI_AZIENDE.md` |
| Toccare colori, spazi, componenti, temi, adattamento agli schermi | `STILI.md`; cose da fare per tablet e telefono: `ADATTIVITA_E_MOBILE.md` |
| Lanciare, capire o scrivere una prova | `GUIDA_PROVE.md` |
| Lavorare a utenti, accessi, visibilità, registro, cestino, «Da sistemare», «Da controllare» | `MODELLO_E_REGOLE.md` §11, `SCHEMA.md` §3.1 e §5, `ARCHITETTURA.md` (`utenti.js`, `accessi.js`, `dasistemare.js`, `db.js`) |
| Lavorare al database | `SCHEMA.md`, `VERSIONE_ONLINE.md` §4, le migrazioni in `strumenti/supabase/migrazioni/` |
| Importare o aggiornare i dati da Mokapen | `VERSIONE_ONLINE.md` §4 (`ricarica_mokapen.py`), `ARCHITETTURA.md` §2 (`strumenti/genera_crm.py` per la versione offline) |
| Ragionare sulla coltivazione delle aziende (o sul Vivaio) | `IPOTESI_SVILUPPO_POSTA_E_CRM.md` Modulo 4, `COLTIVAZIONE.md` |
| Collegare il CRM a Outlook e al calendario Microsoft (voce 72) | `INTEGRAZIONE_OUTLOOK.md`; per i prossimi passi del calendario `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` |
| Sapere cosa c'è da fare o da decidere | `CODA_PRODUZIONE.md`, poi `LISTA_LAVORI_CRM.md` per il dettaglio di una voce |
| Sapere quando e perché una cosa è cambiata | `git log`, `MODIFICHE_25-26_NOV.md`, `storia/` |
| Deal dubbi: in più pipeline, sede sconosciuta, senza informazioni (si rivedono con Paolo, non si toccano) | `CASI_DUBBI_DEAL.md` (solo in questa cartella, fuori da git: contiene nomi di clienti e persone) |
| Ricostruire il programma o copiarne le idee | `GUIDA_CRM.md` §2 e §4 |
| Aggiornare la documentazione | `GUIDA_CRM.md` §5 e `MAPPA_DOCUMENTAZIONE.md` |
| Cercare un documento con il nome di prima | `MAPPA_DOCUMENTAZIONE.md` §1 |

## 4. Cosa non fare mai

1. **Non modificare `crm_dati.js` a mano** né i dati importati: si rigenerano con `strumenti/genera_crm.py`.
2. **Non cambiare una regola di prodotto** decisa da Paolo senza chiederglielo (`MODELLO_E_REGOLE.md`).
3. **Non toccare il codice senza `node --check` e prove dopo**; la copia di sicurezza è il commit (§0), niente più `.bak`. `node` non è installato sul PC «omen»: si usa il `node.exe` dentro Playwright (`GUIDA_PROVE.md` §2).
4. **Non modificare le sistemazioni dei dati già esistenti** (`crm_azdata_v1…v7` e le altre): se ne aggiunge una nuova in coda (`ARCHITETTURA.md` §8). **Non rinominare le chiavi salvate nel browser.**
5. **Non cancellare file**: quelli da eliminare si spostano in `_to_delete/` e lo si dice a Paolo.
6. **Non lanciare le prove in background, né più di 4 esecutori insieme, né usare `pkill -f esegui_prove`** (`GUIDA_PROVE.md`).
7. **Non scrivere password o chiavi** in chat, nei documenti o nella pagina.
8. **Non sovrascrivere `stile/`** con la versione del Calendario unificato senza confrontarle: qui ha delle aggiunte.
9. **Non mettere cose da fare o cronaca nei documenti di stato dell'arte**: vanno nei programmatici e nella cronologia.
10. Durante un lavoro di sola documentazione il codice non si tocca: un errore trovato si segnala e si chiede.

## 5. Dopo ogni modifica al programma

1. `node --check` sui file toccati, poi le prove della parte toccata (`GUIDA_PROVE.md` §5); a fine sessione tutte (58 prove offline `strumenti/verifica_crm_*.py`, più le prove online di `strumenti/supabase/`).
2. Aggiornare `LISTA_LAVORI_CRM.md` e `CODA_PRODUZIONE.md` (barrare, aggiungere).
3. Riscrivere nel documento di stato della parte toccata le frasi che non sono più vere (`GUIDA_CRM.md` §5 dice quale documento per quale cambiamento).
4. Aggiungere una riga datata alla cronologia (`MODIFICHE_25-26_NOV.md`, o un nuovo file di modifiche per il periodo).

## 6. Dove sta la cartella

**Dal 4/12/2026 la cartella del CRM è la copia di lavoro git** del repository GitHub `88astro88/crm-citiculture` (ramo `main`): si lavora lì, si fa commit e push da lì (il push ripubblica il sito). Il materiale fuori da git (vecchie copie `.bak`, copie del database in `strumenti/supabase/import/`, `strumenti/archivio/`) sta comunque lì dentro.

Percorso: `Citiculture ROOT - CITICULTURE\99. SVILUPPO\99 APPLICATIVI\CRM` (sul PC «omen»: sotto `C:\Users\paolo\Citiculture\`). Da `device_bash`: `$HOME/mnt/CRM` se è collegata la sola cartella CRM, `$HOME/mnt/Citiculture ROOT - CITICULTURE/99. SVILUPPO/99 APPLICATIVI/CRM` se è collegata la radice. Lo stile di origine sta in `Desktop\calendario-unificato\stile`; i report Mokapen in `07. COMMERCIALE\02 - COMMERCIALE\CHECK CRM - PAOLO`.
