# CRM — questioni aperte, nell'ordine in cui affrontarle

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Superato il 4/12: il «Quadro al 29/11» dà per aperte cose poi fatte (codici univoci, database, utenti e login, repository, soglia dei 14 giorni). Le cose aperte oggi stanno in `LISTA_LAVORI_CRM.md` e `CODA_PRODUZIONE.md`. Nota: la voce 68 della lista riapre il tema «deal in più pipeline», qui dato per chiuso.
Aggiornato il 20/11/2026, con aggiunte fino al 26/11 e revisione del 29/11. Per ogni voce: stato, da cosa dipende, cosa serve da Paolo.

> **Revisione del 29/11/2026.** Questo file raccoglie riflessioni e questioni dal 20 al 26/11: molte sono state decise o realizzate. **Le cose da fare oggi stanno solo in `LISTA_LAVORI_CRM.md`.** Qui sotto, subito, il quadro di cosa è chiuso e cosa resta; nel testo originale le voci chiuse sono segnate tra parentesi. Copia di prima: `strumenti/doc_prima_29-11/QUESTIONI_APERTE.md`.

## Quadro al 29/11/2026

**Chiuse (decise o realizzate)**
- Deal in più pipeline o pipeline generica: **un deal, una pipeline**, duplicabile o spostabile (20 e 23/11); i 5 deal con più pipeline separati nel programma (25/11).
- Pipeline personalizzabili, selettore in barra, «Cerca per» (23/11); Prospect, «Attivati», win e fail obbligatori (25 e 28/11).
- Azioni e task list: catalogo, azioni solo sui deal, area Azioni, effetti sullo stato come proposta modificabile (25–28/11).
- Aree Contatti e Aziende, v1 (23/11).
- Azioni in entrata: selettore Lascia in sospeso · Follow-up · Fail; gestione per collegamenti (26–27/11).
- Valori predefiniti di una nuova azione: nasce sempre DA FARE (28/11).
- Forzature: oggi «Variazione manuale» (26 e 28/11).
- Campi modificabili dalla scheda del deal (28/11).
- Bacheca con moltissime colonne: barra compatta oltre 16 (23/11).
- `CLAUDE.md` come router: scritto il 29/11.

**Ancora aperte**
- Standby o stato «Da rilanciare / recall 2027» per i deal in attesa di una data (punto 2).
- Vinto e perso: bastano stato più chiusura? (punto 4). Linearità della pipeline (punto 5). Titolo del deal quando un'azienda ne ha più d'uno (punto 3).
- Un nome di stato ha lo stesso tipo in tutte le pipeline (limite).
- Codici univoci; fonti e procedure dei dati; import ed export con Mokapen; dati freschi.
- Database, utenti e login, impostazioni per account, registro di chi ha fatto cosa, fusi orari: `PASSAGGIO_PYTHON_SUPABASE.md`; lista lavori, voce 11.
- Deal «Non assegnati» (voce T); filtri uniformi tra le viste (AF); vista di apertura dell'area Azioni (AM); Vivaio (AL); coltivazione (`COLTIVAZIONE.md`).
- Eliminare un deal creato a mano; trascinamento su touch; colori del marchio rispetto allo stile; le due frecce tonde della bacheca.
- Soglia dei 14 giorni dei deal fermi (configurabile?) e filtro «Fermi».
Lo stato dell'app (cosa funziona oggi) sta in `GUIDA_CRM.md` e `LEGGIMI.md`.

## Già fatto (non più aperto)
Tacche e navigazione, bacheca, filtri a spunte, "Visualizza per", guida e archivio, temi Sabbia e Salvia (default di sistema, niente pulsante «Sistema»), priorità tolta, nuovo deal da doppio clic / tasto destro, deal sospeso (motivo obbligatorio, conferma).

## Decisioni già prese (20/11)
Il CRM sostituisce Mokapen e deve fare tutto · prima in locale, ma pronto per essere portato online · obiettivo Postgres su Supabase · priorità e «urgenza» tolte · login con super amministratore (Paolo), da fare dopo la scelta del database · impostazioni e viste salvate per account, idem · il tema scelto è una preferenza per utente.

