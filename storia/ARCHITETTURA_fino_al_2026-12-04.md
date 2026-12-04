# CRM Citiculture — architettura

Scritto il 29/11/2026 leggendo il codice (`crm.js` 1479 righe, `azioni.js` 1076, `anag.js` 371, `utenti.js` 282, `crm.css` 1031, `crm-colori.css` 37, `CRM.html` 218, `stile/stile-paolo.js` 292, `stile/stile-paolo.css` 433; numeri di `crm.js`, `azioni.js` e `stile/` aggiornati il 29/11 dopo i menu del tasto destro su deal e azioni). I numeri di riga valgono per questa versione: dopo una modifica vanno ricontrollati.
Cosa trovi qui: file, moduli, funzioni pubbliche, eventi, dati salvati nel browser, sistemazioni automatiche dei dati. Le regole di comportamento sono in `MODELLO_E_REGOLE.md`; le ragioni delle scelte e gli errori da non ripetere in `GUIDA_CRM.md`.

## 1. In breve

- **Una pagina statica.** Si apre con doppio clic su `CRM.html` (indirizzo `file://`). Nessun server, nessuna installazione, nessun passo di costruzione.
- **Dati fissi più modifiche sovrapposte.** `crm_dati.js` contiene i deal importati da Mokapen e non viene mai modificato. Tutto ciò che l'utente cambia sta in `localStorage`, in chiavi separate, e le funzioni di lettura sovrappongono le modifiche ai dati fissi.
- **Quattro file di logica**, caricati in quest'ordine: `stile-paolo.js` (componenti comuni), `crm.js` (deal), `anag.js` (contatti e aziende), `azioni.js` (azioni). Ognuno degli ultimi tre è una funzione immediata (IIFE): niente variabili globali, tranne tre oggetti pubblici: `window.CRM_API`, `window.CRM_ANAG`, `window.CRM_AZ`.
- **Un solo utente, un solo browser.** Non c'è login; due persone su due computer non vedono gli stessi dati. Il passaggio a un database condiviso è descritto in `PASSAGGIO_PYTHON_SUPABASE.md`.

## 2. File e cartelle

| File | Righe | Ruolo |
|---|---|---|
| `CRM.html` | 218 | Scheletro della pagina: aree, barre, 14 finestre `<dialog>`. Imposta il tema prima del disegno. |
| `crm_dati.js` | 1 | `window.CRM_DATI = {meta, deals}`: 389 deal del report Mokapen del 28/10/2026. Generato, non si modifica a mano. |
| `stile/stile-paolo.css`, `stile/stile-paolo.js` | 433, 292 | Design system di Paolo: token, temi, avvisi, finestre, menu, icone, scorciatoie. Sono copie (fonte: `Desktop\calendario-unificato\stile`) con aggiunte fatte qui, per esempio i livelli delle finestre del 27/11: non sovrascriverle con la fonte senza confrontarle. |
| `crm-colori.css` | 37 | Colori con un significato nel CRM (etichette, Revisione, colonne…), unico posto (29/11). Vedi `STILI.md`. |
| `crm.css` | 1031 | Componenti propri del CRM; usa solo variabili. Mappa e regole in `STILI.md`. |
| `crm.js` | 1479 | Area Deal: dati, pipeline, filtri, tre viste, scheda, chiusure, avvisi. Espone `CRM_API`. |
| `utenti.js` | 282 | (29/11) Utenti: chi usa il CRM, ruoli, visibilità dei deal (`vede`), registro di chi ha fatto cosa, cestino; finestre Chi sei, Utenti, Registro, Cestino. Si carica prima di `crm.js`. Espone `CRM_UT`. Regole: `MODELLO_E_REGOLE.md` §11. |
| `dasistemare.js` | 101 | (29/11 sera) Area «Da sistemare» dei superamministratori (`MODELLO_E_REGOLE.md` §11.12): finestra `#dsD`, gruppi, operazioni in blocco, numero sulla rotellina. Si carica dopo `azioni.js`. Espone `CRM_DS` (`apri`, `conta`, `gruppi`). |
| `anag.js` | 371 | Aree Contatti e Aziende. Espone `CRM_ANAG`. |
| `azioni.js` | 1076 | Registro delle azioni, pannello azione, area Azioni, sistemazioni dei dati. Espone `CRM_AZ`. |
| `CRM_DATI.xlsx` | — | Gli stessi dati di `crm_dati.js` in fogli, per guardarli. Generato. La pagina non lo legge. |
| `strumenti/genera_crm.py` | 207 | Rigenera `crm_dati.js` e `CRM_DATI.xlsx` dall'ultimo `REPORT_OPPORTUNITA_MOKAPEN_*.csv` in `07. COMMERCIALE/02 - COMMERCIALE/CHECK CRM - PAOLO`. |
| `strumenti/esegui_prove.py`, `strumenti/verifica_crm_*.py`, `strumenti/chkshim.py` | — | L'esecutore e le 52 prove (`GUIDA_PROVE.md`). `strumenti/stili/`: strumenti di verifica degli stili (`STILI.md` §6). |
| `strumenti/*.bak` | — | 234 copie di sicurezza del codice. `strumenti/archivio/<data>/`: copie complete funzionanti. `strumenti/obsoleti/`: prove ritirate. `strumenti/doc_prima_*/`: documenti prima delle revisioni. |
| `verifica/`, `strumenti/shot/`, `strumenti/verifica/` | — | Immagini prodotte dalle prove. |
| `demo/` | — | Prove di stile del 20/11, prima della scelta. |
| `_to_delete/`, `strumenti/_to_delete/` | — | File di lavoro messi da parte per essere cancellati da Paolo. |

Ordine di caricamento in `CRM.html`: `stile-paolo.css` → `crm-colori.css` (dal 29/11) → `crm.css` → `crm_dati.js` → `stile-paolo.js` → `utenti.js` (dal 29/11) → `crm.js` → `anag.js` → `azioni.js` → `dasistemare.js` (dal 29/11 sera). `anag.js` e `azioni.js` cominciano con `var API = window.CRM_API; if (!API) return;`: senza `crm.js` non fanno nulla. `azioni.js` usa anche `window.CRM_ANAG`.

## 3. La pagina (`CRM.html`)

- **Colonna delle aree** `.rail`, sempre visibile: `#rDeal`, `#rAzioni`, `#rContatti`, `#rAziende`, `#rTeam` (inerte, `aria-disabled`).
- **Barra laterale** `<aside>`: titolo; per i deal il selettore di vista `#vista` (tre pulsanti su una riga: `#bElenco`, `#bPipeline`, `#bBacheca`), «Visualizza per» `#grp` (`#g1`, `#g2`), filtri `#chkList`, «Azzera filtri» `#azz`; per le altre aree `#azSide2` e `#anagSide`; in fondo il tema `#tema`.
- **Tre `<main>`**, uno visibile alla volta: quello dei deal (barra con `#menuToggle`, selettore pipeline `#amb`, ingranaggio `#gestPip`, ricerca `#fQ` con «Cerca per» `#fScope` e conteggio `#conta`, tacche `#tacche`, navigazione `#navCol`, «Nuovo deal» `#nuovo`; sezioni `#vElenco`, `#vPipeline`, `#vBacheca`; barra in basso `#bar`), quello delle azioni `#mAz2` (ricerca `#az2Q`, viste `#bAz2A` Agenda, `#bAz2S` Settimana, `#bAz2M` Mese, «Azione» `#az2Nuovo`, sezione `#vAz2`), quello delle anagrafiche `#mAnag` (ricerca `#aQ`, `#aNuovo`, sezione `#vAnag`).
- **Finestre** (`<dialog>`, tutte non modali, aperte con `openDialog`), con il loro livello:

| Finestra | Livello | A cosa serve | Chi la gestisce |
|---|---|---|---|
| `#sch` | 50 | Scheda del deal (con la barra `#schBar`) | `crm.js` |
| `#nuovoD` | 50 | Nuovo deal | `crm.js` |
| `#spD` | 50 | Sposta o duplica in un'altra pipeline | `crm.js` |
| `#pipD` | 50 | Gestione delle pipeline | `crm.js` |
| `#catD` | 50 | Gestione delle categorie | `crm.js` |
| `#anagD` | 50 | Scheda di un contatto o di un'azienda | `anag.js` |
| `#azP` | 60 | Pannello azione (azione aperta, modulo, lista azioni associate) | `azioni.js` |
| `#relD` | 60 | «Presente in altri deal» | `crm.js` |
| `#chiuD` | 70 | Chiusura del deal (motivo, cifra) o riapertura | `crm.js` |
| `#ncD`, `#naD` | 70 | Nuovo contatto, nuova azienda al volo | `azioni.js` |
| `#rsD` | 70 | Registra risposta / fail | `azioni.js` |
| `#avD` | 80 | «Attenzione»: forzatura con motivo obbligatorio | `crm.js` |
| `#cfD` | 80 | Conferma «Segna come completata» / «Gestisci l'azione» | `azioni.js` |

**Livelli e primo piano** (`stile-paolo.js`, righe 266–292). Il livello di ogni finestra è lo `z-index` del CSS, letto una volta all'avvio. Tra le finestre aperte sta davanti quella di livello più alto e, a parità, l'ultima aperta. Dallo stesso ordine dipendono lo `z-index` reale, il bordo (`.sopra` / `.sotto`), lo spegnimento del resto (`body.con-fin`) e il tasto Esc: `window.dialogInCima()` restituisce la finestra davanti.

