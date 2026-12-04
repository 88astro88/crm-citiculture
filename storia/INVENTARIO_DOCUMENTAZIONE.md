# CRM Citiculture — inventario della documentazione (fase 1: inventario e verità)

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Fotografia della documentazione e dei numeri al 29/11. La revisione del 4/12 è in `storia/PROPOSTA_RIORDINO_DOCUMENTAZIONE_2026-12-04.md`.

Scritto il 29/11/2026 (notte tra il 28 e il 29). Ogni riga è stata controllata sul codice vero (`crm.js`, `azioni.js`, `anag.js`, `CRM.html`, `crm.css`, `stile/`, `crm_dati.js`) con ricerche nel testo e con una sonda che apre `CRM.html` in un browser senza dati salvati e legge i valori.
Copia dei documenti prima di ogni modifica: `strumenti/doc_prima_29-11/` (11 file).
Nessun file di codice è stato toccato.

## 1. Misure verificate (browser pulito, dati del 28/10/2026)

| Cosa | Valore | Dove si legge |
|---|---|---|
| Righe di codice | `crm.js` 1458 · `azioni.js` 968 · `anag.js` 359 · `crm.css` 938 · `CRM.html` 195 · `stile-paolo.js` 286 · `stile-paolo.css` 427 | `wc -l` |
| Deal nel file | 389 | `crm_dati.js` |
| Deal nell'app | 396 = 389 + 7 copie (`copia_di`) nate dalla separazione dei 5 deal con più pipeline | `CRM_API.deals()`, `crm_split_v1` |
| Per pipeline | Non assegnati 344 · PIACENZA 22 · SAN LUIGI 19 · GENERALE 6 · GENOVA 4 · POLITECNICO 1 · MILANO 0 | `d.pl[0]` |
| Esito | 334 aperti · 61 persi · 1 vinto; non assegnati aperti 287 | tipo dello stato |
| Deal senza azioni | 337 | nessuna azione con quel `deal` |
| Azioni | 159, tutte importate e di tipo Nota: 120 completate, 39 da fare (tutte in ritardo) | `CRM_AZ.tutte()` |
| Azioni con data presunta | 45 (`datAuto`), di cui 11 da fare | `datAuto` |
| Azioni «manca follow-up» | 4 | `CRM_AZ.manca()` |
| Deal fermi (14 giorni) | 22 | `CRM_AZ.fermo()` |
| Aziende / contatti | 351 / 357 (ricavati dai nomi nei deal) | aree Aziende e Contatti |
| Stati di ogni pipeline | Prospect, Attivati, Connessione accettata, Triage in corso, Da rilanciare, Interessato, Chiamata senza risposta, Send email, Email intro, Fissata call meeting, recall per 2027, Vinto, Perso | `CRM_API.stati(p)` |
| Categorie | PIACENZA, SAN LUIGI, POLITECNICO = Adozione · GENOVA, MILANO = Location · GENERALE e Non assegnati senza | `CRM_API.categoria(p)` |
| Agenda | «Da gestire 42» (38 scadute + 4 senza follow-up) · «Gestite 116» | area Azioni |
| Prove | 45 file `strumenti/verifica_crm_*.py`; 234 file `.bak` in `strumenti/` | `ls` |
| Sintassi | `node --check` senza errori sui quattro file JS; nessun errore in console all'apertura | sonda |

## 2. I documenti, uno per uno

Legenda: **Regge** = vero oggi · **Superato** = non più vero · **Manca** = vero oggi ma non scritto.

### `LISTA_LAVORI_CRM.md` (fonte dello stato dei lavori)
- **Regge:** tutte le voci aperte (11, 15, 21, 25, S, T, AF, AL) e i numeri della voce T (344 su 396, 287 aperti su 334).
- **Superato:** l'intestazione dice «aggiornata 27/11/2026, sera» ma contiene voci del 28/11; nella voce 15 la frase sulle diciture «fatto solo nell'interruttore Stato… resto da applicare» è contraddetta dalla voce Y (fatto ovunque nel programma); nelle «Già fatte» la tessera «Nessuna azione» è stata poi tolta (voce P); AA dice Aperta / Vinta / Persa, poi AK le ha messe al maschile; le voci 1, C e «Standby dalla scheda» dicono «Cambio di rotta», oggi «Variazione manuale».
- **Manca:** nulla di sostanza.

