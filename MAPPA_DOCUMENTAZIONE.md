# Mappa della documentazione del CRM

Aperta il 4/12/2026 con il riordino della documentazione (proposta: `storia/PROPOSTA_RIORDINO_DOCUMENTAZIONE_2026-12-04.md`).
Serve a tre cose: sapere **dove è finito un documento** che si cercava con il nome di prima (§1), sapere **a cosa serve ogni documento e chi ci lavora** (§2), sapere **cosa leggere per ogni lavoro** (§3).

Regole del riordino: niente si cancella (si sposta in `storia/` o in `_to_delete/`); al vecchio posto di un documento spostato resta un file breve che rimanda qui; i documenti vivi delle altre chat non si rinominano né si riscrivono senza l'ok di Paolo.

## 1. Vecchio nome → nuovo posto

| Vecchio nome | Nuovo posto | Data | Motivo |
|---|---|---|---|
| `LEGGIMI.md` | `storia/LEGGIMI.md` | 4/12/2026 | Registro del 20–23/11: storia |
| `QUESTIONI_APERTE.md` | `storia/QUESTIONI_APERTE.md` | 4/12/2026 | Questioni del 20–26/11; le aperte di oggi sono in `LISTA_LAVORI_CRM.md` e `CODA_PRODUZIONE.md` |
| `PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` | `storia/PASSAGGIO_CONSEGNE_DOCUMENTAZIONE.md` | 4/12/2026 | Lavoro del 28–29/11, concluso |
| `PASSAGGIO_CONSEGNE_SUPABASE.md` | `storia/PASSAGGIO_CONSEGNE_SUPABASE.md` | 4/12/2026 | Passaggio del 29–30/11; il suo §8 (Cloudflare, pubblicazione) è ripreso in `VERSIONE_ONLINE.md` |
| `INVENTARIO_DOCUMENTAZIONE.md` | `storia/INVENTARIO_DOCUMENTAZIONE.md` | 4/12/2026 | Fotografia del 29/11 |
| `NOTE_PASSAGGIO_PYTHON.md` | `storia/NOTE_PASSAGGIO_PYTHON.md` | 4/12/2026 | Avvertenze per un programma Python locale mai costruito |
| `PASSAGGIO_PYTHON_SUPABASE.md` | `storia/PASSAGGIO_PYTHON_SUPABASE.md` | 4/12/2026 | Progetto del 29/11, superato il 30/11 (la pagina parla direttamente con Supabase). Com'è oggi: `VERSIONE_ONLINE.md` |
| — | `VERSIONE_ONLINE.md` (nuovo) | 4/12/2026 | Cloudflare, Access, Supabase, pubblicazione, migrazioni, copie: prima stava a pezzi in tre documenti |
| — | `MAPPA_DOCUMENTAZIONE.md` (nuovo) | 4/12/2026 | Questo documento |

Nella proposta del 4/12 ci sono altri cambiamenti **ancora da decidere con Paolo** (cronologia, `AZIONI.md` in storia, riscrittura di `SCHEMA.md`, pulizia dei documenti di stato). Quando vengono fatti, si aggiungono righe qui sopra.

## 2. I documenti, uno per uno

Chat: **P** = produzione (codice) · **T** = sviluppi teorici · **O** = integrazione Outlook · **tutte**.

### 2.1 Lavori (documenti vivi)

| Documento | A cosa serve | Chi ci scrive |
|---|---|---|
| `CLAUDE.md` | Router: cosa leggere, regole di Paolo, cose da non fare | tutte |
| `LISTA_LAVORI_CRM.md` | Registro dei lavori: ogni richiesta ha un numero (Paolo) o una lettera (Claude), con dettaglio e storia; barrato = fatto | P |
| `CODA_PRODUZIONE.md` | Cosa costruire, correggere o decidere, in che ordine | P |
| `IPOTESI_SVILUPPO_POSTA_E_CRM.md` | Ipotesi di sviluppo (posta, milestone, project management, Vivaio): non sono decisioni | T |
| `RIFERIMENTI_E_NOTE_TECNICHE.md` | Materiale di supporto alle ipotesi | T |
| `INTEGRAZIONE_OUTLOOK.md` | Collegamento con Microsoft (voce 72) | O |

