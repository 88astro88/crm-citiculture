# CRM Citiculture — la versione online: come è fatta e come si pubblica

> **Stato dell'arte** — descrive la versione online com'è l'11/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–021), scritto leggendo i file (`wrangler.jsonc`, `strumenti/prepara_sito.py`, `config.js`, `db.js`, `strumenti/supabase/`, `supabase/functions/`) e il database. Non contiene cose da fare (`CODA_PRODUZIONE.md`) né storia (`storia/`, in particolare `storia/PASSAGGIO_CONSEGNE_SUPABASE.md` e `storia/PASSAGGIO_PYTHON_SUPABASE.md`).

Qui c'è il **quadro**; il dettaglio tecnico di `db.js` (come i dati del database diventano quelli della pagina, scritture, conflitti) resta in `ARCHITETTURA.md` §9; le tabelle in `SCHEMA.md` e nelle migrazioni; le regole di accesso in `MODELLO_E_REGOLE.md` §11.
Niente password, chiavi o stringhe di collegamento in questo documento.
## 1. In breve

- Dal **30/11/2026** il CRM si usa dal web: `https://crm-citiculture.citiculture.workers.dev`.
- La pagina è la stessa di sempre (`CRM.html` con i suoi file `.js` e `.css`), ma al posto dei dati importati (`crm_dati.js`) e del salvataggio nel browser legge e scrive su un database **Supabase**, tramite `config.js` e `db.js`.
- **Non c'è un programma Python sul server**: la pagina parla direttamente con Supabase (decisione del 30/11). Il progetto con Flask e `store.py` descritto in `storia/PASSAGGIO_PYTHON_SUPABASE.md` non è mai stato costruito.
- Python serve solo **sul PC**, per gli strumenti: migrazioni, copie, ricariche, prove (`strumenti/supabase/`).
- `CRM.html` aperta con doppio clic resta la **versione offline** (dati di `crm_dati.js` e del browser): oggi serve per le prove automatiche e come riferimento, non per lavorare.

## 2. I pezzi

