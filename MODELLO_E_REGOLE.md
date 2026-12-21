# CRM Citiculture — modello e regole di comportamento

> **Stato dell'arte** — descrive il CRM com'è l'11/12/2026 (codice del ramo `main` con il calendario Outlook, voce 72, e database `public` con le migrazioni 001–021), riscritto leggendo codice e database. Non contiene cose da fare (`CODA_PRODUZIONE.md`, `LISTA_LAVORI_CRM.md`) né storia (`storia/`). Versione precedente: `storia/MODELLO_E_REGOLE_fino_al_2026-12-04.md`.

Questo documento dice **cosa si può e non si può fare** e **come si calcolano** stati, etichette e permessi. Ogni regola indica chi la applica: la **pagina** (i file `.js`) o il **database** (vincoli, trigger, regole di riga). Online valgono tutte e due: se la pagina lascia passare una cosa che il database rifiuta, il salvataggio non avviene e compare «NON SALVATO».

Altri documenti: cosa si vede sullo schermo in `DOCUMENTO_GENERALE_CRM.md`; come è fatto il codice in `ARCHITETTURA.md`; tabelle, funzioni e regole di riga una per una in `SCHEMA.md`; Cloudflare e Supabase in `VERSIONE_ONLINE.md`.

---

## 1. Le cose di cui parla il CRM

| Cosa | Che cos'è | Dove sta nel database |
|---|---|---|
| **Deal** | una trattativa con un'azienda | `deal` (codice `DL-` + 6 cifre) |
| **Pipeline** | un percorso di stati in cui sta un deal | `pipeline`, `pipeline_stato`, `pipeline_categoria` |
| **Azione** | una cosa fatta o da fare su un deal (email, telefonata, nota…) | `azione` (codice `AC-`), `azione_collegamento`, `azione_tipo` |
| **Azienda** | un'organizzazione | `azienda` (codice `AZ-`) |
| **Contatto** | una persona di un'azienda | `contatto` (codice `CT-`), `azienda_contatto` |
| **Persona** | chi lavora nel CRM (responsabile, collaboratore…) | `utente` |
| **Utenza** | un accesso al CRM (email e password) | `utenza`, `utenza_persona` |
| **Registro** | ogni modifica, campo per campo | `registro` |
| **Cestino** | ciò che è stato eliminato, ripristinabile | colonna `eliminato_il` sulle tabelle |

Tutte le scritture della pagina online passano da **una sola funzione** del database, `crm_salva`: o va a buon fine tutto il pacchetto, o niente. Se un altro ha modificato la stessa riga nel frattempo, il database risponde `CONFLITTO`; se manca il permesso, `PERMESSO`.

---

## 2. Deal

### 2.1 Campi

| Campo | Regola | Chi la applica |
|---|---|---|
| Titolo | obbligatorio | pagina (`crm.js` `schSalva`), database (vincolo) |
| Pipeline e stato | uno stato della pipeline del deal | pagina, database |
| Responsabile | una persona; può mancare solo alla nascita (§2.4) | pagina, database (`crm_controlla_team_deal`) |
| Collaboratori e a supporto | persone del team, una sola posizione per persona | pagina (`crm.js` `teamH`), database (`deal_collaboratore.ruolo`) |
| Azienda | **una sola** per deal | pagina (`crm.js`, finestra azienda e contatti `ACE`) |
| Contatti | quanti si vuole | pagina |
| Origine, descrizione | testo libero | — |
| Scadenza (`fine`) | una data, facoltativa | pagina |
| Obiettivo | euro, intero, almeno 0 | pagina, database |
| Standby | motivo obbligatorio, fino a 300 caratteri | pagina, database |
| Chiusura | motivo obbligatorio (fino a 300 caratteri); se vinto anche la cifra (almeno 0) | pagina (`chiediChiusura`), database (`crm_controlla_deal`) |
| Creato da | chi l'ha creato | pagina, database (deve essere chi scrive) |

Il **tempo nello stato** si conta in giorni dalla data in cui il deal è entrato nello stato (`crm.js` `giorniStato`); se manca, dalla data di aggiornamento o di creazione del deal.

### 2.2 Creazione

- Si crea un deal solo se il profilo lo permette (interruttore A4, §11.6) e solo nelle pipeline dove il profilo lo permette (`accessi.js` `puoCreareIn`; database `crm_puo_creare_deal_in`).
- Nel modulo si sceglie pipeline e stato: **qualunque stato** della pipeline. Se si sceglie Vinto o Perso, chiede motivo (e cifra) come una chiusura (`crm.js` `apriNuovo`, `chiediChiusura`).
- Il responsabile parte vuoto («—»): va scelto.
- Se mancano azienda o contatti, chiede conferma; i contatti scelti si possono legare all'azienda del deal (`crm.js` `nuovoVerifica`).
- Il deal nasce senza azioni.

### 2.3 Duplicare e copie

**Duplica** (menu del deal) crea un deal nuovo in un'altra pipeline, in uno stato **aperto**, con titolo, azienda, contatti, responsabile e a supporto scelti nella finestra. Azioni, scadenza e standby restano sul deal originale. La copia ricorda da quale deal viene (`copia_di`); le due schede si citano a vicenda. Si duplica solo dove si può creare un deal (`crm.js` `apriSposta`, modo `duplica`).

### 2.4 Responsabile e team

| Posizione | Livello nel deal | Cosa può fare (parete dei ruoli, §11.8) |
|---|---|---|
| **Responsabile** | Gestisce (3) | tutto: modificare, cambiare stato, creare ed eliminare azioni, eliminare il deal, invitare, vedere lo storico |
| **Collaboratore** | Modifica (2) | come il responsabile, tranne eliminare il deal e invitare |
| **A supporto** | Vede (1) | solo vedere, storico compreso |

