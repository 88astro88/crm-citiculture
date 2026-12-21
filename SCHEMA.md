# SCHEMA.md — il database del CRM

> **Stato dell'arte** — descrive il CRM com'è l'11/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–021), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/SCHEMA_fino_al_2026-12-04.md`.

Database: Postgres su Supabase, schema `public`. Le tabelle vere sono quelle create dalle migrazioni in `strumenti/supabase/migrazioni/` (§7): in caso di dubbio fanno fede loro. I numeri di righe sono quelli del 4/12/2026.

Altri documenti: le regole che il database applica, spiegate per chi usa il CRM, stanno in `MODELLO_E_REGOLE.md`; come `db.js` traduce le tabelle nella forma della pagina sta in `ARCHITETTURA.md`; Supabase, Cloudflare, schemi e script in `VERSIONE_ONLINE.md`.

## 1. Principi

1. **Un deal, una pipeline.** `pipeline_id` e `stato_id` stanno sul deal; un vincolo composto garantisce che lo stato sia di quella pipeline. Una copia in un'altra pipeline è un deal a parte, con `copia_di_deal_id` che punta all'originale.
2. **Forma fissa della pipeline.** Primo stato il Prospect, secondo «Attivati», poi gli altri aperti, in fondo uno stato vinto (ruolo `win`) e uno perso (ruolo `fail`). Lo controlla il database alla fine di ogni salvataggio.
3. **Eliminazioni segnate, non cancellate.** Deal, aziende e contatti hanno `eliminato_il / eliminato_da / eliminato_motivo`; le azioni `eliminata / eliminata_il / eliminata_da / eliminata_motivo`. Il cestino è la lettura di queste colonne. La cancellazione vera si fa solo in due casi: l'«Annulla» entro 10 minuti dalla creazione, e «Svuota cestino» del superamministratore (`crm_svuota_cestino`).
4. **Versioni e conflitti.** Le tabelle principali hanno `creato_il`, `aggiornato_il`, `versione`. A ogni modifica il trigger `crm_tocca` aumenta la versione. La pagina manda la versione che conosce: se nel frattempo qualcun altro ha salvato, `crm_salva` rifiuta tutto con `CONFLITTO` e la pagina rilegge.
5. **Tutto o niente.** La pagina salva con una sola chiamata, `crm_salva(ops)`, che applica tutte le differenze in una transazione: o passano tutte o nessuna.
6. **Registro.** Ogni creazione, modifica (campo per campo) ed eliminazione sulle tabelle dei dati la scrive il database nella tabella `registro`, non la pagina. Il registro non si modifica e non si cancella. Le importazioni non ci scrivono (restano in `import_lotto`).
7. **Ora di Roma.** Le date con ora sono `timestamptz` (istanti assoluti). Il giorno «di calendario» si conta in ora di Roma: il controllo «un'azione completata non sta in un giorno futuro» usa `Europe/Rome`, e `db.js` (`roma()`) mostra gli orari in ora di Roma. `utente.fuso_orario` vale `Europe/Rome` per tutti.
8. **Codici leggibili** oltre all'id interno (`bigint`): `DL-` deal, `AC-` azioni, `AZ-` aziende, `CT-` contatti, sei cifre. I record nuovi li ricevono da `crm_salva`, con quattro contatori (`crm_seq_deal`, `crm_seq_azione`, `crm_seq_azienda`, `crm_seq_contatto`) partiti sopra il massimo esistente. I deal importati da Mokapen tengono il codice con l'id Mokapen (che sta anche in `idm`). Le persone hanno un codice `U-` più la sigla. Il codice non cambia mai.
9. **Riga per riga.** Tutte le 41 tabelle hanno le regole riga per riga (RLS) accese: dalla pagina si legge e si scrive solo ciò che le regole permettono (§5).
10. **Persone e utenze.** La tabella `utente` è l'elenco delle **persone** (il nome che compare sui deal, anche senza accesso); chi **entra** nel CRM è un'**utenza** (`utenza`), legata alla sua persona e con il suo profilo. Tutto ciò che firma (`creato_da`, `autore`, registro) resta sulla persona.

## 2. Mappa delle tabelle

| Gruppo | Tabella | Righe | In breve |
|---|---|---:|---|
| Persone e accessi | `utente` | 6 | Persone (nome, sigla); contiene anche le colonne di accesso del modello di prima, ferme |
| | `utenza` | 4 | Chi entra nel CRM: email, account, preset e interruttori del profilo |
| | `utenza_persona` | 8 | Per quali persone agisce un'utenza (la propria compresa) |
| | `pipeline_accesso` | 5 | Pipeline assegnate a un'utenza, con livello |
| | `ruolo_parete` | 21 | Cosa permette ogni ruolo nel deal (uguale per tutti) |
| | `eccezione` | 0 | Ruoli dati oltre il profilo, con veto |
| | `messaggio` | 0 | Messaggi nel programma (inviti nei deal, veti) |
| | `utente_visibilita` | 0 | Modello di prima: non più usata dalle regole |
| | `utente_pipeline` | 0 | Modello di prima: non più usata dalle regole |
| | `impostazione_utente` | 0 | Preferenze per persona: non usata |
| | `impostazione_generale` | 1 | Impostazioni uguali per tutti (`chiave`, `valore` jsonb): `posta_attiva` |
| | `firma` | 6 | Firme delle mail dal CRM, per persona (`persona`, `nome`, `html`, `predefinita` (una per persona), `eliminata_il`); nessuna lettura diretta: `crm_firme()`, `crm_firma_salva(...)`, `crm_firma_elimina(id)`, sempre sulla persona vera (`crm_io_vero`) |
| | `vista_salvata` | 0 | Viste salvate: non usata |
| Pipeline e stati | `pipeline_categoria` | 3 | Categorie che raggruppano le pipeline |
| | `pipeline` | 7 | Ambienti di vendita (6 + «Non assegnati») |
| | `pipeline_stato` | 91 | Stati di ogni pipeline |
| Deal | `deal` | 629 | I deal (2 nel cestino) |
| | `deal_collaboratore` | 278 | Team del deal oltre al responsabile |
| | `deal_azienda` | 592 | Aziende del deal |
| | `deal_contatto` | 641 | Contatti del deal |
| | `deal_etichetta` | 336 | Etichette di Mokapen |
| Azioni | `azione_tipo` | 15 | Catalogo dei tipi di azione |
| | `azione` | 671 | Azioni (fatte e da fare), sempre su un deal |
| | `azione_contatto` | 51 | Contatti di un'azione |
| | `azione_azienda` | 45 | Aziende di un'azione |
| | `azione_collegamento` | 316 | «Questa azione gestisce quella» |
| Aziende e contatti | `azienda` | 549 | Aziende |
| | `contatto` | 609 | Contatti (persone esterne) |
| | `azienda_contatto` | 604 | Chi lavora dove, con ruolo |
| | `recapito` | 581 | Email, telefoni, siti, profili social |
| | `indirizzo` | 66 | Indirizzi |
| | `valutazione` | 0 | Tre voti da 1 a 5 |
| | `rapporto_social` | 1 | Collegamento LinkedIn tra una persona del team e un contatto |
| | `consenso` | 0 | Consensi di un contatto |
| | `azienda_progetto` | 0 | Aziende candidate per una pipeline |
| Sistema | `registro` | 2026 | Chi ha fatto cosa |
| | `import_lotto` | 2 | Importazioni eseguite |
| | `import_mappa` | 2400 | Corrispondenza tra id esterni e righe del database |
| | `schema_migrazione` | 17 | Migrazioni applicate |
| Outlook | `collegamento_microsoft` | 0 | Chi ha collegato il proprio calendario Microsoft 365 (il token sta nella cassaforte Vault) |
| | `accesso_microsoft_in_corso` | 0 | Biglietto tra «Collega Outlook» e il ritorno da Microsoft |
| | `evento_outlook` | 0 | Copia degli eventi del calendario di ciascuno |
| | `outlook_task` | 0 | Task scritte nel calendario «CRM Citiculture» di ciascuno |

