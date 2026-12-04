# CRM Citiculture — passaggio a Python + Supabase

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Superato il 30/11: la frase «nulla di ciò che è descritto qui è costruito» non vale più. Il database Supabase esiste ed è in uso (migrazioni `001`–`016`), ma **senza Python**: il 30/11 si è scelto che la pagina parli direttamente con Supabase, quindi §3–§4 (Flask, `store.py`) non sono mai stati costruiti. Com'è fatto oggi: `VERSIONE_ONLINE.md`, `ARCHITETTURA.md` §15, `SCHEMA.md`. Il nome di questo file è citato da `utenti.js` e da alcune migrazioni: per questo al vecchio posto resta un file breve.

Scritto il 29/11/2026. È il capitolo di progetto previsto dalla voce 21 della lista lavori: **nulla di ciò che è descritto qui è costruito**. Oggi il CRM è una pagina statica e tutti i dati dell'utente stanno nel browser (`ARCHITETTURA.md` §10).
Ogni paragrafo dice se riporta una **decisione di Paolo** (con la data), un **fatto verificato sul codice** o una **proposta** ancora da approvare. Prima di costruire qualsiasi cosa in Python va riletto `NOTE_PASSAGGIO_PYTHON.md` (le venti avvertenze di Paolo).

## 1. Perché

- Il CRM deve sostituire Mokapen e fare tutto (decisione del 20/11).
- Deve poter essere usato **in contemporanea da due persone su due computer**, sugli stessi dati (20/11). Oggi è impossibile: ogni browser ha i suoi dati.
- Servono utenti veri, per i fusi orari e per sapere chi ha fatto cosa (26/11; lista lavori, voce 11).
- Aziende e contatti hanno solo i nomi: servono importazioni ripetibili (Mokapen, file di Caterina, LinkedIn).

## 2. Decisioni già prese

| Data | Decisione |
|---|---|
| 20/11 | Database **Postgres su Supabase**, regione UE. Piano gratuito: per ora niente acquisti di servizi o server. |
| 20/11 | Ognuno (Paolo e un collega) ha un'icona che avvia un **programma Python salvato su OneDrive**, aggiornato una volta per tutti, che legge e scrive direttamente su Supabase. Va bene che serva internet. |
| 20/11 | Per ora una **chiave condivisa**; i login veri più avanti, con un super amministratore (Paolo). |
| 20/11 | Il progetto Supabase del CRM è stato creato da Paolo (Francoforte), collegamento previsto tramite «Session pooler». La stringa con la password sta in un file locale **fuori da OneDrive**, mai in chat né nella pagina. |
| 20/11 | I file del CRM stanno su OneDrive; un eventuale database locale vivo no (`NOTE_PASSAGGIO_PYTHON.md`). |
| 20/11 | Python 3.14 è già installato sul PC di Paolo; il contenitore finale dell'app (finestra) lo sceglie Paolo. |
| 23/11 | Un deal sta in una sola pipeline; tabelle con colonne vere e tabelle di collegamento, non blocchi JSON (`SCHEMA.md`). |
| 25/11 | Prima di andare online andavano definite azioni e automazioni: fatto tra il 25 e il 28/11. |
| 26/11 | Requisito, ancora da discutere nei dettagli: ogni scrittura deve registrare quale utente l'ha fatta; il registro non è visibile a tutti. |
| 27/11 | Tutto il passaggio diventa un capitolo della documentazione generale (questo documento). |
| 29/11 | **Indicazione**, da confermare nei dettagli: il CRM dovrà funzionare sul web, usato da un browser, ed eventualmente anche attraverso un client desktop. Cambia l'ordine rispetto allo schema del 20/11 (prima il programma locale): note e alternative in `DOCUMENTO_GENERALE_CRM.md` §9. |