### `GUIDA_CRM.md` (dichiarata «stato attuale», versione 23/11)
È il documento più lontano dal codice. Le sezioni 1–14 descrivono il programma del 23/11; le aggiunte in coda (15b, 16, 15c, 17) sono cronaca del 25–26/11. I numeri delle sezioni si ripetono (due «15», due «16», due «17»).
- **Regge:** il principio «dati fissi + modifiche sovrapposte» e l'Annulla con fotografia dello stato (§4); il motore di raggruppamento `CAMPIG` (§7.4); pipeline personalizzabili, sposta/duplica, chiusure, tempo nello stato (§7.5); scheda agganciata (§8); navigazione a tacche e barra compatta oltre 16 colonne (§9); stile e temi (§11); errori da non ripetere (§13); idee riusabili (§15); categorie (§15b, §15c); aree Contatti e Aziende (§16).
- **Superato:** «quattro viste (Elenco, Pipeline, Calendario, Bacheca)»: oggi tre, il Calendario dei deal non esiste più (`disegnaCalendario` e `crm_cal` assenti dal codice); `crm.js` «1253 righe» (1458), `anag.js` «330» (359); rail con «le ultime tre inerti» (inerte solo Team); regola 1 della bacheca «colonne mai per Pipeline» (oggi «Colonne per» offre Pipeline; resta escluso lo Stato); «504 deal» (396); `S.fl` con `pri` (non esiste); scorciatoie con il 4 (oggi 1 Elenco, 2 Pipeline, 3 Bacheca); §12 sulle prove (lancio a mano, `/tmp/t/verifica.py`, suite di 14: oggi `esegui_prove.py` e 45 prove); §14 «campi non modificabili nella scheda», «Contatti, Aziende e Team inerti»; tutto il secondo §17: «area con il fulmine», «Azioni 2», tre colonne Da fare / In attesa / Fatte, «Fatta/Ripresa», «Da riprendere», «Cambio di rotta», interruttore «Sospeso/Standby» nella scheda, «data di adesso o passata = fatta»; `CRM_API` descritta con 7 funzioni (oggi 20).
- **Manca:** `azioni.js` nella tabella dei file e nell'ordine di caricamento; `window.CRM_AZ` (26 voci) e `window.CRM_ANAG` (9); eventi `crm-stato` e `crm-pronto`; le chiavi `crm_azioni`, `crm_anag`, `crm_area`, `crm_az2`, `crm_forzature`, `crm_chiusure` con i campi `az` e `pr`, `crm_split_v1`, `crm_azdata_v1…v7`; stato «Attivati»; modello gestita / collegamenti (`lega`); tendina «Stato del deal»; scheda deal con occhio / matita / Salva; livelli delle finestre; sfondo inerte; `datAuto`; l'esecutore delle prove.

### `AZIONI.md`
In testa c'è una sezione «STATO ATTUALE (26/11, pomeriggio)» che si dichiara fonte di verità: non lo è più. Il resto è cronaca, utile come storia delle decisioni.
- **Regge:** catalogo dei 14 tipi più il tipo di sistema (15 in tutto, identico a `TIPI` nel codice); direzione come attributo; azioni solo sui deal; data obbligatoria e retroattività; contatto a quattro schede; nuovo contatto / nuova azienda al volo; forzature come azione di sistema `forz`; deal fermi (14 giorni, 22 deal); Settimana a fasce 7–23; gestita = collegamento `lega`; barra comune e filtri a caselle combinabili; trascinamento tra «Da gestire» e «Gestite»; sezione Azioni unica.
- **Superato:** sezione A (tre colonne Da fare · In attesa · Fatta; interruttore «Fatta»; «Da riprendere / Ripresa»); sezione B «data di adesso o passata → Fatta» (oggi una nuova azione nasce sempre DA FARE); sezione C «schema base Prospect, In corso, Vinto, Perso» (oggi con «Attivati» al secondo posto); sezione D «Azioni 2», «Solo task list»; F.4 «34 azioni fatte senza data in Senza data» (oggi hanno la data di creazione del deal e il badge «DATA PRESUNTA»); «Cambio di rotta», badge «Automatica» (oggi «Variazione manuale»); campi `chiusa`, `chiusaDa`, `esito`, `ripresa` (tolti con la migrazione v6); «Storico azioni precedenti» (oggi «Lista azioni associate»); «Gestisci deal» con tre pulsanti Vinta / Persa / Standby (oggi tendina Aperto / Standby / Vinto / Perso); «il clic sul badge non fa nulla / da gestire» (chiuso alla voce 12).
- **Manca:** tutto il 28/11: nuova azione sempre DA FARE con l'avviso «Sì, è già COMPLETATA / No, segna DA FARE»; scadenza a giorni («DA FARE oggi», in ritardo dal giorno dopo); programmata = già gestita (colonna «Gestite», in fondo all'Agenda); niente deal senza azioni in Agenda; `datAuto`; preselezione «Attivati»; sfondo inerte e avviso di modifiche non salvate; diciture DA FARE / COMPLETATA; migrazioni v5, v6, v7.