Azioni per tipo al 4/12: nota 646, email 15, Revisione (`forz`) 4, messaggio LinkedIn 3, telefonata 1, meeting 1, messaggio Instagram 1.

## 3. Le tabelle

Nelle tabelle dei campi: **Obbl.** = non può essere vuoto (sì) o ha un valore di partenza (tra parentesi). «Pagina» = cosa fa `db.js`: legge (in `TABELLE` / `leggiAcc`) e scrive (le differenze calcolate da `righe()`, o `salvaAcc` per le tabelle degli accessi).

### 3.1 Persone e accessi

#### `utente` — le persone

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | Id interno |
| `codice` | text | sì | `U-` + sigla; unico |
| `nome` | text | sì | Nome mostrato |
| `sigla` | text | sì | 2–3 lettere maiuscole; unica |
| `email` | text | | Unica |
| `attivo` | boolean | (sì) | Una persona non si cancella: si disattiva |
| `fuso_orario` | text | (Europe/Rome) | Fuso |
| `fascia_oraria` | text | | Formato `hh:mm-hh:mm` |
| `creato_da`, `creato_il`, `aggiornato_il`, `versione` | | | Comuni |
| `auth_id`, `ruolo`, `vede_non_assegnati`, `tipo_utente`, `deal_visibilita`, `pipeline_visibilita`, `pipeline_gestione`, `anagrafiche_visibilita`, `crea_deal`, `utenti_gestione`, `registro_visibilita`, `da_sistemare`, `cestino_autori` | vari | | **Colonne del modello di prima**: le regole del database non le usano più (le sostituisce `utenza`). Restano compilate: `ruolo = 'superadmin'` per il superamministratore, `utente` per le altre 5 |

- Pagina: legge tutte le righe; le scrive (finestra Utenti, `utenti.js`) comprese le colonne del modello di prima. La funzione dei server `crm-accessi` legge ancora `utente.ruolo` per riconoscere il superamministratore.

