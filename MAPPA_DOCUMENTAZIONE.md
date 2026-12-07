# Mappa della documentazione del CRM

Aperta il 4/12/2026 con il riordino della documentazione (proposta: `storia/PROPOSTA_RIORDINO_DOCUMENTAZIONE_2026-12-04.md`).
Serve a tre cose: sapere **dove è finito un documento** che si cercava con il nome di prima (§1), sapere **a quale famiglia appartiene ogni documento, a cosa serve e chi ci lavora** (§2), sapere **cosa leggere per ogni lavoro** (§3).

Regole del riordino: niente si cancella (si sposta in `storia/` o in `_to_delete/`); al vecchio posto di un documento spostato resta un file breve che rimanda qui; i documenti vivi delle altre chat non si rinominano né si riscrivono senza l'ok di Paolo.

## 1. Cosa è cambiato il 4/12/2026

| Vecchio | Nuovo | Motivo |
|---|---|---|
| `LEGGIMI.md` | `storia/LEGGIMI.md` | Registro del 20–23/11 |
| `QUESTIONI_APERTE.md` | `storia/QUESTIONI_APERTE.md` | Questioni del 20–26/11; le aperte di oggi sono in `CODA_PRODUZIONE.md` e `LISTA_LAVORI_CRM.md` |
| `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` | `storia/PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` | Lavoro del 28–29/11, concluso |
| `PASSAGGIO_CONSEGNE_SUPABASE.md` | `storia/PASSAGGIO_CONSEGNE_SUPABASE.md` | Passaggio del 29–30/11; il §8 è ripreso in `VERSIONE_ONLINE.md` |
| `INVENTARIO_DOCUMENTAZIONE.md` | `storia/INVENTARIO_DOCUMENTAZIONE.md` | Fotografia del 29/11 |
| `NOTE_PASSAGGIO_PYTHON.md` | `storia/NOTE_PASSAGGIO_PYTHON.md` | Avvertenze per un programma Python locale mai costruito |
| `PASSAGGIO_PYTHON_SUPABASE.md` | `storia/PASSAGGIO_PYTHON_SUPABASE.md` | Progetto del 29/11, superato il 30/11 (la pagina parla direttamente con Supabase) |
| `AZIONI.md` | `storia/AZIONI.md` | Storia delle decisioni sulle azioni; le regole di oggi sono in `MODELLO_E_REGOLE.md` §7–§8 |
| `DOCUMENTO_GENERALE_CRM.md`, `MODELLO_E_REGOLE.md`, `ARCHITETTURA.md`, `SCHEMA.md`, `STILI.md`, `GUIDA_PROVE.md` | **stesso nome, riscritti** dal codice e dal database; la versione di prima è in `storia/<NOME>_fino_al_2026-12-04.md` | Descrivevano in parte il CRM offline del 29/11; ora descrivono il sito com'è. **Le sezioni sono rinumerate**: un rimando a una sezione scritto prima del 4/12 vale per la versione in `storia/` |
| `GUIDA_CRM.md` | stesso nome, ridotta a **metodo e lezioni**; la guida di prima in `storia/GUIDA_CRM_fino_al_2026-12-04.md` | Le parti sullo stato del programma stanno nei documenti di stato. Sezioni: §15 → §2, §13 → §3, §18 → §4, §19 → §5 |
| `ADATTIVITA_E_MOBILE.md`, `CAMPI_CONTATTI_AZIENDE.md`, `COLTIVAZIONE.md` | stesso nome, con un riquadro «Programmatico» in testa | Sono cose da fare o idee, non stato |
| — | `VERSIONE_ONLINE.md` (nuovo) | Cloudflare, Access, Supabase, pubblicazione, migrazioni, copie: prima a pezzi in tre documenti |
| — | `MAPPA_DOCUMENTAZIONE.md` (nuovo) | Questo documento |

**Riferimenti nel codice.** Codice e migrazioni citano alcuni documenti per nome e sezione (per esempio `MODELLO_E_REGOLE.md` §11.18 nelle migrazioni 013–015, §7.7 nella 006, `PASSAGGIO_PYTHON_SUPABASE.md` in `utenti.js`). Il codice non si tocca durante un lavoro di documentazione: questi rimandi valgono per le versioni in `storia/`; i file brevi al vecchio posto rimandano lì.

## 2. Le tre famiglie

Chat: **P** = produzione (codice) · **T** = sviluppi teorici · **O** = integrazione Outlook · **tutte**.

### 2.1 Router

| Documento | A cosa serve | Chi ci scrive |
|---|---|---|
| `CLAUDE.md` | Router: cosa leggere, regole di Paolo, cose da non fare | tutte |
| `MAPPA_DOCUMENTAZIONE.md` | Questo documento | chi riordina la documentazione |

### 2.2 Stato dell'arte — com'è il sito oggi

