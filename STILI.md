# CRM Citiculture — Stili (fogli, colori, temi, adattamento agli schermi)

> **Stato dell'arte** — descrive il CRM com'è il 10/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–019), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/STILI_fino_al_2026-12-04.md`.

Qui c'è tutto ciò che riguarda l'aspetto: quali fogli di stile esistono, dove si mette una modifica, i colori, i temi e come la pagina si adatta alla larghezza dello schermo. Cosa vede e fa chi usa il CRM sta in `DOCUMENTO_GENERALE_CRM.md`; file, funzioni e chiavi salvate in `ARCHITETTURA.md`.

## 1. I tre fogli

`CRM.html` carica tre fogli, in quest'ordine:

1. `stile/stile-paolo.css`
2. `crm-colori.css`
3. `crm.css`

Ogni foglio può usare le variabili dei fogli caricati prima. Se due regole dicono cose diverse sulla stessa cosa, vince quella che viene dopo. La versione online carica gli stessi tre fogli (`strumenti/prepara_sito.py` li copia in `sito/` senza cambiarli).

| Foglio | Che cosa contiene |
|---|---|
| `stile/stile-paolo.css` | **Base comune**, nata dal Calendario unificato: le misure (spazi, caratteri, raggi, tempi delle animazioni, altezze dei controlli), i **quattro temi** con i colori di base, e i componenti generici (pulsanti, campi, interruttore, segmenti, pillole, righe, blocchi colorati, avvisi, finestre, menu del tasto destro, avviso a comparsa). Regola scritta in testa al foglio: nelle regole niente colori, spazi o tempi scritti a mano, solo variabili. |
| `crm-colori.css` | **Colori con un significato nel CRM**, in un posto solo: etichette delle azioni e del deal, Revisione, data presunta, azioni aperte e future, intestazioni delle colonne speciali della pipeline, testo sopra il rosso, pallino degli interruttori (§3). |
| `crm.css` | **Componenti propri del CRM**: elenco, pipeline e tessere, scheda del deal, area Azioni, pannello azione, Contatti e Aziende, colonna delle aree, finestre degli utenti, pagina di accesso, «Da sistemare» (§5). |

Va con i fogli anche `stile/stile-paolo.js`, che dà i comportamenti legati all'aspetto: tema (`applyTheme`), avviso a comparsa (`toast`), scossa (`nudge`), finestre trascinabili (`openDialog`, `makeDraggable`), menu del tasto destro (`openMenu`), icone (`icon`), livelli delle finestre (classi `sopra`, `sotto`, `con-fin`). Il dettaglio delle funzioni sta in `ARCHITETTURA.md`.

Due file JavaScript aggiungono alla pagina un proprio blocco di stile (`<style>`), fuori dai tre fogli: `outlook.js` (selettore del calendario, eventi Outlook, «Aggiungi evento semplice» e il suo modulo, §5.3) e `db.js` (schermata di accesso `#dbV`).

`stile/` non si sovrascrive con la versione del Calendario unificato senza confrontarle: qui ha delle aggiunte (titolo del menu con etichetta, sottomenu, livelli delle finestre).

## 2. Dove va una modifica

| Se devi… | …vai in |
|---|---|
| cambiare il colore di un'etichetta, di uno stato, di un tipo | `crm-colori.css`, nella variabile; non in `crm.css` |
| aggiungere un colore con un significato nuovo | `crm-colori.css`: nuova variabile `--crm-…` con un commento che dice dove si usa; poi `crm.css` la usa |
| cambiare spazi, caratteri, raggi o i colori di base di un tema | `stile/stile-paolo.css` (vale per tutto il CRM) |
| cambiare l'aspetto di un componente del CRM | `crm.css`, **nella regola che già esiste** (mappa al §5), non con una regola nuova in fondo che sovrascrive la vecchia |
| aggiungere un componente nuovo | `crm.css`, con un commento d'intestazione che dice cosa è e quale file JavaScript lo disegna |

In `crm.css` i colori passano dalle variabili. I valori scritti a mano che restano sono quasi tutti valori di riserva dentro `var(--x, #…)`, usati solo se la variabile mancasse.

Dopo una modifica: `css_morte.py` sul foglio toccato (§7).