#### `utenza` — chi entra nel CRM

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | Id interno |
| `persona_id` | bigint → `utente` | sì | La sua persona; una sola utenza per persona |
| `email` | text | | Unica; serve ad abbinare l'account al primo accesso |
| `auth_id` | uuid | | Account di Supabase Auth; unico |
| `attivo` | boolean | (sì) | Disattivata: non entra; si riattiva |
| `eliminato_il` | timestamptz | | Eliminata: non entra e non si riattiva |
| `superadmin` | boolean | (no) | Uno solo in tutta la tabella; richiede `preset = 'superadmin'` |
| `preset` | text | (utente) | `superadmin`, `admin`, `referente`, `utente`, `freelance` |
| `modificato` | boolean | (no) | Un interruttore è diverso da quello del preset |
| `a1_pipeline` | text | (nessuna) | Pipeline che vede dal profilo: `nessuna`, `assegnate` (elenco in `pipeline_accesso`), `tutte` |
| `a1_livello` | text | (vede) | Livello su «tutte»: `vede`, `modifica`, `gestisce` |
| `a2_future` | text | (nessuno) | Livello che riceve sulle pipeline create in futuro |
| `a3_non_assegnati` | text | (nessuno) | Livello su «Non assegnati» |
| `a4_crea_deal` | text | (visibili) | Dove crea deal: `nessuna`, `non_assegnati`, `visibili`, `tutte` |
| `a5_elimina_deal` | boolean | (no) | Elimina deal (nel cestino) quando non ha un ruolo nel deal |
| `b1_pipeline` | text | (nessuna) | Gestione pipeline: `nessuna`, `proprie`, `modifica`, `tutte` |
| `b2_categorie` | text | (no) | Categorie: `no`, `assegna` (crea), `tutto` |
| `c1_anag_vede` | text | (accesso) | Contatti e aziende che vede: `proprie`, `accesso`, `tutte` |
| `c2_anag_modifica` | text | (proprie) | Quali modifica: `proprie`, `accesso`, `tutte` |
| `c3_anag_crea` | boolean | (sì) | Crea contatti e aziende |
| `c4_anag_elimina` | text | (no) | Elimina contatti e aziende: `no`, `propri`, `tutti` |
| `d2_registro` | text | (proprio) | Registro: `nessuno`, `proprio`, `tutto` |
| `d3_cestino_autori` | boolean | (no) | Nel cestino vede chi ha eliminato (lo usa solo la pagina) |
| `d4_cestino_ripristina` | boolean | (no) | Ripristina dal cestino (oggi non applicato: vedi §5.6) |
| `d6_esporta` | text | (visibile) | Esporta in Excel: `no`, `visibile` (ciò che vede), `tutto` (migrazione 028) |
| `d7_api` | boolean | false | API e MCP: le chiavi intestate a questa utenza funzionano con la funzione dei server `crm-api` (il superadmin sempre); le chiavi le crea il superadmin (migrazione 029) |
| `d8_importa` | boolean | false | Importa da Excel (l'importazione non c'è ancora: l'interruttore si salva e basta) (migrazione 029) |
| `creato_da`, `creato_il`, `aggiornato_il`, `versione` | | | Comuni |

- I valori di ogni preset li scrive `crm_applica_preset` (script e prove) e, nella pagina, `valoriPreset` di `accessi.js` (stessi valori). Il significato dei livelli: `MODELLO_E_REGOLE.md`.
- Pagina: legge la propria utenza (il superamministratore tutte); scrive dalla finestra «Persone e accessi» (`accessi.js`, `salvaAcc`).

#### `utenza_persona` — per chi agisce un'utenza

`utenza_id` → `utenza`, `persona_id` → `utente` (chiave: la coppia), `dato_da`, `dato_il`. L'utenza eredita i ruoli nei deal delle persone che gestisce. La propria persona c'è sempre; le persone attive senza utenza sono affidate al superamministratore. Pagina: legge e scrive (`accessi.js`).

#### `pipeline_accesso` — pipeline assegnate

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `utenza_id`, `pipeline_id` | bigint | sì | Chiave: la coppia |
| `livello` | text | sì | `vede`, `modifica`, `gestisce` |
| `dato_da` | bigint → `utente` | | Chi l'ha data (lo compila il database) |
| `dato_da_super` | boolean | (no) | Data dal superamministratore: la riduce o la toglie solo lui |
| `dato_il` | timestamptz | (ora) | Quando |

Pagina: legge (la propria, o tutte per admin e superamministratore) e scrive (`accessi.js`).

#### `ruolo_parete` — cosa permette un ruolo nel deal

`ruolo` (`responsabile`, `collaboratore`, `supporto`), `permesso` (`modifica_dati`, `cambia_stato`, `crea_azioni`, `elimina_azioni`, `elimina_deal`, `invita`, `vede_storico`), `si`. 21 righe (3 ruoli × 7 permessi). Valori al 4/12: il responsabile può tutto; il collaboratore tutto tranne `elimina_deal` e `invita`; a supporto solo `vede_storico`. Pagina: legge. Il database usa `cambia_stato`, `crea_azioni`, `elimina_azioni`, `elimina_deal`, `invita`; `modifica_dati` e `vede_storico` non li guarda nessuna regola (la modifica dipende dal livello, §5.1).

#### `eccezione` — ruoli dati oltre il profilo

| Campo | Significato |
|---|---|
| `id`, `quando` | Id e momento |
| `autore_id` → `utente` | Chi ha dato il ruolo |
| `utenza_id` → `utenza` | Utenza il cui profilo è superato |
| `persona_id` → `utente` (obbl.) | Chi ha ricevuto il ruolo |
| `deal_id` → `deal` (obbl.) | Su quale deal |
| `ruolo` (obbl.) | `responsabile`, `collaboratore`, `supporto` |
| `prima` | Ruolo di prima (per il responsabile: id della persona di prima) |
| `livello_profilo` (obbl.) | Livello che il profilo dava |
| `stato` | `aperta`, `vista`, `veto`, `sbloccata` (partenza `aperta`) |
| `veto_da`, `veto_il` | Chi ha messo il veto e quando |

Le righe le crea il database (`crm_ruolo_dato`). Pagina: solo il superamministratore le legge e le segna «vista»; veto e sblocco con `crm_veto` e `crm_sblocca`.

#### `messaggio` — messaggi nel programma

`id`, `utenza_id` → `utenza` (obbl.), `quando`, `testo` (obbl.), `deal_id` → `deal`, `letto_il`. Le righe le crea il database (inviti nei deal, veto sul responsabile). Pagina: ognuno legge i propri e li segna letti (`accessi.js`).

#### Tabelle presenti ma non usate dalle regole

- `utente_visibilita` (`utente_id`, `responsabile_id`) e `utente_pipeline` (`utente_id`, `pipeline_id`): il «controllo» e le pipeline assegnate del modello di prima. Vuote. La pagina le legge e le scriverebbe ancora (righe da `u.vede` e `u.pipeline` della finestra Utenti), ma nessuna regola o funzione di oggi le consulta: al loro posto ci sono `utenza_persona` e `pipeline_accesso`.
- `impostazione_utente` (`utente_id`, `chiave`, `valore` jsonb) e `vista_salvata` (`utente_id`, `area`, `nome`, `definizione` jsonb): vuote; la pagina non le legge né le scrive (le preferenze restano nel browser). Hanno solo la regola di lettura.

### 3.2 Pipeline e stati

#### `pipeline_categoria`

`id`, `nome` (unico, non vuoto), `ordine`, più i campi comuni con versione. Pagina: legge e scrive.

#### `pipeline`

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | |
| `nome` | text | sì | Unico, senza il carattere `\|` |
| `categoria_id` | → `pipeline_categoria` | | Vuota = nessuna categoria |
| `speciale` | boolean | (no) | «Non assegnati»: una sola, senza categoria |
| `ordine` | integer | (0) | Ordine di visualizzazione |
| `attiva` | boolean | (sì) | |
| `colore` | text | | |
| `creato_da` | → `utente` | (chi crea) | Chi l'ha creata |
| `creato_il`, `aggiornato_il`, `versione` | | | Comuni |

Un deal punta alla sua pipeline senza cancellazione a cascata: una pipeline con deal non si cancella dal database (la pagina sposta prima i deal in «Non assegnati»). Pagina: legge e scrive.

#### `pipeline_stato`

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | |
| `pipeline_id` | → `pipeline` | sì | Si cancella con la pipeline |
| `nome` | text | sì | Unico dentro la pipeline |
| `ordine` | integer | sì | Posizione |
| `tipo` | text | sì | `aperto`, `vinto`, `perso` |
| `ruolo` | text | | `prospect`, `attivati` (aperti), `win` (vinto), `fail` (perso); uno per tipo di ruolo in ogni pipeline |
| `durata_max_giorni` | integer | | Durata massima nello stato; vuota = spenta; solo stati aperti diversi dal Prospect |
| `creato_il`, `aggiornato_il`, `versione` | | | Comuni |

Vincoli: uno stato non aperto ha sempre un ruolo (quindi esattamente un vinto e un perso per pipeline); la forma della pipeline (§1 punto 2) la controlla `crm_controlla_pipeline` alla fine della transazione, così gli stati si possono riordinare. Pagina: legge e scrive.

### 3.3 Deal

#### `deal`

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | |
| `codice` | text | sì | `DL-` + sei cifre; unico |
| `idm` | text | | Id Mokapen; unico |
| `titolo` | text | sì | Non vuoto |
| `pipeline_id` | → `pipeline` | sì | La sua pipeline |
| `stato_id` | → `pipeline_stato` | sì | Stato di quella pipeline (vincolo composto) |
| `stato_dal` | timestamptz | (ora) | Da quando è nello stato |
| `responsabile_id` | → `utente` | | Il responsabile (persona) |
| `origine`, `descrizione` | text | | |
| `scadenza` | date | | Facoltativa |
| `obiettivo_eur` | numeric(12,2) | | ≥ 0 |
| `standby` | boolean | (no) | Se sì, `standby_motivo` non vuoto (max 300); solo deal aperti |
| `standby_motivo` | text | | |
| `standby_il`, `standby_da` | | | Previsti; la pagina non li scrive |
| `chiusura_motivo` | text | | Max 300; obbligatorio quando si chiude |
| `chiusura_importo` | numeric(12,2) | | Solo vinti; obbligatorio (anche 0) quando si vince |
| `chiusa_il` | timestamptz | | |
| `stato_prima_chiusura_id` | → `pipeline_stato` | | Dove riaprirlo |
| `chiusura_azione_id` | → `azione` | | Azione che ha generato il fail |
| `copia_di_deal_id` | → `deal` | | Deal di cui è copia (non sé stesso) |
| `posizione` | integer | | Ordine a mano nella colonna |
| `creato_da` | → `utente` | | Chi l'ha creato |
| `eliminato_il`, `eliminato_da`, `eliminato_motivo` | | | Cestino |
| `creato_il`, `aggiornato_il`, `versione` | | | Comuni |

Controlli del trigger `crm_controlla_deal`: un deal aperto non ha dati di chiusura; un deal chiuso non è in standby; un perso non ha importo; quando cambia l'esito (o si crea un deal chiuso non importato) servono il motivo e, per il vinto, la cifra. I deal chiusi importati da Mokapen senza motivo restano ammessi finché non cambia l'esito. Pagina: legge e scrive.

#### Tabelle legate al deal

| Tabella | Campi | Note |
|---|---|---|
| `deal_collaboratore` | `deal_id`, `utente_id` (persona), `ruolo` (`collaboratore` o `supporto`, partenza `supporto`) | Il responsabile non sta qui ma in `deal.responsabile_id` |
| `deal_azienda` | `deal_id`, `azienda_id`, `ordine` | |
| `deal_contatto` | `deal_id`, `contatto_id`, `principale`, `ordine` | La pagina segna principale il primo |
| `deal_etichetta` | `deal_id`, `nome` | Etichette di Mokapen, servono alle importazioni |

Tutte si cancellano insieme al deal. Pagina: legge e scrive.

### 3.4 Azioni

#### `azione_tipo` — catalogo (15 righe)

`codice` (chiave), `gruppo`, `nome`, `natura` (`invito`, `messaggio`, `comunicazione`, `incontro`, `nota`, `sistema`), `comunicazione` (solo queste hanno una direzione), `ha_oggetto`, `ha_modalita`, `testo_obbligatorio`, `sistema` (non selezionabile), `ordine`, `attivo`. Codici: `li_gen`, `li_per`, `li_inm`, `li_dm`, `fb_rc`, `fb_dm`, `ig_rc`, `ig_dm`, `email`, `tel`, `sms`, `meeting`, `evento`, `nota`, `forz` (Revisione). Pagina: legge (per i nomi nel cestino); il catalogo usato dall'interfaccia è `TIPI` in `azioni.js`. Si scrive solo con le migrazioni.

#### `azione`

| Campo | Tipo | Obbl. | Significato |
|---|---|---|---|
| `id` | bigint | sì | |
| `codice` | text | sì | `AC-` + sei cifre; unico |
| `tipo` | → `azione_tipo` | sì | |
| `direzione` | text | | `uscita`, `entrata`; solo per le comunicazioni; un'entrata è sempre completata |
| `quando` | timestamptz | sì | Data e ora |
| `solo_data` | boolean | (no) | Senza ora |
| `deal_id` | → `deal` | sì | Un'azione sta sempre su un deal |
| `assegnata_a`, `autore` | → `utente` | | |
| `oggetto`, `modalita`, `descrizione` | text | | |
| `durata_min` | integer | | > 0 |
| `stato` | text | (da_fare) | `da_fare` o `completata`; il resto (in ritardo, gestita…) si calcola |
| `completata_il`, `prevista_il` | timestamptz | | Quando è stata segnata completata (registrazione; la data in cui è stata fatta è `quando`); data prevista di prima |
| `n_riprogrammazioni` | integer | (0) | |
| `retroattiva`, `registrata_retro_il` | | | Registrata a posteriori |
| `data_presunta` | boolean | (no) | Importata senza data |
| `outlook_evento` | text | | Id (Microsoft Graph) dell'evento Outlook da cui è nata l'azione con «Salva come azione» |
| `posta` | jsonb | | La mail mandata dal CRM con questa azione: `{modo: invia/bozza/programma, a, cc: [{nome, email}], conv: conversationId, idInt: internetMessageId, prog: "AAAA-MM-GG HH:MM" (ora d'invio della programmata)}`; vuota per le altre azioni |
| `derivazione` | text | | `risposta`, `fail`, `nota_fail`, `accettata`, `rifiutata` |
| `origine` | text | (manuale) | `manuale`, `importata`, `sistema`; `sistema` se e solo se il tipo è `forz` |
| `attesa_max_giorni` | integer | | Attesa massima di risposta; vuota = spenta |
| `revisione_casistica`, `revisione_da`, `revisione_a` | text | | Solo Revisioni; la casistica è obbligatoria |
| `eliminata`, `eliminata_il`, `eliminata_da`, `eliminata_motivo` | | | Cestino (`eliminata` richiede `eliminata_il`) |
| `creato_il`, `aggiornato_il`, `versione` | | | Comuni |

Controlli del trigger `crm_controlla_azione`: direzione solo per le comunicazioni; un'azione completata non può stare in un giorno futuro (ora di Roma); una Revisione non si modifica, e si cancella solo entro 10 minuti da chi l'ha creata. Pagina: legge e scrive.

#### Tabelle legate all'azione

| Tabella | Campi | Note |
|---|---|---|
| `azione_contatto` | `azione_id`, `contatto_id` | |
| `azione_azienda` | `azione_id`, `azienda_id` | |
| `azione_collegamento` | `azione_id`, `gestisce_azione_id` | «Questa azione gestisce quella»; le due azioni devono stare sullo stesso deal e non essere la stessa |

Pagina: legge e scrive.

### 3.5 Aziende e contatti

#### `azienda`

`id`, `codice` (`AZ-`, unico), `nome` (obbl.), `nome_normalizzato` (calcolato dal database: minuscolo, spazi ridotti), `tipo` (`Cliente`, `Prospect`, `Fornitore`, `Partner`, `Istituzione`), `settore`, `dimensione` (`Micro`, `Piccola`, `Media`, `Grande`), `fatturato`, `origine`, `responsabile_id` → `utente`, `descrizione`, `note`, `etichetta`, `lotto` (data), `affidabilita`, `fonte`, `fonte_il`, `idm`, `creato_da` (partenza: chi crea), campi del cestino, campi comuni con versione.

#### `contatto`

`id`, `codice` (`CT-`, unico), `nome`, `cognome` (almeno uno dei due non vuoto), `saluto`, `data_nascita`, `lingue`, `origine`, `responsabile_id` → `utente`, `descrizione`, `note`, `etichetta`, `priorita_dato` (`A`, `B`, `C`), `affidabilita`, `fonte`, `fonte_il`, `da_cercare`, `non_reinviare`, `non_reinviare_motivo`, `idm`, `creato_da` (partenza: chi crea), campi del cestino, campi comuni con versione.

Campi che la pagina non legge né scrive: `fonte_il`, `idm` (contatti e aziende; `idm` lo usano le importazioni). Pagina: legge e scrive il resto.

#### Tabelle legate

| Tabella | Campi | Vincoli e note |
|---|---|---|
| `azienda_contatto` | `azienda_id`, `contatto_id`, `ruolo`, `principale`, `attivo` (lavora ancora lì), `dal`, `al` | Una sola azienda principale per contatto, controllata alla fine del salvataggio |
| `recapito` | `id`, `azienda_id` **oppure** `contatto_id`, `tipo`, `valore` (non vuoto), `valore_normalizzato`, `principale`, `note`, `creato_il` | Tipi: `email`, `email_gen`, `cell`, `tel`, `centr`, `sito`, `linkedin`, `sales`, `cerca`, `facebook`, `instagram`, `x`, `altro`. Un solo principale per tipo e per scheda, controllato alla fine del salvataggio. La pagina non usa `valore_normalizzato` e `note` |
| `indirizzo` | `id`, `azienda_id` oppure `contatto_id`, `tipo`, `via`, `cap`, `citta`, `provincia`, `regione`, `paese` | La pagina tiene un indirizzo per azienda e non usa `tipo` e `regione` |
| `valutazione` | `id`, `azienda_id` oppure `contatto_id` (ognuno al massimo una riga), `pertinenza`, `potenziale`, `raggiungibilita` (1–5), `valutato_da`, `valutato_il` | Il totale si calcola, non si salva. Vuota; la pagina la scrive se ci sono voti |
| `rapporto_social` | `utente_id` (persona), `contatto_id`, `canale` (partenza `linkedin`), `grado` (1–3), `richiesta_stato` (`da_inviare`, `attesa`, `accettata`, `rifiutata`), `richiesta_il` | |
| `consenso` | `contatto_id`, `tipo`, `si_no`, `data` | Vuota |
| `azienda_progetto` | `azienda_id`, `pipeline_id`, `stato` (`candidata`, `lavorata`, `scartata`, `esclusa`), `motivo` | Vuota; la pagina la scrive dalla scheda azienda |

Tutte si cancellano insieme alla loro azienda o al loro contatto. Pagina: legge e scrive.

### 3.6 Sistema

| Tabella | Campi | Note |
|---|---|---|
| `registro` | `id`, `quando`, `utente_id` (persona), `tabella`, `record_id` (id, o la riga intera per le tabelle di collegamento), `operazione` (`crea`, `modifica`, `elimina`), `campo`, `valore_prima`, `valore_dopo` | Lo scrive `crm_registra`; le esportazioni in Excel le scrive `crm_esporta_registra` (`tabella` = `esportazione`, `record_id` = data e ora di Roma, `campo` = `visibile` o `tutto`, `valore_dopo` = JSON con fogli, pipeline, chiusi, righe). Non si modifica né si cancella. Il superamministratore lo legge direttamente (le ultime 6000 righe); gli altri passano da `crm_registro_mio` |
| `import_lotto` | `id`, `fonte`, `file`, `eseguito_il`, `eseguito_da`, `righe_lette`, `righe_nuove`, `righe_aggiornate`, `righe_scartate`, `note` | Una riga per importazione (`importa.py`, `ricarica_mokapen.py`) |
| `import_mappa` | `fonte`, `tabella`, `id_esterno`, `record_id`, `lotto_id` | Riconosce un record già importato (es. `id_esterno` = `mokapen:<id>`) |
| `schema_migrazione` | `numero`, `nome`, `applicata_il` | La crea e la scrive `applica_migrazioni.py`; nessuna regola: dalla pagina non si legge |
| `api_chiave` | `id`, `utenza_id`, `nome`, `impronta` (sha256 della chiave, unica), `inizio` (primi 10 caratteri), `creata_il`, `usata_il`, `revocata_il`, `giorno`, `chiamate_giorno`, `chiamate_totali` | Chiavi API e MCP (029): la chiave intera non si salva. Nessuna regola: si legge e si scrive solo con le funzioni `crm_api_*` |

### 3.7 Calendario Outlook (migrazioni 017 e 018)

| Tabella | Campi | Note |
|---|---|---|
| `collegamento_microsoft` | `auth_id` (chiave: account di accesso), `email_microsoft`, `nome_microsoft`, `segreto_id` (codice del refresh token in `vault.secrets`), `permessi`, `collegato_il`, `sincronizzato_il`, `tentato_il`, `errore`, `calendario_crm` (id del calendario «CRM Citiculture» creato in Outlook), `task_in_corso` (da quando un giro sta scrivendo le task: uno alla volta per persona; scade dopo 3 minuti) | Il refresh token non sta nella tabella: sta cifrato nella cassaforte di Supabase (Vault), con nome `crm_ms_<schema>_<auth_id>` |
| `accesso_microsoft_in_corso` | `stato` (lo «state» mandato a Microsoft, con lo schema davanti), `auth_id`, `verifica` (PKCE), `ritorno`, `creato_il` | Vale una volta sola e per 15 minuti; quelli di più di un'ora si cancellano |
| `evento_outlook` | `auth_id` + `id` (chiave), `ical_uid`, `titolo`, `inizio`, `fine`, `tutto_il_giorno`, `luogo`, `privato`, `mostra_come`, `organizzatore`, `link_web`, `link_call`, `serie`, `partecipanti` (email degli invitati, JSON), `aggiornato_il` | Copia degli eventi da 3 mesi prima a 12 mesi dopo (occorrenze delle serie comprese, annullati esclusi); a ogni giro si sostituiscono tutti quelli della finestra; solo il calendario principale |
| `outlook_task` | `auth_id` + `azione_id` (chiave), `evento_id`, `firma` (riassunto di ciò che si è scritto), `scritto_il` | Quale evento del calendario «CRM Citiculture» corrisponde a quale azione; senza riferimento all'azione (se sparisce, il giro successivo toglie l'evento). Nessuna regola per la pagina: la usano solo le funzioni dei server |