- Ogni persona ha **una sola posizione** nel deal; chi diventa responsabile esce dal team.
- **Cambia il responsabile** chi può invitare (il responsabile), un Admin che vede il deal, il superadmin, oppure chi ha creato il deal nei primi 10 minuti (`accessi.js` `puoResp`; database `crm_controlla_team_deal`).
- **Il responsabile non si toglie**: si cambia solo indicando il nuovo (database).
- Chi **passa la mano** (era responsabile e ne indica un altro) sceglie che cosa diventa: Collaboratore (proposto), A supporto, oppure «Disconnettimi» (`crm.js` `mioRuoloH`). Spostando il deal in un'altra pipeline, chi passa la mano resta collaboratore (`crm.js` `spEsegui`).
- **Invita, toglie e cambia posizione** nel team chi gestisce il team (`accessi.js` `gestisceTeam`; database `crm_gestisce_team`): il responsabile, un Admin che vede il deal, il superadmin. Chi non lo gestisce può solo togliere sé stesso.
- Ogni invito manda un **messaggio** alle utenze che gestiscono la persona invitata e, se la posizione dà più di quanto il suo profilo darebbe, apre un'**eccezione** per il superadmin (§11.10).

### 2.5 Eliminazione e ripristino

- **Elimina…** chiede il **motivo** (obbligatorio). Il deal va nel cestino; le copie restano. Subito dopo c'è «Annulla» (`crm.js` `eliminaDeal`).
- Può eliminare (database `crm_controlla_team_deal`, pagina `accessi.js` `puoEliminare`):
  - chi ha una posizione nel deal: solo se la parete lo permette (cioè il responsabile);
  - chi non ha posizioni: profilo almeno Modifica sulla pipeline e interruttore A5;
  - chi l'ha creato, nei primi 10 minuti;
  - il superadmin sempre.
- La **cancellazione vera** di una riga è permessa solo nei 10 minuti dopo la creazione (serve ad «Annulla»); tutto il resto va nel cestino (`eliminato_il`).

---

## 3. Pipeline e stati

### 3.1 Struttura di una pipeline

| Regola | Chi la applica |
|---|---|
| Nome obbligatorio, unico (senza distinguere maiuscole), senza il segno `\|` | pagina (`crm.js` `validaEd`), database |
| Ogni stato ha un tipo: **aperto**, **vinto**, **perso** | pagina, database |
| Il **1° stato** è il Prospect, il **2°** è «Attivati»: tutti e due aperti, si possono rinominare, non eliminare né spostare | pagina, database (`crm_controlla_pipeline`) |
| Esattamente **uno stato di win** e **uno di fail**; ogni pipeline ha i quattro ruoli prospect, attivati, win, fail | pagina, database |
| Gli stati aperti vengono prima dei vinti e dei persi | pagina (`ordina`), database |
| Nomi degli stati unici nella pipeline | pagina, database |
| Uno stesso nome di stato ha lo **stesso tipo in tutte le pipeline** | pagina (`validaEd`) |
| **Durata massima** in giorni (1–998), facoltativa, solo sugli stati aperti dopo il Prospect | pagina, database |

Una pipeline nuova parte dallo **schema base** (Prospect, Attivati, In corso, Vinto, Perso) o dagli stati di un'altra pipeline. **Duplica** copia gli stati senza i deal e dà un nome con un numero.

Eliminando uno stato con dei deal dentro, si sceglie in quale stato spostarli. Rinominare uno stato sposta i deal sul nome nuovo.

### 3.2 «Non assegnati»

È la pipeline **speciale** (una sola, senza categoria): ci stanno i deal senza pipeline. Non si rinomina e non si elimina. Un deal in «Non assegnati» **non è attivo** (§7.4): non ha etichette di lavoro, solo Vinto, Perso o Standby.

### 3.3 Eliminare una pipeline

Chiede conferma e **non si può annullare**. I deal non si eliminano: vanno in «Non assegnati», in uno stato dello stesso tipo, e ognuno riceve una Revisione «Cambio di pipeline» con il motivo scritto in automatico (`crm.js` `eliminaPip`).

### 3.4 Categorie

Lista chiusa, **al massimo 15**, nomi unici, con la maiuscola. Ogni pipeline ne ha una o nessuna. Rinominare una categoria la cambia in tutte le pipeline; eliminarla lascia quelle pipeline senza categoria (`crm.js` `salvaCat`).

### 3.5 Chi gestisce pipeline e categorie

| Cosa | Chi (interruttori in §11.6) |
|---|---|
| Creare una pipeline | B1 «tutte»; oppure B1 «proprie» (la gestisce chi la crea) |
| Modificare stati, nome, categoria | chi gestisce quella pipeline: B1 «tutte» o «modifica», oppure B1 «proprie» per le pipeline create da sé o assegnate con livello Gestisce |
| Eliminare una pipeline | B1 «tutte»; B1 «proprie» per quelle che gestisce |
| Creare categorie | B2 «assegna» o «tutto» |
| Rinominare ed eliminare categorie | B2 «tutto» |

Applicano la pagina (`accessi.js` `puoPipeline`, `puoCategorie`) e il database (regole di riga su `pipeline`, `pipeline_stato`, `pipeline_categoria`).

---

## 4. Cambiare stato e pipeline

### 4.1 Cambiare stato nella stessa pipeline

Si cambia trascinando la tessera, dal menu «Stato» o dalla tendina «Stato del deal» (§5). Serve il permesso «cambia stato» della parete (responsabile e collaboratore; database `crm_controlla_team_deal`).

| Spostamento | Cosa succede |
|---|---|
| da aperto ad aperto | si sposta e basta |
| verso **Vinto** | chiede motivo e cifra (`chiediChiusura`) |
| verso **Perso** | chiede il motivo; il motivo diventa anche una nota sul deal |
| da **chiuso** ad **aperto** | finestra «Attenzione»: il deal si riapre, motivo e cifra registrati si tolgono; chiede perché (obbligatorio, fino a 400 caratteri) e scrive la Revisione «Deal riaperto dopo la vittoria» o «…dopo il fail» |
| da chiuso a **chiuso dell'altro tipo** | finestra «Attenzione» con il perché, poi la chiusura nuova; Revisione «Esito cambiato su deal chiuso» |
| tornare al **Prospect** con comunicazioni già registrate | finestra «Attenzione» con il perché; Revisione «Ritorno in Prospect» |

Il database controlla lo stesso: un deal aperto non ha dati di chiusura; un deal chiuso non è in standby; un perso non ha cifra; quando il tipo di esito cambia servono il motivo e, se vinto, la cifra (`crm_controlla_deal`).

### 4.2 Spostare in un'altra pipeline

Dal menu del deal, «Sposta in altra pipeline» (`crm.js` `apriSposta`, `spEsegui`):

