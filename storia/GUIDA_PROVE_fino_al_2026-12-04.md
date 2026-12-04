# CRM Citiculture — guida alle prove automatiche

Scritto il 29/11/2026. Le prove dicono se il programma fa ancora ciò che deve dopo una modifica. Sono **45** (**51** dal 29/11, con `tempi`; `azioni2` dal 29/11 controlla che l'area si apra su Agenda e che dopo il ricaricamento riparta da Agenda anche se si era su Mese con `menu_deal`, `menu_azioni`, `segno_filtri`, `filtri_laterali` e `cerca_azioni`, scritte ma non ancora lanciate nella serie), tutte in `strumenti/`, e si lanciano con un solo comando.

## 1. Come sono fatte

- Ogni prova è un file `strumenti/verifica_crm_<nome>.py`. Usa Playwright (Python) per aprire `CRM.html` da `file://` in un Chromium senza finestra, fare clic e trascinamenti come un utente e leggere il risultato.
- Ogni prova parte da un browser vuoto: nessun dato salvato, quindi vede i 396 deal e le 159 azioni di partenza. **Non tocca i dati di chi usa il CRM** (quelli stanno nel browser della persona).
- Ogni prova controlla anche che la pagina non scriva errori in console.
- `strumenti/esegui_prove.py` è l'esecutore: lancia le prove una dopo l'altra e per ognuna scrive un esito.
- `strumenti/chkshim.py` fa sì che le prove scritte per i vecchi menu a tendina dei filtri pilotino le caselle di oggi.
- Alcune prove salvano immagini in `verifica/` (dentro la cartella CRM).

## 2. Preparare l'ambiente

Le prove girano nella macchina di lavoro di Claude (Linux), non sul PC di Paolo. **L'ambiente non resta da una sessione all'altra**: va controllato ogni volta.

```
# 1. Playwright c'è?
python3 -c "import playwright" || python3 -m pip install --user playwright

# 2. Chromium, in una cartella stabile (quella predefinita, ~/.cache, viene svuotata tra una chiamata e l'altra)
export PLAYWRIGHT_BROWSERS_PATH="$HOME/pwb"
ls "$PLAYWRIGHT_BROWSERS_PATH" 2>/dev/null | grep -q chromium || python3 -m playwright install chromium

# 3. libXdamage (manca nel sistema): deve esistere /tmp/xd/usr/lib/x86_64-linux-gnu/libXdamage.so.1
export LD_LIBRARY_PATH=/tmp/xd/usr/lib/x86_64-linux-gnu
```

Note:
- Il 29/11 i passi 1 e 2 sono serviti (circa due minuti); `/tmp/xd` c'era ancora dalle sessioni precedenti.
- Se `/tmp/xd` manca: `apt-get download libxdamage1`, poi `dpkg -x libxdamage1*.deb /tmp/xd` (procedura annotata il 23/11; il 29/11 non è servito rifarla).
- `PLAYWRIGHT_BROWSERS_PATH` va esportata in **ogni** chiamata che lancia le prove, insieme a `LD_LIBRARY_PATH`. L'esecutore imposta da solo `LD_LIBRARY_PATH` se manca, non l'altra.
- Senza browser l'errore è «Executable doesn't exist»: è l'ambiente, non il programma.
- `PermissionError` su `/tmp/….png`: è l'ambiente, non il programma (tre prove scrivono un'immagine in un percorso fisso di `/tmp`; vedi §9).

## 3. Lanciare le prove

```
cd "<cartella CRM>"
export PLAYWRIGHT_BROWSERS_PATH="$HOME/pwb" LD_LIBRARY_PATH=/tmp/xd/usr/lib/x86_64-linux-gnu
python3 strumenti/esegui_prove.py "$PWD" [nome ...]      # senza nomi: tutte e 45
```

`<cartella CRM>` da `device_bash` è `$HOME/mnt/CRM` se è collegata la sola cartella CRM, oppure `$HOME/mnt/Citiculture ROOT - CITICULTURE/99. SVILUPPO/99 APPLICATIVI/CRM` se è collegata la radice.
Elenco dei nomi: `ls strumenti/verifica_crm_*.py | sed 's/.*verifica_crm_//; s/\.py$//'`.

**Regole**
1. **In primo piano.** I processi lasciati in background vengono chiusi a fine chiamata.
2. **Al massimo 4 esecutori insieme.** Con 8 compaiono falsi rossi (prove troppo lente); il 29/11 ne sono comparsi due anche con 4: meglio 2 o 3.
3. **Una chiamata dura al massimo 180 secondi**: le 45 prove non stanno in una chiamata sola. Lanciarle a gruppi di nomi.
4. **Mai `pkill -f esegui_prove`**: uccide anche la shell.
5. Una prova che supera 110 secondi viene fermata dall'esecutore con ERRORE.
6. Un rosso isolato sotto carico va rilanciato da solo prima di crederci.

## 4. Gli esiti

| Esito | Significato |
|---|---|
| **OK** | Tutti i controlli della prova tornano. |
| **FALLITA** | Almeno un controllo non torna: l'esecutore dice quale. |
| **ERRORE** | La prova si è interrotta (eccezione, browser mancante) o è stata troppo lenta. |
| **BASE** | La prova stampa solo un riepilogo senza valori attesi: si è controllato solo che la pagina non dia errori. Dal 28/11 nessuna prova è più in questo stato. |
| **SENZA ESITO** | La prova non dichiara se è andata bene e non riporta gli errori della pagina. Non deve succedere. |