| `calendario_outlook` (migrazione 020) | `auth_id` + `id` (chiave: id Graph del calendario), `nome`, `colore_ms` (hexColor di Outlook), `colore` (colore nel CRM, salvato la prima volta), `proprietario`, `mio`, `sola_lettura`, `principale`, `crm` (è il «CRM Citiculture»), `acceso` (la spunta del pannello), `ordine`, `errore`, `visto_il`, `non_trovato_il` | I calendari Outlook di ciascuno. Di partenza accesi i propri, spenti i condivisi, sempre spento il «CRM Citiculture»; un calendario sparito resta con `non_trovato_il`. La 020 aggiunge a `evento_outlook` `calendario` (id del calendario; vuoto per gli eventi letti prima) e `anche` (nomi degli altri calendari con la stessa riunione) |

| `posta` (migrazione 026) | `id`, `persona_id` (di chi è la casella), `ms_id` (codice Outlook; unico per persona), `conv`, `id_int`, `direzione` (entrata/uscita), `da`, `a`, `cc` (JSON), `oggetto`, `quando`, `anteprima`, `testo`, `stato` (da_collegare, collegata, scartata), `scollegata`, `deal_proposti` (JSON: deal e motivo), `deal_id`, `azione_id`, `scartata_il` | Le mail lette da Outlook che toccano un deal. RLS senza regole: si passa solo dalle funzioni `crm_posta_*`; ognuno vede solo le sue |
| `posta_esclusa` (migrazione 026) | `id`, `persona_id`, `valore` (indirizzo o dominio), `tipo`, `creato_il` | «Posta non tracciata»: valgono da quando si aggiungono |

