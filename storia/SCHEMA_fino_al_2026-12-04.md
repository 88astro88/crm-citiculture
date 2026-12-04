# SCHEMA.md — modello dati del CRM (BOZZA 2, 23/11/2026)

> Questa versione sostituisce la bozza del 20/11 (che prevedeva deal in più pipeline e una pipeline Generica). Decisioni di Paolo del 23/11: **un deal sta in una sola pipeline**, duplicabile in un'altra (la copia è un deal separato); le pipeline sono ambienti di vendita con stati scelti dall'utente; vinto e perso registrano il motivo (e la cifra); la **coltivazione** è rimandata (vedi `COLTIVAZIONE.md`). Il vecchio testo è in `strumenti/SCHEMA_prima_23_11.bak`.

> **Aggiornamento del 29/11/2026 (solo aggiunte: la bozza resta com'è).** Tra il 25 e il 28/11 il programma è andato oltre questa bozza. Le correzioni da portare nello schema sono raccolte in `PASSAGGIO_PYTHON_SUPABASE.md` §5 (tabelle `azione`, `azione_collegamento`, `azione_contatto`, ruolo degli stati, campi nuovi del deal). Nel testo qui sotto ciò che non vale più è segnato tra parentesi, con la data. Il modello com'è oggi nel programma: `MODELLO_E_REGOLE.md`. Copia di prima: `strumenti/doc_prima_29-11/SCHEMA.md`.

Stato: **bozza da rivedere**. Non è ancora stato creato nulla su Supabase.
Proprietario di questo file: la chat "Modello". Le altre chat lo leggono, non lo modificano.
Database: Postgres su Supabase (EU). Tabelle con colonne vere e tabelle di giunzione, non blocchi JSON.

## 1. Principi

1. **Un deal sta in una sola pipeline**: `pipeline_id` e `stato_id` stanno sul deal. **Duplicare** crea un nuovo deal in un'altra pipeline, con `copia_di_deal_id` che punta all'originale; **spostare** cambia `pipeline_id` e `stato_id` dello stesso deal. In entrambi i casi chi sposta decide cosa si porta dietro (responsabile, collaboratori, referenti).
2. **Pipeline = ambiente di vendita**, con nome e stati scelti dall'utente: righe in `pipeline_stato` (nome, ordine, tipo `aperto` | `vinto` | `perso`), modificabili, eliminabili, riordinabili. Gli stati aperti vengono prima dei vinti e dei persi.
3. **«Non assegnati»** è una pipeline speciale (`speciale = true`, una sola): non si elimina né si rinomina, e riceve i deal di una pipeline eliminata (che non vengono mai cancellati). Prima si chiamava «Senza etichetta».
4. **Vinto e perso sono chiusure con dati**: motivo obbligatorio (max 300 caratteri); per il vinto anche la cifra. Riaprire un deal toglie la chiusura.
5. **Tempo nello stato**: `stato_dal` sul deal, aggiornato a ogni cambio di stato.
6. **Codici univoci** leggibili (vedi §3.6), oltre all'id interno.
7. **Ogni riga ha `creato_il`, `aggiornato_il`, `versione`**: la `versione` serve al salvataggio ottimistico (due persone che modificano lo stesso deal: il secondo salvataggio viene rifiutato e riproposto con i dati nuovi).
8. **Storico di tutte le modifiche** in una tabella sola (§3.9): serve anche per annulla e per sapere chi ha fatto cosa.

## 2. Come stanno oggi i 389 deal (dal file `crm_dati.js`)

- 384 deal in 1 pipeline, 4 in 2, 1 in 4 (BasicNet): in Mokapen un deal può avere più etichette. **Regola di prima importazione**: i 5 deal con più di una pipeline (BasicNet, Gruppo Iren, AROL SPA, Endurance Overseas, EGO Energy) si mettono da parte e si valutano uno a uno alla fine, per decidere in quale pipeline stanno e quali duplicare. **(Superato il 25/11: nel programma i 5 deal sono stati separati, un deal per pipeline, con 7 copie; i deal sono 396. La valutazione uno a uno resta da fare al momento dell'importazione nel database.)**
- 344 deal non hanno etichetta: stanno in **Non assegnati**, in attesa di decidere la coltivazione.
- Pipeline presenti: PIACENZA 22, SAN LUIGI 19, GENERALE 6, GENOVA 4, POLITECNICO 1, Non assegnati 344.
- 13 deal senza azienda, 13 senza contatto, 8 con 2 contatti, 1 con 3. 18 hanno collaboratori.
- Stato unico per deal (Mokapen): all'import va sullo stato con lo stesso nome nella pipeline di destinazione, altrimenti sul primo stato dello stesso tipo.
- `esito` (aperto/vinto/perso) si **deriva dal tipo dello stato** del deal.
- `azioni` sono note/attività con testo, data e stato fatta/da_fare: diventano righe di `azione`.
- `prio` resta nel file ma viene ignorato (campo tolto).
- Origini: LinkedIn Outreach 200, PhantomBuster 100, D1 59, vuoto 25, D1+PhantomBuster 3, Elite 1, TEST-owner-cascade 1 (da escludere all'import).

## 3. Tabelle

### 3.1 Persone e accessi
- `utente`: id, codice, nome, sigla, email, ruolo (`superadmin` | `utente`), attivo. Oggi: PA, LB, AC, CM, MF.
- `impostazione_utente`: utente_id, chiave, valore (jsonb). Per esempio il tema.
- `vista_salvata`: id, utente_id, area (`deal`|`contatti`|`aziende`), nome, definizione (jsonb: filtri, raggruppamenti, ordinamento, vista).
- Il login vero arriva dopo; nel frattempo una chiave condivisa e la scelta dell'utente all'avvio.

### 3.2 Pipeline
- `pipeline`: id, codice, nome (unico, senza il carattere `|`), **categoria_id** (vuota = nessuna), speciale (bool), ordine, attiva, colore. `pipeline_categoria`: id, nome (unico), ordine; di partenza Adozione, Location, Formazione, se ne possono creare altre. La pipeline è l'ambiente di vendita (es. PIACENZA) e il suo nome è l'etichetta mostrata sui deal; la categoria raggruppa pipeline dello stesso tipo (decisione 25/11). Vincolo: **una sola** con `speciale = true` (Non assegnati).
- `pipeline_stato`: id, pipeline_id, nome (unico dentro la pipeline), ordine, tipo (`aperto`|`vinto`|`perso`). Vincoli: ogni pipeline ha **almeno uno stato per tipo**; gli aperti precedono gli altri; **uno stesso nome di stato ha lo stesso tipo in tutte le pipeline** (limite del programma attuale, da rivedere se serve). **(Aggiunta 25 e 28/11: il primo stato è il Prospect e il secondo è «Attivati», tutti e due aperti e obbligatori; ogni pipeline ha esattamente uno stato di win e uno di fail.)**
- Eliminare uno stato con deal dentro richiede di scegliere in quale stato spostarli. Eliminare una pipeline sposta i suoi deal in Non assegnati (stato abbinato per nome, altrimenti per tipo).

### 3.3 Deal
- `deal`: id, **codice**, idm (id Mokapen, per import/export), titolo, **pipeline_id**, **stato_id**, **stato_dal**, resp_utente_id, origine, descrizione, scadenza, **chiusura_motivo**, **chiusura_importo** (solo per i vinti), **chiusa_il**, **copia_di_deal_id**, **sospeso** (bool), sospeso_motivo (max 300), sospeso_da, sospeso_il, creato_il, aggiornato_il, versione.
  - Vincoli: se `sospeso` allora `sospeso_motivo` non vuoto; se lo stato è `vinto` o `perso` allora `chiusura_motivo` non vuoto, e per `vinto` anche `chiusura_importo` (anche 0); `stato_id` appartiene a `pipeline_id` (vincolo composto).
  - Il **titolo** deve dire a cosa serve il deal (con più deal per azienda il solo nome dell'azienda non basta).
  - `posizione` (ordine manuale nella colonna) sta sul deal.
  - **(Aggiunta 29/11.)** `scadenza` nel programma non è più un campo: è la data della prossima azione da fare. Servono in più lo stato da cui il deal è stato chiuso (per riaprirlo lì) e l'azione o la nota che ha generato il fail. «Sospeso» a video si chiama «Standby».
- `deal_collaboratore`: deal_id, utente_id.
- `deal_azienda`: deal_id, azienda_id. `deal_contatto`: deal_id, contatto_id, principale (bool).
- `deal_etichetta`: deal_id, etichetta_id. `etichetta`: id, nome. Le etichette di Mokapen diventano pipeline; la tabella resta per etichette libere.

### 3.4 Aree Contatti e Aziende (relazioni molti-a-molti)
- `azienda`: id, codice AZ-…, nome, nome_normalizzato, tipo (`Cliente`|`Prospect`|`Fornitore`|`Partner`|`Istituzione`; elenco da rivedere), settore, dimensione (`micro`|`piccola`|`media`|`grande`), fatturato, origine, resp_utente_id, descrizione, note, lotto (data), affidabilita, fonte, fonte_il, idm (id Mokapen), creato_il, aggiornato_il, versione.
- `contatto`: id, codice CT-…, nome, cognome, saluto, **data_nascita**, lingue, origine, resp_utente_id, descrizione, note, priorita_dato (`A`|`B`|`C`), affidabilita, fonte, fonte_il, da_cercare (bool), non_reinviare (bool), non_reinviare_motivo, idm, creato_il, aggiornato_il, versione.
- **`valutazione`** (azienda e contatto, stessa tabella): oggetto_tipo (`azienda`|`contatto`), oggetto_id, **pertinenza**, **potenziale**, **raggiungibilita** (ciascuno intero da 1 a 5, vuoto = non valutato; vincolo `between 1 and 5`), valutato_da, valutato_il. Il totale è il **prodotto** dei tre voti (da 1 a 125, solo se i tre voti ci sono) e si calcola, non si memorizza (decisione di Paolo del 24/11). Più avanti si può tenere lo storico delle valutazioni.
- `azienda_contatto`: azienda_id, contatto_id, **ruolo** (il ruolo sta qui, non sul contatto), principale (una sola per contatto), attivo, dal, al.
- `recapito`: id, azienda_id **oppure** contatto_id, tipo (`email`|`email_gen`|`cell`|`tel`|`centr`|`sito`|`linkedin`|`sales`|`cerca`|`facebook`|`instagram`|`x`|`altro`), valore, valore_normalizzato, principale (uno per tipo).
- `indirizzo`: id, azienda_id **oppure** contatto_id, tipo (sede legale, operativa…), via, cap, citta, provincia, regione, paese. *(v1 dell'app: un solo indirizzo per azienda nei campi della scheda.)*
- `rapporto_social`: utente_id, contatto_id, canale, grado (1|2|3), richiesta_stato (`da_inviare`|`attesa`|`accettata`|`rifiutata`), richiesta_il. Dato del rapporto utente↔persona.
- `consenso`: contatto_id, tipo, si_no, data. *(i 4 consensi di Mokapen vanno ancora nominati; l'app usa Privacy, Marketing, Newsletter, Terzi come nomi provvisori.)*
- `azienda_progetto`: azienda_id, pipeline_id, stato (`candidata`|`lavorata`|`scartata`|`esclusa`), motivo. Sostituisce i fogli «Serbatoio» ed «Esclusi (dedup)» di Caterina.
- Vincolo di unicità proposto: contatto = nome+cognome+azienda e/o URL LinkedIn normalizzato; azienda = nome normalizzato + sito (controllo a mano all'inizio).
- Prima importazione: i legami azienda↔contatto si ricavano dai deal con **una sola azienda** (tutti i suoi contatti vengono legati a quella azienda); i deal con più aziende non generano legami (da assegnare a mano). I nomi dei contatti si dividono in nome e cognome (ultima parola = cognome): da rivedere.
- Elenchi con filtri e sottoelenchi (i deal di un'azienda, i contatti di un deal) sono query su queste giunzioni.

### 3.5 Azioni (lista trasversale)
**(Superato il 25–27/11: vedi «Azioni (activity log + task)» più sotto e, per lo stato di oggi, `PASSAGGIO_PYTHON_SUPABASE.md` §5.2. In particolare: le azioni stanno sempre su un deal; gli stati sono da fare / completata; le annullate non esistono, si eliminano.)**
- `azione_tipo`: id, codice, nome, descrizione, attiva. È il **catalogo** delle azioni.
- `azione_effetto`: azione_tipo_id, pipeline_id (null = ogni pipeline), stato_destinazione_id, modalita (`automatico`|`proposto`). Dice che cosa succede allo stato quando l'azione viene completata.
- `azione`: id, **codice**, tipo_id, deal_id (null se non legata a un deal), contatto_id/azienda_id (null), testo, stato (`aperta`|`fatta`|`annullata`), scadenza, assegnata_a, creata_da, completata_il, completata_da.
- Le note e attività di Mokapen entrano come azioni di tipo "Nota/attività".

### 3.6 Codici
- Sequenze per tabella, con prefisso: `DL-` deal, `CT-` contatti, `AZ-` aziende, `AC-` azioni.
- I deal importati **mantengono** il codice attuale (`DL-052780`, cioè prefisso + id Mokapen); i nuovi partono da una sequenza **sopra il massimo**, così non collidono. L'id Mokapen resta in `idm`.
- Il codice non cambia mai, anche se il record viene spostato o riclassificato.

### 3.7 Import / export
- `import_lotto`: id, fonte, file, eseguito_il, eseguito_da, righe_lette, righe_nuove, righe_aggiornate, righe_scartate, note.
- `import_mappa`: fonte, id_esterno, tabella, record_id. Serve a riconoscere un record già visto e ad aggiornarlo invece di duplicarlo.
- Regole già decise: i deal con più pipeline in Mokapen si valutano uno a uno alla fine (vedi §2); `Sospeso` si assegna solo ai deal volutamente sospesi; in export verso Mokapen una copia in un'altra pipeline è un deal a sé.

### 3.8 Backup
- Piano gratuito senza backup automatici: copia giornaliera in file (CSV o dump) in una cartella di OneDrive, con data nel nome, tenendo gli ultimi N giorni.

### 3.9 Storico
- `storico`: id, quando, utente_id, tabella, record_id, azione (`crea`|`modifica`|`elimina`), campo, valore_prima, valore_dopo. Alimenta annulla/ripristina e la cronologia nella scheda.

## 4. Regole di coerenza

1. Ogni deal ha **esattamente una** pipeline e uno stato di quella pipeline.
2. `esito` = tipo dello stato.
3. Chiudere (vinto/perso) richiede il motivo (e la cifra per il vinto); riaprire cancella la chiusura.
4. Eliminazione di un deal: soft delete (`eliminato_il`), mai cancellazione fisica da interfaccia.
5. Eliminare una pipeline non elimina deal: vanno in Non assegnati.

## 5. Domande aperte che toccano lo schema

1. **Sospeso o «Da rilanciare / recall 2027»**: un deal in attesa di una data futura è uno stato o resta il flag `sospeso`? (`QUESTIONI_APERTE.md`, punto 2.)
2. **Vinto e perso**: bastano stati + chiusura, o servono tabelle di chiusura a parte? (punto 4.)
3. **Azioni senza deal**: ammesse (attività su un contatto o su un'azienda) o sempre legate a un deal? **(Deciso il 25/11: sempre legate a un deal.)**
4. **Effetti delle azioni**: automatici o solo proposti all'utente? **(Realizzato tra il 25 e il 28/11 come proposta modificabile: su un deal in Prospect un'azione di contatto preseleziona «Attivati»; il fail registrato da un'azione chiude il deal.)**
5. **Codici**: confermi prefisso + numero (`DL-052780`, `CT-000123`)?
6. **Eliminazione**: soft delete per tutti, o i deal creati per errore si possono cancellare davvero?
7. **Coltivazione** (canali di comunicazione, cerchi concentrici, passaggio alla pipeline): da progettare (`COLTIVAZIONE.md`). (29/11: nella lista lavori c'è anche una «sezione Vivaio», voce AL, da discutere.)
8. **Stato con tipo diverso per pipeline**: oggi un nome di stato ha un solo tipo ovunque; serve la tabella `pipeline_stato` con il tipo per pipeline.


## Azioni (activity log + task) — bozza 25/11/2026
Un solo registro per ciò che è stato fatto e ciò che c'è da fare. Dettaglio delle regole in `AZIONI.md`.

**azione_tipo** (lista chiusa, modificabile): id, gruppo (LinkedIn / Facebook / Instagram / Altri canali / Incontri / Altro), nome, natura (invito | messaggio asincrono | comunicazione sincrona | incontro | nota | altro), ha_oggetto, ha_modalita, testo_obbligatorio.

**(Bozza del 25/11. Superati il 27/11: `esito`, `azione_origine_id`; vedi l'aggiornamento del 29/11 in fondo.)**
**azione**: id, tipo_id, direzione (uscita | entrata | NULL per nota/meeting/evento/altro), quando (timestamptz, UTC; mostrato nel fuso dell'utente, predefinito Europe/Rome), deal_id (NULL ammesso), contatto_id (NULL = quelli del deal), azienda_id, assegnata_a (utente), autore (utente), oggetto, testo, modalita (presenza | remoto), durata_min, stato_esecuzione (pianificata | fatta; «non fatta» = pianificata), eseguita_il, prevista_il (data originaria se rimandata/anticipata), n_riprogrammazioni, esito (NULL | attesa | risposta | fail), azione_origine_id (azione in entrata generata dall'esito di una in uscita), derivazione (risposta | fail | nota_fail | forzatura), origine (manuale | importata | regola), annullata (bool) + annullata_il + motivo, creata_il, modificata_il.
Aggiunta 26/11 **(superata il 26/11 pomeriggio e poi il 27/11 per la parte «Ripresa»; il resto vale)**: `ripresa` (NULL | si) per le azioni in entrata; «Da riprendere/Ripresa» è derivato (nessuna azione in uscita o programmata successiva sul deal). «Deal fermo» è derivato (nessuna azione programmata e ultima attività ≥ 14 giorni; escluse sospesi, chiusi e «Non assegnati»). Regole: «in ritardo/programmata» non è un campo salvato (si deriva da quando e dallo stato); le azioni in entrata sono sempre fatte e mai con quando futuro; una fatta non ha quando futuro; il log non si cancella (si annulla con traccia); stato_esecuzione ≠ esito; la scadenza di un deal è la data della prossima azione pianificata (non è più un campo a sé).

**utente** (aggiunte): fuso_orario (predefinito Europe/Rome), fascia_oraria_lavoro.
Indici: (deal_id, quando), (assegnata_a, stato_esecuzione, quando), (contatto_id, quando).
Migrazione da Mokapen: le azioni testuali dei deal diventano `azione` tipo Nota, origine «importata»; «da_fare»/«aperta» → pianificata, «fatta» → fatta.

Aggiunte a **azione** (25/11, sera): retroattiva (bool: registrata o spostata a un giorno passato), registrata_retro_il (timestamptz). `deal_id` diventa NOT NULL (le azioni sono sempre su un deal).

Aggiunta 26/11 (pomeriggio) **(dal 28/11 si chiama «Variazione manuale»)**: tipo di azione di sistema `forz` («Cambio di rotta», gruppo Sistema): `direzione` NULL, `oggetto` = titolo della casistica, `mod` = «Da … a …», `testo` = motivo (obbligatorio), campo `fz {k, da, a}` (k = casistica: chiuso, prospect, pipeline, risposta_annullata, fail_annullato…). Si crea solo da eventi automatici, è immutabile e non conta come attività commerciale. Nel passaggio a Supabase: tipo non selezionabile dall'interfaccia, scritto solo da trigger/funzioni server, con l'utente che ha scatenato l'evento (vedi il log di audit in QUESTIONI_APERTE).

Aggiunta 26/11 (pomeriggio) **(superata il 27/11: `chiusa` e `chiusa_da` non esistono più, valgono i collegamenti)**: per le azioni in entrata non esiste più `ripresa`; lo stato è la coppia `completata` + `chiusa` (NULL | followup | fail) con `chiusa_da` (id dell'azione di follow-up). Una ricevuta aperta (`completata` falso) è «In attesa di risposta». «Sospeso» si chiama «Standby» solo nell'interfaccia: il campo `sospeso` / `sospeso_motivo` può restare com'è o diventare `standby` / `standby_motivo`.

## Aggiornamento 29/11/2026 — cosa il programma fa oggi e questa bozza non dice

Verificato sul codice. Le tabelle proposte sono in `PASSAGGIO_PYTHON_SUPABASE.md` §5; qui l'elenco delle differenze.

1. **Collegamenti tra azioni** (27/11): lo stato «gestita» non è un campo ma l'esistenza di un'azione successiva collegata (campo `lega` nel programma). Serve una tabella `azione_collegamento`. **Superati** nella bozza qui sopra: `esito`, `azione_origine_id`, `ripresa`, la coppia `completata` + `chiusa` con `chiusa_da`, «Da riprendere / Ripresa».
2. **Stato dell'azione**: solo da fare / completata. In ritardo, programmata, manca follow-up, attende risposta, esito: tutti calcolati.
3. **Più contatti per azione**: serve `azione_contatto`.
4. **Data presunta** (28/11): un segno sulle azioni importate senza data.
5. **Variazione manuale** (28/11): nuovo nome del «Cambio di rotta»; casistiche di oggi: deal chiuso riaperto o con esito cambiato, ritorno in Prospect, cambio di pipeline, standby messo e tolto, azione annullata, azione riaperta.
6. **Stati obbligatori** (25 e 28/11): Prospect, «Attivati», uno di win, uno di fail: conviene un `ruolo` sulla riga dello stato.
7. **Deal**: stato di prima della chiusura; azione che ha generato il fail; scadenza calcolata.
8. **Registro di chi ha fatto cosa** e **fusi orari per utente**: requisiti del 25 e 26/11, descritti in `PASSAGGIO_PYTHON_SUPABASE.md` §8 e §9.

## Aggiunta 30/11/2026 — tabelle scritte per Supabase

Le tabelle vere sono nelle migrazioni `strumenti/supabase/migrazioni/001…004` (fanno fede loro; questa bozza resta com'è). Differenze rispetto al testo qui sopra e a `PASSAGGIO_PYTHON_SUPABASE.md` §5:
1. Id interni `bigint`; codici `DL-` deal, `CT-` contatti, `AZ-` aziende, **`AC-` azioni** (scelta di Paolo del 30/11). Gli id del browser e i nomi delle anagrafiche restano in `import_mappa`.
2. **Cestino**: nessuna tabella; colonne `eliminato_il / _da / _motivo` su deal, azienda, contatto (`eliminata…` su azione).
3. In più: `utente_visibilita`, `azione_azienda` (un'azione ha anche aziende, `az[]`), `deal_contatto.ordine`, `deal_azienda.ordine`, `utente.auth_id` (per il login vero).
4. `valutazione` ha `azienda_id` oppure `contatto_id` (non `oggetto_tipo`/`oggetto_id`), così il database controlla i riferimenti.
5. Deal chiusi importati da Mokapen (62) senza motivo: ammessi; il motivo è obbligatorio quando cambia l'esito.
6. `registro` scritto da trigger su tutte le tabelle dei dati; RLS attivo su tutte le tabelle, senza regole (accesso via API chiuso fino al passo 4).

## Aggiunta 30/11/2026 (sera) — accesso e scritture

Migrazioni `005_accesso_lettura.sql` (accesso con Supabase Auth, regole di lettura come `vede()`, registro che sa chi scrive dall'accesso, `crm_deal_altri`) e `006_scrittura.sql` (`crm_salva`, regole di scrittura, contatori `crm_seq_deal|azione|azienda|contatto` per i codici, `crm_vede_deal_riga`, `crm_ultima_altrui`, completate e ricevute mai in un giorno futuro in ora di Roma). Applicate a `prova` e a `public`. Descrizione in `ARCHITETTURA.md` §15.1.

Aggiunta 30/11/2026 (sera): migrazione `007_cestino_ripristini.sql`, funzione `crm_cestino_ripristini()` (ripristini del cestino ricostruiti dal registro, filtrati per visibilità). Applicata a `prova` e `public`.

Aggiunta 30/11/2026 (notte): migrazione `008_accessi.sql`, funzione `crm_accesso_impostato(email, auth_id, da, creato)` (solo chiave di servizio: la chiama la funzione dei server `crm-accessi`). Applicata a `prova` e `public`.

Aggiunta 30/11/2026 (notte): migrazione `009_profili.sql`: permessi su `utente` (`profilo`, `deal_visibilita`, `pipeline_visibilita`, `pipeline_gestione`, `anagrafiche_visibilita`, `crea_deal`), tabella `utente_pipeline`, `creato_da` su `pipeline`, `azienda`, `contatto`; regole riga per riga rifatte per pipeline, stati, categorie, deal (creazione), contatti, aziende e ciò che ne dipende; `crm_salva` con `utente_pipeline`; trigger di controllo security definer. Applicata a `prova` e `public`.

Aggiunta 30/11/2026 (notte tardi): migrazione `010_tipi_utente.sql`: `utente.profilo` rinominata `tipo_utente` (superadmin, admin, referente, utente, freelance, personalizzato); colonne nuove `utenti_gestione`, `registro_visibilita`, `da_sistemare`, `cestino_autori`; `crm_admin()` legge `utenti_gestione`; funzione `crm_registro_mio()` (registro proprio, autore nascosto se superamministratore). Applicata a `prova` e `public`.

Aggiunta 30/11/2026 (notte tardi): migrazione `011_persone_controllo.sql`: `utente_visibilita` vuol dire «controllo» (l'utenza agisce da responsabile sui deal delle persone controllate); funzioni `crm_modifica_deal_riga`, `crm_modifica_deal`; scrittura di deal, legami del deal, azioni e legami delle azioni solo con il permesso di modifica (a supporto = sola lettura); `crm_vede_deal_riga` e `crm_registro_mio` con le persone controllate. Applicata a `prova` e `public`.

Aggiunta 1/12/2026: nessun cambio di struttura. Dati di `public` sostituiti con la ricarica da Mokapen (`import_lotto` con fonte `mokapen`, corrispondenze in `import_mappa` con `id_esterno` = `mokapen:<id>`; azioni `mokapen:AC-…`).

Aggiunta 1/12/2026 (migrazione 012, «Vedi come»): funzioni `crm_io_vero()`, `crm_vedi_come()` (intestazione `x-crm-vedi-come`, solo superadmin), `crm_io()` ridefinita come `coalesce(crm_vedi_come(), crm_io_vero())`; nove funzioni di regola leggono l'utente da `crm_io()`; trigger per istruzione `crm_vedi_come_sola_lettura` su tutte le tabelle (scritture rifiutate in «Vedi come»). Nessuna tabella o colonna nuova.

Aggiunta 4/12/2026: nessun cambio di struttura. Dati: 285 deal spostati dalla pipeline «Non assegnati» alle pipeline vere; prime righe nella tabella `indirizzo` (66 aziende, città e provincia).

Aggiunta 4/12/2026 (migrazione 016): in `recapito` i vincoli `recapito_principale_ct` e `recapito_principale_az`, in `azienda_contatto` `azienda_contatto_principale`, da indici unici parziali a vincoli di esclusione rimandati alla fine della transazione (stessa regola: un solo principale per tipo e per contatto o azienda; una sola azienda principale per contatto).
