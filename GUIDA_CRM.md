# Guida al CRM Citiculture — come è fatto, come si ricostruisce, cosa si può riusare

Versione della guida: **29/11/2026** (riflette `crm.js` 1500 righe e `azioni.js` 1064 dopo tempi e attese del 29/11, `anag.js` 359, `crm.css` 938, `CRM.html` 195; ogni affermazione ricontrollata sul codice). Versione precedente: 23/11/2026, con aggiunte in coda fino al 26/11 (~~`crm.js` di 1253 righe circa, `anag.js` di circa 330~~); copia in `strumenti/doc_prima_29-11/GUIDA_CRM.md`.
Scopo: capire il sistema, **ricostruirlo da zero** se si perdesse, e **copiare le idee migliori** in altri programmi.
Questo file descrive lo **stato attuale** e le **ragioni**. Il registro cronologico delle modifiche è in `LEGGIMI.md`.
Va riletto e aggiornato a ogni modifica sostanziale (vedi «Come tenere aggiornata la guida», in fondo).

> **Come è segnato ciò che è superato.** Il testo ~~barrato~~ era vero in una versione precedente e non lo è più: subito dopo ci sono la data e la versione di oggi. I passaggi lunghi superati stanno in un riquadro che comincia con «Superato». Non si cancellano: spiegano da dove arrivano certe scelte.
> **Dove sta il resto.** Chi arriva per la prima volta parte da `CLAUDE.md` (cosa leggere per ogni lavoro) e da `DOCUMENTO_GENERALE_CRM.md` (tutto il progetto in una lettura: linguaggi, alberatura, aree, oggetti con automatismi e interattività, web e client desktop). Qui: come è fatto il programma, perché, errori da non ripetere, idee da riusare. `ARCHITETTURA.md`: file, moduli, funzioni pubbliche, eventi, chiavi salvate, migrazioni. `MODELLO_E_REGOLE.md`: dati e regole di comportamento (stati, pipeline, azioni, follow-up, standby, variazioni manuali). `AZIONI.md`: l'area Azioni e la storia delle sue decisioni. `GUIDA_PROVE.md`: le 45 prove. `PASSAGGIO_PYTHON_SUPABASE.md`: il passaggio a Python + Supabase. Stato dei lavori: solo `LISTA_LAVORI_CRM.md`.
> **Numeri delle sezioni.** Nella versione precedente 15, 16 e 17 comparivano due volte. Ora: 15 idee riusabili, 15b e 15c categorie delle pipeline, 16 Contatti e Aziende, 17 Azioni, 18 come ricostruire (era 16), 19 come tenere aggiornata la guida (era 17). I rimandi degli altri documenti a «§16» (Contatti e Aziende) e «§17» (Azioni) restano validi.

---

## 1. Che cos'è

Un CRM interno, sostituto di Mokapen, fatto di **una pagina statica**: si apre con doppio clic su `CRM.html`, nessun server, nessuna installazione.
~~Mostra gli stessi deal in **quattro viste** (Elenco, Pipeline, Calendario, Bacheca)~~ (superato il 27/11: il Calendario dei deal è stato tolto). Ha **quattro aree**, scelte dalla colonna di icone a sinistra: **Deal** (tre viste: Elenco, Pipeline, Bacheca), **Azioni** (Agenda, Settimana, Mese), **Contatti**, **Aziende**; la quinta icona, Team, è inerte. Nei deal: filtri comuni, scheda di dettaglio agganciata, creazione di deal da ogni vista, spostamenti con Annulla.
Tutto ciò che l'utente cambia (spostamenti, deal nuovi, scelte di vista) **resta nel browser** (localStorage): i dati di partenza sono in sola lettura.

## 2. Struttura dei file

| File | Ruolo |
|---|---|
| `CRM.html` | Scheletro (224 righe): colonna delle aree `.rail` (Vivaio `#rVivaio` inerte dal 29/11, Deal `#rDeal`, Azioni `#rAzioni`, Contatti `#rContatti`, Aziende `#rAziende`, ~~Team `#rTeam` inerte~~ (dal 29/11 sera nelle Impostazioni), Cestino `#rCest`, sigla di chi usa il CRM `#rIo` e Impostazioni `#rImpost` in fondo; utenti, accesso, registro e cestino in `utenti.js`, area «Da sistemare» in `dasistemare.js`, regole in `MODELLO_E_REGOLE.md` §11); barra laterale (viste, «Visualizza per», filtri, tema; riquadri `#azSide2` e `#anagSide` per le altre aree); tre `<main>`: deal (tre `<section>`: `#vElenco`, `#vPipeline`, `#vBacheca`), Azioni `#mAz2`, anagrafiche `#mAnag`; selettore pipeline `#amb` e ingranaggio `#gestPip`; ricerca con «Cerca per» (`#fScope`); 14 `<dialog>` (elenco in `ARCHITETTURA.md`); barra in basso `#bar`. ~~Quattro `<section>` di vista; Contatti, Aziende e Team inerti~~ (superato: 23/11 aree Contatti e Aziende, 25/11 Azioni, 27/11 tolto il Calendario) |
| `crm.css` | Componenti del CRM (solo ciò che non è nello stile) |
| `crm.js` | La logica dei deal (dati, viste, filtri, pipeline, scheda, chiusure, avvisi), in una funzione immediata (IIFE); espone `window.CRM_API`. ~~Tutta la logica~~ (dal 23/11 e dal 25/11 una parte sta in `anag.js` e `azioni.js`) |
| `anag.js` | Aree **Contatti** e **Aziende** (23/11): elenco, filtri, raggruppamenti, scheda modificabile, valutazione, recapiti, legami, nuovo/elimina. Legge i deal solo tramite `window.CRM_API` (esposta da `crm.js`); salva in `localStorage` (`crm_anag`, `crm_area`); espone `window.CRM_ANAG`. |
| `azioni.js` | Registro delle **azioni** (25/11): catalogo dei tipi, storico e pannello azione nel deal, area Azioni (Agenda, Settimana, Mese), risposte e fail, tendina «Stato del deal», variazioni manuali, migrazioni dei dati. Usa `window.CRM_API` e `window.CRM_ANAG`; salva in `crm_azioni` e `crm_az2`; espone `window.CRM_AZ`. |
| `crm_dati.js` | I dati: `window.CRM_DATI = {meta, deals}` (generato) |
| `CRM_DATI.xlsx` | Gli stessi dati in 15 fogli, per ispezione (generato) |
| `stile/stile-paolo.css`, `stile-paolo.js` | Il design system di Paolo (copie; fonte: `Desktop\calendario-unificato\stile`), con aggiunte fatte qui, per esempio i livelli delle finestre del 27/11: non sovrascriverle con la fonte senza confrontarle |
| `strumenti/genera_crm.py` | Rigenera `CRM_DATI.xlsx` e `crm_dati.js` dall'ultimo `REPORT_OPPORTUNITA_MOKAPEN_*.csv` (cartella `07. COMMERCIALE/02 - COMMERCIALE/CHECK CRM - PAOLO`) |
| `strumenti/esegui_prove.py`, `strumenti/verifica_crm_*.py`, `chkshim.py` | L'esecutore e le 45 prove con Playwright (vedi §12 e `GUIDA_PROVE.md`) |
| `verifica/` | Screenshot dell'ultima verifica, quattro temi |
| `demo/` | Prove di stile fatte prima della scelta |
| `strumenti/*.bak` | Copie di sicurezza di versioni precedenti (234 file al 29/11; le più recenti sono numerate, per esempio `azioni_js_v84.bak`, `crm_js_v83.bak`) |
| `strumenti/obsoleti/` | Prove ritirate (vedi `GUIDA_PROVE.md`) |
| `strumenti/doc_prima_26-11/`, `doc_prima_26-11b/`, `doc_prima_29-11/` | Copie dei documenti prima di ogni revisione |

Ordine di caricamento in `CRM.html`: stile → `crm.css` → dati → `stile-paolo.js` → `crm.js` → `anag.js` → `azioni.js` (gli ultimi due aggiunti il 23 e il 25/11). L'ordine conta: `anag.js` e `azioni.js` si fermano subito se `window.CRM_API` non c'è, e `azioni.js` usa `window.CRM_ANAG`. Il tema si imposta **prima** del disegno (niente lampo del tema sbagliato).

**Perché una pagina statica**: zero attrito (doppio clic), copiabile ovunque, testabile con un browser headless. Il prezzo: nessun salvataggio condiviso (vedi §14, «Da decidere»).

## 3. Modello dei dati

Un **deal** (`crm_dati.js`):
`{id, idm, titolo, az[], ct[], resp, collab[], stato, esito, (prio: ignorato), origine, tag[], pl[], creato, agg, fine, desc, azioni:[{t,s,x,d}], scad}`