## 3. Colori con un significato (`crm-colori.css`)

Ogni variabile ha un valore per i temi chiari (`:root`: Chiaro, Sabbia, Salvia) e, dove serve, uno diverso per lo Scuro (`[data-theme="dark"]`).

| Variabile | Temi chiari | Scuro | Dove si usa in `crm.css` |
|---|---|---|---|
| `--crm-et-ritardo` | `#e0962a` | uguale | badge IN RITARDO e AZIONE FERMA (`.az-b.hv.conf`, `.det.ferma`, `.det.conf`) |
| `--crm-et-manca` | `--c-danger` del tema | del tema | MANCA FOLLOW-UP (`.az-b.hv.sf`, `.det.sf`) |
| `--crm-et-risposta` | `#8c7cf0` | uguale | ATTENDE RISPOSTA (`.az-b.hv.rip`, `.det.rip`) e pallino o casella del filtro «Senza risposta» dell'Agenda (`.az2-f.f-senza`) |
| `--crm-et-deal` | `#b4530a` | `#f59e4b` | DEAL SCADUTO e DEAL FERMO: etichetta (`.det.scaduto`, `.det.fermo`) e bordo della tessera (`.block.card.et-scad`, `.et-fermo`) |
| `--crm-et-check` | `#d9822b` | `#fbbf7a` | CHECK DATE: etichetta, bordo della tessera e riquadro nella scheda, tutti tratteggiati (`.det.chkdate`, `.block.card.et-chk`, `.az-fermo.az-chk`) |
| `--crm-vinto` | `--c-ok` del tema | del tema | VINTO: etichetta, bordo e tinta della tessera (`.det.vinto`, `.block.card.et-vinto`) |
| `--crm-perso` | `--c-danger` del tema | del tema | PERSO: etichetta e bordo della tessera (`.det.perso`, `.block.card.perso`) |
| `--crm-standby` | `--c-sosp` del tema | del tema | etichetta STANDBY (`.det.stb`) |
| `--crm-revisione` | `#7c3aed` | `#a78bfa` | Revisioni, cioè le azioni di sistema (`.az-r.sis`, `.az-m.sis`, `.az-b.sis`) |
| `--crm-data-presunta` | `#E0A100` | uguale | DATA PRESUNTA (`.az-b.dtauto`) e avviso nel modulo (`.dt-avv`) |
| `--c-aperta` | `#2F7BD9` | `#78B0F5` | pallino «Aperto» nella tendina «Stato del deal» (`.dbx-k-aperta`) |
| `--c-fut` | `#1aa6a0` | uguale | azioni future (`.az-r.pianificata`, `.az-b.prog`, giorni futuri dell'Agenda) |
| `--crm-col-pros-fondo`, `--crm-col-pros-testo` | `#CDD1D7`, `#000` | `#3B4048`, `#F2F4F7` | intestazione della colonna Prospect della pipeline (`.col.pros .col-h`) |
| `--crm-col-vinto-fondo`, `--crm-col-vinto-testo` | `#2EE66B`, `#000` | uguale | intestazione della colonna dei vinti (`.col.vinto .col-h`) |
| `--crm-col-perso-fondo`, `--crm-col-perso-testo` | `#FF2D2D`, `#fff` | uguale | intestazione della colonna dei persi (`.col.perso .col-h`) |
| `--crm-su-pericolo` | `#FFFFFF` | `#1B0D0E` | testo sopra il rosso pieno: conferma di eliminazione nella gestione pipeline (`#pipD`) e pulsanti `button.danger-solid` |
| `--crm-pomello` | `#fff` | uguale | pallino degli interruttori (`.az2-fut i::after`, `.az-swb i::after`, `.az-swl i::after`) |

**Colori di base usati direttamente** (definiti per ogni tema in `stile/stile-paolo.css`):
- `--c-accent`, `--c-accent-text`, `--c-accent-soft`, `--c-accent-line`, `--c-on-accent`: selezione, pulsanti principali, «Oggi», bordo della finestra in primo piano.
- `--c-warn`, `--c-warn-soft`: avvisi, filtro «Scadute».
- `--c-danger`, `--c-danger-soft`: errori, pericolo, filtro «Senza follow-up».
- `--c-ok`: conferme.
- `--c-sosp`, `--c-sosp-bg`: standby (tinta e righe diagonali di tessere, righe dell'elenco ed eventi: `.sosp`).
- Testi (`--c-text`, `--c-text-2`, `--c-text-3`), linee (`--c-line`, `--c-line-strong`), superfici (`--c-bg`, `--c-panel`, `--c-elev`, `--c-sunken`), passaggio e pressione (`--c-hover`, `--c-press`).

La tendina «Stato del deal» (`.dbx-k-…`) usa `--c-aperta` per Aperto e direttamente `--c-sosp`, `--c-ok`, `--c-danger` per Standby, Vinto e Perso.

## 4. Temi

| Valore | Nome nel menu | Carattere |
|---|---|---|
| `light` | Chiaro | fondo bianco, accento blu |
| `sabbia` | Sabbia | chiaro caldo, fondi color carta, accento verde petrolio |
| `salvia` | Salvia | chiaro freddo, fondi verde-grigio, accento blu-grigio |
| `dark` | Scuro | grigi caldi, niente nero puro, profondità data da superfici più chiare invece che dalle ombre, accento arancione |

- **Dove sono definiti**: i colori di base solo in `stile/stile-paolo.css` (`:root, [data-theme="light"]`, `[data-theme="dark"]`, `[data-theme="sabbia"]`, `[data-theme="salvia"]`). Le varianti del CRM per lo Scuro solo in `crm-colori.css`. In `crm.css` restano due regole per lo Scuro, di contrasto e non di significato: `button.danger-solid` e il numero nell'intestazione della colonna Prospect (`.col.pros .col-h .n`). In `stile/stile-paolo.css` lo Scuro cambia anche il pallino dell'interruttore generico (`.toggle::after`).
- **Come si cambia**: in fondo al menu laterale c'è il gruppo «Tema» (`#tema`, quattro pulsanti). Il clic chiama `applyTheme` (`stile/stile-paolo.js`); `segTema` (`crm.js`) accende il pulsante giusto.
- **Dove si salva**: nel browser, chiave `tema`. Il tema è scritto sull'elemento `<html>` come `data-theme`.
- **All'apertura**: un piccolo script in testa a `CRM.html`, prima dei fogli, legge `tema` e lo applica subito, così non c'è il lampo del tema sbagliato. Se non c'è una scelta salvata, segue Windows (chiaro o scuro, `prefers-color-scheme`), e continua a seguirlo finché l'utente non sceglie.

## 5. Mappe dei fogli

### 5.1 `crm.css`, per blocchi

Il foglio è ordinato per strati successivi, non per argomento: la stessa area compare in più blocchi. I blocchi qui sotto seguono l'ordine del foglio e prendono il nome dai commenti d'intestazione.

| Blocco | Selettori principali |
|---|---|
| Intestazione e misure proprie | `:root` (`--col-w`, `--dt-w`, `--cell-w`, `--dot`, `--search-w`, `--ls-caps`); `.layout > main`, `.vista` |
| Area Deal: elenco | `table.tab`, `.tab th`, righe e celle |
| Area Deal: pipeline e tessere | `.board`, `.col`, `.block.card`, `.card.dragging`, `.drop-line`; tessera del deal aperto (`.block.card.sel`) |
| Scheda del deal (prima parte) | `.dl`, `.dl dt`, `.dl dd`; avviso a comparsa sopra la barra «spostamenti» |
| Barra in alto: navigazione e ricerca | `.nav-col`, `button.round`, `button.pill`; `.cerca`, `.cerca .fper`, `.cerca .res`; pulsante «Stile» (`button.stile-btn`) |
| Menu laterale nascondibile | `.layout.chiuso > aside` |
| Indicatori di posizione | tacche (`.tacche`, `button.tick`), frecce del percorso (`.nastro`, `button.step`) |
| Scheda agganciata alla tessera | `dialog#sch.moving`, `.freccia` |
| Nuovo deal | `#nuovo`, `#nuovoD` |
| Calendario dei deal | `.cal-bar`, `button.ev`, `button.altri` |
| Viste, raggruppamenti, filtri, standby | `#vista`; righe e colonne di gruppo (`.tab tr.gh`, `.bac-h`, `.lane-h`, `.bac-sep`); filtri a spunte (`details.chk`); standby (`.sosp`) |
| Chiusure, sposta/duplica, gestione pipeline | `#amb`, `#chiuD`, `#spD`, `#pipD`, `.pip-…`, `.pst-…`; conferma di eliminazione (`#pipD.pip-danger`, `button.danger-solid`) |
| Colonna delle aree | `:root` (`--rail-w`), `.layout` a tre colonne, `.rail`, `.rail-b`, `.ic-az` |
| Tacche compatte | `.tacche.compatto`, `.scrub`, `.scrub-th` |
| Contatti e Aziende | `body.anag …`, `#anagSide`, `#anagD`, `#catD` |
| Azioni nella scheda e pannello azione | `.az-f`, `.az-r`, `.az-m`, `.az-big`; `#azP`, `.azp-g`, `.azp-l`, `.azp-r`; intestazione sempre visibile delle finestre (`dialog > .dlg-head`); «Aggiungi azione» (`.az-add`); «Ultime azioni» (`.az-head`); «Presente in altri deal» (`.rel-btn`, `#relD`) |
| Area Azioni: Agenda task | `body.azi2 …`, `#azSide2`, `.az2-ev`, `.az2-day`, `.az2-ag`, `.az2-top`, `.az2-bar`, `.az2-colh` |
| Vinti e persi, avvisi di conferma | `.st-i`, `.chiu-blk`; `#avD`, `.av-r`; intestazioni delle colonne speciali (`.col.pros`, `.col.vinto`, `.col.perso` `.col-h`) |
| Interruttori e Revisioni | `.az2-fut`, `.az-swb`, `.az-swl`; Revisioni (`.az-r.sis`, `.az-m.sis`, `.az-b.sis`) |
| Pannello azione: stato e disposizione | DA FARE ⇄ COMPLETATA (`.az-swo`), IN RITARDO (`.az-b.conf`), occhio e matita (`.az-vm`), sola lettura per chi è a supporto (`.sch-ro`, `#azPL.az-ro`); disposizione a tutta larghezza (`#azP.azp-b`), storico a scomparsa (`.azp-st`) |
| Agenda task: rifiniture | colonna unica larga due (`.az2-mega`), trascinamento (`.dz-h`, `.dz-v`), filtri a pillola (`.az2-f`), tessere (`.az-int2`, `button.ev.az2-ev`), titolo del pannello (`.azp-tp`, `.azp-up`), standby dal modulo (`#azStb`) |
| Settimana a fasce orarie | `#vAz2 .wk`, `.wk-top`, `.wk-hd`, `.wk-body`, `.wk-now` |
| «Gestisce le azioni precedenti» | `.az-pr`, `.az-pv`, `.az-ps`, `.az-plist` |
| Intestazioni dell'Agenda task e badge | `.az2-tit`, `.az2-fs`; badge a tre colori con inversione al passaggio (`.az-b.hv`); avviso «segna come completata» (`#cfD`) |
| Contatto dell'azione | `.az-ctw`, `.az-sw4` |
| Barra comune ad Agenda task, Settimana e Mese | `#vAz2 .cal-bar`, `.az2-fl`, `.az2-fg`, caselle dei filtri (`.az2-f .cb`) |
| «Stato del deal» | `.az-dbx`, `.dbx-…`; barra fissa in fondo alla scheda (`#sch[open]`, `.sch-bar`); `.sosp-mot` |
| Azioni future | `.az-r.pianificata`, `.az-b.prog`, `.az2-day.fut` |
| Modulo azione | stato nuova azione a due mezze pillole (`.az-seg`); sfondo inerte durante la scrittura (`body.az-mod`); intestazione colorata (`#azP .azp-tp`); occhio, matita, Salva (`.az-vmw`, `.az-sv`) |
| Finestre e scheda del deal (seconda parte) | bordo della freccina (`body:has(dialog#sch.sopra) .freccia`); corpo che scorre sotto l'intestazione (`dialog:has(> .dlg-head):has(> .dlg-body)`); dati e pulsanti della scheda (`.sch-dlw`, `.sch-spento`, `#schB`); intestazione colorata (`#sch .azp-tp`) |
| Barra delle Azioni su una riga | `#vAz2 .cal-bar`, `#vAz2 > .cal-bar`, `.az2-fmenu`, `.cal-dow` |
| Numero di filtri attivi sul pulsante del menu | `.layout.chiuso #menuToggle[data-nf]::after`, `#menuToggle4` |
| Ritocchi | pannello senza azione aperta (`#azPE`), angolo colorato delle schede di contatto e azienda (`#anagD .azp-tp`), disegno unico degli interruttori |
| Schermi stretti | contenitore della barra delle Azioni, ricerca minima (`.cerca input[type=search]`), regole a 1300 e 1100 px (§6) |
| Tempi e attese | durata massima per stato (`.pst-g`), attesa massima dell'azione (`.az-att`) |
| Etichette del deal sulle tessere | `.det` e varianti, bordi delle tessere (`.block.card.et-…`), CHECK DATE (`.det.chkdate`, `.az-fermo.az-chk`) |
| Aree inattive della colonna | `.rail-b[aria-disabled="true"]`, `.rail-ces` |
| Utenti | sigla (`.io-sig`), finestre `#chiD`, `#utD`, `#regD`, `#cesD`, tabelle `.ut-t`, `.reg-t` |
| Pagina di accesso | `body.login-on::before`, `::after` (coprono tutto il CRM) |
| «Da sistemare» | `#dsD`, `.ds-…`, numero sulla rotellina (`#rImpost[data-nf]::after`) |
| Pulsanti e campi della scheda | «Nuova pipeline» (`#nuovaPip`), matita sui nomi (`.an-ed`: nella scheda un nome lungo va a capo e l'ultima parola resta con la matita, `.an-ed-c`), azienda e contatti in modifica (`.ace-…`, `#nuovoChk`) |
| Team del deal | `.tm-c`, `.tm-r`, `.tm-ruolo`, `.tm-dd`, `.tm-pop` |
| Tessera della Pipeline e della Bacheca | `.card-h`, `.card-av` (cerchio delle iniziali), `.card-no` (cerchio «senza contatto» o «senza azienda», sbarra rossa `.card-sb` su un alone `.card-sbh`), `.card-l`, `.card-i`, `.card-e` |
| Altri componenti della scheda e del pannello | menu delle pipeline nella scheda (`button.tag.pip.pl-cambia`), Salva di contatti e aziende (`.anag-sv`), descrizione lunga su 4 righe (`.azt-lunga`) |
| Barra di scorrimento delle colonne della pipeline | `#vPipeline .col .cards::-webkit-scrollbar…`: filo sottile a riposo, pallino col mouse sopra |
| Scorrimento orizzontale | `html, body, * { overscroll-behavior-x: none; }` (§6.4) |
| Pulsanti in cima al pannello azione (8/12) | con un modulo aperto restano larghi come a modulo chiuso (`#azP.azp-b #azPE:has(.az-f) #azPL > .az-add2`); con due pulsanti quello aperto è pieno del suo colore (accento per «Aggiungi azione», blu Outlook per `.ol-nuovo`), l'altro grigio e spento (`.az-add2:has(> [aria-expanded="true"]) > .az-add[aria-expanded="false"]`) |
| Ricerca del deal (modulo azione e «Collega a Deal») | campo con la lente (`.dl-w`, `.dl-s`, `.dl-q`), elenco dei risultati sotto (`.dl-l`, `.dl-o`, `.dl-n`) |

**Livelli** (`z-index`) delle finestre: 50 finestre normali (base di `dialog`), 60 pannello azione e «Presente in altri deal», 70 finestre secondarie (`#ncD`, `#naD`, `#rsD`, `#chiuD`), 80 avvisi di conferma (`#avD`, `#cfD`), 90–91 pagina di accesso, 100 finestra «Chi sei» (`#chiD`). Dentro uno stesso livello l'ordine lo decide `stile/stile-paolo.js` (l'ultima aperta sta davanti).

### 5.2 `stile/stile-paolo.css`

| Sezione (commento del foglio) | Contenuto |
|---|---|
| TOKEN | spazi `--s-1…--s-8` (base 4 px); carattere `--font` (Segoe UI) e cinque misure `--fs-xs…--fs-xl`; tre pesi; raggi `--r-…`; tempi `--t-fast`, `--t-med`, `--t-view` e curva `--ease`; altezze `--h-ctl`, `--h-ctl-s`, `--h-row`, `--h-item`; larghezza del menu laterale `--side-w` (280 px) |
| Temi | Chiaro, Scuro, Sabbia, Salvia (§4); per ognuno anche ombre, tinta dei blocchi colorati (`--tint`), anello di focus |
| BASE | `box-sizing`, `[hidden]`, corpo della pagina, cifre a larghezza fissa, focus visibile da tastiera, icone `svg.ic`, titoli `h1`, `h2`, `h3`, `.hint`, `code`, `kbd` |
| CONTROLLI | pulsanti (`button`, `.primary`, `.danger`, `.ghost`, `.icon`, `.small`), campi con etichetta sopra, interruttore `.toggle`, segmenti `.seg`, pillole `.chip` |
| STRUTTURA | `.layout` (menu laterale e contenuto), `.toolbar`, `.row2`, `.stack`; righe `.item`; blocco colorato `.block` con le varianti `past`, `selected`, `pending`, `error`, `deleting`; pallini `.dot`, campioni `.swatch` |
| STATI | segnaposto `.skel`, barra di caricamento `.loadable`, stato vuoto `.empty`, avvisi `.alert` e `.note`, procedura guidata `.proc` |
| FINESTRE, MENU, AVVISI | `dialog` (non modale, larga `min(460px, 94vw)`, alta al massimo lo schermo meno 24 px), `.dlg-head`, `.buttons`; barra delle modifiche non salvate `.savebar` e scossa `.nudge`; menu del tasto destro `.ctx`; avviso a comparsa `.toast`; palette dei comandi `.palette`; comparsa di una vista `.swap-in` |
| ADATTAMENTO E MOVIMENTO | regole a 900 e 720 px e «Riduci animazioni» (§6) |
| In fondo | frecce e sottomenu del menu del tasto destro (`.ctx-arr`, `.ctx-sub`); livelli delle finestre: in primo piano bordo d'accento e ombra forte (`dialog.sopra`), sotto «spente» (`dialog.sotto`), pannello di lavoro spento e senza effetto al passaggio quando c'è una finestra aperta (`body.con-fin`), esclusa la colonna stretta delle aree |

### 5.3 Stile di `outlook.js`

Il blocco di stile che `outlook.js` aggiunge alla pagina (solo online, con il calendario Outlook):

| Blocco | Regole |
|---|---|
| Selettore del calendario nella barra dell'area Azioni (Settimana e Mese) | `#vAz2 .ol-sel`: pillola col bordo del colore d'accento; la scelta attiva piena (`button[aria-pressed=true]`); scritta lunga `.lg` e corta `.sh` (§6.2) |
| Eventi Outlook in Settimana e Mese | `.ev.ol-ev`: fondo trasparente, **bordo grigio tratteggiato** (pieno al passaggio del mouse). Il grigio è il valore di riserva `#9aa0a6` di `var(--line-strong, var(--line, #9aa0a6))`: le due variabili non esistono nei fogli, quindi è lo stesso grigio in tutti i temi |
| «Aggiungi azione» e «Aggiungi evento semplice» | `.az-add2`: i due pulsanti affiancati della stessa larghezza e altezza (lo spazio del cerchietto attorno all'icona c'è sempre, il cerchietto si vede solo sul pulsante aperto) |
| «Aggiungi evento semplice» | `.ol-nuovo`: **bordo blu tratteggiato** e testo blu Outlook (`var(--c-ol, #0f6cbd)`; nello Scuro `--c-ol: #6cb8f6`), pieno al passaggio del mouse. Da aperto vale la regola di `crm.css` del §5.1 (pieno di blu), più forte di quella di `outlook.js` (fondo del pannello e bordo blu pieno), che quindi non si applica |
| Modulo dell'evento nel pannello azione | `#azP .ol-mod` (una colonna), spunta «Collega a Deal» (`.ol-ck`), riga di due campi (`.ol-r`), nota (`.hint`), ricerca del deal (`.ol-dl`) |

## 6. Adattamento agli schermi

Il CRM è disegnato per il computer. La pagina dichiara la larghezza del dispositivo (`<meta name="viewport" content="width=device-width, initial-scale=1">`). Le regole che cambiano qualcosa in base alla larghezza sono queste, e solo queste.

### 6.1 Regole per larghezza della finestra (`@media`)

| Soglia | Foglio | Cosa cambia |
|---|---|---|
| ≤ 1300 px | `crm.css` | Il pulsante «Nuovo deal» mostra solo il + (`#nuovo .lab` nascosta). |
| ≤ 1300 px | `crm.css` | Il selettore della pipeline (`#amb`) è largo 110 px fissi. Il pulsante «Gestisci le pipeline» (`#gestPip`) si stringe a 28 px e nella vista Pipeline sparisce (`.toolbar.vp`). |
| ≤ 1300 px | `crm.css` | Nel conteggio dei risultati sparisce «in <pipeline>» (`.in-p`); il conteggio tiene almeno 128 px. |
| ≤ 1300 px | `crm.css` | La scritta della barra compatta delle colonne («1–5 di N», `.scrub-t`) sparisce. |
| ≤ 1300 px | `crm.css` | Nell'area Azioni sparisce la scritta «Cerca per» (resta il menu). Nei Deal, con le tacche in barra (Pipeline e Bacheca), sparisce sempre, a qualsiasi larghezza. |
| ≤ 1300 px | `crm.css` | In Pipeline e Bacheca la ricerca tiene almeno 282 px. |
| ≤ 1100 px | `crm.css` | In Pipeline e Bacheca la ricerca scende a un minimo di 228 px. Il conteggio dei risultati dentro la ricerca non si mostra (`.cerca .res` e la barretta prima). |
| ≤ 900 px | `stile/stile-paolo.css` | Il menu laterale passa da 280 a 240 px (`--side-w`). |
| ≤ 860 px | `crm.css` | Pannello azione: le due colonne (`.azp-g`: elenco a sinistra, modulo a destra) diventano una sola, una sotto l'altra, e scorre tutto il pannello. |
| ≤ 720 px | `stile/stile-paolo.css` + `crm.css` | Il menu laterale va **sopra** il contenuto invece che a fianco (alto al massimo il 45% dello schermo, con una linea sotto); la colonna stretta delle aree resta a sinistra, alta quanto la pagina. La pagina non è più alta esattamente quanto lo schermo: può allungarsi. |
| ≤ 640 px | `crm.css` | Finestra «Gestisci le pipeline»: elenco delle pipeline e modifica una sotto l'altra (`.pip-wrap`). |

In `crm.css` c'è anche una regola a 860 px per `.azp-cur2`, una classe che nessun file JavaScript usa: non ha effetto.

### 6.2 Regole per larghezza della barra (`@container`)

La barra dell'area Azioni (`#vAz2 .cal-bar`) è un contenitore che misura sé stessa, non la finestra. Resta sempre su una riga:

| Larghezza della barra | Cosa cambia |
|---|---|
| ≤ 1010 px | Le scritte degli interruttori si accorciano: «Solo da gestire», «Anche future» (`.az2-fut .sh` al posto di `.lg`). |
| ≤ 760 px | Restano solo gli interruttori, senza scritta (la scritta intera sta nel suggerimento); il pulsante dei filtri (`.az2-fbtn`) può stringersi. |

Quando nella barra c'è il selettore del calendario Outlook (`.cal-bar:has(.ol-sel)`), le regole di `outlook.js` accorciano le scritte prima:

| Larghezza della barra | Cosa cambia |
|---|---|
| ≤ 1420 px | Il selettore passa alle scritte corte (`.ol-sel .sh` al posto di `.lg`) e l'interruttore delle future alla scritta corta. |
| ≤ 1045 px | L'interruttore delle future resta senza scritta; il pulsante dei filtri può stringersi. |

### 6.3 Altre misure che si adattano

- **Finestre**: quasi tutte hanno larghezza `min(<misura>, 94vw)` o `min(<misura>, 96vw)`, cioè sugli schermi stretti si fermano al 94–96% della larghezza. La scheda del deal usa la misura generica di `dialog` (460 px); il pannello azione arriva a 1120 px (980 px nella disposizione a tutta larghezza); le più larghe sono «Da sistemare» (1150 px) e Cestino (1100 px). L'altezza è al massimo quella dello schermo meno 24 px.
- **Scheda del deal agganciata alla tessera**: `crm.js` la mette a destra o a sinistra della tessera secondo lo spazio libero e la tiene dentro lo schermo; la ricalcola quando cambia la grandezza della finestra.
- **Tacche delle colonne**: oltre 16 colonne (`MAXTACCHE`, `crm.js`) diventano una barra unica con il tratto visibile (`.tacche.compatto`, `.scrub`); le tacche non spingono mai via la ricerca.
- **Casella di ricerca**: mai sotto 100 px.
- **Menu del tasto destro e sottomenu**: `stile/stile-paolo.js` li tiene dentro lo schermo; il sottomenu si apre a sinistra se a destra non c'è posto.

### 6.4 Movimento, tocco, scorrimento

- **«Riduci animazioni» di Windows** (`prefers-reduced-motion`): `stile/stile-paolo.css` riduce animazioni e transizioni a 1 ms; la barra di caricamento resta ferma ma visibile. Anche gli scorrimenti tra le colonne fatti da `crm.js` diventano immediati invece che morbidi.
- **Scorrimento orizzontale**: `crm.css` mette `overscroll-behavior-x: none` sulla pagina e su ogni elemento, così lo scorrimento a due dita sul touchpad, arrivato al bordo, non diventa «indietro» del browser. Per gli altri modi di tornare indietro (Alt+←, tasti laterali del mouse) c'è una guardia in `crm.js` (descritta in `DOCUMENTO_GENERALE_CRM.md`).
- **Tocco**: la barra compatta delle colonne (`.scrub`) ha `touch-action: none`, quindi si trascina anche col dito; la sua area di clic è più alta del disegno. Su un dispositivo a tocco (`pointer: coarse`) la scossa (`nudge`) fa anche vibrare brevemente il telefono. Non ci sono altre regole pensate per il tocco: menu del tasto destro, effetti al passaggio del mouse e trascinamento delle finestre funzionano col mouse.

## 7. Come si verifica una pulizia degli stili

Gli strumenti stanno in `strumenti/stili/` e si lanciano dalla cartella del CRM.

| Strumento | Cosa fa | Scrive file? |
|---|---|---|
| `py -3 strumenti/stili/css_morte.py <foglio.css>` | Conta le dichiarazioni «morte»: stessa proprietà, ridichiarata più avanti con lo stesso selettore e nello stesso `@media`/`@container`, quindi mai applicata. Con `-v` elenca riga, selettore e dichiarazione. | Solo con `--scrivi`, che le toglie dal foglio. |
| `py -3 strumenti/stili/stili_dump.py <cartella> <uscita.json>` | Apre `CRM.html` della cartella (versione offline) con Playwright, finestra 1400 × 860, data fissata al 29/11/2026, e registra lo stile calcolato di ogni elemento in 19 schermate: elenco, pipeline, scheda, bacheca, Agenda, Settimana, Mese, pannello azione, Contatti, Aziende; pipeline, scheda e Agenda nei quattro temi. | Sì, il file di uscita. |
| `py -3 strumenti/stili/stili_conf.py prima.json dopo.json` | Confronta due registrazioni schermata per schermata ed elemento per elemento; stampa le prime 25 differenze e il totale. | No. |

Procedura: `stili_dump.py` prima della modifica, la modifica, `stili_dump.py` dopo, `stili_conf.py` sui due file. Una pulizia è corretta se le differenze sono zero, o solo quelle volute.

**Numeri di oggi** (`css_morte.py`, 4/12/2026):

| Foglio | Regole | Dichiarazioni morte |
|---|---|---|
| `crm.css` | 1060 | 2 |
| `crm-colori.css` | 2 | 0 |
| `stile/stile-paolo.css` | 174 | 0 |

Le due di `crm.css` sono nel blocco «Team del deal»: `.tm-c { display: grid; gap: var(--s-1); }` è ridichiarata più avanti da `.tm-c { display: grid; gap: var(--s-2); }`, che vince.

Cosa manca: vedi `CODA_PRODUZIONE.md`.
