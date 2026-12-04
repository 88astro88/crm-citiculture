# CRM Citiculture — LEGGIMI

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> La cronologia dal 25/11 continua in `MODIFICHE_25-26_NOV.md`.

Versione 2 (20/11/2026), con aggiunte fino al 23/11 e note del 29/11. Pagina che si apre con doppio clic su `CRM.html`: nessun server.

> **Nota del 29/11/2026.** Questo file è il registro delle modifiche dal 20 al 23/11. Per orientarsi oggi si parte da **`CLAUDE.md`**. Le modifiche dal 25 al 28/11 sono in `MODIFICHE_25-26_NOV.md`. Dove il testo qui sotto non vale più c'è scritto accanto (barrato o tra parentesi); il resto è lasciato com'era. Copia di prima: `strumenti/doc_prima_29-11/LEGGIMI.md`.

> **Per capire, ricostruire o riusare il sistema: leggi `GUIDA_CRM.md`** (stato attuale, regole di prodotto, errori, idee riusabili).
> Questo file è il **registro cronologico**: le sezioni sono in ordine di data e dove due si contraddicono vale la più recente (es.: la prima descrizione parla di due viste; ~~oggi sono quattro: Elenco, Pipeline, Calendario, Bacheca~~ dal 27/11 sono tre, Elenco, Pipeline, Bacheca, più le aree Azioni, Contatti e Aziende).

## Cosa c'è (elenco del 20/11; quello di oggi è in `ARCHITETTURA.md` §2)
| File | A cosa serve |
|---|---|
| `CRM.html` | L'applicazione: viste **Elenco**, **Pipeline**, ~~**Calendario**~~ (tolto il 27/11), **Bacheca**; dal 23 e 25/11 anche le aree Contatti, Aziende (`anag.js`) e Azioni (`azioni.js`) |
| `GUIDA_CRM.md` | La guida: architettura, regole, errori, idee riusabili, come ricostruire |
| `crm.css`, `crm.js` | Componenti e comportamenti propri del CRM |
| `stile/` | **Copie** di `stile-paolo.css` e `stile-paolo.js` (fonte: `Desktop\calendario-unificato\stile`, non modificata) |
| `crm_dati.js` | I dati letti dalla pagina (generato) |
| `CRM_DATI.xlsx` | Gli stessi dati in 15 fogli (deal, azienda, contatto, collegamenti, pipeline, stato, azione, …) (generato) |
| `strumenti/genera_crm.py` | Rigenera `CRM_DATI.xlsx` e `crm_dati.js` dall'ultimo `REPORT_OPPORTUNITA_MOKAPEN_*.csv` |
| `strumenti/verifica_crm.py` | Verifica nei due temi (screenshot, contrasto ≥ 4,5:1, trascinamento, Annulla, menu, Esc, tastiera, console). Richiede Playwright |
| `verifica/` | Screenshot dell'ultima verifica, tema chiaro e scuro |
| `strumenti/CRM_v1_prima_dello_stile.html.bak` | La prima pagina, prima dello stile |

## Dati
- I dati sono quelli del report Mokapen del **28/10/2026** (389 deal). Per aggiornarli: nuovo report CSV, poi `python genera_crm.py`.
- Aziende e contatti sono unificati per nome (omonimi diversi risultano una scheda sola).
- ~~Un deal con più etichette compare in più pipeline; lo stato di partenza è lo stesso in ognuna.~~ (Superato: dal 23/11 un deal sta in una sola pipeline; il 25/11 i 5 deal con più etichette sono stati separati in un deal per pipeline, 396 deal in tutto.)

