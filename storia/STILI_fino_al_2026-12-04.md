# CRM Citiculture — Stili (aspetto, colori, fogli CSS)

Scritto il 29/11/2026 leggendo i fogli. È il documento di riferimento per tutto ciò che riguarda l'aspetto. Le regole di prodotto stanno in `MODELLO_E_REGOLE.md`, la mappa del codice JS in `ARCHITETTURA.md`.

## 1. Tre fogli, un compito ciascuno

| Foglio | Righe | Che cosa contiene | Chi lo cambia e come |
|---|---|---|---|
| `stile/stile-paolo.css` | 433 | **Base comune**: misure (spaziature, caratteri, raggi, movimento, controlli), i **quattro temi** (Chiaro, Scuro, Sabbia, Salvia) con i colori di base (`--c-accent`, `--c-ok`, `--c-danger`, `--c-warn`, `--c-sosp`, `--c-text…`, `--c-line…`), e i componenti generici (pulsanti, campi, interruttori, segmenti, pillole, righe, finestre, menu del tasto destro, avvisi a comparsa). | È condiviso con l'app Calendario: **non si sovrascrive** con la versione del Calendario senza confronto (`CLAUDE.md` §4). Si tocca solo per cose che valgono per entrambe le app. |
| `crm-colori.css` | 37 | **Colori con un significato nel CRM**, in un posto solo: etichette delle azioni e del deal, Revisione, data presunta, azioni aperte e future, intestazioni delle colonne della pipeline, testo sopra il rosso, pallino degli interruttori. Variabili `--crm-…` (più `--c-aperta` e `--c-fut`). | Qui e solo qui si sceglie o si cambia un colore che vuol dire qualcosa. Un valore per i temi chiari (`:root`) e, se serve, uno per lo Scuro (`[data-theme="dark"]`). |
| `crm.css` | 1046 | **Componenti propri del CRM**: elenco, pipeline, bacheca, scheda del deal, area Azioni, pannello azione, Contatti e Aziende, colonna delle aree. | Usa **solo variabili** dei due fogli sopra: nessun colore scritto a mano per stati, etichette e tipi (restano solo valori di riserva dentro `var(--x, #…)`). |

**Ordine di caricamento** (`CRM.html`): `stile/stile-paolo.css` → `crm-colori.css` → `crm.css`. Un foglio può usare le variabili di quelli che lo precedono.

## 2. Dove va una modifica

| Se devi… | …vai in |
|---|---|
| cambiare il colore di un'etichetta, di uno stato, di un tipo | `crm-colori.css` (la variabile), mai in `crm.css` |
| aggiungere un colore con un significato nuovo | `crm-colori.css`: nuova variabile `--crm-…` con commento che dice dove si usa; poi `crm.css` la usa |
| cambiare spaziature, caratteri, raggi, colori di base di un tema | `stile/stile-paolo.css` (vale anche per il Calendario: confrontare) |
| cambiare l'aspetto di un componente del CRM | `crm.css`, **nella regola che già esiste** (vedi la mappa al §5); non aggiungere in fondo una regola nuova che sovrascrive una vecchia |
| aggiungere un componente nuovo | `crm.css`, nella sezione del suo argomento, con un commento d'intestazione |

Dopo una modifica agli stili: `strumenti/stili/css_morte.py crm.css` deve dire «dichiarazioni morte: 0» (§6).

## 3. Colori con un significato (`crm-colori.css`)

| Variabile | Chiaro / Sabbia / Salvia | Scuro | Dove si vede |
|---|---|---|---|
| `--crm-et-ritardo` | `#e0962a` | uguale | IN RITARDO, AZIONE FERMA (badge in Agenda, tessere del deal) |
| `--crm-et-manca` | `--c-danger` | del tema | MANCA FOLLOW-UP |
| `--crm-et-risposta` | `#8c7cf0` | uguale | ATTENDE RISPOSTA; filtro «Senza risposta» |
| `--crm-et-deal` | `#b4530a` | `#f59e4b` | DEAL SCADUTO, DEAL FERMO (etichetta e bordo della tessera) |
| `--crm-et-check` | `#d9822b` | `#fbbf7a` | CHECK DATE (3/12): etichetta, bordo e riquadro tratteggiati |
| `--crm-vinto` | `--c-ok` | del tema | VINTO (etichetta, bordo e tinta della tessera) |
| `--crm-perso` | `--c-danger` | del tema | PERSO (etichetta e bordo della tessera) |
| `--crm-standby` | `--c-sosp` | del tema | STANDBY (le righe diagonali usano `--c-sosp` e `--c-sosp-bg`) |
| `--crm-revisione` | `#7c3aed` | `#a78bfa` | Revisione (azione di sistema `forz`): righe, tessere, badge |
| `--crm-data-presunta` | `#E0A100` | uguale | DATA PRESUNTA e avviso nel modulo |
| `--c-aperta` | `#2F7BD9` | `#78B0F5` | azione DA FARE, tendina «Stato del deal» (Aperto) |
| `--c-fut` | `#1aa6a0` | uguale | azioni future |
| `--crm-col-pros-…`, `--crm-col-vinto-…`, `--crm-col-perso-…` | fondo e testo | Prospect diverso nello Scuro | intestazioni delle colonne Prospect, vinte e perse della pipeline |
| `--crm-su-pericolo` | `#FFFFFF` | `#1B0D0E` | testo sopra il rosso pieno (eliminazioni, gestione pipeline) |
| `--crm-pomello` | `#fff` | uguale | pallino degli interruttori |

Colori di base usati direttamente da `crm.css` (definiti per ogni tema in `stile/stile-paolo.css`): `--c-accent…` (selezione, pulsanti principali, «Oggi»), `--c-warn…` (avvisi), `--c-danger…` (errori, pericolo), `--c-ok` (conferme), `--c-sosp`, `--c-sosp-bg` (standby), testi, linee, superfici.

