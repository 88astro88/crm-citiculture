# Note per il passaggio a Python (dal Calendario unificato, stesso PC)

> **Documento di storia** — spostato in `storia/` il 4/12/2026 (riordino della documentazione). Racconta il progetto alla data scritta qui sotto: non descrive il CRM di oggi. Dove sta lo stato attuale: `MAPPA_DOCUMENTAZIONE.md` nella cartella principale.
>
> Superato il 30/11: non esiste un programma Python locale (niente Flask, SQLite, `.venv`); la pagina parla direttamente con Supabase (`VERSIONE_ONLINE.md`). Restano utili i punti 5 (utf-8), 6, 12, 15, 16 e 17.
Scritte da Paolo il 20/11/2026. Riferimento tecnico: `C:\Users\paolo\Desktop\calendario-unificato\ARCHITETTURA.md` (letto il 20/11).
Da rileggere prima di costruire qualsiasi cosa in Python per il CRM.

## Ambiente
1. Python 3.14 è già installato (`C:\Users\paolo\AppData\Local\Python\pythoncore-3.14-64`): non reinstallarlo. Creare una `.venv` DENTRO questa app (`py -m venv .venv`) e usare sempre `.venv\Scripts\python.exe`. Non usare la `.venv` del calendario.
2. Python 3.14 è recente: prima di scegliere una libreria verificare che si installi. Poche librerie e diffuse (Flask, sqlite3 integrato).
3. La porta 5057 è del calendario: scegliere un'altra porta fissa. Ascoltare solo su 127.0.0.1 (niente avvisi del firewall, nessuno da fuori). Se il server è già acceso, il secondo avvio deve solo aprire la finestra.
4. Con `pythonw.exe` (senza finestra) non c'è console: un `print` fa cadere il programma. Tutto va in un file di registro (`dati\app.log`).
5. Windows e le lettere accentate: aprire e scrivere sempre i file con `encoding="utf-8"`. Attenzione alle risposte lette da PowerShell, che aggiungono il BOM.

## Dati già esistenti (il punto più importante)
6. Se oggi l'app salva nel browser (localStorage o IndexedDB), quei dati appartengono all'indirizzo da cui è aperta la pagina. Aperta da `http://127.0.0.1:porta`, la pagina NON vede i dati salvati quando era un file (`file://`). Prima del passaggio: esportare i dati dal browser in un file, poi importarli nel database. Verificare che ci sia tutto prima di cancellare qualsiasi cosa.
7. Copia del file del database prima di ogni modifica alla sua struttura. Tabelle con `CREATE TABLE IF NOT EXISTS`; colonne nuove aggiunte senza perdere le vecchie.
8. Tutto il codice che legge e scrive i dati va in UN solo modulo (es. `store.py`): è l'unico da riscrivere per passare a Postgres.

## Server e pagina
9. Flask con `threaded=True`: SQLite con una connessione per chiamata e un lucchetto (`threading.Lock`). Nessuna connessione condivisa tra thread.
10. Dopo una modifica al codice Python il server va riavviato. Dopo una modifica a HTML, JS o CSS basta F5.
11. Pagina servita con `no-cache`, ma una finestra già aperta tiene la versione vecchia: va ricaricata. Mettere nella pagina un `PAGE_VERSION` e scriverlo nel registro all'avvio.
12. Errori della pagina mai silenziosi: intercettare `error` e `unhandledrejection`, mostrare un messaggio e mandarli al server (`POST /api/clientlog`) nel registro.
13. Se tutto il JavaScript sta in un unico `<script>`, un nome dichiarato due volte (`const x` due volte) blocca TUTTA la pagina. Dopo ogni modifica controllare la console del browser.
14. Mai aprire la pagina come file: le chiamate al server (`fetch`) funzionano solo da `http://127.0.0.1:porta`.

## Comportamento
15. Salvataggio ottimista: lo schermo cambia subito e il server salva dietro. Se il server non risponde, la modifica resta «in attesa» e non si perde.
16. Credenziali o chiavi di servizi esterni: in file nella cartella dati, mai nella pagina, mai condivise.
17. Le prove di scrittura si fanno su dati di prova o su una copia, mai sui dati veri.

## Avvio per l'utente
18. Un'icona sul desktop che avvia il server senza finestra nera (un piccolo `.vbs`) e apre la pagina in una finestra pulita (Chrome con `--app=http://127.0.0.1:porta`), più un `ferma.bat` che spegne il server cercando chi usa la porta. Windows tiene in memoria le icone in base al nome del file: per cambiare l'icona cambiare anche il nome del file `.ico`.
19. Il «contenitore» finale (pywebview o altro) lo decide Paolo: non sceglierlo per lui.
20. Documentazione aggiornata nella cartella dell'app (guida per l'utente + documentazione tecnica).

## Adattamenti per il CRM (miei, da confermare)
- Come nel calendario: la pagina disegna, il server decide, il database ricorda. Il CRM non ha servizi esterni: gli «adattatori» diventano gli **importatori** (Mokapen, file contatti, LinkedIn), con la stessa interfaccia.
- Differenza dal calendario: i dati del CRM sono relazionali (molti-a-molti), quindi tabelle vere con colonne e tabelle di collegamento, non JSON dentro colonne di testo; JSON solo per i campi accessori. Migrazioni numerate, in SQL con solo ciò che Postgres capisce allo stesso modo.
- Coda delle operazioni come nel calendario, che fa anche da storico e da annullamento (operazione inversa).
- Il file del database vivo non va in una cartella sincronizzata (OneDrive, Dropbox): copie di sicurezza datate sì.
- **Confermato da Paolo (20/11): i file della cartella CRM stanno su OneDrive.** Quindi il database vivo sta fuori dalla cartella sincronizzata, in `%LOCALAPPDATA%\CRM Citiculture\dati` (percorso in un file di configurazione); in questa cartella solo le copie di sicurezza datate (copia coerente tramite la funzione di backup di SQLite, prima di ogni import e una al giorno). Il codice, la pagina e la documentazione restano qui, su OneDrive.

## Nota del 29/11/2026 (di Claude, dopo la revisione della documentazione)
Le venti avvertenze qui sopra restano come Paolo le ha scritte. In più, verificato sul codice:
- Il progetto completo del passaggio è in `PASSAGGIO_PYTHON_SUPABASE.md` (decisioni prese, tabelle, campi calcolati, migrazione dal browser, utenti, fusi orari, registro).
- Punto 6: oggi nel browser ci sono 27 chiavi `crm_…` più `tema` (elenco in `ARCHITETTURA.md` §10) e il programma **non ha** una funzione per esportarle. Va costruita prima di ogni altra cosa.
- Punto 12: `stile/stile-paolo.js` intercetta già `error` e `unhandledrejection` e manda gli errori a `POST /api/clientlog` (`pageError`); oggi, senza server, la chiamata cade nel vuoto e resta solo l'avviso a video.
- Punto 13: i tre file del CRM sono funzioni immediate separate, scritte con `var` e `function`: un nome ripetuto non blocca la pagina, ma una funzione con lo stesso nome ne sostituisce un'altra in silenzio (`GUIDA_CRM.md` §13, errore 1).
