# CAMPI_CONTATTI_AZIENDE.md — lista dei campi per Contatti e Aziende (BOZZA 2, 23/11/2026)

> **Programmatico** (4/12/2026): proposta dei campi di contatti e aziende (23/11), con le domande ancora aperte. Quali campi esistono davvero oggi: `MODELLO_E_REGOLE.md` (contatti e aziende) e `SCHEMA.md` (tabelle `azienda`, `contatto`, `recapito`, `indirizzo`…). Il §5 «Cosa è realizzato oggi (29/11)» è superato.

> **Nota del 29/11/2026.** Bozza ricontrollata sul codice (`anag.js`): le proposte restano proposte, le domande in fondo restano aperte tranne dove è scritto «deciso». In coda c'è la sezione 5, «Cosa è realizzato oggi», campo per campo. Numeri verificati: 351 aziende e 357 contatti. Copia di prima: `strumenti/doc_prima_29-11/CAMPI_CONTATTI_AZIENDE.md`.

> **Decisioni di Paolo del 23/11:** data di nascita tenuta; il ruolo sta sul legame azienda↔contatto; **valutazione a tre punteggi da 1 (peggiore) a 5 (migliore): Pertinenza, Potenziale, Raggiungibilità; il totale è il prodotto dei tre (1–125)**, per aziende e contatti (nessun voto = non valutato). Tabelle, viste e gestore sono stati realizzati subito (v1, vedi `GUIDA_CRM.md` §16); i miglioramenti vengono dopo. Le altre proposte di questo file sono state portate come proposte (le domande in fondo restano aperte per la revisione).
> Le definizioni dei tre punteggi usate nella scheda sono mie, da confermare: Pertinenza = quanto è in linea con ciò che facciamo e con chi cerchiamo; Potenziale = quanto può valere se va a buon fine; Raggiungibilità = quanto è facile arrivarci e ottenere una risposta.

Scopo: decidere quali campi entrano in `contatto` e `azienda` **prima** di creare tabelle e viste.
Fonti: campi reali di Mokapen verificati (`CHECK CRM - PAOLO/MODELLO_DATI_CRM_CITICULTURE.md`, §1–2, §5), file di Caterina (Agente Cacciatore), file LinkedIn del 19/11, e le decisioni già prese nel CRM (SCHEMA.md bozza 2).