Due modi in cui una prova dichiara l'esito:
- stampa `FALLITI: []` (oppure l'elenco dei controlli falliti): 20 prove;
- stampa un riepilogo, e i valori attesi stanno nel dizionario `ATTESI` dentro `esegui_prove.py`: 25 prove.

Stato al 28/11 sera: **45 su 45 OK**. Esito dell'ultimo lancio completo: in fondo, §9.

## 5. Le 45 prove

### Area Deal: viste, filtri, navigazione (17)

| Nome | Cosa controlla |
|---|---|
| `temi` | Tema di partenza uguale a quello del sistema; quattro temi applicati; scelta ricordata; pulsanti dentro la colonna. |
| `segno_filtri` (29/11) | A menu chiuso il pulsante del menu mostra il numero dei filtri laterali attivi, nei Deal e nelle Azioni; Azzera lo toglie. Stampa `FALLITI: []`. Provata una volta come sonda il 29/11: 10 controlli OK. **Da lanciare nella serie.** |
| `filtri_laterali` (29/11) | Deal: Categoria in testa, filtra e restringe le pipeline, nascosta in Pipeline, azzerata da «Azzera filtri». Azioni: stessi filtri nello stesso ordine in Agenda, Settimana e Mese, senza Esito; Categoria restringe Pipeline, Canale restringe Tipo. Provata una volta come sonda il 29/11: 11 controlli OK. **Da lanciare nella serie.** |
| `cerca_azioni` (29/11) | «Cerca per» dell'area Azioni: sette voci, ricerca per deal, pipeline, categoria, testo; testo grigio; scelta che vale cambiando vista e che riparte da «Tutto» dopo il ricaricamento. Provata una volta come sonda il 29/11: 9 controlli OK. **Da lanciare nella serie.** |
| `da_sistemare` (29/11 sera) | Area «Da sistemare»: tre gruppi e numero sulla rotellina; Colloca con Annulla; deal senza responsabile nascosto agli utenti e riassegnato; data alle azioni e conferma della presunta; eliminazione in blocco nel cestino con il motivo. |
| `utenti` (29/11 sera) | Pagina di accesso con password (utente senza password, password sbagliata, giusta; «Esci»; password salvate solo come impronta);  il superamministratore vede tutto; un utente vede solo i suoi deal finché il superamministratore non gli concede altri responsabili e i non assegnati; Impostazioni (Utenti, Team, Registro) secondo il ruolo; firma delle azioni; registro; cestino con «chi l'ha fatto» secondo il ruolo; ripristino di un'azione. |
| `etichette_deal` (29/11) | Etichetta del deal: una sola per tessera, nell'ordine Vinto/Perso · Standby · Deal scaduto · Deal fermo · ultima azione; vinto con scadenza superata resta vinto; debito + scadenza superata = «Deal scaduto» (anche nel riquadro della scheda); niente più regola dei 14 giorni; «Revisione» al posto di «Variazione manuale»; dal 3/12 (controlli 12–19) limiti del deal sempre controllati, CHECK DATE con azione in agenda, niente DEAL FERMO con azione in agenda, riquadro e «Sposta la scadenza». |
| `tempi` (29/11) | Durata massima degli stati (solo da Attivati, salvata e ricaricata), scadenza e obiettivo nella scheda («superata da N giorni», «€ 12.000»), attesa massima spenta di partenza e accendibile, AZIONE FERMA che vince su IN RITARDO, in «Da gestire» e nel filtro Scadute. |
| `menu_filtri` | Menu «Stile» (tre voci, Esc); pannello laterale che si chiude e si riapre, tasto M, scelta ricordata. |
| `filtri_checklist` | Filtri a caselle: «Azzera», scelta multipla («2 scelti»), scelte conservate cambiando vista. |
| `trascinamento_ricerca` | La ricerca trova per deal, azienda, contatto, etichetta; dal 29/11 controlla che «Cerca per» non abbia più Pipeline (valore atteso aggiornato in `esegui_prove.py`, copia di prima `esegui_prove_v2.bak`). **Da lanciare.** |
| `progresso_ricerca` | Barra di ricerca su una riga senza sovrapposizioni; indicatore a tacche, a nastro, nessuno; in Elenco la navigazione sparisce. |
| `navigazione` | Frecce tra le colonne a passi uguali; «Inizio»; pulsanti spenti a fine corsa; contrasto. |
| `avanzamento_colonne` | La freccia avanza di una colonna alla volta; a sinistra torna all'inizio. |
| `selezione` | Tessera selezionata con la scheda aperta; selezione tolta alla chiusura. |
| `scheda_agganciata` | Scheda agganciata alla tessera senza coprirla; segue il cambio di tessera; chiusura con clic nel vuoto ed Esc. |
| `scheda_modifica` | Scheda deal con occhio / matita / Salva; campi modificabili; avviso con modifiche non salvate; persistenza; dal 3/12 (controlli 15–19) standby dalla barra in modifica senza perdere i campi scritti. |
| `nuovo_da_area` | Nuovo deal con doppio clic o menu su una colonna della pipeline o della bacheca, precompilato; in Elenco il doppio clic apre la scheda. |
| `relazioni` | Un deal ha una sola pipeline; copie («copia di»); pulsante «PRESENTE IN … ALTRI DEAL» e popup. |
| `bacheca_raggruppamenti` | Tre pulsanti vista su una riga; colonne della bacheca; gruppi comprimibili. |
| `bacheca_colonne` | «Colonne per» offre Pipeline; colonne spostabili, ordine ricordato. |
| `bacheca_navigazione` | Tacche e frecce tonde in bacheca; avanzamento di una colonna. |
| `bacheca_separatori` | «Poi per»: pipeline sì, stato no; separatori tra le colonne. |
| `bacheca_scrub` | Barra compatta oltre 16 colonne, a tutte le larghezze. |

### Pipeline e stati (6)

| Nome | Cosa controlla |
|---|---|
| `pipeline_gestione` | Creare, duplicare, rinominare, eliminare una pipeline; chiusura con motivo e cifra; ricaricamento. |
| `pipeline_categorie` | Categorie di base, rinomina su tutte le pipeline, limite di 15. |
| `attivati` | «Attivati» secondo stato obbligatorio; preselezione con le azioni di contatto; nessuna tessera «Nessuna azione» in Agenda. |
| `prospect_avvisi` | Schema base degli stati; stato proposto dopo un contatto; avviso sul deal perso e sul ritorno in Prospect. |
| `forzature` | Revisione: azione di sistema automatica con motivo obbligatorio. |
| `livelli` | Livelli e primo piano delle finestre; bordo ed Esc seguono la stessa regola. |

### Stato del deal e standby (3; 4 dal 29/11)

| Nome | Cosa controlla |
|---|---|
| `gestisci_deal` | La tendina dello stato del deal nel pannello azione agisce sull'intero deal. |
| `standby_azione` | Standby dal pannello azione: motivo obbligatorio, nota «Deal in standby», deal fuori da «senza follow-up», «Standby tolto». |
| `standby_scheda` | Tendina «Stato del deal» in fondo alla scheda; standby con motivo e nota; dal 3/12 la barra funziona anche con la scheda in modifica. |
| `menu_deal` (29/11) | Tasto destro sul deal: «Apri deal»; sottomenu «Stato» (Standby, Vinto, Perso) attivo sui deal aperti e spento sui chiusi; Standby col motivo e la Revisione; Perso apre la chiusura; «Elimina…» ultima e in rosso, conferma senza motivo, rinuncia, eliminazione (anche delle azioni a video), «Annulla», eliminazione che resta dopo il ricaricamento. Stampa `FALLITI: []`. **Non ancora lanciata**: la lancia Paolo con le altre (lista lavori, AR). |

### Azioni: modulo e regole (12; 13 dal 29/11)

| Nome | Cosa controlla |
|---|---|
| `nuova_non_fatta` | Nuova azione DA FARE di partenza; modulo orizzontale anche senza deal; avviso «già completata?». |
| `conferma_fatta` | Segnare COMPLETATA chiede conferma; «Sì» apre il follow-up; «Annulla» non cambia nulla. |
| `collegamenti` | Gestita = azione successiva collegata; blocco «Gestisce le azioni precedenti»; nota automatica all'annullamento. |
| `prec_unico` | Blocco unico con più azioni non gestite: riepilogo, «Cambia», caselle, preselezioni. |
| `ricevute` | Ricevute: attendono risposta; Lascia in sospeso · Follow-up · Fail; riapertura come Revisione. |
| `rispondi` | «Rispondi» sulla tessera, «Crea risposta» nel pannello, titolo «(Rispondi)», risposta collegata. |
| `programmate` | Scadenza a giorni («DA FARE oggi», in ritardo dal giorno dopo); programmate già gestite. |
| `contatti_sel` | Contatto dell'azione: la scelta non cambia consultando un'altra lista. |
| `nuovo_contatto` | «+ Nuovo» contatto e nuova azienda al volo; avvisi su nome vuoto e doppione. |
| `vista_modifica` | Un'azione esistente si apre in visualizzazione; la matita abilita la modifica. |
| `modulo_inerte` | Modulo in scrittura: sfondo inerte; uscita con modifiche non salvate; Invio salva. |
| `badge_storico` | Nello storico del pannello i badge sono fissi; in Agenda hanno il passaggio del mouse. |
| `menu_azioni` (29/11) | Tasto destro su un'azione: otto voci nell'ordine deciso; voci spente col motivo (Gestisci su DA FARE, Revisione); Sposta data › Domani e Annulla; Modifica apre il pannello; Elimina azione con motivo obbligatorio dal pannello e dal menu, Revisione «Azione eliminata», Annulla; niente menu nella lista del pannello; «Questo giorno» › Nuova azione in Mese. Stampa `FALLITI: []`. **Non ancora lanciata** (lista lavori, AR). |

### Area Azioni (6)

| Nome | Cosa controlla |
|---|---|
| `azioni2` | Tre viste (Agenda, Settimana, Mese); Agenda a due colonne; oggi in cima; vista ricordata dopo il ricaricamento. |
| `barra_filtri` | Barra comune alle tre viste: navigazione, filtri, due interruttori. Dal 29/11: tendina dei filtri; «Oggi», tendina e interruttori nella stessa posizione nelle tre viste e barra di 48 px (3b); nel Mese barra e giorni della settimana fermi in cima scorrendo (3c); Esc chiude la tendina (3d). Dal 29/11 il controllo 4 legge le scritte lunghe degli interruttori (`span.lg`; quelle corte servono agli schermi stretti). **Da lanciare.** |
| `agenda_regole` | Frecce per giorno; future nascoste di partenza; ricevuta futura bloccata; futura completata bloccata. |
| `agenda_dnd` | Trascinamento in Agenda; «Oggi» in alto all'apertura; contatori. |
| `agenda_gestite` | «Da gestire» / «Gestite»: trascinamenti con avviso, follow-up, risposta, riapertura con nota. |
| `26nov` | Righe dell'Agenda senza pulsanti; interruttore spento di partenza; ricevuta già completata. (29/11: il conteggio dei «deal fermi» usa la nuova etichetta DEAL FERMO / DEAL SCADUTO.) |

### Contatti e aziende (1)

| Nome | Cosa controlla |
|---|---|
| `anagrafiche` | Aree Contatti e Aziende: scheda, collegamenti ai deal, tre voti e totale, salvataggio, nuova azienda, elimina e annulla, bozza, area ricordata. |

## 6. Quali prove lanciare dopo una modifica

| Parte toccata | Prove minime |
|---|---|
| `azioni.js`: modulo, regole | il gruppo «Azioni: modulo e regole», più `attivati` e `forzature` |
| `azioni.js`: area Azioni | il gruppo «Area Azioni», più `programmate` e `badge_storico` |
| `crm.js`: pipeline, stati, chiusure | il gruppo «Pipeline e stati», più `gestisci_deal`, `standby_azione`, `standby_scheda`, `menu_deal` |
| Menu del tasto destro su deal o azioni, o i menu di `stile-paolo.js` | `menu_deal`, `menu_azioni`, `nuovo_da_area`, `menu_filtri` |
| `crm.js`: viste, filtri, scheda | il gruppo «Area Deal» |
| `anag.js` | `anagrafiche`, `nuovo_contatto` |
| `stile/` o `crm.css` | `temi`, `livelli`, `navigazione`, `progresso_ricerca`, `bacheca_scrub` |
| Prima di chiudere una sessione di lavoro | tutte (51 dal 29/11) |

> **29/11, filtri in tendina.** Le prove che cliccano un filtro dell'area Azioni (`agenda_dnd`, `azioni2`, `barra_filtri`, `gestisci_deal`, `standby_azione`) hanno in testa un piccolo aiuto che apre la tendina prima del clic. Copie di prima: `strumenti/verifica_crm_<nome>_py_v_pre_tendina.bak`.

## 7. File che non sono prove dell'esecutore

- `strumenti/obsoleti/` (sistemata il 29/11, voce S, decisione lasciata a Claude da Paolo): tutte le prove ritirate, con `LEGGIMI_OBSOLETI.md` che dice perché ognuna è lì: `esito_fail`, `stato_azioni`, `agenda_dnd2` (casi coperti da `ricevute`, `gestisci_deal`, `agenda_dnd`; `esito_fail` non riscritta), la vecchia prova generale `verifica_crm.py`, le prove a vista `prova_futura.py` e `prova_hover_sotto.py`, i due `.obsoleto` del 27/11, il residuo `verifica_tmp_old.py`, due copie `.bak`. Non si rilanciano.
- `strumenti/shot_agenda.py`, `shot_barra.py`, `shot_contatti.py`, `shot_pipeline.py`, `misura_header.py`: strumenti «a vista» (producono immagini o misure da guardare, non un esito).
- `strumenti/stili/`: verifica degli stili (`css_morte.py`, `stili_dump.py`, `stili_conf.py`), spiegata in `STILI.md` §6.

Nota: i commenti in testa ad alcune prove usano ancora le vecchie parole («fatta», «Cambio di rotta», «Aperta / Vinta / Persa», «Non mostrare più»). I controlli dentro sono aggiornati.

## 8. Scrivere o cambiare una prova

1. Nome del file: `strumenti/verifica_crm_<nome>.py`; riceve la cartella CRM come primo argomento.
2. Deve dichiarare l'esito: o stampa `FALLITI: [...]` (vuoto se va tutto bene), o stampa un riepilogo e si aggiungono i valori attesi in `ATTESI` dentro `esegui_prove.py`. Solo valori stabili: niente conteggi che cambiano con i dati.
3. Deve riportare gli errori della pagina (campo `errori` o riga `ERR [...]`).
4. Lezioni già pagate (`GUIDA_CRM.md` §12 e §13):
   - su `file://` non usare `add_init_script` che scrive in `localStorage`: a ogni ricaricamento cancella lo stato;
   - il trascinamento nativo non si pilota con il mouse senza finestra: si mandano eventi sintetici (`new DragEvent('dragover', {dataTransfer, clientX, clientY})`);
   - dopo ogni ridisegno serve un'attesa esplicita (le animazioni durano da 180 a 800 ms);
   - un pulsante con `aria-disabled="true"` fa attendere Playwright all'infinito: usare `force` o un clic da `evaluate`;
   - una finestra non modale aperta copre i pulsanti: chiuderla prima;
   - il modulo azione in scrittura rende inerte lo sfondo e ignora i clic «non veri» fuori dal modulo (`isTrusted`).
5. Quando una decisione cambia il comportamento, la prova si aggiorna insieme al codice, e una prova che non ha più senso si sposta in `strumenti/obsoleti/`, non si cancella.

## 9. Ultimo lancio completo

**29/11/2026, sera** (dopo gli utenti): **53 prove su 53 OK** (nuova `utenti`, 19 controlli). Dal 29/11 sera **tutte le prove aprono il CRM con `?utente=PA`** nell'indirizzo (superamministratore), altrimenti si fermerebbero sulla pagina di accesso; quel parametro vale **solo** in un browser guidato dalle prove (`navigator.webdriver`), mai in un browser normale. Nessuna prova contiene password vere: `utenti` ne crea una di prova per LB; copie delle prove di prima in `strumenti/prove_prima_utenti/`. `menu_deal` aggiornata: l'eliminazione chiede il motivo e finisce nel cestino.

**29/11/2026, pomeriggio tardi** (dopo icone Vivaio e Impostazioni, pulizia degli stili, residui nel codice; 52 prove, un esecutore, gruppi da 3–5): **52 su 52 OK.** Due rosse sotto carico e OK rilanciate in un gruppo più piccolo: `menu_deal` (controllo 15) e `progresso_ricerca` (nastro delle tacche). Una prova corretta per un mio errore di scrittura: `26nov` (dopo aver tolto `riprendere`). In più il confronto degli stili calcolati prima/dopo (`STILI.md` §6): nessuna differenza.

**29/11/2026, primo pomeriggio — solo prove interessate** (etichetta del deal e «Revisione»): `etichette_deal` (nuova, 12 controlli), `26nov`, `menu_azioni`, `forzature`, `menu_deal`, `ricevute`, `standby_azione`, `tempi`, `gestisci_deal`, `progresso_ricerca`: tutte OK. Prove in tutto: 52.

**29/11/2026, pomeriggio** (dopo le modifiche del giorno; 50 prove, 3 esecutori insieme, gruppi da 4–5):

| Esito | Prove |
|---|---|
| OK al primo lancio | 46 |
| Rossa sotto carico, OK da sola | 1: `bacheca_colonne` |
| FALLITE per un errore della prova (programma a posto), corrette e poi OK | 2: `menu_azioni` (controllo 3: su una Nota il motivo è «Senza esito»), `menu_deal` (10b: lo standby della prova aggiunge un'azione prima del conteggio) |
| ERRORE per un difetto vero, corretto e poi OK | 1: `progresso_ricerca` a 1200 px: la casella di ricerca, allargata in mattinata per gli schermi stretti, schiacciava a zero le tacche della pipeline. Ricerca riportata a 282 px nella vista Pipeline e Bacheca, testo a 100 px: tacche visibili da 1152 px in su, conteggio dentro la cornice |

Dopo le correzioni rilanciate anche le prove della barra e della ricerca (`trascinamento_ricerca`, `navigazione`, `temi`, `bacheca_colonne`, `cerca_azioni`, `segno_filtri`, `barra_filtri`, `bacheca_scrub`): tutte OK. **Risultato: 50 prove su 50 OK.**

**Ambiente (29/11).** Il pacchetto `chromium-headless-shell` di Playwright non si scarica (download interrotto). Rimedio usato: in `$PLAYWRIGHT_BROWSERS_PATH/chromium_headless_shell-1255/chrome-headless-shell-linux64/` uno script `chrome-headless-shell` che lancia il Chromium completo già installato con `--headless=new` (più il file `INSTALLATION_COMPLETE` nella cartella superiore). Le prove non vanno toccate. Va rifatto a ogni sessione se l'ambiente riparte da zero.

---

**Lancio precedente:**

> **29/11, dopo i menu del tasto destro su deal e azioni**: il codice è cambiato (`crm.js`, `azioni.js`, `stile/`) e nessuna prova è stata lanciata da Claude, per scelta di Paolo («testo io, li giriamo tutti poi»). Il lancio qui sotto vale per il codice di prima.

**29/11/2026, notte** (dopo la revisione della documentazione; codice non modificato dal 28/11 sera).

| Esito | Prove |
|---|---|
| OK al primo lancio, file originali | 40 |
| Rosse sotto carico (4 esecutori insieme), OK rilanciate da sole | 2: `temi` (FALLITA «la scelta resta dopo il ricaricamento»), `menu_filtri` (ERRORE, attesa scaduta) |
| ERRORE con il file originale per un problema dell'ambiente, OK con una copia che salva l'immagine altrove | 3: `agenda_regole`, `relazioni`, `vista_modifica` |

In sostanza: **tutti i controlli delle 45 prove tornano**; il programma si comporta come descritto nei documenti. Restano due cose da sapere:

1. ~~**Tre prove salvano un'immagine in un percorso fisso di `/tmp`**~~ **Corretto il 29/11** (voce AO): ora salvano in `verifica/` (`agenda_regole.png`, `rel.png`, `vm.png`); copie di prima `*_py_v_pre_AO_AM.bak`. Testo di prima: (`/tmp/agenda_regole.png`, `/tmp/rel.png`, `/tmp/vm.png`). In `/tmp` restano i file delle sessioni precedenti, che appartengono a un altro utente e non si possono sovrascrivere: la prova si ferma con `PermissionError` prima di dichiarare l'esito. Il 29/11 sono state verificate con una copia identica, tranne il percorso dell'immagine, tenuta fuori dalla cartella CRM. Correzione da fare nelle prove (salvare in `verifica/`, come le altre): lista lavori, voce AO.
2. **Anche con 4 esecutori insieme sono comparsi due falsi rossi.** Su questa macchina conviene lanciarne 2 o 3 insieme e rilanciare da sola ogni prova rossa prima di crederci.

Tempi: un gruppo di 12 prove su 4 esecutori, da 40 a 100 secondi.

## 10. Prove del passaggio a Supabase (30/11/2026)

Sul PC di Paolo (Windows) Playwright è installato per l'utente (`py -3 -m pip install --user playwright`, `py -3 -m playwright install chromium`); le prove si lanciano con `py -3` e `PYTHONIOENCODING=utf-8`; Node non c'è (il controllo della sintassi si fa con Chromium). Le prove del database **non toccano mai i dati veri**: usano lo schema `prova` (decisione di Paolo del 30/11) e annullano tutto alla fine.

| Prova | Cosa controlla |
|---|---|
| `strumenti/supabase/prova_regole.py` | Regole riga per riga: per ogni utente (identità di Auth finta) il database mostra esattamente i deal di `vede()`, le azioni dei suoi deal, tutti i contatti e le aziende, il registro solo al superamministratore, il numero dei deal di altri; ogni scrittura è rifiutata; un account senza utente e l'accesso anonimo non leggono nulla. Esito in `esito_prova_regole.txt`. |
| `strumenti/supabase/prova_confronto.py [SIGLA]` | Apre `CRM.html` con i dati dell'esportazione e `CRM_online.html?schema=prova` (le chiamate a Supabase le serve lo script, interrogando lo schema `prova` come quell'utente, con le regole vere) e confronta deal, azioni (anche gestita, manca follow-up, esito), pipeline, aziende, contatti e legami. Differenza attesa: la prossima azione di DL-058295 (le 4 email «TEST» non importate). Per `CM` le differenze sono attese: nel browser esportato è superamministratrice, nel database utente (decisione del 30/11). Esito in `esito_prova_confronto[_SIGLA].txt`, immagine in `verifica/online_lettura_<SIGLA>.png`. |

**Aggiunte del 30/11 (pomeriggio)**: `prova_confronto.py` confronta anche il numero dei «deal di altri» per azienda e contatto e il cestino; con `--cestino` elimina un deal e un'azione nello schema `prova` (poi annullato) e controlla che compaiano nel cestino della pagina online e spariscano dagli elenchi. **`esegui_prove.py` corretto per Windows** (backup `strumenti/esegui_prove_v1.bak`): legge l'uscita delle prove in utf-8; prima le frasi con «…» e « » non tornavano e `nuovo_contatto` risultava rossa senza esserlo. Serie completa sul PC di Paolo il 30/11: **54 su 54 OK**; `prova_confronto` OK per PA, LB, AC e con `--cestino`.

Esiti del 30/11: `prova_regole` OK; `prova_confronto` OK per PA, LB, AC, MF. Prova `utenti` aggiornata (il menu Impostazioni ha «Esporta dati» dal 29/11 sera; backup `strumenti/verifica_crm_utenti_v1.bak`): OK; `da_sistemare` OK.

### 10.1 Prove della scrittura (30/11/2026, pomeriggio)

| Prova | Cosa controlla |
|---|---|
| `strumenti/supabase/esegui_online.py <cartella CRM> nome …` | Fa girare le prove di sempre (`verifica_crm_*.py`, **non modificate**) sulla **pagina online** collegata allo schema `prova`. Il modulo `strumenti/supabase/online_shim/sitecustomize.py` (caricato da Python tramite `PYTHONPATH`) porta ogni `CRM.html?utente=XX` su `CRM_online.html?schema=prova`, risponde alle chiamate a Supabase dallo schema `prova` come quell'utente (regole vere, `crm_salva` vera), fa ripartire i dati a ogni browser e alla fine **riapre la pagina e controlla che ciò che c'era a video sia ciò che il database restituisce** (deal, azioni con gestita/manca, pipeline, schede, legami, utenti, cestino) e che nessun salvataggio sia stato rifiutato. Una transazione per prova, annullata alla fine. Gruppi di 3 prove per chiamata. Esiti in `strumenti/supabase/esiti_online/`. |
| `strumenti/supabase/prova_scritture.py` | Regole di scrittura chiamando `crm_salva` come la pagina: LB modifica i suoi deal (il registro lo firma), è fermato su una versione vecchia (CONFLITTO), non tocca i deal che non vede, crea un suo deal con un contatto in una chiamata (codice DL- dal database), annulla subito un'azione appena creata ma non cancella le vecchie, non crea deal a nome d'altri, non tocca pipeline né utenti (PERMESSO), non chiude senza motivo; tutto o niente; PA rinomina pipeline e modifica tutto; la forma della pipeline è difesa. |
| `strumenti/supabase/prova_due.py` | Uso in due con tre pagine aperte: PA mette in standby un deal (salvato); LB, con i dati di prima, è fermato e la pagina dice NON SALVATO; AC vede «Altre persone hanno modificato il CRM»; LB ricarica, vede lo standby di PA e lo toglie; il registro firma PA e LB. |

**Esiti del 30/11 sera**: pagina online, **51 prove su 54** OK con rilettura identica. Le altre tre: `utenti` non vale online (controlla la pagina di accesso offline, sostituita da Supabase); `etichette_deal` cambia la scadenza di un deal direttamente in memoria (`d.fine = …`), senza passare dal salvataggio, e giustamente il database non la ha; `da_sistemare` fa «Dai questa data» con una data futura su un'azione completata (`ARCHITETTURA.md` §15.1, limiti). OK anche `prova_regole` (aggiornata: ora chi vede un deal può scriverlo), `prova_scritture`, `prova_due`, `prova_confronto` PA e LB. Offline, dopo le modifiche: le prove toccate OK (`navigazione`, `menu_deal`, `gestisci_deal`, `pipeline_gestione`, `utenti`, `anagrafiche`, `bacheca_colonne`, `trascinamento_ricerca`).
Difetti trovati dalle prove e corretti: azioni completate «oggi a un'ora più tarda» rifiutate dal database (ora conta il giorno, come la pagina); deal eliminato perso nel salvataggio (il database lo ha impedito); voci in più nel cestino per le risposte eliminate con la loro azione; un utente non poteva creare un suo deal (la regola di lettura cercava nella tabella una riga appena inserita); «cambiato da altri» al posto di «permesso» per le modifiche vietate; avviso in basso coperto dalla barra della pagina.
Nota per chi scrive prove: `page.evaluate("CRM_API.impostaStandby(…)")` restituisce la funzione di annullamento e Playwright la **esegue**: usare `void …`. Con il finto Supabase dello script, aspettare a passi con `wait_for_timeout`, non con `wait_for_function`.

- 30/11 sera: prova nuova `verifica_crm_pipeline_permessi.py` (PA vede la gestione delle pipeline, LB no: rotellina, voce GESTISCI, finestra). OK offline; online OK nei controlli (la «rilettura» non si applica: la prova chiude da sé le sue pagine). Con lei OK anche `pipeline_gestione`, `pipeline_categorie`, `menu_deal`, `navigazione`.
- 30/11 sera (AU): prova `da_sistemare` aggiornata alla regola nuova (11a: data futura a un'azione COMPLETATA, non spostata e spiegata; 11b: data futura a una DA FARE, spostata), backup `strumenti/verifica_crm_da_sistemare_v1.bak`: OK offline e online. Il modulo `online_shim` aspetta la fine dei salvataggi prima di cambiare pagina (come uscire prima di rientrare con un altro utente). **Pagina online: 52 prove su 54** (restano `utenti`, che non vale online, e `etichette_deal`, che cambia un dato in memoria senza salvarlo).
- 30/11 sera (AW): `prova_due` ha in più il ripristino dal cestino a due (LB elimina con motivo, PA ripristina, dopo il ricaricamento entrambi vedono «Ripristinato» con motivo, chi ha eliminato e chi ha ripristinato); `prova_scritture` controlla che chi non vede il deal non veda il ripristino. I finti Supabase delle prove servono anche `crm_cestino_ripristini`. OK, con `menu_deal`, `collegamenti`, `da_sistemare` online e `prova_confronto` (anche `--cestino`).
- 30/11 notte: prova nuova `strumenti/supabase/prova_accessi.py` (pagina online, schema `prova`, Supabase Auth e funzione `crm-accessi` finti): «Password dimenticata?» completo (codice sbagliato, password diverse, codice giusto → password nuova salvata ed entra), PA crea l'accesso dalla finestra Utenti (password corta rifiutata; utente salvato prima della chiamata; messaggio), LB non vede il campo. 12 controlli OK. La funzione vera si prova dopo l'installazione nel pannello. `prova_confronto.py` ora spiega che serve il file esportato (non è in git). OK anche `utenti`, `da_sistemare`, `anagrafiche`, `navigazione` offline e `gestisci_deal`, `anagrafiche`, `menu_deal` online.
- 30/11 notte (profili): `strumenti/supabase/prova_profili.py` (regole del database: Freelance crea pipeline, stati, contatto, azienda e deal suoi e vede solo quelli; non tocca PIACENZA né le categorie; Referente vede tutti i deal di PIACENZA e i propri, non i non assegnati, lavora sui deal, non modifica le pipeline; AC come prima) e `prova_profili_pagina.py` (pagina online: profili nella finestra Utenti, salvataggio, «Personalizzato»; Freelance crea la sua pipeline dall'interfaccia e la ritrova; Referente; «Nuovo deal» nascosto senza permesso). Modulo comune nuovo per le prove: `strumenti/supabase/finto_supabase.py`. I finti Supabase delle prove servono anche `utente_pipeline`. Tutte OK, con `prova_regole`, `prova_scritture`, `prova_due`, `prova_accessi`, 8 prove offline e 9 online sulla pagina.
- 30/11 notte tardi (tipi di utente, migrazione 010): `prova_profili` ha in più i controlli 17–24 (Admin legge gli utenti e gestisce pipeline e categorie; registro proprio: LB vede le sue righe e quelle sui suoi deal, quelle del superamministratore senza nome); `prova_profili_pagina` sceglie il tipo nella finestra Utenti (4b–4f, 10b–10d, 12b–12d). I finti Supabase servono anche `utente_pipeline` e `crm_registro_mio`. `verifica_crm_utenti.py`: la select si chiama `tipo` e il menu della sigla mostra «Il mio registro». OK: `prova_regole`, `prova_scritture`, `prova_profili`, `prova_profili_pagina`, `prova_accessi`, `prova_due`; offline `utenti`, `da_sistemare`, `navigazione`, `pipeline_permessi`, `pipeline_gestione`, `menu_deal`; online `da_sistemare`, `menu_deal`, `anagrafiche`.
- 30/11 notte tardi (persone e controllo, migrazione 011): `prova_profili` ha in più i controlli 25–35 (CM controlla AC: vede e modifica i suoi deal; dove AC o CM sono a supporto vede soltanto, PERMESSO; non peius per l'Admin; Utente semplice a supporto non modifica); `prova_regole` controlla la scrittura diretta con la regola nuova (`modifica()` accanto a `vede()`). `verifica_crm_utenti.py` (backup `_v2.bak`): menu «Persone e accessi»; 12b–12d (LB controlla AC; a supporto di un deal altrui la scheda è in sola lettura). `prova_accessi` (backup `strumenti/prova_accessi_v1.bak`): controllo 7 sul riquadro «Accesso al CRM». OK: 54 prove offline, online `menu_deal`, `da_sistemare`, `anagrafiche`, `scheda_modifica`, `prova_regole`, `prova_scritture`, `prova_profili`, `prova_profili_pagina`, `prova_accessi`, `prova_due`.
- 1/12 (classe `scad` rinominata): `verifica_crm_26nov.py` (backup `strumenti/verifica_crm_26nov_v1.bak`) cerca `.det.scaduto`. OK: `26nov`, `etichette_deal`, `agenda_gestite`, `tempi`, `agenda_dnd`, `azioni2`, `programmate`. `barra_filtri` FALLITA al 3c (Mese) anche con i file di prima: da controllare a parte.

**Aggiunta 1/12 (§10): «Vedi come».** `strumenti/supabase/prova_vedi_come.py [--schema prova]` (database: per ogni persona attiva confronta 15 tabelle tra accesso vero e «Vedi come»; scritture rifiutate; un non superadmin con l'intestazione viene respinto) e `prova_vedi_come_pagina.py [--schema prova]` (pagina: stessi deal, pipeline, aziende e contatti; barra, titolo, sola lettura, nessun salvataggio mandato; il menu apre una scheda nuova). Si lanciano a mano, in primo piano. `finto_supabase.py` ora passa anche l'intestazione `x-crm-vedi-come`.

**Aggiunta 1/12: azienda e contatti nella scheda del deal.** `strumenti/supabase/prova_scheda_contatti.py [--schema prova]`: 18 controlli (aggiunta da ricerca e nuovo, domande, Salva bloccato, legami sì/no, righe nel database, cambio azienda con scelta dei contatti, «Nuovo deal» con conferme e una sola azienda). Pagina online con il finto Supabase, tutto annullato alla fine.

**Aggiunta 2/12 (voce 64): modello nuovo degli accessi.** Schema `collaudo` = copia di `public` con le migrazioni 013–015: `strumenti/supabase/ricrea_collaudo.py [--prova] [--da-prova]` lo rifà da capo (`--da-prova`: con i dati di `prova`, per le prove di sempre scritte su quei dati). Prove: `prova_modello_accessi.py --schema collaudo` (database, 57 controlli) e `prova_accessi_pagina.py [--schema collaudo]` (pagina: deal visti come il database per ogni utenza, team dalla scheda, invito, eccezione, passaggio di mano, sola lettura a supporto, messaggi, veto, Persone e accessi). Le prove di sempre accettano `--schema` (predefinito `prova`; `prova_vedi_come*` e `prova_scheda_contatti` `public`); `db.dai_accesso` dà l'identità finta anche all'utenza (e, se la persona non ne ha, gliene crea una col preset Utente, nella transazione annullata). `prova_regole`, `prova_profili`, `prova_profili_pagina` valgono per il modello di prima: sul modello nuovo dicono «NON SI APPLICA». `esegui_online.py --schema collaudo …` fa girare le prove della pagina sul modello nuovo. `finto_supabase.py` e `online_shim` rispondono 404 alle tabelle che lo schema non ha (come Supabase).

**Aggiunta 2/12 notte (voce 64).** `prova_modello_accessi.py` controlla anche: Caterina Admin dopo la conversione (poi torna Utente per i controlli di sempre), A5 (il collaboratore non elimina), «Disconnettimi» in tre passi con `crm_salva`, nessuna aggiunta automatica al team, niente deal nel corridoio, l'Admin non cambia né dà pipeline assegnate, Freelance C2 «accesso» e C4 «propri», `crm_svuota_cestino` solo superadmin. `prova_accessi_pagina.py` controlla anche il menu «Il tuo ruolo dopo il passaggio», «Disconnettimi» con avviso, A5 sulla pagina, «Svuota cestino» (solo PA, svuota davvero), «Da controllare» senza pulsanti. Tutte e due sono scritte sui dati di `public` (schema `collaudo`). `finto_supabase.py`: `crm_svuota_cestino` tra le funzioni che scrivono. Dal 2/12 notte anche lo schema `prova` ha il modello nuovo (013–015).

**Aggiunta 4/12: spostare un deal chiuso.** `strumenti/supabase/prova_sposta_chiuso.py [--schema prova]`: 14 controlli (perso che resta perso senza domande, aperto che arriva perso con il motivo, arrivo in standby con motivo obbligatorio, perso che si riapre, menu del tasto destro, salvataggi accettati).

**Aggiunta 4/12: team del deal.** `strumenti/supabase/prova_team_deal.py [--schema prova]`: 7 controlli (due campi, niente tendina per persona, spunta e riepilogo, una persona in un solo ruolo, salvataggio e database). `prova_accessi_pagina.py` usa ora le caselle `input[data-tr]`. Le prove della pagina online aprono `CRM_online.html` della cartella in cui si trovano (prima alcune aprivano `C:/dev/crm`).

**Aggiunta 4/12: pipeline nella scheda.** `strumenti/supabase/prova_pipeline_scheda.py [--schema prova]`: 12 controlli (riga attiva in modifica, stato cambiato senza perdere il titolo scritto, menu sotto il pulsante, colonne nel sottomenu, «Sposta» aperto con la pipeline giusta, scheda ancora in modifica). `verifica_crm_scheda_modifica.py` controllo 4: ora pipeline e stato devono restare attivi (copia di prima `strumenti/verifica_crm_scheda_modifica_v2.bak`).

**Aggiunta 4/12: recapito principale.** `strumenti/supabase/prova_recapito_principale.py [--schema …]`: aggiunge un secondo indirizzo a un contatto, lo rende principale e poi rimette principale il primo; il database deve accettare entrambe le volte e avere un solo principale. Su `prova` non trova un contatto adatto: usarla su `collaudo` o `public` (tutto annullato).