### `MODIFICHE_25-26_NOV.md` (cronologia)
- **Regge:** come cronaca, fino al 28/11 pomeriggio. Il titolo («25 e 26 novembre») non copre più il contenuto, che arriva al 28.
- **Superato (dentro la cronaca, da segnare):** tessera «Nessuna azione» (tolta la sera del 28); «Stato: 23 OK, 19 BASE, 2 ERRORE» (oggi 45 su 45 OK); «liste azioni dalla meno recente alla più recente» (poi invertite: ordine discendente); «Aperta / Vinta / Persa» e «Cambio di rotta».
- **Manca:** le ultime decisioni del 28/11 sera: DA FARE / COMPLETATA ovunque (Y), «Variazione manuale» (AJ), `datAuto` e «DATA PRESUNTA» (AI), tendina al maschile (AK), intestazione colorata della scheda deal (Z), tre pulsanti vista su una riga (AD), tessere «Nessuna azione» tolte (P), 45 prove con controlli veri (S).

### `LEGGIMI.md` (registro cronologico, versione 20/11)
- **Regge:** come storia fino al 23/11.
- **Superato:** la tabella «Cosa c'è» (quattro viste, manca `anag.js`, `azioni.js`, i documenti nuovi); «Un deal con più etichette compare in più pipeline»; scorciatoie; Calendario; «Deal sospeso» con interruttore nella scheda; «Azioni (v1) icona a fulmine».
- **Manca:** le sezioni dal 25/11 al 28/11 (oggi stanno solo in `MODIFICHE_25-26_NOV.md`) e il rimando ai documenti nuovi.

### `SCHEMA.md` (bozza 2 del 23/11, con aggiunte del 25–26/11)
- **Regge:** principi (un deal una pipeline, pipeline come ambiente, «Non assegnati» speciale, chiusure con motivo e cifra, codici, storico); tabelle di persone, pipeline, deal, contatti, aziende, import/export; i numeri del §2 (controllati: 384 deal in una pipeline, 4 in due, 1 in quattro; conteggi per pipeline esatti).
- **Superato:** §3.5 `azione` (bozza del 23/11, con `deal_id` facoltativo e stati aperta / fatta / annullata); nella bozza del 25/11: `esito`, `azione_origine_id`, `ripresa`, `chiusa`, `chiusa_da` (nel programma lo stato si legge solo dai collegamenti); «Cambio di rotta»; domanda aperta 3 «azioni senza deal» (decisa: sempre su un deal); `deal.scadenza` come campo (oggi è la prossima azione da fare).
- **Manca:** tabella dei collegamenti tra azioni (`lega`), `data_presunta`, stato «Attivati» obbligatorio, `stato_prima_chiusura` (campo `pr`), azione collegata alla chiusura (campo `az`), campi calcolati (gestita, manca follow-up, attende risposta, in ritardo, programmata, fermo), registro delle forzature.