Le tabelle sono legate all'account (`auth_id`), non alla persona: ognuno collega e vede solo il proprio calendario. Non hanno `crm_registra` (il registro non le segue).

## 4. Funzioni del database

Quasi tutte sono `SECURITY DEFINER` (girano con i diritti del proprietario, così possono leggere tutto per decidere); fanno eccezione `crm_salva` (gira con i diritti di chi è entrato, quindi valgono le regole), `crm_tocca`, `crm_registro_immutabile`, `crm_appena_creato`, `crm_lv`. Le funzioni che usano la pagina e le regole sono riservate a chi è entrato (ruolo `authenticated`), salvo dove detto.

### 4.1 Chiamate dalla pagina, da script o dalla funzione dei server

| Funzione | A cosa serve | Chi la chiama |
|---|---|---|
| `crm_collega_utente()` | Al primo accesso abbina l'account all'utenza con la stessa email; restituisce la persona | Pagina, all'avvio |
| `crm_salva(ops)` | Applica in una transazione le differenze mandate dalla pagina; dà i codici ai record nuovi; controlla le versioni; errori `CONFLITTO`, `PERMESSO`, `ACCESSO` | Pagina, a ogni salvataggio |
| `crm_ultima_altrui()` | Numero dell'ultima riga di registro scritta da altri (per accorgersi che qualcuno ha salvato) | Pagina, all'avvio e ogni 2 minuti |
| `crm_registro_mio()` | Il registro «proprio»: le righe della persona e quelle sui deal che vede (max 6000); nasconde il nome del superamministratore; niente con D2 = `nessuno` | Pagina (chi non è superamministratore) |
| `crm_cestino_ripristini()` | Ricostruisce dal registro chi ha eliminato e chi ha ripristinato, solo per ciò che si vede | Pagina |
| `crm_deal_altri()` | Restituisce sempre un elenco vuoto (il numero dei deal altrui non si mostra più) | Pagina (chiamata rimasta) |
| `crm_veto(eid)`, `crm_sblocca(eid)` | Veto su un'eccezione (la modifica torna com'era; sul responsabile torna chi aveva fatto la nomina, che riceve un messaggio) e sblocco | Pagina, solo superamministratore |
| `crm_svuota_cestino()` | Cancella per sempre deal, azioni, aziende e contatti eliminati, con ciò che vi è legato; resta il registro | Pagina, solo superamministratore |
| `crm_accesso_impostato(email, auth, da, creato)` | Collega l'account creato o aggiornato all'utenza con quell'email e lo scrive nel registro | Solo funzione dei server `crm-accessi` (chiave di servizio) |
| `crm_applica_preset(utenza, preset)` | Scrive gli interruttori di un preset | Migrazione 014, script delle prove (`db.py`); non chiamabile dalla pagina |
| `crm_esporta_permesso()` | Permesso di esportare di chi è entrato: `no`, `visibile`, `tutto` (superadmin `tutto`, «Vedi come» `no`) (028) | Pagina (`esporta.js`) |
| `crm_esporta_registra(ambito, riepilogo)` | Scrive l'esportazione nel registro; rifiuta senza permesso o con «tutto» senza D6 «tutto» (028) | Pagina (`esporta.js`) |
| `crm_esporta_tutto(riepilogo)` | Solo con D6 «tutto»: tutte le righe non eliminate delle tabelle dell'esportazione, in un JSON `{tabella: [righe]}` (senza `utente.auth_id` né `azione.posta`); scrive da sé il registro (028) | Pagina (`esporta.js`) |
| `crm_api_permesso()` | Vero se chi è entrato è il superadmin (in «Vedi come» falso): solo lui gestisce le chiavi (029) | Pagina (`chiavi.js`) |
| `crm_api_chiave_nuova(nome, utenza)` | Solo superadmin: crea una chiave (`crm_` + 64 caratteri esadecimali) intestata all'utenza e ne salva l'impronta; al massimo 5 attive per utenza; riga `api_chiave` nel registro; restituisce `{id, nome, chiave, inizio, persona, d7}` (029) | Pagina (`chiavi.js`) |
| `crm_api_chiavi()` | Solo superadmin: `{chiavi, utenze}`: tutte le chiavi (con persona, D7, chiamate di oggi e totali) e le utenze attive a cui intestarle (029) | Pagina (`chiavi.js`) |
| `crm_api_chiave_revoca(id)` | Solo superadmin: revoca una chiave; riga nel registro (029) | Pagina (`chiavi.js`) |
| `crm_api_accesso(chiave)` | Solo per la funzione dei server (tolta ad `authenticated`): controlla chiave, utenza attiva, D7, tetto di 2.000 chiamate al giorno (Roma) e conta la chiamata; restituisce `{auth, persona, utenza, chiave}` o `{errore}` (029) | `crm-api` |
| `crm_outlook_stato()` | Stato del proprio collegamento a Outlook (collegato, email, nome, ultimo aggiornamento, errore); mai il token | Pagina (`outlook.js`) |
| `crm_outlook_eventi(da, a)` | I propri eventi Outlook tra due giorni, in ora di Roma, in un solo valore JSON (dalla 020 con `cal` e `anche`) | Pagina (`outlook.js`) |
| `crm_outlook_calendari()` | I propri calendari Outlook (020) | Pagina (`outlook.js`) |
| `crm_outlook_calendario_imposta(id, acceso, colore)` | Spunta e colore di un proprio calendario; il «CRM Citiculture» resta spento (020) | Pagina (`outlook.js`) |
| `crm_ms_calendari(auth, lista)`, `crm_ms_calendario_esito(auth, id, errore)` | Aggiornano l'elenco dei calendari dalla lista di Microsoft (nuovi con colore e spunta di partenza, spariti segnati) e restituiscono quelli da leggere; registrano l'esito della lettura di un calendario (020) | Solo funzione dei server `ms-collega` |
| `crm_ms_salva_collegamento`, `crm_ms_token`, `crm_ms_esito`, `crm_ms_salva_eventi`, `crm_ms_scollega`, `crm_ms_aggiungi_evento`, `crm_ms_collegati`, `crm_ms_task`, `crm_ms_task_scritti`, `crm_ms_task_segna`, `crm_ms_calendario`, `crm_ms_task_blocca` | Salvano e leggono il token nella cassaforte, registrano l'esito di un giro, sostituiscono gli eventi di una finestra (orari di Roma convertiti, con gli invitati), aggiungono l'evento appena creato dal CRM, scollegano (togliendo anche le task scritte); elencano gli account collegati; `crm_ms_task(auth)` dà le task del calendario «CRM Citiculture» di quell'account (azioni assegnate alla sua persona o sui deal di cui è responsabile; niente Revisioni, ricevute, eliminate, né le azioni nate da un suo evento Outlook; DA FARE da 90 giorni prima, COMPLETATE degli ultimi 30 giorni, fino a 400 giorni dopo), `crm_ms_task_scritti` e `crm_ms_task_segna` leggono e scrivono `outlook_task`, `crm_ms_calendario` ricorda il calendario creato, `crm_ms_task_blocca(auth, prendi)` prende o lascia il lucchetto del giro di scrittura (falso se un altro giro è in corso) | Solo funzioni dei server `ms-collega` e `ms-ritorno`: rifiutano chiunque non abbia il ruolo di servizio (`crm_ms_solo_servizio`) |

