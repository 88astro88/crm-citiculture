# Passaggio di consegne: git e database Supabase (29/11/2026, sera)

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Superato il 4/12: la copia di lavoro non è più `C:\dev\crm`; la chiave segreta non va revocata (decisione di Paolo del 2/12, `LISTA_LAVORI_CRM.md` voce 64). Il §8 (Cloudflare, Access, pubblicazione) è ripreso e aggiornato in `VERSIONE_ONLINE.md`.

Per la sessione di Claude Code che riprende il lavoro. Si legge dopo `CLAUDE.md`.

## 1. Dove siamo
- Il CRM è una pagina statica (`CRM.html` + `crm.js`, `anag.js`, `azioni.js`, `utenti.js`, `dasistemare.js`, `stile/`, `crm.css`, `crm-colori.css`), dati importati in `crm_dati.js`, modifiche nel `localStorage` del browser. 53 prove + `da_sistemare` in `strumenti/` (`GUIDA_PROVE.md`); tutte aprono `CRM.html?utente=PA`.
- Utenti, accesso con password (solo impronte PBKDF2 in `utenti.js`), visibilità, registro, cestino, «Da sistemare»: fatti offline (`MODELLO_E_REGOLE.md` §11).
- **Supabase**: progetto `kfkmxzrkbyrkcdairmiv` (Francoforte, Postgres 17, piano gratuito), **database vuoto**. Collegamento provato il 29/11 con `strumenti/supabase/PROVA_COLLEGAMENTO.bat` (Session pooler, porta 5432, certificato `prod-ca-2021.crt` con verifica attiva, accanto allo script).
- Stringa con la password: **solo** in `%LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt`. Mai in chat, mai nel codice, mai su git, mai su OneDrive. Chiave pubblica (publishable) nota, serve per i login veri.
- Esportazione dei dati del browser: Impostazioni › **Esporta dati** → `crm_esportazione_<data>_<ora>.json`, da mettere in `strumenti/supabase/import/`.