| Pezzo | Cosa fa | Dove si configura |
|---|---|---|
| **GitHub** | Repository privato `88astro88/crm-citiculture`, ramo `main`: codice e documenti | — |
| **Cloudflare Workers** | Pubblica i file statici della cartella `sito/` | `wrangler.jsonc` (cartella `./sito`); su Cloudflare: comando di build `python3 strumenti/prepara_sito.py`, pubblicazione `npx wrangler deploy` |
| **Cloudflare Access** | Cancello prima della pagina: codice via email (One-time PIN) agli indirizzi `@citiculture.com`; indirizzi esterni da aggiungere a mano nella regola | Pannello Cloudflare Zero Trust (piano Free) |
| **Supabase Auth** | Accesso al CRM con email e password, dopo il cancello | Pannello Supabase; gli accessi li crea il superamministratore dal CRM (§5) |
| **Supabase database** | Tutti i dati; regole riga per riga (chi vede e chi modifica cosa) | Migrazioni numerate in `strumenti/supabase/migrazioni/` (§4) |
| **Edge Function `crm-accessi`** | Crea un accesso o imposta la password (solo per il superamministratore) | `supabase/functions/crm-accessi/index.ts`; nel pannello «Verify JWT» spento |
| **Edge Functions `ms-collega` e `ms-ritorno`** | Calendario Outlook: `ms-collega` prepara l'accesso a Microsoft, legge l'elenco dei calendari e rilegge quelli accesi nel pannello «Calendari» (senza la 020 solo il principale), crea un evento («Nuovo evento», con «Deal: …» nel testo se collegato a un deal), scrive il calendario «CRM Citiculture» di ogni utente collegato (azione `task`, anche dopo ogni giro di lettura; solo per lo schema `public`: `prova` e `collaudo` leggono e basta, perché il calendario in Outlook è uno solo), scollega; `ms-ritorno` è l'indirizzo di ritorno registrato nell'app Microsoft, salva il collegamento. Permessi chiesti: `Calendars.ReadWrite` (più accesso e `offline_access`); chi si era collegato con `Calendars.Read` deve fare «Ricollega» | `supabase/functions/ms-collega/index.ts`, `ms-ritorno/index.ts`; pubblicate dal pannello (editor), «Verify JWT» spento; segreti `MS_CLIENT_ID`, `MS_TENANT_ID`, `MS_CLIENT_SECRET` in Edge Functions → Secrets (il segreto in uso si chiama «CRM Supabase 2» su Entra) Azione `mail`: manda una mail dalla casella di chi è entrato (`/me/sendMail`, copia nella Posta inviata), con allegati fino a 3 MB, un solo tentativo; in `prova` e `collaudo` solo al proprio indirizzo. Azioni `posta`, `altre`, `prendi` (migrazione 026): legge la posta in arrivo e inviata e la passa a `crm_posta_registra`; `giro_posta`: il giro programmato da pg_cron (`crm_giro_posta`, ogni ora; legge alle 8, 12, 15, 17, 20 di Roma) per chi ha i permessi della posta, riconosciuto dalla chiave `x-crm-giro` che sta nel Vault. All'accesso si chiedono anche `Mail.Send` e `Mail.ReadWrite`; il calendario rinnova l'accesso con i soli permessi del calendario, la posta con `Mail.Send Mail.ReadWrite` a parte (chi non li ha ancora concessi riceve «Ricollega»). |
| **Edge Function `crm-api`** | API e server MCP del CRM per programmi e assistenti: `POST <url>/functions/v1/crm-api` con `{op, …}` (un `GET` elenca le operazioni) e `POST …/crm-api/mcp` (JSON-RPC del protocollo MCP: `initialize`, `tools/list`, `tools/call`); `?schema=prova` per gli altri schemi. La chiave (la crea il superadmin in Impostazioni › «Chiavi API e MCP», migrazione 029) va in `Authorization: Bearer`, in `x-crm-chiave` o in `?chiave=`. Entra nel database con `SUPABASE_DB_URL`, controlla la chiave con `crm_api_accesso` e poi lavora come `authenticated` con l'identità della persona: regole riga per riga, `crm_salva` e registro come dalla pagina | `supabase/functions/crm-api/index.ts`; pubblicata dal cloud con `deploy_edge_function` (Supabase MCP), «Verify JWT» spento; `SUPABASE_DB_URL` c'è già tra i segreti di Supabase |
| **App Microsoft «CRM Citiculture»** | Permessi delegati su Microsoft 365 di Citiculture, con il consenso dell'amministratore | Microsoft Entra; guida in `INTEGRAZIONE_OUTLOOK.md` |
| **`config.js`** | Indirizzo del progetto Supabase, **chiave pubblica**, schema (`public`), interruttore `recuperoPassword` (oggi `false`) | Nel repository: solo cose che possono stare nella pagina |
| **`db.js`** | Accesso, lettura di tutte le tabelle, scrittura delle sole differenze (`crm_salva`), avvisi «Salvato / NON SALVATO», «Vedi come»; poi carica le parti del programma (e `accessi.js` se il database ha il modello nuovo degli accessi, migrazioni 013–015) | `ARCHITETTURA.md` §9 |

## 3. Pubblicare

**Pubblicare = mandare su GitHub.** Ogni `git push` su `main` fa ripubblicare il sito da Cloudflare, da solo.

1. Cloudflare lancia `strumenti/prepara_sito.py`, che prepara `sito/`:
   - `index.html` = `CRM.html` con `config.js` + `db.js` al posto di `crm_dati.js` e delle parti, e l'indicazione ai motori di ricerca di non indicizzare;
   - copia `config.js`, `db.js`, `accessi.js`, `utenti.js`, `crm.js`, `anag.js`, `azioni.js`, `dasistemare.js`, `outlook.js`, `crm.css`, `crm-colori.css`, `stile/stile-paolo.js`, `stile/stile-paolo.css`;
   - scrive `_headers` (niente copie vecchie in cache, niente motori di ricerca, niente cornici altrui);
   - **si ferma con errore** se `config.js` contiene una chiave segreta o una stringa di collegamento, se non punta a `public`, se in `sito/` finisce un documento, una prova, un `.py`, un `.json` o `crm_dati.js`, o se i `<script>` in fondo a `CRM.html` non sono quelli attesi.
2. Prima di mandare: le prove della parte toccata, offline e online (`GUIDA_PROVE.md` §5 e §6). Commit e pubblicazione **solo con l'ok di Paolo**.
3. Dopo la pubblicazione: controllo a mano del sito vero con Ctrl+F5.