- Le pipeline di arrivo sono quelle che il profilo vede (database: livello di profilo almeno Vede sulla destinazione).
- Si sceglie lo stato di arrivo: uno aperto, oppure Vinto o Perso.
- Si sceglie che cosa il deal si porta dietro: responsabile, a supporto, contatti. Responsabile e team li cambia solo chi può farlo (§2.4).
- **Motivo obbligatorio** (fino a 400 caratteri): diventa la Revisione «Cambio di pipeline».

| Deal prima | Arrivo | Risultato |
|---|---|---|
| aperto o chiuso | stato aperto | aperto; se era chiuso, motivo e cifra si tolgono; se era in standby, torna attivo |
| aperto o chiuso | stato aperto + «In standby» | in standby, con il motivo (obbligatorio) |
| aperto o dell'altro esito | Vinto o Perso | chiuso: chiede motivo (e cifra) |
| già dello stesso esito | Vinto o Perso | resta chiuso, motivo e cifra restano |

### 4.3 Chiusure dal menu del deal

Menu del deal › Stato › Vinto, Perso o Standby: stesse regole del §4.1 e del §6.

---

## 5. La tendina «Stato del deal»

Sta nella scheda del deal e nel pannello azione (`azioni.js` `dealBox`, `gestisciDeal`). Ha quattro voci, che agiscono sull'intero deal:

| Voce | Cosa fa | Quando è spenta |
|---|---|---|
| **Aperto** | su un deal chiuso: lo riapre nello stato da cui era stato chiuso (o nel primo stato aperto), con la finestra «Attenzione»; su un deal in standby: toglie lo standby | — |
| **Standby** | chiede il motivo (§6) | deal chiuso |
| **Vinto** | chiede motivo e cifra | deal chiuso, o pipeline senza stato di win |
| **Perso** | chiede il motivo | deal chiuso, o pipeline senza stato di fail |

Nel modulo di una **nuova azione** c'è un'altra tendina, chiamata anch'essa «Stato del deal», con gli stati della pipeline (`azioni.js` `riempiStato`). Se il deal è nel Prospect e l'azione è un contatto (comunicazione, meeting, evento), propone già il 2° stato («Attivati»); per le note propone lo stato attuale. Si può cambiare.

---

## 6. Standby

- Si mette solo su un deal **aperto**. Chiede sempre il **motivo** (fino a 300 caratteri).
- Mettere e togliere lo standby scrive una Revisione: «Deal in standby» e «Standby tolto» (`azioni.js` `standbyDeal`).
- Un deal in standby non è attivo: niente debiti, niente «Manca follow-up», etichetta «Standby».
- Un deal chiuso non può essere in standby (database).

---

## 7. Azioni

Codice: `azioni.js` (`CRM_AZ`). Database: `azione`, `azione_tipo`, `azione_collegamento`, `crm_controlla_azione`, `crm_controlla_collegamento`.

### 7.1 Tipi (lista chiusa, `TIPI`)

| Gruppo | Tipo | Natura |
|---|---|---|
| LinkedIn | Richiesta di collegamento generica · personalizzata | invito |
| LinkedIn | Messaggio InMail · Messaggio diretto | messaggio |
| Facebook | Richiesta di collegamento | invito |
| Facebook | Messaggio diretto | messaggio |
| Instagram | Richiesta di collegamento | invito |
| Instagram | Messaggio diretto | messaggio |
| Altri canali | Email (con oggetto) · SMS / WhatsApp | messaggio |
| Altri canali | Telefonata | conversazione |
| Incontri | Meeting (con modalità) · Evento | incontro |
| Note | Nota (testo obbligatorio) | solo testo |
| Sistema | **Revisione** | automatica, mai a mano (§8) |

Inviti, messaggi e telefonate sono **comunicazioni**: hanno una direzione, **in uscita** o **in entrata** (ricevuta). Gli altri tipi non hanno direzione (database: la direzione esiste solo per i tipi di comunicazione).

### 7.2 Campi