### `CAMPI_CONTATTI_AZIENDE.md` (bozza 2 del 23/11)
- **Regge:** quasi tutto; 351 aziende e 357 contatti verificati; i campi realizzati corrispondono a `vuotaAz` e `vuotaCt` in `anag.js`.
- **Superato:** «tipo (cliente, prospect, ente, partner…)» da decidere: deciso il 24/11 (Cliente, Prospect, Fornitore, Partner, Istituzione); domanda 1 sul ruolo: decisa (sta sul legame).
- **Manca:** una colonna «realizzato / non realizzato» campo per campo.

### `QUESTIONI_APERTE.md` (aggiornato al 20/11, con aggiunte fino al 26/11)
- **Regge:** codici univoci, ordine di lavoro 4–5 e 8–10, log di audit, fusi orari.
- **Superato:** pipeline generica e «deal in più pipeline» (decisi il 20 e 23/11); punti 2, 3, 6, 7 dell'ordine di lavoro (fatti); le note del 26/11 su «Ripresa», valori predefiniti e azioni in entrata «in discussione» (decise e realizzate il 27–28/11); «da ricordare a Paolo: distribuzione dei comandi» (confluita nella voce 21); punto 10 «`CLAUDE.md` come router» (lo si scrive ora).
- **Manca:** le questioni aperte di oggi: default di vista dell'area Azioni (vedi §3), non assegnati (T), filtri uniformi (AF), Vivaio (AL), residui nel codice (§4).

### `COLTIVAZIONE.md` (23/11)
- **Regge:** tutto, come appunti rimandati. Unica nota: la voce AL «sezione Vivaio» della lista lavori potrebbe essere lo stesso tema (da chiederti).

### `NOTE_PASSAGGIO_PYTHON.md` (20/11)
- **Regge:** tutte le venti avvertenze e gli adattamenti per il CRM.
- **Manca:** l'elenco preciso di ciò che oggi sta nel browser e va esportato prima del passaggio (27 chiavi `crm_…` più `tema`), e il capitolo Supabase (documento nuovo).

### `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` (28/11 sera)
- **Regge:** quasi tutto.
- **Da correggere:** (a) «divisore Adesso tra future e passate» è messo sotto «Agenda», ma nel codice sta solo nella «Lista azioni associate» del pannello azione; in Agenda le programmate stanno in fondo, dopo «Senza data», senza divisore; (b) «ordine discendente» in Agenda vale per oggi e i giorni passati, le programmate sono in ordine crescente; (c) il percorso `$HOME/mnt/Citiculture ROOT - CITICULTURE/…` vale solo se è collegata la radice: con la sola cartella CRM collegata è `$HOME/mnt/CRM`; (d) gli esiti delle prove sono cinque, c'è anche «SENZA ESITO»; (e) l'ambiente delle prove non sopravvive tra una sessione e l'altra (vedi §5).

## 3. Contraddizione tra decisione e codice (decidi tu)

**Vista di apertura dell'area Azioni.** Decisione del 28/11: la sezione si apre sempre in Agenda, su «Oggi». Nel codice (`azioni.js`, righe 654–655): la prima volta si apre su **Mese**; poi ricorda l'ultima vista usata (`crm_az2`). La prova `azioni2` controlla proprio che la vista resti ricordata dopo il ricaricamento. Quello che c'è: quando si è in Agenda, si apre su «Oggi».

## 4. Residui nel codice (non toccati, solo segnalati)