### 4.2 Chi sta usando il CRM

| Funzione | A cosa serve |
|---|---|
| `crm_utenza_vera()` | L'utenza dell'account entrato (attiva, non eliminata) |
| `crm_vedi_come()` | Con l'intestazione `x-crm-vedi-come` (codice di una persona): l'utenza di quella persona; solo per il superamministratore, altrimenti errore |
| `crm_utenza()` | L'utenza per le regole: quella di «Vedi come» se c'è, altrimenti quella vera |
| `crm_io()`, `crm_io_vero()` | La persona di `crm_utenza()` / di `crm_utenza_vera()` |
| `crm_super()`, `crm_admin()`, `crm_ruolo()` | Superamministratore; superamministratore o preset admin; `superadmin` / `admin` / `utente` |
| `crm_mie_persone()` | Le persone per cui l'utenza agisce |

### 4.3 Livelli e permessi

| Funzione | A cosa serve |
|---|---|
| `crm_lv(testo)` | `vede` 1, `modifica` 2, `gestisce` 3, altro 0 |
| `crm_livello_profilo_di(utenza, pipeline)`, `crm_livello_profilo(pipeline)` | Livello dato dal profilo su una pipeline (A1, assegnate, A3 per «Non assegnati») |
| `crm_livello_ruoli_di(utenza, deal, resp)` | Livello dai ruoli delle persone gestite: responsabile 3, collaboratore 2, a supporto 1 |
| `crm_livello_deal_riga(…)`, `crm_livello_deal(deal)` | Livello sul deal: il più alto tra profilo e ruoli; chi l'ha creato almeno 1 (2 nei primi 10 minuti) |
| `crm_parete(livello, permesso)`, `crm_puo(deal, permesso)` | Cosa permette un livello secondo `ruolo_parete` |
| `crm_gestisce_team(deal)` | Chi può invitare, togliere, cambiare ruolo nel team |
| `crm_vede_deal_riga(…)`, `crm_vede_deal(deal)` | Livello ≥ 1 |
| `crm_modifica_deal_riga(…)`, `crm_modifica_deal(deal)` | Livello ≥ 2 |
| `crm_vede_pipeline_riga(…)`, `crm_vede_pipeline(pipeline)` | Pipeline visibile: dal profilo, perché creata da una sua persona, o come «corridoio» (contiene un deal che vede) |
| `crm_pipeline_concessa(pipeline)` | Visibile dal profilo (livello ≥ 1) |
| `crm_gest_pipeline()`, `crm_gestisce_pipeline(pipeline)` | Gestione pipeline (B1) |
| `crm_puo_creare_deal()`, `crm_puo_creare_deal_in(pipeline)` | Creazione deal (A4); si crea solo dove il profilo fa vedere la pipeline |
| `crm_vede_anag(…)`, `crm_vede_azienda`, `crm_vede_contatto` | Contatti e aziende visibili (C1) |
| `crm_modifica_anag(…)`, `crm_modifica_azienda`, `crm_modifica_contatto` | Contatti e aziende modificabili (C2) |
| `crm_anag_c(campo)`, `crm_anag_elimina(creato_da)` | Creazione (C3) ed eliminazione (C4) di contatti e aziende |
| `crm_sotto_veto(persona, deal, ruolo)` | C'è un veto che impedisce di ridare quel ruolo |
| `crm_appena_creato(t)` | Meno di 10 minuti fa |

### 4.4 Funzioni dei trigger

`crm_tocca`, `crm_registra`, `crm_registro_immutabile`, `crm_controlla_deal`, `crm_controlla_team_deal`, `crm_dopo_responsabile`, `crm_controlla_collaboratore`, `crm_dopo_collaboratore`, `crm_ruolo_dato` (chiamata da queste due), `crm_controlla_azione`, `crm_controlla_collegamento`, `crm_controlla_pipeline`, `crm_pipeline_nuova`, `crm_controlla_pipeline_accesso`, `crm_controlla_elimina_anag`, `crm_vedi_come_sola_lettura`. Cosa fanno: §6.

In tutto 81 funzioni (contate su `public` il 10/12/2026).

## 5. Regole riga per riga

Ogni tabella ha fino a quattro regole: `leggi`, `crea`/`scrive` (inserire), `modifica`, `cancella` (cancellazione vera). Senza regola, l'operazione è rifiutata. In tutto 120 regole. Le regole decidono con le funzioni di §4.3; alcune cose che una regola non sa fare le controllano i trigger (§6). Il perché delle regole: `MODELLO_E_REGOLE.md`.

### 5.1 Deal e azioni

| Tabella | Chi vede | Chi inserisce | Chi modifica | Chi cancella davvero |
|---|---|---|---|---|
| `deal` | Livello ≥ 1 | Superamministratore, o a proprio nome dove A4 lo permette | Livello ≥ 2 (in più i controlli del trigger `deal_team`) | Livello ≥ 2, creato da sé (o superamministratore), entro 10 minuti |
| `deal_collaboratore` | Chi vede il deal | Chi gestisce il team | Chi gestisce il team | Chi gestisce il team, o la persona stessa che si toglie |
| `deal_azienda`, `deal_contatto`, `deal_etichetta` | Chi vede il deal | Chi modifica il deal | Chi modifica il deal | Chi modifica il deal |
| `azione` | Chi vede il deal | Chi modifica il deal e ha `crea_azioni` | Chi modifica il deal | Chi modifica il deal, con `elimina_azioni`, entro 10 minuti dalla creazione |
| `azione_contatto`, `azione_azienda`, `azione_collegamento` | Chi vede il deal dell'azione | Chi modifica quel deal | Chi modifica quel deal | Chi modifica quel deal |

