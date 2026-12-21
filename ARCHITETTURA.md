# CRM Citiculture — architettura del codice

> **Stato dell'arte** — descrive il CRM com'è l'11/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–021), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/ARCHITETTURA_fino_al_2026-12-04.md`.

Cosa trovi qui: i file del programma, l'ordine in cui si caricano, i moduli e le loro funzioni, gli oggetti pubblici, gli eventi, i dati salvati nel browser, le sistemazioni dei dati, `db.js`. Altrove: cosa vede chi usa il CRM in `DOCUMENTO_GENERALE_CRM.md`; le regole in `MODELLO_E_REGOLE.md`; il database in `SCHEMA.md`; Cloudflare, pubblicazione e script in `VERSIONE_ONLINE.md`; fogli di stile in `STILI.md`; prove in `GUIDA_PROVE.md`.

## 1. In breve

- **Una sola pagina, due modi di usarla.**
  - **Offline**: `CRM.html` aperta con doppio clic. I deal importati da Mokapen stanno in `crm_dati.js`; ogni modifica sta nel browser (`localStorage`), in chiavi separate che il programma sovrappone ai dati importati.
  - **Online**: la stessa pagina, pubblicata su Cloudflare. Al posto di `crm_dati.js` carica `config.js` e `db.js`: `db.js` fa entrare l'utente, legge il database Supabase, lo rimette nella forma che la pagina conosce (le stesse chiavi `crm_…`, ma tenute in memoria) e salva ogni modifica nel database.
- **Le parti del programma non sanno da dove arrivano i dati**: leggono e scrivono le chiavi `crm_…` come offline. Tutta la differenza sta in `db.js` (e, solo online, in `accessi.js`).
- **Nessuna libreria esterna, nessun passo di costruzione.** JavaScript scritto a mano; le chiamate a Supabase sono `fetch` semplici (`/auth/v1`, `/rest/v1`, `/functions/v1`).
- **Ogni modulo è una funzione immediata** (IIFE): niente variabili globali, tranne gli oggetti pubblici `window.CRM_…` (§5) e le funzioni comuni di `stile/stile-paolo.js` (§4.1).
- **Stile del codice**: `stile/stile-paolo.js` usa JavaScript moderno (`const`, `let`, funzioni a freccia); tutti gli altri moduli sono in stile ES5 (`var`, `function`) con `"use strict"`.

## 2. I file del programma

### 2.1 Ruolo di ciascun file

| File | Ruolo |
|---|---|
| `CRM.html` | Scheletro della pagina: colonna delle aree, barra laterale, tre aree di lavoro, 19 finestre `<dialog>` (§3). Uno `<script>` in testa sceglie il tema prima del disegno. È la pagina offline e la base di quella online. |
| `CRM_online.html` | Copia di `CRM.html` generata da `strumenti/supabase/genera_online.py`: al posto di `crm_dati.js` e delle parti carica `config.js` e `db.js`. Non si modifica a mano. Il sito pubblicato non usa questo file: `strumenti/prepara_sito.py` rifà la stessa sostituzione su `CRM.html` e scrive `sito/index.html`. |
| `crm_dati.js` | Una riga: `window.CRM_DATI = {meta, deals}`, i deal del report Mokapen (oggi 389). Generato da `strumenti/genera_crm.py`, non si modifica a mano. Solo offline: non va online. |
| `config.js` | `window.CRM_CONFIG`: indirizzo del progetto Supabase, chiave pubblica, schema (`public`), interruttore `recuperoPassword`. Solo online. Mai chiavi segrete (`prepara_sito.py` si ferma se ne trova). |
| `db.js` | Solo online: accesso, lettura del database, trasformazione nella forma della pagina, chiavi in memoria, scrittura per differenze, avvisi di salvataggio, «Vedi come». Espone `CRM_DB`. §9. |
| `accessi.js` | Solo online e solo se il database ha le tabelle del modello degli accessi con utenze (oggi sì): permessi calcolati come nel database, finestre «Persone e accessi», «Eccezioni», «Messaggi», «Da controllare». Espone `CRM_ACC`. |
| `stile/stile-paolo.js` | Funzioni comuni dell'interfaccia: tema, avviso con «Annulla», finestre, menu del tasto destro, scorciatoie, icone, livelli delle finestre. §4.1. |
| `utenti.js` | Chi usa il CRM: persone, permessi, visibilità e modificabilità dei deal, registro, cestino, accesso offline con password, menu della sigla e delle Impostazioni, finestre Accesso, Persone e accessi, Registro, Cestino. Espone `CRM_UT`. |
| `crm.js` | Area Deal: pipeline e stati, filtri, viste Elenco, Pipeline e Bacheca, scheda del deal, chiusure, avvisi, Sposta/Duplica, gestione di pipeline e categorie. Espone `CRM_API`. |
| `anag.js` | Aree Contatti e Aziende: schede ricavate dai nomi scritti nei deal più le modifiche, legami azienda–contatto. Espone `CRM_ANAG`. |
| `azioni.js` | Registro delle azioni, pannello azione, area Azioni (Agenda, Settimana, Mese), risposte e fail, colonna della mail del pannello azione (`posta()`, elemento `#azM`), sistemazioni dei dati delle azioni. Espone `CRM_AZ`. |
| `dasistemare.js` | Finestra «Da sistemare» (deal senza pipeline o senza responsabile, azioni senza data) e il numero sulla rotellina delle Impostazioni; finestra «Deal incompleti» (`#diD`, creata dalla pagina) del menu della sigla. Espone `CRM_DS`. |
| `posta.js` | Solo online: la posta di Outlook nel CRM (migrazione 026). Chiede a `ms-collega` di leggere la posta all'apertura e ogni 30 minuti; pulsante «Da collegare (n)» nell'area Azioni e riquadro nella scheda del deal; finestra `#poD` (Consigliate, Altre in entrata, Altre in uscita, Non tracciati); voce nel menu della sigla e nelle Impostazioni («Posta non tracciata»); sezione «Mail scartate» del cestino. Collega con `CRM_AZ.daPosta`. Espone `CRM_POSTA`. |
| `esporta.js` | Solo online: esportazione in Excel (migrazione 028). Finestra «Esporta e importa» (`#exD`, creata dalla pagina) dalle Impostazioni, per tutti; permesso D6 da `crm_esporta_permesso`; con «ciò che vede» rilegge le tabelle con `CRM_DB.leggi` (le regole di chi è entrato), con «tutto» chiama `crm_esporta_tutto`; scrive il file `.xlsx` a mano (ZIP senza compressione e SpreadsheetML, `xlsx`), fogli Info, Deal, Contatti, Aziende, Azioni, Istruzioni, Valori ammessi; le colonne e le loro spiegazioni stanno in `COLONNE`; registro con `crm_esporta_registra`. «Scarica il modello vuoto» per l'importazione. Espone `CRM_ESPORTA`. |
| `chiavi.js` | Solo online: chiavi API e MCP (migrazione 029, funzione dei server `crm-api`). Voce «Chiavi API e MCP» nelle Impostazioni (`CRM_CHIAVI.voce()`, solo con D7 o per il superadmin, da `crm_api_permesso`); finestra `#chD` (creata dalla pagina) con gli indirizzi dell'API e del server MCP (`<url>/functions/v1/crm-api`, `/mcp`, `?schema=` fuori da `public`), le proprie chiavi (il superadmin tutte, con la persona), «Nuova chiave» (`crm_api_chiave_nuova`, al massimo 5 attive: la chiave intera si mostra solo allora, anche dentro l'indirizzo MCP per i connettori di claude.ai) e «Revoca» (`crm_api_chiave_revoca`). Pubblico: `CRM_CHIAVI` {`apri`, `voce`, `permesso`}. |
| `outlook.js` | Solo online: calendario Outlook. Voce «Collega Outlook» / «Outlook» nel menu della sigla (per ogni utente), «Nuovo evento» nel calendario principale, «Salva come azione», richiesta di aggiornare il calendario «CRM Citiculture» dopo i salvataggi; eventi del proprio calendario in Settimana e Mese. Espone `CRM_OUTLOOK`. §4.9. |
| `stile/stile-paolo.css` | Base dello stile: token, temi, componenti comuni (finestre a livello 50, menu, avviso). |
| `crm-colori.css` | Colori con un significato nel CRM (etichette, Revisione, colonne…). |
| `crm.css` | Componenti propri del CRM, livelli delle finestre che non sono a 50. Mappa in `STILI.md`. |

Gli strumenti (`strumenti/`), le prove e le funzioni dei server `supabase/functions/` (`crm-accessi`, `ms-collega`, `ms-ritorno`) sono descritti in `VERSIONE_ONLINE.md` e `GUIDA_PROVE.md`.

### 2.2 Ordine di caricamento

**Offline (`CRM.html`)**

1. In testa: lo script del tema, poi `stile/stile-paolo.css` → `crm-colori.css` → `crm.css`.
2. In fondo al corpo, in quest'ordine: `crm_dati.js` → `stile/stile-paolo.js` → `utenti.js` → `crm.js` → `anag.js` → `azioni.js` → `dasistemare.js`.

**Online (`sito/index.html`, `CRM_online.html`)**

1. Fogli di stile come offline.
2. In fondo al corpo: `config.js` → `db.js`.
3. `db.js`, dopo l'accesso e la lettura del database, aggiunge uno alla volta (in ordine, `async = false`): `stile/stile-paolo.js` → `accessi.js` (solo se esiste la tabella `utenza`) → `utenti.js` → `crm.js` → `anag.js` → `azioni.js` → `dasistemare.js` → `outlook.js` → `posta.js` → `esporta.js` → `chiavi.js`.

**Dipendenze**

| Modulo | Ha bisogno di | Senza, cosa fa |
|---|---|---|
| `utenti.js` | `CRM_DATI` (per le persone della prima volta, offline); `CRM_ACC` se c'è | — |
| `crm.js` | `CRM_DATI`; `CRM_UT` per visibilità e permessi | senza `CRM_UT` mostra tutto |
| `anag.js`, `azioni.js` | `CRM_API` | si fermano subito (`if (!API) return;`) |
| `dasistemare.js` | `CRM_API`, `CRM_AZ`, `CRM_UT` | si ferma subito |
| `accessi.js` | `CRM_DB.acc` | si ferma subito |
| `outlook.js` | `CRM_DB.rpc`, `CRM_DB.funzione`; per ridisegnare `CRM_AZ.ridisegna` | senza `CRM_DB` si ferma subito; se il database non ha la migrazione 017 non mostra niente |

I blocchi `<script>` in fondo a `CRM.html` devono restare esattamente quelli attesi da `prepara_sito.py` e `genera_online.py` (lista `PARTI`): se cambiano, i due script si fermano con un errore.

## 3. La pagina (`CRM.html`)

### 3.1 Struttura