## 2. Decisioni di Paolo da rispettare
- Database multiutente su **Supabase**, con **programma Python locale** sul computer di ognuno, uso dal browser (schema del 20/11). Server e web più avanti.
- Repository git **fuori da OneDrive** (`C:\dev\crm`), privato su GitHub. Su OneDrive non va un database vivo né la cartella `.git`.
- Regole di lavoro in `CLAUDE.md` §2 e §4: backup prima di toccare il codice (finché git non c'è), prove dopo ogni funzione, aggiornare `LISTA_LAVORI_CRM.md` e `MODIFICHE_25-26_NOV.md`, scelte di prodotto le decide Paolo, italiano conciso.

## 3. Prossimi passi, in ordine
1. **Git** (§4).
2. **Struttura del database**: tabelle da `SCHEMA.md` + `PASSAGGIO_PYTHON_SUPABASE.md` §5 (correzioni) e §8–§9 (utenti, registro, cestino), migrazioni numerate. Mostrarla a Paolo in breve prima di crearla.
3. **Importazione**: `crm_dati.js` + file di esportazione → tabelle; controllo dei conti (deal 396, azioni, contatti e aziende, come nel CRM di oggi).
4. **Programma Python locale** (`store.py` unico punto che parla col database), prima solo lettura con confronto a video, poi le scritture una parte alla volta (`PASSAGGIO_PYTHON_SUPABASE.md` §12).

## 4. Git: cosa fare
- Copiare la cartella del CRM in `C:\dev\crm` (senza `strumenti/archivio/`, `strumenti/doc_prima_*`, `strumenti/*.bak`, `strumenti/prove_prima_utenti/`, `_to_delete/`, `__pycache__/`, immagini delle prove in `verifica/` e `strumenti/shot/`).
- `.gitignore`: `connessione.txt`, `*.env`, `strumenti/supabase/import/*.json` (dati personali esportati), `strumenti/supabase/esito_*.txt`, `*.bak`, `__pycache__/`, `verifica/`, `node_modules/`.
- Repository **privato** su GitHub (`crm-citiculture`), primo commit, push. `crm_dati.js` contiene dati di contatti e aziende: va bene solo perché il repository è privato.
- Da decidere con Paolo: come si aggiorna la copia su OneDrive da cui i colleghi avviano il programma (proposta: uno script `pubblica.bat` che copia i file del programma da `C:\dev\crm`; da lì in poi si modifica solo in `C:\dev\crm`).

## 5. Stato al 30/11/2026, mattina
- **Passo 1 (git)**: rimandato da Paolo; backup in `strumenti/` come da `CLAUDE.md`.
- **Passo 2**: migrazioni scritte (`strumenti/supabase/migrazioni/001…004`, differenze in `SCHEMA.md`, aggiunta del 30/11). Si applicano con `APPLICA_MIGRAZIONI.bat` (esito in `esito_migrazioni.txt`).
- **Passo 3**: `prepara_import.py` (rifà la lettura della pagina, nessun accesso al database) e `importa.py` (una transazione; conti rifatti sul database; annulla se non tornano; `--prova` annulla sempre). Si lanciano insieme con `IMPORTA.bat`. Scelte e conti nella voce 48 di `LISTA_LAVORI_CRM.md`.
- ~~Da fare: lanciare i due `.bat`~~ **Fatto il 30/11, 08:40**: tabelle create, dati importati, conti uguali (esiti in `esito_migrazioni.txt` e `esito_importa.txt`). Il database **non è più vuoto**: `importa.py` rifiuta di ripartire se ci sono già utenti o deal. Prossimo: decidere il passo 4.
- `.gitignore` da aggiungere quando si fa git: anche `strumenti/supabase/import/preparato_import.json` (coperto da `import/*.json`) ed `esito_*.txt`.

## 6. Stato al 30/11/2026, fine mattina (passo 4)
- **Decisione di Paolo**: la pagina parla direttamente con Supabase (niente Python locale); login con Supabase Auth; RLS come `vede()`; registro scritto dal database; solo chiave pubblica nella pagina. Database di prova = schema `prova`. Utenti creati da Paolo dal pannello. Solo Paolo è superamministratore e solo lui modifica pipeline, stati e categorie.
- **Fatto**: fase «sola lettura» (`ARCHITETTURA.md` §15, `GUIDA_PROVE.md` §10, voce 49 della lista lavori). Paolo ha il suo account (p.astrua@citiculture.com) abbinato a PA.
- **Attenzione**: la chiave segreta di Supabase è stata incollata in chat il 30/11: va annullata (Project Settings › API Keys), se Paolo non l'ha già fatto.
- **Prossimo**: Paolo prova `CRM_online.html`; poi «N deal di altri», registro e cestino dal database, scritture per aree con funzioni del database (operazioni composte tutte-o-niente) e prove su `prova`.

## 7. Stato al 30/11/2026, sera
- **Fatto**: la versione online legge e **scrive** (`ARCHITETTURA.md` §15.1). Migrazioni 001–006 su `public` e `prova`. Prove in `GUIDA_PROVE.md` §10 e §10.1.
- **Per aprirla ai colleghi**: account in Supabase (Authentication › Users › Add user, Auto Confirm) con le email che Paolo mette anche nella finestra Utenti del CRM; poi la pagina sul web (decisione di Paolo: dal 1/12).
- **Da decidere con Paolo**: «Dai questa data» futura su azioni completate (Da sistemare); nascondere la gestione delle pipeline ai non superamministratori; storico dei ripristini nel cestino.
- **Attenzione**: annullare la chiave segreta incollata in chat il 30/11, se non è già fatto.

## 8. Stato al 30/11/2026, notte — git e web
- **Git**: `C:\dev\crm`, repository privato `88astro88/crm-citiculture` (ramo `main`). `.gitignore` tiene fuori segreti, dati esportati, esiti, copie, immagini, `sito/`.
- **Web**: Cloudflare Workers (file statici della cartella `sito/`, preparata a ogni invio da `strumenti/prepara_sito.py`; `wrangler.jsonc`). Indirizzo `https://crm-citiculture.citiculture.workers.dev`. Cancello **Cloudflare Access** (piano Zero Trust Free; team `citiculture.cloudflareaccess.com`; metodo One-time PIN; regola: email che finiscono in `@citiculture.com`; indirizzi esterni da aggiungere a mano nella regola). Verificato da Paolo: codice via email, poi accesso al CRM, dati visibili.
- **Nel sito** solo la versione online: niente `crm_dati.js`, documenti, prove, strumenti; intestazioni `_headers` (niente cache vecchie, niente motori di ricerca, niente cornici altrui).
- **Restano**: indirizzo del sito come «Site URL» in Supabase (Authentication › URL Configuration); account dei colleghi; passaggio dall'offline all'online (eventuali modifiche fatte offline dopo l'esportazione delle 8:18 del 30/11); copie notturne del database (proposta: GitHub Actions in un secondo repository privato); chiave segreta da annullare.