`sito/` non è in git (si rigenera). Per vedere cosa andrebbe online si può lanciare `prepara_sito.py` anche a mano.

`CRM_online.html` (generata da `strumenti/supabase/genera_online.py`) è la stessa pagina online da aprire in locale, per le prove; non si modifica a mano.

## 4. Il database

- **Un progetto Supabase, tre schemi**: `public` = dati veri · `prova` = database delle prove (le prove lavorano in transazioni annullate) · `collaudo` = copia di `public` per provare le migrazioni nuove sui dati veri (si ricrea con `ricrea_collaudo.py`).
- La pagina sceglie lo schema da `config.js` (`public`); con `?schema=prova` (o `?schema=collaudo`) nell'indirizzo usa quello delle prove. Gli schemi aperti all'API (Data API → Exposed schemas) sono `public`, `prova` e `collaudo`.
- **Migrazioni**: file numerati `001`–`029` in `strumenti/supabase/migrazioni/`. Si applicano con `applica_migrazioni.py` (o doppio clic su `APPLICA_MIGRAZIONI.bat`): ognuna in una transazione, quelle già applicate stanno nella tabella `schema_migrazione` e non ripassano. Opzioni: `--schema prova|collaudo`, `--elenco`, `--fino N`. Ordine: prima `prova` (e `collaudo` se serve), poi `public` **con l'ok di Paolo**.
- **Collegamento degli script**: la stringa di collegamento sta **solo** in `%LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt` (fuori da OneDrive e da git), letta da `strumenti/supabase/db.py`; non si apre, non si stampa, non si copia. Se la rete blocca la porta 5432: `CRM_DB_PORTA=6543` (Transaction pooler). Su Windows: `PYTHONIOENCODING=utf-8`.
- **Prima di toccare i dati veri**: copia con `copia_database.py [--schema …]` (scrive un file JSON in `strumenti/supabase/import/`, fuori da git perché contiene dati personali).

Strumenti principali in `strumenti/supabase/`:

| Script | A cosa serve |
|---|---|
| `prova_collegamento.py` | Prova di collegamento, sola lettura |
| `applica_migrazioni.py` | Applica le migrazioni (sopra) |
| `copia_database.py` | Copia completa di uno schema in JSON |
| `ricrea_collaudo.py`, `copia_in_collaudo.py` | Ricreano lo schema `collaudo` dai dati di `public` |
| `fotografia_accessi.py` | Cosa vede e modifica ogni utente, prima e dopo una migrazione |
| `ricarica_mokapen.py` | Ricarica di deal, azioni, aziende e contatti da un'esportazione Mokapen (1/12), in una transazione |
| `prepara_import.py`, `importa.py` | Prima importazione dal browser (30/11), ormai storia |
| `esegui_online.py`, `finto_supabase.py`, `online_shim/` | Prove della pagina online sullo schema `prova` (`GUIDA_PROVE.md` §6) |
| `carica_punto_piacenza.py`, `colloca_non_assegnati.py`, `passa_responsabile.py` e simili | Operazioni una tantum sui dati, ognuna decisa da Paolo (vedi la voce della lista lavori citata in testa allo script) |

## 5. Accessi

- Due cancelli: **Cloudflare Access** (codice via email) e poi **l'accesso del CRM** (email e password di Supabase Auth).
- Gli accessi li crea **il superamministratore dal CRM** (finestra Persone e accessi): la pagina chiama la funzione `crm-accessi`, che crea l'account o imposta la password e lo collega alla persona. Le password non si vedono: Supabase ne tiene solo l'impronta.
- «Password dimenticata?» è **spenta** (`recuperoPassword: false` in `config.js`): si accende dopo aver configurato in Supabase la posta aziendale e il modello dell'email con il codice.
- Chi vede e modifica cosa lo decide **il database** (regole riga per riga). Le regole stanno in `MODELLO_E_REGOLE.md` §11 (migrazioni 013–015); tabelle e funzioni in `SCHEMA.md`.
- «Vedi come» (superamministratore): apre il CRM come lo vede un'altra persona, in sola lettura (`?vedicome=…`, intestazione `x-crm-vedi-come`, migrazione 012).

## 6. Cosa manca

Le cose da fare sulla versione online stanno in `CODA_PRODUZIONE.md`.