## Appunti da conservare (20/11, riflessioni di Paolo, non decisioni definitive)
- **Pipeline generica.** *(Chiusa il 23/11: non si fa; un deal sta in una sola pipeline e i non assegnati stanno in «Non assegnati».)* Idea: i deal nascono in una pipeline «Generica» (una pipeline come le altre, con stati propri) e ci restano finché non si decide dove vanno; sostituisce lo stato «da assegnare» ovunque. Corrisponde ai deal «Senza etichetta» di Mokapen.
- **Import da Mokapen.** *(Superato il 23 e 25/11: i deal con più etichette sono stati separati, uno per pipeline.)* Un deal con più etichette (più pipeline) è quasi sempre un deal per cui non c'è ancora un tema deciso, o lo si deduce dalle comunicazioni avviate: **se ne ha più di una, va nella pipeline Generica** (un solo deal, non duplicato).
- **Export verso Mokapen.** Un deal che nel nuovo CRM sta in più pipeline specifiche **va duplicato** (un record per pipeline/etichetta), perché in Mokapen una pipeline vale una sola etichetta. Serve tenere il collegamento tra il deal del CRM e i suoi record Mokapen. *(Interpretazione da confermare.)*
- **Assegnare non vuol dire solo duplicare.** Dalla Generica (e tra pipeline) ci deve essere l'opzione **Sposta in un'altra pipeline**, oltre ad **Aggiungi a un'altra pipeline**. Da fare nell'interfaccia e nelle regole delle azioni.
- **Sospeso e import.** Lo stato «Sospeso» (con motivo obbligatorio) va definito anche in fase di importazione: va dato **solo ai deal volutamente sospesi**. Servono criteri espliciti per riconoscerli nei dati di Mokapen (stati come «recall per 2027», azioni tipo «no budget» o «richiamare a luglio»), con elenco da rivedere a mano prima dell'import, e il motivo da ricavare dalle note esistenti.
- **Codici univoci.** Da definire insieme allo schema (punto 1): vedi sotto.