## 4. Componenti comuni (`stile/stile-paolo.js`)

Funzioni globali usate da tutti i moduli: `applyTheme(tema)`, `toast(messaggio, annulla, ms)` (l'avviso con «Annulla», anche Ctrl+Z), `hideToast()`, `nudge(elemento)` (la scossa), `snapshot(form)` e `guardClose(dialog, form, barra)` (modifiche non salvate), `openDialog(dlg, {x, y})`, `makeDraggable(dlg)`, `openMenu(evento, titolo, voci)` (menu del tasto destro, con sottomenu `sub:`; ogni voce accetta `hint` (suggerimento a destra), `danger` (rossa), `disabled` (visibile ma spenta, saltata dalle frecce; una voce spenta con `sub` non apre il sottomenu), anche nei sottomenu dal 29/11; il titolo può essere `{text, tag}`: testo a sinistra ed etichetta a destra, classi `.ctx-tt` e `.ctx-tag`) e `closeMenu()`, `isTyping(evento)`, `shortcuts(mappa)`, `renameInPlace(…)`, `pageError(messaggio)`, `icon(nome, classe)` con l'elenco `ICONS` (ogni modulo vi aggiunge le proprie icone con `Object.assign(ICONS, …)`), `window.dialogInCima()`. Costanti: `TEMI` (`light`, `sabbia`, `salvia`, `dark`), `PAGE_VERSION`.
Questo file usa JavaScript moderno (`const`, `let`, parametri predefiniti); `crm.js`, `anag.js` e `azioni.js` sono scritti in stile ES5 (`var`, `function`).

## 5. `crm.js`: mappa delle sezioni

| Righe | Sezione | Funzioni e dati principali |
|---|---|---|
| 1–28 | Icone e utilità | `D`, `M`, `deals`, `TIPO`, `iso`, `OGGI`, `$`, `esc`, `byId`, `it` |
| 29–63 | Pipeline personalizzabili | `NA` («Non assegnati»), `PP` (`crm_pipe`), `pipNomi`, categorie (`CAT_BASE`, `CAT_MAX`, `catP`), `defP`, `statiP`, `ricostruisciTIPO`, `mapBase`, `statoValido` |
| 64–82 | Stato per deal e pipeline | `mod` (`crm_spostamenti`), `st(d, p)`, `quando` (`crm_quando`), `setSt`, `forzaSt` |
| 83–92 | Campi modificati | `campi` (`crm_campi`), `KCAMPI`, `applicaCampi`, `setCampo` |
| 93–153 | Standby, ordine, stato dell'interfaccia, ricerca | `sosp` (`crm_sosp`), `sospeso`, `ord` (`crm_ordine`), `stati`, `esito`, `S`, `prepara`, `nuovi` (`crm_nuovi`), `elim` (`crm_eliminati`, deal eliminati tolti da `deals` al caricamento), `ctx`, `filtrati` |
| 154–198 | Filtri laterali a caselle | `riempiChk`, `aggiornaDati` |
| 199–297 | Elenco e motore dei raggruppamenti | `CAMPIG`, `chiavi`, `ordinaCol` (`crm_ordcol`), `disegnaElenco` |
| 298–354 | Pipeline e Bacheca | `defCmp`, `colAll`, `disegnaPipeline`, `disegnaBacheca` |
| 355–446 | Nuovo deal e ridisegno | `apriNuovo`, `creaDeal`, **`disegna(cambioVista, cercato)`** (riga 405) |
| 447–581 | Cambi di stato, avvisi, forzature, menu del deal | `applicaChius`, `forzLog` (`crm_forzature`), `avvisi`, `mostraAv`, `confermaAv` (stessa finestra, senza motivo), `chiediAvviso`, `registraForz`, `conChiusura`, `sposta`, `posiziona`, `menuDeal` (tasto destro: Apri deal, Sposta, Duplica, Stato, Elimina), `statoSub`, `eliminaDeal` |
| 582–720 | Scheda del deal | `agganciaScheda`, `evidenzia`, «Presente in altri deal» (`relBtn`, `apriRel`), modifica (`schVals`, `schSporco`, `schEsci`, `schSalva`), `schedaCorpo`, `scheda` |
| 721–755 | Eventi della scheda | `segnaSosp`, barra `#schBar`, `dlg.tryClose` (29/11: tolti i resti del vecchio interruttore Standby, voce AN) |
| 756–820 | Chiusure e tempo nello stato | `chius` (`crm_chiusure`), `chiediChiusura`, `bloccoChiusura`, `giorniStato`, `scadTxt` (scadenza del deal), `obTxt` (obiettivo economico), `etD`, `etH`, `etC` (etichetta del deal sulla tessera e colore della tessera, 29/11; al posto di `fermoH`), `maxStato` (durata massima dello stato, 29/11), `ggTxt`, `fermoH` |
| 821–901 | Sposta / duplica, selettore in barra | `apriSposta`, `foto`, `ripFoto`, `riempiAmb` (`crm_amb`) |
| 902–1150 | Gestione di pipeline e categorie | `SCHEMA_BASE`, `apriPip`, `apriEd`, `rendiPip`, `validaEd`, `remapStato`, `rinominaPip`, `salvaEd`, `eliminaPip`, `rendiCat`, `salvaCat` |
| 1151–1279 | Navigazione tra le colonne, menu, gesti | `vaColonna`, `progresso`, `scrubVai`, `navStato`, `menuStile`, `menuLaterale`, `segnoFiltri` (29/11: numero dei filtri laterali attivi sul pulsante del menu, `data-nf`) |
| 1280–1419 | Nuovo deal dall'area, raggruppamenti, trascinamento in bacheca, ricerca, scorciatoie | `areaNuovo`, `preGr`, `cambiaGr`, `colDaX`, `cerca`, `azzera`, `shortcuts({1, 2, 3, n, /, m})` |
| 1420–1443 | Separazione dei deal con più pipeline | una tantum, `crm_split_v1` |
| 1444–1479 | Funzioni pubbliche | `window.CRM_API`, evento `crm-pronto` |

**Ridisegno.** `disegna()` è l'unico punto di ridisegno dell'area Deal: legge `S`, calcola `filtrati()`, mostra la vista, aggiorna tacche, selezione, scheda agganciata, barra in basso e salva `crm_vista`. Si ridisegna tutto a ogni cambio.

## 6. `anag.js`: mappa delle sezioni

| Righe | Sezione | Funzioni e dati principali |
|---|---|---|
| 1–15 | Utilità | `SEP` (separatore delle chiavi dei legami), `KEY` = `crm_anag` |
| 16–70 | Dati | `ST` (`az`, `ct`, `canc`, `leg`, `seq`), `TIPI_AZ`, `REC_T` (13 tipi di recapito), `VAL` (i tre voti), `vuotaAz`, `vuotaCt`, `sync` (crea le schede dai nomi nei deal), `indice` (deal e legami per nome), `tot` (prodotto dei tre voti) |
| 71–79 | Stato dell'interfaccia | `A`, filtri a casella `CHK` |
| 80–172 | Righe ed elenco | `righe`, `disegna` |
| 173–304 | Scheda (dal 29/11 titolo con l'angolo colorato e l'icona, `titoloAnag`) | anagrafica, valutazione, recapiti, legami, deal collegati, rapporto LinkedIn, consensi, note |
| 305–371 | Eventi dell'elenco, cambio area, funzioni pubbliche | `crm_area`, `window.CRM_ANAG` |

Aziende e contatti non hanno un file loro: nascono dai nomi scritti nei deal (`az`, `ct`). La chiave `k` di ogni scheda è il nome com'è scritto nei deal e non cambia mai, anche se il nome mostrato viene corretto. Oggi: 351 aziende, 357 contatti.

## 7. `azioni.js`: mappa delle sezioni

| Righe | Sezione | Funzioni e dati principali |
|---|---|---|
| 1–30 | Icone | icone dei tipi con la freccia di direzione; `filter` (tendina dei filtri, 29/11) |
| 31–54 | Catalogo | `TIPI` (15), `T`, `TIPIU` (i 14 che l'utente può scegliere), `comm`, `icoA` |
| 55–64 | Tempo | `adesso`, `oggi`, `plus`, `fmt`, `toLoc`, `fromLoc` (orologio del computer) |
| 65–166 | Dati e stati calcolati (dal 29/11 anche `attGG`, `ferma`: attesa massima e «AZIONE FERMA»; `ultimaAz`, `debitoAz`, `etichettaDeal`: etichetta del deal, al posto di `fermo`/`FERMO_GG`) | `ST` (`crm_azioni`: `nuove`, `ov`, `seq`), `vuota`, `tutte` (salta le azioni dei deal eliminati, 29/11), `mod`, `aggiungi`, `perDeal`, `fase`, `progr`, `inAp`, `ritardo`, `etichetta`, `prossima`, `aggiornaScad`, `FERMO_GG`, `fermo`, `senzaSeguito`, `chiuso`, `lega`, `gestitaDa`, `gestita`, `chiusaDi`, `esitoDi`, `dealAttivo`, `manca`, `nonGestite`, `servSeguito`, `confermaFatta`, `confermaGestita`, `chiediSeguito`, `riapriDa` |
| 167–251 | Operazioni | `istantanea`, `ripristina`, `ridisegnaTutto`, `opera`, `segnaFatta`, `creaForz`, `dealBox`, `gestisciDeal`, `standbyDeal`, `standbyScheda`, `apriFailRic`, `agisci` |
| 252–316 | Menu del tasto destro sulle azioni (29/11) | `percheDeal` (motivo per cui un deal non è attivo), `spostaData`, `eliminaAzione` (motivo obbligatorio, Revisione `azione_eliminata`; usata anche da «Elimina azione» del pannello), `menuAzione`, ascoltatore `contextmenu` su `[data-azr]`, `[data-azid]`, `[data-az-open]` (non dentro `#azP`) e menu «Questo giorno» sul vuoto dei giorni dell'area Azioni |
| 317–387 | Righe e tessere | `bdg`, `badge`, `partiB`, `tileCorr`, `riga`, `pipDi` |
| 388–403 | Anteprima nella scheda del deal | `mini`, `blocco` |
| 404–672 | Pannello azione | `PN`, contatti (`ctInit`, `ctRender`), `apriPannello`, `titolo`, `rendiL`, `inModulo`, `istSnap`, `sporco`, `chiudiPannello`, `applicaVista`, `rendiR`, scelta del tipo, `agg`, `salvaForm` |
| 673–738 | Nuovo contatto e nuova azienda al volo; clic globali | `apriNuovoContatto`, `apriNuovaAzienda` |
| 739–975 | Area Azioni | `AZ2` (`crm_az2`; `AZ2.fOpen` = tendina dei filtri aperta, non salvato; `AZ2.cat` = filtro Categoria, dal 29/11), `bk`, `colAg`, `FT`, `pf`, `lista2`, `filtri2` (dal 29/11 tendina dei filtri più i due interruttori), `chiudiFdd`, «Cerca per» (`SC2`, `PH2`, `testoCerca2`, select `#az2Scope`, 29/11), `lato2`, `chip2`, `sett2`, `cal2`, `ag2`, `disegna2`, eventi, trascinamento (`riapri`) |
| 976–1031 | Risposte, fail, cambio area | `apriRisposta`, `contatto`, `prossimoDi`, `dettaglioAz`, `mostra2`, `tickGiorno` (ogni minuto) |
| 1032–1076 | Funzioni pubbliche e sistemazioni dei dati | `window.CRM_AZ`, `crm_azdata_v1…v7` |

**Ridisegno.** `ridisegnaTutto()` ricalcola le scadenze dei deal (`aggiornaScad`), chiama `CRM_API.ridisegna()` e `CRM_API.rischeda()`, aggiorna la tendina del deal, l'area Azioni se è aperta e la lista del pannello. `opera(messaggio, funzione)` esegue una modifica con l'«Annulla» pronto.

## 8. Funzioni pubbliche

### `window.CRM_API` (da `crm.js`, 21 voci dal 29/11; dal 29/11 sera anche `tuttiDeals()` (anche quelli che l'utente non vede, per Contatti e Aziende), `eliminato(id)` e `ripristinaDeal(id)` per il cestino; `colloca(ids, pipeline, stato)`, `assegnaResp(ids, nome)`, `eliminaMolti(ids, motivo)` per «Da sistemare», che restituiscono l'annullamento)

| Funzione | Cosa fa |
|---|---|
| `segnoFiltri(pulsante, n)` (29/11) | Scrive sul pulsante del menu laterale il numero `n` di filtri attivi (`data-nf`, visibile solo a menu chiuso) e lo aggiunge al suggerimento; usata da `crm.js` per `#menuToggle` e da `azioni.js` per `#menuToggle4`. |
| `deals()` | L'elenco dei deal in memoria (importati, creati, copie). |
| `stato(d, p)` | Stato del deal `d` nella pipeline `p`. |
| `tipo(stato)` | `aperto`, `vinto` o `perso`. |
| `esito(d)` | Esito del deal, dal tipo del suo stato. |
| `utenti()` | `[{nome, sigla}]`. |
| `pipeline()` | Nomi delle pipeline, in ordine. |
| `categoria(p)` | Categoria della pipeline, o testo vuoto. |
| `stati(p)` | Nomi degli stati della pipeline. |
| `statiDeal(id)` | `{p, cur, stati: [{n, t}]}`: pipeline, stato attuale e stati possibili di un deal. |
| `statoPrimaChiusura(id)` | Lo stato da cui il deal è stato chiuso (campo `pr`), per riaprirlo lì. |
| `sospeso(id)` | Vero se il deal è in standby. |
| `standby(id)` | Il motivo dello standby, o `null`. |
| `impostaStandby(id, motivo)` | Mette in standby (`motivo`) o toglie (`null`); restituisce la funzione di annullamento. |
| `sposta(id, stato)` | Cambia stato al deal nella sua pipeline, con tutti i passaggi (avvisi, motivo, cifra). |
| `fail(id, motivo, idAzione)` | Chiude il deal nel suo stato di fail; restituisce la funzione di annullamento. |
| `motivo(opzioni, ok, ko)` | Apre «Attenzione» e chiede un motivo obbligatorio. |
| `schedaDeal(id)` | Apre la scheda del deal. |
| `aggiungiAlDeal(id, campo, nome)` | Aggiunge un contatto (`ct`) o un'azienda (`az`) al deal. |
| `ridisegna()`, `rischeda()` | Ridisegnano la vista e la scheda aperta. |

### `window.CRM_AZ` (da `azioni.js`, 26 voci; dal 29/11 sera anche `annullata(id)` e `ripristina(id, derivate)` per il cestino, `senzaData()` e `datiMolte(ids, quando)` (quando vuoto = conferma la data presunta) per «Da sistemare»; dal 29/11 `fermo` e `FERMO_GG` sostituite da `etichettaDeal` e `ultimaAz`)

| Voce | Cosa fa |
|---|---|
| `tutte()`, `perDeal(id)` | Le azioni non eliminate, tutte o di un deal. |
| `fase(a)` | `fatta`, `pianificata` oppure `da_confermare` (= in ritardo). |
| `manca(id)`, `gestita(id)`, `inAttesa(id)`, `chiusaDi(id)`, `esitoDi(id)` | Stati calcolati di un'azione (vedi `MODELLO_E_REGOLE.md`). |
| `prossima(id)` | Data della prossima azione da fare del deal. |
| ~~`fermo(id)`, `FERMO_GG`~~ | ~~Giorni di fermo del deal; soglia, 14.~~ Tolte il 29/11. |
| `etichettaDeal(id, pipeline)` (29/11) | Etichetta del deal: `{k, t, tip}` oppure `null` (regole in `MODELLO_E_REGOLE.md` §7.8). |
| `ultimaAz(id)` (29/11) | Ultima azione del deal per data e ora, Revisioni escluse. |
| `inUscita(id)`, `contattati(id)` | Comunicazioni già fatte sul deal (solo in uscita, oppure in uscita e ricevute), come testi. |
| `blocco(id)` | Il pezzo «Ultime azioni» per la scheda del deal. |
| `dealBar(id)`, `gestisci(id, scelta)` | La tendina «Stato del deal» e la sua azione (`aperta`, `stb`, `vinto`, `perso`). |
| `nuova(idDeal, opzioni)` | Apre il pannello azione. |
| `forzatura(idDeal, dati)` | Crea una «Revisione»; restituisce l'id. |
| `standbyScheda(id, on, motivo, pieno)` | Lascia la traccia dello standby quando arriva dalla scheda. |
| `notaFail(idDeal, testo)` | Crea la nota «Causa del fail». |
| `elimina(id)`, `aggiornaTesto(id, testo)`, `dettaglio(id)` | Elimina un'azione, ne cambia il testo, ne dà il riassunto. |
| `tipi`, `stato()` | Il catalogo e i dati salvati. |
| ~~`riprendere(id)`~~ | ~~Residuo: restituisce sempre testo vuoto.~~ Tolta il 29/11 (voce AN). |

### `window.CRM_UT` (da `utenti.js`, 29/11)

| Voce | Cosa fa |
|---|---|
| `esci()` | Chiude l'accesso e torna alla pagina di accesso. |
| `esporta()` | (29/11 sera, superamministratori) Scarica `crm_esportazione_<data>_<ora>.json`: `{formato, versione, esportato_il, esportato_da, dati_mokapen_al, chiavi, dati: {chiave crm_…: valore}}`. |
| `io()`, `ioId()` | L'utente che sta usando il CRM (oggetto, id `U-PA`…); `null` / vuoto finché non lo si sceglie. |
| `utenti()`, `byId`, `perSigla`, `perNome` | Elenco e ricerca degli utenti (`crm_utenti`). |
| `isSuper()`, `isAdmin()` | Ruolo di chi usa il CRM (`isAdmin` vale anche per il superamministratore). |
| `vede(deal)` | La regola di visibilità (`MODELLO_E_REGOLE.md` §11.4). `crm.js` la usa al caricamento. |
| `nonAssegnato(deal)` | Il deal è senza pipeline. |
| `cestina({tipo, rif, t, m, …})`, `annullaCest(id)`, `haRif`, `cestino()` | Voci del cestino (`crm_cestino`). |
| `chiTesto(idUtente)` | Come si mostra «chi l'ha fatto» a chi guarda (vuoto per gli utenti, nome per gli amministratori, «il responsabile del programma» se è il superamministratore). |
| `registro()` | Le righe del registro (`crm_registro`). |
| `apriCestino()`, `apriUtenti()`, `apriRegistro()` | Aprono le finestre (le ultime due solo per chi ne ha il ruolo). |

Il registro nasce da un aggancio a `localStorage.setItem` per le sole chiavi dei dati (elenco `DATI` in `utenti.js`): ogni scrittura viene confrontata con il valore di prima, campo per campo. Con il database lo farà il database stesso.

### `window.CRM_ANAG` (da `anag.js`, 9 voci; dal 29/11 anche `cancellato(t, k)` e `ripristina(t, k, scheda)` per il cestino; dall'1/12 `nomi(t, chiavi)` (HTML dei nomi con la matita) e `modifica(t, k)` (apre la scheda davanti alla finestra in cima: il livello di `#anagD` sale a quello della finestra da cui si parte e torna a 50 alla chiusura). Un solo ascoltatore sul documento gestisce ogni `[data-anag-ed]`; `crm.js` e `azioni.js` lo usano tramite `nomiAn`)

`stato()`, `righe`, `apri`, `tipiAz`, `aziende()` (coppie chiave e nome), `trovaAz(nome)`, `trovaCt(nome, cognome)` (ricerca di doppioni), `creaAzienda({…})`, `creaContatto({…})` (creazione al volo da un'azione, con i soli campi essenziali).

## 9. Eventi

| Evento | Chi lo lancia | Chi lo ascolta |
|---|---|---|
| `crm-stato` (su `document`) | `crm.js`, in `sposta`: dopo un cambio di stato, dopo il suo annullamento, dopo una rinuncia; in `eliminaDeal`: dopo l'eliminazione e dopo il suo annullamento (29/11) | `crm.js` (ridisegna la barra `#schBar`), `azioni.js` (ridisegna la tendina nel pannello, `aggDbx`) |
| `crm-pronto` (su `document`) | `crm.js`, a fine caricamento | nessuno, oggi (né nel programma né nelle prove) |

Gli altri collegamenti tra moduli sono chiamate dirette alle funzioni pubbliche.

## 10. Dati salvati nel browser (`localStorage`)

31 chiavi `crm_…` più `tema` (dal 29/11 anche `crm_utenti`, `crm_utente`, `crm_registro`, `crm_cestino`). Ogni lettura e scrittura è protetta da `try/catch`.

| Chiave | Scritta da | Contenuto |
|---|---|---|
| `crm_pipe` | `crm.js` | `{ordine, def: {pipeline: {stati: [{n, t, g}], rinom, cat}}, ren, canc, cats, seedCat, attivati}`: pipeline, stati, rinomine, categorie |
| `crm_spostamenti` | `crm.js` | `{idDeal: {pipeline: stato}}`: stato cambiato |
| `crm_quando` | `crm.js` | `{idDeal: {pipeline: "aaaa-mm-gg hh:mm"}}`: da quando il deal è nello stato |
| `crm_campi` | `crm.js` | `{idDeal: {resp, pl, collab, ct, az, titolo, origine, fine, desc, obiettivo}}`: solo i campi cambiati. `fine` è la scadenza del deal, `obiettivo` l'obiettivo economico in euro (29/11) |
| `crm_nuovi` | `crm.js` | Deal creati dall'utente e copie (`NUOVO-001…`, con `copia_di` per le copie) |
| `crm_sosp` | `crm.js` | `{idDeal: motivo}`: deal in standby |
| `crm_chiusure` | `crm.js` | `{idDeal: {m, i, q, az, pr}}`: motivo, cifra, data, azione che ha generato il fail, stato di prima |
| `crm_forzature` | `crm.js` | Registro delle forzature: `[{deal, da, a, q, motivi, az}]` |
| `crm_ordine` | `crm.js` | `{"pipeline|stato": [idDeal…]}`: ordine a mano delle tessere |
| `crm_ordcol` | `crm.js` | `{campo: [chiavi…]}`: ordine delle colonne della bacheca |
| `crm_vista` | `crm.js` | `{vista, pipP, fl: {cat, pip, sta, res, esi}}` (`cat` dal 29/11: filtro Categoria) |
| `crm_gruppi` | `crm.js` | `{elenco: [g1, g2], bacheca: [g1, g2]}` |
| `crm_amb` | `crm.js` | Ultima pipeline scelta nel selettore in barra |
| `crm_progresso` | `crm.js` | `tacche`, `frecce` o `nessuno` |
| `crm_menu` | `crm.js` | `aperto` o `chiuso` |
| `crm_eliminati` | `crm.js` | Deal eliminati dal menu del tasto destro (29/11): `[{id, q, u, m}]`, id, data, chi, motivo (`u` e `m` dal 29/11 sera). Al caricamento quei deal non entrano in `deals`; i loro dati e le loro azioni restano salvati ma non compaiono |
| `crm_utenti` | `utenti.js` | (29/11) Utenti: `[{id, nome, sigla, email, ruolo, attivo, vede[], nonAss, fuso, fascia, creato, creato_da, pw: {s, h, it}}]` (`pw` = sale, impronta PBKDF2-SHA256, iterazioni; mai la password) |
| ~~`crm_utente`~~ | `utenti.js` | ~~Id dell'utente scelto senza password~~ (tolta il 29/11 sera). Al suo posto **`crm_sessione` in `sessionStorage`**: l'utente entrato con la password, finché il browser resta aperto. `crm_ut_v2`: segno della sistemazione una tantum (CM superamministratrice, impronte delle password iniziali) |
| `crm_registro` | `utenti.js` | (29/11) Registro: `[{q, u, k, p, a, b}]` = quando, utente, chiave, percorso del campo, prima, dopo; ultime 6.000 righe |
| `crm_cestino` | `crm.js`, `azioni.js`, `anag.js` via `utenti.js` | (29/11) Cestino: `[{id, tipo (deal, azione, az, ct), rif, t, q, u, m, stato (cestino, ripristinato), rq, ru, …}]`; per le anagrafiche anche la scheda (`snap`), per le azioni le risposte eliminate con lei (`der`) |
| `crm_split_v1` | `crm.js` | Segno che la separazione dei deal con più pipeline è stata fatta (valore: quanti erano, 5) |
| `crm_area` | `anag.js`, `azioni.js` | Ultima area aperta: `deal`, `azioni`, `ct`, `az` |
| `crm_anag` | `anag.js` | `{az, ct, canc, leg, seq}`: schede di aziende e contatti, eliminati, legami modificati |
| `crm_azioni` | `azioni.js` | `{nuove: [azioni create], ov: {idAzioneImportata: campi cambiati}, seq}` |
| `crm_az2` | `azioni.js` | Vista e filtri dell'area Azioni: `{vista, m, fut, vis, fs, v3}`. Dal 29/11 `vista` si scrive ma non si rilegge: l'area si apre sempre su Agenda |
| `crm_azdata_v1` … `crm_azdata_v7` | `azioni.js` | Segni delle sette sistemazioni dei dati (§11) |
| `tema` | `stile-paolo.js` (letta anche da `CRM.html` prima del disegno) | `light`, `sabbia`, `salvia`, `dark`; assente = segue il sistema operativo |

Chiavi non più usate, cancellate all'avvio se presenti: `crm_az_cf`, `crm_az_vista`, `crm_azp_lay`. Non più usata e mai cancellata: `crm_cal` (del Calendario dei deal).

Attenzione: i dati salvati appartengono all'indirizzo da cui la pagina è aperta. Aprendo la pagina da un altro percorso, o da un server, si riparte da zero (`NOTE_PASSAGGIO_PYTHON.md`, punto 6).

## 11. Sistemazioni automatiche dei dati (una volta sola)

Ognuna gira al primo avvio in un browser, lascia un segno e non gira più.

| Dove | Segno | Cosa fa |
|---|---|---|
| `crm.js` riga 31 | nessuno (si ripete senza effetto) | Nelle chiavi salvate sostituisce «Senza etichetta» con «Non assegnati». |
| `crm.js` righe 46–51 | `PP.seedCat` | Assegna le categorie iniziali (PIACENZA, SAN LUIGI, POLITECNICO = Adozione; GENOVA = Location) e crea MILANO (Location, con gli stati di PIACENZA). |
| `crm.js` riga 59 | `PP.attivati` | Inserisce «Attivati» al secondo posto in ogni pipeline già personalizzata. |
| `crm.js` righe 1449–1464 | `crm_split_v1` | Separa i deal importati con più pipeline: l'originale tiene la prima, le altre diventano copie. |
| `anag.js`, `sync` | nessuno | Porta i tipi azienda alla forma con la maiuscola («ente» diventa «Istituzione»). |
| `azioni.js` | `crm_azdata_v1` | Azioni da fare senza data: data di oggi alle 23:00. |
| `azioni.js` | `crm_azdata_v2` | Ricevute future o da fare: diventano completate, con data non futura. Completate con data futura: data di esecuzione o adesso. |
| `azioni.js` | `crm_azdata_v3` | Vecchie note «Forzatura» (`deriv: "forza"`): diventano azioni di sistema `forz`. |
| `azioni.js` | `crm_azdata_v4` | Ricevute: chiuse se già seguite da un'azione, altrimenti in attesa di risposta (modello del 26/11, poi sostituito). |
| `azioni.js` | `crm_azdata_v5` | Collegamenti: ogni uscita completata e ogni ricevuta chiusa viene legata all'azione successiva del deal. |
| `azioni.js` | `crm_azdata_v6` | Toglie i campi del vecchio modello (`esito`, `chiusa`, `chiusaDa`, `ripresa`, `origA`) dopo averli tradotti in collegamenti. |
| `azioni.js` | `crm_azdata_v7` | Catena: ogni azione completata e non gestita viene legata alla successiva del deal; resta «manca follow-up» solo l'ultima. Sui dati di oggi: 98 collegamenti. |

Regola per chi ne aggiunge una: nome nuovo (`crm_azdata_v8`), in coda alle altre, mai modificare quelle esistenti, perché nei browser dove sono già passate non ripassano.

## 12. Annulla

Ogni modifica prende prima una fotografia dello stato e la passa a `toast(messaggio, funzioneAnnulla)`. Nei deal la fotografia è dei soli dati toccati; nelle azioni è tutto `ST` (`istantanea()` / `ripristina()`). Un'operazione che tocca sia le azioni sia il deal compone le due funzioni di annullamento (per esempio il fail: `ripristina(s)` più la funzione restituita da `CRM_API.fail`).

## 13. Parole a video e nomi nel codice

Le diciture sono cambiate più volte; nel codice sono rimasti i nomi di prima.

| A video | Nel codice |
|---|---|
| DA FARE / COMPLETATA | `esec`: `pianificata` / `fatta` |
| In ritardo | `fase(a) === "da_confermare"`, `ritardo(a)` |
| Programmata | `progr(a)` |
| Attende risposta (filtro «Senza risposta») | `inAp(a)`, colonna `attesa` |
| Manca follow-up (filtro «Senza follow-up») | `manca(a)`, colonna `seguito` |
| Standby | `sosp`, `sospeso(d)`, `crm_sosp`, classe `.sosp` |
| Revisione | tipo `forz`, `creaForz`, `registraForz`, `crm_forzature` |
| Aperto / Standby / Vinto / Perso (tendina) | `aperta`, `stb`, `vinto`, `perso` |
| Win / Fail | tipo di stato `vinto` / `perso` |
| Area Azioni | `AZ2`, `az2On`, `#mAz2`, `mostra2` (da «Azioni 2») |
| Pannello azione | `#azP`, `PN`, `pdlg` |
| Da gestire / Gestite | colonne `att` / `fatta` in `ag2` |
| Lista azioni associate | `#azSto`, `.azp-sl` |
| DATA PRESUNTA | `datAuto` |
| Non assegnati | `NA` |

## 14. Regole per chi modifica il codice

1. Prima di toccare un file, copia di sicurezza in `strumenti/` con numero progressivo (`azioni_js_v85.bak`, `crm_js_v84.bak`, …).
2. Dopo ogni modifica: `node --check` sul file, poi le prove che riguardano la parte toccata (`GUIDA_PROVE.md`).
3. Dentro una IIFE una funzione nuova con un nome già usato sostituisce la vecchia senza errori: prima di scegliere un nome, cercarlo nel file.
4. Mai colori, spazi o tempi scritti a mano nel CSS: solo i token dello stile (`GUIDA_CRM.md` §11).
5. Una funzione pubblica, un evento, una chiave salvata o una sistemazione dei dati nuovi vanno scritti qui.

> **29/11, tempi e attese.** Stato di pipeline: `g` = durata massima in giorni (0 = spenta), solo sugli stati aperti dopo il Prospect; `CRM_API.maxStato(p, s)`, `CRM_API.giorniStato(id)`. Azione: campo `att` = attesa massima in giorni (999 = spenta, valore di partenza di `vuota()`; assente nelle importate = spenta). Regole in `MODELLO_E_REGOLE.md` §7.4.

## 15. Versione online con Supabase (aggiunta del 30/11/2026, passo 4, fase «sola lettura»)

Decisione di Paolo del 30/11: la pagina parla direttamente con Supabase (niente programma Python locale). Durante il passaggio convivono due pagine:
- **`CRM.html`**: la versione offline di oggi, invariata (dati in `crm_dati.js` e nel browser).
- **`CRM_online.html`**: **generata** da `CRM.html` con `strumenti/supabase/genera_online.py` (non si modifica a mano; si rigenera dopo ogni modifica a `CRM.html`). Al posto di `crm_dati.js` e delle parti carica `config.js` e `db.js`. Con `?schema=prova` usa il database di prova.

File nuovi:
| File | Cosa fa |
|---|---|
| `config.js` | Indirizzo del progetto Supabase, **chiave pubblica** (publishable) e schema (`public` = dati veri). Mai la password del database né la chiave segreta. |
| `db.js` | Accesso con Supabase Auth (email e password; sessione nella chiave `crm_auth` del browser); `crm_collega_utente` abbina l'account all'utente per email; legge tutte le tabelle (a pagine di 1.000 righe) e le rimette nella forma di oggi: `window.CRM_DATI` e le chiavi dei dati `crm_…` (§10), tenute **in memoria** (getItem/setItem del browser deviati per quelle chiavi: i dati offline dello stesso browser non vengono letti né toccati); poi carica `stile-paolo.js`, `utenti.js`, `crm.js`, `anag.js`, `azioni.js`, `dasistemare.js`. Nessuna libreria esterna (fetch su `/auth/v1` e `/rest/v1`). Espone `window.CRM_DB` (`esci`, `verifica`, `cambiaPassword`, `schema`, `solaLettura`). |

Come i dati del database diventano quelli di oggi: deal con `idm` → `CRM_DATI.deals`, gli altri (copie, creati) → `crm_nuovi`; `stato_dal` → `crm_quando` per tutti i deal; standby → `crm_sosp`; chiusure → `crm_chiusure`; `posizione` → `crm_ordine`; eliminati → `crm_eliminati`; tutte le azioni → `crm_azioni.nuove` con il codice `AC-…` (nel database non c'è differenza tra importate e create; `imp` sempre falso); legami azienda–contatto: quelli del database diventano «a mano», quelli che la pagina ricaverebbe dai deal ma il database non ha diventano «tolti»; aziende e contatti hanno come chiave il nome (contatti: nome + cognome). Le preferenze di vista restano nel browser.

**Sola lettura**: le modifiche a video restano fino al ricaricamento; l'avviso in basso («SOLA LETTURA») diventa rosso e le conta. Il database le rifiuterebbe comunque (migrazione 005: nessuna regola di scrittura).

**Cambiato in `utenti.js`** (30/11, backup `strumenti/utenti_js_v5.bak`): con `CRM_DB` presente, «Esci» chiude l'accesso di Supabase e «Cambia password» controlla la password attuale rientrando e cambia quella di Supabase (almeno 6 caratteri). Offline nulla cambia.

~~Da fare prima di aprire la versione online ai colleghi: «N deal di altri», registro e cestino dal database~~ **Fatto il 30/11** (backup `strumenti/db_js_v1.bak`, `anag_js_v13.bak`, `utenti_js_v6.bak`):
- **Deal di altri**: `db.js` chiama `crm_deal_altri()` e mette i numeri in `CRM_DB.altri` ({az, ct} per nome); `anag.js` (`indice`) li somma a `IX.altri`. Nuova voce pubblica `CRM_ANAG.altri(t, k)`.
- **Registro**: solo per il superamministratore `db.js` legge le ultime 6.000 righe di `registro` e le mette in `crm_registro` nella forma di `utenti.js` (`k` = tabella, `p` = «riferimento › campo», con codici, nomi e titoli al posto degli id); `utenti.js` mostra i nomi delle tabelle (`TAB`) e online non aggiunge righe sue.
- **Cestino**: `db.js` costruisce `crm_cestino` da ciò che nel database è eliminato (deal, azioni, aziende, contatti). Lo storico dei ripristini non c'è ancora (arriva con le scritture, dal registro).
- **Resta**: le scritture.

### 15.1 Scrittura (30/11/2026, pomeriggio)

Progetto deciso e provato da Claude in autonomia (richiesta di Paolo del 30/11: «decidi tu l'intera scrittura e testala»).
- **La pagina non cambia.** Ogni modifica passa già dalle chiavi `crm_…`, che `db.js` tiene in memoria. Dopo ogni gesto (le scritture di uno stesso gesto si raccolgono in 40 ms) `db.js` ricalcola le righe delle tabelle dallo stato della pagina (`righe()`), le confronta con l'ultimo salvataggio (`BASE`, `differenze()`) e manda **solo le differenze** in una chiamata, `crm_salva(ops)` (migrazione 006): tutto o niente, con i diritti di chi è entrato (regole riga per riga) e la **versione** di ogni riga.
- **Chiavi delle righe**: deal e azioni per id della pagina (DL-/AC-, o NUOVO-/AZ-N per i nuovi: il codice lo dà il database con i contatori `crm_seq_*`; la pagina tiene l'id provvisorio fino al ricaricamento); aziende e contatti per nome; utenti per codice; pipeline per nome; stati per **ruolo** (Prospect, Attivati, win, fail: una rinomina resta lo stesso stato) o per nome (rinominare uno stato senza ruolo = nuovo stato, deal spostati, vecchio stato eliminato, nella stessa chiamata). I riferimenti a record nati nella stessa chiamata viaggiano come nomi provvisori (`tmp`).
- **Eliminazioni**: deal, azioni, aziende, contatti eliminati restano nel database, segnati (`eliminato_il` / `eliminata`), come nel cestino di oggi; cancellazione vera solo per l'«Annulla» subito dopo una creazione (entro 10 minuti). Un deal eliminato si ricostruisce dall'ultimo salvataggio (crm.js lo toglie dal suo elenco). Ripristino dal cestino = modifica della riga esistente.
- **Avviso in basso** (`#dbSola`): «Salvato» · «Salvataggio…» · «Modifiche in attesa: nessuna connessione, riprovo» (la modifica non si perde, si riprova ogni 5 secondi) · «NON SALVATO: … · clic per ricaricare» (conflitto: qualcun altro ha cambiato gli stessi dati; oppure permesso mancante); dopo un NON SALVATO non si salva più finché non si ricarica. Chiudendo la pagina con un salvataggio in corso il browser chiede conferma.
- **Uso in due**: tornando sulla finestra (e ogni 2 minuti) `crm_ultima_altrui()` dà il numero dell'ultima riga di registro scritta da altri; se è cresciuto dall'apertura, l'avviso dice «Altre persone hanno modificato il CRM · clic per ricaricare».
- **Il database controlla** (migrazioni 005–006): chi vede un deal lo modifica, con le sue azioni; un deal nuovo lo crea chi ne risulta il creatore; contatti e aziende tutti; pipeline, stati, categorie, utenti, visibilità **solo il superamministratore**; chiusura con motivo (e cifra per il vinto) quando cambia l'esito; standby solo sugli aperti; ricevute sempre completate; **completate e ricevute mai in un giorno futuro** (ora di Roma, come la pagina); la Revisione non si modifica; forma della pipeline (Prospect, Attivati, aperti, win, fail) a fine chiamata. Messaggi: `CONFLITTO` (dati cambiati da altri o non più visibili) e `PERMESSO`.
- **Altro cambiato il 30/11**: `crm.js` (backup `crm_js_v95.bak`) nasconde online la barra «… solo in questo browser: non sono ancora nel file Excel» (con «Azzera spostamenti»): online tutto è nel database. `db.js`: con `?utente=` in un browser guidato dalle prove non forza la vista Pipeline di dopo l'accesso (come `utenti.js`); il cestino ricostruito comprende solo le azioni eliminate con un motivo (le risposte eliminate insieme alla loro azione stanno dentro la voce di quella).
- `window.CRM_DB` in più: `salvataggio()` (salvati, inSospeso, bloccato), `salvaOra()`, `_codici()`, `_righe()`, `_differenze()` (per le prove).

**Limiti noti** (da decidere o da fare): ~~«Da sistemare › Dai questa data» con una data futura su azioni COMPLETATE~~ (fatto il 30/11 sera: `CRM_AZ.datiMolte(ids, quando)` con data futura sposta solo le DA FARE e restituisce l'annullamento con `.cambiate` e `.saltate`; `dasistemare.js` spiega il motivo); ~~la gestione delle pipeline si apre ancora a tutti~~ (fatto il 30/11 sera: `PIPE_TUTTI` e `puoPipeline()` in `crm.js`, solo il superamministratore vede rotellina, «GESTISCI» e «creane una»); ~~nel cestino, dopo un ricaricamento, non si vede più «Ripristinato il … da …»~~ (fatto il 30/11 sera: migrazione 007, `crm_cestino_ripristini()` dal registro, solo per ciò che l'utente vede; `db.js` aggiunge le voci «Ripristinato» al cestino); nella finestra Utenti la password non serve più (gli account li crea Paolo nel pannello Supabase).

### 15.2 Accessi gestiti dal CRM (30/11/2026, notte, richiesta di Paolo)

- **Il superamministratore crea gli accessi** dalla finestra Utenti: nel campo «Password di accesso al CRM» scrive una password (almeno 6 caratteri; serve l'email dell'utente). Salvando, `utenti.js` salva l'utente e poi chiama `CRM_DB.impostaAccesso(email, password)`: `db.js` aspetta la fine dei salvataggi e chiama la funzione dei server **`crm-accessi`** (`supabase/functions/crm-accessi/index.ts`, Edge Function di Supabase). La funzione controlla che chi chiama sia il superamministratore, crea l'account (già confermato) o, se c'è già, gli imposta la password nuova, poi chiama `crm_accesso_impostato` (migrazione 008, eseguibile solo con la chiave di servizio) che collega l'account all'utente con quella email e scrive nel registro «accesso creato» o «password impostata dal superamministratore».
- **Le password non si vedono**: Supabase ne tiene solo l'impronta. Il superamministratore le assegna, a senso unico; il CRM non le conserva.
- **Password dimenticata** (decisione di Paolo: email automatica; **spenta online dal 30/11 notte**, decisione di Paolo: si accende con `recuperoPassword: true` in `config.js` dopo aver configurato la posta; nelle prove automatiche con `?recupero=1`): nella pagina di accesso «Password dimenticata?» → email → Supabase manda un **codice** (non un link, che passerebbe dal cancello di Cloudflare perdendo i dati) → l'utente scrive codice e password nuova (`/auth/v1/recover`, `/auth/v1/verify` di tipo `recovery`, `/auth/v1/user`) ed entra. Servono, nel pannello di Supabase: la posta aziendale (SMTP) e il modello dell'email «Reset password» con `{{ .Token }}`.
- La chiave segreta di Supabase la dà Supabase alla funzione (variabili d'ambiente): non passa dalla pagina né da git. Nel pannello, per la funzione: «Verify JWT» spento (l'accesso lo controlla la funzione stessa).
- `CRM_DB.impostaAccesso` in più; `auth()` di `db.js` usa POST per tutto tranne `/user` (PUT).

### 15.3 Profili e permessi (30/11/2026, notte, richiesta di Paolo)

> **Superato in parte il 30/11 notte (tardi)**: «profilo» si chiama ora **tipo di utente** (§15.4); i preset sono cinque.

- **Profilo** = preset di permessi, poi personalizzabile utente per utente (finestra Utenti › «Profilo e permessi»; scegliendo un profilo i campi si compilano, cambiando un campo a mano il profilo diventa «Personalizzato»). Preset in `utenti.js` (`PROFILI`): **Utente** (come prima), **Freelance**, **Referente**.
- **Permessi** (colonne di `utente`, migrazione 009): `deal_visibilita` (propri | pipeline | tutti), `pipeline_visibilita` (tutte | assegnate | proprie; le assegnate in `utente_pipeline`), `pipeline_gestione` (nessuna | proprie | tutte; categorie solo con «tutte»), `anagrafiche_visibilita` (tutte | proprie = create da lui o legate a deal che vede), `crea_deal`. Nella pagina: `dealVis`, `pipVis`, `pipGest`, `anagVis`, `creaDeal`, `pipeline` in `crm_utenti`.
- **Le regole le applica il database**: `crm_vede_deal_riga` (+ «pipeline»: `crm_pipeline_concessa`, senza «Non assegnati»), `crm_vede_pipeline_riga` (sempre visibili «Non assegnati» e le pipeline dei propri deal), `crm_gestisce_pipeline`, `crm_vede_anag`, `crm_puo_creare_deal`; `pipeline`, `azienda`, `contatto` hanno `creato_da` (scritto dal database: valore di partenza `crm_io()`). I controlli interni (trigger) dal 30/11 leggono tutto (security definer).
- **La pagina si adegua**: `vede()` in `utenti.js` uguale al database; `CRM_UT.puoPipeline(p)` (rotellina, «GESTISCI», modifica di una pipeline: con «proprie» solo quelle create da lui), `puoCategorie()`, `puoCreareDeal()` («Nuovo deal»). `crm.js`: `puoPipeline(p)`, `nuovaPipCd` (chi crea la pipeline), `CRM_API.pipCd(p)`. `db.js` passa `window.CRM_PIPECD` (creatori delle pipeline) e legge/salva permessi e `utente_pipeline`.

### 15.4 Tipo di utente (30/11/2026, notte tardi, decisione di Paolo)

- **Tipo di utente** (colonna `utente.tipo_utente`, migrazione 010, che rinomina `profilo`): `superadmin`, `admin`, `referente`, `utente`, `freelance`, oppure `personalizzato`. Il tipo compila i permessi; cambiando un permesso a mano il tipo diventa «Personalizzato». Preset in `utenti.js` (`TIPI_UT`; `PROFILI` resta come altro nome). Il **ruolo** (`superadmin | admin | utente`) è solo una conseguenza del tipo e serve a riconoscere il superamministratore; i ruoli nella trattativa (responsabile, a supporto) sono un'altra cosa.
- **Permessi in più** (oltre a quelli della 009): `utenti_gestione` (nessuna | lettura | completa; «completa» solo il superamministratore), `registro_visibilita` (tutto | proprio), `da_sistemare`, `cestino_autori`. Nella pagina: `tipo`, `utentiGest`, `registroVis`, `daSistemare`, `cestinoAutori` in `crm_utenti`.
- **Database**: `crm_admin()` = superamministratore o `utenti_gestione` diverso da «nessuna». Funzione nuova **`crm_registro_mio()`** (security definer): le righe del registro fatte dall'utente e quelle degli altri sui suoi deal (responsabile, a supporto o creatore), sulle loro azioni e sui loro legami; se l'autore è il superamministratore, `utente_id` è nascosto e `da_super` vale vero. Ultime 6000 righe. Il registro intero resta solo del superamministratore.
- **Pagina**: finestra Utenti › «Tipo di utente» (select `tipo`) al posto di «Ruolo», con i permessi sotto (nascosti per il superamministratore). `db.js`: chi non è superamministratore legge il registro con `rpc/crm_registro_mio`; le righe del superamministratore arrivano con utente `@super` e si mostrano «superadmin». Menu della sigla: «Il mio registro» (senza filtro «Chi»). `CRM_UT`: `puoDaSistemare()`, `vedeAutori()`, `TIPI_UT`, `nomeTipo()`; `dasistemare.js` usa `puoDaSistemare()`.

### 15.5 Persone, controllo e ruolo nel deal (30/11/2026, notte tardi, decisione di Paolo)

- Le righe di `utente` sono **persone**: possono essere responsabili o a supporto dei deal anche senza accesso al CRM. L'**accesso** (utenza) è l'account di Supabase Auth collegato alla persona (`auth_id`); lo crea il superadmin dalla finestra (funzione `crm-accessi`, §15.2). Nella pagina: `accesso` in `crm_utenti` (da `auth_id`, solo lettura); `CRM_UT` interna `haAccesso(u)` (offline: ha una password).
- **Controllo**: `utente_visibilita` (stessa tabella, stesso campo `vede` nella pagina) dal 30/11 vuol dire «questa utenza controlla queste persone»: sui deal di cui sono responsabili agisce da responsabile (vede e modifica); dove sono a supporto vede soltanto. Una persona controlla sempre sé stessa.
- **Ruolo nel deal**: responsabile (`deal.responsabile_id`) = titolare, modifica; a supporto (`deal_collaboratore`) = vede, non modifica (nemmeno le azioni). Non peius: i permessi dell'utenza vincono (deal «tutti» o «tutti quelli delle sue pipeline»).
- **Database** (migrazione 011): `crm_vede_deal_riga` vede in più i deal dove una persona controllata è a supporto; nuove `crm_modifica_deal_riga(did, resp, cd, pid, creato_il)` e `crm_modifica_deal(did)` (superadmin, deal «tutti», responsabile o persona controllata responsabile, pipeline concessa con «pipeline», creatore se senza responsabile o nei primi 10 minuti, non assegnati con il permesso). Le regole di scrittura di `deal`, `deal_collaboratore`, `deal_azienda`, `deal_contatto`, `deal_etichetta`, `azione`, `azione_contatto`, `azione_azienda`, `azione_collegamento` usano `crm_modifica_deal`; la lettura resta `crm_vede_deal`. `crm_registro_mio` comprende i deal delle persone controllate.
- **Pagina**: `CRM_UT.modifica(d)` e `CRM_UT.solaLettura(d)` (stessa regola, in `utenti.js`: `controllati(u)`, `liberoPer(u, d)`, `appena(q)`). `crm.js`: `ro(d)` blocca trascinamento (Pipeline e Bacheca), cambio di stato, Sposta/Duplica, matita della scheda, menu del tasto destro (solo «Apri deal»); la scheda mostra «Solo lettura» e la riga che lo spiega, senza barra «Stato». `azioni.js`: `roA(dealId)` blocca interruttori, menu, modifica, nuova azione, trascinamento nell'Agenda, «Stato del deal», salvataggio; le azioni si aprono in sola visualizzazione. Per le prove: `CRM_API.scheda(id)`, `CRM_API.setCampo(id, k, v)`. Stili: `.sch-ro`, `.sch-ro-n` in `crm.css`.
- **Finestra «Persone e accessi»** (prima «Utenti»; voce del menu Impostazioni rinominata): elenco con Accesso e Tipo; scheda in riquadri «Persona» (nome, sigla, attiva), «Accesso al CRM» (stato, email, password per crearlo o cambiarlo), tipo di utente e permessi, «Controlla queste persone» (più «Lavora anche i deal non assegnati»). Nella scheda del deal «Collaboratori» si chiama «A supporto».

- 1/12 (Paolo): pulsante «+ Pipeline» (`#nuovaPip`, dentro `#titolo` in `CRM.html` e `CRM_online.html`) a destra del titolo: apre la creazione di una pipeline (`apriPip(null)`); visibile solo se `puoPipeline(null)` e solo nell'area Deal (`crm.css`).
- 1/12: **nessuna classe si chiama `scad`**: i blocchi pubblicità (filtri italiani) nascondono `.scad` con `display: none`. Nomi nuovi: cella «Da gestire» di un giorno con scadute `az2-scaduta` (`azioni.js`, Agenda); data di scadenza nell'elenco `dt-scad` (`crm.js`, `scadH`); etichetta «Deal scaduto» `det scaduto` (`crm.js`, `etH`; il codice dell'etichetta resta `k: "scad"`). Classi da evitare anche in futuro: nomi corti che somigliano a pubblicità (`ad`, `ads`, `banner`, `sponsor`, `scad`…).

### 15.6 Ricarica dei dati da Mokapen (1/12/2026, richiesta di Paolo)

- `strumenti/supabase/copia_database.py [--schema prova]`: copia completa di uno schema (tutte le tabelle, una fotografia coerente) in `import/copia_<schema>_<data_ora>.json`, fuori da git. Da lanciare prima di ogni operazione che sostituisce i dati.
- `strumenti/supabase/ricarica_mokapen.py <deal_completo.csv> [--prova] [--schema prova]`: sostituisce deal, azioni, aziende e contatti con quelli dell'esportazione Mokapen (`deal_completo.csv`). Restano persone e accessi, pipeline, categorie e stati, registro, viste salvate. Una sola transazione con i conti alla fine (se non tornano annulla); si ferma se trova dati creati da BM (Benedict). Regole: pipeline = prima etichetta che è una pipeline (altrimenti «Non assegnati»), tutte le etichette in `deal_etichetta`; stato per nome; azioni dalla checklist («[x]» completata, «[ ]» da fare, data dal testo, altrimenti data di creazione del deal con «data presunta»); catena dei collegamenti come la sistemazione `crm_azdata_v7`; contatti con recapiti presi da `contatti_dettaglio`, legati all'azienda quando il deal ne ha una sola; codici `DL-<id Mokapen>`, `AZ-`, `CT-`, `AC-`; `idm` = id Mokapen; corrispondenze in `import_mappa` (fonte `mokapen`). Esito in `esito_ricarica_mokapen.txt`.
- `strumenti/supabase/passa_responsabile.py <sigla_da> <sigla_a> [--prova]` (1/12): passa tutti i deal di una persona a un'altra, lascia la prima a supporto (`deal_collaboratore`) e le passa le sue azioni su quei deal. Una transazione con i conti alla fine. Usato l'1/12 per LB → CM.

### 15.7 «Vedi come» in sola lettura (1/12/2026, decisione di Paolo)

- **Migrazione 012** (`012_vedi_come.sql`): `crm_io_vero()` (l'account vero), `crm_vedi_come()` (legge l'intestazione `x-crm-vedi-come` da `request.headers`; solo per il superadmin, altrimenti errore «VEDI COME: …»; persona attiva per codice), `crm_io()` = `coalesce(crm_vedi_come(), crm_io_vero())`. Le funzioni `crm_admin`, `crm_gest_pipeline`, `crm_modifica_deal_riga`, `crm_pipeline_concessa`, `crm_puo_creare_deal`, `crm_ruolo`, `crm_vede_anag`, `crm_vede_deal_riga`, `crm_vede_pipeline_riga` sono state riscritte cambiando solo `auth_id = auth.uid()` in `id = crm_io()`. Restano sull'account vero `crm_collega_utente` e `crm_registra`. Trigger per istruzione `crm_vedi_come_sola_lettura` su ogni tabella: con l'intestazione ogni scrittura è rifiutata. **Una tabella nuova deve avere anche lei questo trigger.**
- **Pagina**: `utenti.js` `vediCome(x)` apre `?vedicome=<codice>` in una scheda nuova (`noopener`; offline resta `cambia`); `modifica()` restituisce sempre falso in sola lettura. `db.js`: `VC` dall'indirizzo; intestazione in `rest()`; `programma()`/`salva()` non mandano nulla (stato «vc»: «questa modifica NON viene salvata»); `barraVC()` (`#dbVC`, classe `body.vedi-come` che abbassa `.layout` di 36px; titolo della scheda «VEDI COME …»); «Esci» e «Chiudi questa scheda» chiudono la scheda (`chiudiVC`) senza uscire dall'accesso. `CRM_DB.solaLettura` = vero e `CRM_DB.vediCome` = codice. `crm.js` e `azioni.js`: messaggi di sola lettura appositi.
- **Prove**: `strumenti/supabase/prova_vedi_come.py [--schema prova]`, `prova_vedi_come_pagina.py [--schema prova]`; `finto_supabase.py` passa l'intestazione come `request.headers` (copia di prima `strumenti/finto_supabase_v1.bak`).

### 15.8 Azienda e contatti dalla scheda del deal (1/12/2026, decisione di Paolo)

- `crm.js`, sezione «ACE» prima di `schedaCorpo`: stato `ACE` (id del deal, `az`, `ct`, `leg` risposte, `dom` coda di domande, `nuovi`, `modo`, `cerca`); `aceInit`, `aceAzH`, `aceCtH`, `aceRisH`, `aceDomH`, `aceRender`, `aceAddCt`, `aceAddAz`, `aceTogli`, `aceEvento` (clic e cambi della scheda), `aceSalva` (dentro `schSalva`: crea le schede nuove, `setCampoQ` di `az` e `ct`, poi i legami con `CRM_ANAG.lega`). Campo nascosto `data-ed="ace"` per le «modifiche non salvate». Invio nei campi di ACE aggiunge e non salva.
- `crm.js`, «Nuovo deal»: `NCK`, `nuovoVerifica`, `nuovoChk` (riquadro `#nuovoChk` nel modulo; datalist `#nAzL` in `CRM.html` e `CRM_online.html`); `creaDeal` usa i nomi normalizzati e scrive i legami.
- `anag.js`, `CRM_ANAG` in più: `contatti()`, `nome(t, k)`, `esiste(t, k)`, `legato(a, c)`, `aziendeDi(c)`, `contattiDi(a)`, `lega(a, c, si)` (sì = legame a mano; no = legame tolto, che la regola «deal con una sola azienda» non ricrea).
- `crm.css`: `.ace*`, `#nuovoChk`.
- `strumenti/supabase/ricarica_mokapen.py`: a fine caricamento riallinea i contatori `crm_seq_<tabella>` al codice più alto (voce 63 della lista).

### 15.9 Modello nuovo degli accessi, lato pagina (2/12/2026, voce 64, primo tempo; solo online)

- `accessi.js` (nuovo): `db.js` lo carica dopo `stile/stile-paolo.js` e prima di `utenti.js` **solo se** il database ha le tabelle del modello nuovo (migrazioni 013–015: la lettura di `utenza` riesce). Espone `window.CRM_ACC`: `livello(d)` (0–3, stesso calcolo di `crm_livello_deal_riga`), `puo(d, permesso)` (parete dei ruoli), `gestisceTeam(d)`, `puoResp(d)`, `vede`, `modifica`, `profilo(p)`, `isSuper`, `isAdmin`, `puoPipeline`, `puoCategorie`, `puoCreareDeal`, `puoCreareIn(p)`, `puoDaSistemare`, `vedeAutori`, `registro`, `mia(nome)`, `conUtenza(codice)`, `nomeProfilo`, `nonLetti`, `eccAperte`, `apriMessaggi`, `apriEccezioni`, `apriUtenti`. Finestre create da sé (`#accUtD`, `#accEccD`, `#accMsgD`).
- `db.js`: `leggiAcc` (utenza, utenza_persona, pipeline_accesso, ruolo_parete, messaggio; eccezione solo superadmin; se `utenza` non esiste → modello di prima), `preparaAcc` → `window.CRM_DB.acc`; nei deal `ruoli` = {nome: "collaboratore"} (gli altri del team sono a supporto); `righe()` scrive `deal_collaboratore.ruolo`; `differenze()` mette le aggiunte al team PRIMA del cambio di responsabile dello stesso deal (le regole di lettura non vedono la riga aggiunta nella stessa istruzione); `attendiSalvataggio`, `salvaAcc(ops)` (scritture della finestra Persone e accessi, messaggi, eccezioni: una `crm_salva` a sé), `rpc`, `idDi(t, k)`, `ricarica()`. Il superadmin lo dice l'utenza, non più `utente.ruolo`.
- `utenti.js`: le funzioni dei permessi passano la mano a `CRM_ACC` per chi usa il CRM; menu della sigla con «Messaggi»; ingranaggio con «Persone e accessi» (nuova) ed «Eccezioni», solo superadmin; `CRM_UT._U`, `_salvaU`, `ridisegnaIo` per `accessi.js`.
- `crm.js`: `KCAMPI` con `ruoli`; scheda in modifica con «Team» (`teamH`, `teamTxt`, `ruoloDi`; `schVals` legge `data-ed="team"`; `schSalva`: chi passa la mano resta collaboratore); «Sposta/Duplica» e «Nuovo deal» solo verso pipeline permesse; responsabile e team non modificabili da chi non gestisce il team. `crm.css`: `.tm-c`, `.tm-r`.
- Offline (`CRM.html` + `crm_dati.js`) non cambia: `accessi.js` non c'è e `CRM_ACC` non esiste.

### 15.10 Modello nuovo degli accessi: decisioni del 2/12 notte (voce 64)

- Database (013–015): il passaggio di mano non aggiunge più nessuno al team da solo (`crm_controlla_team_deal`); A4 «visibili» = `crm_livello_profilo(pid) >= 1` (il corridoio non dà permessi); eliminare un deal: con un ruolo decide la parete (`crm_livello_ruoli_di`), senza ruolo profilo ≥ Modifica e A5, il creatore nei primi 10 minuti; `utenza.c4_anag_elimina` è testo `no | propri | tutti` e il controllo è `crm_anag_elimina(creato_da)`; `pipeline_accesso` si scrive solo con `crm_super()`; `crm_svuota_cestino()` (solo superadmin) cancella davvero ciò che è nel cestino con i legami (azioni, legami deal–azienda/contatto, messaggi, eccezioni; scollega copie e azioni di chiusura). Conversione 014: `U-CM` → preset Admin.
- Pagina: `crm.js` `mioRuoloH(d)` (riga «Il tuo ruolo dopo il passaggio», `data-ed="mioRuolo"`, compare al cambio del responsabile; avviso su «Disconnettimi»), `schSalva` usa la scelta; `db.js` `differenze()` per «Disconnettimi» aggiunge in testa la riga del team a supporto e in coda la sua eliminazione (stessa `crm_salva`); `accessi.js` `puoEliminare(d)`, `miaCod(cod)`, `apriControllo()` / `daControllare()` (finestra `#accCtrD`, dal registro, sola consultazione); `utenti.js` voce «Da controllare» nell'ingranaggio e `svuotaCest()` (pulsante `#cesSvuota`, solo superadmin online).

### 15.9 Tessere della vista Pipeline e della Bacheca (4/12/2026, decisione di Paolo)

`crm.js` `cardCorpo(d, p)` costruisce il corpo di ogni tessera (prima scritto due volte): `.card-h` (titolo `.card-t` + iniziali del responsabile `.card-av`, classe `vuoto` senza responsabile), `.card-s` (contatti o azienda), `.card-l` (a sinistra `.card-i` con scadenza e giorni nello stato, a destra `.card-e` con l'etichetta `etH`). Non usa più `.card-r` e `.sigla` (le regole CSS restano). `ggH` resta per gli altri usi.

**Cartella di lavoro (4/12)**: la copia git è `Citiculture ROOT - CITICULTURE\99. SVILUPPO\99 APPLICATIVI\CRM`; `C:\dev\crm` è superata.

### 15.10 Spostare un deal chiuso (4/12/2026, regola di Paolo)

`crm.js`: `chiusiDi(p)` (stati Vinto e Perso della pipeline), `statiSpH(p, modo, sel)` (tendina degli stati della finestra «Sposta»: aperti e, solo spostando, il gruppo «Chiuso»), `spAvviso()` (riga `#spAvv` che spiega l'effetto), `spEsegui(...)` (lo spostamento, dopo l'eventuale `chiediChiusura`): stato aperto → `chius` tolto e standby tolto; Vinto/Perso → `chius` tenuto se l'esito non cambia, altrimenti scritto con `applicaChius` (il Perso registra anche la nota); casella `standby` → `sosp[id]` col motivo. L'annullamento rimette chiusura, standby e nota. Menu del tasto destro (`menuDeal`): sotto ogni pipeline di «Sposta» le voci aperte, poi Vinto, Perso, «Standby…».

### 15.11 Team del deal, un campo per ruolo (4/12/2026, richiesta di Paolo)

`crm.js` `teamH(d, utenti)`: dentro `[data-ed=team]` una riga per ruolo ripetibile (`RUOLI_TL`: collaboratore, supporto), ognuna un `<details class="tm-dd">` con `summary[data-som=<ruolo>]` (riepilogo, `tmSom`) e caselle `input[data-tr=<ruolo>][value=<persona>]`. `schVals` legge le caselle spuntate (collab = tutti, ruoli = i collaboratori). Un ascoltatore sul documento toglie la persona dall'altro ruolo e aggiorna i riepiloghi; un clic fuori chiude la tendina. Stili `.tm-ruolo`, `.tm-lab`, `.tm-dd`, `.tm-pop` in fondo a `crm.css`. Le vecchie `select[data-tm]` non esistono più.

### 15.12 Pipeline e stato attivi nella scheda in modifica (4/12/2026, richiesta di Paolo)

`schAgg` non spegne più `.pl-tab`. Nella riga Pipeline il nome è `button.pl-cambia[data-plc]` (non per chi vede soltanto): `menuPipScheda(b, d)` apre `openMenu` posizionato sotto il pulsante con `subSposta(d, "sposta", altre)` (le stesse voci del tasto destro, ora funzione comune). Il clic fuori che chiude la scheda in modifica ignora i menu (`.ctx`). `schCampi`/`schRimetti` distinguono le caselle del team per ruolo (`data-tr`). `stile-paolo.js`: i sottomenu accettano il separatore `"-"`.

### 15.13 Difetti del 3/12 e «indietro» non voluto (4/12/2026)

- **Migrazione 016** (`016_principale_a_fine_salvataggio.sql`, applicata su `prova`, `collaudo`, `public`): `recapito_principale_ct`, `recapito_principale_az` e `azienda_contatto_principale` da indici unici parziali a **vincoli di esclusione `deferrable initially deferred`**: «un solo principale» si controlla alla fine della transazione di `crm_salva`, così l'ordine delle modifiche non conta. Prova `strumenti/supabase/prova_recapito_principale.py`.
- `anag.js`: pulsante `#anagSalva` nella testata della scheda di contatti e aziende; Invio nei campi a una riga (non con datalist) fa lo stesso: chiude il campo, `salva()`, `CRM_DB.salvaOra()`, avviso «Salvato».
- `azioni.js` `descH(t)`: descrizione lunga (oltre 260 caratteri o 4 righe) chiusa su 4 righe con `[data-azt-piu]` «Mostra tutto / Mostra meno».
- `crm.css`: barre delle colonne di `#vPipeline` a filo con pallino (pseudo-elementi `::-webkit-scrollbar`; al passaggio la larghezza passa da 12 a 13 px per obbligare Chrome a ridisegnarla); `overscroll-behavior-x: none` ovunque (niente «indietro» col touchpad).
- `crm.js`: guardia leggera contro l'«indietro» (passo di guardia con `history.pushState` al primo gesto, `popstate` → avviso).