| 29/11 sera | **Deciso da Paolo**: database **multiutente su Supabase** con **programma Python locale** (client sul computer di ognuno, uso dal browser), cioè lo schema del 20/11. Prima si realizzano gli **utenti** nella versione di oggi (offline, nel browser, con la stessa forma dei dati che avranno online), poi si aggancia Supabase. Esclusa la strada «database su OneDrive» (file condiviso da sincronizzare: rischio di copie in conflitto). Il progetto Supabase del 20/11 è da verificare (se esiste ancora, è vuoto). Neon resta un'alternativa equivalente (stesso Postgres). |

| 29/11 sera | **Collegamento provato: OK.** Progetto `kfkmxzrkbyrkcdairmiv` (Francoforte, Postgres 17), «Session pooler» porta 5432, database vuoto. Stringa con la password in `%LOCALAPPDATA%\CRM Citiculture\dati\connessione.txt` (fuori da OneDrive, mai in chat). Certificato di Supabase `prod-ca-2021.crt` (Project Settings › Database › SSL Configuration), con verifica attiva. Gli script li lancia Paolo con doppio clic (`strumenti/supabase/*.bat`) e scrivono l'esito in un file di testo senza password: Claude non usa la password. Chiave pubblica (publishable) ricevuta, servirà per i login. |

Da valutare, non deciso: Neon come alternativa a Supabase; se serve un passaggio intermedio con un database locale.

## 3. Cosa cambia

| Oggi | Dopo |
|---|---|
| Pagina aperta da `file://` | Pagina servita dal programma Python locale (`http://127.0.0.1:<porta>`) |
| Dati fissi in `crm_dati.js` più 27 chiavi nel browser | Tabelle in Postgres |
| Stato dell'interfaccia (vista, filtri, tema, menu) nel browser | Può restare nel browser all'inizio; poi impostazioni per utente |
| Un utente, nessun login | Più utenti; prima chiave condivisa e scelta dell'utente all'avvio, poi login |
| «Annulla» con la fotografia dello stato in memoria | «Annulla» come operazione inversa registrata |
| Nessuna traccia di chi ha fatto cosa | Registro delle scritture |
| Orologio del computer | Orari assoluti e fuso per utente |
| Sistemazioni dei dati nel browser (`crm_azdata_v1…v7`) | Migrazioni numerate del database |
| 45 prove su `file://` con browser vuoto | Prove da adattare (§11) |

## 4. Architettura (proposta, coerente con lo schema del 20/11)

```
pagina (CRM.html, crm.js, anag.js, azioni.js)   →   programma Python locale   →   Postgres su Supabase
        disegna                                       decide e controlla              ricorda
```

- **La pagina** resta quella di oggi. Cambia un punto solo: al posto di leggere e scrivere `localStorage`, le funzioni di lettura e scrittura chiamano il programma. Nel codice di oggi quei punti sono pochi e riconoscibili: in `crm.js` le funzioni `salva…` e i blocchi `JSON.parse(localStorage.getItem(…))` in testa a ogni sezione; in `azioni.js` `tutte`, `mod`, `aggiungi`, `salva`; in `anag.js` `salva`, `sync`.
- **Il programma Python** (come nel Calendario unificato: Flask, solo su `127.0.0.1`, una porta fissa diversa dalla 5057) serve la pagina e offre poche chiamate. Tutto il codice che parla con il database sta in **un solo modulo** (`store.py`): è la regola 8 delle note di Paolo.
- **Le regole** (chi può passare a quale stato, quando serve un motivo, cosa crea una Revisione) oggi stanno nella pagina. Proposta: all'inizio restano lì, e il programma controlla solo i vincoli che proteggono i dati (§5.3). Spostarle tutte nel programma è un lavoro successivo.
- **Alternativa** da conoscere: la pagina che parla direttamente con Supabase, senza programma Python. È più semplice da distribuire, ma mette la chiave pubblica nella pagina (la protezione passa allora dal login e dai permessi del database) e rende più difficile il registro delle scritture. Lo schema deciso il 20/11 è quello con il programma; con l'indicazione del 29/11 (web per primo) questa alternativa torna in gioco: confronto in `DOCUMENTO_GENERALE_CRM.md` §9.4.

## 5. Modello dei dati di destinazione