Legenda: **M** = esiste in Mokapen · **F** = viene dai file di Caterina / LinkedIn · **N** = nostro, nuovo (non c'è in Mokapen) · ✔ proposta di tenerlo · ? da decidere · ✘ proposta di non portarlo.

Oggi nei nostri dati ci sono solo `nome` per azienda (351) e `nome_completo` per contatto (357), più i collegamenti ai deal: tutto il resto va raccolto (da Mokapen con un export di contatti e aziende, e dai file di Caterina).

---

## 1. Azienda

### Anagrafica
| Campo | Orig. | Proposta | Note |
|---|---|---|---|
| nome | M | ✔ | obbligatorio |
| nome normalizzato | N | ✔ | per cercare duplicati (minuscolo, senza «SpA/Srl», senza punteggiatura) |
| tipo (cliente, prospect, ente, partner…) | M (`type`,`type2`) | ✔ **deciso da Paolo (24/11)**: Cliente, Prospect, Fornitore, Partner, Istituzione | in Mokapen senza opzioni configurate; qui un elenco nostro (tipo e dimensione ancora da rivedere con Paolo) |
| settore | M (`industry`), F | ✔ | testo libero oggi; elenco controllato da costruire |
| dimensione | M (`dimension`, nessuna opzione) | ✔ | elenco: micro/piccola/media/grande, più n. dipendenti? |
| fatturato + valuta | M | ? | da compilare solo se noto |
| sito principale | M, F | ✔ | gli altri siti vanno nei recapiti |
| sede (città, provincia) | F | ✔ | da Caterina: «Sede» |
| indirizzi (via, CAP, città, provincia, regione, paese, tipo sede) | M (3 slot) | ✔ | tabella `indirizzo`, illimitata, con tipo (legale, operativa) |
| descrizione | M | ✔ | |
| note | M | ✔ | |
| privacy | M | ✘ | solo sul contatto |
| tab Fatturazione/Società, fatture, ordini, ticket, prodotti | M | ✘ | non li usiamo |

### Relazione e gestione
| Campo | Orig. | Proposta | Note |
|---|---|---|---|
| origine | M (`source`), F | ✔ | tolto il valore di prova «TEST-owner-cascade» |
| origine dettagliata (Ricerca web / lista storica / LinkedIn…) | F | ✔ | Caterina distingue «Ricerca web» e «LISTA_AGGIUNTIVA» |
| responsabile | M (`sales_ref`/`lead_ref`) | ✔ | un utente; più persone a supporto come per i deal |
| a supporto | M (`stakeholders`) | ✔ | |
| etichette | M (`tag`) | ✔ | |
| gruppi | M (`groups`) | ? | in Mokapen quasi certamente non usato: verificare |
| creato il / aggiornato il / versione | M, N | ✔ | come per i deal |
| data prima vendita / ultima vendita | M | ? | si derivano dai deal vinti: meglio calcolarle che memorizzarle |
| codice leggibile | N | ✔ | es. AZ-000123, come il deal |
| id Mokapen | N | ✔ | per import/export |

### Campi nostri (non presenti in Mokapen)
| Campo | Perché serve | Proposta |
|---|---|---|
| **lotto** (data in cui è stata trovata) | misurare la ricerca di Caterina (prima notizia del report) | ✔ |
| **stato per progetto** (candidata / lavorata / scartata / esclusa + motivo) | oggi sono i fogli «Serbatoio» ed «Esclusi (dedup)» di Caterina; evita doppioni e invii ripetuti | ✔ — tabella `azienda_progetto` (azienda, pipeline o progetto, stato, motivo) |
| **affidabilità del dato + fonte + fonte aggiornata al** | Caterina li scrive già («Verificato», «DA VERIFICARE»); servono per sapere quanto fidarsi | ✔ — su ogni recapito/legame, non solo sull'azienda |
| **numero di deal aperti / vinti / persi** | nelle liste aziende: colonne calcolate, filtrabili | ✔ (calcolati) |
| **ultimo contatto** (data dell'ultima azione svolta con qualunque suo deal/contatto) | ordinare per «da ricontattare» | ✔ (calcolato) |
| **prossima scadenza** | idem | ✔ (calcolato) |
| **appartiene a una coltivazione / canale** | rimandato, vedi `COLTIVAZIONE.md` | — (si aggiunge dopo, senza toccare la tabella) |
| **posizione sulla mappa** (lat/long) | le vigne e le aziende vicine; filtrare per distanza da una vigna | ? idea, non urgente |
| **vigna/area di riferimento** (Piacenza, San Luigi…) | oggi è l'etichetta/pipeline del deal; sull'azienda serve solo se la stessa azienda interessa più aree | ? |

---

## 2. Contatto

### Anagrafica
| Campo | Orig. | Proposta | Note |
|---|---|---|---|
| nome, cognome | M, F | ✔ | oggi un solo campo «nome completo»: da separare in import (attenzione ai nomi composti) |
| titolo/saluto (Dott., Ing.…) | M (`salutation`) | ? | utile per le mail; bassa priorità |
| ruolo in azienda | M (`job_role`), F | ✔ | **sul legame azienda↔contatto**, non sul contatto: la stessa persona cambia ruolo e azienda |
| data di nascita | M | ✔ **deciso da Paolo (23/11)** | campo data sulla scheda |
| lingue | M (33) | ✔ | utile per scegliere il testo del messaggio (it/en) |
| tipo (`type`,`type2`) | M, senza opzioni | ✘ | |
| descrizione | M | ✔ | |
| note | M | ✔ | |

### Recapiti (tabella unica `recapito`, illimitata)
| Tipo | Orig. | Proposta |
|---|---|---|
| email (nominativa / generica) | M (3 slot), F | ✔ con tipo e «principale» |
| cellulare | M | ✔ formato +39… |
| telefono fisso / centralino | M | ✔ |
| sito web | M (3) | ✔ |
| LinkedIn profilo (`/in/…`, normalizzato) | M, F | ✔ — 1 per persona |
| LinkedIn Sales Navigator (id lead) | F | ✔ — non è il profilo: campo separato |
| link «cerca su LinkedIn» (quando il profilo non c'è) | F | ✔ — tipo a parte, per non confonderlo col profilo |
| Facebook, Instagram, X | M | ✔ |
| indirizzo | M (3 slot) | ✔ tabella `indirizzo` |

Regola che già usiamo: email e telefoni **generici/centralino** non vanno sul contatto ma sull'azienda.

### Relazione e gestione
| Campo | Orig. | Proposta | Note |
|---|---|---|---|
| azienda principale | M (`company_id`) | ✔ | un attributo del legame (`principale`) |
| altre aziende collegate | M | ✔ | legame con ruolo, dal/al, attivo |
| origine | M, F | ✔ | |
| responsabile / a supporto | M | ✔ | |
| etichette | M | ✔ | |
| consensi privacy (4 flag) | M | ✔ | come tabella `consenso` (tipo, sì/no, data); serve per mailing |
| creato/aggiornato/versione, codice CT-…, id Mokapen | M, N | ✔ | |

### Campi nostri (non presenti in Mokapen)
| Campo | Perché serve | Proposta |
|---|---|---|
| **grado LinkedIn per utente** (1°/2°/3°) | è un dato del rapporto *Paolo↔persona* (Luca ha un grado suo): non sta sul contatto | ✔ tabella `rapporto_social` (utente, contatto, canale, grado) |
| **stato richiesta LinkedIn** (da inviare / in attesa / accettata / rifiutata) + data invio | evita di reinviare; già nel file LinkedIn | ✔ stessa tabella |
| **«non reinviare»** (blocco) + motivo | oggi è testo libero («Risposto: non interessato») | ✔ — blocca gli invii automatici |
| **priorità del dato A/B/C** (referente verificato / secondo contatto / da verificare) | è la classificazione di Caterina | ✔ — sul legame azienda↔contatto |
| **affidabilità + fonte + fonte aggiornata al** | come per l'azienda | ✔ — per recapito e per legame |
| **aggancio** (perché contattarlo) | oggi finisce nella descrizione del deal | ? — per deal o per contatto? |
| **da cercare** (profilo LinkedIn da trovare) | contatti senza profilo oggi hanno il link di ricerca | ✔ — flag/azione «trovare profilo» |
| **ruolo nel deal** (decisore, referente, influencer) | già previsto in `deal_contatto` | ✔ — elenco chiuso |
| **ultimo contatto / prossima scadenza / n. deal** | liste ordinabili | ✔ (calcolati) |
| **referente di coltivazione** | rimandato | — |

---

## 3. Viste (area Contatti e area Aziende)

Stessa filosofia dell'area Deal: elenco, bacheca per campo, filtri a spunte, ricerca con «Cerca per», viste salvate.

- **Elenco Aziende**: nome, settore, sede, n. deal (aperti/vinti/persi), ultimo contatto, prossima scadenza, responsabile, etichette. Raggruppabile per settore, sede, origine, lotto, responsabile.
- **Scheda Azienda** (finestra agganciata come per il deal): anagrafica, recapiti, contatti collegati (con ruolo), deal collegati (con pipeline e stato), stato per progetto, note, storico modifiche.
- **Elenco Contatti**: nome, azienda principale, ruolo, canali (icone), grado LinkedIn, richiesta, n. deal, ultimo contatto, responsabile.
- **Scheda Contatto**: anagrafica, recapiti, aziende (con ruolo e periodo), deal, rapporto LinkedIn per utente, consensi, note.
- **Filtri utili**: «senza contatto», «senza azienda», «senza LinkedIn», «con LinkedIn da cercare», «non reinviare», «duplicati probabili», «mai contattati», «da ricontattare».
- **Strumenti di pulizia** (specifici nostri): ricerca duplicati (nome normalizzato + sito; nome+cognome+azienda; URL LinkedIn), unione di due schede.

---

## 4. Domande per decidere (una alla volta)

1. Il **ruolo** sta sul legame azienda↔contatto (come propongo) o anche sul contatto? **(Deciso il 23/11: sul legame.)**
2. **Storico del legame** (dal/al, ruolo): serve davvero o basta «attivo sì/no»?
3. **Chiave di unicità**: contatti = nome+cognome+azienda e/o LinkedIn; aziende = nome normalizzato + sito. Va bene?
4. **Grado e richiesta LinkedIn**: per utente (come propongo) o uno solo?
5. **Lotto, stato per progetto, affidabilità/fonte**: li teniamo (nostri, non in Mokapen)?
6. **Consensi privacy** e **lingue**: li portiamo?
7. **Elenchi controllati** (settore, dimensione, tipo azienda): li costruiamo ora o partiamo da testo libero e li ricaviamo dai dati?
8. **Mappa/posizione**: ora o più avanti?
9. Per riempire i campi mancanti serve un **export contatti e aziende da Mokapen** (oggi abbiamo solo i nomi): lo facciamo con la stessa procedura degli export deal?

Dopo la review: tabelle (`azienda`, `contatto`, `azienda_contatto`, `recapito`, `indirizzo`, `rapporto_social`, `consenso`, `azienda_progetto`) in SCHEMA.md, poi le viste nell'app.

---

## 5. Cosa è realizzato oggi (29/11/2026, da `anag.js`)

Tutto sta nel browser (`crm_anag`); non c'è ancora nessun dato oltre ai nomi ricavati dai deal.

**Azienda** (`vuotaAz`): nome, tipo (Cliente, Prospect, Fornitore, Partner, Istituzione), settore (testo libero), dimensione (Micro, Piccola, Media, Grande), fatturato, sito, un solo indirizzo (indirizzo, CAP, città, provincia, paese), origine, responsabile, descrizione, note, i tre voti (Pertinenza, Potenziale, Raggiungibilità), recapiti illimitati. Presenti nei dati ma tolti dalla scheda il 24/11: etichette, lotto, affidabilità, fonte, stato per progetto.

**Contatto** (`vuotaCt`): nome, cognome, saluto, data di nascita, lingue, origine, responsabile, descrizione, note, i tre voti, recapiti illimitati, rapporto LinkedIn per utente (grado, stato della richiesta), «da cercare», «non reinviare» con motivo, quattro consensi (Privacy, Marketing, Newsletter, Terzi: nomi provvisori). Presenti nei dati: etichette, priorità del dato, affidabilità, fonte.

**Legame azienda–contatto**: ruolo, principale, «lavora ancora qui», dal, al. Ricavato dai deal con una sola azienda, oppure fatto a mano.

**Recapiti** (13 tipi): email, email generica, cellulare, telefono fisso, centralino, sito web, LinkedIn profilo, LinkedIn Sales Navigator, link di ricerca LinkedIn, Facebook, Instagram, X, altro.

**Calcolati nell'elenco**: numero di deal e di deal aperti, ultimo aggiornamento dei deal collegati, totale della valutazione (prodotto dei tre voti), numero di contatti (per l'azienda), azienda principale e ruolo (per il contatto).

**Creazione al volo da un'azione** (25/11): contatto con nome, cognome, azienda, ruolo; azienda con nome, tipo, settore, città, sito.

**Non realizzato**: nome normalizzato e ricerca dei doppioni, unione di due schede, persone a supporto, codici `AZ-…` / `CT-…`, id Mokapen, più indirizzi per azienda, posizione sulla mappa, «aggancio», ruolo del contatto nel deal, ultimo contatto e prossima scadenza calcolati dalle azioni, viste salvate, bacheca per queste aree, importazione dei dati veri (export contatti e aziende da Mokapen, file di Caterina).