## 4. Temi

Quattro, scelti in fondo al menu laterale («Tema») e salvati nel browser: `light` (Chiaro), `sabbia`, `salvia`, `dark` (Scuro). Sono definiti solo in `stile/stile-paolo.css` (righe 39–140); il CRM aggiunge le sue varianti per lo Scuro solo in `crm-colori.css`. Le regole `[data-theme="dark"] …` rimaste in `crm.css` riguardano forme e contrasti di singoli componenti, non colori con un significato.

## 5. Mappa di `crm.css` (righe al 29/11)

Il foglio è cresciuto per strati datati: la stessa area compare in più punti. Riordinarlo per argomento cambierebbe l'ordine in cui le regole si sovrascrivono, quindi si fa solo con la verifica del §6. Intanto questa è la mappa.

| Righe | Argomento |
|---|---|
| 1–9 | intestazione, misure proprie (`--col-w`, `--dt-w`, `--cell-w`, `--search-w`, `--ls-caps`) |
| 10–148 | area Deal: elenco, pipeline e tessere, scheda del deal, navigazione tra le colonne, ricerca, menu laterale, tacche e frecce, nuovo deal |
| 149–177 | calendario dei deal |
| 178–233 | selettore delle viste, raggruppamenti (elenco e bacheca), filtri a spunte, standby (righe diagonali) |
| 234–265 | chiusure, sposta/duplica, gestione pipeline, conferma di eliminazione |
| 266–304 | barra in alto, colonna delle aree (icone a sinistra), menu del filtro, tacche |
| 305–359 | Contatti e Aziende |
| 360–443 | azioni: righe, pannello azione, intestazioni delle finestre, «Ultime azioni» nella scheda, «Presente in altri deal» |
| 444–536 | area Azioni (prima parte: Agenda), avvisi di conferma, intestazioni delle colonne speciali della pipeline, interruttori |
| 537–548 | badge «Fermo» superato (commentato), Revisioni |
| 549–623 | pannello azione: interruttore DA FARE ⇄ COMPLETATA, «IN RITARDO», disposizione del pannello |
| 624–804 | Agenda (rifiniture successive), Settimana a fasce orarie, «Gestisce le azioni precedenti», contatto dell'azione |
| 805–859 | barra comune ad Agenda, Settimana e Mese; filtri; tendina «Stato del deal»; azioni future |
| 860–912 | modulo azione, finestre con corpo che scorre, scheda del deal (occhio, matita, Salva; intestazione colorata) |
| 913–970 | 29/11: barra delle Azioni su una riga, segno dei filtri attivi, ritocchi (punto 15), interruttori unici, schermi stretti |
| 971–996 | 29/11: durata massima degli stati, attesa massima delle azioni, etichetta del deal sulle tessere |
| 997–1000 | 29/11: aree inattive della colonna di sinistra (Vivaio, Impostazioni) |
| 1001–1031 | 29/11 sera: utenti: sigla di chi usa il CRM, finestre Accesso, Utenti, Registro, Cestino |
| 1032–1046 | 29/11 sera: pagina di accesso (copre il CRM), finestra «Da sistemare», numero sulla rotellina |

Mappa di `stile/stile-paolo.css`: misure 14–38 · tema Chiaro 39–68 · Scuro 69–100 · Sabbia e Salvia 101–140 · base e icone 141–172 · controlli 173–236 · struttura, righe, blocchi colorati, indicatori 237–282 · caricamento, vuoti, avvisi, procedure 283–323 · finestre, menu, avvisi a comparsa, palette comandi 324–401 · adattamento, «Riduci animazioni», livelli delle finestre 402–433.

## 6. Come si verifica una pulizia degli stili

In `strumenti/stili/`:
- `css_morte.py <foglio.css> [-v] [--scrivi]`: trova le dichiarazioni «morte», cioè ridichiarate più avanti con lo stesso selettore, nello stesso `@media`/`@container` (vince sempre l'ultima, quindi la prima non serve). Con `--scrivi` le toglie. Oggi su `crm.css`: 0.
- `stili_dump.py <cartella> <uscita.json>`: apre il CRM e registra lo stile calcolato di ogni elemento in 19 schermate (elenco, pipeline, scheda, bacheca, Agenda, Settimana, Mese, pannello azione, Contatti, Aziende; pipeline, scheda e Agenda nei quattro temi).
- `stili_conf.py prima.json dopo.json`: confronta due registrazioni elemento per elemento. Una differenza attesa: la riga dell'ora nella Settimana.

**Pulizia del 29/11** (voce 15): tolte 113 dichiarazioni morte e 27 regole rimaste vuote; tutti i colori con un significato spostati in `crm-colori.css`; tolti gli stili del vecchio interruttore Standby della scheda (elementi che non esistono più). Confronto prima/dopo su 165.275 elementi: **nessuna differenza** (a parte l'ora). Copia di prima: `strumenti/crm_css_v92.bak`.

## 7. Ancora da fare

- Riordinare `crm.css` per argomento (oggi per strati datati, §5), con la verifica del §6 a ogni passo.
- Le regole di forma per lo Scuro (`[data-theme="dark"] …`) sparse in `crm.css` si potrebbero raccogliere in un'unica sezione.

**Aggiunta 4/12: tessere.** `crm.css` in fondo: `.card-h`, `.card-av` (cerchio delle iniziali: contorno `--c-line-strong`, fondo `--c-panel`; `.vuoto` tratteggiato), `.card-l`, `.card-i`, `.card-e`. Nessun colore nuovo: solo token del tema.