Base: `SCHEMA.md` (bozza 2 del 23/11), che resta valida per persone, pipeline, deal, contatti, aziende, import, codici. Qui sotto **solo ciò che va aggiunto o corretto** perché il programma nel frattempo è cambiato. È una proposta.

### 5.1 Corrispondenza tra i dati di oggi e le tabelle

| Oggi | Tabella e colonne |
|---|---|
| `crm_dati.js` → `deals[]` | `deal` (una riga per deal), `deal_azienda`, `deal_contatto`, `deal_collaboratore`, `deal_etichetta` |
| `crm_nuovi` | altre righe di `deal`; `copia_di` → `copia_di_deal_id` |
| `crm_campi` | si applica ai deal prima di scriverli (non diventa una tabella); dal 29/11 `fine` → **`deal.scadenza`** (data), `obiettivo` → **`deal.obiettivo_eur`** |
| `crm_spostamenti` | `deal.stato_id` |
| `crm_quando` | `deal.stato_dal` |
| `crm_sosp` | `deal.standby` (bool), `deal.standby_motivo` |
| `crm_chiusure` `{m, i, q, az, pr}` | `deal.chiusura_motivo`, `chiusura_importo`, `chiusa_il`, **`chiusura_azione_id`**, **`stato_prima_chiusura_id`** |
| `crm_ordine` | `deal.posizione` |
| `crm_pipe` | `pipeline`, `pipeline_stato` (dal 29/11 con **`durata_max_giorni`**, nulla = spenta), `pipeline_categoria` |
| campo `att` delle azioni (29/11) | **`azione.attesa_max_giorni`** (nulla = spenta; nel browser 999) |
| `crm_anag` | `azienda`, `contatto`, `azienda_contatto`, `recapito`, `valutazione`, `rapporto_social`, `consenso` |
| note importate (`deals[].azioni`) più `crm_azioni` | `azione`, `azione_contatto`, **`azione_collegamento`** |
| `crm_forzature` | non serve: le Revisioni sono già righe di `azione`; il registro generale è `registro` (§7) |
| `crm_vista`, `crm_gruppi`, `crm_ordcol`, `crm_az2`, `crm_progresso`, `crm_menu`, `crm_amb`, `crm_area`, `tema` | `impostazione_utente` (più avanti; all'inizio possono restare nel browser) |
| `crm_eliminati` `[{id, q}]` (29/11) | **proposta**: `deal.eliminato_il` (eliminazione «morbida»: la riga resta, le viste la escludono), coerente con il **cestino** e il **log delle eliminazioni** che Paolo vuole (29/11, lista lavori AQ); il log va nel `registro` (§7) |
| `crm_split_v1`, `crm_azdata_v1…v7` | non si portano: sono segni di sistemazioni già applicate ai dati |

### 5.2 Tabelle da aggiungere o correggere rispetto a `SCHEMA.md`

- **`pipeline_stato`**: aggiungere `ruolo` (`prospect` | `attivati` | `win` | `fail` | vuoto). Vincoli: per ogni pipeline esattamente un `prospect` (primo, aperto), un `attivati` (secondo, aperto), un `win` (tipo vinto), un `fail` (tipo perso). Con il `ruolo` il tipo sta sulla riga dello stato, e cade il limite di oggi «stesso nome, stesso tipo in tutte le pipeline».
- **`deal`**: aggiungere `stato_prima_chiusura_id` e `chiusura_azione_id`; rinominare `sospeso…` in `standby…`; togliere `scadenza` (si calcola, §6).
- **`azione`** (sostituisce le bozze del 23 e del 25/11 in `SCHEMA.md`):
  `id`, `codice`, `tipo` (uno dei 15 codici di `MODELLO_E_REGOLE.md` §7.1), `direzione` (`uscita` | `entrata` | vuota), `quando` (data e ora assolute), `solo_data` (bool: oggi è l'ora 00:00), `deal_id` (**obbligatorio**), `assegnata_a`, `autore`, `oggetto`, `modalita`, `descrizione`, `stato` (`da_fare` | `completata`), `completata_il`, `prevista_il` (la data di prima, se è stata completata in un altro giorno), `retroattiva` (bool), `registrata_retro_il`, `data_presunta` (bool), `derivazione` (`risposta` | `fail` | `nota_fail` | vuota), `origine` (`manuale` | `importata` | `sistema`), `eliminata` (bool), `eliminata_il`, e per le Revisioni `casistica`, `da`, `a`.
  Non esistono più: `esito`, `azione_origine_id`, `ripresa`, `chiusa`, `chiusa_da` (tolti dal programma il 27/11).
- **`azione_collegamento`** (nuova): `azione_id`, `gestisce_azione_id`. È il campo `lega` di oggi: una riga per ogni azione precedente gestita. Da qui si calcolano «gestita», «manca follow-up», «attende risposta», l'esito.
- **`azione_contatto`** (nuova): `azione_id`, `contatto_id`. Oggi un'azione può avere più contatti (`ct[]`).
- **`contatto` e `azienda`**: serve un id vero. Oggi la chiave è il nome com'è scritto nei deal: alla migrazione ogni nome diventa una riga, e i nomi nei deal diventano righe di `deal_contatto` e `deal_azienda`.

### 5.3 Vincoli che il database deve garantire

1. Un deal ha esattamente una pipeline e uno stato di quella pipeline.
2. Stato di tipo vinto o perso → motivo di chiusura presente (e importo per il vinto, anche 0).
3. Standby → motivo presente; solo su deal aperti.
4. Un'azione ha sempre un deal e una data.
5. Un'azione in entrata è sempre completata e non ha data futura; un'azione completata non ha data futura.
6. Una Revisione non si modifica e non si elimina.
7. I due capi di un collegamento stanno sullo stesso deal.
8. Niente cancellazioni vere dall'interfaccia: `eliminata` / `eliminato_il`.

## 6. Campi calcolati

Regola del programma di oggi (`MODELLO_E_REGOLE.md` §10): ciò che si può calcolare non si salva. Vale anche dopo. **Proposta:** definirli una volta sola, come viste del database, così la pagina, i rapporti e i futuri chatbot leggono gli stessi valori.

| Campo | Definizione (oggi nel codice) |
|---|---|
| esito del deal | tipo del suo stato |
| deal attivo | aperto, pipeline non speciale, non in standby |
| scadenza del deal | la data più vicina tra le sue azioni da fare, non in entrata |
| gestita | esiste un collegamento che punta a lei, oppure è un fail |
| manca follow-up | completata, non in entrata, non di sistema, non gestita, deal attivo |
| attende risposta | in entrata, non gestita, deal attivo |
| in ritardo | da fare, non in entrata, giorno della data precedente a oggi |
| programmata | da fare, non in entrata, giorno della data successivo a oggi |
| esito di un'uscita | fail, risposta, in attesa (solo messaggi), nessuno |
| ~~deal fermo~~ (superato il 29/11) | ~~attivo, nessuna azione da fare né ricevuta in attesa, ultima attività da 14 giorni o più~~ |
| etichetta del deal (29/11) | una sola: vinto/perso · standby · scaduto (ultima azione in debito e `scadenza` superata) · fermo (ultima azione in debito e giorni nello stato oltre `durata_max_giorni`) · debito dell'ultima azione · niente; calcolata, non salvata |
| totale della valutazione | prodotto dei tre voti, solo se ci sono tutti |

Attenzione a **«oggi»**: in ritardo e programmata dipendono dal giorno, e il giorno dipende dal fuso di chi guarda (§8). Una vista del database deve ricevere il fuso, oppure il confronto con «oggi» si fa nel programma.

## 7. Migrazione dei dati dal browser

È il punto più delicato (avvertenza 6 di Paolo): **i dati salvati appartengono all'indirizzo da cui la pagina è aperta**. Quando la pagina sarà servita da `http://127.0.0.1`, non vedrà più nulla di ciò che è stato salvato aprendola come file. E i dati stanno in **un** browser di **un** computer.

Fatto verificato: oggi il programma **non ha** una funzione di esportazione. Va costruita prima di tutto il resto.

Passi proposti:
1. **Sapere dove sono i dati veri.** Su quale computer e con quale browser Paolo (o altri) ha usato il CRM e ha fatto modifiche da tenere. Se nessuno ha ancora dati da tenere, la migrazione parte dai soli dati importati ed è molto più semplice. È una domanda per Paolo.
2. **Esportare.** Un comando nella pagina di oggi che scrive in un file tutte le chiavi `crm_…` e `tema` così come sono. Va usato aprendo la pagina **nello stesso modo di sempre** (stesso percorso, stesso browser).
3. **Copia di sicurezza** del file esportato e di `crm_dati.js`, con la data.
4. **Importare** con uno script Python che rifà ciò che fa la pagina all'avvio: parte dai deal di `crm_dati.js`, sovrappone le modifiche, applica le regole di lettura (`st`, `applicaCampi`, `tutte`), e scrive le tabelle del §5. Le azioni importate senza data prendono la data di creazione del deal con `data_presunta` vera.
5. **Controllare i conti** prima di cancellare qualsiasi cosa. Su un browser senza modifiche i numeri attesi sono quelli di `INVENTARIO_DOCUMENTAZIONE.md` §1: 396 deal (344 non assegnati, 334 aperti, 61 persi, 1 vinto), 7 pipeline, 159 azioni (120 completate, 39 da fare, 45 con data presunta), 98 collegamenti, 351 aziende, 357 contatti. Con dati veri i numeri saranno diversi: vanno confrontati con quelli che la pagina mostra prima dell'esportazione.
6. **Orari**: oggi sono testi `aaaa-mm-gg hh:mm` nell'ora del computer. Alla migrazione si leggono come ora di Roma.
7. I deal «Non assegnati» (344) e i contatti senza recapiti restano come sono: sono lavori a parte (lista lavori, voce T; `CAMPI_CONTATTI_AZIENDE.md`).

## 8. Utenti e fusi orari (lista lavori, voce 11)

> **29/11 sera: fatto nella versione offline** (`utenti.js`, regole in `MODELLO_E_REGOLE.md` §11): utenti con ruolo (superamministratore, amministratore, utente), scelta di chi usa il CRM, visibilità dei deal per utente, firma di azioni e deal, registro, cestino. Corrispondenze per il database: `crm_utenti` → tabella `utente` (stessi campi; `vede[]` e `nonAss` diventano una tabella `utente_visibilita` o due colonne); `crm_registro` → `registro`; `crm_cestino` → tabella `cestino`, oppure `eliminato_il` / `eliminato_da` / `motivo_eliminazione` sulle righe (§5.1); la funzione `vede()` → regola di sicurezza per riga (RLS) su `deal` e, di conseguenza, su `azione`. Con la chiave condivisa resta «sulla fiducia»; diventa sicura con i login veri.

- **Utenti**: i cinque di oggi (PA, LB, AC, CM, MF) diventano righe di `utente`, con ruolo (`superadmin` per Paolo) e stato attivo.
- **Chi sta usando il programma**: finché c'è la chiave condivisa, l'utente si sceglie all'avvio e il programma si fida. È comodo e non è sicuro: chiunque può scegliere un altro nome.
- **Fuso orario**: orari salvati in modo assoluto; ogni utente ha il suo fuso (di partenza Europe/Rome) e la sua fascia oraria di lavoro (decisione del 25/11).
- **Scadenze a giorni** (28/11): un'azione è «DA FARE oggi» per tutta la giornata e in ritardo dal giorno dopo. Con utenti in fusi diversi va deciso di chi è il giorno: di chi guarda o dell'assegnatario. Proposta: dell'assegnatario, perché la scadenza è sua. **Da decidere con Paolo.**
- Il campo `autore` dell'azione esiste già nel modello e oggi resta vuoto: con gli utenti si compila da solo.

## 9. Registro di chi ha fatto cosa (lista lavori, voce 11)

Requisito del 26/11: ogni azione effettiva su deal, contenuti, pipeline e azioni deve registrare quale utente l'ha fatta; il registro non è visibile a tutti.

- **Proposta**: una tabella `registro` (quando, utente, tabella, id della riga, operazione, campo, valore prima, valore dopo), **solo in aggiunta**, scritta dal database stesso a ogni modifica (non dalla pagina), leggibile solo da chi ha il permesso.
- **Limite da dire chiaro**: con la chiave condivisa il registro sa solo ciò che il programma gli dice. Diventa affidabile quando ogni persona entra con il proprio login. Fino ad allora è un registro «in buona fede».
- Le **Revisioni** restano: sono la parte del registro che l'utente vede nello storico del deal, con il motivo scritto da lui. Il registro generale è un'altra cosa e non le sostituisce.
- Lo stesso registro può alimentare l'«Annulla» e la cronologia nella scheda (`SCHEMA.md` §3.9).

## 10. Uso in contemporanea, sicurezza, copie

- **Due persone sullo stesso deal**: ogni riga ha una `versione`; il secondo salvataggio su una versione vecchia viene rifiutato e riproposto con i dati nuovi (`SCHEMA.md`, principio 7). La pagina deve anche rileggere i dati ogni tanto, o al ritorno sulla finestra.
- **Chiavi**: in un file nella cartella dei dati locale, mai nella pagina, mai su OneDrive, mai in chat.
- **Copie**: il piano gratuito non fa copie automatiche. Copia giornaliera in file con la data in una cartella di OneDrive, tenendo gli ultimi giorni (`SCHEMA.md` §3.8).
- **Errori della pagina**: `stile-paolo.js` manda già gli errori a `/api/clientlog` (`pageError`); oggi quella chiamata cade nel vuoto, con il programma Python finirà nel registro degli errori.

## 11. Le prove

Le 45 prove aprono la pagina da `file://` con un browser vuoto e contano sui dati di partenza. Dopo il passaggio servono: un database di prova con gli stessi dati di partenza, il programma avviato per la prova, e la pulizia dei dati tra una prova e l'altra. Le prove non vanno mai lanciate sui dati veri (avvertenza 17 di Paolo). È lavoro da mettere in conto.

## 12. Ordine dei lavori (proposta)

1. Rispondere alle domande del §13.
2. Esportazione dei dati dal browser (§7, passi 1–3).
3. Schema definitivo: aggiornare `SCHEMA.md` con il §5, creare le tabelle con migrazioni numerate.
4. Script di importazione e controllo dei conti, su un database di prova.
5. Programma Python con `store.py`; la pagina legge dal programma (sola lettura), confronto a video con la pagina di oggi.
6. Scritture, una parte alla volta: stati dei deal, azioni, pipeline, anagrafiche. A ogni parte, le prove relative.
7. Utenti scelti all'avvio, fuso orario, registro.
8. Uso in due, versioni, copie giornaliere.
9. Login veri.

## 13. Decisioni che spettano a Paolo

1. Ci sono già dati veri da tenere in un browser (modifiche fatte usando il CRM), e dove?
2. Supabase confermato, o si valuta prima Neon?
3. Direttamente su Supabase, o un passaggio intermedio con un database locale?
4. Le regole restano nella pagina all'inizio (proposta), o si spostano subito nel programma?
5. Di chi è il «giorno» delle scadenze con utenti in fusi diversi?
6. Chi può leggere il registro?
7. L'interfaccia per scegliere l'utente all'avvio, finché non c'è il login.
8. Il contenitore della finestra (avvertenza 19).
9. (29/11) Web per primo? E in quale forma: pagina che parla direttamente con Supabase, oppure un nostro servizio in mezzo (`DOCUMENTO_GENERALE_CRM.md` §9.4).

## 14. Dove guardare

`NOTE_PASSAGGIO_PYTHON.md` (avvertenze), `SCHEMA.md` (bozza delle tabelle), `ARCHITETTURA.md` (chiavi salvate, sistemazioni dei dati), `MODELLO_E_REGOLE.md` (regole e campi calcolati), `CAMPI_CONTATTI_AZIENDE.md` (campi delle anagrafiche), `QUESTIONI_APERTE.md` (codici univoci, fonti dei dati).