### 5.2 Pipeline

| Tabella | Chi vede | Chi inserisce | Chi modifica | Chi cancella |
|---|---|---|---|---|
| `pipeline` | `crm_vede_pipeline_riga` | B1 `tutte`, o `proprie` a proprio nome (non la speciale) | Chi gestisce quella pipeline | B1 `tutte`, o `proprie` su una sua |
| `pipeline_stato` | Chi vede la pipeline | Chi gestisce la pipeline | Chi gestisce la pipeline | Chi gestisce la pipeline |
| `pipeline_categoria` | Chiunque sia entrato | Superamministratore o B2 `assegna`/`tutto` | Superamministratore o B2 `tutto` | Superamministratore o B2 `tutto` |

### 5.3 Aziende e contatti

| Tabella | Chi vede | Chi inserisce | Chi modifica | Chi cancella davvero |
|---|---|---|---|---|
| `azienda`, `contatto` | C1 | C3, a proprio nome (o superamministratore) | C2 | C2, entro 10 minuti dalla creazione |
| `recapito`, `indirizzo`, `valutazione` | Chi vede la scheda | Chi modifica la scheda | Chi modifica la scheda | Chi modifica la scheda |
| `rapporto_social`, `consenso` | Chi vede il contatto | Chi modifica il contatto | Chi modifica il contatto | Chi modifica il contatto |
| `azienda_progetto` | Chi vede l'azienda | Chi modifica l'azienda | Chi modifica l'azienda | Chi modifica l'azienda |
| `azienda_contatto` | Chi vede l'azienda o il contatto | Chi vede entrambi | Chi vede entrambi | Chi vede entrambi |

L'eliminazione nel cestino (impostare `eliminato_il`) è una modifica: la regola la ammette e la controlla il trigger (C4).

### 5.4 Persone e accessi

| Tabella | Chi vede | Chi scrive |
|---|---|---|
| `utente` | Chiunque sia entrato | Inserire, modificare, cancellare: superamministratore (regole del modello di prima, rimaste) |
| `utenza` | La propria; il superamministratore tutte | Superamministratore |
| `utenza_persona` | Le proprie righe; il superamministratore tutte | Superamministratore |
| `pipeline_accesso` | Le proprie; admin e superamministratore tutte | Superamministratore |
| `ruolo_parete` | Chiunque sia entrato | Modifica: superamministratore; nessuno inserisce o cancella |
| `eccezione` | Superamministratore | Modifica: superamministratore; le righe le crea il database |
| `messaggio` | I propri | Modifica (segnare letto): i propri; le righe le crea il database |
| `utente_visibilita`, `utente_pipeline` | La riga propria; admin e superamministratore tutte | Superamministratore |
| `impostazione_utente`, `vista_salvata` | Le proprie | Nessuno |

### 5.5 Sistema

| Tabella | Chi vede | Chi scrive |
|---|---|---|
| `registro` | Superamministratore | Nessuno dalla pagina (lo scrive il database) |
| `import_lotto`, `import_mappa` | Superamministratore | Nessuno dalla pagina (gli script) |
| `azione_tipo` | Tutti | Nessuno |
| `schema_migrazione` | Nessuno (nessuna regola) | Nessuno |
| `api_chiave` | Nessuno (nessuna regola) | Nessuno dalla pagina (le funzioni `crm_api_*`) |
| `collegamento_microsoft`, `evento_outlook` (`outlook_task`: nessuno) | Solo il proprietario (`auth_id = auth.uid()`) | Nessuno dalla pagina (le funzioni dei server) |
| `accesso_microsoft_in_corso` | Nessuno (nessuna regola) | Nessuno dalla pagina |

### 5.6 Interruttori del profilo che il database non applica

- **D2 `tutto`** per chi non è superamministratore: il registro intero lo legge solo il superamministratore; gli altri ricevono comunque il registro «proprio».
- **D3** (vede chi ha eliminato): lo applica solo la pagina (`accessi.js`, `vedeAutori`).
- **D4** (ripristina dal cestino): né il database né la pagina lo guardano. Un ripristino è una modifica del deal, dell'azione o della scheda, e segue le regole di modifica.

## 6. Trigger

91 trigger in tutto (contati su `public` il 10/12/2026, esclusi quelli interni di Postgres).

### 6.1 Versione

`crm_tocca` (prima di ogni modifica) su `utente`, `utenza`, `pipeline_categoria`, `pipeline`, `pipeline_stato`, `azienda`, `contatto`, `deal`, `azione`: tiene `creato_il`, aggiorna `aggiornato_il`, aumenta `versione`.

### 6.2 Registro

`crm_registra` (dopo inserimento, modifica, cancellazione) su 29 tabelle: tutte quelle dei dati e degli accessi tranne `messaggio`, `registro`, `import_lotto`, `import_mappa`, `impostazione_utente`, `vista_salvata`, `schema_migrazione`, `azione_tipo`. Chi ha fatto: la persona dichiarata da uno script (`crm.utente_id`) o la persona dell'utenza entrata davvero (anche in «Vedi come»). Si spegne con `crm.registro = 'no'` (importazioni, conversioni). In modifica scrive una riga per campo cambiato (salta `aggiornato_il`, `versione`, `nome_normalizzato`).

`crm_registro_immutabile` su `registro`: rifiuta modifiche e cancellazioni.

### 6.3 Controlli

| Trigger | Tabella | Cosa controlla |
|---|---|---|
| `deal_controlla` | `deal` | Coerenza tra stato e chiusura, standby (§3.3) |
| `deal_team` | `deal` | Cambio di responsabile (non si toglie senza il nuovo; lo fa chi ha `invita`, un admin che vede il deal, o chi l'ha appena creato; rispetta i veti); cambio di stato (`cambia_stato`); spostamento in una pipeline che il profilo vede; eliminazione nel cestino (vince il ruolo: con un ruolo vale `elimina_deal`, senza ruolo servono profilo ≥ 2 e A5; chi l'ha appena creato sì). Non vale per il superamministratore e per gli script |
| `deal_responsabile_dopo` | `deal` | Nuovo responsabile: messaggio a chi lo gestisce ed eventuale eccezione |
| `deal_collaboratore_veto` | `deal_collaboratore` | Non si ridà un ruolo sotto veto |
| `deal_collaboratore_dopo` | `deal_collaboratore` | Ruolo dato o cambiato: messaggio ed eventuale eccezione |
| `azione_controlla` | `azione` | Direzione, giorno futuro, Revisioni (§3.4) |
| `azione_collegamento_controlla` | `azione_collegamento` | Le due azioni sullo stesso deal |
| `pipeline_stato_forma` | `pipeline_stato` | Forma della pipeline, alla fine della transazione |
| `pipeline_nuova` | `pipeline` | Pipeline nuova (non speciale): chi la crea la riceve in `gestisce`; le utenze con pipeline assegnate e A2 la ricevono al loro livello |
| `pipeline_accesso_controlla` | `pipeline_accesso` | Solo il superamministratore riduce o toglie un'assegnazione data da lui; gli altri allargano, non restringono; compila `dato_da`, `dato_da_super`, `dato_il` |
| `azienda_elimina`, `contatto_elimina` | `azienda`, `contatto` | Eliminazione nel cestino secondo C4 (o appena creata da sé) |
| `crm_vedi_come_sola_lettura` | tutte tranne `schema_migrazione` (39) | In «Vedi come» ogni scrittura è rifiutata |

Vincoli rimandati alla fine della transazione (non trigger, stesso effetto): un solo recapito principale per tipo e per scheda, una sola azienda principale per contatto (migrazione 016).

## 7. Migrazioni

Tutte applicate su `public`, `prova` e `collaudo`; le registra `schema_migrazione`.