- `az[]` aziende e `ct[]` contatti: **più valori** (molti-a-molti). Aziende e contatti sono unificati per nome.
- `pl[]` la **pipeline** del deal (dalle etichette Mokapen: PIACENZA, GENERALE, SAN LUIGI, POLITECNICO, GENOVA, «Non assegnati»). **Regola di prodotto (23/11): un deal sta in una sola pipeline**; si può **duplicare** in un'altra (la copia è un deal separato, con `copia_di`). `pl` resta un array solo per compatibilità con i dati importati: ~~5 deal ne hanno più d'una e si valutano uno a uno (vedi `QUESTIONI_APERTE.md`)~~ (superato il 25/11: al primo avvio i 5 deal con più pipeline vengono separati, un deal per pipeline; l'originale tiene la prima pipeline, le altre 7 sono copie `NUOVO-…` con `copia_di`; così i 389 deal del file diventano 396 nell'app; chiave `crm_split_v1`).
- `stato`: lo stato di partenza. Lo stato effettivo è per coppia deal+pipeline (§4).
- **Pipeline personalizzabili** (§7.5): ogni pipeline ha la sua lista di stati con **tipo** `aperto`, `vinto` o `perso`. L'**esito** del deal deriva dal tipo del suo stato. I dati importati portano i 12 stati di Mokapen (`meta.stati`, `meta.stato_tipo`), che diventano lo schema iniziale di ogni pipeline. Dal 28/11 il programma mette al secondo posto lo stato **«Attivati»** (aperto), obbligatorio in ogni pipeline, se non c'è già (§7.5).
- `scad` = data della prossima azione da fare del deal, ricalcolata da `azioni.js` (`aggiornaScad`), non più un campo a sé; `azioni` = le note di Mokapen `{t, s, x, d}` (stato, testo, data), base fissa del registro delle azioni (§17 e `MODELLO_E_REGOLE.md`). ~~alimentano il calendario~~ (il Calendario dei deal non esiste più: le azioni si vedono nell'area Azioni).
- `meta` contiene gli elenchi controllati: stati (con ordine), pipeline, utenti (nome + sigla), data dei dati e file sorgente.

**Regola d'oro del modello**: le cose che possono avere più valori (pipeline, aziende, contatti, etichette) sono **array**; i filtri e i raggruppamenti li trattano come insiemi (un deal compare in ogni gruppo cui appartiene, e il conteggio lo dichiara).

## 4. Stato e persistenza: «dati fissi + modifiche sovrapposte»

Il pattern centrale. I dati originali non si toccano mai; ogni modifica dell'utente è una **sovrapposizione** salvata a parte, e le funzioni di lettura la applicano.

| Chiave localStorage | Contenuto | Letto da |
|---|---|---|
| `crm_spostamenti` | `{idDeal: {pipeline: stato}}` — stato cambiato per pipeline | `st(d, p)` |
| `crm_campi` | `{idDeal: {resp?, pl?, collab?, ct?, az?, titolo?, origine?, fine?, desc?}}` (elenco `KCAMPI`) — campi cambiati da bacheca, sposta/duplica, scheda in modifica (28/11), contatti e aziende aggiunti da un'azione | `applicaCampi()` (riscrive i campi dagli originali `_o…`) |
| `crm_ordine` | `{ "pipeline\|stato": [idDeal…] }` — ordine manuale delle tessere in colonna | `colAll(p, s)` |
| `crm_nuovi` | deal creati dall'utente (`NUOVO-001…`) | aggiunti a `deals` all'avvio |
| `crm_vista` | `{vista, pipP, fl:{pip,sta,res,esi}}` | stato iniziale `S` |
| `crm_gruppi` | `{elenco:[g1,g2], bacheca:[g1,g2]}` | «Visualizza per» |
| `crm_ordcol` | `{campo: [chiavi…]}` — ordine libero delle colonne della bacheca | `ordinaCol` |
| ~~`crm_cal`~~ | ~~`{mod, campo}` — mese/settimana e quale data mostrare~~ (superato il 27/11: tolta con il Calendario dei deal) | — |
| `crm_progresso` | `tacche \| frecce \| nessuno` | indicatore pipeline |
| `crm_menu` | `aperto \| chiuso` — menu laterale | menu |
| `tema` | `light \| sabbia \| salvia \| dark` (assente = segue il sistema operativo) | stile |
| `crm_sosp` | `{idDeal: motivo}` — deal in **standby** (motivo obbligatorio, ≤ 300 caratteri; nel codice il nome è rimasto «sosp», da «Sospeso») | `sospeso(d)`, `segnaSosp()`, `CRM_API.standby()` e `impostaStandby()` (~~blocco in `bozzaSosp()`~~: residuo dell'interruttore tolto dalla scheda il 28/11) |
| `crm_pipe` | `{ordine:[nomi], def:{nome:{stati:[{n,t}], rinom:{statoOriginale:statoAttuale}}}, ren:{pipelineOriginale:nomeAttuale}, canc:[pipeline eliminate], cats:[categorie], seedCat, attivati}` — le pipeline e i loro stati; `def[nome].cat` è la categoria; `seedCat` e `attivati` segnano due sistemazioni fatte una volta sola (categorie iniziali del 25/11, stato «Attivati» del 28/11) | `PP`, `statiP(p)`, `pipNomi()`, `mapBase()` |
| `crm_quando` | `{idDeal: {pipeline: data}}` — da quando il deal è in quello stato | `giorniStato()` |
| `crm_chiusure` | `{idDeal: {m: motivo, i: cifra, q: data, az: id dell'azione o nota che ha generato il fail, pr: stato da cui il deal è stato chiuso}}` — motivo (e cifra) di vinto/perso; `pr` serve a riaprire il deal nello stato di prima | `bloccoChiusura()`, `chiediChiusura()` |
| `crm_amb` | ultima pipeline scelta nel selettore in barra (solo vista Pipeline) | `S.pipP` |

Queste sono le chiavi dell'area Deal. Le altre (`crm_azioni`, `crm_az2`, `crm_anag`, `crm_area`, `crm_forzature`, `crm_eliminati` (29/11), `crm_split_v1`, `crm_azdata_v1…v7`) e l'elenco completo (28 chiavi `crm_…` più `tema`, dal 29/11) sono in `ARCHITETTURA.md`.

**Annulla** (avviso con pulsante + Ctrl+Z): ogni modifica prende uno **snapshot** (JSON dello stato prima) e passa al `toast(messaggio, funzioneAnnulla)`; la funzione ripristina lo snapshot e ridisegna.
La barra in basso `#bar` dice chiaramente che spostamenti e deal nuovi sono **solo in questo browser**; «Azzera spostamenti» li toglie tutti (con Annulla).
Tutti gli accessi a localStorage sono in `try/catch` (su `file://` può essere vuoto o lanciare).

## 5. Lo stato dell'interfaccia (`S`) e il disegno

`S` = `{vista, pip, pipP, fl:{pip,sta,res,esi}, q, scope, ord, dir, gr:{elenco,bacheca}, chiusi, prog, menu}`.

`disegna(cambioVista, cercato)` è l'**unico punto di ridisegno**: legge `S`, calcola `filtrati()`, mostra la sezione giusta, richiama la funzione di disegno della vista (`disegnaElenco / disegnaPipeline / disegnaBacheca`; ~~`disegnaCalendario`~~ tolta il 27/11), poi ricostruisce l'indicatore di progresso, evidenzia il deal selezionato, riaggancia la scheda, aggiorna la barra in basso e salva `crm_vista`.
Si ridisegna **tutto** a ogni cambio (~~504~~ 396 deal sono pochi): niente aggiornamenti parziali, niente incoerenze. Si preservano solo le posizioni di scorrimento.
- `cambioVista = true` → anima il cambio di vista e riposiziona la vista.
- `cercato = true` → ricerca o filtro: porta a sinistra la prima colonna con risultati (§9).

## 6. Filtri (liste di spunte)

~~Quattro~~ Cinque filtri in **checklist** (dal 29/11 c'è anche Categoria, in testa): Categoria, Pipeline, Stato, Responsabile, Esito (`S.fl[k]` = array; con una categoria scelta Pipeline propone solo le sue pipeline; Categoria e Pipeline nascosti nella vista Pipeline; **vuoto = tutti**; esito parte da `["aperto"]`). Sono `<details class="chk">` con `<input type=checkbox>`; il riepilogo dice «Tutti»/«N scelti»; il tasto Spazio funziona; il focus si ripristina dopo il ridisegno.
Valgono **uguali in elenco e bacheca** (~~e calendario~~, tolto il 27/11). Nella **pipeline** la pipeline è a scelta singola (`S.pipP`): ~~radio a sinistra, e Stato/Esito non compaiono~~ (superato il 23/11, vedi §7.5: la pipeline si sceglie dal selettore `#amb` in barra, il filtro Pipeline a sinistra sparisce e restano Stato, Responsabile ed Esito).

Due variabili da non confondere:
- `S.pip` = «la pipeline scelta» (**una sola**, oppure vuota se sono 0 o più di 1). Serve a ciò che richiede una pipeline sola: spostare di stato, precompilare un deal nuovo, titolo «in PIACENZA».
- `ctx()` = «con quali pipeline leggere stato ed esito»: `S.pip`, oppure l'array delle pipeline spuntate, oppure vuoto (= tutte quelle del deal). `stati(d, p)` accetta stringa, array o niente.

`filtrati()` applica nell'ordine: pipeline → categoria (solo Elenco e Bacheca) → stato → responsabile → esito → ricerca (scope: Tutto, Deal, Azienda, Contatto, Etichetta; ~~Pipeline~~ tolto il 29/11). Gli indici di ricerca (`d._t`, `d._s`) si preparano una volta in `prepara(d)`.

## 7. Le viste dei deal (tre; erano quattro fino al 27/11)

### 7.1 Elenco
Tabella ordinabile (clic sull'intestazione). **«Visualizza per»**: due livelli di raggruppamento opzionali («Raggruppa per», «Poi per»), righe di gruppo comprimibili (clic o Invio) con conteggio. Non c'è sintesi, solo raggruppamento: è una questione d'ordine. Un deal con più valori compare in ogni gruppo; il conteggio dice «327 deal · 330 righe».

### 7.2 Pipeline
Colonne = stati della pipeline scelta (`statiP(p)`: ogni pipeline ha i suoi, §7.5; ~~`M.stati`~~). Le intestazioni di Prospect, win e fail hanno colori fissi (25/11): Prospect grigio a contrasto col tema, win verde con testo nero, fail rosso con testo bianco. Tessere trascinabili (HTML5 drag&drop nativo) con **linea di inserimento** tra due tessere; riordino nella stessa colonna; ordine ricordato (`crm_ordine`). Altri modi per spostare: tasto destro → «Sposta in…», dalla scheda. Ordine predefinito: ~~priorità, poi~~ aggiornamento, dal più recente (`defCmp`; la priorità è stata tolta il 20/11). Navigazione a tacche/frecce (§9).

### 7.3 Calendario (tolto il 27/11)
> **Superato il 27/11.** La vista Calendario dei deal è stata eliminata (con `disegnaCalendario`, la chiave `crm_cal` e il tasto 4). Le azioni con data si vedono nell'area Azioni (Agenda, Settimana, Mese), §17. Scorciatoie di oggi nei deal: 1 Elenco, 2 Pipeline, 3 Bacheca, N nuovo deal, / cerca, M menu. Testo della versione precedente:
> ~~Mese o Settimana; il selettore «Mostra» sceglie la **data**: Scadenze (azioni con data + scadenza del deal; predefinita), Creazione, Ultimo aggiornamento. Fino a 3 deal per cella poi «+N altri». Rosso/arancio = scadenza passata ancora aperta; grigio = azione fatta. «+» nel giorno crea un deal con quella scadenza.~~

### 7.4 Bacheca (colonne alla Trello per un campo scelto)
Il cuore è il **motore di raggruppamento** `CAMPIG` (condiviso con l'elenco):

```js
CAMPIG = { campo: { n: "Etichetta", val: function (d) { return [valori…]; }, tutti: function () { return [colonne fisse]; } } }
```
- `val(d)` restituisce **sempre un array** (anche per campi a valore singolo) → i campi a più valori funzionano senza casi speciali.
- `tutti()` (opzionale) dà le colonne fisse anche se vuote (responsabili, esiti…); gli altri campi mostrano solo i valori presenti; «— senza … —» in fondo.
- Campi: Stato (solo nell'elenco), Esito, Responsabile, Pipeline, Categoria della pipeline (25/11), Azienda, Contatto, Origine, Etichetta, Scadenza/Creazione/Aggiornamento (per mese).
- `chiavi(l, campo)` ordina le colonne; `ordinaCol` applica l'**ordine libero** scelto dall'utente (`crm_ordcol`).

**Regole di prodotto decise da Paolo (non negoziare senza chiedere):**
1. Le **colonne** (1° raggruppamento) **non** possono essere per **Stato** ~~né per **Pipeline** (sono proprie della vista Pipeline)~~ (superato il 28/11, voce AE della lista lavori: «Colonne per» offre di nuovo Pipeline e la scelta resta salvata). Predefinito: Responsabile.
2. Il 2° raggruppamento («Raggruppa per», crea le **corsie**) ammette la Pipeline ma **non** lo Stato.
3. Le **colonne sono la classificazione principale**: intestazioni tutte uguali con barra d'accento in alto; senza corsie, titolo e corpo hanno lo **stesso sfondo** (una colonna unitaria).
4. Le colonne sono **riordinabili liberamente** trascinando l'intestazione (non hanno un ordine intrinseco).
5. Tra le colonne c'è **spazio** e una **riga verticale continua** (3 px, grigia) per tutta l'altezza, anche attraverso le corsie. È un elemento assoluto (`.bac-sep`, uno per bordo, posizione calcolata con le variabili CSS `--i`, `--col-w`, `--bg`).
6. Navigazione: **solo tacche fisse** (+ due frecce tonde), niente «Stile» né INIZIO.

**Trascinamento nella bacheca**
- *Deal*: cambia il campo della colonna (e quello della corsia). Si può cambiare per trascinamento solo `resp` (salvato in `crm_campi`) e `stato` quando c'è una pipeline sola; gli altri danno un avviso. Tutto annullabile.
- *Colonna*: la colonna di destinazione dipende **solo dalla posizione orizzontale** del cursore (`colDaX`), **a qualunque altezza** (sotto l'intestazione, nello spazio tra colonne). Il feedback è la **linea d'accento nello spazio** (`.bac-sep.on`) nel punto di inserimento; non compare se il rilascio non cambierebbe nulla. Lezione: non agganciare il feedback all'elemento sotto il cursore (l'utente scende col mouse).
- Trascinando un deal si illuminano le due righe ai lati della colonna sotto il cursore.

### 7.5 Pipeline personalizzabili, sposta/duplica, chiusure, tempo nello stato (23/11)

**Regole di prodotto decise da Paolo** (le sue parole in sintesi):
- **Stati obbligatori (25/11 e 28/11)**: il primo stato è il **Prospect** (= mai contattato), il secondo è **«Attivati»** (= contattato almeno una volta): tutti e due aperti, rinominabili, non eliminabili né spostabili. Ogni pipeline ha esattamente uno stato di **win** e uno di **fail** (scelti dall'elenco o creati sul posto, rinominabili). Schema base di una pipeline nuova (`SCHEMA_BASE`): Prospect, Attivati, In corso, Vinto, Perso; in alternativa si copiano gli stati di un'altra pipeline. Le pipeline nate dai dati importati hanno i 12 stati di Mokapen più «Attivati».
- Una pipeline è solo «un ambiente di vendita»: l'utente sceglie nome e stati, punto. Ogni stato ha un tipo (aperto, vinto, perso).
- Dal pannello **Gestione pipeline** (ingranaggio in barra, o «GESTISCI» nel selettore; titolo «Pipeline: crea, modifica, gestisci, elimina») si crea, rinomina, riordina, **duplica** (copia gli stati, non i deal: «Nome (2)», «(3)»…) ed elimina. Tasto destro su una pipeline: Duplica / Elimina.
- Negli stati: rinomina, riordina, elimina, aggiungi. Se si elimina uno stato con deal dentro, si sceglie dove spostarli. Gli aperti stanno prima di vinti e persi (altrimenti le tacche di avanzamento non tornano). Vincoli (`validaEd`): nome della pipeline unico e senza il segno `|`; nomi di stato non vuoti e non ripetuti; primo e secondo stato aperti; uno stato di win e uno di fail indicati; stesso nome di stato = stesso tipo in tutte le pipeline.
- **Eliminare una pipeline non elimina i deal**: vanno in **«Non assegnati»** (stato abbinato per nome, altrimenti per tipo). Avviso: finestra con intestazione e bordo nel colore di pericolo del tema, scritta «NON si può annullare»; senza il pulsante «Nuova pipeline». «Non assegnati» non si elimina né si rinomina.
- **Menu del tasto destro sul deal** (29/11, `menuDeal`): Apri deal · Sposta in un'altra pipeline › · Duplica in un'altra pipeline › · Stato › (Standby, Vinto, Perso: `statoSub`, che chiama `CRM_AZ.gestisci` come la tendina «Stato del deal») · separatore · Elimina… (`eliminaDeal`: conferma con `confermaAv`, id in `crm_eliminati`, «Annulla» dal messaggio). Regole in `MODELLO_E_REGOLE.md` §2 (punto 10) e §5.
- **Sposta/duplica un deal in un'altra pipeline**: dalla scheda (pulsanti accanto alla pipeline) o con il tasto destro sull'anteprima. Il menu contiene **solo** le altre pipeline, con sottomenu degli stati aperti (gli spostamenti tra stati della stessa pipeline restano al trascinamento). Il dialogo mostra cosa il deal porta con sé (responsabile, persone a supporto, referenti) e lascia tenerlo o cambiarlo. ~~Spostare un deal chiuso lo riapre.~~ (superato il 4/12) **Dal 4/12**: nel menu «Sposta», sotto ogni pipeline, dopo gli stati aperti ci sono anche Vinto, Perso e «Standby…»; nella finestra «Sposta» lo stato si sceglie tra aperti e chiusi, più la casella «In standby» con il motivo. Uno stato aperto riapre il deal (e toglie lo standby); Vinto o Perso lo fanno arrivare chiuso (motivo e cifra chiesti solo se cambia l'esito); «In standby» lo fa arrivare fermo. «Duplica» resta solo sugli stati aperti.
- **Vinto e perso**: chiedono sempre il **motivo** (obbligatorio, ≤ 300 caratteri); il vinto chiede anche la **cifra** (anche 0). Vale per trascinamento, scheda, nuovo deal. Riaprire chiede conferma e toglie la chiusura. Dal 25–26/11: la descrizione di un fail viene salvata anche come nota nello storico del deal; riaprire un deal chiuso, cambiargli l'esito o riportare in Prospect un deal già contattato passa dalla finestra «Attenzione», che chiede un motivo obbligatorio e lascia nello storico una **«Revisione»** (`MODELLO_E_REGOLE.md`).
- **Tempo nello stato**: «N g» sulle tessere (rosso da 30 giorni in poi), colonna «Nello stato» nell'elenco, riga nella scheda. Per i deal importati conta dalla data di aggiornamento del file (approssimato).
- **Selettore pipeline in barra**: c'è **solo** nella vista Pipeline (ogni pipeline ha colonne diverse, quindi «tutte» non esiste); nelle altre viste vale il filtro Pipeline a sinistra, che nella vista Pipeline non c'è. In Pipeline i filtri Stato, Responsabile, Esito ci sono sempre (Esito parte da «Tutti», separato da quello dell'elenco).

**Come è fatto** (`crm.js`):
- `PP` (salvato in `crm_pipe`) tiene l'elenco, gli stati e le **rinomine** (`rinom` per gli stati, `ren` per le pipeline) perché i deal importati portano i nomi originali: `mapBase(p, s)` applica la rinomina **solo ai deal importati**, non ai creati dall'utente (`_nuovo`). `statoValido` ripiega sul primo stato aperto se uno stato è rimasto orfano.
- Salvare uno stato rinominato passa da **nomi provvisori** (`\u0001n`) in due fasi, così anche gli scambi di nome funzionano (`remapStato`). `rinominaPip` riscrive ogni chiave che contiene il nome (mod, quando, ordine, campi, filtri).
- `TIPO` è la mappa nome-stato → tipo ricostruita da tutte le pipeline (`ricostruisciTIPO`); da qui il limite «un nome, un tipo».
- Le chiusure passano da `conChiusura` (sposta, posiziona, nuovo deal), con Annulla che ripristina anche la chiusura.
- `apriSposta(d, modo, pre)` costruisce il dialogo; la copia è un deal nuovo `NUOVO-nnn` con `copia_di`, senza azioni né scadenza.
- Il menu del tasto destro supporta **sottomenu** (`sub:` negli item, in `stile-paolo.js`): al passaggio del mouse, clic o freccia destra. Dal 29/11 ogni voce, anche nei sottomenu, accetta `hint`, `danger` e `disabled` (spenta ma visibile, saltata dalle frecce; CSS `.ctx button:disabled`).

## 8. La scheda di dettaglio agganciata alla tessera

Ispirata alla scheda di un'app di calendario. `<dialog id="sch">` **non modale** (`show()`, non `showModal()`): il resto resta utilizzabile.
- **Posizione** (`agganciaScheda`): a destra della tessera; se manca spazio a sinistra; se manca ancora, sopra. Centrata sul **pezzo visibile** della tessera (`parteVisibile`: ritaglia la tessera con i contenitori che scorrono), mai sopra la barra degli strumenti, con una **freccina** che punta alla tessera.
- **Prima apertura** (29/11): `scheda()` apre la finestra con opacità 0 e senza animazione, la posiziona, la riposiziona nei due fotogrammi successivi e solo allora la mostra con `appear`. Serve a evitare che compaia per un istante in un posto sbagliato (segnalazione di Paolo, punto AT).
- **Cambio deal**: cliccando un'altra tessera la scheda **scivola** lì (180 ms) senza richiudersi; l'animazione di comparsa c'è solo all'apertura vera.
- **Segue** la tessera se la vista scorre; se la tessera sparisce (filtro) o esce dalla vista, resta ferma senza freccina. Trascinata per l'intestazione si sgancia fino alla prossima tessera.
- **Chiusura**: Esc, ✕, clic sul vuoto (il clic prosegue sul bersaglio). **Non** la chiudono: clic su un'altra tessera, barra degli strumenti, menu laterale, avvisi, menu del tasto destro (`TILE`, `ESENTI`). Punto unico di chiusura: `dlg.tryClose` (~~qui si innesterà la barra «modifiche non salvate» quando i campi saranno modificabili~~: fatto il 28/11, vedi sotto).
- **Deal selezionato**: finché la scheda è aperta, il bordino sinistro della tessera/riga prende il colore d'accento (niente cambio di sfondo: la tinta non si vedeva).
- Tessere trovate con `elDi(id)` tramite le mappe `VISTA_EL` / `VISTA_SEZ` (un selettore per vista).

**Contenuto della scheda, dall'alto (28/11)**
- Intestazione con l'angolo colorato: icona, la scritta «DEAL» e il nome del deal (come nel pannello azione).
- Riga **Pipeline / Stato**, con i pulsanti «Sposta in un'altra pipeline…» e «Duplica…»; se esistono altri deal della stessa azienda o dello stesso contatto, il pulsante «PRESENTE IN 1 ALTRO DEAL / IN ALTRI N DEAL» (popup per azienda o per contatto).
- Elenco dati: Responsabile, A supporto, Aziende, Contatti, Origine, Creato, Aggiornato, Data fine, Nello stato, Copie, Id. A destra **occhio / matita / Salva**: la matita rende modificabili titolo, responsabile, persone a supporto, origine, data fine e descrizione (dall'1/12 anche azienda, una sola, e contatti, più di uno: si aggiungono e si tolgono, con le domande di associazione; accanto a ogni nome una matita apre la sua scheda per modificarlo); si salva con il pulsante, con Invio, o con Ctrl+Invio nella descrizione; le modifiche vanno in `crm_campi`.
- In modifica il resto della scheda e lo sfondo sono inerti (`body.sch-mod`); uscire con modifiche non salvate chiede Salva / Scarta / Continua a modificare (`schEsci`). Dal 3/12 la barra «Stato del deal» in fondo resta attiva anche in modifica (Aperto / Standby / Vinto / Perso); se la scheda si ridisegna, i campi scritti e non salvati restano (`schCampi` / `schRimetti`).
- ~~Se il deal è fermo (§17), il riquadro «Deal fermo da N giorni» con «Fissa un'azione».~~ Dal 29/11: se l'etichetta del deal è DEAL SCADUTO o DEAL FERMO, il riquadro con quel titolo, il dettaglio e «Fissa un'azione».
- **Ultime azioni** (fino a 4, con badge e comandi attivi) e il pulsante «Aggiungi/Gestisci azioni», che apre il pannello azione.
- **Descrizione**.
- Barra fissa in fondo (`#schBar`): la tendina **«Stato del deal»** con Aperto / Standby / Vinto / Perso, disegnata da `CRM_AZ.dealBar` e ridisegnata a ogni evento `crm-stato`.
- ~~Interruttore «Sospeso» (poi «Standby») con il motivo, sopra le azioni~~ (tolto il 28/11: lo standby si mette e si toglie dalla tendina; nel codice restano pezzi non più usati, voce AN della lista lavori).

## 9. Navigazione tra le colonne (pipeline e bacheca)

- **Tacche** (una lineetta per colonna; accese quelle «in vista» = almeno metà visibile) oppure **Frecce** (nastro a chevron con conteggio e nome) oppure **Nessuno** — scelta con il pulsante «Stile» (solo pipeline). Più due frecce tonde (passo di una colonna) e INIZIO (solo pipeline).
- **Regola dell'avanzamento** (`vaColonna`):
  - clic sulla **prima tacca/freccia fuori vista a destra** → la vista **scala di una sola colonna** (la colonna cliccata non diventa l'inizio);
  - clic su una più lontana a destra → porta avanti il minimo per mostrarla intera, a passi di colonna;
  - clic a **sinistra** → quella colonna va al bordo sinistro;
  - clic su una già in vista → solo una piccola scossa all'intestazione.
- **Posizione di partenza**: all'apertura, cambiando pipeline, cercando o filtrando, la **prima colonna con risultati diventa la prima a sinistra** (apertura: istantaneo; ricerca/filtro: morbido). Se la prima colonna è vuota, INIZIO risulta attivo: è voluto.
- Spazio vuoto in coda (`.board.coda::after`, `padding-right` nella bacheca) per poter portare a sinistra anche le ultime colonne.
- Generalizzazione (da copiare): le funzioni usano `scorr()` (il contenitore che scorre) e `colonne(b)` (le colonne), quindi lo stesso codice serve pipeline e bacheca; `voci()` produce le voci di tacche/frecce da quello che c'è sullo schermo.
- **Barra di scorrimento compatta (23/11)**: con più di `MAXTACCHE` (16) colonne — tipico: bacheca raggruppata per Azienda (~324) o Contatto (~327) — le tacche non vengono disegnate (centinaia di lineette schiacciavano la ricerca). Al loro posto `progresso()` mette `.tacche.compatto` con una barra `.scrub` (cursore `.scrub-th` = colonne in vista) e il testo `.scrub-t` «a–b di N» (nascosto ≤1300 px). Clic o trascinamento sulla barra → `scrubVai()` porta a sinistra la colonna corrispondente alla posizione. `navStato()` aggiorna cursore, testo e `aria-valuenow`. Fino a 16 colonne restano le tacche normali. Le `.tacche` hanno `flex:0 1 auto; min-width:0; overflow:hidden`: non spingono mai fuori la ricerca. Test: `strumenti/verifica_crm_bacheca_scrub.py`.

## 10. Nuovo deal da ogni vista

Doppio clic o tasto destro su ~~un giorno /~~ colonna pipeline / colonna o cella bacheca (`areaNuovo()`, `preGr()`) → nuovo deal precompilato (il giorno era del Calendario, tolto il 27/11); pulsante «Nuovo deal» (solo «+» sotto 1300 px), tasto **N**, «+» nell'intestazione di colonna (pipeline: precompila lo stato; bacheca: stato/responsabile/pipeline), ~~«+» nel giorno del calendario (precompila la scadenza)~~. Finestra non modale; solo il titolo è obbligatorio; più contatti separati da `;`. Con modifiche non scritte Esc/✕ mostrano la barra Crea / Non creare / Continua (`guardClose`). Dopo la creazione: id `NUOVO-001…`, salvataggio in `crm_nuovi`, scheda aperta sul nuovo deal, **filtri tolti automaticamente se lo nasconderebbero** (l'avviso lo dice). Manca la cancellazione di un deal creato (solo l'Annulla subito dopo).

## 10b. Struttura della pagina e barra (23/11)

- Colonna **`.rail`** a sinistra, a tutta altezza, **sempre visibile anche a menu chiuso**: Deal, Azioni, Contatti, Aziende e Team (gestione utenti): ~~le ultime tre inerti, in attesa delle rispettive aree~~ oggi è inerte solo Team (`aria-disabled`). L'ultima area aperta viene ricordata (`crm_area`: `deal`, `azioni`, `ct`, `az`). Le icone partono sotto il titolo.
- Il titolo «CRM Citiculture» non ha più la riga dei dati: l'informazione («Dati Mokapen al …») è nel tooltip del titolo (`#dati` resta nascosto per i test).
- Barra: pulsante menu, selettore pipeline (solo vista Pipeline), ingranaggio, **riquadro di ricerca** con «Cerca per» (Tutto, Deal, Azienda, Contatto, Etichetta; ~~Pipeline~~ tolto il 29/11, con il salto alla pipeline che corrispondeva; **sempre «Tutto» all'apertura**, non si ricorda) e conteggio dei risultati **nel colore di dettaglio** del tema. Con tacche e frecce in barra (Pipeline, Bacheca) sparisce la scritta «Cerca per» per far posto. La barra resta su **una riga**.
- **Segno dei filtri attivi** (29/11, `segnoFiltri`): a menu laterale chiuso il pulsante del menu (`#menuToggle` nei Deal, `#menuToggle4` nelle Azioni) porta un pallino col numero dei filtri laterali diversi da quelli di partenza (Deal: Pipeline fuori dalla vista Pipeline, Stato, Responsabile, Esito diverso da «Aperti» in Elenco e Bacheca o da «Tutti» in Pipeline; Azioni: Assegnata a, Pipeline, Status del deal, Canale, Direzione, e in Settimana e Mese Tipo ed Esito). La ricerca non conta: è sempre visibile in barra. Contatti e Aziende non ce l'hanno.
- Le voci dei menu a tendina hanno sfondo e colore del tema (`select option`), altrimenti nel tema scuro diventano illeggibili.

## 11. Stile (design system di Paolo)

> **Dal 29/11 il documento di riferimento per gli stili è `STILI.md`**: tre fogli con un compito ciascuno (`stile/stile-paolo.css` base e temi, `crm-colori.css` colori con un significato, `crm.css` componenti), dove va una modifica, mappa di `crm.css`, verifica di una pulizia. Qui sotto restano le regole generali del design system.

Fonte: `STILE-PAOLO.md` / `stile-paolo.css`. **Regola d'oro: mai colori, spaziature, dimensioni o tempi scritti a mano nelle regole; tutto dai token.**
- Spaziatura (base 4 px): **solo** `--s-1, --s-2, --s-3, --s-4, --s-6, --s-8` (non esistono `--s-5` né `--s-7`: usarli è un errore silenzioso).
- Tipografia: una famiglia, 5 dimensioni (`--fs-xs…xl`), 3 pesi. Raggi `--r-s/m/l/pill`. Colori semantici (`--c-bg`, `--c-panel`, `--c-sunken`, `--c-line`, `--c-text`, `--c-text-2`, `--c-text-3`, `--c-accent`, `--c-accent-soft`, `--c-hover`…).
- Quattro temi (`data-theme`): **Chiaro** (accento blu), **Sabbia** (caldo, accento verde petrolio), **Salvia** (freddo, accento blu ardesia), **Scuro** (accento arancione). Sabbia e Salvia sono i temi «soft»: fondi non bianchi, contrasto del testo ≥ 4,5:1 ma più morbido. Niente pulsante «Sistema»: senza scelta salvata il tema segue il sistema operativo (chiaro o scuro, anche in tempo reale); la scelta dell'utente vince ed è per-utente (in futuro salvata nel profilo).
- `[hidden] { display:none !important }` (vince anche su grid/flex).
- **Contrasto ≥ 4,5:1** verificato con uno script (§12). Scostamenti dalla guida, per restare leggibili: niente `.block.past` (opacità 55%); testo secondario sulle tessere colorate leggermente più forte; scadenza passata con colore di avviso mescolato al testo; icone nuove nello stesso tratto.
- Animazioni brevi; rispetto di `prefers-reduced-motion`.


**Ritocchi del 29/11** (blocchi in fondo a `crm.css`): pannello azione senza azione aperta senza la cornice scura attorno ad «Aggiungi azione»; schede di contatto e azienda con l'angolo colorato e l'icona (`titoloAnag` in `anag.js`); interruttori con un solo disegno di base (pista 30×16, pallino 12 px, colore spento `--c-text-3`, acceso `--c-accent`; eccezione: le mezze pillole dello Stato nel modulo di nuova azione); regole per gli schermi stretti (`DOCUMENTO_GENERALE_CRM.md` §6.7b).
## 12. Verifica (come si prova che funziona)

Dal 28/11 le prove sono **45** (`strumenti/verifica_crm_<nome>.py`, Playwright in Python + Chromium, pagina aperta da `file://`) e si lanciano con l'esecutore:

```
cd "<cartella CRM>"; export LD_LIBRARY_PATH=/tmp/xd/usr/lib/x86_64-linux-gnu
python3 strumenti/esegui_prove.py "$PWD" [nome ...]      # senza nomi: tutte
```

Per ognuna l'esecutore scrive OK, BASE, FALLITA, ERRORE o SENZA ESITO. Stato al 28/11 sera: 45 su 45 OK. Ambiente (Playwright e Chromium vanno reinstallati a ogni sessione), elenco delle prove, cosa controlla ciascuna e regole (in primo piano, al massimo 4 insieme): `GUIDA_PROVE.md`.

> **Superato il 28/11** (testo del 23/11: lancio a mano prova per prova, file `/tmp/t/verifica.py`, suite di 14 prove): ~~Playwright (Python) + Chromium in una VM; la pagina si apre da `file://`. Ogni test lancia nei due temi, controlla **zero errori in console**, contrasti, comportamento. Avvio: `python strumenti/verifica_crm_<nome>.py "<cartella CRM>"` (richiede Playwright). Dal 23/11 c'è anche `verifica_crm_pipeline_gestione.py` (crea/duplica/chiude/rinomina/elimina pipeline, interruttore in barra). I test vecchi leggono `/tmp/t/verifica.py` (copia di `verifica_crm.py`): crearla prima di lanciarli. **Confronto con la versione precedente**: copiare la cartella in `/tmp/old` con i `.bak` e lanciare lo stesso test sui due: contano le differenze, non i `false` isolati (alcuni sono attesi). Suite: `verifica_crm` (base), `trascinamento_ricerca`, `navigazione`, `avanzamento_colonne`, `progresso_ricerca`, `menu_filtri`, `selezione`, `scheda_agganciata`, `calendario_nuovo`, `bacheca_raggruppamenti`, `bacheca_colonne`, `bacheca_navigazione`, `bacheca_separatori`, `filtri_checklist`. `chkshim.py` fa sì che i test scritti per i vecchi menu a tendina pilotino le nuove spunte.~~

Lezioni di test:
- Su `file://` **non** usare `add_init_script` che scrive in localStorage: a ogni ricaricamento cancella lo stato.
- Il trascinamento nativo **non si pilota con il mouse** in headless: si inviano **eventi sintetici** (`new DragEvent('dragover', {dataTransfer, clientX, clientY})`).
- I test lanciati in parallelo su una macchina lenta danno falsi timeout: una suite alla volta, con attese esplicite dopo ogni ridisegno (le animazioni durano 180–800 ms).
- Un clic su un elemento nascosto fa fallire il test: il test deve rispecchiare la regola di visibilità.

## 13. Errori incontrati (da non ripetere)

1. **Collisione di nomi nell'IIFE**: le dichiarazioni di funzione si sollevano (hoisting): una funzione nuova chiamata `posiziona` ha sostituito quella del trascinamento e ha rotto il drag&drop senza errori. → Nomi univoci; in caso di regressioni strane, fare un *bisect* contro i backup.
2. Un `replace` che ha trasformato il resto di una riga JS in commento → dopo ogni sostituzione, `node --check crm.js`.
3. Contrasto sotto 4,5 su testo piccolo dentro tessere colorate → colore mescolato al testo.
4. Una tinta per il deal selezionato troppo debole → bordino d'accento.
5. Barra degli strumenti troppo stretta con il quarto pulsante → etichetta nascosta sotto 1300 px, selettore viste con pulsanti flessibili.
6. Una domanda («cosa ne pensi?») quando Paolo voleva l'azione → preferenza salvata: **le modifiche chieste si fanno, senza chiedere conferma**. Si chiede solo se la richiesta è davvero ambigua o irreversibile.
7. Il feedback di trascinamento legato all'intestazione: l'utente lo vuole valido a qualunque altezza (§7.4).
8. Filtri con elementi rimossi dal DOM (`#lSta`, `#fPip`…) lasciano riferimenti in `disegna()`: dopo un cambio di struttura cercare tutti gli `$("#…")` orfani.

9. **Test e ambiente** (23/11): nel Chromium della VM può mancare `libXdamage` (si estrae con `apt-get download libxdamage1` + `dpkg -x` e `LD_LIBRARY_PATH`); un pulsante con `aria-disabled="true"` fa attendere Playwright all'infinito (usare `force` o `eval click`); una finestra non modale aperta copre i pulsanti del test; i comandi in background vengono terminati a fine turno.
10. **Il selettore «Cerca per»** spostato dentro il riquadro ha rotto due test che misuravano il vecchio selettore fuori dal riquadro; i test che sceglievano la pipeline dal filtro laterale vanno ora sul selettore `#amb`.
11. **Ordine dei dati**: `crm_dati.js` è generato; il nome «Non assegnati» è anche in `strumenti/genera_crm.py`, altrimenti una rigenerazione riporta «Senza etichetta». Al primo avvio il codice migra le vecchie chiavi del browser.
12. **Elementi per colonna in numero variabile**: una riga di tacche una-per-colonna funziona con 6 colonne e si rompe con 324 (bacheca per azienda). Ogni controllo ripetuto per colonna/riga va dotato di una soglia e di una forma compatta (§9, barra `.scrub`); i vecchi test che raggruppavano per «az» ora usano «scad».
13. **Documentazione rimasta indietro** (29/11): tra il 23 e il 28/11 il programma è cambiato molto e questa guida no; dichiarava «stato attuale» e descriveva un programma che non esisteva più (quattro viste, Calendario, «Azioni 2»). → A ogni giro di modifiche si aggiornano `LISTA_LAVORI_CRM.md` e il documento che descrive la parte toccata (§19); ogni affermazione si controlla sul codice (ricerca nel testo, sonda nel browser), non sul ricordo.
14. **Ambiente delle prove non stabile** (29/11): Playwright, Chromium e le librerie in `/tmp` possono sparire tra una sessione e l'altra, e la cartella predefinita dei browser viene svuotata. → Seguire `GUIDA_PROVE.md` prima di lanciare; una prova rossa per un browser mancante non è un errore del programma.

## 14. Limiti e decisioni aperte

- **Dove salvare i dati** (da decidere): oggi tutto è nel browser (non nell'Excel né in Mokapen). Opzioni valutate: server locale + Excel come fonte (serve anche per modificare e per i chatbot) oppure restare statici o un servizio cloud. ~~Paolo: «per ora non farlo, ci pensiamo poi».~~ (superato il 20/11: deciso un database Postgres su Supabase con un programma Python; oggi è ancora tutto nel browser; vedi `PASSAGGIO_PYTHON_SUPABASE.md`).
- **Brand o stile di Paolo**: ora vale lo stile di Paolo (verde petrolio/arancione del marchio esclusi).
- **Dati freschi**: la pagina mostra il report del 28/10/2026 (389 deal nel file, 396 nell'app con le 7 copie); l'export più recente ne ha 504 (dato del 23/11, non ricontrollato).
- Trascinamento su **touch** non funziona (restano il tasto destro e la scheda).
- Non fatto: cancellazione di deal creati; ~~campi modificabili nella scheda~~ (fatto il 28/11, §8); ~~trascinamento di eventi tra giorni del calendario~~ (il Calendario dei deal non c'è più; in Agenda il trascinamento cambia il giorno di un'azione); linguette «prima/dopo» sulle intestazioni; percorso non lineare personalizzabile.
- **Pipeline e stati stanno nel browser** (`crm_pipe`), come il resto: il passaggio a Supabase è previsto (`SCHEMA.md`, bozza 2).
- Un nome di stato ha **un solo tipo** in tutte le pipeline.
- «Nello stato da» dei deal importati è approssimato dalla data di aggiornamento del file.
- Da decidere (`QUESTIONI_APERTE.md`): sospeso o «Da rilanciare / recall 2027»; vinto/perso come stati o come chiusure; linearità della pipeline; coltivazione (`COLTIVAZIONE.md`); titolo del deal quando un'azienda ne ha più d'uno; ~~i 5 deal con più pipeline~~ (separati il 25/11).
- ~~Contatti, Aziende e Team sono solo icone inerti.~~ Solo Team è inerte.
- **Aperto oggi**: `LISTA_LAVORI_CRM.md`, voci 11 (utenti, fusi orari, registro di chi ha fatto cosa), 15 (estetica), 25 (navigazione fissa), S (prove), T (deal «Non assegnati»: 344 su 396), AF (filtri uniformi tra le viste), AL (Vivaio), AM (vista di apertura dell'area Azioni), AN (residui nel codice).
- Raggruppare per Azienda in bacheca produce ~320 colonne: ammesso ma poco pratico (meglio l'elenco).

## 15. Catalogo delle idee riusabili (da copiare in altri programmi)

- **Indicatore compatto a soglia**: oltre N elementi, sostituire N segni con una barra-cursore cliccabile/trascinabile + testo «a–b di N» (§9).

1. **Dati fissi + sovrapposizione delle modifiche + snapshot per l'Annulla** (§4): rende ogni modifica reversibile e il «torna all'originale» banale.
2. **Un solo `disegna()`**: tutto ridisegnato da uno stato unico; si preservano solo scorrimento e focus.
3. **Motore di raggruppamento a campi** (`CAMPIG` con `val()` che restituisce array): stessa definizione per elenco e bacheca; i campi a più valori funzionano senza eccezioni; il conteggio dichiara le duplicazioni.
4. **Regola «primo risultato a sinistra»**: ricerca e filtri portano la prima occorrenza in posizione di partenza leggibile.
5. **Avanzamento a passo** invece di «la selezione diventa l'inizio» (§9).
6. **Scheda agganciata** non modale con freccina, scorrimento tra elementi, chiusura per clic sul vuoto con esenzioni esplicite (§8).
7. **Feedback di trascinamento nello spazio** (linea di inserimento tra colonne/tessere), indipendente dall'altezza del cursore.
8. **Filtri a spunte con riepilogo** («Tutti» / «N scelti») in riquadri apribili.
9. **Barra «solo in questo browser»** che dice la verità sullo stato dei dati.
10. **Creazione da ogni vista, precompilata dal contesto** (colonna, giorno) e **filtri tolti automaticamente** se nasconderebbero il nuovo elemento.
11. **Design system a token con controllo automatico del contrasto**.
12. **Verifica con browser headless + eventi sintetici + zero errori in console**, in entrambi i temi.
13. **Pipeline come dati, non come codice**: nome, stati e tipi modificabili dall'utente, con rinomine memorizzate come mappa (i dati importati restano intatti) e salvataggio a due fasi per scambi di nome.
14. **Menu del tasto destro con sottomenu** (hover/clic/freccia) riusabile.
15. **Chiusura con motivo e cifra** come condizione per chiudere un deal, qualunque sia il gesto (trascinare, scheda, nuovo).
16. **Conferme distruttive** con stile dedicato (colore di pericolo del tema, bordo, testo esplicito su cosa succede ai dati collegati e sul fatto che non si può annullare).
17. **Documentazione con le regole di prodotto decise dall'utente** (§7.4): quando qualcuno chiede di cambiarle, si sa che erano scelte, non dimenticanze.

## 15b. Categoria delle pipeline (25/11/2026)

> Superato in parte dalla §15c, dello stesso giorno: la categoria non si scrive più a mano (~~«più quelle che si scrivono», «con suggerimenti», «la prima lettera è sempre maiuscola e un nome uguale a uno esistente lo riusa»~~), si sceglie da una lista chiusa.

Ogni pipeline può avere una **categoria** (Adozione, Location, Formazione, più quelle che si scrivono): campo «Categoria» nella gestione delle pipeline (`#pnCat`, con suggerimenti), salvato in `PP.def[nome].cat` (`catP(p)`, `catNomi()`, `normCat()`; la prima lettera è sempre maiuscola e un nome uguale a uno esistente lo riusa). Il nome della pipeline resta unico e resta l'etichetta dei deal (PIACENZA è la pipeline, i suoi deal sono deal di PIACENZA). La categoria compare come etichetta accanto al nome nella lista di gestione, **raggruppa le pipeline nel selettore in alto** (`<optgroup>`) e si può usare come **raggruppamento** («Categoria della pipeline») in elenco e bacheca. Duplicare una pipeline ne copia la categoria. «Non assegnati» non ha categoria. Test: `strumenti/verifica_crm_pipeline_categorie.py`. Non è ancora un filtro nella barra laterale.

## 15c. Categorie delle pipeline: lista chiusa (25/11/2026)
Lista chiusa (default Adozione, Location, Formazione; massimo 15, con contatore). Dall'editor della pipeline: menu a tendina + «Gestisci categorie» (rinomina trasversale su tutte le pipeline che la usano; eliminando, le pipeline restano senza categoria). Assegnazione iniziale: PIACENZA, SAN LUIGI, POLITECNICO = Adozione; GENOVA, MILANO = Location (MILANO creata con gli stati di PIACENZA). Schema: `pipeline_categoria` (max 15), `pipeline.categoria_id`.

## 16. Aree Contatti e Aziende (23/11/2026, v1)

**Come si arriva**: icone «Contatti» e «Aziende» nella colonna stretta a sinistra (tasto `N` = nuovo, `M` = menu; i tasti numerici della vista deal sono disattivati). L'icona Deal riporta ai deal. L'ultima area aperta viene ricordata (`crm_area`).

**Come è fatto** (`anag.js`, un solo file; si carica dopo `crm.js`):
- **Dati**: nessun file nuovo. Aziende e contatti nascono dai nomi dei deal (`az`, `ct`) e vengono ricreati a ogni apertura se nel frattempo compaiono nomi nuovi. Ogni record ha una chiave `k` = il nome com'è scritto nei deal: **è la chiave del collegamento ai deal e non cambia mai**, anche se il nome mostrato viene modificato (la scheda lo ricorda). Le modifiche stanno in `ST` (`crm_anag`: `az`, `ct`, `canc` = eliminati, `leg` = legami modificati, `seq`).
- **Legami azienda↔contatto** (con ruolo, principale, attivo, dal/al): ricavati dai deal con **una sola azienda**; quelli a mano o modificati stanno in `ST.leg` (chiave `azienda␁contatto`, `man`/`rim`). Il ruolo sta sul legame.
- **Valutazione**: tre punteggi 1–5 (Pertinenza, Potenziale, Raggiungibilità), 0 = non valutato; la X accanto ai cinque numeri toglie il voto (non esiste lo 0); il totale è il **prodotto** dei tre voti (da 1 a 125) e c'è solo con tre voti (decisione 24/11). Nell'elenco: colonne Pert./Pot./Racc./Tot. ordinabili, filtri «almeno N» o «non valutata».
- **Elenco**: tabella ordinabile (`table.tab`), ricerca, «Raggruppa per», filtri (responsabile, origine, tre punteggi, spunte «senza contatti», «senza LinkedIn», «non reinviare»…), clic = scheda, tasto destro = apri/elimina.
- **Scheda** (finestra non modale, trascinabile), nell'ordine: anagrafica, **valutazione**, recapiti illimitati, contatti/aziende collegati (ruolo, «Referente principale»/«Azienda principale», «Lavora ancora qui», dal/al, su righe a più linee), deal collegati (clic = scheda del deal), rapporto LinkedIn per utente + «da cercare» + «non reinviare» + consensi (solo contatto), Note (responsabile, origine, descrizione, note). Tipi azienda: Cliente, Prospect, Fornitore, Partner, Istituzione (con la maiuscola; il vecchio «ente» diventa Istituzione). **Tolti dalla scheda il 24/11** (restano nei dati e nel codice, `blocProg` e i campi `lotto`, `aff`, `fonte`, `etich`): stato per progetto, etichette, lotto, affidabilità, fonte. Ogni modifica si salva subito.
- **Nuovo**: crea una bozza, che diventa record vero solo quando scrivi il nome; chiusa vuota si scarta. **Elimina**: conferma rossa, poi avviso con «Annulla»; i deal restano.
- **Aggancio**: `crm.js` espone `window.CRM_API` (`deals`, `stato`, `tipo`, `esito`, `utenti`, `pipeline`, `schedaDeal`). ~~Non serve altro.~~ (elenco del 23/11: oggi `CRM_API` ha 20 funzioni, usate soprattutto da `azioni.js`; `anag.js` espone a sua volta `window.CRM_ANAG`, con cui `azioni.js` crea contatti e aziende al volo; tutto in `ARCHITETTURA.md`).

**Cosa manca (v1)**: recapiti e anagrafiche sono vuoti perché dai deal si ricavano solo i nomi: serve un export contatti/aziende da Mokapen e i file di Caterina. Nessuna bacheca o calendario per queste aree, nessuna ricerca duplicati/unione, un solo indirizzo per azienda, consensi con nomi provvisori, filtri non ricordati tra una sessione e l'altra, nessun legame verso i deal modificabile dalla scheda (i collegamenti restano quelli dei deal).
**Test**: `strumenti/verifica_crm_anagrafiche.py` (apertura, ricerca, scheda, voti, recapiti, nuovo, elimina/annulla, bozza, gruppi, filtri, ricarica).
**Lezione**: aggiungere un'area con un proprio `<main>` richiede `.layout > main[hidden]{display:none}` (il `display:flex` della regola generale annulla `hidden`) e il centraggio esplicito della finestra (`center`) alla prima apertura.

## 17. Azioni (area Azioni e storico nel deal): stato al 28/11

Regole complete: `MODELLO_E_REGOLE.md`. Storia delle decisioni: `AZIONI.md`. Funzioni e chiavi: `ARCHITETTURA.md`. Qui il quadro d'insieme.

- **Registro unico** (`azioni.js`, dati in `crm_azioni`): ciò che è stato fatto e ciò che c'è da fare stanno nello stesso elenco. Ogni azione ha un tipo (15 in tutto: 11 comunicazioni su LinkedIn, Facebook, Instagram, email, telefono, SMS/WhatsApp; Meeting ed Evento; la Nota; il tipo di sistema «Revisione»), una direzione (in uscita / in entrata, solo per le comunicazioni), data e ora obbligatorie, un deal obbligatorio, contatti, assegnatario, oggetto (solo Email), modalità (solo Meeting), descrizione. Le 159 note importate da Mokapen sono la base fissa; modifiche e azioni nuove si sovrappongono (stesso schema del §4).
- **Stato salvato di un'azione: solo DA FARE o COMPLETATA** (nel codice `esec` = `pianificata` / `fatta`). Tutto il resto si calcola al momento: «DA FARE oggi», «In ritardo» (dal giorno dopo la scadenza), «Programmata» (data dopo oggi), «Manca follow-up», «Attende risposta», l'esito di una comunicazione in uscita (In attesa / Risposta / Fail).
- **Gestita** = un'azione successiva la elenca nel proprio campo `lega` (un follow-up per un'uscita, una risposta per una ricevuta). Un'uscita completata e non gestita, su un deal attivo, è «Manca follow-up»; una ricevuta non gestita, su un deal attivo, è «Attende risposta». Deal attivo = aperto, assegnato a una pipeline, non in standby.
- **Nuova azione**: parte sempre «In uscita» e DA FARE; salvarla come COMPLETATA chiede conferma; una ricevuta è sempre completata e non può avere data futura; una data passata chiede conferma e resta segnata «Inserita retroattivamente». Il blocco «Gestisce le azioni precedenti» scrive i collegamenti. Su un deal in Prospect ogni azione di contatto preseleziona lo stato «Attivati».
- **Segnare COMPLETATA** un'uscita da fare su un deal attivo mostra l'avviso «serve uno step successivo» e, confermando, apre subito il follow-up già collegato.
- **Nel deal**: «Ultime azioni» nella scheda e il pulsante «Aggiungi/Gestisci azioni», che apre il **pannello azione** (`#azP`): azione aperta in cima (occhio / matita / Salva, selettore DA FARE / COMPLETATA, tendina «Stato del deal»), sotto la «Lista azioni associate» in ordine dalla più recente, con il divisore «Adesso» tra future e passate.
- **Area Azioni** (icona calendario con il fulmine): tre viste, Agenda, Settimana (fasce orarie 7–23), Mese. Barra comune: navigazione, cinque filtri a casella combinabili (Tutte · In scadenza oggi · Scadute · Senza risposta · Senza follow-up) e due interruttori («Mostra solo azioni ancora da gestire», «Mostra anche azioni future»). Ricerca con «Cerca per» (29/11, `#az2Scope`, `SC2`, `testoCerca2`): Tutto, Deal, Azienda, Contatto, Testo, Categoria, Pipeline; riparte da «Tutto». Filtri laterali (`lato2`) dal 29/11 uguali nelle tre viste: Assegnata a, Categoria, Pipeline, Status del deal, Canale, Tipo, Direzione; Esito tolto. Dal 29/11 i filtri della barra stanno in una tendina (`filtri2`: `.az2-fdd`, pulsante `.az2-fbtn`, pannello `.az2-fmenu`, stato `AZ2.fOpen`, chiusura `chiudiFdd`); barra su una riga di 48 px, sticky in tutte le viste (`#vAz2 > .cal-bar` nel Mese), giorni del Mese sticky (`.cal-grid` con `overflow: clip`), titolo del periodo dopo i comandi (blocco CSS del 29/11 in fondo a `crm.css`). L'**Agenda** ha due colonne, «Da gestire» e «Gestite», una riga per giorno: oggi e i giorni passati dal più recente, poi «Senza data», in fondo le programmate dalla più vicina. Trascinare cambia giorno e colonna, con le regole del modello. Un deal senza azioni non compare; le «Revisione» stanno solo nello storico del deal; le azioni non completate di un deal vinto o perso non compaiono.
- **Stato del deal dall'azione**: la tendina Aperto / Standby / Vinto / Perso agisce sull'intero deal con gli stessi passaggi della pipeline (motivo, cifra per il vinto). Standby, chiusure forzate e riaperture chiedono un motivo.
- **Revisione** (ex «Variazione manuale», ex «Cambio di rotta», ex «Forzatura»): azione di sistema creata solo in automatico quando si forza qualcosa fuori dal percorso normale (riaprire un deal chiuso, cambiare esito, tornare in Prospect dopo un contatto, cambiare pipeline, mettere o togliere lo standby, riaprire o annullare un'azione che ne gestiva un'altra). Tiene titolo, «Da … a …», motivo e data; non si modifica, non conta come attività.
- **Attesa massima e AZIONE FERMA** (29/11): campo `att` dell'azione (999 = spenta), interruttore «Attesa massima» nel modulo (`#azAttOn` + `data-f="att"`), `ferma(a)` decide l'etichetta che vince su In ritardo / Manca follow-up / Attende risposta (classe `conf ferma`, stesso aspetto di In ritardo), filtro «Scadute» e colore delle tessere la includono. Durata massima degli stati in Gestione pipeline (`g` negli stati, `maxStato`); scadenza (`fine`) e obiettivo economico (`obiettivo`) nella scheda deal.
- **Tasto destro sulle azioni** (29/11, `menuAzione` in `azioni.js`): su tessere di Agenda, Settimana, Mese e righe «Ultime azioni» della scheda deal, non nel pannello. Titolo con lo stato dell'azione a destra (COMPLETATA / DA FARE, titolo `{text, tag}` di `openMenu`). Voci sempre presenti e spente col motivo (`disabled` + `hint` di `openMenu`); riusa `agisci`, `chiediSeguito`, `apriPannello` (`modifica: true`, `rimanda: true`). Elimina azione chiede il motivo anche dal pannello (`eliminaAzione`). Sul vuoto di un giorno: «Questo giorno» › Nuova azione. Regole in `DOCUMENTO_GENERALE_CRM.md` §7.3.
- ~~**Deal fermi**: un deal attivo senza azioni da fare né ricevute aperte e senza attività da 14 giorni (`FERMO_GG`) ha il badge «Fermo» sulle tessere e un riquadro nella scheda. Oggi sono 22.~~ Superato il 29/11.
- **Etichetta del deal** (29/11): una sola sulla tessera (pipeline, bacheca ed elenco, accanto ai giorni nello stato): VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO · etichetta dell'ultima azione · niente. Il dettaglio al passaggio del mouse. Regole in `MODELLO_E_REGOLE.md` §7.8. Dal 3/12: limiti del deal controllati sempre; scadenza superata con un'azione in agenda = **CHECK DATE** (tratteggiata, riquadro con «Sposta la scadenza»); durata massima superata con un'azione in agenda = nessun DEAL FERMO.
- **Numeri di oggi** (dati del 28/10, browser pulito): 159 azioni, 120 completate e 39 da fare, tutte in ritardo; 45 con data presunta; in Agenda 42 da gestire (38 scadute, 4 senza follow-up) e 116 gestite; 337 deal su 396 senza azioni.
- ~~**Punto aperto** (lista lavori, AM): alla prima apertura l'area mostra Mese e poi ricorda l'ultima vista usata~~. Dal 29/11 l'area si apre sempre su Agenda (`AZ2.vista` parte da `ag` e la vista salvata in `crm_az2` non si rilegge).

### 17.9 Testo precedente (25–26/11), superato

> **Superato.** Qui sotto la sezione 17 com'era nella versione precedente («Azioni (area con il fulmine) e storico nel deal»). Non descrive più il programma: l'area col fulmine e «Azioni 2» sono diventate l'unica area Azioni (27/11); le tre colonne Da fare / In attesa / Fatte sono diventate «Da gestire» e «Gestite»; «Fatta / Ripresa / Da riprendere» non esistono più; «Cambio di rotta» si chiama «Variazione manuale»; l'interruttore «Sospeso / Standby» della scheda è stato sostituito dalla tendina «Stato del deal»; una nuova azione nasce sempre DA FARE.
>
> > Nota 26/11: il pannello ha una sola disposizione (la «classica» è stata eliminata il 27/11), vedi «Disposizione del pannello» in AZIONI.md.
> - **Registro unico**: ogni azione ha tipo (catalogo in `AZIONI.md`), direzione (uscita/entrata), data e ora, testo, assegnatario. Data futura = da fare (Programmata); data di adesso o passata = fatta. Le azioni in entrata sono sempre fatte e mai future (regole complete in `AZIONI.md`, sezione «Stato attuale»).
> - **Nel deal** (scheda): anteprima delle ultime azioni e pulsante **«Azioni e task»**, che apre il pannello: a sinistra i comandi per aggiungere, a destra tutto lo storico scorribile (programmate sopra la linea «Adesso», passate sotto). Le azioni si registrano solo sui deal; il contatto proposto è quello del deal (poi gli altri della stessa azienda, o uno nuovo).
> - **In ritardo / Programmata**: per le azioni da fare è un campo derivato dalla scadenza (non salvato). «Non fatto» non esiste (è «da fare») e «Rimanda…» è stato tolto: la data si cambia trascinando o modificando.
> - **Esito** sulle comunicazioni in uscita già fatte: menù unico **In attesa · Risposta · Fail**. «Risposta» apre «Registra risposta» (solo tipi in entrata, tendina per cambiare lo stato del deal; da Prospect si passa allo step dopo); «Fail» chiede il messaggio, che diventa il motivo del fail, e porta il deal nello stato di fail. Ogni pipeline ha Prospect, un win e un fail obbligatori; avvisi con conferma e registro delle forzature su vinti/persi e ritorni in Prospect.
> - **Azioni 2** (versione di prova accanto alle aree attuali): viste Agenda (giorni dal più recente, tre colonne Da fare / In attesa / Fatte, righe senza pulsanti, trascinamento = stato + giorno, clic = modifica, barra fissa con Oggi, frecce ▲▼ e interruttore «Mostra future»), Settimana, Mese.
> - **Area Azioni** (icona fulmine nella barra a sinistra, tasto N = nuova): lista raggruppata per pipeline e status (o scadenza, assegnatario, tipo), vista Bacheca per una pipeline, filtri incrociati (mostra, assegnata a, pipeline, status, canale, tipo, direzione, esito, periodo) e ricerca.
> - **Calendario** dei deal: mostra le azioni (da fare, da confermare, fatte). La colonna Scadenza dell'elenco è la prossima azione da fare del deal.
> - Dati: `azioni.js`, stato in localStorage `crm_azioni`; le vecchie azioni di Mokapen restano la base fissa (tipo Nota). 28 di esse risultano «In ritardo» perché la loro data è già passata.
> - Limiti v1: il calendario mostra solo azioni legate a un deal; il fuso per utente è nello schema ma non ancora nell'interfaccia (serve l'area Team); un deal in più pipeline compare nella prima (o in quella filtrata).
> - **Data passata**: registrare un'azione a un giorno passato chiede conferma e la segna «Inserita retroattivamente» con data e ora della registrazione.
> - La scheda del deal non esce più dallo schermo (altezza limitata, scorre al suo interno).
>
> ### Presente in altri deal e separazione pipeline (25/11)
> - Nella scheda deal il pulsante «PRESENTE IN 1 ALTRO DEAL / IN ALTRI N DEAL» (con «visualizza») compare solo se esistono altri deal con la stessa azienda o lo stesso contatto; apre un popup con interruttore «Per azienda | Per contatto», deal raggruppati per pipeline (per contatto: con l'azienda). Clic su una riga = apre quel deal.
> - Una tantum (flag `crm_split_v1` in localStorage): i 5 deal importati con più pipeline sono stati separati in un deal per pipeline (copie con `copia_di`); l'originale tiene la prima pipeline.
>
> ### Aggiornamento 25/11 (notte)
> Stato attuale (26/11): interruttore Fatta/Ripresa, azioni in entrata «Da riprendere», Agenda con switch Task list/Tutto, alert deal fermi (badge «Fermo» + banner nella scheda): `AZIONI.md`, sezioni A–F. Elenco completo delle modifiche: `MODIFICHE_25-26_NOV.md`.
>
> ### Cambio di rotta (26/11 pomeriggio)
> Quando spostando un deal o un'azione si «cambia rotta» (riapri un deal vinto o perso, riporti in Prospect un deal già contattato, cambi pipeline, annulli una risposta o un fail) il CRM ti mostra un avviso che spiega perché è una cosa dubbia e **ti chiede di scrivere cosa è successo**. Il motivo resta nello storico del deal come azione automatica «Cambio di rotta» (icona con due frecce, colore violetto), che non si crea a mano e non si modifica. Subito dopo l'operazione, «Annulla» nel messaggio la cancella come se non fosse successo.
>
> ### Azioni in entrata e Standby (26/11 pomeriggio)
> Una comunicazione ricevuta è sempre «In attesa di risposta» finché non decidi: **Lascia in sospeso** (resta com'è), **Follow-up** (apre la nuova azione collegata; salvandola la ricevuta si chiude) o **Fail** (il deal va in fail, col motivo precompilato). Nel form di una nuova azione puoi chiudere insieme le ricevute ancora aperte del deal. Tornare indietro richiede il motivo e lascia un «Cambio di rotta». L'interruttore «Sospeso» del deal ora si chiama **Standby**.

## 18. Come ricostruire da zero (ordine consigliato)

1. Recuperare dati e stile: `crm_dati.js` (o rigenerarlo con `strumenti/genera_crm.py` dal CSV Mokapen) e `stile/`.
2. Scheletro `CRM.html` (§2) + stile.
3. Stato `S`, lettura dei dati, `filtrati()`, `disegna()` con la sola vista **Elenco**.
4. Persistenza a sovrapposizione + Annulla + barra «solo in questo browser» (§4).
5. Vista **Pipeline** con drag&drop, linea di inserimento, ordine manuale.
6. **Scheda** agganciata (§8) — dopo che almeno due viste hanno tessere con `data-id`.
7. **Navigazione** a tacche/frecce (§9).
8. ~~**Calendario**,~~ **Nuovo deal** (§10). (Il Calendario dei deal è stato tolto il 27/11.)
9. **Motore di raggruppamento** → «Visualizza per» nell'elenco → **Bacheca** (§7.4).
10. **Filtri a spunte** (§6) — conviene farli prima della bacheca se si parte da zero, per non toccare due volte `filtrati()`.
11. Verifiche (§12) a ogni passo, nei due temi.

12. Dopo il passo 11: **pipeline personalizzabili** (§7.5: `PP`, gestione, sposta/duplica, chiusure, tempo nello stato), poi colonna delle aree e ricerca «Cerca per» (§10b).
13. Poi le aree **Contatti e Aziende** (§16, `anag.js`) e infine il **registro delle azioni** con l'area Azioni (§17, `azioni.js`): tutte e due hanno bisogno di `window.CRM_API`, quindi vengono dopo `crm.js`.

**Ripristino**: le copie `*_prima_*.bak` in `/tmp/t` sono della sessione di lavoro e non sono nel repository; quelle in `strumenti/` sono sopravvissute (`crm_js_prima_progresso.bak`, `CRM_html_prima_progresso.bak`, `crm_js_prima_ricerca.bak`, `CRM_v1_prima_dello_stile.html.bak`). L'**archivio** `strumenti/archivio/<data>/` contiene una copia completa funzionante (HTML, CSS, JS, dati, stile, documenti): **crearne una nuova a ogni sessione di lavoro importante** (la prima è `2026-11-20`, poi `2026-11-23` e `2026-11-29`; tra il 23 e il 28/11 le copie sono solo i `.bak` numerati in `strumenti/`). Per ripristinare basta copiarne il contenuto nella cartella CRM.

## 19. Come tenere aggiornata la guida

A ogni sessione di lavoro:
1. Aggiungere alla cronologia una sezione datata con **cosa è cambiato e perché** (~~in `LEGGIMI.md`~~: dal 25/11 la cronologia continua in `MODIFICHE_25-26_NOV.md`, o in un nuovo file di modifiche per il periodo; `LEGGIMI.md` copre il 20–23/11).
2. Aggiornare **qui** le sezioni toccate (stato attuale, non cronaca) e il numero di versione in testa.
3. Se Paolo decide una regola di prodotto nuova, scriverla in §7.4 (o nella sezione della vista) **con le sue parole**, e togliere dal §14 ciò che è stato deciso.
4. Se si trova un errore istruttivo, aggiungerlo a §13.
5. Copiare le idee nuove nel §15.
6. Rilanciare le verifiche e annotare quali sono passate.
7. (29/11) Lo stato dei lavori sta solo in `LISTA_LAVORI_CRM.md`. Se cambia un file, una funzione pubblica, un evento, una chiave salvata o una migrazione si aggiorna `ARCHITETTURA.md`; se cambia una regola di comportamento, `MODELLO_E_REGOLE.md`; se nasce o cambia una prova, `GUIDA_PROVE.md`; se nasce un documento, va aggiunto al router `CLAUDE.md`. Ciò che diventa superato si segna (barrato o riquadro «Superato», con la data), non si cancella.

**Aggiunta 4/12: tessere.** Nella vista Pipeline e nella Bacheca la tessera mostra in alto il titolo e, a destra, le iniziali del responsabile in un cerchio (tratteggiato con «–» se non c'è responsabile); sotto i contatti o l'azienda; in basso a sinistra scadenza e giorni nello stato, in basso a destra l'etichetta del deal (DA FARE, IN RITARDO, CHECK DATE…) allineata a destra.

**Aggiunta 4/12: team del deal.** In modifica, sotto il Responsabile, due campi: «Collaboratori» e «A supporto». Ognuno mostra i nomi scelti e, cliccato, apre l'elenco delle persone con le caselle; chi viene spuntato in un ruolo esce dall'altro.

**Aggiunta 4/12: pipeline nella scheda.** Il nome della pipeline in cima alla scheda è un pulsante (▾): apre il menu delle altre pipeline, ognuna con le sue colonne, Vinto, Perso e Standby…; la scelta apre «Sposta». Pipeline e stato funzionano anche con la scheda in modifica, senza perdere i campi scritti.