## Spostare i deal
- Trascina una tessera in un'altra colonna, oppure tasto destro → «Sposta in…», oppure dalla scheda del deal.
- ~~Lo stato cambia **per la pipeline che stai guardando**: se un deal è in due pipeline, l'altra non cambia.~~ (Superato dal 23/11: una sola pipeline per deal.)
- Ogni spostamento mostra l'avviso con **Annulla** (anche Ctrl+Z).
- **Gli spostamenti restano solo nel browser** (localStorage, chiave `crm_spostamenti`): non vanno in `CRM_DATI.xlsx` né in Mokapen. Una barra in basso lo dice; «Azzera spostamenti» li toglie (con Annulla).
- Ricorda anche la vista e i filtri (`crm_vista`) e il tema (`tema`).

## Trascinamento con linea di inserimento
- Mentre trascini, una linea blu/arancione mostra tra quali due deal finirà la tessera; la colonna sotto il cursore si evidenzia.
- Si può anche **riordinare nella stessa colonna**. L'ordine scelto resta nel browser (`crm_ordine`) e Annulla lo ripristina.
- Senza un ordine scelto, le tessere sono ordinate per aggiornamento (più recente prima).

## Ricerca
- Menu a tendina accanto alla barra: **Tutto, Deal, Azienda, Contatto, Pipeline, Etichetta**.
- Nella vista Pipeline la colonna del primo risultato scorre fino a diventare la prima a sinistra.
- Nella vista Pipeline si cerca **dentro la pipeline scelta**; con «Pipeline» come ambito, passa alla prima pipeline che corrisponde. Per cercare in tutte, usa l'Elenco.

## Navigazione tra le colonne
In alto a destra, nella riga della ricerca (solo vista Pipeline): **INIZIO** (torna alla prima colonna) e due frecce tonde che scorrono di una colonna a sinistra o a destra. Sono spenti agli estremi.

## Scorciatoie
`1` Elenco · `2` Pipeline · `/` cerca · `Esc` chiude scheda o menu · `Ctrl+Z` annulla l'ultimo spostamento. (Oggi anche `3` Bacheca, `N` nuovo deal o nuova azione, `M` menu laterale.)

## Stile (fonte: STILE-PAOLO.md)
Colori, spaziature, testi, raggi e tempi vengono dalle variabili del CSS. Temi Chiaro / Sabbia / Salvia / Scuro in fondo alla colonna laterale (senza scelta salvata si segue il sistema operativo, deciso prima del disegno). Accento blu nel chiaro, arancione nel scuro.