- **Colonna delle aree** `nav.rail`: `#rVivaio` (inerte, `aria-disabled`), `#rDeal`, `#rAzioni`, `#rContatti`, `#rAziende`, `#rCest` (cestino), `#rIo` (sigla di chi usa il CRM), `#rImpost` (Impostazioni: inerte nell'HTML, la accende `utenti.js` per chi ne ha diritto). Le icone le mettono `crm.js`, `azioni.js` e `utenti.js`.
- **Barra laterale** `<aside>`: titolo `#titolo` con il pulsante `#nuovaPip` («+ Pipeline»); `#dati` (nascosto, riassunto dei dati); `#anagSide` (filtri di Contatti e Aziende, scritto da `anag.js`); `#azSide2` (filtri dell'area Azioni, scritto da `azioni.js`); per i deal il selettore di vista `#vista` (`#bElenco`, `#bPipeline`, `#bBacheca`), «Visualizza per» `#grp` (`#g1`, `#g2`), filtri `#chkList`, «Azzera filtri» `#azz`; in fondo il tema `#tema`.
- **Tre aree di lavoro** (`<main>`), una visibile alla volta:
  - Deal (senza id): barra con `#menuToggle`, selettore della pipeline `#amb`, ingranaggio `#gestPip`, ricerca `#fQ` con «Cerca per» `#fScope` e conteggio `#conta`, tacche `#tacche`, navigazione tra le colonne `#navCol` (`#stile`, `#navInizio`, `#navSx`, `#navDx`), «Nuovo deal» `#nuovo`; nastro `#nastro`; viste `#vElenco`, `#vPipeline`, `#vBacheca`; barra in basso `#bar` («solo in questo browser», con `#azzMod`; nascosta online).
  - Azioni `#mAz2`: `#menuToggle4`, ricerca `#az2Q` con `#az2Scope` e `#az2Conta`, viste `#bAz2A` («Agenda task», icona con il fulmine), `#bAz2S` (Settimana), `#bAz2M` (Mese), «Azione» `#az2Nuovo`, vista `#vAz2`.
  - Contatti e Aziende `#mAnag`: `#menuToggle2`, ricerca `#aQ` con `#aConta`, `#aNuovo`, vista `#vAnag`.
- **Elementi creati dal codice**: l'avviso in basso `.toast` e i menu `.ctx` (`stile-paolo.js`); la freccia della scheda `.freccia` (`crm.js`); il pulsante Salva della scheda anagrafica `#anagSalva` (`anag.js`); online la schermata di accesso e attesa `#dbV`, l'avviso di salvataggio `#dbSola` e la barra «Vedi come» `#dbVC` (`db.js`).

### 3.2 Finestre

Tutte le finestre sono `<dialog>` non modali, aperte con `openDialog` (il resto della pagina resta usabile). Livello = `z-index` del CSS.

| Finestra | Livello | A cosa serve | Chi la gestisce |
|---|---|---|---|
| `#sch` | 50 | Scheda del deal (barra `#schBar` con lo stato) | `crm.js` |
| `#nuovoD` | 50 | Nuovo deal (con il riquadro di controllo `#nuovoChk`) | `crm.js` |
| `#spD` | 50 | Sposta o duplica in un'altra pipeline | `crm.js` |
| `#pipD` | 50 | Gestione delle pipeline | `crm.js` |
| `#catD` | 50 | Categorie delle pipeline | `crm.js` |
| `#anagD` | 50, o quello della finestra da cui si apre | Scheda di un contatto o di un'azienda | `anag.js` |
| `#utD` | 50 | Persone e accessi (modello senza utenze) | `utenti.js` |
| `#regD` | 50 | Registro: chi ha fatto cosa | `utenti.js` |
| `#cesD` | 50 | Cestino | `utenti.js` |
| `#dsD` | 50 | Da sistemare | `dasistemare.js` |
| `#azP` | 60 | Pannello azione | `azioni.js` |
| `#relD` | 60 | «Presente in altri deal» | `crm.js` |
| `#chiuD` | 70 | Chiusura del deal (motivo, cifra) o riapertura | `crm.js` |
| `#ncD`, `#naD` | 70 | Nuovo contatto, nuova azienda al volo | `azioni.js` |
| `#rsD` | 70 | Registra risposta / fail | `azioni.js` |
| `#avD` | 80 | «Attenzione»: conferma, spesso con motivo obbligatorio | `crm.js` (anche per gli altri moduli, via `CRM_API.motivo`) |
| `#cfD` | 80 | «Segna come completata» / gestione dell'azione | `azioni.js` |
| `#chiD` | 100 | Accesso offline con password; «Cambia password» | `utenti.js` |
| `#accUtD` | 50 (dal foglio di stile) | Persone e accessi (persone e utenze) | `accessi.js` |
| `#accEccD` | 50 (dal foglio di stile) | Eccezioni: ruoli oltre il profilo, veto | `accessi.js` |
| `#accMsgD` | 50 (dal foglio di stile) | Messaggi (inviti nei deal, veti) | `accessi.js` |
| `#accCtrD` | 50 (dal foglio di stile) | Da controllare: contatti e aziende cambiati da altri | `accessi.js` |

Le quattro finestre di `accessi.js` nascono al primo uso (funzione `dialogo` di `accessi.js`), con larghezza scritta in linea. `utenti.js` non crea finestre: usa `#chiD`, `#utD`, `#regD`, `#cesD` di `CRM.html`.

### 3.3 Livelli e primo piano (`stile/stile-paolo.js`, blocco finale)

- All'avvio ogni `<dialog>` presente nella pagina riceve `data-tier` = il suo `z-index` del CSS (letto una volta, a finestre chiuse); un `MutationObserver` guarda l'attributo `open` di quelle stesse finestre.
- Ordine delle finestre aperte: prima il livello, poi l'ordine di apertura (`data-seq`). Da quest'ordine dipendono:
  - lo `z-index` reale (nello stesso livello l'ultima aperta tiene il valore del livello, le altre scendono di uno ciascuna);
  - le classi `.sopra` (la finestra davanti) e `.sotto` (le altre aperte);
  - la classe `body.con-fin` (c'è almeno una finestra aperta: il pannello di lavoro si spegne);
  - il tasto Esc e `window.dialogInCima()`, che restituisce la finestra davanti.
- `anag.js` (`modifica`) alza `data-tier` di `#anagD` al livello della finestra da cui si parte, e lo rimette a 50 alla chiusura.
- Le finestre create dopo l'avvio (quelle di `accessi.js`) non hanno `data-tier` e non sono osservate: restano fuori da questo meccanismo.

## 4. I moduli

### 4.1 `stile/stile-paolo.js` (funzioni globali)

| Tema | Nomi |
|---|---|
| Tema | `TEMI` (`light`, `sabbia`, `salvia`, `dark`), `temaSalvato`, `temaSistema`, `applyTheme(tema)`; senza scelta salvata segue il sistema operativo |
| Avviso con «Annulla» | `toast(messaggio, annulla, ms)`, `hideToast()`; Ctrl+Z esegue l'ultimo «Annulla» |
| Caricamento | `delayedLoading(el, promise)` |
| Scossa | `nudge(el)` |
| Modifiche non salvate | `snapshot(form)`, `guardClose(dialog, form, barra)` |
| Finestre | `openDialog(dlg, {x, y})`, `makeDraggable(dlg)`; Esc chiude `dialogInCima()` passando da `tryClose` se c'è |
| Menu del tasto destro | `openMenu(evento, titolo, voci)`, `closeMenu()`; voci con `icon`, `label`, `hint`, `danger`, `disabled`, `sub` (sottomenu, anche annidati), `"-"` come separatore (anche nei sottomenu); titolo testo o `{text, tag}` |
| Tastiera | `isTyping(e)`, `shortcuts(mappa)` (non scattano mentre si scrive o con un menu aperto) |
| Rinomina sul posto | `renameInPlace(span, originale, salva)` |
| Aggiornamento ottimista | `optimistic({apply, revert, save, done, label})` |
| Errori | `pageError(msg)` (avviso a video; tenta anche un `POST /api/clientlog`), ascoltatori `error` e `unhandledrejection`; `PAGE_VERSION` |
| Icone | `ICONS`, `icon(nome, classe)`; gli altri moduli aggiungono le loro con `Object.assign(ICONS, …)` (`crm.js`, `anag.js`, `azioni.js`) |
| Livelli | `window.dialogInCima()` e il blocco dei livelli (§3.3) |

### 4.2 `utenti.js`

Offline tutto sta nel browser e si entra con persona e password (impronta PBKDF2-SHA256, mai la password). Online l'accesso lo fa `db.js` e, con il modello delle utenze, i permessi di chi usa il CRM li calcola `CRM_ACC`: le funzioni dei permessi qui passano la mano a `CRM_ACC` quando esiste.

| Tema | Funzioni e dati |
|---|---|
| Tipi di utente e permessi (modello senza utenze) | `TIPI_UT` (= `PROFILI`), `RUOLI`, `tipoDi`, `nomeTipo`, `perm`, `creatorePip` |
| Lettura e scrittura | `leggi`, `scrivi` (passa dal registro), `scriviZitto` (no), `ora`, `itDT` |
| Persone | `U` (`crm_utenti`), `byId`, `perSigla`, `perNome`, `salvaU` |
| Chi sta usando il CRM | `cur` (da `sessionStorage`, oppure `?utente=` solo in un browser guidato dalle prove), `io`, `mio`, `haAccesso` |
| Permessi | `puoPipeline`, `puoCategorie`, `puoCreareDeal`, `isSuper`, `isAdmin`, `puoDaSistemare`, `vedeAutori` |
| Visibilità e modifica dei deal | `nonAssegnato`, `pipConcessa`, `vede`, `liberoPer`, `controllati`, `appena`, `modifica` |
| Registro (offline) | `DATI` (chiavi registrate), `TAB` (nomi delle tabelle, online), `diff`, `breve`, `chiave`, `annota`; aggancio a `Storage.prototype.setItem` |
| Cestino | `C` (`crm_cestino`), `cestina`, `annullaCest`, `haRif`, `chiTesto`, `vedeVoce`, `vivo`, `ripristina`, `svuotaCest` |
| Colonna delle aree e menu | `disegnaIo`; menu della sigla (Messaggi, Cambia password, Il mio registro, Vedi come…, Esci); menu Impostazioni (Da sistemare, Persone e accessi, Eccezioni, Da controllare, Esporta e importa, Team inerte, Registro); online la rotellina si apre per tutti e a chi non è superadmin né Admin mostra solo «Esporta e importa» e la voce della posta |
| Password e accesso | `hex`, `unhex`, `impronta`, `nuovaPw`, `controllaPw`, `apriLogin`, `apriPw`, `esci`, `cambia`, `vediCome` |
| Esporta dati | `esporta` (offline: file `crm_esportazione_<data>_<ora>.json` con tutte le chiavi `crm_…`); online la voce è quella di `esporta.js` |
| Chiavi API e MCP | `CRM_CHIAVI.apri` (`chiavi.js`, solo online, solo con D7 o per il superadmin; anche nel menu ridotto di chi non è amministratore) |
| Finestre | `apriUt`/`disegnaUt` (`#utD`), `apriReg`/`disegnaReg`/`nomeRif` (`#regD`), `apriCest`/`disegnaCest` (`#cesD`) |

### 4.3 `accessi.js` (solo online)

Rifà nella pagina lo stesso calcolo del database, solo per accendere e spegnere i comandi; le regole vere le applica il database (`SCHEMA.md`, `MODELLO_E_REGOLE.md`).

| Tema | Funzioni e dati |
|---|---|
| Dati di partenza | `A` (= `CRM_DB.acc`), `Z` (l'utenza di chi usa il CRM), `PER` (persone), `PAR` (parete dei ruoli), `MIEI_NOMI`, `MIEI_COD`, `PA_MIO`, `ricalcolaMiei` |
| Livelli (0 nessuno, 1 vede, 2 modifica, 3 gestisce) | `lvProfilo(p)`, `lvRuoli(d)`, `livello(d)`, `parete(lv, permesso)`, `puo(d, permesso)` |
| Permessi | `gestisceTeam`, `puoResp`, `puoPipeline`, `puoCategorie`, `puoCreareDeal`, `puoCreareIn`, `puoEliminare` |
| Attrezzi delle finestre | `dialogo`, `apri`, `avviso`, `errore`, `err`, `sel`, `itDT`, `esc` |
| Messaggi | `nonLetti`, `apriMessaggi` (`#accMsgD`) |
| Eccezioni e veto | `eccAperte`, `apriEccezioni` (`#accEccD`; RPC `crm_veto`, `crm_sblocca`) |
| Persone e accessi | `PRESET`, `valoriPreset`, `INT` (interruttori A1–D4), `CAMPI`, `persone`, `personaId`, `utenzaDi`, `apriUtenti`, `disegnaUtenti`, `formPersona`, `formUtenza`, `salvaPersona`, `salvaUtenza` (`#accUtD`) |
| Da controllare | `CTRL_T`, `daControllare`, `cosaCtrl`, `apriControllo`, `disegnaControllo` (`#accCtrD`, solo consultazione, dal registro) |

### 4.4 `crm.js` (area Deal)

| Tema | Funzioni e dati |
|---|---|
| Icone e utilità | `ICONS` (deal, persone, team, azienda…), `D`, `M`, `deals`, `TIPO`, `iso`, `OGGI`, `$`, `esc`, `byId`, `it` |
| Pipeline, stati, categorie | `NA` («Non assegnati»), `PP` (`crm_pipe`), `salvaPP`, `pipNomi`, `PIPE_TUTTI`, `puoPipeline`, `nuovaPipCd`, `CAT_BASE`, `CAT_MAX`, `catNomi`, `catP`, `normCat`, `defP`, `matP`, `statiP`, `statiTutti`, `etS`, `optS`, `ricostruisciTIPO`, `mapBase`, `statoValido` |
| Sola lettura | `ro(d)`, `MSG_RO` |
| Stato per deal e pipeline | `mod` (`crm_spostamenti`), `salva`, `baseSt`, `st(d, p)`, `quando` (`crm_quando`), `salvaQuando`, `adesso`, `setSt`, `forzaSt` |
| Campi cambiati | `campi` (`crm_campi`), `KCAMPI`, `applicaCampi`, `setCampoQ`, `setCampo` |
| Standby, ordine, nuovi, eliminati | `sosp` (`crm_sosp`), `sospeso`, `sc`, `sTit`, `segnaSosp`, `ord` (`crm_ordine`), `nMod`, `nuovi` (`crm_nuovi`), `salvaNuovi`, `elim` (`crm_eliminati`), `elimObj`, `nascosti` |
| Stato dell'interfaccia e ricerca | `S`, `salvaGr`, `testo`, `prepara`, `corrisponde`, `ctx`, `filtrati`, `cerca`, `azzera`, `PH` |
| Filtri laterali | `FILTRI`, `opts`, `opzioniF`, `riempiChk`, `aggiornaDati` |
| Elenco e raggruppamenti | `COLS`, `valOrd`, `tagStato`, `scadH`, `CAMPIG`, `mese`, `modificabile`, `haVal`, `etich`, `chiavi`, `ordCol` (`crm_ordcol`), `ordinaCol`, `opzioniGr`, `riempiGr`, `rigaElenco`, `rigaGr`, `disegnaElenco` |
| Pipeline e Bacheca | `defCmp`, `colAll`, `disegnaPipeline`, `disegnaBacheca`, `cardCorpo` (corpo delle tessere), `dData` |
| Ridisegno | `disegna(cambioVista, cercato)`: unico punto di ridisegno dell'area; salva `crm_vista` |
| Nuovo deal | `apriNuovo`, `elenca`, `riempiStatiNuovo`, `NCK`, `nuovoChk`, `nuovoVerifica`, `nuovoId`, `creaDeal`; dall'area: `preGr`, `areaNuovo` |
| Cambi di stato, avvisi, Revisioni | `clona`, `notaFailId`, `applicaChius`, `ripristinaChius`, `forzLog` (`crm_forzature`), `nUscita`, `prospectDi`, `avvisi`, `mostraAv`, `confermaAv`, `chiediAvviso`, `titoliForz`, `registraForz`, `annullaForz`, `conChiusura`, `conChiusura0`, `sposta`, `posiziona` |
| Menu del tasto destro | `subSposta`, `menuPipScheda`, `menuDeal`, `statoSub` |
| Eliminare e ripristinare | `eliminaDeal`, `ripristinaDeal` |
| Scheda del deal: posizione | `agganciaScheda`, `elDi`, `parteVisibile`, `evidenzia`, `suBarra` |
| «Presente in altri deal» | `lcs`, `condivisi`, `altriN`, `relBtn`, `relDisegna`, `apriRel` |
| Scheda in modifica | `schVals`, `schSporco`, `schAgg`, `schEsci`, `schSalva`, `schCampi`, `schRimetti`, `schedaCorpo`, `scheda`, `nomiAn` |
| Team del deal | `RUOLI_TL`, `ruoloDi`, `teamTxt`, `tmSom`, `teamH`, `mioRuoloH` |
| Azienda e contatti nella scheda («ACE») | `ACE`, `ANAG`, `aceInit`, `aceNome`, `aceLegato`, `aceAzDi`, `aceCandidati`, `aceChip`, `aceDomH`, `aceAzH`, `aceRisH`, `aceCtH`, `aceRender`, `aceAddCt`, `aceTogli`, `aceAddAz`, `aceEvento`, `aceSalva` |
| Chiusure | `chius` (`crm_chiusure`), `salvaChius`, `euro`, `chiediChiusura`, `bloccoChiusura` |
| Tempo nello stato ed etichette | `giorniStato`, `pRif`, `etD`, `etH`, `etC`, `ggH`, `scadTxt`, `obTxt`, `maxStato`, `ggTxt`, `copieH` |
| Sposta / Duplica | `contattiNoti`, `pSorg`, `aperteDi`, `chiusiDi`, `statiSpH`, `spAvviso`, `optH`, `chkH`, `spVals`, `apriSposta`, `foto`, `ripFoto`, `spEsegui` |
| Pipeline in barra | `salvaAmb` (`crm_amb`), `riempiAmb` |
| Gestione delle pipeline | `SCHEMA_BASE`, `nDeal`, `nStato`, `copiaStati`, `dupPip`, `apriPip`, `apriEd`, `leggiEd`, `idxT`, `wfH`, `blocco`, `rendiPip`, `ordina`, `validaEd`, `comp`, `remapStato`, `rinominaPip`, `mappaStato`, `salvaTutto`, `salvaEd`, `eliminaPip` |
| Categorie | `nPipCat`, `leggiCat`, `rendiCat`, `apriCat`, `salvaCat` |
| Navigazione tra le colonne | `leftDi`, `scorr`, `colonne`, `vaA`, `passo`, `voci`, `scrubVai`, `progresso` (`crm_progresso`), `navStato`, `menuStile`, `vaColonna` |
| Menu laterale e tema | `menuLaterale` (`crm_menu`), `segnoFiltri`, `segTema` |
| Trascinamento | in Pipeline `togliLinea`; in Bacheca `cambiaGr`, `latoCol`, `pulisciCol`, `spegniSep`, `accendiSep`, `indiceCol`, `colDaX` |
| Scorciatoie | `shortcuts`: `1` Elenco, `2` Pipeline, `3` Bacheca, `n` nuovo deal, `/` ricerca, `m` menu |
| Avvio | separazione dei deal con più pipeline (`separaPipeline`, §8), deal non visibili spostati in `nascosti`, `disegna(true)`, `CRM_API`, guardia contro l'«indietro» (`arma`, `popstate`), evento `crm-pronto` |

### 4.5 `anag.js` (Contatti e Aziende)

Aziende e contatti nascono dai nomi scritti nei deal (`sync`); la chiave `k` di una scheda è il nome com'è scritto nei deal e non cambia anche se il nome mostrato viene corretto. I legami azienda–contatto si ricavano dai deal con una sola azienda, più quelli scritti a mano (`man`) e meno quelli tolti (`rim`).

| Tema | Funzioni e dati |
|---|---|
| Dati | `ST` (`crm_anag`: `az`, `ct`, `canc`, `leg`, `seq`), `salva`, `TIPI_AZ`, `DIM`, `REC_T` (13 tipi di recapito), `PROG_S`, `GRADI`, `RICH`, `CONS`, `VAL`, `splitNome`, `vuotaAz`, `vuotaCt`, `nomeDi`, `sync`, `tuttiD` |
| Indice | `IX`, `indice` (deal per nome, legami, deal di altri), `setLeg`, `ultimo`, `aperto`, `tot` |
| Stato dell'interfaccia | `A`, `nf`, `NOMI`, `CHK` |
| Elenco | `recDi`, `riga`, `righe`, `testoR`, `passa`, `chipV`, `icR`, `COLS`, `GRP`, `gval`, `sig`, `disegna`, `opt`, `lato`, `azzera` |
| Scheda | `pts`, `blocVal`, `campo`, `sel`, `area`, `blocRec`, `datalist`, `blocLeg`, `blocDeal`, `blocProg`, `blocRap`, `schedaH`, `ruoli`, `rec`, `corpo`, `apri`, `pulisciBozza`, `titoloAnag`, `dopo`, `nuovaRiga`, `nomeLibero`, `simile`, `vaiA`, `elimina` |
| Matita sui nomi | `nomeEd`, `nomiEd`, `modifica`; un solo ascoltatore sul documento per ogni `[data-anag-ed]` |
| Salva | pulsante `#anagSalva` e Invio nei campi a una riga (online chiamano anche `CRM_DB.salvaOra`) |
| Cambio area | `cambiaSez`, `mostra` (`crm_area`) |

### 4.6 `azioni.js`

| Tema | Funzioni e dati |
|---|---|
| Icone e catalogo | icone con freccia di direzione; `TIPI` (15 tipi), `T`, `TIPIU` (i 14 che si scelgono a mano), `RAPIDI`, `icoA`, `comm`, `eLab` |
| Tempo | `pad`, `isoD`, `adesso`, `oggi`, `plus`, `fmt`, `toLoc`, `fromLoc` (orologio del computer) |
| Dati | `ST` (`crm_azioni`: `nuove`, `ov`, `seq`), `salva`, `vuota`, `tutte` (azioni importate dai deal + nuove, senza le eliminate e senza quelle dei deal non caricati), `deal`, `mod`, `aggiungi`, `perDeal`, `azione` |
| Sola lettura | `roA(idDeal)`, `MSG_ROA` |
| Stati calcolati | `fase`, `progr`, `inAp`, `ritardo`, `etichetta`, `prossima`, `aggiornaScad`, `contatti`, `ultimaAz`, `debitoAz`, `etichettaDeal`, `inAgenda`, `senzaSeguito`, `chiuso`, `derivati`, `lega`, `gestitaDa`, `gestita`, `chiusaDi`, `esitoDi`, `dealAttivo`, `manca`, `nonGestite`, `attGG`, `ferma`, `servSeguito` |
| Conferme | `confermaFatta`, `confermaGestita` (`#cfD`), `chiediSeguito`, `riapriDa` |
| Operazioni e «Annulla» | `istantanea`, `ripristina`, `ridisegnaTutto`, `opera`, `segnaFatta`, `creaForz` |
| Stato del deal dal pannello e dalla scheda | `stbBtn`, `dealBox`, `gestisciDeal`, `chiudiDbx`, `aggDbx`, `standbyDeal`, `standbyScheda`, `apriFailRic`, `agisci` |
| Menu del tasto destro | `percheDeal`, `spostaData`, `eliminaAzione`, `menuAzione`; ascoltatore `contextmenu` |
| Righe e tessere | `bdg`, `badge`, `partiB`, `bottoni`, `nomiAn`, `descH` (descrizione lunga chiusa su 4 righe), `tileCorr`, `riponiForm`, `posizionaForm`, `riga`, `pipDi` |
| Anteprima nella scheda del deal | `ordAsc`, `ordDesc`, `mini`, `blocco` |
| Pannello azione (`#azP`) | `PN`, `pdlg`, `opts`, `tipiOpt`, `ctDeal`, `ctAz`, `ctUltimo`, `ctInit`, `ctRender`, `ctValori`, `apriPannello`, `apriForm`, `titolo`, `autoEs`, `rendiL`, `inModulo`, `istSnap`, `sporco`, `modAgg`, `chiudiPannello`, `applicaVista`, `riempiStato`, `rendiR`, `icoT`, `etTipo`, `tipoCtl`, `chiudiTipo`, `apriTipo`, `valori`, `agg`, `salvaForm` |
| Nuovo contatto e nuova azienda al volo | `ncDisegna`, `ncLeggi`, `apriNuovoContatto`, `apriNuovaAzienda`, `naChiudi` |
| Area Azioni (gli eventi Outlook entrano in `sett2` e `cal2` da `CRM_OUTLOOK.eventi`, `chip2` e `senzaOra` li riconoscono da `a.ol`) | `az2On`, `AZ2` (`crm_az2`), `salva2`, `d2`, `lun2`, `cap2`, `col2`, `colAg`, `bk`, `pf`, `ftOk`, `lista2`, `testoCerca2`, `filtri2`, `lato2`, `chip2`, `senzaOra`, `sett2` (Settimana), `cal2` (Mese), `ag2` (Agenda), `oraSett`, `oggiAgenda`, `giornoVai`, `disegna2`, `vista2`, `chiudiFdd`, `dzPulisci`, `riapri` (trascinamento) |
| Risposte e fail (`#rsD`) | `tipiIn`, `contatto`, `prossimoDi`, `optStati`, `apriRisposta` |
| Cambio area e orologio | `dettaglioAz`, `mostra2` (`crm_area`), `tickGiorno` (ogni minuto e al ritorno sulla finestra) |
| Fine file | `CRM_AZ`, sistemazioni `crm_azdata_v1…v7` (§8), `aggiornaScad()` e primo ridisegno |

### 4.7 `dasistemare.js`

`DS` (scheda, ricerca, selezione), `TABS` (`pip`, `resp`, `data`), `attivi`, `senzaResp`, `gruppi`, `conta`, `testoD`, `dealDi`, `apri`, `righe`, `opt`, `disegna`, `scelti`, `fatto`, `agisci` (Colloca, Assegna, Elimina, Dai questa data, Conferma la data presunta: chiamano `CRM_API.colloca`, `assegnaResp`, `eliminaMolti`, `motivo` e `CRM_AZ.datiMolte`), `segno` (numero sulla rotellina `#rImpost`, attributo `data-nf`).

### 4.8 `db.js`

Vedi §9.

### 4.9 `outlook.js` (solo online)

| Tema | Funzioni e dati |
|---|---|
| Stato | `ST` (risposta di `crm_outlook_stato`: collegato, email, ultimo aggiornamento, errore), `EV` (eventi da `crm_outlook_eventi`, ora di Roma «aaaa-mm-gg hh:mm»), `PERDAY` (indice per giorno) |
| Viste | `indicizza` (un elemento per giorno per gli eventi di tutto il giorno su più giorni), `eventi(da, a)` (elementi `{ol: true, id, quando, ev}` per Settimana e Mese; salta gli eventi già diventati azioni, da `CRM_AZ.daEventi()`), `chip` (pulsante `.ev.ol-ev` con `data-olid`, bordo tratteggiato da un `<style>` aggiunto dal file); un clic o il tasto destro (`menuEvento`) apre `openMenu` con «Salva come azione» (`CRM_AZ.daEvento`, non in «Vedi come») e «Apri in Outlook» (`link_web`) |
| Scrittura | `modulo(quando)` dà l'HTML del modulo dell'evento `#olF` (classe `az-f ol-mod`: spunta «Collega a Deal» che mostra `.ol-dl` con `CRM_AZ.cercaDeal('name="deal"')`, titolo, tutto il giorno, inizio, fine, luogo, promemoria spento; avviso `#olAg` se si è in Agenda task), che `azioni.js` mette nel pannello al posto del modulo dell'azione; `monta(radice)` aggancia i controlli e l'invio (`ms-collega` con azione `evento` e, con un deal, `nota` «Deal: Titolo (Pipeline)»; l'id dell'evento creato e il deal vanno nella chiave `crm_outlook_deal`, che `menuEvento` passa a `daEvento` come `e.deal`; poi `CRM_AZ.fineEvento()` e rilettura degli eventi); `nuovoEvento(o)` apre il pannello già sul modulo (`CRM_AZ.nuova("", {quando, evento: true})`); `puoScrivere()` = collegato e non in «Vedi come»; `pulsanteBarra()` mette «+ Evento» (`#az2Evento`, classe `ol-nuovo`) dopo `#az2Nuovo`. Su `crm-azioni-salvate` (da `db.js`), dopo 8 secondi senza altri salvataggi, `ms-collega` con azione `task` (calendario «CRM Citiculture» di tutti gli interessati); se risponde che un altro giro sta già scrivendo (`io.occupato`), riprova dopo 30 secondi, fino a 3 volte. Il `<style>` del file dà anche `.az-add2` (i due pulsanti del pannello, stessa larghezza), `.ol-nuovo` (bordo blu `--c-ol`) e `.ol-mod` (modulo a una colonna) |
| Dati | `leggiStato`, `leggiEventi` (da 3 mesi prima a 12 mesi dopo), `sincronizza(forza)` (funzione dei server `ms-collega`, azione `sincronizza`), `collega` (va alla pagina di accesso Microsoft), `scollega` |
| Selettore | `MODO` (`task`, `tutti` o `mio`, chiave `crm_outlook_modo`), `selettore(vista)`: HTML del selettore «Solo task / Tutti gli impegni / Solo il mio calendario» che `filtri2` mette in fondo alla barra (vuoto se Outlook non è collegato e in Agenda task); clic su `data-olmodo` → salva e ridisegna. `eventi()` dà eventi con `tutti` e `mio`; con `mio` `sett2` e `cal2` (`azioni.js`) non mettono le azioni. Il `<style>` del file accorcia prima le scritte della barra quando c'è il selettore (`@container` 1420 e 1045 px, `:has(.ol-sel)`) |
| Calendari | `CALS` (da `crm_outlook_calendari`, migrazione 020), `CALOK` (il database ha la 020), `CONDIVISI` (falso: i calendari condivisi non si mostrano), `TAV` (12 colori); `leggiCalendari`, `calDi`, `visibile` (eventi solo dei calendari accesi; quelli senza calendario o di un calendario sconosciuto si vedono); `pannello(vista)` dà `#olCal`, che `lato2` (`azioni.js`) mette in cima a `#azSide2`; `dentro`, `aggiornaPannello` (lo ridisegna da solo e dà il terzo stato alla spunta dell'account), `righe`, `spuntabili`, `imposta` (`crm_outlook_calendario_imposta`; si vede subito, torna indietro se il salvataggio fallisce), `tavolozza` (`.ol-pal`), `chiudiTav`; accendere un calendario chiama `sincronizza(true)`. `fisarmonica` (con il pannello presente, «Calendari» e «Filtri» di `lato2`: se ne apre uno solo, di partenza «Filtri»; nasconde il `.stack` dei filtri), `rinomina` (nome dell'account solo nel CRM). Chiavi `crm_outlook_nascosti`, `crm_outlook_chiuso`, `crm_outlook_lato`, `crm_outlook_nome_account` |
| Menu | `voce()`: la voce del menu della sigla (la aggiunge `utenti.js`, per ogni utente) |
| Avvio | messaggio al ritorno da Microsoft (`?outlook=collegato` o `errore&motivo=…`, poi tolti dall'indirizzo); stato, eventi, sincronizzazione; di nuovo ogni 15 minuti. In «Vedi come» non parte |

Gli eventi Outlook non sono azioni: niente `data-azid`, quindi niente pannello diretto, menu dell'azione o trascinamento; non entrano nei conteggi né nei filtri; l'Agenda task non li mostra. Un'azione nata da un evento porta `olEv` (colonna `azione.outlook_evento`).

In `azioni.js`: `daEvento(e)` apre il pannello con `PN.olEv`, `tpre` (testo), `espre` (DA FARE o COMPLETATA), `ctpre` (contatti trovati con `CRM_ANAG.perEmail` dagli invitati) e il deal (`e.deal` se l'evento è stato creato con «Collega a Deal», se no quello dei contatti, se stanno in un solo deal attivo modificabile); con `CRM_OUTLOOK.puoScrivere()` in cima al pannello ci sono `.az-add2` con `#azAdd` e `#azEvt` «Aggiungi evento semplice»; `PN.evt` (modulo dell'evento aperto: `rendiL` mette `CRM_OUTLOOK.modulo` e `monta`) e `PN.soloEvt` (pannello aperto solo per l'evento, titolo «Nuovo evento»); `fineEvento()` richiude il modulo o il pannello; gli ascoltatori `input` e `change` del pannello ignorano `#olF`; il menu del tasto destro su un giorno ha «Nuovo evento Outlook».

## 5. Oggetti pubblici `window.CRM_…`

### 5.1 `CRM_API` (`crm.js`, 32 voci)

| Voce | Cosa fa |
|---|---|
| `segnoFiltri(pulsante, n)` | Scrive sul pulsante del menu il numero di filtri attivi (`data-nf`) e lo aggiunge al suggerimento. |
| `scheda(id)` | Apre la scheda del deal. |
| `setCampo(id, campo, valore)` | Cambia un campo del deal e ridisegna. |
| `pipCd(p)` | Codice di chi ha creato la pipeline. |
| `tuttiDeals()` | Tutti i deal caricati, anche quelli che l'utente non vede (`nascosti`). |
| `eliminato(id)` | Vero se il deal è eliminato. |
| `ripristinaDeal(id)` | Rimette un deal eliminato (dal cestino). |
| `colloca(ids, p, stato)` | Mette più deal in una pipeline e in uno stato; restituisce l'annullamento. |
| `assegnaResp(ids, nome)` | Dà un responsabile a più deal; restituisce l'annullamento. |
| `eliminaMolti(ids, motivo)` | Elimina più deal (nel cestino); restituisce l'annullamento. |
| `motivo(opzioni, ok, ko)` | Apre «Attenzione» con motivo obbligatorio. |
| `deals()` | I deal che l'utente vede. |
| `stato(d, p)` | Stato del deal `d` nella pipeline `p`. |
| `tipo(stato)` | `aperto`, `vinto` o `perso`. |
| `sospeso(id)` | Vero se il deal è in standby. |
| `standby(id)` | Motivo dello standby, o `null`. |
| `impostaStandby(id, motivo)` | Mette (motivo) o toglie (`null`) lo standby; restituisce l'annullamento. |
| `utenti()` | `[{nome, sigla}]` da `CRM_DATI.meta`. |
| `esito(d)` | Esito del deal. |
| `pipeline()` | Nomi delle pipeline, in ordine. |
| `categoria(p)` | Categoria della pipeline, o testo vuoto. |
| `schedaDeal(id)` | Apre la scheda del deal. |
| `stati(p)` | Nomi degli stati della pipeline. |
| `statiDeal(id)` | `{p, cur, stati: [{n, t, g}]}`. |
| `maxStato(p, s)` | Durata massima dello stato in giorni (0 = spenta). |
| `giorniStato(id)` | Giorni nello stato attuale. |
| `statoPrimaChiusura(id)` | Lo stato da cui il deal è stato chiuso. |
| `sposta(id, stato)` | Cambia stato con tutti i passaggi (avvisi, motivo, cifra). |
| `fail(id, motivo, idAzione)` | Chiude il deal nel suo stato di fail; restituisce l'annullamento. |
| `ridisegna()` | Ridisegna la vista. |
| `aggiungiAlDeal(id, campo, nome)` | Aggiunge un contatto (`ct`) o un'azienda (`az`). |
| `rischeda()` | Ridisegna la scheda aperta. |

### 5.2 `CRM_AZ` (`azioni.js`, 37 voci)

| Voce | Cosa fa |
|---|---|
| `ridisegna()` | Ridisegna l'area Azioni se è aperta (per `outlook.js`). |
| `daEvento(e)` | «Salva come azione» da un evento Outlook: apre il pannello compilato. |
| `fineEvento()` | Evento creato o annullato: richiude il modulo dell'evento (o il pannello aperto solo per l'evento). |
| `cercaDeal(attr, id)` | HTML della barra di ricerca dei deal (`.dl-s`: campo nascosto con `attr`, campo `.dl-q`, elenco `.dl-l` di «Titolo (Pipeline)»); scegliendo, il campo nascosto manda `change`. La usano il modulo dell'azione (`data-f="deal"`) e quello dell'evento. |
| `etDeal(id)` | «Titolo (Pipeline)» di un deal. |
| `scegliDeal(id, sel)` | Sceglie un deal nella barra di ricerca dentro `sel` (di partenza `#azPL`); per le prove. |
| `daEventi()` | Eventi Outlook già diventati azioni (non eliminate): `{idEvento: idAzione}`. |
| `dealBar(id)` | La tendina «Stato del deal» (HTML). |
| `gestisci(id, scelta)` | Applica `aperta`, `stb`, `vinto` o `perso` all'intero deal. |
| `manca(id)`, `gestita(id)`, `inAttesa(id)` | Stati calcolati di un'azione. |
| `chiusaDi(id)` | Come è stata gestita una ricevuta: `fail`, `followup` o vuoto. |
| `esitoDi(id)` | Esito di una comunicazione in uscita completata. |
| `inUscita(id)` | Comunicazioni in uscita completate del deal (testi). |
| `contattati(id)` | Comunicazioni completate, in uscita o ricevute (testi). |
| `forzatura(idDeal, dati)` | Crea una Revisione; restituisce l'id. |
| `standbyScheda(id, on, motivo, pieno)` | Traccia dello standby messo o tolto dalla scheda. |
| `notaFail(idDeal, testo)` | Crea la nota «Causa del fail». |
| `senzaData()` | Azioni senza data o con data presunta. |
| `datiMolte(ids, quando)` | Dà una data a più azioni (vuota = conferma la presunta); con data futura sposta solo le DA FARE. Restituisce l'annullamento con `.cambiate` e `.saltate`. |
| `annullata(id)` | Vero se l'azione è eliminata. |
| `ripristina(id, derivate)` | Ripristina un'azione (e le sue risposte). |
| `etichettaDeal(id, p)` | Etichetta del deal `{k, t, tip}` o `null`. |
| `ultimaAz(id)` | Ultima azione del deal, Revisioni escluse. |
| `inAgenda(id)` | La prima azione da fare in uscita del deal, da oggi in poi (o `null`). |
| `elimina(id)` | Elimina un'azione. |
| `dettaglio(id)` | Riassunto HTML di un'azione. |
| `aggiornaTesto(id, testo)` | Cambia il testo di un'azione. |
| `blocco(id)` | «Ultime azioni» per la scheda del deal. |
| `prossima(id)` | Data della prossima azione da fare. |
| `tutte()`, `perDeal(id)`, `fase(a)` | Elenchi e fase (`fatta`, `pianificata`, `da_confermare`). |
| `nuova(idDeal, opzioni)` | Apre il pannello azione. |
| `tipi` | Il catalogo dei tipi. |
| `stato()` | I dati salvati (`ST`). |

### 5.3 `CRM_ANAG` (`anag.js`, 25 voci)

| Voce | Cosa fa |
|---|---|
| `stato()` | I dati salvati (`ST`). |
| `altri(t, k)` | Quanti deal non visibili all'utente hanno quell'azienda o quel contatto. |
| `cancellato(t, k)`, `ripristina(t, k, scheda)` | Per il cestino. |
| `righe(t)`, `apri(t, k)` | Righe dell'elenco; apre una scheda. |
| `tipiAz` | Tipi di azienda. |
| `nomi(t, chiavi)` | HTML dei nomi con la matita. |
| `modifica(t, k)` | Apre la scheda davanti alla finestra in cima. |
| `aziende()`, `contatti()` | Coppie `[chiave, nome]`, in ordine alfabetico. |
| `trovaAz(nome)`, `trovaCt(nome, cognome)` | Cerca un doppione. |
| `nome(t, k)`, `esiste(t, k)` | Nome mostrato; esistenza della scheda. |
| `legato(a, c)`, `aziendeDi(c)`, `contattiDi(a)` | Legami azienda–contatto. |
| `lega(a, c, sì)` | Scrive un legame a mano (sì) o lo toglie (no). |
| `creaAzienda({…})`, `creaContatto({…})` | Creazione al volo con i soli campi essenziali; tornano la chiave della scheda nata. |
| `assicura(t, nome, {origine, resp})` | La scheda di un nome scritto nel «Nuovo deal»: se c'è torna la sua chiave, altrimenti la crea (se il nome era di una scheda eliminata, «nome (2)»). |
| `sincronizza()` | Crea le schede dei nomi usati nei deal che non ne hanno; `db.js` la chiama prima di ogni salvataggio. |
| `perEmail(m)` | Il contatto (chiave) che ha quell'email tra i recapiti, o vuoto. |
| `email(k)` | L'indirizzo a cui scrivere al contatto `k`: prima un'«email» (la principale se c'è), poi l'«email generica»; vuoto se non ne ha. Lo usa la colonna della mail del pannello azione. |

### 5.4 `CRM_UT` (`utenti.js`, 35 voci)

| Voce | Cosa fa |
|---|---|
| `puoPipeline(p)`, `puoCategorie()`, `puoCreareDeal()`, `puoDaSistemare()`, `vedeAutori()` | Permessi di chi usa il CRM. |
| `TIPI_UT`, `PROFILI`, `nomeTipo(u)`, `RUOLI` | Tipi di utente e ruoli. |
| `esporta()`, `esci()` | Esporta i dati; esce. |
| `io()`, `ioId()` | Chi sta usando il CRM. |
| `utenti()`, `byId`, `perSigla`, `perNome` | Le persone. |
| `isSuper()`, `isAdmin()` | Ruolo di chi usa il CRM. |
| `vede(d)`, `modifica(d)`, `solaLettura(d)` | Visibilità e modificabilità di un deal. |
| `nonAssegnato(d)` | Deal senza pipeline o in «Non assegnati». |
| `cestina(voce)`, `annullaCest(id)`, `haRif(tipo, rif)`, `cestino()` | Cestino. |
| `chiTesto(idUtente)` | Come si mostra chi ha fatto un'operazione. |
| `registro()` | Le righe del registro. |
| `apriCestino()`, `apriUtenti()`, `apriRegistro()` | Aprono le finestre. |
| `_U()`, `_salvaU()`, `ridisegnaIo()` | Per `accessi.js`: elenco vivo delle persone, salvataggio, ridisegno della sigla. |

### 5.5 `CRM_DS` (`dasistemare.js`, 6 voci)

`apri()` (apre la finestra, se permesso), `conta()` (elementi da sistemare), `gruppi()` (`{pip, resp, data}`); per «Deal incompleti»: `apriIncompleti()`, `contaIncompleti()` (deal distinti con almeno una mancanza), `incompleti()` (`{az, ct, pip, resp}`: tutti i deal per chi amministra, gli altri solo i propri).

### 5.6 `CRM_DB` (`db.js`, 23 voci, solo online)

| Voce | Cosa fa |
|---|---|
| `esci()` | Esce dall'accesso (in «Vedi come» chiude la scheda). |
| `verifica(pw)` | Controlla la password attuale rientrando. |
| `cambiaPassword(nuova)` | Cambia la password dell'account. |
| `impostaAccesso(email, pw)` | Crea l'accesso o imposta la password (funzione dei server `crm-accessi`). |
| `schema`, `versione` | Schema in uso; versione di `db.js`. |
| `solaLettura`, `vediCome` | «Vedi come» attivo; codice della persona vista. |
| `attendiSalvataggio()` | Promessa: fine dei salvataggi in corso. |
| `salvaAcc(ops)` | Scritture di `accessi.js` (utenze, messaggi, eccezioni) in una `crm_salva` a sé. |
| `rpc(nome, arg)` | Chiama una funzione del database. |
| `leggi(tabella, ordine)` | Rilegge una tabella intera (a pagine di 1.000) con le regole di chi è entrato; per `esporta.js`. |
| `funzione(nome, corpo)` | Chiama una funzione dei server di Supabase (`/functions/v1/`) con l'accesso di chi è entrato. |
| `idDi(t, chiave)` | Id del database di una riga della pagina. |
| `ricarica()` | Mostra l'avviso «clic per ricaricare». |
| `altri` | `{az, ct}`: deal non visibili per nome di azienda e contatto. |
| `acc` | Dati del modello delle utenze per `accessi.js`. |
| `salvataggio()`, `salvaOra()` | Stato del salvataggio; salvataggio immediato. |
| `_costruisci`, `_codici()`, `_righe()`, `_differenze()` | Per le prove. |

### 5.7 `CRM_ACC` (`accessi.js`, 28 voci, solo online)

| Voce | Cosa fa |
|---|---|
| `livello(d)` | Livello sul deal, 0–3. |
| `puo(d, permesso)` | Il livello permette quel permesso della parete? |
| `gestisceTeam(d)`, `puoResp(d)` | Può cambiare il team; può cambiare il responsabile. |
| `vede(d)`, `modifica(d)` | Livello ≥ 1; livello ≥ 2 (mai in «Vedi come»). |
| `isSuper()`, `isAdmin()` | Superamministratore; Admin. |
| `puoPipeline(p)`, `puoCategorie()`, `puoCreareDeal()`, `puoCreareIn(p)`, `puoDaSistemare()`, `vedeAutori()` | Permessi. |
| `registro()` | `tutto`, `proprio` o `nessuno`. |
| `profilo(p)`, `nomeProfilo()` | Livello del profilo su una pipeline; nome del preset. |
| `mia(nome)`, `miaCod(codice)` | La persona è tra quelle per cui l'utenza agisce. |
| `puoEliminare(d)` | Può eliminare il deal. |
| `conUtenza(codice)` | La persona ha un'utenza attiva. |
| `nonLetti()`, `eccAperte()`, `daControllare()` | Contatori. |
| `apriMessaggi()`, `apriEccezioni()`, `apriUtenti()`, `apriControllo()` | Aprono le finestre. |

### 5.8 Dati globali

| Oggetto | Chi lo scrive | Contenuto |
|---|---|---|
| `CRM_DATI` | `crm_dati.js` offline, `db.js` online | `{meta: {dati_al, fonte, stati, stato_tipo, pipelines, utenti, generato}, deals}` |
| `CRM_CONFIG` | `config.js` | `{url, chiavePubblica, schema, recuperoPassword}` |
| `CRM_PIPECD` | `db.js`, `crm.js` (`nuovaPipCd`) | `{nome pipeline: codice di chi l'ha creata}` |

### 5.9 `CRM_OUTLOOK` (`outlook.js`, 13 voci, solo online)

| Voce | Cosa fa |
|---|---|
| `pannello(vista)` | HTML del pannello «Calendari» (`#olCal`, vuoto in Agenda task e senza calendari) per il menu laterale. |
| `calendari()` | Copia dell'elenco dei calendari Outlook della persona. |
| `eventi(da, a)` | Elementi Outlook tra due giorni, per Settimana e Mese (vuoto con «Solo task»; solo i calendari accesi). |
| `selettore(vista)` | HTML del selettore «Solo task / Tutti gli impegni / Solo il mio calendario» per la barra dell'area Azioni. |
| `modo()` | `task` o `tutti`. |
| `chip(x)` | Il riquadro di un evento. |
| `voce()` | La voce del menu della sigla (`null` in «Vedi come»). |
| `stato()` | Stato del collegamento e numero di eventi. |
| `sincronizza(forza)` | Rilegge il calendario da Microsoft. |
| `nuovoEvento(o)` | Apre il pannello azione sul modulo dell'evento (`o.quando` per la data di partenza). |
| `modulo(quando)`, `monta(radice)` | HTML del modulo dell'evento e aggancio dei suoi controlli (per `azioni.js`). |
| `puoScrivere()` | Vero se Outlook è collegato e non si è in «Vedi come». |
| `mandaMail(o)` | Manda una mail dalla casella Outlook di chi è entrato (`ms-collega`, azione `mail`; `o` = `{a, cc, oggetto, testo, allegati}`). La usa «Invia» della colonna della mail (`azioni.js`, `invia()`). |
| `postaAttiva()`, `postaVisibile()`, `vocePosta()` | Interruttore «Mail dal CRM» (impostazione generale `posta_attiva`, letta all'avvio con `crm_impostazioni`, anche in «Vedi come»). `postaVisibile()` = accesa, oppure chi è entrato è il superamministratore (`CRM_ACC.isSuper()`): `azioni.js` (`mailVuole`) apre la colonna della mail solo se è vera. `vocePosta()` = la voce del menu Impostazioni per il superamministratore (`utenti.js`), che la accende o spegne con `crm_imposta`. |

## 6. Eventi

| Evento (su `document`) | Chi lo lancia | Chi lo ascolta |
|---|---|---|
| `crm-stato` | `crm.js`: `sposta` (dopo il cambio, l'annullamento o la rinuncia), `eliminaDeal` e il suo annullamento, `ripristinaDeal`, `CRM_API.colloca`, `assegnaResp`, `eliminaMolti` e i loro annullamenti | `crm.js` (rilegge la barra `#schBar`), `azioni.js` (`aggDbx`, tendina del pannello), `dasistemare.js` (numero sulla rotellina, finestra aperta) |
| `crm-pronto` | `crm.js`, in fondo al file | `utenti.js`: se nessuno è entrato (offline), apre la finestra di accesso |

Su `window`: `crm-azioni-salvate`, lanciato da `db.js` dopo un salvataggio riuscito che contiene azioni; lo ascolta `outlook.js` (aggiorna il calendario «CRM Citiculture»).

Eventi del browser con un ruolo nell'architettura: `visibilitychange` (`db.js` controlla le modifiche di altri; `azioni.js` aggiorna il giorno), `beforeunload` (`db.js` chiede conferma con un salvataggio in corso), `popstate` (`crm.js`, guardia contro l'«indietro»). Tutti gli altri collegamenti tra moduli sono chiamate dirette agli oggetti pubblici.

## 7. Chiavi salvate

### 7.1 `localStorage`

Ogni lettura e scrittura è protetta da `try/catch`. Le chiavi marcate «dato» sono quelle che online `db.js` tiene in memoria (§7.3).

| Chiave | Tipo | Scritta da | Contenuto |
|---|---|---|---|
| `crm_pipe` | dato | `crm.js` | `{ordine, def: {pipeline: {stati: [{n, t, g}], rinom, cat, cd}}, ren, canc, cats, seedCat, attivati}` |
| `crm_spostamenti` | dato | `crm.js` | `{idDeal: {pipeline: stato}}` |
| `crm_quando` | dato | `crm.js` | `{idDeal: {pipeline: "aaaa-mm-gg hh:mm"}}`: da quando il deal è nello stato |
| `crm_campi` | dato | `crm.js` | `{idDeal: {…}}`: solo i campi cambiati tra `resp`, `pl`, `collab`, `ct`, `az`, `titolo`, `origine`, `fine`, `desc`, `obiettivo`, `ruoli` |
| `crm_nuovi` | dato | `crm.js` | Deal creati e copie (`NUOVO-001…`; `copia_di`, `creato_da`) |
| `crm_sosp` | dato | `crm.js` | `{idDeal: motivo}` |
| `crm_chiusure` | dato | `crm.js` | `{idDeal: {m, i, q, az, pr}}`: motivo, cifra, data, azione che ha chiuso, stato di prima |
| `crm_forzature` | dato | `crm.js` | `[{deal, da, a, q, motivi, az}]` |
| `crm_ordine` | dato | `crm.js` | `{"pipeline|stato": [idDeal…]}`: ordine a mano delle tessere |
| `crm_eliminati` | dato | `crm.js` | `[{id, q, u, m}]`: deal eliminati (non entrano in `deals`) |
| `crm_split_v1` | dato | `crm.js` | Segno della sistemazione `separaPipeline` (§8) |
| `crm_utenti` | dato | `utenti.js`, `accessi.js` (via `_salvaU`) | Persone: `id`, `nome`, `sigla`, `email`, `ruolo`, `attivo`, `vede`, `nonAss`, `fuso`, `fascia`, `creato`, `creato_da`, permessi (`tipo`, `dealVis`, `pipVis`, `pipGest`, `anagVis`, `creaDeal`, `utentiGest`, `registroVis`, `daSistemare`, `cestinoAutori`, `pipeline`); offline `pw` = `{s, h, it}` (sale, impronta, iterazioni); online `accesso` |
| `crm_registro` | dato | `utenti.js` (offline), `db.js` (online, in lettura) | `[{q, u, k, p, a, b}]`: quando, chi, chiave o tabella, percorso, prima, dopo; ultime 6.000 |
| `crm_cestino` | dato | `utenti.js` (per `crm.js`, `azioni.js`, `anag.js`) | `[{id, tipo (deal, azione, az, ct), rif, t, q, u, m, stato (cestino, ripristinato), rq, ru, …}]`; per i deal `resp`, `collab`, `na`, `cd`; per le anagrafiche `snap`; per le azioni `der` |
| `crm_ut_v2` | dato | `utenti.js` | Segno della sistemazione delle persone (§8) |
| `crm_anag` | dato | `anag.js` | `{az, ct, canc: {az, ct}, leg: {"azienda␁contatto": {man, rim, ruolo, princ, att, dal, al}}, seq}` |
| `crm_azioni` | dato | `azioni.js` | `{nuove: [azioni create], ov: {idAzioneImportata: campi cambiati}, seq}` |
| `crm_azdata_v1` … `crm_azdata_v7` | dato | `azioni.js` | Segni delle sette sistemazioni delle azioni (§8) |
| `crm_vista` | preferenza | `crm.js`, `utenti.js` | `{vista, pipP, fl: {cat, pip, sta, res, esi}}` |
| `crm_gruppi` | preferenza | `crm.js` | `{elenco: [g1, g2], bacheca: [g1, g2]}` |
| `crm_amb` | preferenza | `crm.js` | Ultima pipeline scelta nel selettore della vista Pipeline |
| `crm_progresso` | preferenza | `crm.js` | `tacche`, `frecce` o `nessuno` |
| `crm_menu` | preferenza | `crm.js` | `aperto` o `chiuso` |
| `crm_ordcol` | preferenza | `crm.js` | `{campo: [chiavi…]}`: ordine delle colonne della Bacheca |
| `crm_area` | preferenza | `anag.js`, `azioni.js`, `utenti.js` | Ultima area: `deal`, `azioni`, `ct`, `az` |
| `crm_outlook_deal` | dato | `outlook.js` (solo online) | `{idEvento: idDeal}`: eventi creati con «Collega a Deal» in questo browser |
| `crm_outlook_nascosti` | preferenza | `outlook.js` (solo online) | `1` = «Mostra nascosti» acceso nel pannello «Calendari» |
| `crm_outlook_chiuso` | preferenza | `outlook.js` (solo online) | `1` = gruppo dell'account chiuso nel pannello «Calendari» |
| `crm_outlook_lato` | preferenza | `outlook.js` (solo online) | `cal` = aperto «Calendari» (e chiusi i «Filtri»); altrimenti aperti i «Filtri» |
| `crm_outlook_nome_account` | preferenza | `outlook.js` (solo online) | nome dell'account Outlook nel pannello «Calendari», scelto dalla persona (assente = l'indirizzo) |
| `crm_outlook_modo` | preferenza | `outlook.js` (solo online) | `task`, `tutti` o `mio`; assente = `task` |
| `crm_az2` | preferenza | `azioni.js` | `{vista, m, fut, vis, fs, v3}`; `vista` si scrive ma non si rilegge (l'area si apre su Agenda) |
| `tema` | preferenza | `stile-paolo.js` (letta anche dallo script in testa a `CRM.html`) | `light`, `sabbia`, `salvia`, `dark`; assente = segue il sistema operativo |
| `crm_auth` | accesso | `db.js` | Sessione di Supabase: `{access_token, refresh_token, expires_at, email}` |

Cancellate all'avvio se presenti, non più usate: `crm_utente` (`utenti.js`), `crm_az_vista`, `crm_az_cf`, `crm_azp_lay` (`azioni.js`).

### 7.2 `sessionStorage`

| Chiave | Scritta da | Contenuto |
|---|---|---|
| `crm_sessione` | `utenti.js`, `db.js` | Codice della persona che sta usando il CRM, finché il browser resta aperto |
| `crm_dopo_login` | `utenti.js`, `db.js` | Segno «appena entrato»: al caricamento successivo `utenti.js` porta all'area Deal, vista Pipeline, e lo toglie |

### 7.3 Online: le chiavi in memoria

- `db.js` ha l'elenco `DATI` (25 chiavi: le 24 «dato» della tabella sopra più `crm_utente`). Per queste `installaMemoria` devia `getItem`, `setItem` e `removeItem` del `localStorage` su un oggetto in memoria (`MEM`): i dati offline salvati nello stesso browser non vengono né letti né toccati, e alla chiusura della scheda la memoria si perde.
- Ogni `setItem` di una chiave in memoria che cambia il valore fa partire un salvataggio (`programma`), tranne `crm_registro`.
- Preferenze, `tema`, `crm_auth` e `sessionStorage` restano nel browser vero, come offline.
- `utenti.js` aggiunge sopra il suo aggancio del registro, che online non scrive righe (`annota` esce subito: il registro lo scrive il database).

## 8. Sistemazioni dei dati una tantum

Ognuna gira una volta per browser, lascia un segno e non gira più. Online `db.js` mette già tutti i segni in memoria (`crm_split_v1`, `crm_ut_v2`, `crm_azdata_v1…v7`, `seedCat` e `attivati` dentro `crm_pipe`): nessuna sistemazione gira sui dati del database.

| Dove | Segno | Cosa fa |
|---|---|---|
| `crm.js`, all'avvio | nessuno (si ripete senza effetto) | Nelle chiavi salvate sostituisce «Senza etichetta» con «Non assegnati». |
| `crm.js`, all'avvio | `PP.seedCat` | Assegna le categorie iniziali ad alcune pipeline e crea una pipeline nuova di categoria Location con gli stati di un'altra. |
| `crm.js`, all'avvio | `PP.attivati` | Inserisce lo stato «Attivati» al secondo posto in ogni pipeline già personalizzata. |
| `crm.js`, `separaPipeline` | `crm_split_v1` (quanti deal) | I deal importati con più pipeline: l'originale tiene la prima, per le altre nasce una copia (`copia_di`). |
| `crm.js`, all'avvio | nessuno (controlla il cestino) | I deal eliminati che non sono nel cestino vi entrano una volta. |
| `anag.js`, `sync` | nessuno | Tipi e dimensioni delle aziende con la maiuscola («ente» diventa «Istituzione»). |
| `anag.js`, all'avvio | nessuno (controlla il cestino) | Aziende e contatti eliminati che non sono nel cestino vi entrano una volta. |
| `utenti.js` | `crm_ut_v2` | Porta una seconda persona a superamministratore e mette le impronte delle due password iniziali. |
| `azioni.js` | `crm_azdata_v1` | Azioni da fare senza data: oggi alle 23:00. |
| `azioni.js` | `crm_azdata_v2` | Ricevute future o da fare: completate, con data non futura. Completate con data futura: data di esecuzione o adesso. |
| `azioni.js` | `crm_azdata_v3` | Vecchie note di forzatura (`deriv: "forza"`): diventano Revisioni (`tipo: "forz"`). |
| `azioni.js` | `crm_azdata_v4` | Ricevute: chiuse se già seguite da un'azione, altrimenti in attesa di risposta (campo `chiusa`, poi tradotto dalla v6). |
| `azioni.js` | `crm_azdata_v5` | Ogni uscita completata e ogni ricevuta chiusa viene legata all'azione successiva del deal (`lega`). |
| `azioni.js` | `crm_azdata_v6` | Traduce i campi del vecchio modello (`esito`, `chiusa`, `chiusaDa`, `ripresa`, `origA`) in collegamenti e li toglie. |
| `azioni.js` | `crm_azdata_v7` | Catena: ogni azione completata e non gestita viene legata alla successiva del deal; resta «manca follow-up» solo l'ultima. |

## 9. `db.js`: il collegamento al database

Le tabelle, i campi, le funzioni e le regole del database sono in `SCHEMA.md`; Cloudflare, Supabase Auth, la funzione `crm-accessi` e la pubblicazione in `VERSIONE_ONLINE.md`.

### 9.1 Parametri dell'indirizzo

| Parametro | Effetto |
|---|---|
| `?schema=<nome>` | Usa un altro schema del database (per esempio `prova`); l'avviso in basso lo dice. |
| `?vedicome=<codice>` | «Vedi come»: ogni chiamata porta l'intestazione `x-crm-vedi-come`; sola visualizzazione (§9.6). |
| `?utente=<sigla>` | Solo in un browser guidato dalle prove (`navigator.webdriver`): non forza la vista Pipeline dopo l'accesso. |
| `?recupero=1` | Solo nelle prove: accende «Password dimenticata?» anche se `config.js` lo tiene spento. |

### 9.2 Accesso e lettura

1. Se c'è una sessione (`crm_auth`) parte `avvia`, altrimenti `login` mostra la schermata di accesso (`#dbV`: email e password; con `recuperoPassword` anche il recupero con codice via email, funzione `recupero`). `rinnova` rinnova il token 90 secondi prima della scadenza.
2. `avvia`: `crm_collega_utente()` dà l'id della persona collegata all'account (nessuna = errore «non corrisponde a nessun utente attivo»).
3. `leggiAcc`: legge `utenza`; se la tabella non c'è, si resta sul modello senza utenze. Se c'è, legge anche `utenza_persona`, `pipeline_accesso`, `ruolo_parete`, `messaggio` e, solo per il superamministratore, `eccezione`. Il superamministratore lo dice l'utenza (`superadmin`).
4. `leggiTutto`: tutte le 25 tabelle di `TABELLE`, a pagine di 1.000 righe (`tutta`), più `crm_deal_altri()`, `crm_cestino_ripristini()` e il registro: il superamministratore legge le ultime 6.000 righe della tabella `registro`, gli altri `crm_registro_mio()`.
5. `costruisci` (§9.3), `preparaId` (mappe tra chiavi della pagina e id del database), `preparaAcc` (`CRM_DB.acc`), `installaMemoria` (§7.3), `crm_sessione`; poi `caricaParti` (§2.2).
6. A parti caricate: avviso `#dbSola`, fotografia di partenza `BASE` (§9.4), numero di partenza per l'uso in due (§9.7).

### 9.3 Dalle tabelle alla forma della pagina (`costruisci`)

| Dal database | Alla pagina |
|---|---|
| `pipeline`, `pipeline_stato`, `pipeline_categoria` | `crm_pipe` (stati con tipo e durata massima `g`, categoria, creatore `cd`); `CRM_PIPECD` |
| `utente`, `utente_visibilita`, `utente_pipeline`, `utenza` | `crm_utenti` (codice come `id`; `accesso` vero se un'utenza della persona ha un account) |
| `deal` con `idm` (importati da Mokapen) | `CRM_DATI.deals` |
| `deal` senza `idm` (creati, copie) | `crm_nuovi` |
| `deal_collaboratore`, `deal_azienda`, `deal_contatto`, `deal_etichetta` | `collab` (e `ruoli` con il modello delle utenze), `az`, `ct`, `tag` |
| `deal.stato_dal`, standby, chiusura, `posizione`, `eliminato_il` | `crm_quando`, `crm_sosp`, `crm_chiusure`, `crm_ordine`, `crm_eliminati` |
| `azienda`, `contatto`, `recapito`, `indirizzo`, `valutazione`, `azienda_progetto`, `rapporto_social`, `consenso` | `crm_anag`, con il nome come chiave (contatti: nome + cognome) |
| `azienda_contatto` | `crm_anag.leg`: i legami del database diventano «a mano»; quelli che la pagina ricaverebbe dai deal ma il database non ha diventano «tolti» |
| `azione` e tabelle collegate | `crm_azioni.nuove`, tutte con il codice `AC-…` (nel database non c'è differenza tra importate e create) |
| righe eliminate di deal, azioni (con motivo), aziende, contatti, più i ripristini | `crm_cestino` |
| `registro` | `crm_registro` (`k` = tabella, `p` = «riferimento › campo» con codici, nomi e titoli al posto degli id; righe del superamministratore come `@super`) |
| `crm_deal_altri()` | `CRM_DB.altri` |

`crm_spostamenti`, `crm_campi` e `crm_forzature` partono vuote: online stato e campi arrivano già aggiornati dentro i deal. Gli orari si convertono nell'ora di Roma (`roma`, `romaS`) e, al ritorno, in ora assoluta (`isoRoma`). Nomi doppi di aziende o contatti finiscono in un avviso nella console.

### 9.4 Scrittura per differenze

- **Fotografia di partenza.** A pagina caricata `BASE = righe()`: lo stato della pagina come righe delle tabelle.
- **Dopo ogni gesto.** Le scritture delle chiavi in memoria si raccolgono per 40 ms (`programma`), poi `salva`: `righe()` ricalcola le righe, `differenze(BASE, nuove)` produce le operazioni (`ins`, `upd`, `del`), e una sola chiamata `crm_salva(ops)` le manda tutte. Il database applica tutto o niente, con le regole di chi è entrato. Un salvataggio alla volta; quello che arriva nel frattempo si fa subito dopo.
- **Chiavi delle righe** (`preparaId`, mappa `ID`): deal e azioni per id della pagina; aziende e contatti per nome; persone per codice; pipeline e categorie per nome; stati per ruolo (`prospect`, `attivati`, `win`, `fail`) o, senza ruolo, per nome; recapiti, indirizzi, valutazioni per proprietario e valore; tabelle di legame per le loro colonne (`CHIAVI`).
- **Record nuovi.** Viaggiano con un nome provvisorio (`tmp`); il database restituisce id e codice (`CODICI`), che `db.js` ricorda. La pagina tiene l'id provvisorio (`NUOVO-…`, `AZ-N…`) fino al ricaricamento. I riferimenti a un record nato nella stessa chiamata si risolvono con `{tmp}`; `copia_di_deal_id` e `chiusura_azione_id` verso record nuovi si scrivono in un secondo passo della stessa chiamata.
- **Ordine delle operazioni.** Tabelle nell'ordine `TAB_ORD` (prima categorie, pipeline, stati, persone; per ultime le azioni); eliminazioni in ordine inverso; i deal originali prima delle copie. Quando cambia il responsabile, le aggiunte al team di quel deal vanno prima. Se chi passa la mano non resta nel team («Disconnettimi»), nella stessa chiamata si aggiunge a supporto in testa e si toglie in coda.
- **Eliminazioni.** Deal, azioni, aziende e contatti eliminati restano righe del database segnate eliminate (`eliminato_il` / `eliminata`), ricostruite dall'ultima fotografia con le loro righe collegate. Una riga che sparisce dalla pagina senza essere segnata eliminata diventa una `del` (per esempio «Annulla» subito dopo una creazione): se è permessa lo decide il database.
- **Versioni.** Per le tabelle con versione (`CON_VER`) ogni modifica porta la versione letta (`VER`); il database rifiuta se nel frattempo la riga è cambiata.
- **Scritture di `accessi.js`.** Utenze, persone gestite, pipeline assegnate, messaggi letti, eccezioni viste: `salvaAcc`, dopo la fine degli altri salvataggi, in una `crm_salva` a sé. Veto, sblocco e svuotamento del cestino sono funzioni a sé (`crm_veto`, `crm_sblocca`, `crm_svuota_cestino`).
- **Accessi.** `impostaAccesso` aspetta la fine dei salvataggi e chiama la funzione dei server `crm-accessi` (`/functions/v1/crm-accessi`).

### 9.5 Errori, conflitti e avvisi

L'avviso in basso `#dbSola` (`statoSalva`):

| Stato | Testo | Cosa succede |
|---|---|---|
| ok | «Salvato» (più «· database di prova» fuori da `public`) | — |
| in corso | «Salvataggio…» | — |
| senza rete | «Modifiche in attesa: nessuna connessione, riprovo» | si riprova ogni 5 secondi; la modifica non si perde |
| bloccato | «NON SALVATO: … · clic per ricaricare» | conflitto (`CONFLITTO`: «qualcun altro ha cambiato gli stessi dati»), permesso mancante (`PERMESSO` o regola di riga) ; da qui non si salva più finché non si ricarica |
| errore interno | «NON SALVATO: errore interno (…) · riprovo alla prossima modifica; clic per ricaricare» | la pagina non riesce a preparare il salvataggio (per esempio «riferimenti non risolti»); non è partito nulla, quindi alla modifica successiva si riprova e, se riesce, torna «Salvato» |
| altri | «Altre persone hanno modificato il CRM · clic per ricaricare» | vedi §9.7 |
| Vedi come | «Vedi come: sola visualizzazione · questa modifica NON viene salvata» | — |

Chiudendo la scheda con un salvataggio in corso o in attesa il browser chiede conferma (`beforeunload`). Un token scaduto riporta alla schermata di accesso.

### 9.6 «Vedi come»

- Lo apre il superamministratore dal menu della sigla (`utenti.js`, `vediCome`): una scheda nuova con `?vedicome=<codice>`. Offline, senza database, `vediCome` cambia persona nella stessa scheda.
- `db.js`: intestazione `x-crm-vedi-come` su ogni chiamata (`rest`); il database applica le regole di quella persona e rifiuta ogni scrittura. `programma` e `salva` non mandano nulla; `salvaAcc` rifiuta.
- Barra in cima `#dbVC` (classe `body.vedi-come`, che abbassa la pagina di 36 px), titolo della scheda «VEDI COME …»; «Esci» e «Chiudi questa scheda» chiudono la scheda (`chiudiVC`) senza uscire dall'accesso.
- `CRM_DB.solaLettura` vero: `CRM_UT.modifica` restituisce sempre falso, `accessi.js` spegne ogni comando, `azioni.js` mostra il messaggio di sola visualizzazione.

### 9.7 Uso in due

All'apertura `crm_ultima_altrui()` dà il numero dell'ultima riga di registro scritta da altri. Tornando sulla finestra e ogni 2 minuti (`controllaAltri`, solo senza salvataggi in sospeso) lo si richiede: se è cresciuto, l'avviso passa a «Altre persone hanno modificato il CRM · clic per ricaricare». Non c'è aggiornamento automatico dei dati.

## 10. Annulla

- Ogni modifica mostra `toast(messaggio, annulla)`: il pulsante «Annulla» o Ctrl+Z eseguono la funzione `annulla` (solo l'ultima).
- **Deal** (`crm.js`): prima della modifica si fotografano solo i dati toccati (`clona`, `foto`/`ripFoto`, copie di `mod`, `campi`, `quando`, `chius`, `ord`); l'annullamento li rimette, toglie l'eventuale Revisione (`annullaForz`) e la nota del fail, e ridisegna.
- **Azioni** (`azioni.js`): `opera(messaggio, funzione)` fotografa tutto `ST` (`istantanea`) e l'annullamento lo rimette (`ripristina`).
- **Operazioni miste** compongono le funzioni: le voci di `CRM_API` e `CRM_AZ` che cambiano dati restituiscono la loro funzione di annullamento (`impostaStandby`, `fail`, `colloca`, `assegnaResp`, `eliminaMolti`, `datiMolte`).
- **Cestino**: l'annullamento di un'eliminazione toglie anche la voce del cestino (`CRM_UT.annullaCest`).
- **Online** l'annullamento è una modifica come le altre: rimette le chiavi, e `db.js` salva la differenza.

## 11. Parole a video e nomi nel codice

| A video | Nel codice |
|---|---|
| DA FARE / COMPLETATA | `esec`: `pianificata` / `fatta`; nel database `stato`: `da_fare` / `completata` |
| In ritardo | `fase(a) === "da_confermare"`, `ritardo(a)` |
| Programmata | `progr(a)` |
| In attesa di risposta | `inAp(a)` |
| Manca follow-up | `manca(a)` |
| Uscita / Entrata | `dir`: `out` / `in`; nel database `direzione`: `uscita` / `entrata` |
| Standby | `sosp`, `sospeso(d)`, `crm_sosp`, classe `.sosp`; voce di tendina `stb` |
| Revisione | tipo `forz`, `creaForz`, `registraForz`, `crm_forzature` |
| Aperto / Standby / Vinto / Perso (tendina «Stato del deal») | `aperta`, `stb`, `vinto`, `perso` |
| Win / Fail | tipo di stato `vinto` / `perso`; ruolo dello stato nel database `win` / `fail` |
| Deal scaduto (etichetta) | `k: "scad"`, classe `det scaduto` |
| DATA PRESUNTA | `datAuto`; nel database `data_presunta` |
| Area Azioni | `AZ2`, `az2On`, `#mAz2`, `mostra2`, `disegna2` |
| Agenda / Settimana / Mese | `ag2` / `sett2` / `cal2`; pulsanti `#bAz2A` / `#bAz2S` / `#bAz2M` |
| Da gestire / Gestite (Agenda) | colonne `att` / `fatta` in `ag2` |
| Pannello azione | `#azP`, `PN`, `pdlg` |
| Lista azioni associate | `#azSto`, `.azp-sl` |
| Non assegnati | `NA` (`crm.js`), `NA_PIPE` (`utenti.js`), `NA_NOME` (`db.js`); pipeline `speciale` nel database |
| Persona / Utenza | voce di `crm_utenti` e riga di `utente` / riga di `utenza` (`A.utenze`, `Z`) |
| Team: Collaboratore / A supporto | `collab` con `ruoli[nome] === "collaboratore"` / `collab` senza; nel database `deal_collaboratore.ruolo` |
| Persone e accessi | `#accUtD` (con le utenze), `#utD` (senza) |
| Deal di altri | `CRM_ANAG.altri`, `IX.altri`, `CRM_DB.altri` |
| Superadmin | `ruolo: "superadmin"` (persone), `utenza.superadmin` |

## 12. Regole per chi modifica il codice

1. Dopo ogni modifica: `node --check` sul file e le prove della parte toccata (`GUIDA_PROVE.md`). Le versioni dei file le conserva git (`CLAUDE.md` §0).
2. Dentro una IIFE una funzione nuova con un nome già usato sostituisce la vecchia senza errori: prima di scegliere un nome, cercarlo nel file. Oggi nessun file ha due funzioni con lo stesso nome al primo livello.
3. **Una chiave di dati nuova** va aggiunta: in `utenti.js`, `DATI`, se deve finire nel registro offline; in `db.js`, `DATI`, altrimenti online finisce nel browser vero invece che in memoria; in `db.js`, `costruisci` e `righe`, se deve leggere e scrivere il database.
4. **Una tabella nuova** letta dalla pagina va in `db.js`: `TABELLE` (lettura), `TAB_ORD` (ordine di scrittura), `CHIAVI` o `CON_ID`/`CON_VER` (come si riconosce la riga). Per il database vedi `SCHEMA.md`.
5. **Una sistemazione dei dati nuova**: nome nuovo (`crm_azdata_v8`…), in coda alle altre, mai modificare quelle esistenti (dove sono già passate non ripassano); online va messo il suo segno nella memoria di `costruisci`, altrimenti girerebbe sui dati del database a ogni apertura.
6. **Le chiavi salvate non si rinominano.**
7. I `<script>` in fondo a `CRM.html` sono controllati da `strumenti/prepara_sito.py` e `strumenti/supabase/genera_online.py`; dopo ogni modifica a `CRM.html` si rigenera `CRM_online.html`.
8. Le regole di permesso stanno nel database; `utenti.js` e `accessi.js` ne rifanno il calcolo solo per i comandi della pagina: una regola nuova va scritta in entrambi i posti.
9. Niente nomi di classe corti che somigliano a pubblicità (`scad`, `ad`, `ads`, `banner`, `sponsor`…): i filtri dei blocchi pubblicità li nascondono.
10. Colori, spazi e tempi nel CSS: con i token dello stile (`STILI.md`).
11. Una funzione pubblica, un evento, una chiave salvata o una sistemazione dei dati nuovi si scrivono in questo documento.

## 13. Misure (10/12/2026)

**Righe dei file** (`wc -l`)

| File | Righe |
|---|---|
| `crm.js` | 1811 |
| `azioni.js` | 1262 |
| `db.js` | 776 |
| `utenti.js` | 515 |
| `anag.js` | 416 |
| `accessi.js` | 361 |
| `dasistemare.js` | 109 |
| `outlook.js` | 332 |
| `stile/stile-paolo.js` | 293 |
| `config.js` | 13 |
| `crm_dati.js` | 1 |
| `crm.css` | 1191 |
| `stile/stile-paolo.css` | 433 |
| `crm-colori.css` | 39 |
| `CRM.html` | 225 |
| `CRM_online.html` | 221 |
| JavaScript del programma (senza `crm_dati.js` e `config.js`) | 5801 |

**Altri numeri**

| Cosa | Quanti |
|---|---|
| Prove della pagina `strumenti/verifica_crm_*.py` | 58 |
| Prove del database e della pagina online `strumenti/supabase/prova_*.py` | 18 |
| Chiavi `localStorage` in uso | 37: 24 dati, 12 preferenze (compreso `tema`), `crm_auth`; più 4 cancellate all'avvio |
| Chiavi `sessionStorage` | 2 |
| Chiavi tenute in memoria online (`db.js`, `DATI`) | 25 |
| Finestre `<dialog>` | 23: 19 in `CRM.html`, 4 create da `accessi.js` |
| Voci degli oggetti pubblici | 198: `CRM_API` 32, `CRM_AZ` 37, `CRM_ANAG` 25, `CRM_UT` 35, `CRM_DS` 6, `CRM_DB` 22, `CRM_ACC` 28, `CRM_OUTLOOK` 13 |
| Tabelle lette da `db.js` | 25, più 5 o 6 del modello delle utenze |
| Tipi di azione | 15 (14 scelti a mano, più la Revisione) |
| Sistemazioni dei dati con segno | 11 (`seedCat`, `attivati`, `crm_split_v1`, `crm_ut_v2`, `crm_azdata_v1…v7`) |

Cosa manca: vedi `CODA_PRODUZIONE.md`.
