# Adattività e mobile: capitolo aperto

> **Programmatico** (4/12/2026): cosa fare e cosa decidere per tablet e telefono. Com'è oggi l'adattamento agli schermi: `STILI.md` §6. Attenzione: il §1 qui sotto dice che il menu va sopra il contenuto sotto gli 860 px; nel codice la soglia è **720 px** (`stile/stile-paolo.css`) e a 860 px cambia solo il pannello azione.

Aperto il 4/12/2026 su richiesta di Paolo: «apri un capitolo adattività, che ci riguarda anche per il mobile». Raccoglie i problemi del CRM alle varie larghezze di schermo, dal telefono al monitor grande, e il piano per risolverli. Si aggiorna man mano; le voci risolte si barrano con la data.

## 1. Da dove partiamo

- **Una sola regola di adattamento.** Il CRM è stato pensato per lo schermo del computer. Sotto gli 860 px di larghezza `stile/stile-paolo.css` mette la colonna delle aree sopra il contenuto invece che a sinistra; per il resto non ci sono regole pensate per tablet e telefono.
- **Le finestre hanno larghezza fissa.** La scheda del deal è larga 460 px, il pannello azione fino a 1120 px (96% dello schermo), e si spostano col trascinamento. Il telefono non ha trascinamento né passaggio del mouse.
- **Molto funziona solo col mouse.** Diverse cose esistono solo col mouse: il menu del tasto destro sulle tessere, il passaggio del mouse (pallino delle barre delle colonne, suggerimenti), il trascinamento tra colonne.

## 2. Misure del 4/12 (pagina online, scheda del deal aperta)

| Larghezza | Pagina | Scheda del deal (sola lettura) | Scheda del deal (modifica) |
|---|---|---|---|
| 1440 × 900 | dentro i margini | dentro (460 px) | dentro |
| 1280 × 800 | dentro | dentro | dentro |
| 1024 × 768 | dentro | dentro | dentro |
| 768 × 1024 (tablet) | dentro | dentro | dentro |
| 390 × 844 (telefono) | dentro | **esce dai margini** | **esce dai margini** |

Sul telefono la scheda è larga 367 px, ma il contenuto ne occupa circa 390. Escono la riga Pipeline/Stato, i pulsanti «Sposta…/Duplica…», il blocco dei campi (`.sch-dlw`) e i pulsanti occhio/matita/Salva.

**La segnalazione di Paolo del 3/12** (al computer: nella scheda del deal il contenuto esce dai margini, compare lo scorrimento orizzontale, a sinistra etichette e testi tagliati nelle sezioni azioni e descrizione) **non si riproduce** alle larghezze normali. Probabili cause, da verificare:
- lo **zoom del browser** o la **scala di Windows** al 125–150%, cioè meno spazio effettivo;
- una finestra del browser stretta;
- il **pannello azione** (`#azP`) invece della scheda del deal.

Serve una schermata del momento in cui succede, con la percentuale di zoom del browser.

## 3. Da fare (proposta, in ordine)

1. **Riprodurre la segnalazione del 3/12** (zoom, scala di Windows, pannello azione) e correggerla.
2. **Scheda del deal e pannello azione sul telefono**: a tutta larghezza; etichette sopra i campi invece che di fianco; righe che vanno a capo; niente trascinamento.
3. **Viste**:
   - **Pipeline**: colonne che scorrono di lato con il dito, una alla volta.
   - **Elenco**: meno colonne, una riga per deal.
   - **Agenda**: un giorno alla volta.
4. **Comandi senza mouse**:
   - un pulsante «…» sulle tessere al posto del tasto destro;
   - le funzioni del passaggio del mouse raggiungibili anche col tocco;
   - lo spostamento tra colonne anche dal menu, oltre che col trascinamento.
5. **Prove automatiche** alle cinque larghezze di questo capitolo, con il controllo «niente esce dai margini» (l'elenco di cosa esce, come nelle misure qui sopra).

## 4. Da decidere (Paolo)

- **Cosa si fa dal telefono**:
  - tutto;
  - consultazione più azioni rapide: registrare un'azione, cambiare stato, chiamare o scrivere a un contatto;
  - sola lettura.
- **Installazione**: va bene la pagina web, oppure serve l'installazione come app sul telefono (icona sulla schermata Home, PWA)?
- **Tablet**: come il computer o come il telefono?
