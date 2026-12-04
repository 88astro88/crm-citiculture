# Proposta di riordino della documentazione del CRM

Scritta il 4/12/2026 sera dalla chat della documentazione. **È solo una proposta: non è stato spostato, rinominato o modificato nessun documento.** Il file non è in git (non è stato fatto nessun commit). Si decide con Paolo, poi si procede a fasi.

Base: lettura completa dei 27 documenti `.md` della cartella (esclusi `CASI_DUBBI_DEAL.md`, non letto, e i file di connessione) e controlli mirati sul codice (`crm.js`, `azioni.js`, `anag.js`, `utenti.js`, `accessi.js`, `db.js`, `dasistemare.js`, `CRM.html`, `crm.css`, `stile/`, `strumenti/`, migrazioni `001`–`016`) e su `git log`. Dove scrivo «codice:» il riscontro è nel file indicato.

---

## 1. Quadro in poche righe

- **27 documenti** in cartella, circa 1,1 MB: 25 in git, 2 fuori da git (`CASI_DUBBI_DEAL.md` voluto, `CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md` arrivato oggi da un'altra chat e non ancora registrato).
- **Nessun documento sbaglia sul piccolo, molti sbagliano sul grande**: i dettagli (nomi di funzioni, chiavi, regole) quasi sempre reggono; le affermazioni generali sono rimaste al CRM offline del 29/11 («nessun login», «Python + Supabase progettato, non costruito», «45 prove»).
- **Lo stesso argomento è scritto in 3–5 posti**, ognuno aggiornato a una data diversa. Esempi: file e ordine di caricamento (DOCUMENTO_GENERALE §3, GUIDA_CRM §2, ARCHITETTURA §2); azioni (MODELLO §7–8, AZIONI.md, GUIDA_CRM §17, DOCUMENTO_GENERALE §5.2 e §7.3); accessi (MODELLO §11.13–11.18, ARCHITETTURA §15.3–15.10, LISTA voce 64).
- **La cronaca è entrata nei documenti di stato**: blocchi «Aggiunta 1/12», «Aggiunta 4/12» in coda a DOCUMENTO_GENERALE, GUIDA_CRM, STILI, GUIDA_PROVE; ARCHITETTURA §15 è un diario dal 30/11 al 4/12.
- **Manca un documento su com'è fatto oggi il CRM online** (Cloudflare, Access, Supabase, pubblicazione, migrazioni, copie del database): sta a pezzi in CLAUDE §0, ARCHITETTURA §15 e PASSAGGIO_CONSEGNE_SUPABASE §8 (che è un documento di storia).
- **La cronologia ha un buco**: `MODIFICHE_25-26_NOV.md` va dal 25/11 al 4/12 (il titolo dice 25–26), e non ha nulla del 2 e 3/12 (modello accessi su `public`, punto Piacenza, CHECK DATE): quelle stanno solo in git, nella LISTA e in ARCHITETTURA.

---

## 2. Inventario aggiornato

Legenda dello stato: **A** = attuale · **M** = misto (stato con dentro cronaca o parti superate) · **S** = storia. «Chat» = chi ci scrive oggi: **P** produzione, **T** sviluppi teorici, **O** integrazione Outlook, **—** nessuno.

### 2.1 Documenti di stato attuale

| Documento | Righe | Ultimo commit | Chat | Stato | Cosa contiene | Problemi principali (verificati) |
|---|---|---|---|---|---|---|
| `CLAUDE.md` | 86 | 4/12 | tutte | M | Router, regole di Paolo, cose da non fare | r.5 «pagina statica… progettato, non costruito»: falso (online su Supabase dal 30/11). §3 riga database indica PASSAGGIO_PYTHON e NOTE (storia) invece di ARCHITETTURA §15 e migrazioni. §4.3 impone le copie `.bak`, §0 dice che non servono. §5.1 «tutte e 45»: le prove sono **55** (`strumenti/verifica_crm_*.py`). `node --check`: **node non è installato su questo PC**. Non cita ADATTIVITA_E_MOBILE, INTEGRAZIONE_OUTLOOK, STILI è citato. MODIFICHE indicato come «25–28/11». |
| `LISTA_LAVORI_CRM.md` | 349 | 4/12 | P | M | Registro dei lavori: voci 1–73, lettere A–AW | Testa «aggiornata 29/11». 19 voci non barrate, di cui 48, 49, 52, 53 di fatto chiuse o superate. Lettera **D doppia** (r.273 e r.303). **Voce 64 = 170 righe** (metà file): piano, diario, tabelle del modello accessi. Indietro rispetto alla CODA su 72 (Outlook), T (344 → 16), AI (45 → 49), 49 («chiave da annullare», poi deciso di no). |
| `CODA_PRODUZIONE.md` | 137 | 4/12 | P | A | Cosa costruire, correggere, decidere, con priorità | Ricopia lo stato di voci della LISTA invece di rimandare (72 compare 4 volte). Voci senza numero nella LISTA: controllo del sito, copia notturna, «Da gestire», import/export, casi dubbi, Microsoft. 10 priorità ancora «(proposta)». |
| `IPOTESI_SVILUPPO_POSTA_E_CRM.md` | 118 | 4/12 | T | A | Ipotesi: posta, milestone, project management, Vivaio | Titolo interno diverso dal nome del file. «Note sul CRM esistente» sono difetti già passati alla voce 73. Modulo 4 Vivaio = stesso tema di `COLTIVAZIONE.md`, senza rimandi reciproci. |
| `RIFERIMENTI_E_NOTE_TECNICHE.md` | 57 | 4/12 | T | A | Supporto alle ipotesi | §1 presenta Outlook via COM come alternativa; CALENDARIO_UNICO lo scarta. §5 cadenze = tema di COLTIVAZIONE. |
| `INTEGRAZIONE_OUTLOOK.md` | 91 | 4/12 | O | A | Guida all'app Microsoft (voce 72) | Corretto sul codice (nessuna funzione `ms-*`, ultima migrazione 016). Il passo con Elena sta solo nella CODA. |
| `DOCUMENTO_GENERALE_CRM.md` | 587 | 4/12 | P (poco) | M | Il progetto in una lettura; §6 interazione (sfondo, finestre, avvisi, mouse, tastiera) **unico e prezioso** | §1–4 descrivono il CRM offline del 29/11 («nessun login», 5 JS invece di 7, 14 finestre invece di 19, 27 chiavi). §7.8 «Team inerte»: `#rTeam` non esiste più. §9 «implementazione futura web»: superato. §10 doppione della LISTA. §12 «Nice to have» contiene aggiunte di funzioni fatte. |
| `ARCHITETTURA.md` | 432 | 4/12 | P | M | File, moduli, funzioni pubbliche, eventi, chiavi, sistemazioni, versione online | Il più vicino al codice, ma: §1 «non c'è login»; §5–7 mappe per **numeri di riga del 29/11, tutti sbagliati** (es. `CRM_API` dichiarata a 1444, è a crm.js:1747); `CRM_API` «21 voci», sono 32; `crm-pronto` «nessuno lo ascolta», lo ascolta utenti.js:504. **§15.9 e §15.10 numerate due volte** (r.395/408, 403/414). §15 non nomina Cloudflare né `prepara_sito.py`. |
| `MODELLO_E_REGOLE.md` | 476 | 4/12 | P | M | Regole di comportamento: deal, pipeline, stati, azioni, revisione, utenti | Fonte giusta e la più aggiornata. Ma: §1 «non esiste un login»; §7.2 «`autore` non compilato» (falso, azioni.js:87); §7.8 manca `chk` (CHECK DATE) nell'elenco; **§12 «Punti aperti» sta in mezzo a §11** e §11.13–11.18 vengono dopo; §11.18 titolo «da implementare», ma 013–015 sono su `public` dal 2/12; §11.13–11.15 sono storia. Rimando a «DOCUMENTO_GENERALE §7.3» per il tasto destro: sta in §5.2. |
| `GUIDA_CRM.md` | 410 | 4/12 | P (poco) | M | Nata come guida completa (23/11); oggi ha tre parti uniche: §13 errori da non ripetere, §15 idee riusabili, §18 come ricostruire | Il resto ripete ARCHITETTURA, MODELLO, STILI, GUIDA_PROVE con molta storia (§7.3, §14, §15b, §17.9). Numerazioni di ripiego (10b, 15b, 15c). Rimanda a `STILE-PAOLO.md`, che qui non esiste. §8 «la scheda scivola (180 ms)»: il codice dà ragione a DOCUMENTO_GENERALE §12.1 (non scivola). |
| `STILI.md` | 95 | 4/12 | P | M | Quale foglio gestisce cosa, colori, temi, verifica | §5 mappa di `crm.css` ferma a 1046 righe (sono 1140; mancano 10 blocchi dell'1–4/12). §6 dice 0 dichiarazioni morte: `css_morte.py` ne trova **2** oggi. |
| `ADATTIVITA_E_MOBILE.md` | 51 | 4/12 | P | A | Capitolo adattività (4/12) | §1 «sotto gli 860 px la colonna delle aree va sopra»: falso, la regola è a **720 px** e sposta il menu laterale (stile-paolo.css:404). Ignora le regole a 1300/1100 px descritte in DOCUMENTO_GENERALE §6.7b. **Non è nel router.** |
| `GUIDA_PROVE.md` | 285 | 4/12 | P | M | Come sono fatte e si lanciano le prove | Nello stesso file 45, 51, 52, 53, 54 prove: sono **55**; `pipeline_permessi` manca dall'elenco §5. §2 ambiente Linux delle sessioni passate (oggi Windows, §10). §9 «Ultimo lancio completo» è del 29/11. §10 è un diario «Aggiunta 1/12…4/12». |
| `SCHEMA.md` | 176 | 4/12 | P | M | Modello dati (bozza 23/11) + aggiunte datate | Testa «non è ancora stato creato nulla su Supabase»: falso. Circa 25 tabelle/colonne descritte che non esistono (es. `sospeso*` → `standby*`, `storico` → `registro`, `resp_utente_id` → `responsabile_id`) e circa 30 esistenti non descritte, **tutta la 013** (`utenza`, `pipeline_accesso`, `ruolo_parete`, `eccezione`, `messaggio`). |
| `CAMPI_CONTATTI_AZIENDE.md` | 166 | 1/12 | — | M | Proposta dei campi (23/11) + «realizzato al 29/11» | §5 doppione di MODELLO §9; non sa della tabella `indirizzo`, del recapito principale (016), di §11.17. |
| `COLTIVAZIONE.md` | 51 | 30/11 | — | S/ipotesi | Riflessione del 23/11 sulla coltivazione | Stesso tema di IPOTESI Modulo 4 (più recente). «344 Non assegnati»: oggi 16. |
| `AZIONI.md` | 415 | 30/11 | — | S | Riassunto «stato al 28/11» + storia delle decisioni | Il riassunto è un doppione con errori di MODELLO §7–8 («Variazione manuale» invece di «Revisione», niente CHECK DATE). Il resto è storia, non in ordine (26/11 prima del 25/11). |

### 2.2 Documenti di storia

| Documento | Righe | Cosa contiene | Note |
|---|---|---|---|
| `MODIFICHE_25-26_NOV.md` | 439 | Cronologia dal **25/11 al 4/12** | È ancora la cronologia corrente (CLAUDE §5.4), ma il titolo è sbagliato e mancano il 2 e il 3/12. |
| `LEGGIMI.md` | 176 | Registro 20–23/11 | Storia pura. Rimandi a prove ora in `strumenti/obsoleti/`. |
| `QUESTIONI_APERTE.md` | 99 | Questioni 20–26/11, quadro al 29/11 | Il «Quadro al 29/11» dà per aperte cose fatte (codici univoci, database, repository). La voce 68 riapre «deal in più pipeline», che qui risulta chiusa. |
| `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` | 59 | Istruzioni del lavoro di documentazione del 28–29/11 | Concluso. |
| `PASSAGGIO_CONSEGNE_SUPABASE.md` | 52 | Passaggio del 29–30/11 | Storia, **tranne §8**: l'unica descrizione completa di Cloudflare Workers, Access, `_headers`, `sito/`. |
| `INVENTARIO_DOCUMENTAZIONE.md` | 114 | Fotografia della documentazione al 29/11 | Storia. Citato come attuale da PASSAGGIO_PYTHON §7.5. |
| `PASSAGGIO_PYTHON_SUPABASE.md` | 200 | Progetto del passaggio (29/11) | Testa «nulla di ciò che è descritto è costruito»: falso. Flask e `store.py` mai fatti (strada abbandonata il 30/11: la pagina parla direttamente con Supabase). §5, §8–§11 realizzati in altro modo. **Da qui viene la frase sbagliata di CLAUDE.md.** |
| `NOTE_PASSAGGIO_PYTHON.md` | 47 | 20 avvertenze per un'app Python locale (20/11) | Valgono ancora i punti 5, 6, 12, 15, 16, 17; il resto riguarda un server Python che non esiste. |
| `strumenti/obsoleti/LEGGIMI_OBSOLETI.md` | — | Prove ritirate | Attuale e corretto; «52 prove» → 55. Resta dov'è. |

### 2.3 Fuori da git

| Documento | Note |
|---|---|
| `CASI_DUBBI_DEAL.md` | Solo locale (nomi di clienti). Non letto, non toccato, non citato nei contenuti. |
| `CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md` | Scritto il 4/12 dalla chat del Calendario unificato per la chat del CRM: proposta «un solo calendario» (area Azioni + eventi Outlook via Graph), 7 decisioni per Paolo, piano in 6 passi. Nessun documento lo cita. Dipende dalla voce 72. **Non lo tocco: va deciso dove sta.** |

### 2.4 Fatti trasversali

- **Nomi citati dal codice** (che non si tocca): `ARCHITETTURA.md` (crm.js, db.js), `MODELLO_E_REGOLE.md` (utenti.js, dasistemare.js, migrazioni 001, 003, 005, 006, 013–015), `PASSAGGIO_PYTHON_SUPABASE.md` (utenti.js, migrazioni 001–004, prepara_import.py), `SCHEMA.md`, `CAMPI_CONTATTI_AZIENDE.md`, `INVENTARIO_DOCUMENTAZIONE.md`, `LISTA_LAVORI_CRM.md`. Per questi il file breve al vecchio posto è indispensabile.
- **Numeri che ogni documento scrive a modo suo**: prove (45 / 51 / 52 / 53 / 54; vero **55** offline + 17 `prova_*` online), chiavi salvate (27 / 28 / 31), finestre (13 / 14; vero 19 + quelle di `accessi.js`), righe dei file, copie `.bak` (234; vere 399).
- **Rimandi a cose fuori da git**: `strumenti/doc_prima_*`, `strumenti/archivio/`, le `.bak` sono esclusi da `.gitignore`: esistono solo in questa cartella, non su GitHub.
- **Altre chat e rami**: su GitHub esiste solo `main`; il ramo della chat Outlook non è (ancora) spinto.

---

## 3. Criteri della nuova alberatura

1. **Un argomento, un documento fonte.** Gli altri rimandano con una riga, non ricopiano.
2. **I nomi dei documenti vivi restano quelli di oggi**, in radice: nessuna chat si perde, il codice continua a puntare a file esistenti.
3. **Stato e storia separati**: in radice solo lo stato attuale; la storia in `storia/`. I pezzi di cronaca dentro i documenti di stato vanno nella cronologia, lasciando al loro posto la regola o il fatto di oggi.
4. **I numeri che cambiano stanno in un posto solo** (ARCHITETTURA, «Misure»); gli altri documenti non li ripetono.
5. **Niente si cancella**: si sposta in `storia/` (con file breve al vecchio posto) o in `_to_delete/`, e si dice a Paolo.

## 4. Nuova alberatura proposta

```
CRM/
├─ CLAUDE.md                        router (aggiornato: punta alla mappa)
├─ MAPPA_DOCUMENTAZIONE.md          NUOVO: vecchio → nuovo, a cosa serve ogni documento, chi ci lavora
│
├─ Lavori (documenti vivi, nomi invariati)
│  ├─ LISTA_LAVORI_CRM.md           registro delle voci (P)
│  ├─ CODA_PRODUZIONE.md            cosa costruire e in che ordine (P)
│  ├─ IPOTESI_SVILUPPO_POSTA_E_CRM.md   ipotesi (T)
│  ├─ RIFERIMENTI_E_NOTE_TECNICHE.md    supporto alle ipotesi (T)
│  └─ INTEGRAZIONE_OUTLOOK.md       voce 72 (O)
│
├─ Il programma oggi (nomi invariati, contenuto ripulito)
│  ├─ DOCUMENTO_GENERALE_CRM.md     panoramica + COMPORTAMENTO A SCHERMO (fonte di §5–§8)
│  ├─ MODELLO_E_REGOLE.md           REGOLE (fonte unica)
│  ├─ ARCHITETTURA.md               CODICE: file, funzioni pubbliche, eventi, chiavi, sistemazioni, misure
│  ├─ VERSIONE_ONLINE.md            NUOVO: Cloudflare, Access, Supabase, pubblicazione, migrazioni, copie
│  ├─ SCHEMA.md                     DATABASE (riscrittura dalle migrazioni solo se Paolo la chiede)
│  ├─ STILI.md                      ASPETTO
│  ├─ ADATTIVITA_E_MOBILE.md        SCHERMI STRETTI E TOCCO (raccoglie anche DG §6.7b)
│  ├─ GUIDA_PROVE.md                PROVE (solo come sono e come si lanciano)
│  ├─ GUIDA_CRM.md                  METODO E LEZIONI: errori da non ripetere, idee riusabili, come ricostruire
│  ├─ CAMPI_CONTATTI_AZIENDE.md     proposta dei campi; il realizzato → MODELLO §9
│  └─ COLTIVAZIONE.md               idea (rimandi con IPOTESI Modulo 4)
│
├─ CRONOLOGIA.md                    NUOVO: cronologia dal 5/12 (o dal 30/11, vedi decisione 3)
│
└─ storia/
   ├─ LEGGIMI.md, MODIFICHE_25-26_NOV.md, QUESTIONI_APERTE.md
   ├─ PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md, PASSAGGIO_CONSEGNE_SUPABASE.md
   ├─ INVENTARIO_DOCUMENTAZIONE.md, PASSAGGIO_PYTHON_SUPABASE.md, NOTE_PASSAGGIO_PYTHON.md
   ├─ AZIONI.md                     storia delle decisioni sulle azioni
   ├─ DIARIO_ACCESSI.md             (solo se Paolo approva) piano e diario della voce 64
   └─ PEZZI_TOLTI_2026-12.md        parti storiche tolte dai documenti di stato, con origine
```

In radice, per ogni file spostato, resta un file breve: «Questo documento è stato spostato in `storia/<nome>` il <data>: vedi `MAPPA_DOCUMENTAZIONE.md`».

## 5. Tabella vecchio → nuovo

| Vecchio | Nuovo | Cosa cambia | Motivo |
|---|---|---|---|
| `CLAUDE.md` | invariato | Correzioni r.5, §0, §3, §4.3, §5; righe per MAPPA, VERSIONE_ONLINE, ADATTIVITA, INTEGRAZIONE_OUTLOOK, CRONOLOGIA, `storia/` | Affermazioni false, router incompleto |
| — | `MAPPA_DOCUMENTAZIONE.md` | Nuovo | Orientamento per tutte le chat (regola 4) |
| `LISTA_LAVORI_CRM.md` | invariato | **Solo proposte** (§7) | Documento vivo della chat P |
| `CODA_PRODUZIONE.md` | invariato | **Solo proposte** (§7) | Idem |
| `IPOTESI_…`, `RIFERIMENTI_…` | invariati | **Solo proposte** (§7) | Documenti vivi della chat T |
| `INTEGRAZIONE_OUTLOOK.md` | invariato | Nessuna | Documento vivo della chat O |
| `DOCUMENTO_GENERALE_CRM.md` | invariato | §1–4 ridotti a panoramica corretta con rimando ad ARCHITETTURA; §7.8 aggiornato; §9 → storia (rimando a VERSIONE_ONLINE); §10 → rimando a LISTA e CODA; «Aggiunte» di §12 fuse in §5 e §7; §6.7b → rimando ad ADATTIVITA | Doppioni e parti superate; §5–§8 restano la fonte del comportamento a schermo |
| `ARCHITETTURA.md` | invariato | §1 corretto; §2 completato (db.js, config.js, accessi.js) + sezione **Misure** (righe, prove, chiavi, finestre); §5–7 mappe per **nome di funzione** invece che per riga; §8–§9 completati (`CRM_API` 32 voci, `inAgenda`, eventi); §15 diario → CRONOLOGIA, parte tecnica → VERSIONE_ONLINE, numerazione corretta | È la fonte del codice; oggi ha numeri sbagliati e un diario |
| `ARCHITETTURA.md` §15, `PASSAGGIO_CONSEGNE_SUPABASE.md` §8, `CLAUDE.md` §0 | `VERSIONE_ONLINE.md` | Nuovo documento | Manca del tutto |
| `MODELLO_E_REGOLE.md` | invariato | §1 corretto; §7.2 e §7.8 completati; §12 portato in fondo e ridotto a rimando; §11.13–11.15 → storia; §11.18 titolo «applicato su public il 2/12» con ciò che resta (passo 8); riassorbe CAMPI §5 in §9 | Fonte unica delle regole |
| `SCHEMA.md` | invariato | **Opzione A** (regola di oggi): solo un'aggiunta datata «differenze con il database al 4/12» (elenco tabelle/colonne). **Opzione B** (su richiesta di Paolo): riscrittura dalle migrazioni, la bozza del 23/11 in `storia/` | §4.9 di CLAUDE.md |
| `STILI.md` | invariato | §5 mappa rifatta sulle 1140 righe; «Aggiunta 4/12» fusa; nota sulle 2 dichiarazioni morte | Mappa vecchia |
| `ADATTIVITA_E_MOBILE.md` | invariato | 860 → 720 px corretto; raccoglie DG §6.7b; entra nel router | Errore di fatto, doppione |
| `GUIDA_PROVE.md` | invariato | Numero unico (55, rimando ad ARCHITETTURA Misure); elenco §5 completo e ricontato; §2 (Linux) e §9 → storia; §10 da diario a elenco stabile delle prove online | Storia e numeri sbagliati |
| `GUIDA_CRM.md` | invariato | Resta: §4 principio, §7.4 parole di Paolo (se non già in MODELLO), §13, §15, §18, §19. Il resto → rimandi; §7.3, §14, §15b, §17.9 → storia | Tre parti uniche, il resto doppione |
| `CAMPI_CONTATTI_AZIENDE.md` | invariato | Testa «proposta dei campi (23/11)»; §5 → rimando a MODELLO §9 | Doppione |
| `COLTIVAZIONE.md` | invariato | Riga in testa: «idea; ripresa in IPOTESI Modulo 4 (3/12)»; 344 → 16 segnato superato | Collegamento mancante |
| `AZIONI.md` | `storia/AZIONI.md` | Riassunto «stato al 28/11» segnato superato con rimando a MODELLO §7–8 | Doppione con errori; il resto è storia |
| `MODIFICHE_25-26_NOV.md` | `storia/MODIFICHE_25-26_NOV.md` (decisione 3) | Chiusa al 4/12; aggiunte le righe del 2 e 3/12 ricavate da git; nuova `CRONOLOGIA.md` | Titolo sbagliato, buco del 2–3/12 |
| `LEGGIMI.md`, `QUESTIONI_APERTE.md`, `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md`, `PASSAGGIO_CONSEGNE_SUPABASE.md`, `INVENTARIO_DOCUMENTAZIONE.md`, `NOTE_PASSAGGIO_PYTHON.md` | `storia/<stesso nome>` | Riquadro «Storia» in testa con data; nessun'altra modifica | Già storia |
| `PASSAGGIO_PYTHON_SUPABASE.md` | `storia/PASSAGGIO_PYTHON_SUPABASE.md` | Riquadro: «progetto del 29/11; il 30/11 si è scelta la pagina che parla direttamente con Supabase; quello che vale oggi è in VERSIONE_ONLINE» | Testa falsa, strada abbandonata |
| `CALENDARIO_UNICO_…` | da decidere | — | Non è mio: decide Paolo con la chat O o T |

---

## 6. Come procedere (dopo l'ok)

**Ramo.** La cartella di lavoro è condivisa con la chat di produzione, che lavora su `main`: se cambio ramo qui, cambio ramo anche a lei. Propongo un **worktree** git sul ramo `documentazione` in una cartella separata (per esempio `C:\dev\crm-documentazione`, fuori da OneDrive), da cui fare commit; unione in `main` solo con l'ok di Paolo. Prima di ogni pezzo: `git pull` / `git rebase origin/main`.

**Fasi, a pezzi piccoli (un commit per documento):**
1. **Orientamento, nessun rischio**: `MAPPA_DOCUMENTAZIONE.md`, `VERSIONE_ONLINE.md`, `storia/` con le copie e i file brevi al vecchio posto, `CLAUDE.md`. Unione in main subito dopo l'ok, così tutte le chat vedono la mappa.
2. **Documenti di stato poco toccati dalle altre chat**: DOCUMENTO_GENERALE, GUIDA_CRM, STILI, ADATTIVITA, CAMPI, COLTIVAZIONE.
3. **Documenti condivisi con la produzione** (ARCHITETTURA, MODELLO_E_REGOLE, GUIDA_PROVE, SCHEMA): un documento alla volta, unito in main appena pronto, per non tenere aperte modifiche in conflitto.
4. **Documenti vivi delle altre chat**: solo le modifiche che Paolo approva dal §7.
5. Chiusura: controllo automatico dei rimandi (file e sezioni citati esistono), voce nel LOG di `_TRACK-RECORD.md`, copie su MEGA con l'avviso «copia del <data>, vale l'originale».

Una copia della documentazione prima delle modifiche resta nella storia di git (nessuna `doc_prima_*` nuova).

## 7. Proposte per i documenti vivi (solo con l'ok di Paolo)

**LISTA_LAVORI_CRM.md**
- Data in testa al 4/12.
- Allineare voce 72 (app registrata, segreti salvati, manca il consenso), voce T (16), AI (49), 49 («chiave da annullare» → superato, deciso il 2/12).
- La «D» di r.273 diventa una lettera nuova (AX).
- Segnare chiuse o superate 48, 52, 53 (e 49 se resta solo ciò che è già nella 50).
- Voce 64: piano, diario e tabelle in `storia/DIARIO_ACCESSI.md` (o in coda a MODELLO §11.18); in lista restano stato e passo 8.
- Regola di convivenza con la CODA: la LISTA è il **registro** (dettaglio e storia di ogni numero); la CODA è l'**unico posto di stato e priorità** e per ogni voce mette solo numero, una riga e il rimando. Ogni voce nuova della CODA prende subito un numero nella LISTA (74…).

**CODA_PRODUZIONE.md**: togliere le copie dello stato già nella LISTA (72, 64 passo 8), dare un numero alle voci che non l'hanno; sezione D rinominata per non confondersi con la lettera D.

**IPOTESI_SVILUPPO_POSTA_E_CRM.md**: «Note sul CRM esistente» → una riga di rimando alla voce 73; rimando a COLTIVAZIONE nel Modulo 4; titolo interno uguale al nome del file.

**RIFERIMENTI_E_NOTE_TECNICHE.md**: nota in §1 che CALENDARIO_UNICO scarta il COM.

## 8. Errori trovati nel codice o nell'ambiente (segnalati, non corretti)

1. **`node` non è installato su questo PC**: il `node --check` chiesto da CLAUDE.md §5 oggi non si può eseguire (il passaggio dell'1/12 indicava il `node.exe` dentro Playwright).
2. **`crm.css`: 2 dichiarazioni morte** (`strumenti/stili/css_morte.py`), contro la regola di STILI §2 («0 dopo ogni modifica»).
3. `stile-paolo.js` ~r.238 manda gli errori a `/api/clientlog`, che online non esiste (innocuo, ma inutile).

Nessuno è grave; li correggo solo se Paolo lo chiede (e in quel caso è lavoro della chat di produzione).

## 9. Decisioni per Paolo

1. **Alberatura** del §4 (nomi vivi invariati in radice, storia in `storia/` con file brevi al vecchio posto): ok?
2. **`VERSIONE_ONLINE.md`** nuovo: ok?
3. **Cronologia**: chiudere `MODIFICHE_25-26_NOV.md` al 4/12 (con il buco del 2–3/12 riempito da git) e aprire `CRONOLOGIA.md`? Oppure tenerla aperta e correggere solo il titolo dentro il file?
4. **SCHEMA.md**: opzione A (aggiunta datata con le differenze) o B (riscrittura dalle migrazioni)?
5. **AZIONI.md** in `storia/`: ok?
6. **GUIDA_CRM.md** ridotta a metodo e lezioni: ok?
7. **Copie `.bak`**: vale CLAUDE §0 («con git non servono») o §4.3 («sempre»)? Va scritta una regola sola.
8. **Ramo**: worktree separato `documentazione` (dove?), oppure altro?
9. **CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md**: in git e nel router, sotto la voce 72? E di quale chat è?
10. **Documenti vivi** (§7): quali modifiche approvi?
11. **ARCHITETTURA §5–7**: passare dalle mappe per numero di riga alle mappe per nome di funzione (lavoro lungo, ma non invecchia a ogni modifica)?