Nessuno dà errori o cambia il comportamento; sono pezzi rimasti dopo le ultime modifiche.
1. `crm.js` righe 670–723: gestione del vecchio interruttore Standby della scheda (`#sospSw`, `#sospT`, `#sospBox`, `#sospConf`, `togliSosp`, `bozzaSosp`, `richiediMotivo`). La scheda non crea più quegli elementi (tolti il 28/11), quindi quei pezzi non scattano mai. Nello stesso tratto c'è anche codice vivo, da non toccare: `segnaSosp`, la barra `#schBar`, `dlg.tryClose`.
2. `azioni.js`: tessere «Nessuna azione» tolte ma restano `virtuali()` (restituisce sempre un elenco vuoto), i rami `a.virt` e gli id `V-…` (righe 92, 221, 284–292, 645, 667–670, 821).
3. `azioni.js`: `riprendere()` restituisce sempre testo vuoto ed è ancora esposta in `CRM_AZ`; `PN.rimanda` e l'azione `rimanda` (il pulsante non esiste più); etichetta «Forzatura» per `deriv === "forza"` (convertite dalla migrazione v3); confronti con `fase === "annullata"` (valore che `fase()` non restituisce mai); `non_fatta`. Inoltre `eLab` e le etichette «Richiesta accettata / rifiutata» (`deriv` `acc` / `rif`, che nessuno crea più), la costante `MAXC`, i campi `autore` e `durata` mai compilati.
4. Commenti non aggiornati: `azioni.js` righe 1–3 («alla scadenza chiede conferma fatta / non fatta / rimandata»), 125 («Non mostrare più»), 159 e 169 («Aperta / Vinta / Persa»), 234 e 246 («Da fare/Fatta»), 744 («tre colonne»); `crm.js` riga 1 («vista elenco e pipeline, v2») e 1426 («solo letture»: `CRM_API` oggi ha anche scritture); `crm.css` righe 453 («Azioni 2 (prova)») e 552 («Cambio di rotta»).
5. `CRM.html`: il `<div class="side-foot">` del tema non è chiuso prima di `</aside>` (il browser lo chiude da solo).
6. Il suggerimento sul titolo dice «389 deal» mentre l'app ne mostra 396 (le 7 copie).

## 5. Ambiente delle prove (verificato stanotte)

Playwright e Chromium non erano installati in questa sessione: li ho reinstallati (`pip install --user playwright`, poi `playwright install chromium`). La cartella predefinita dei browser (`~/.cache`) viene svuotata tra una chiamata e l'altra: serve `PLAYWRIGHT_BROWSERS_PATH` su una cartella stabile. `/tmp/xd` (libXdamage) c'era ancora. Prova di controllo `temi`: OK. La procedura completa è in `GUIDA_PROVE.md` §2.

Lancio completo a fine lavoro: tutti i controlli delle 45 prove tornano; tre prove hanno un difetto loro (scrivono un'immagine in un percorso fisso di `/tmp`) e due sono risultate rosse sotto carico e verdi da sole. Dettaglio in `GUIDA_PROVE.md` §9.

## 6. Come si è proceduto (fasi 2, 3 e 4)

- **Fase 2.** I dieci documenti sono stati aggiornati. Il superato è segnato dentro i documenti (testo barrato, oppure riquadro o parentesi «Superato il …»), niente cancellazioni; le copie di prima restano in `strumenti/doc_prima_29-11/`.
  - `GUIDA_CRM.md`: riportata allo stato del codice sezione per sezione; sezioni rinumerate (15b, 15c, 16, 17, 18, 19); la vecchia sezione sulle azioni resta in 17.9, segnata.
  - `AZIONI.md`: in testa un riassunto dello stato al 28/11 e la tabella delle parole cambiate; sotto, la storia com'era.
  - `MODIFICHE_25-26_NOV.md`: titolo corretto, aggiunte le voci del 28/11 sera e del 29/11.
  - `LEGGIMI.md`, `QUESTIONI_APERTE.md`, `SCHEMA.md`, `CAMPI_CONTATTI_AZIENDE.md`, `COLTIVAZIONE.md`, `NOTE_PASSAGGIO_PYTHON.md`: note datate e segni sul superato; `SCHEMA.md` solo con aggiunte.
  - `LISTA_LAVORI_CRM.md`: corrette le incoerenze; aggiunte le voci AM, AN, AO.
- **Fase 3.** Documenti nuovi: `CLAUDE.md` (router), `ARCHITETTURA.md`, `MODELLO_E_REGOLE.md`, `GUIDA_PROVE.md`, `PASSAGGIO_PYTHON_SUPABASE.md`.
- **Fase 4.** Controllo automatico dei rimandi (file e sezioni citati esistono; i nomi di funzioni, chiavi ed elementi citati nei documenti nuovi compaiono nel codice), rilettura, lancio delle 45 prove (`GUIDA_PROVE.md` §9), copia completa in `strumenti/archivio/2026-11-29/`.
