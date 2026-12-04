# CRM Citiculture — da dove partire (router)

Questo file dice cosa leggere per ogni lavoro. Leggilo tutto, poi apri **solo** i documenti indicati per il lavoro che devi fare.

**Che cos'è.** Il CRM interno di Citiculture, destinato a sostituire Mokapen. Oggi è una pagina statica (`CRM.html`, doppio clic) con i dati importati in `crm_dati.js` e tutte le modifiche salvate nel browser. Aree: Deal, Azioni, Contatti, Aziende. Il passaggio a Python + Supabase è progettato, non costruito.

## 0. Dove si lavora (dal 30/11/2026, decisione di Paolo)

- **Il programma vive in git**: repository privato `github.com/88astro88/crm-citiculture`, ramo `main`. Tutte le modifiche si fanno con commit. ~~La copia di lavoro è `C:\dev\crm`; la cartella su OneDrive (`99. SVILUPPO\99 APPLICATIVI\CRM`) non si modifica più~~ (superato il 4/12, decisione di Paolo): **la copia di lavoro è questa cartella** (`99. SVILUPPO\99 APPLICATIVI\CRM`), vedi §6; `C:\dev\crm` è superata.
- **Il CRM si usa dal web**: `https://crm-citiculture.citiculture.workers.dev` (Cloudflare Workers, sotto il cancello Cloudflare Access: codice via email agli indirizzi `@citiculture.com`; poi l'accesso del CRM con Supabase).
- **Pubblicare = mandare su GitHub**: ogni `git push` su `main` fa ripubblicare il sito da Cloudflare (`python3 strumenti/prepara_sito.py` prepara `sito/` con i soli file della versione online; `wrangler.jsonc`). Prima di mandare: le prove della parte toccata, offline e online (`GUIDA_PROVE.md` §6, §10).
- **Con git le copie `strumenti/<file>_vNN.bak` non servono più** (§4.3): la copia di sicurezza è la storia di git. Database: migrazioni numerate in `strumenti/supabase/migrazioni/`, prima su `prova`, poi su `public`.

## 1. Da leggere sempre, prima di toccare qualcosa

1. **`LISTA_LAVORI_CRM.md`**: lo stato dei lavori. È l'unico posto dove le cose da fare e i numeri sono aggiornati. Numeri = richieste di Paolo, lettere = punti di Claude, ~~barrato~~ = fatto.
   **Dal 4/12 ci sono due documenti di sintesi, uno per chat** (decisione di Paolo):
   - **`CODA_PRODUZIONE.md`**: cosa costruire, correggere o decidere per costruirlo. Lo usa la chat di **produzione**.
   - **`IPOTESI_SVILUPPO_POSTA_E_CRM.md`**: ipotesi di sviluppo del software (posta, milestone, project management, Vivaio…). Lo usa la chat degli **sviluppi teorici**.

   Un'ipotesi passa nella coda solo quando Paolo la decide. Le copie di entrambi stanno su MEGA in `00.SKILLMASTER\CITICULTURE\CRM\`.
2. **Le regole di lavoro** qui sotto (§2) e **le cose da non fare mai** (§4).

## 2. Regole di lavoro di Paolo

- Italiano, conciso, diretto. Rispondere a **ogni parte** di ogni messaggio.
- Quando chiede di fare una cosa, la si fa: niente «cosa ne pensi?». Si chiede solo se la richiesta è ambigua o irreversibile.
- Le **decisioni di prodotto sono sue**: Claude propone alternative, non sceglie al suo posto.
- «**rispondi non agire**» / «**fermo**» = nessuna modifica. «**segna**» = solo scrivere nella lista lavori, non fare.
- Mai impostare sveglie, allarmi o promemoria senza richiesta.
- Nelle liste le voci fatte si barrano (~~…~~); se lo chiede, le barrate in cima.
- Ogni affermazione nei documenti si verifica **sul codice**, non sul ricordo.
- Ciò che è superato **si segna** (barrato o riquadro «Superato», con la data), non si cancella.

## 3. Cosa leggere per ogni lavoro

| Se devi… | Leggi |
|---|---|
| Capire tutto il progetto in una lettura: linguaggi, alberatura, aree, oggetti con **automatismi** e **interattività**, web e client desktop, cose da fare | `DOCUMENTO_GENERALE_CRM.md` |
| Sapere come risponde lo schermo (sfondo acceso, spento, inerte; finestre; avvisi; mouse e tastiera) | `DOCUMENTO_GENERALE_CRM.md` §6 e §7 |
| Capire com'è fatto il programma (file, moduli, funzioni pubbliche, eventi, dati salvati) | `ARCHITETTURA.md` |
| Sapere come deve comportarsi (deal, pipeline, stati, azioni, follow-up, standby, revisioni) | `MODELLO_E_REGOLE.md` |
| Modificare l'area Azioni o il pannello azione | `MODELLO_E_REGOLE.md` §7 e §8, poi `ARCHITETTURA.md` §7; per il perché di una scelta, `AZIONI.md` |
| Modificare viste, filtri, scheda, pipeline dei deal | `GUIDA_CRM.md` (§4–§10 e §13, errori da non ripetere), poi `ARCHITETTURA.md` §5 |
| Modificare Contatti e Aziende | `GUIDA_CRM.md` §16, `CAMPI_CONTATTI_AZIENDE.md`, `ARCHITETTURA.md` §6 |
| Toccare colori, spazi, componenti, temi | **`STILI.md`**: quale foglio gestisce cosa (`stile/stile-paolo.css` base e temi · `crm-colori.css` colori con un significato · `crm.css` componenti), mappa di `crm.css`, verifica di una pulizia |
| Lanciare, capire o scrivere una prova | `GUIDA_PROVE.md` |
| Lavorare agli utenti, all'accesso con password, alla visibilità, al registro, al cestino, all'area «Da sistemare» (oggi, offline) | `MODELLO_E_REGOLE.md` §11, `ARCHITETTURA.md` (`utenti.js`, `CRM_UT`; `dasistemare.js`, `CRM_DS`) |
| **Nuovo modello di accessi** (utenti e persone separati, profili come posizione di partenza, ruoli responsabile / collaboratore / a supporto, corridoio, eccezioni e veto), deciso l'1/12 sera e **da implementare** | `MODELLO_E_REGOLE.md` §11.18, poi `LISTA_LAVORI_CRM.md` voce 64 (piano di implementazione, punti aperti, diario delle decisioni) |
| Lavorare al database, a Python, a Supabase, agli utenti, al registro | `PASSAGGIO_PYTHON_SUPABASE.md`, `NOTE_PASSAGGIO_PYTHON.md`, `SCHEMA.md` |
| Importare o aggiornare i dati da Mokapen | `ARCHITETTURA.md` §2 (`strumenti/genera_crm.py`), `SCHEMA.md` §2 e §3.7, `QUESTIONI_APERTE.md` |
| Ragionare sulla coltivazione delle aziende (o sul Vivaio) | `COLTIVAZIONE.md` |
| Sapere quando e perché una cosa è cambiata | `MODIFICHE_25-26_NOV.md` (25–28/11), `LEGGIMI.md` (20–23/11), `AZIONI.md` (storia delle azioni) |
| Vedere cosa non è ancora deciso | `LISTA_LAVORI_CRM.md`; riflessioni più vecchie in `QUESTIONI_APERTE.md` |
| Deal dubbi: in più pipeline, sede sconosciuta, senza informazioni (dal 4/12; si rivedono con Paolo, non si toccano) | `CASI_DUBBI_DEAL.md` (solo in questa cartella, fuori da git: contiene nomi di clienti e persone) |
| Ricostruire il programma o copiarne le idee | `GUIDA_CRM.md` §15 e §18 |
| Aggiornare la documentazione | `GUIDA_CRM.md` §19; l'ultima revisione completa è in `INVENTARIO_DOCUMENTAZIONE.md` (29/11) |

Documenti di storia, da non prendere come stato attuale: `LEGGIMI.md`, `MODIFICHE_25-26_NOV.md`, le sezioni datate di `AZIONI.md`, `QUESTIONI_APERTE.md`, `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md`, `INVENTARIO_DOCUMENTAZIONE.md`.

## 4. Cosa non fare mai

1. **Non modificare `crm_dati.js` a mano** né i dati importati: si rigenerano con `strumenti/genera_crm.py`.
2. **Non cambiare una regola di prodotto** decisa da Paolo senza chiederglielo (`MODELLO_E_REGOLE.md`, `GUIDA_CRM.md` §7.4 e §7.5).
3. **Non toccare il codice senza copia di sicurezza** (`strumenti/<file>_vNN.bak`, numero progressivo) e senza `node --check` e prove dopo.
4. **Non modificare le sistemazioni dei dati già esistenti** (`crm_azdata_v1…v7` e le altre): se ne aggiunge una nuova in coda (`ARCHITETTURA.md` §11). **Non rinominare le chiavi salvate nel browser.**
5. **Non cancellare file**: quelli da eliminare si spostano in `_to_delete/` e lo si dice a Paolo.
6. **Non lanciare le prove in background, né più di 4 esecutori insieme, né usare `pkill -f esegui_prove`** (`GUIDA_PROVE.md`).
7. **Non scrivere password o chiavi** in chat, nei documenti o nella pagina.
8. **Non sovrascrivere `stile/`** con la versione del Calendario unificato senza confrontarle: qui ha delle aggiunte.
9. **`SCHEMA.md`** si aggiorna solo con aggiunte datate, o riscrivendolo quando Paolo lo chiede.
10. Durante un lavoro di sola documentazione il codice non si tocca: un errore trovato si segnala e si chiede.

## 5. Dopo ogni modifica al programma

1. `node --check` sui file toccati, poi le prove della parte toccata (`GUIDA_PROVE.md` §6); a fine sessione tutte e 45.
2. Aggiornare `LISTA_LAVORI_CRM.md` (barrare, aggiungere).
3. Aggiornare il documento che descrive la parte toccata: `MODELLO_E_REGOLE.md` se cambia una regola; `DOCUMENTO_GENERALE_CRM.md` §6–§8 se cambia un automatismo o il modo in cui lo schermo risponde; `ARCHITETTURA.md` se cambia un file, una funzione pubblica, un evento, una chiave salvata, una sistemazione dei dati; `GUIDA_PROVE.md` se cambia una prova.
4. Aggiungere una riga datata alla cronologia (`MODIFICHE_25-26_NOV.md`, o un nuovo file di modifiche per il periodo).
5. Per una sessione importante: copia completa in `strumenti/archivio/<data>/`.

## 6. Dove sta la cartella

**Dal 4/12/2026 questa cartella è la copia di lavoro git** del repository GitHub `88astro88/crm-citiculture` (ramo `main`): si lavora qui, si fa commit e push da qui (il push ripubblica il sito). `C:\dev\crm` è superata. Il materiale fuori da git (copie `.bak`, copie del database in `strumenti/supabase/import/`) sta comunque qui dentro.

Ramo: `Citiculture ROOT - CITICULTURE\99. SVILUPPO\99 APPLICATIVI\CRM` (sul PC «omen»: sotto `C:\Users\paolo\Citiculture\`). Da `device_bash`: `$HOME/mnt/CRM` se è collegata la sola cartella CRM, `$HOME/mnt/Citiculture ROOT - CITICULTURE/99. SVILUPPO/99 APPLICATIVI/CRM` se è collegata la radice. Lo stile di origine sta in `Desktop\calendario-unificato\stile`; i report Mokapen in `07. COMMERCIALE\02 - COMMERCIALE\CHECK CRM - PAOLO`.