| N. | File | Data | Cosa introduce |
|---|---|---|---|
| 001 | `001_persone_pipeline.sql` | 30/11 | `utente`, `utente_visibilita`, `pipeline_categoria`, `pipeline`, `pipeline_stato`; `crm_tocca`; forma della pipeline |
| 002 | `002_deal_anagrafiche.sql` | 30/11 | `azienda`, `contatto`, `azienda_contatto`, `recapito`, `indirizzo`, `valutazione`, `rapporto_social`, `consenso`, `deal` e tabelle legate, `azienda_progetto`; controllo del deal |
| 003 | `003_azioni.sql` | 30/11 | `azione_tipo` (con i 15 tipi), `azione`, `azione_contatto`, `azione_azienda`, `azione_collegamento`; controlli delle azioni |
| 004 | `004_sistema.sql` | 30/11 | `registro` con i trigger, `import_lotto`, `import_mappa`, `impostazione_utente`, `vista_salvata`; RLS accese su tutte le tabelle |
| 005 | `005_accesso_lettura.sql` | 30/11 | Accesso con Supabase Auth, `crm_io`, `crm_collega_utente`, visibilità dei deal, regole di lettura |
| 006 | `006_scrittura.sql` | 30/11 | `crm_salva`, contatori dei codici, regole di scrittura, cancellazione solo entro 10 minuti, `crm_ultima_altrui` |
| 007 | `007_cestino_ripristini.sql` | 30/11 | `crm_cestino_ripristini` |
| 008 | `008_accessi.sql` | 30/11 | `crm_accesso_impostato` (per la funzione dei server `crm-accessi`) |
| 009 | `009_profili.sql` | 30/11 | Permessi per persona su `utente`, `utente_pipeline`, `creato_da` su pipeline, aziende, contatti; visibilità di pipeline e anagrafiche |
| 010 | `010_tipi_utente.sql` | 30/11 | Tipi di utente e altri permessi su `utente`; `crm_registro_mio` |
| 011 | `011_persone_controllo.sql` | 30/11 | Controllo di altre persone, ruolo nel deal, `crm_modifica_deal` |
| 012 | `012_vedi_come.sql` | 1/12 | «Vedi come» in sola lettura (`crm_vedi_come`, trigger di sola lettura su ogni tabella) |
| 013 | `013_utenze_ruoli.sql` | 2/12 | `utenza`, `utenza_persona`, `pipeline_accesso`, `ruolo_parete`, `eccezione`, `messaggio`; `deal_collaboratore.ruolo`; `crm_applica_preset` |
| 014 | `014_conversione_accessi.sql` | 2/12 | Conversione dei dati al modello nuovo degli accessi (utenze, persone gestite, pipeline assegnate) |
| 015 | `015_regole_accessi.sql` | 2/12 | Livelli, parete dei ruoli, regole e trigger del modello nuovo; eccezioni, veto, messaggi; `crm_svuota_cestino`; `crm_deal_altri` svuotata |
| 016 | `016_principale_a_fine_salvataggio.sql` | 4/12 | «Un solo principale» (recapiti, azienda del contatto) controllato alla fine del salvataggio |
| 017 | `017_outlook_calendario.sql` | 6/12 (su `prova` e `collaudo` il 4/12) | Calendario Outlook: `collegamento_microsoft`, `accesso_microsoft_in_corso`, `evento_outlook`, funzioni `crm_ms_*` e `crm_outlook_*` |
| 019 | `019_outlook_un_giro_alla_volta.sql` | 7/12 | `collegamento_microsoft.task_in_corso` e `crm_ms_task_blocca`: un solo giro di scrittura delle task alla volta per persona |
| 020 | `020_outlook_calendari.sql` | 11/12 (su `prova` e `collaudo` il 10/12) | Più calendari Outlook: tabella `calendario_outlook`, `evento_outlook.calendario` e `anche`, `crm_ms_calendari`, `crm_ms_calendario_esito`, `crm_outlook_calendari`, `crm_outlook_calendario_imposta`; `crm_ms_salva_eventi`, `crm_outlook_eventi`, `crm_ms_scollega` riscritte |
| 021 | `021_outlook_calendari_correzione.sql` | 11/12 | `crm_ms_calendari` non si ferma quando il calendario «CRM Citiculture» non è registrato (prova e collaudo); lo riconosce anche dal nome |
| 022 | `022_impostazioni_generali.sql` | 14/12 | `impostazione_generale` (la legge chi è entrato; nessuna scrittura diretta), `crm_impostazioni()` (tutte, in un oggetto) e `crm_imposta(chiave, valore)` (solo il superamministratore, non in «Vedi come», solo chiavi conosciute). Prima chiave: `posta_attiva`, spenta |
| 028 | `028_esporta.sql` | 21/12 (prima su `prova`) | Esportazione in Excel: `utenza.d6_esporta` (`no`, `visibile` di partenza, `tutto`), `crm_esporta_permesso`, `crm_esporta_registra` (riga «esportazione» nel registro), `crm_esporta_tutto` |
| 029 | `029_api.sql` | non ancora applicata | Chiavi API e MCP: `utenza.d7_api` e `utenza.d8_importa` (spenti di partenza), tabella `api_chiave`, `crm_api_permesso`, `crm_api_chiave_nuova`, `crm_api_chiavi`, `crm_api_chiave_revoca`, `crm_api_accesso` |
| 027 | `027_posta_gia_registrata.sql` | 21/12 | `crm_posta_gia`: la mail letta da Outlook che nel deal c'è già come azione Email scritta a mano (stesso verso, stesso oggetto, un interlocutore in comune, entro 36 ore) si aggancia a quell'azione invece di raddoppiarla; l'azione prende i codici della conversazione. Applicata su `prova` e `public` (in `public` tolti i 36 doppioni della prima lettura) |
| 026 | `026_posta_tracciata.sql` | 21/12 | La posta di Outlook nel CRM: `azienda.domini`, `collegamento_microsoft.posta_letta_il`, tabelle `posta` e `posta_esclusa`, funzioni `crm_posta_*` (registra, altre, lista, stato, esclusi, escludi, riammetti, utenti, giro_ok), trigger `azione_posta`; in `public` il giro programmato `crm_giro_posta` (pg_cron ogni ora, la funzione legge alle 8, 12, 15, 17, 20) con la chiave nel Vault. Applicata su `prova` e `public` |
| 025 | `025_mail_del_collega.sql` | 21/12 | Trigger `azione_mail_altrui`: la mail mandata dal CRM da un collega non si modifica né si elimina (possono l'autore e il superadmin; la programmata passa a completata da sola). Applicata su `prova` e `public` |
| 024 | `024_azione_posta.sql` | 18/12 | `azione.posta`: A, Cc, modo, ora della programmata e codici della conversazione della mail mandata dal CRM. Applicata su `prova`, `collaudo` e `public` |
| 023 | `023_firme.sql` | 18/12 | `firma` e la firma di partenza per ogni persona (`crm_firma_base(nome, ruolo, telefono)`, sul modello di quella di Caterina); `crm_firme()` (le mie, la predefinita prima; crea quella di partenza a chi non ne ha mai avuta una), `crm_firma_salva`, `crm_firma_elimina` (resta con la data). Non si leggono le firme degli altri; in «Vedi come» non si scrive. Ruolo e telefono di Paolo, Caterina e Luca messi come dati, fuori dalla migrazione |
| 018 | `018_outlook_scrittura.sql` | 7/12 | Outlook in scrittura: `azione.outlook_evento`, `evento_outlook.partecipanti`, `collegamento_microsoft.calendario_crm`, tabella `outlook_task`, funzioni delle task e dell'evento nuovo |

Le funzioni riscritte più volte valgono nell'ultima versione: per le regole di oggi conta la 015.

## 8. Tre schemi

Lo stesso progetto Supabase ha tre schemi con la stessa struttura: `public` (dati veri), `prova` (database delle prove), `collaudo` (copia di `public` per provare le migrazioni sui dati veri). Come si usano, si ricreano e si aggiornano: `VERSIONE_ONLINE.md` §4.

Cosa manca: vedi `CODA_PRODUZIONE.md`.