### Codici univoci — proposta (da discutere)
- Oggi: i deal hanno «DL-» + numero Mokapen (es. DL-053943); quelli nuovi «NUOVO-001», solo locali. Non va bene per un database.
- Due livelli: un id tecnico interno, immutabile e mai riutilizzato (UUID in Postgres), e un **codice leggibile con prefisso** per ogni entità (DL deal, CT contatto, AZ azienda, PL pipeline, AC azione, US utente), progressivo, mai riassegnato, anche se l'oggetto viene cancellato.
- Una tabella degli **identificativi esterni** (sistema, id esterno, id CRM): Mokapen, LinkedIn, file di Caterina, ecc. È ciò che rende l'import ripetibile e senza doppioni.
- *(Superato il 23/11: un deal sta in una sola pipeline; la copia in un'altra pipeline è un deal con il suo codice.)* Un deal in più pipeline ha **un solo codice**; le pipeline stanno in una tabella di collegamento con il loro stato. La duplicazione esiste solo nell'export Mokapen (vedi sopra).
- Per riconoscere contatti e aziende già presenti si usano chiavi di confronto (email, URL LinkedIn, partita IVA), che non sono id.

## Ordine di lavoro
1. **Modello dei dati.** Blocca tutto il resto. *(La domanda sulle pipeline è chiusa dal 23/11; lo schema è in `SCHEMA.md` e `PASSAGGIO_PYTHON_SUPABASE.md` §5.)* Aperto: un deal già assegnato può stare in più pipeline, oppure esiste uno stato «generico / da assegnare» che lo mostra ovunque finché non lo si assegna (contatti approcciati senza sapere dove andranno)? Poi: entità (contatti, aziende, deal, pipeline personalizzabili con stati propri, etichette, azioni, utenti), campi di contatti e aziende (più mail, telefoni, social, ruolo), relazioni molti-a-molti. Risultato: schema in SQL standard.
2. **Azioni e task list (punto 12).** *(Fatto tra il 25 e il 28/11.)* Catalogo dei tipi di azione, azioni sui deal, regole di effetto sugli stati per pipeline, modelli per stato, area «Azioni» trasversale. Aperto: lista delle azioni che Paolo ha in mente; effetti automatici o proposti; azioni senza deal sì/no. Dipende da 1.
3. **Pipeline come contesto.** *(Fatto il 23/11; restano i percorsi non lineari.)* Interruttore di pipeline in barra (compartimenti stagni, identità visiva, «Tutte» come panoramica), selettore dello scope di ricerca dentro il campo di ricerca, pipeline personalizzabili (stati propri, anche non lineari). Dipende da 1 per la parte dati; l'interruttore si può fare prima.
4. **Fonti e procedure dei dati.** Inventario delle fonti (Mokapen, file contatti, LinkedIn, chatbot), mappatura campi, import ripetibile e non distruttivo con rapporto delle differenze, export, convivenza con Mokapen finché non si spegne, dati freschi (oggi fermi al 28/10, 389 deal su 504). Dipende da 1.
5. **Database e server.** Postgres su Supabase come obiettivo. Aperto: come funziona prima di arrivarci (SQLite locale con schema compatibile, oppure Postgres locale?). Id propri, tabelle di collegamento, cancellazione morbida, storico modifiche, Excel solo come import/export, piccolo server locale. Dipende da 1 e 4.
6. **Aree Contatti e Aziende.** *(Fatta la v1 il 23/11.)* Livello sopra le viste (Deal | Contatti | Aziende | Azioni), elenco con filtri, sottoelenchi (raggruppamento a due livelli o righe espandibili). Dipende da 1 e 5.
7. **Azioni e regole implementate.** *(Fatto tra il 25 e il 28/11, nel browser; lo storico con utente arriva con il database.)* Area Azioni, effetti sugli stati con storico e annullamento, modelli per stato. Dipende da 2 e 5.
8. **Utenze e login.** Super amministratore, ruoli, mappatura dei 5 utenti esistenti, chi vede quali pipeline. Dipende da 5.
9. **Impostazioni per account e viste salvate.** Tema, menu, vista iniziale per utente; una vista salvata = stato dell'interfaccia con nome, proprietario ed eventuale condivisione. Dipende da 8.
10. **Repository e Claude Code.** *(`CLAUDE.md` scritto il 29/11; 45 prove con esecutore dal 28/11; repository non ancora creato.)* Repository, file `CLAUDE.md` come router, test e migrazioni. Conviene al momento del punto 5.

## Piccole, non bloccanti (si fanno quando serve)
- Bacheca: tenere o togliere le due frecce tonde? (domanda pendente)
- Sospeso: serve come filtro o raggruppamento? Esclusione dai conteggi?
- Eliminare un deal creato a mano; ~~campi modificabili dalla scheda~~ (fatto il 28/11); trascinamento su touch.
- ~~Raggruppando la bacheca per azienda le colonne sono circa 324: serve una soluzione.~~ (Fatto il 23/11: barra compatta oltre 16 colonne.)
- Copiare guida e documenti nel progetto Claude «CITIC_sviluppo».
- Colori del marchio rispetto al tuo stile.
- Aggiornare GUIDA_CRM, LEGGIMI e archivio dopo ogni passo importante.


## Aggiornamento 23/11/2026 — pipeline e prima importazione

- Un deal sta in **una sola pipeline**; per metterlo in un'altra si duplica.
- Alla prima importazione da Mokapen: i deal con più di una pipeline (5: BasicNet, Gruppo Iren, AROL SPA, Endurance Overseas, EGO Energy) si tengono da parte e si valutano uno a uno per ultimi.
- La coltivazione è rimandata: conclusioni in `COLTIVAZIONE.md`.


## Aggiornamento 23/11/2026 — da decidere, dopo le pipeline personalizzabili

- **Punto 2 — Sospeso o "Da rilanciare / recall 2027"?** Il deal in attesa di una data futura è uno stato o il tab Sospeso? Da decidere.
- **Punto 4 — Vinto e perso: stati o chiusure?** Oggi sono stati con tipo (vinto/perso) più una chiusura con motivo (e cifra per i vinti). Da confermare se basta.
- **Punto 5 — Linearità della pipeline.** Forse risolta dal tab Sospeso; da rivedere.
- **Punto 3, in parole semplici:** se un'azienda ha più deal, il titolo oggi è il nome dell'azienda. Il titolo deve dire a cosa serve il deal, altrimenti non si distinguono.
- **Limite noto:** un nome di stato ha lo stesso tipo (aperto/vinto/perso) in tutte le pipeline.
- **Limite noto:** per i deal importati, "nello stato da" usa la data di aggiornamento del file.
- Fasce orarie degli utenti e scadenze delle azioni: da definire (fuso per utente; oggi vale l'orologio del browser).
- *(Chiusa il 26–27/11.)* Azioni in entrata: serve una gestione propria, non fatta/non fatta ma «abbiamo ripreso o no il lavoro dopo?» (pulsanti adeguati). Da gestire anche le ricevute senza pulsante premuto ma seguite da azioni successive: non devono risultare «senza risposta». Solo appunto.
- *(Fatto il 26–27/11: deal fermi e interruttore «Mostra solo azioni ancora da gestire».)* Da riprendere (26/11): (1) alert sui deal fermi da un po': proseguire o almeno fissare un'azione futura (follow-up o risposta); (2) Agenda: switch «task list» (da fare nostre + in attesa di risposta) o «tutto» (anche passate, fatte, ricevute); Agenda da migliorare.

- (26/11) v1 da rivedere con Paolo: ~~regola «Ripresa» delle azioni in entrata~~ (tolta il 26/11 pomeriggio), soglia di 14 giorni dei deal fermi (configurabile?), filtro «Fermi», rifinitura dell'Agenda.
- *(Superata il 28/11: una nuova azione nasce sempre DA FARE, qualunque sia la data.)* (26/11, solo nota, non applicata) Valori predefiniti alla creazione di un'azione: data futura → Da fare in automatico (modificabile); data di oggi → scelta libera con Da fare preselezionato; data passata → Fatto. Oggi il form propone Fatta per adesso/passato.
- *(Chiusa il 27/11: la ricevuta è sempre completata; se nessuna azione la gestisce «attende risposta».)* (26/11, in discussione) Azioni in entrata: Paolo le vorrebbe «da fare» di default, con etichetta legata alla risposta (in attesa di risposta / risposta avuta); oggi sono sempre fatte con etichetta derivata Da riprendere / Ripresa.
- (26/11, deciso e realizzato) Forzature = «Cambio di rotta»: azione di sistema automatica con motivo obbligatorio (vedi `AZIONI.md`). Da collegare: Follow-up annullato / Fail annullato della ricevuta. *(Fatto il 27/11 in altra forma: «Azione annullata» e «Azione riaperta»; dal 28/11 il nome è «Variazione manuale».)*
- (26/11, da discutere) **Log di audit**: ogni scrittura su deal, contatti/aziende, pipeline e azioni deve registrare quale utente l'ha fatta (chi, cosa, quando, valore prima/dopo), solo in aggiunta, non visibile a tutti ma consultabile da chi ha il permesso. Oggi, senza utenti reali (localStorage), non è garantibile: va fatto lato server con Supabase (autenticazione + trigger) per non essere falsificabile dal browser.
- (26/11, deciso e realizzato) Azioni in entrata: nuovo modello In attesa di risposta / Follow-up / Fail e rinomina Standby (vedi `AZIONI.md`). Resta da decidere: i nomi definitivi delle etichette («In attesa di risposta», «Follow-up») e se il Follow-up debba aprire anche una scadenza. *(Nomi scelti il 26–27/11: badge «Attende risposta» e «✔ Follow-up», filtro «Senza risposta».)*
- *(Confluita nella voce 21 della lista lavori; dal 26/11 sera il pannello ha l'azione in cima a tutta larghezza.)* (26/11, DA RICORDARE a Paolo) Decidere come distribuire comandi e visualizzazione tra l'azione vista a sinistra e l'azione rappresentata a destra (oggi i comandi — interruttore, esito, selettore ricevuta — stanno nella riga a destra, i campi a sinistra).