Scritti guardando codice e database (ognuno dice in testa a che data e a quali migrazioni corrisponde: il 7/12 DOCUMENTO_GENERALE, ARCHITETTURA, SCHEMA, VERSIONE_ONLINE e GUIDA_PROVE al 6/12 con 001–017; MODELLO_E_REGOLE e STILI ancora al 4/12 con 001–016). Niente cose da fare, niente cronaca: quando una cosa cambia si riscrive la frase. Li aggiorna la chat **P** quando cambia la parte che descrivono (`GUIDA_CRM.md` §5).

| Documento | È la fonte per |
|---|---|
| `DOCUMENTO_GENERALE_CRM.md` | Il CRM in una lettura e **cosa vede e fa chi lo usa**: accesso, aree, viste, schede, finestre, avvisi, mouse, tastiera, automatismi |
| `MODELLO_E_REGOLE.md` | **Regole**: deal, pipeline, stati, azioni, etichette, revisione, contatti e aziende, utenti e accessi, come le applicano pagina e database |
| `ARCHITETTURA.md` | **Codice**: file, ordine di caricamento, moduli, oggetti pubblici, eventi, chiavi salvate, sistemazioni dei dati, `db.js`, misure |
| `SCHEMA.md` | **Database**: tabelle, campi, vincoli, funzioni, regole riga per riga, trigger, migrazioni |
| `VERSIONE_ONLINE.md` | **Versione online**: Cloudflare, Access, Supabase, pubblicazione, schemi, script del database |
| `STILI.md` | **Aspetto**: fogli di stile, colori, temi, adattamento agli schermi |
| `GUIDA_PROVE.md` | **Prove**: come sono fatte e come si lanciano, offline e online |

### 2.3 Programmatici — cosa fare, cosa decidere, idee

| Documento | A cosa serve | Chi ci scrive |
|---|---|---|
| `LISTA_LAVORI_CRM.md` | Registro dei lavori: ogni richiesta ha un numero (Paolo) o una lettera (Claude), con dettaglio e storia; barrato = fatto | P |
| `CODA_PRODUZIONE.md` | Cosa costruire, correggere o decidere, in che ordine | P |
| `IPOTESI_SVILUPPO_POSTA_E_CRM.md` | Ipotesi di sviluppo (posta, milestone, project management, Vivaio): non sono decisioni | T |
| `RIFERIMENTI_E_NOTE_TECNICHE.md` | Materiale di supporto alle ipotesi | T |
| `INTEGRAZIONE_OUTLOOK.md` | Collegamento con Microsoft (voce 72) | O |
| `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` | Calendario Outlook: cosa serve per i prossimi passi (voce 72), estratto dalla proposta del Calendario unificato | O |
| `ADATTIVITA_E_MOBILE.md` | Cosa fare per tablet e telefono (lo stato di oggi: `STILI.md` §6) | P |
| `CAMPI_CONTATTI_AZIENDE.md` | Proposta dei campi di contatti e aziende (23/11), domande aperte | — |
| `COLTIVAZIONE.md` | Idea della coltivazione delle aziende (23/11), ripresa in `IPOTESI_…` Modulo 4 | — |
| `CALENDARIO_UNICO_DA_CALENDARIO_UNIFICATO.md` | Proposta della chat del Calendario unificato (4/12). Resta fuori da git (Paolo, 7/12): quello che serve è in `INTEGRAZIONE_CALENDARIO_OUTLOOK.md` | — |

### 2.4 Storia

| Documento | Cosa contiene |
|---|---|
| `storia/` | Documenti superati (§1), ognuno con un riquadro «Documento di storia» in testa, e le versioni dei documenti di stato fino al 4/12 |
| `MODIFICHE_25-26_NOV.md` | Cronologia corrente: dal 25/11 al 4/12, nonostante il titolo; il 2 e 3/12 stanno solo in `git log` |
| `git log` | La cronologia più completa dal 30/11 |

### 2.5 Metodo

| Documento | A cosa serve |
|---|---|
| `GUIDA_CRM.md` | Idee su cui è costruito il CRM, errori da non ripetere, come ricostruirlo, come tenere la documentazione |

### 2.6 Fuori da git (solo nella cartella del CRM)

| Documento | Nota |
|---|---|
| `CASI_DUBBI_DEAL.md` | Contiene nomi di clienti: non va su git né su MEGA |
| Copie `strumenti/*.bak`, `strumenti/doc_prima_*`, `strumenti/archivio/` | Copie di sicurezza vecchie; alcuni documenti di storia le citano, ma su GitHub non ci sono |

Copie su MEGA (`00.SKILLMASTER\CITICULTURE\CRM\`): `_TRACK-RECORD.md` (passaggio di consegne universale), copie con data di `CODA_PRODUZIONE.md`, `IPOTESI_SVILUPPO_POSTA_E_CRM.md`, `RIFERIMENTI_E_NOTE_TECNICHE.md`, `MAPPA_DOCUMENTAZIONE.md`. Vale sempre l'originale.

## 3. Cosa leggere per ogni lavoro

La tabella sta in **`CLAUDE.md` §3** (una sola copia, perché `CLAUDE.md` lo leggono tutte le chat all'avvio).