### Scostamenti dalla guida
- **Persi e azioni fatte:** non uso `.block.past` (opacità 55%), perché abbassa il contrasto sotto 4,5:1. Le tessere dei persi hanno testo secondario e barra neutra, le azioni fatte barra neutra.
- **Testo sulle tessere colorate:** il testo secondario sulle tessere è un po' più scuro (chiaro) o più chiaro (scuro) del livello secondario, per restare ≥ 4,5:1 sopra la tinta.
- **Scadenza passata:** colore di avviso mescolato al testo (stesso motivo).
- **Icone nuove** (stesso tratto): elenco, colonne, sposta, apri, su, giù.
- **Non presenti perché non servono ancora:** palette Ctrl+K, rinomina sul posto, barra «modifiche non salvate» con scossa (non ci sono moduli da salvare; la barra in basso segnala gli spostamenti), caricamento a soglie, registro errori sul server (`pageError` scrive sul server solo se c'è).
- Il trascinamento usa quello del browser: **su touch non funziona**; resta il tasto destro / la scheda.

## Da decidere (Paolo)
1. **Dove salvare gli spostamenti:** server locale (serve anche per modificare e per i chatbot) oppure restare su pagina statica. (Deciso il 20/11: Postgres su Supabase con un programma Python; non ancora costruito, `PASSAGGIO_PYTHON_SUPABASE.md`.)
2. **Colori del marchio** (verde petrolio / arancione) o stile di Paolo: ora vale lo stile di Paolo.

## Indicatore di progresso delle colonne (pipeline)
- Selettore scuro accanto a INIZIO: **Tacche** (default), **Frecce**, **Nessuno**. La scelta resta salvata nel browser (`crm_progresso`).
- Tacche: una lineetta per fase; colorate quelle visibili, spente le altre; Vinto/Perso separati. Clic = porta la colonna a sinistra.
- Frecce: nastro a chevron con conteggio e nome (abbreviato, nome intero nel suggerimento); fasi prima della vista in azzurro tenue, in vista in accento, dopo in grigio.
- Non implementate: linguette "prima/dopo" sulle intestazioni, percorso non lineare personalizzabile.
- Limite: senza ricerca attiva le ultime colonne non possono arrivare al bordo sinistro (non c'è spazio vuoto in coda).

## Ricerca
- Il numero dei risultati ("22 deal in PIACENZA") sta dentro la cornice della barra, separato dal testo da una barretta verticale; la barra è larga abbastanza da contenerlo.

## Verifiche
- `strumenti/verifica_crm_progresso_ricerca.py` (indicatori + barra), `verifica_crm_trascinamento_ricerca.py` (trascinamento, ordine, annulla, ricerca). Screenshot in `verifica/` (`progresso_*`, `ricerca_barra_*`).
- Nota test: su file:// Chromium perde il localStorage se uno script iniziale lo scrive; i test non lo fanno più. L'app non è coinvolta.

## Aggiornamento 20/11 (pomeriggio)
- **Stile**: il selettore a tre pulsanti è diventato un pulsante «Stile» (sfondo della pagina, bordo e testo in colore di accento, freccia in basso) accanto a INIZIO. Il clic apre una tendina con Tacche / Frecce / Nessuno (la scelta attuale è segnata). Si chiude con Esc o clic fuori.
- **Menu laterale nascondibile**: pulsante a sinistra della barra di ricerca, oppure tasto **M** (non scatta mentre si scrive). Lo stato resta salvato (`crm_menu`); a menu chiuso il contenuto non è raggiungibile da tastiera.
- **Filtri e posizione**: come per la ricerca, cambiando Responsabile, Priorità o Pipeline (o azzerando i filtri) la pipeline scorre in modo che la prima colonna con dei risultati sia la prima a sinistra; senza filtri attivi si torna all'inizio.
- Test: `strumenti/verifica_crm_menu_filtri.py`; screenshot `verifica/stile_menu_*`, `menu_nascosto_*`, `filtri_scorrimento_*`.
- Da definire: altri raggruppamenti nel menu laterale, accanto a Elenco e Pipeline.
- **Deal selezionato**: finché la sua scheda è aperta, il bordino sinistro della tessera (pipeline) o della riga (elenco) diventa del colore di accento, niente cambio di sfondo; sparisce alla chiusura della scheda e segue il deal se lo sposti. Test: `strumenti/verifica_crm_selezione.py`.
- Regola dello scorrimento: ricerca, Pipeline, Responsabile, Priorità e «Azzera filtri» portano la prima colonna con risultati a sinistra (la pipeline scelta conta come filtro; se una pipeline ha Prospect vuoto, si parte dalla prima colonna con deal).
- **Scheda agganciata alla tessera** (ispirata al calendario): si apre a destra della tessera (a sinistra se manca spazio, sopra se non ce n'è), centrata sul pezzo visibile, mai sopra la barra degli strumenti, con una freccina che punta alla tessera. Cliccando un'altra tessera scivola lì (180 ms) senza richiudersi; la comparsa animata c'è solo all'apertura vera. Segue la tessera quando la pipeline o la colonna scorrono; se la tessera sparisce (filtro) o esce dalla vista resta ferma senza freccina. Trascinandola per l'intestazione si sgancia fino alla prossima tessera.
- **Chiusura**: Esc, ✕, clic sul vuoto (il clic prosegue). Non la chiudono: clic su un'altra tessera (cambia deal), barra degli strumenti (Stile, frecce, INIZIO, tacche, ricerca), menu laterale, avvisi, menu del tasto destro. Il punto unico di chiusura è `dlg.tryClose`: qui si innesterà la barra «modifiche non salvate» quando i campi saranno modificabili.
- Test: `strumenti/verifica_crm_scheda_agganciata.py`. (Bug trovato e corretto durante i test: la nuova funzione `agganciaScheda` aveva lo stesso nome di `posiziona`, usata dal trascinamento.)

## Calendario e nuovo deal (20/11, pomeriggio) — il Calendario dei deal è stato tolto il 27/11
- **Calendario** (terza voce nel menu laterale, tasto 3): vista Mese o Settimana, con gli stessi filtri dell'elenco (pipeline «Tutte», stato, responsabile, priorità, esito, ricerca). Il selettore «Mostra» sceglie la data: **Scadenze** (default: azioni con data + scadenza del deal), Creazione, Ultimo aggiornamento. Ogni cella mostra fino a 3 deal, poi «+N altri». Un clic su un deal apre la scheda agganciata. Rosso/arancio = scadenza passata ancora aperta; grigio = azione già fatta. Scelta di vista e data salvata in `crm_cal`.
- **Nuovo deal da ogni vista**: pulsante «Nuovo deal» in alto a destra (solo «+» sotto i 1300 px), tasto **N**, «+» nell'intestazione di ogni colonna della pipeline (precompila lo stato), «+» in ogni giorno del calendario (precompila la scadenza). La finestra è non modale; campi: titolo (obbligatorio), pipeline, stato, azienda, contatto (più nomi separati da `;`), responsabile, priorità, scadenza, origine, note. Con modifiche non scritte, Esc o ✕ mostrano la barra Crea / Non creare / Continua (la seconda volta scuote); «Annulla» chiude senza chiedere. Dopo la creazione si apre la scheda del deal, compare l'avviso con Annulla (anche Ctrl+Z) e, se i filtri lo nascondevano, vengono tolti.
- **Dove vivono i deal nuovi**: id `NUOVO-001…`, salvati nel browser (`crm_nuovi`) come gli spostamenti; la barra in basso li conta («1 deal nuovo solo in questo browser…»). Non sono nell'Excel né in Mokapen. Non esiste ancora la cancellazione di un deal creato (solo l'Annulla subito dopo).
- Il selettore delle viste ora mostra solo testo (senza icone) per stare in 3 voci.
- Non fatta: bacheca a gruppi per campo (rinviata su tua richiesta), trascinamento degli eventi tra giorni.
- Test: `strumenti/verifica_crm_calendario_nuovo.py`; screenshot `verifica/calendario_*`, `nuovo_deal_*`, `nuovo_creato_*`.

## Tacche e frecce: avanzamento di una colonna (20/11)
- Cliccando la **prima tacca / freccia non in vista a destra** (in vista = almeno metà colonna visibile) la vista **scala di una sola colonna**; la colonna cliccata non diventa l'inizio della vista. Cliccando di nuovo la nuova prima a destra, un altro passo.
- Una tacca/freccia **più lontana** a destra porta avanti il minimo necessario per mostrarla intera, a passi di colonna.
- Una tacca/freccia a **sinistra** riporta quella colonna al bordo sinistro. Una già in vista non scorre: dà una piccola scossa all'intestazione.
- Aprendo la pipeline, cambiando pipeline, cercando o filtrando, la vista parte dalla **prima colonna che ha deal** (apertura: istantanea; ricerca/filtro: scorrimento morbido). Per questo all'apertura INIZIO è attivo se la prima colonna è vuota.
- Test: `strumenti/verifica_crm_avanzamento_colonne.py`.

## Bacheca e «Visualizza per» (20/11)
- **Quarta vista: Bacheca** (tasto 4, `#bacheca`). Colonne alla Trello con un campo scelto da te; opzionalmente corsie (righe) per un secondo campo. Stessi filtri e ricerca di elenco e calendario; il pulsante «Nuovo deal» e il «+» nell'intestazione di colonna (stato, responsabile, priorità, pipeline) creano un deal già impostato.
- **Visualizza per** (menu a sinistra, solo in elenco e bacheca): nell'elenco «Raggruppa per» e «Poi per» (anche «Nessuno» = elenco piatto, righe di gruppo comprimibili con clic o Invio, ordinamento delle colonne valido dentro ogni gruppo); nella bacheca «Colonne per» e «Corsie per». Scelte salvate nel browser (`crm_gruppi`); i due livelli non possono essere lo stesso campo.
- **Campi raggruppabili**: Stato, Esito, Responsabile, Priorità, Pipeline, Azienda, Contatto, Origine, Etichetta, Scadenza/Creazione/Aggiornamento (per mese). Stato, esito, responsabile, priorità e pipeline mostrano tutte le colonne anche se vuote; gli altri solo quelle con deal; «— senza … —» in fondo.
- **Campi con più valori** (pipeline, azienda, contatto, etichetta; stato se non c'è una pipeline scelta): il deal compare in ogni gruppo; il conteggio lo dice («327 deal · 330 righe/carte»).
- **Trascinare nella bacheca**: cambia responsabile e priorità (salvati in `crm_campi`, come gli spostamenti: solo in questo browser, annullabili con Annulla / Ctrl+Z e con «Azzera spostamenti»); lo stato solo se hai scelto una pipeline. Gli altri campi non si cambiano trascinando (avviso).
- **Pulsanti vista** a capo dopo due (Elenco, Pipeline / Calendario, Bacheca), con le icone.
- Test: `strumenti/verifica_crm_bacheca_raggruppamenti.py`.
- **Bacheca, colonne (aggiornamento)**: la pipeline non può essere il raggruppamento delle colonne (resta disponibile come secondo raggruppamento). Le intestazioni di colonna sono la classificazione principale: tutte uguali, con barra d'accento in alto. Le colonne si **riordinano liberamente trascinando l'intestazione** (ordine salvato per campo in `crm_ordcol`, annullabile). Il secondo livello si chiama «Raggruppa per».
- **Bacheca, navigazione**: come nella pipeline: INIZIO, frecce tonde, tacche o frecce di progresso (menu «Stile»), una per colonna nell'ordine in cui le vedi (anche dopo averle riordinate). Stesse regole: a destra la prima non in vista fa scalare di una colonna, a sinistra riporta la colonna al bordo; ricerca e filtri portano a sinistra la prima colonna con risultati. Test: `strumenti/verifica_crm_bacheca_navigazione.py`.
- **Bacheca, correzione**: niente «Stile» né INIZIO; la navigazione è **solo a tacche, fisse** (indipendente dallo stile scelto in pipeline), più le due frecce tonde. Senza corsie, titolo e corpo della colonna hanno lo stesso sfondo e nessuno stacco (con le corsie il titolo resta separato).
- **Bacheca, separatori e raggruppamento secondario**: il «Raggruppa per» della bacheca ammette la pipeline ma non lo stato (ogni pipeline ha il suo). Tra le colonne c'è più spazio e una **riga verticale continua** (grigia, 3 px) per tutta l'altezza, anche attraverso le corsie. Lo spazio fa da feedback nel trascinamento: trascinando una colonna compare nello spazio la linea d'accento del punto di inserimento (non compare se la lasceresti dove già è); trascinando un deal si illuminano le due righe ai lati della colonna sotto il cursore. Test: `strumenti/verifica_crm_bacheca_separatori.py`.

## Filtri a lista di spunte, bacheca senza stato (20/11)
- **Filtri in checklist** (pipeline, stato, responsabile, priorità, esito), in tutte le viste: ogni filtro è un riquadro che si apre con le spunte; nessuna spunta = tutti. Il riepilogo a destra dice «Tutti» o «N scelti». Gli stessi filtri valgono in elenco, calendario e bacheca. Nella **pipeline** la pipeline è a scelta singola (pallini) e stato ed esito non compaiono. Con più pipeline spuntate lo stato/esito di un deal si legge in quelle pipeline; per spostare di stato trascinando serve ancora una sola pipeline. Scelte salvate nel browser.
- **Bacheca**: le colonne non possono più essere per stato né per pipeline (di default: responsabile); anche il «Raggruppa per» non ammette lo stato, solo la pipeline.
- **Trascinamento di una colonna**: vale a qualunque altezza, non solo sull'intestazione: conta la posizione orizzontale (anche nello spazio tra le colonne); la linea di inserimento compare nello spazio e il rilascio sposta la colonna.
- Test: `strumenti/verifica_crm_filtri_checklist.py` e `verifica_crm_bacheca_separatori.py` (le vecchie verifiche usano `chkshim.py` per pilotare le spunte).

## Temi soft e priorità tolta (20/11)
- **Due temi nuovi**: *Sabbia* (caldo: sfondo #ECE8DF, accento verde petrolio #2F6B63) e *Salvia* (freddo: sfondo #E6EAE6, accento blu ardesia #3F5F7F), definiti in `stile/stile-paolo.css` come `[data-theme="sabbia"]` e `[data-theme="salvia"]`. Contrasti verificati su tutte le viste: nessun testo sotto 4,5:1.
- **Niente pulsante «Sistema»**: i pulsanti sono Chiaro, Sabbia, Salvia, Scuro. Alla prima apertura (nessuna scelta salvata in `tema`) il tema segue il sistema operativo, chiaro o scuro, anche se cambia mentre la pagina è aperta; appena si clicca un tema, la scelta si salva e vince. Pensato per diventare un'impostazione per utente.
- **Campo priorità eliminato** da filtri, colonna dell'elenco, raggruppamenti, bacheca, tessere, scheda e «Nuovo deal»; l'ordine predefinito è per aggiornamento. Il valore `prio` resta nel file dati ma è ignorato. Scelte salvate che puntavano alla priorità (raggruppamenti, ordinamento) tornano da sole al valore di base.
- Test: nuovo `strumenti/verifica_crm_temi.py` (default di sistema, scelta e ricarica, pulsanti nella barra, contrasti su 4 viste × 2 temi, assenza della priorità); gli altri test sono adattati. Copie di sicurezza prima della modifica: `strumenti/*_prima_temi.*`.
- **Decisioni di Paolo (20/11), non ancora implementate**: il CRM sostituirà Mokapen; database Postgres su Supabase come obiettivo, prima in locale ma predisposto; priorità e «urgenza» tolte; login con super amministratore (Paolo) rimandato dopo la scelta del database; impostazioni e viste salvate per account rimandate; da decidere: un deal può stare in più pipeline oppure esiste uno stato «generico/non assegnato» che lo mostra ovunque finché non lo si assegna a una pipeline.

## Nuovo deal dall'area (20/11)
- **Doppio clic** su un giorno del calendario, su una colonna della pipeline o su una colonna/cella della bacheca apre «Nuovo deal» precompilato con il campo di quell'area: scadenza (giorno), stato (colonna pipeline), responsabile / stato / pipeline (bacheca, secondo il raggruppamento di colonne e di corsie). Il pulsante «Nuovo deal», il tasto N e i «+» restano.
- **Tasto destro** sulle stesse aree: menu «Nuovo deal» con, accanto, il valore che precompila. Sopra una tessera o riga resta il menu del deal; doppio clic su una tessera apre la scheda come prima. Non agisce su elenco, pulsanti, campi, intestazioni di corsia.
- In bacheca, se il raggruppamento non è precompilabile (origine, azienda…), il menu c'è ma il nuovo deal parte vuoto.
- Test: `strumenti/verifica_crm_nuovo_da_area.py`.

## Deal sospeso (20/11) — dal 26/11 si chiama «Standby»; dal 28/11 si mette dalla tendina «Stato del deal», non più dall'interruttore
- **Attributo del deal, solo dalla scheda**: in cima alla scheda c'è l'interruttore «Sospeso». Acceso, compare il campo «Motivo della sospensione», **obbligatorio, massimo 300 caratteri** (con contatore). Il deal risulta sospeso solo quando il motivo non è vuoto.
- **Finché il motivo manca non ci si può muovere**: la scheda non si chiude (X, Esc, clic fuori), non si può passare ad altri deal, cambiare vista o usare il resto dell'app; la scheda «trema», compare «Scrivi il motivo per poter continuare» e il cursore va nel campo. Si sblocca scrivendo il motivo o spegnendo l'interruttore.
- **Aspetto**: tessere (pipeline, bacheca), righe dell'elenco e voci del calendario prendono una tinta viola/malva più righe diagonali (quindi non solo colore), con colori propri per tema (`--c-sosp`, `--c-sosp-bg` in `stile-paolo.css`); passando sopra si legge il motivo. Spegnere l'interruttore toglie lo stato, con conferma (vedi sotto).
- Salvato in `crm_sosp` (`{idDeal: motivo}`), per ora solo in questo browser. Non è un filtro né un raggruppamento (da decidere se serve).
- Test: `strumenti/verifica_crm_sospeso.py` (4 temi, 4 viste, blocchi, 300 caratteri, ricarica, annulla).

## Sospeso: posizione, conferma, etichette (20/11) — interruttore tolto il 28/11
- L'interruttore «Sospeso» sta **sopra l'elenco delle azioni** (dopo i dati del deal), non più in cima alla scheda.
- **Togliere la sospensione chiede conferma**: «Vuoi togliere il deal dalla sospensione? Il motivo scritto andrà perso e non si potrà recuperare.» con «Resta sospeso» / «Sì, togli la sospensione». Finché non si conferma l'interruttore resta acceso; se era solo una bozza (motivo mai scritto) si spegne senza chiedere. Niente più «Annulla» in avviso.
- In cima alla scheda la riga pipeline/stato ha le etichette **PIPELINE** e **STATO** sopra le colonne (allineate anche con più pipeline).


## Pipeline personalizzabili e altro (23/11)

- **Bacheca con molte colonne**: oltre 16 colonne (es. raggruppata per Azienda) le tacche lasciano il posto a una barra compatta con cursore e testo «1–3 di 324»; clic o trascinamento per spostarsi. La ricerca non viene più schiacciata.
- **Categoria delle pipeline**: campo «Categoria» nella gestione delle pipeline (Adozione, Location, Formazione o nuove); raggruppa le pipeline nel selettore in alto e serve come raggruppamento in elenco e bacheca.
- **Contatti e Aziende (v1)**: icone nella colonna a sinistra; elenco, filtri, scheda modificabile, recapiti, legami, deal collegati e **valutazione 1–5 su Pertinenza, Potenziale, Raggiungibilità**. File `anag.js`; campi e decisioni in `CAMPI_CONTATTI_AZIENDE.md`, tabelle in `SCHEMA.md` §3.4, dettagli in `GUIDA_CRM.md` §16. Mancano ancora i dati veri (solo i nomi arrivano dai deal): serve l'export contatti/aziende da Mokapen.
- **Azioni (v1)**: icona a fulmine nella colonna a sinistra; registro unico di log e cose da fare (catalogo di 15 tipi, direzione uscita/entrata, esito In attesa/Risposta/Fail con azione in entrata derivata, In ritardo/Programmata derivato dalla data), storico nella scheda del deal e calendario adeguato. File `azioni.js`; regole in `AZIONI.md`, tabelle in `SCHEMA.md` («Azioni»), uso in `GUIDA_CRM.md` §17. Stato attuale e appunti da riprendere: `AZIONI.md` (sezioni A–E). Versione di prova «Azioni 2» con Agenda (Task list / Tutto), interruttori Fatta/Ripresa, azioni in entrata «Da riprendere», alert «Deal fermo». Elenco modifiche: `MODIFICHE_25-26_NOV.md`. (Superato tra il 26 e il 28/11: una sola area Azioni con l'icona del calendario e del fulmine, colonne «Da gestire» e «Gestite», niente «Fatta/Ripresa» né «Da riprendere»; stato di oggi in `MODELLO_E_REGOLE.md` §7.)

Che cosa è cambiato, in breve (il dettaglio e le ragioni sono in `GUIDA_CRM.md` §7.5, §10b):
- **Pipeline personalizzabili**: gestione (crea, rinomina, riordina, duplica, elimina) dall'ingranaggio in barra o dal menu «GESTISCI»; stati con nome, ordine e tipo (aperto/vinto/perso); tasto destro sull'elenco: Duplica / Elimina. Eliminare una pipeline manda i deal in **«Non assegnati»** (nuovo nome di «Senza etichetta»), con un avviso in rosso.
- **Un deal sta in una sola pipeline**; sposta/duplica da scheda e tasto destro (sottomenu pipeline → stati), con scelta di responsabile, collaboratori e referenti.
- **Vinto/perso** chiedono il motivo; il vinto anche la cifra. **Tempo nello stato** su tessere, elenco e scheda.
- **Selettore pipeline in barra** solo nella vista Pipeline; filtro pipeline a sinistra in tutte le altre; filtri Stato/Responsabile/Esito sempre presenti anche in Pipeline.
- **Colonna delle aree** a sinistra (Deal, Contatti, Aziende, Team), sempre visibile; titolo senza la riga dei dati; ricerca con «Cerca per» dentro il riquadro, conteggio nel colore di dettaglio; menu a tendina leggibili in ogni tema.
- File nuovi o aggiornati: `SCHEMA.md` (bozza 2), `COLTIVAZIONE.md`, `QUESTIONI_APERTE.md`, `GUIDA_CRM.md`, test `verifica_crm_pipeline_gestione.py`. Copie di sicurezza in `strumenti/*_prima_*.bak`.
- Verifica: pagina senza errori in console nei quattro temi; regressione dei test vecchi con gli stessi risultati di prima (salvo adattamenti dichiarati in `GUIDA_CRM.md` §13).
- **Da fare**: sospeso vs «Da rilanciare», vinto/perso come chiusure, linearità, coltivazione, i 5 deal con più pipeline (`QUESTIONI_APERTE.md`); poi Supabase e il programma Python (`NOTE_PASSAGGIO_PYTHON.md`).

## 25–28/11: azioni, variazioni manuali, stato del deal (rimando)
Le modifiche di questi giorni sono elencate, giorno per giorno, in `MODIFICHE_25-26_NOV.md`. In sintesi: registro delle azioni e area Azioni (Agenda, Settimana, Mese); gestita = azione successiva collegata; follow-up e risposte; Variazione manuale per ogni cambio fuori dal percorso normale; stato «Attivati» obbligatorio; tendina «Stato del deal» (Aperto / Standby / Vinto / Perso); scheda del deal modificabile; livelli delle finestre; tolti il Calendario dei deal e la vecchia area Azioni; 45 prove con l'esecutore `strumenti/esegui_prove.py`.

## 29/11: documentazione
- Tutti i documenti confrontati con il codice (`INVENTARIO_DOCUMENTAZIONE.md`) e aggiornati; il superato è segnato, non cancellato.
- Documenti nuovi: `CLAUDE.md` (da dove partire), `DOCUMENTO_GENERALE_CRM.md` (tutto il progetto in una lettura), `ARCHITETTURA.md`, `MODELLO_E_REGOLE.md`, `GUIDA_PROVE.md`, `PASSAGGIO_PYTHON_SUPABASE.md`.
- Nessuna modifica al codice. Copia completa in `strumenti/archivio/2026-11-29/`.