Tipo, direzione, data e ora (`quando`), deal, contatti, aziende (quella del deal), assegnata a, testo, oggetto (solo email), modalità (solo meeting), stato (DA FARE o COMPLETATA), data di esecuzione (`eseguita`: il momento in cui è stata segnata COMPLETATA, cioè la data di registrazione del completamento; la data in cui l'azione è stata fatta è `quando`), data prevista prima di un completamento (`prev`), segno «inserita retroattivamente», azioni che gestisce (`lega`), origine (`deriv`: risposta, fail, nota del fail), attesa massima (`att`), autore.

### 7.3 Regole di base

1. Un'azione sta **sempre su un deal**.
2. **Data e ora obbligatorie.** L'ora 00:00 vuol dire «solo la data».
3. Lo stato salvato è uno solo: **DA FARE** oppure **COMPLETATA**. Il resto si calcola (§7.4).
4. Una **nuova azione** parte senza tipo (va scelto: «Scegli il tipo…»), in uscita, DA FARE, adesso; l'assegnatario proposto è il responsabile del deal.
5. Salvare **COMPLETATA** una nuova azione (non ricevuta) chiede conferma. Se la data è di un giorno passato l'avviso è uno solo: «Stai per salvare questa azione come COMPLETATA nel passato, il …. Sei sicuro?», con «Sì, completata il …», «No, completata oggi» e «Cambia la data»; lo stesso avviso compare portando a COMPLETATA dal modulo un'azione da fare con data passata (`salvaForm`).
6. Un'azione **in entrata** è sempre COMPLETATA (pagina e database).
7. **Un'azione futura non può essere COMPLETATA.** La pagina lo controlla al minuto e propone «Imposta ad adesso» o «Cambia la data» (`salvaForm`); il database lo controlla al giorno, in ora di Roma (`crm_controlla_azione`). Vale anche per le ricevute.
8. **Data passata**: salvare un'azione con data di un giorno passato, o portarla a un giorno passato dal modulo, chiede conferma e la segna per sempre «Inserita retroattivamente il …».
9. **Data presunta**: un'azione importata senza data ha la data di creazione del deal e il segno «DATA PRESUNTA» (`datAuto`); salvandola dal modulo la data si considera confermata.
10. **Eliminare** un'azione chiede il motivo; l'azione e le risposte o i fail nati da lei si annullano (`ann`) e vanno nel cestino; le azioni che gestiva tornano non gestite; il deal riceve le Revisioni «Azione annullata» e «Azione eliminata» (`eliminaAzione`). Nel pannello «Mostra annullate» le fa rivedere.
11. Database: una Revisione non si modifica; la cancellazione vera di un'azione è solo del sistema o del suo autore nei 10 minuti dopo la creazione. Crea azioni chi ha il permesso «crea azioni» della parete; le elimina chi ha «elimina azioni» (responsabile e collaboratore).
12. **Contatto dell'azione**: uno o più, da quattro scelte: Ultimo contatto, Contatti del deal, Contatti dell'azienda, + Nuovo (crea il contatto, lo lega all'azienda e al deal).
14. **Mail di un collega**: un'azione con la mail mandata dal CRM (`posta`) la modificano, la cambiano di stato o di data e la eliminano solo chi l'ha mandata (l'autore) e il superadmin. Gli altri la vedono e ne registrano l'esito o il follow-up. La mail programmata, passata l'ora d'invio, diventa COMPLETATA da sola per chiunque abbia il CRM aperto (pagina `mailAltrui`; database `crm_controlla_mail_altrui`, migrazione 025).
13. **Attesa massima**: facoltativa, da 1 a 998 giorni; spenta vale 999. Dice dopo quanti giorni un debito diventa «Azione ferma».

### 7.4 Stati calcolati

Un deal è **attivo** se non è in «Non assegnati», è aperto e non è in standby (`dealAttivo`).

| A video | Regola | Funzione |
|---|---|---|
| **DA FARE** | da fare, con data di oggi o futura | `fase` |
| **Programmata** | da fare, non ricevuta, data dopo oggi: conta già come seguito | `progr` |
| **In ritardo** | da fare, data prima di oggi (dal giorno dopo); non esiste per le ricevute | `ritardo` |
| **Gestita** | un'azione successiva la elenca nel suo `lega`, oppure è essa stessa un fail | `gestita` |
| **Manca follow-up** | completata, non ricevuta, non Revisione, non gestita, su deal attivo | `manca` |
| **Attende risposta** | ricevuta non gestita, su deal attivo | `inAp` |
| **Azione ferma** | un debito (In ritardo, Manca follow-up, Attende risposta) aperto da più giorni dell'attesa massima, su deal attivo; si conta dalla data dell'azione, dall'esecuzione o dalla ricezione | `ferma` |
| **Esito** di una comunicazione in uscita completata | Fail se gestita da un fail; Risposta se gestita da una risposta; «In attesa» solo per i messaggi | `esitoDi` |
| **Ricevuta chiusa** | Follow-up se gestita da un'azione; Fail se gestita da un fail | `chiusaDi` |

### 7.5 Follow-up e risposte

1. **Segnare COMPLETATA** un'azione da fare (non ricevuta) su un deal attivo chiede conferma: «per ogni azione completata serve uno step successivo». Con «Sì» si apre subito una nuova azione collegata, con «(Follow-up)» nel titolo.
2. **Completare con il pulsante** («Segna come completata»: interruttore, tasto destro, riquadro In ritardo, trascinamento in «Gestite» sullo stesso giorno) un'azione di un altro giorno chiede la data (`confermaFatta`, `segnaFatta`):
   - azione **passata**: «Sì, completata il …» tiene la sua data; «No, completata oggi» porta la data ad adesso e quella prevista resta in `prev`;
   - azione **futura**: la data diventa adesso (un'azione completata non può essere futura), quella prevista resta in `prev`;
   - trascinata su un altro giorno: vale quel giorno.
   In ogni caso `eseguita` è il momento del clic; se è di un giorno successivo alla data dell'azione, nel dettaglio compare «Segnata COMPLETATA il …» (`compTardi`), salvo che l'azione sia già «Inserita retroattivamente».
3. Una **nuova azione** (non ricevuta) può gestire le azioni non gestite del deal: blocco «Gestisce le azioni precedenti». Le spuntate vanno nel suo `lega`.
4. Una **ricevuta** ha tre scelte: «Lascia in sospeso», «Rispondi» (apre la risposta in uscita già collegata, con «(Rispondi)») e «Fail».
5. Esito di un'uscita completata: due pulsanti, **Collega ▾** (menu con Risposta e Follow-up, ognuna con l'icona del tipo in entrata o in uscita) e **⛔ Fail**; «In attesa» non si scrive più, è lo stato di partenza. **Risposta** registra una ricevuta collegata (solo tipi di comunicazione, data non futura; si può cambiare lo stato del deal ma non metterlo Perso); **Fail** chiede il testo (obbligatorio, fino a 300 caratteri), che diventa il motivo: il deal va nello stato di fail (`apriRisposta`).
6. Togliere una gestione (eliminare l'azione che gestiva, o riaprire un'azione gestita) rimette la precedente non gestita e scrive la Revisione «Azione annullata» o «Azione riaperta».
7. Fail, Vinto e Standby non sono stati dell'azione: sono eventi del deal.

Database: un collegamento unisce due azioni **dello stesso deal** e un'azione non gestisce sé stessa.

### 7.5.1 Posta letta da Outlook (migrazione 026)

1. Il CRM legge la posta in arrivo e inviata di chi ha collegato Outlook: all'apertura (non più di una volta ogni 5 minuti, poi ogni 30 minuti a pagina aperta) e alle 8, 12, 15, 17 e 20 da solo. La prima volta gli ultimi 30 giorni. Ognuno vede solo la propria casella. Outlook non si tocca mai.
2. Non si considerano: la posta interna (solo colleghi o il proprio dominio), le mail mandate dal CRM (stesso codice), quelle già nel CRM e quelle di indirizzi o domini «non tracciati». Una mail già registrata a mano nel deal (azione Email nello stesso verso, stesso oggetto, un interlocutore in comune, entro 36 ore) non si raddoppia: si aggancia a quell'azione (migrazione 027).
3. **Collegamento automatico**: stessa conversazione di una mail del deal, oppure stesso oggetto (senza RE, R, I, FWD, Inoltro… e spazi doppi) con almeno un interlocutore in comune; solo se il deal è uno solo e chi legge può crearvi azioni. Diventa un'azione Email completata del deal, con il testo, i contatti trovati per email e il collegamento alla mail a cui risponde (in entrata è una risposta).
4. **Da collegare (consigliate)**: le altre che toccano un deal per oggetto, email di un contatto o dominio dell'azienda (fino a 8 deal proposti). I domini generici (gmail, libero, PEC…) non valgono; il solo dominio non collega mai da solo.
5. **Altre**, in entrata e in uscita: il resto della posta, letto da Outlook quando si apre la scheda e non salvato; si collega anche da lì.
6. Una mail collegata ha la catena per scollegarla: l'azione va nel cestino e la mail torna in «Da collegare». «Scarta» la manda nella sezione «Mail scartate» del cestino, da cui torna in «Da collegare» o si collega a un deal.
7. «Non tracciare più» un indirizzo o un dominio: vale da quel momento (le collegate restano); l'elenco è di ognuno (il superadmin li vede tutti) e si gestisce da Impostazioni › Posta non tracciata.
8. L'azienda ha il campo «Domini email»; valgono anche i domini delle sue email, del sito e delle email dei suoi contatti. Un deal la cui azienda non ha nessun dominio compare in «Deal incompleti» › «Azienda senza dominio».
9. La prima mail di un deal mandata da Outlook non si gestisce: un deal nuovo si apre dal CRM.

### 7.6 Il pannello azione

Il pannello di un deal mostra il modulo per aggiungere o modificare e la lista delle azioni del deal. Una Revisione si apre solo in lettura. Aspetto e comandi: `DOCUMENTO_GENERALE_CRM.md`.

### 7.7 Area Azioni

L'area si apre sempre su **Agenda task** (nel testo, in breve, «Agenda»); le altre viste sono **Settimana** e **Mese**. L'Agenda task contiene solo le azioni del CRM: gli eventi Outlook si vedono in Settimana e Mese.

- Non compaiono: le Revisioni; le azioni da fare dei deal chiusi; le azioni future, salvo che si chieda di vederle.
- Filtri rapidi: Tutte, In scadenza oggi, **Scadute** (In ritardo o Azione ferma), Senza risposta, Senza follow-up. Filtri laterali: assegnatario, categoria, pipeline, stato, canale, tipo, direzione.
- L'Agenda task mostra al massimo 400 righe.
- Una nuova azione dal «+» parte adesso se il giorno è oggi, alle 09:00 se è un altro giorno.

Trascinamenti, colonne e viste: `DOCUMENTO_GENERALE_CRM.md`.

**Azioni e calendario Outlook** (solo online, con Outlook collegato; decisioni di Paolo del 7/12/2026):
- Un **evento** Outlook non è un'azione e non lo diventa da solo (nemmeno un invito). Diventa azione solo con «Salva come azione»: futuro → DA FARE; passato → COMPLETATA alla data dell'evento, con l'avviso delle azioni completate nel passato (§7.3). Un evento diventato azione non compare più come evento.
- «Nuovo evento» scrive un evento semplice nel calendario principale di chi lo crea, senza promemoria di partenza. Con «Collega a Deal» l'evento resta un evento (non diventa azione): il deal è scritto nel testo dell'evento in Outlook e viene proposto se poi lo si salva come azione. Si può fare anche dall'Agenda task, ma con l'avviso che l'Agenda gestisce solo le task: l'evento si vedrà in Settimana e Mese.
- Il calendario «CRM Citiculture» in Outlook è una copia delle task: le proprie e quelle dei deal di cui si è responsabili assegnate ad altri; completate con «✓»; senza promemoria e «libero». **Comanda il CRM**: ciò che si cambia lì viene riscritto, ciò che si aggiunge lì viene tolto. Da Outlook al CRM non torna nulla.

### 7.8 Etichetta del deal

Ogni deal ha al massimo **un'etichetta** (`azioni.js` `etichettaDeal`), calcolata in quest'ordine; vince la prima che vale.

| Ordine | Etichetta | Quando |
|---|---|---|
| 1 | **Vinto** | stato di tipo vinto |
| 2 | **Perso** | stato di tipo perso |
| 3 | **Standby** | deal in standby |
| — | nessuna | deal non attivo (per esempio in «Non assegnati») |
| 4 | **CHECK DATE** | scadenza del deal superata, **ma c'è un'azione in agenda** |
| 5 | **DEAL SCADUTO** | scadenza superata, nessuna azione in agenda |
| 6 | **DEAL FERMO** | nessuna azione in agenda e giorni nello stato oltre la durata massima dello stato |
| 7 | **Azione ferma** · **Attende risposta** · **In ritardo** · **Manca follow-up** | il debito dell'**ultima azione** (la più recente per data, escluse Revisioni e annullate), in quest'ordine |
| 8 | **Manca follow-up** | l'ultima azione non ha debiti, non è programmata, e il deal non ha più nulla in programma né ricevute aperte (`senzaSeguito`) |

**In agenda** (`inAgenda`): la prima azione del deal da fare, non ricevuta, non Revisione, con data da oggi in poi.

Nella scheda del deal, DEAL SCADUTO e DEAL FERMO mostrano l'invito «Fissa un'azione»; CHECK DATE mostra «Sposta la scadenza» (`blocco`).

---

## 8. Revisione

La **Revisione** è un'azione di sistema (tipo `forz`) che resta nello storico del deal quando succede qualcosa fuori dal flusso normale. Nasce solo in automatico, porta il motivo scritto da chi ha agito, **non si modifica** (pagina e database) e non conta come ultima azione.

| Revisione | Quando nasce |
|---|---|
| Deal riaperto dopo la vittoria · dopo il fail | da chiuso ad aperto (§4.1) |
| Esito cambiato su deal chiuso | da vinto a perso o viceversa |
| Ritorno in Prospect | Prospect con comunicazioni già registrate |
| Cambio di pipeline | spostamento in altra pipeline, o pipeline eliminata |
| Deal in standby · Standby tolto | §6 |
| Azione annullata · Azione eliminata · Azione riaperta | §7.3, §7.5 |

---

## 9. Contatti e aziende

Codice: `anag.js` (`CRM_ANAG`). Campi uno per uno: `CAMPI_CONTATTI_AZIENDE.md`.

| Cosa | Regola |
|---|---|
| Azienda | nome; tipo (Cliente, Prospect, Fornitore, Partner, Istituzione); dimensione (Micro, Piccola, Media, Grande); settore; fatturato (euro, almeno 0); sito; **un indirizzo** (indirizzo, CAP, città, provincia, paese) |
| Contatto | nome, cognome, saluto, data di nascita, lingue; priorità del dato A (verificato), B (da riverificare), C (da verificare); «Profilo LinkedIn da cercare»; «Non reinviare» con motivo |
| Valutazione | tre voti da 1 a 5: pertinenza, potenziale, raggiungibilità; il totale è il prodotto (1–125), solo se ci sono tutti e tre |
| Recapiti | tipi: email, email generica, cellulare, telefono fisso, centralino, sito, LinkedIn profilo, Sales Navigator, link di ricerca LinkedIn, Facebook, Instagram, X, altro. **Un solo principale per tipo**: segnarne uno toglie il segno agli altri dello stesso tipo (pagina; database con controllo a fine salvataggio) |
| Legami azienda–contatto | ruolo, «lavora ancora qui», dal–al; un contatto ha **una sola azienda principale** (pagina e database) |
| Rapporto LinkedIn per persona del team | grado 1°–3°, richiesta (da inviare, in attesa, accettata, rifiutata), data |
| Consensi | quattro caselle provvisorie |
| Responsabile, origine, descrizione, note | persona o testo libero |

- Un deal **senza azienda e senza contatto può stare solo nel primo stato della pipeline («Prospect»)** finché qualcuno non gliene mette uno (pagina): nasce solo lì; non passa ad altri stati, Vinto e Perso compresi, né con il trascinamento né dalla scheda, dal menu, dalle azioni o spostandolo in un'altra pipeline («Un deal senza azienda e senza contatto può stare solo in «Prospect»: aggiungi prima un'azienda o un contatto»); in modifica non si tolgono entrambi a un deal che sta in un altro stato. Può tornare in Prospect. Lo standby resta possibile. La tessera segnala i deal senza contatto o senza azienda con i bollini. Se manca uno dei due, la creazione chiede conferma.
- Un deal ha **una sola azienda**. Quando il deal ha una sola azienda, i suoi contatti risultano legati a quell'azienda, salvo che il legame sia stato tolto (un «no» si registra come legame tolto).
- Collegare un nome che non esiste non lo crea: va creato prima nella sua area.
- Due schede con lo stesso nome: il programma avvisa «Esiste già…», non impedisce.
- **Eliminare** chiede conferma (senza motivo): la scheda va nel cestino, i deal restano e il nome resta scritto nei deal.
- Chi vede, modifica, crea ed elimina: §11.5.

---

## 10. Principi che valgono ovunque

1. **Niente si perde**: eliminare manda nel cestino; ogni scrittura resta nel registro, che non si modifica.
2. **Ogni forzatura ha un motivo**, che resta nello storico come Revisione.
3. **Subito dopo ogni operazione c'è «Annulla»**.
4. **Le chiusure hanno sempre un motivo**; il vinto anche la cifra.
5. **Un'azione fatta chiede il passo successivo** (§7.5).
6. **Pagina e database dicono le stesse regole**; quando non coincidono, vince il database.

---

## 11. Utenti e accessi

Online vale il **modello degli accessi** delle migrazioni 013–015, applicato dal database e ripetuto dalla pagina in `accessi.js` (`CRM_ACC`). La pagina aperta dal disco, senza database, usa le regole più semplici di `utenti.js` (`CRM_UT`), descritte al §11.17.

### 11.1 Utenze e persone

- Una **persona** è chi compare nel CRM (responsabile, collaboratore): nome unico, sigla di 2–3 lettere unica, attiva o no.
- Un'**utenza** è un accesso: email unica, attiva o no, un **preset** e gli **interruttori** (§11.6).
- Un'utenza **agisce per** una o più persone (`utenza_persona`): sempre la propria, più quelle che le sono affidate. Ciò che le persone gestite hanno nei deal, l'utenza lo ha.
- C'è **un solo superadmin**.
- Al primo accesso l'utenza si collega all'account con la stessa email (`crm_collega_utente`).
- Utenze e persone le crea e le modifica **solo il superadmin** (finestra «Persone e accessi»).

### 11.2 Livelli

| Livello | Nome | Vuol dire |
|---|---|---|
| 0 | Nessuno | il deal per lui non esiste |
| 1 | Vede | lo vede, non lo modifica |
| 2 | Modifica | lo modifica |
| 3 | Gestisce | lo modifica e decide del team |

### 11.3 Chi ha bisogno di cosa

| Per… | Serve |
|---|---|
| vedere un deal | livello ≥ 1 |
| modificarlo, aggiungere azienda, contatti, etichette | livello ≥ 2 |
| cambiare stato, creare o eliminare azioni, eliminare il deal, invitare | il permesso della parete per il livello che si ha nel deal (§11.8); per eliminare il deal senza posizione, il profilo (§2.5) |

### 11.4 Livello di un deal (visibilità)

Il livello di un'utenza su un deal è il **più alto** fra (database `crm_livello_deal_riga`, pagina `accessi.js`):

| Fonte | Livello |
|---|---|
| **Profilo sulla pipeline**: A1 «tutte» → A1_livello su tutte; A1 «assegnate» → il livello dato in `pipeline_accesso`; «Non assegnati» → A3 | 0–3 |
| **Posizione** di una persona gestita: responsabile 3, collaboratore 2, a supporto 1 | 1–3 |
| **Creatore** del deal | 1 (2 nei primi 10 minuti) |
| **Superadmin** | 3 sempre |

Un deal di livello 0 non compare da nessuna parte: viste, ricerca, conteggi, Azioni.

**Corridoio**: una pipeline che il profilo non vede compare lo stesso se contiene almeno un deal di livello ≥ 1 (si vedono solo quei deal). Il corridoio non dà il diritto di creare deal in quella pipeline.

**Discrezione**: i deal che un'utenza non vede non vengono contati né accennati, nemmeno nelle schede di contatti e aziende (`crm_deal_altri` non restituisce nulla).

### 11.5 Contatti e aziende: chi vede, modifica, crea, elimina

| Interruttore | Valori | Effetto |
|---|---|---|
| C1 vedere | proprie · accesso · tutte | «proprie»: quelle create da sé e quelle dei deal in cui si ha una posizione; «accesso»: quelle create da sé e quelle dei deal che si vedono; «tutte» |
| C2 modificare | proprie · accesso · tutte | stessa scala, per modificare (recapiti, valutazioni, rapporti e consensi compresi) |
| C3 creare | sì / no | crea contatti e aziende a proprio nome |
| C4 eliminare | no · propri · tutti | manda nel cestino; chi ha creato la scheda può sempre eliminarla nei primi 10 minuti |

Il legame azienda–contatto lo scrive chi vede tutte e due. Le modifiche altrui alle anagrafiche si rivedono in «Da controllare» (§11.13).

### 11.6 Preset e interruttori

Il preset è il **punto di partenza**; il superadmin può cambiare ogni interruttore, e l'utenza risulta «modificata».

| Interruttore | Valori |
|---|---|
| A1 pipeline che vede | nessuna · assegnate · tutte (con il livello A1) |
| A2 pipeline future | livello sulle pipeline create in seguito (con A1 «assegnate») |
| A3 «Non assegnati» | livello |
| A4 creare deal | nessuna · Non assegnati · visibili · tutte |
| A5 eliminare deal | sì / no |
| B1 pipeline | nessuna · proprie · modifica · tutte |
| B2 categorie | no · assegna · tutto |
| C1–C4 | §11.5 |
| D2 registro | nessuno · proprio · tutto |
| D3 nel cestino vede chi ha eliminato | sì / no |
| D4 ripristina dal cestino | sì / no |
| D6 esporta in Excel | no · ciò che vede · tutto il CRM |
| D7 API e MCP | sì / no |
| D8 importa da Excel (in arrivo) | sì / no |

| Preset | A1 | A4 | B1 | B2 | C1 / C2 | C4 | Altro |
|---|---|---|---|---|---|---|---|
| **Superadmin** | tutte, gestisce | tutte | tutte | tutto | tutte | tutti | D2 tutto, D3 sì |
| **Admin** | tutte, modifica (A2 e A3 modifica) | tutte | modifica | assegna | tutte | tutti | D3 sì |
| **Referente** | assegnate | visibili | nessuna | no | tutte | tutti | |
| **Utente** | nessuna | visibili | nessuna | no | accesso / proprie | no | |
| **Freelance** | assegnate | visibili | proprie | no | accesso | propri | |

Per tutti: A5 sì, C3 sì, D2 «proprio» (superadmin «tutto»), D4 sì (`crm_applica_preset`), D6 «ciò che vede» (preimpostazione della colonna; nella pagina anche cambiando preset), D7 e D8 no.

**D6, esportazione** (decisione di Paolo del 21/12, supera «Esporta dati: solo superadmin, fisso» dell'1/12): ognuno esporta in Excel ciò che vede; il superadmin può spegnerlo a una persona o darle «tutto il CRM», e solo lui può darlo (le utenze le scrive solo lui). Il superadmin esporta sempre tutto. In «Vedi come» non si esporta. Ogni esportazione va nel registro. Più avanti il permesso potrà valere per singoli oggetti o campi.

**D7, API e MCP; D8, importazione** (decisioni di Paolo del 21/12, migrazione 029): le chiavi le crea e le revoca **solo il superadmin**, per sé o per un'altra persona (Impostazioni › «Chiavi API e MCP»), al massimo 5 attive per persona. Con una chiave un programma o un assistente (per esempio Claude, attraverso il server MCP) lavora nel CRM **a nome della persona e con i suoi permessi**: vede ciò che vede lei, scrive, elimina (nel cestino) e cambia lo stato dei deal solo dove può lei, e ogni scrittura va nel registro come sua. La chiave funziona solo se la persona ha D7; D7 è spento per tutti di partenza (il superadmin lo ha sempre). Ogni chiave fa al massimo 2.000 chiamate al giorno. Le operazioni sono fisse: leggere, cercare, agenda, creare azioni, contatti, aziende e deal (in Prospect), completare azioni, aggiungere recapiti, cambiare lo stato di un deal (per chiudere serve il motivo, per il vinto la cifra; riaprire o cambiare l'esito di un deal chiuso chiede il motivo e lascia una «Revisione», come la pagina), eliminare nel cestino con il motivo. D8 (importazione da Excel) è spento per tutti: l'importazione non c'è ancora.

### 11.7 Pipeline assegnate

- Con A1 «assegnate» l'utenza vede le pipeline elencate in `pipeline_accesso`, ognuna con il suo livello. Le assegna **solo il superadmin**.
- Chi crea una pipeline (non superadmin) ne riceve il livello Gestisce; le utenze con A1 «assegnate» e A2 diverso da «nessuno» ricevono il livello A2 sulle pipeline nuove (`crm_pipeline_nuova`).

### 11.8 Parete dei ruoli

Tabella `ruolo_parete`: per ogni posizione, sette permessi. La modifica solo il superadmin, dal database (la pagina non ha una finestra per farlo).

| Permesso | Responsabile | Collaboratore | A supporto |
|---|---|---|---|
| modificare i dati | sì | sì | no |
| cambiare stato | sì | sì | no |
| creare azioni | sì | sì | no |
| eliminare azioni | sì | sì | no |
| eliminare il deal | sì | no | no |
| invitare | sì | no | no |
| vedere lo storico | sì | sì | sì |

Chi ha una posizione segue la parete **anche se il profilo gli darebbe di più** (per esempio, un collaboratore non elimina il deal anche con A5).

### 11.9 Spostare deal e cambiare responsabile

Riassunto delle regole del database (`crm_controlla_team_deal`), ripetute in pagina:

| Operazione | Chi |
|---|---|
| cambiare il responsabile | chi può invitare, un Admin che vede il deal, il creatore nei primi 10 minuti, il superadmin; mai a vuoto |
| cambiare lo stato | permesso «cambia stato» |
| cambiare pipeline | profilo almeno Vede sulla pipeline di arrivo |
| eliminare | §2.5 |

### 11.10 Messaggi, eccezioni, veto

- **Messaggio**: quando una persona riceve una posizione in un deal, le utenze che la gestiscono ricevono «Sei stato invitato nel deal … come …». Ognuno legge solo i propri messaggi e li segna come letti; all'avvio un avviso dice quanti sono da leggere.
- **Eccezione**: nasce quando la posizione data supera il livello che il profilo darebbe (tranne per il superadmin e per sé stessi). La vede solo il superadmin (Impostazioni › Eccezioni), che può segnarla **vista**, mettere il **veto** o **sbloccarla**.
- **Veto**: annulla la nomina. Se era responsabile, il deal torna a chi aveva fatto la nomina, con un messaggio; se era collaboratore o a supporto, la posizione si toglie o torna com'era. Finché c'è il veto, quella nomina viene rifiutata («VETO: … Rivolgiti al superadmin»). Lo sblocco la permette di nuovo.

### 11.11 «Vedi come»

Solo il superadmin. Apre una nuova scheda del browser in cui il CRM appare come lo vede un'altra persona con utenza attiva. In quella scheda **non si salva niente**: il database rifiuta ogni scrittura (`crm_vedi_come_sola_lettura`).

### 11.12 Da sistemare

Area del **superadmin** (Impostazioni › Da sistemare; non durante «Vedi come»), con il numero degli elementi sulla rotellina (`dasistemare.js`, `CRM_DS`).

| Gruppo | Che cosa |
|---|---|
| Deal senza pipeline | deal in «Non assegnati» |
| Deal senza responsabile | responsabile vuoto o persona non attiva |
| Azioni senza data | data vuota o DATA PRESUNTA |

Operazioni su più elementi insieme (anche «Seleziona tutti», che comprende quelli non mostrati; ne mostra al massimo 500): **Colloca** in pipeline e stato, **Assegna** il responsabile, **Dai questa data**, **Conferma la data presunta**, **Elimina…** con motivo. Con una data futura si spostano solo le azioni DA FARE; le completate e le ricevute restano e il messaggio dice perché (§7.3, regola 7). Ogni operazione ha «Annulla» e resta nel registro.

### 11.13 Da controllare

Solo il superadmin (Impostazioni › Da controllare). Elenca le **modifiche fatte da altri** ad aziende, contatti, recapiti, indirizzi, valutazioni, rapporti LinkedIn, consensi, progetti e legami (esclusa la creazione), le ultime 300. È solo consultazione (`accessi.js`).

### 11.14 Registro

- Ogni scrittura dei dati lascia una riga per ogni campo cambiato: quando, chi, tabella, riga, prima, dopo (trigger `crm_registra`). Il registro **non si modifica né si cancella** (`crm_registro_immutabile`).
- Il superadmin legge tutto (Impostazioni › Registro: filtri per chi, cosa, periodo, testo).
- Gli altri, con D2 «proprio», leggono «Il mio registro»: le proprie scritture e quelle sui deal che vedono; le scritture del superadmin compaiono senza nome. Con D2 «nessuno» non c'è (`crm_registro_mio`).
- La pagina carica le ultime 6.000 righe e ne mostra 300.

### 11.15 Cestino

- Per tutti (icona sopra la sigla). Contiene deal, azioni, aziende e contatti eliminati, con quando e motivo.
- Ognuno vede tutte le aziende e i contatti eliminati, e i deal (con le loro azioni) che può vedere; l'Admin vede tutto (`utenti.js` `vedeVoce`).
- **Chi** ha eliminato o ripristinato lo vede solo chi ha D3 (superadmin e Admin); se è stato il superadmin, compare a tutti come «il responsabile del programma».
- **Ripristina** rimette l'elemento al suo posto; la voce resta come ripristinata (`crm_cestino_ripristini`).
- **Svuota cestino**: solo il superadmin, online; cancella per sempre ciò che è nel cestino; il registro resta (`crm_svuota_cestino`).

### 11.16 Accesso e password

- Online si entra con email e password di Supabase, dietro il cancello di Cloudflare (`VERSIONE_ONLINE.md`).
- La password la assegna il superadmin (almeno 6 caratteri, finestra «Persone e accessi»); nessuno la può leggere. Ognuno la cambia da sigla › «Cambia password».
- Dopo l'accesso si parte da Deal, vista Pipeline.

### 11.17 Senza database (`utenti.js`)

Aprendo `CRM.html` dal disco, i dati stanno nel browser e valgono regole più semplici: cinque tipi di utente (superadmin, admin, referente, utente, freelance) con la loro visibilità di deal, pipeline e anagrafiche (`TIPI_UT`); password con impronta nel browser (almeno 4 caratteri); `?utente=` entra senza password solo in un browser guidato dalle prove automatiche. Qui la persona con sigla CM risulta ancora superamministratrice. Messaggi, Eccezioni, Da controllare e Svuota cestino esistono solo online.

### 11.18 Modello degli accessi: dove sta

| Parte | Sezione | Database | Pagina |
|---|---|---|---|
| utenze e persone | §11.1 | `utenza`, `utenza_persona` (013) | `accessi.js`, «Persone e accessi» |
| livelli e visibilità | §11.2–§11.4 | `crm_livello_deal_riga`, `crm_vede_pipeline_riga` (015) | `accessi.js` |
| anagrafiche | §11.5 | `crm_vede_anag`, `crm_modifica_anag`, `crm_anag_elimina` (015) | `anag.js`, `accessi.js` |
| preset e interruttori | §11.6 | `crm_applica_preset` (013) | «Persone e accessi» |
| pipeline assegnate | §11.7 | `pipeline_accesso`, `crm_pipeline_nuova` | «Persone e accessi» |
| parete dei ruoli | §11.8 | `ruolo_parete`, `crm_parete` | `accessi.js` |
| team, stato, eliminazione | §2.4, §2.5, §11.9 | `crm_controlla_team_deal`, `crm_gestisce_team` | `crm.js` (scheda, sposta), `accessi.js` |
| messaggi, eccezioni, veto | §11.10 | `messaggio`, `eccezione`, `crm_ruolo_dato`, `crm_veto`, `crm_sblocca` | `accessi.js` |
| «Vedi come» | §11.11 | `crm_vedi_come_sola_lettura` (012–013) | `utenti.js` |

**Conversione dei dati** (migrazione 014): un'utenza per ogni persona che aveva l'accesso, più il superadmin; preset ricavato dal tipo di prima (chi non ne aveva uno è diventato Utente, con anagrafiche «tutte» se prima le vedeva tutte); ogni utenza gestisce la propria persona e quelle che prima «controllava»; le persone attive senza utenza sono affidate al superadmin; le pipeline assegnate di prima sono diventate `pipeline_accesso` (Referente: Modifica; Freelance e pipeline create da sé: Gestisce); i vecchi «a supporto» sono rimasti a supporto.

---

Cosa manca: vedi `CODA_PRODUZIONE.md`.