### 2.2 Il programma oggi (una fonte per argomento)

| Documento | È la fonte per | Chi ci scrive |
|---|---|---|
| `DOCUMENTO_GENERALE_CRM.md` | Panoramica del progetto e **comportamento a schermo** (§5–§8: aree, sfondo, finestre, avvisi, mouse, tastiera, automatismi) | P |
| `MODELLO_E_REGOLE.md` | **Regole** di comportamento: deal, pipeline, stati, azioni, revisione, contatti, utenti e accessi | P |
| `ARCHITETTURA.md` | **Codice**: file, moduli, funzioni pubbliche, eventi, chiavi salvate, sistemazioni dei dati; §15 dettaglio di `db.js` | P |
| `VERSIONE_ONLINE.md` | **Versione online**: Cloudflare, Access, Supabase, pubblicazione, migrazioni, copie del database | P |
| `SCHEMA.md` | **Database**: tabelle e campi (bozza del 23/11 con aggiunte datate; per le tabelle vere fanno fede le migrazioni) | P |
| `STILI.md` | **Aspetto**: quale foglio gestisce cosa, colori, temi | P |
| `ADATTIVITA_E_MOBILE.md` | Schermi stretti, tablet e tocco | P |
| `GUIDA_PROVE.md` | **Prove**: come sono fatte e come si lanciano, offline e online | P |
| `GUIDA_CRM.md` | Metodo e lezioni: errori da non ripetere (§13), idee riusabili (§15), come ricostruire (§18), come aggiornare la documentazione (§19) | P |
| `CAMPI_CONTATTI_AZIENDE.md` | Proposta dei campi di contatti e aziende (23/11); il realizzato è in `MODELLO_E_REGOLE.md` §9 | — |
| `COLTIVAZIONE.md` | Idea della coltivazione delle aziende (23/11); ripresa in `IPOTESI_SVILUPPO_POSTA_E_CRM.md`, Modulo 4 | — |
| `AZIONI.md` | Storia delle decisioni sulle azioni; lo stato di oggi è in `MODELLO_E_REGOLE.md` §7–§8 | — |

### 2.3 Cronologia e storia

| Documento | Cosa contiene |
|---|---|
| `MODIFICHE_25-26_NOV.md` | Cronologia corrente: dal 25/11 al 4/12, nonostante il titolo. Mancano il 2 e il 3/12 (stanno in `git log`) |
| `storia/` | Documenti superati, ognuno con un riquadro «Documento di storia» in testa (§1) |
| `git log` | La cronologia più completa dal 30/11 |

### 2.4 Fuori da git (solo in questa cartella)

| Documento | Nota |
|---|---|
| `CASI_DUBBI_DEAL.md` | Contiene nomi di clienti: non va su git né su MEGA |
| Copie `strumenti/*.bak`, `strumenti/doc_prima_*`, `strumenti/archivio/` | Copie di sicurezza vecchie; i documenti le citano ma su GitHub non ci sono |

Copie su MEGA (`00.SKILLMASTER\CITICULTURE\CRM\`): `_TRACK-RECORD.md` (passaggio di consegne universale), copie con data di `CODA_PRODUZIONE.md`, `IPOTESI_SVILUPPO_POSTA_E_CRM.md`, `RIFERIMENTI_E_NOTE_TECNICHE.md`. Vale sempre l'originale.

## 3. Cosa leggere per ogni lavoro

La tabella sta in **`CLAUDE.md` §3** (una sola copia, perché `CLAUDE.md` lo leggono tutte le chat all'avvio).
