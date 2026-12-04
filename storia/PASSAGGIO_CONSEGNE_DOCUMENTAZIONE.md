# CRM Citiculture — passaggio di consegne per il lavoro di documentazione

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Il lavoro descritto è concluso il 29/11 (vedi `INVENTARIO_DOCUMENTAZIONE.md`, anch'esso in `storia/`).
Scritto il 28/11/2026 sera. Da leggere per primo, in una sessione nuova (modello consigliato: Opus 5.5).

## 1. Il lavoro
Aggiornare TUTTA la documentazione esistente del CRM e produrre quella nuova, in modo che chiunque (persona o Claude) possa lavorare sul progetto con tutte le informazioni necessarie: contesto completo, serio, integro, preciso. Paolo vuole precisione: ogni affermazione dei documenti va verificata sul codice vero, non sul ricordo.

## 2. Dove sta tutto
Cartella: `Citiculture ROOT - CITICULTURE/99. SVILUPPO/99 APPLICATIVI/CRM` (nella cartella collegata; da `device_bash`: `$HOME/mnt/Citiculture ROOT - CITICULTURE/99. SVILUPPO/99 APPLICATIVI/CRM`).
- Applicazione: `CRM.html`, `crm.js` (~1450 righe), `azioni.js` (~970), `anag.js` (~360), `crm.css` (~940), `crm_dati.js` (dati importati), `stile/stile-paolo.js` e `.css` (icone, componenti, temi).
- Documenti esistenti (10): `LEGGIMI.md` (registro cronologico), `GUIDA_CRM.md` (guida: architettura, regole, errori, come ricostruire), `AZIONI.md` (area Azioni), `MODIFICHE_25-26_NOV.md` (cronologia delle modifiche), `SCHEMA.md`, `CAMPI_CONTATTI_AZIENDE.md`, `COLTIVAZIONE.md`, `QUESTIONI_APERTE.md`, `NOTE_PASSAGGIO_PYTHON.md`, `LISTA_LAVORI_CRM.md` (lista lavori, fonte dello stato).
- Non esiste un `CLAUDE.md` in nessuna cartella (né radice, né 99. SVILUPPO, né CRM): da creare come router (vedi fase 3).
- Prove: `strumenti/esegui_prove.py` + `strumenti/verifica_crm_*.py` (45 prove). Backup del codice: `strumenti/*.bak` (234 file), obsoleti in `strumenti/obsoleti/`.

## 3. Regole di lavoro di Paolo
- Italiano, conciso, diretto. Fa ciò che gli viene chiesto senza chiedere opinioni.
- «rispondi non agire» / «fermo» = nessuna modifica. «segna» = solo scrivere nella lista, non fare.
- Mai impostare sveglie, allarmi o promemoria senza richiesta.
- Le liste: voci fatte barrate con ~~…~~; se richiesto, le barrate in cima.
- Rispondere a ogni parte di ogni messaggio.
- Ambiente: i processi in background muoiono a fine chiamata; le prove si lanciano in primo piano, al massimo 4 insieme (con 8 insieme compaiono falsi rossi). `pkill -f esegui_prove` uccide la shell: non usarlo.

## 4. Come si lanciano le prove
```
cd "<cartella CRM>"; export LD_LIBRARY_PATH=/tmp/xd/usr/lib/x86_64-linux-gnu
python3 strumenti/esegui_prove.py "$PWD" [nome ...]      # senza nomi: tutte
```
Esiti: OK / BASE (solo «nessun errore»: non più usato, tutte e 45 hanno controlli veri dal 28/11) / FALLITA / ERRORE. Controlli dentro `strumenti/esegui_prove.py` (dizionario `ATTESI`) e nelle prove che stampano «FALLITI: []». Elenco nomi: `ls strumenti | sed 's/verifica_crm_//'`. Stato al 28/11 sera: 45 su 45 OK.

## 5. Stato del programma da riportare nei documenti (decisioni 28/11, tutte già nel codice)
Moduli: IIFE ES5; globali `window.CRM_API` (crm.js) e `window.CRM_AZ` (azioni.js). Dati in localStorage (in futuro Python + Supabase).
- **Diciture:** stato azione «DA FARE» / «COMPLETATA» ovunque (pulsanti, interruttori, badge, avvisi). Restano «Da gestire» / «Gestite» come colonne dell'Agenda.
- **Stato del deal:** tendina «Stato del deal» con voci fisse **Aperto / Standby / Vinto / Perso** (colori azzurro, viola, verde, rosso), nel pannello azione (in alto) e fissa in fondo alla scheda deal. «Aperto» riapre un deal chiuso allo stato precedente la chiusura (o al primo stato aperto), chiedendo il motivo; da standby toglie lo standby. Standby, chiusure e riaperture chiedono un motivo.
- **«Variazione manuale»** (ex «Cambio di rotta»): azione di sistema automatica (tipo `forz`, non modificabile) che registra nello storico ogni cambio di stato forzato, con motivo e data. Badge «Variazione manuale» con suggerimento «Cambio di stato forzato fuori dal flusso normale: motivo e data registrati».
- **Agenda:** due colonne «Da gestire» e «Gestite», divise per giorno, ordine discendente; divisore «Adesso» tra future e passate. **Un deal senza azioni NON compare in Agenda** (decisione 28/11: a regime è un Prospect; niente tessere «Nessuna azione»; i dati dei deal non si toccano; 337 dei 396 deal importati non hanno azioni).
- **Azioni senza data:** non devono esistere. Le azioni importate senza data prendono la data di creazione del deal (campo `datAuto`), con badge «DATA PRESUNTA» e avviso nel modulo; salvando la data si conferma.
- **Pannello azione e scheda deal:** il pannello azione (`#azP`) ha l'intestazione colorata; ora anche la scheda deal (`#sch`) ha l'angolo colorato con icona «DEAL» + nome. Occhio/matita: in modifica compare anche il floppy (Salva), assente in sola visualizzazione. Storico del pannello: tessere cliccabili (aprono l'azione in vista), senza matita. Storico nella scheda deal: righe con badge/controlli attivi (toggle DA FARE/COMPLETATA, esito, matita) e clic che apre l'azione. Avviso di modifiche non salvate copre anche le relazioni.
- **Selettore di vista** (Elenco / Pipeline / Bacheca): tre pulsanti su una riga. Bacheca: «Colonne per» offre di nuovo Pipeline.
- **Stati di pipeline:** secondo stato obbligatorio «Attivati» dopo «Prospect» (rinominabile, non eliminabile né spostabile).
- Un deal sta in una sola pipeline (copiabile); relazioni molti-a-molti con contatti e aziende.

## 6. Fasi del lavoro
1. **Inventario e verità.** Per ogni documento: cosa dice, cosa è superato, cosa manca, verificato sul codice (grep di diciture, regole, nomi). `LEGGIMI.md` è cronologico (vale la sezione più recente); `GUIDA_CRM.md` è lo stato attuale. Vecchie diciture ancora nelle guide: «Da fare»/«Fatta»/«Fatte», «Cambio di rotta», «Aperta/Vinta/Persa», «Azioni 2», tessere «Nessuna azione», interruttore Standby nella scheda, tre/quattro pulsanti vista su due righe.
2. **Aggiornamento** dei 10 documenti esistenti. Non cancellare la storia: segnare ciò che è superato.
3. **Documentazione nuova:** `CLAUDE.md` nella radice del CRM come router (cosa leggere per ogni lavoro, cosa non fare, dove sta lo stato dei lavori); architettura (file, moduli, API pubbliche `CRM_API`/`CRM_AZ`, eventi come `crm-stato`, localStorage e chiavi, migrazioni `crm_azdata_vN`); modello dati e regole di business (stati, pipeline, azioni, follow-up, gestita/manca/senza seguito, standby, forzature); guida alle prove; capitolo di passaggio a Python + Supabase (modello dati, campi calcolati come «gestita», migrazione dal browser, audit log, utenti e fusi orari). Voce 21 della lista lavori = «Produzione di documentazione, punto unico».
4. **Verifica a freddo:** rileggere tutto come un nuovo arrivato; controllare i riferimenti incrociati e che ogni comando/nome citato esista davvero nel codice; lanciare le 45 prove per essere certi che i documenti descrivano un programma funzionante.

## 7. Lavoro aperto (da `LISTA_LAVORI_CRM.md`, fonte di verità dello stato)
11 Utenti (fusi orari, registro di chi ha fatto cosa); 15 grande punto estetico; 21 documentazione (questo lavoro); 25 navigazione fissa; S prove (restano da decidere le 3 obsolete in `strumenti/obsoleti/` e la vecchia `strumenti/verifica_crm.py`); T deal «Non assegnati» (344 su 396, importati senza pipeline); AF gestione filtri uniforme tra le viste; AL sezione Vivaio (da discutere). Non toccare il codice durante la documentazione salvo errori trovati: segnalare e chiedere.

## 8. Esito del lavoro (aggiunto il 29/11/2026)
Le quattro fasi sono state svolte nella sessione del 28–29/11. Risultato: `INVENTARIO_DOCUMENTAZIONE.md` (fase 1), i dieci documenti aggiornati (fase 2), `CLAUDE.md`, `ARCHITETTURA.md`, `MODELLO_E_REGOLE.md`, `GUIDA_PROVE.md`, `PASSAGGIO_PYTHON_SUPABASE.md` (fase 3), rilettura e prove (fase 4, esito in `GUIDA_PROVE.md` §9). Da qui in poi si parte da `CLAUDE.md`, non più da questo file.

Correzioni a questo passaggio di consegne, emerse dal confronto con il codice:
1. §5, Agenda: il divisore «Adesso» sta nella «Lista azioni associate» del pannello azione, non in Agenda. In Agenda l'ordine è: oggi e i giorni passati dal più recente, poi «Senza data», in fondo le programmate dalla più vicina.
2. §2 e §4: il percorso `$HOME/mnt/Citiculture ROOT - CITICULTURE/…` vale se è collegata la radice; con la sola cartella CRM collegata è `$HOME/mnt/CRM`.
3. §4: gli esiti dell'esecutore sono cinque, c'è anche «SENZA ESITO». E l'ambiente delle prove (Playwright, Chromium) va reinstallato a ogni sessione, con `PLAYWRIGHT_BROWSERS_PATH` su una cartella stabile.
4. §2: gli oggetti pubblici sono tre, c'è anche `window.CRM_ANAG` (`anag.js`); gli eventi sono `crm-stato` e `crm-pronto`.
5. §5: «DA FARE / COMPLETATA» sono le parole a video; nel codice il valore salvato resta `pianificata` / `fatta`.
6. Non detto nel passaggio: l'area Azioni la prima volta si apre su Mese e poi ricorda l'ultima vista, mentre la decisione del 28/11 diceva «sempre Agenda» (lista lavori, voce AM).
