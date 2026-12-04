# Riferimenti e note tecniche

Materiale di supporto a `IPOTESI_SVILUPPO_POSTA_E_CRM.md`, raccolto in una discussione con Claude il 3/12/2026. Non sono decisioni di prodotto: le note tecniche vanno verificate prima di costruire.

## 1. Client di posta: note tecniche emerse

- Architettura ipotizzata: motore sul server più client desktop in PySide6 (Qt 6), pacchettizzato con PyInstaller; backend FastAPI; Supabase per database e Storage; cache locale SQLite.
- Accesso alla posta con OAuth: Microsoft Graph (libreria msal) e Gmail API. Per Gmail un'app non verificata mostra un avviso, e in modalità di test i token scadono presto.
- Alternativa solo desktop: Outlook classico via COM (pywin32). Parte nascosto, non usa OAuth, ma richiede Windows e Outlook classico (il nuovo Outlook non ha COM).
- Invio programmato: con Outlook classico (`DeferredDeliveryTime`) è lato client, quindi Outlook deve essere aperto e connesso. Lato server si può programmare con Graph (proprietà estesa `PR_DEFERRED_SEND_TIME`); la funzione "Pianifica invio" del nuovo Outlook è lato server.
- Server di posta proprio: sconsigliato. Richiede SPF, DKIM, DMARC, rDNS e reputazione dell'IP, e i provider cloud bloccano la porta 25. Alternative: Mailcow, Mailu o Stalwart; relay come SES, Postmark o Brevo; oppure invio tramite Graph o Gmail API.
- Per togliere le parti citate nelle risposte: librerie `talon` ed `email-reply-parser`. Le ricevute PEC si raggruppano con il messaggio inviato.

## 2. Project management: metodologie

- **Cascata**: si pianifica tutto prima, poi si esegue in sequenza.
- **Stage-gate** (a fasi con check): cascata con un controllo a ogni passaggio. È la logica delle tappe.
- **Agile e Scrum**: cicli brevi con qualcosa di utilizzabile a ogni ciclo. Nato per il software; per questi progetti serve poco.
- **Kanban**: flusso continuo su una bacheca a colonne, con limite di lavori in corso per colonna e misura del tempo di attraversamento. Adatto a ordini e forniture.
- **Lean**: eliminare sprechi e attese. Kanban ne deriva.
- **Cammino critico**: dalle dipendenze si calcola la sequenza che decide la durata minima.
- **Catena critica**: come il cammino critico, ma con i margini di sicurezza raccolti in fondo come riserva comune.
- **PRINCE2**: a fasi, con controllo a ogni fase che il progetto abbia ancora senso economico, e interventi solo per eccezioni.
- **OKR**: obiettivi con risultati misurabili; non è project management vero e proprio.
- Scelta ipotizzata: tappe con check, work package con responsabile, Kanban per le forniture, cammino critico leggero per le date, ispirazione da PRINCE2 per il rapporto con il finanziamento. Scrum e OKR fuori.
- Aree di gestione di progetto non ancora nel documento, da decidere se aggiungerle: ambito, costi, registro rischi e problemi, date di riferimento (baseline), modifiche, decisioni, parti interessate, qualità, chiusura e lezioni apprese.

## 3. Strumenti di riferimento per CRM e project management

- Project management: monday.com, ClickUp, Asana, Wrike, Smartsheet, Jira.
- CRM: HubSpot, monday CRM, Pipedrive, Bitrix24, Insightly (converte un'opportunità in progetto con milestone), Productive, Teamwork, Odoo.
- Uso consigliato: come riferimento per il modello dati (deal, progetto, milestone e task), non come sostituti.
- Note sul modello dati: persone e utenti non coincidono; un progetto può avere più deal (complementari o in concorrenza) e il deal vinto guida il progetto; il controllo "finanziato" dipende dai deal vinti rispetto al budget.

## 4. Vivaio: riferimenti

- Dex, guida ai CRM personali: promemoria "mantieni il contatto" regolabili per persona. <https://getdex.com/guides/finding-the-right-personal-crm/>
- Dex ha anche una bacheca Kanban dei contatti da risentire; confronto con Clay (ora Mesh), Monica, folk e Covve. <https://getdex.com/blog/top-personal-crm-2024/>
- Salesforce, moves management del non profit: calendario di coltivazione, con contatti che non chiedono nulla. <https://www.salesforce.com/nonprofit/moves-management-guide/>
- Blackbaud, fasi di identificazione, qualificazione, coltivazione. <https://www.blackbaud.com/industry-insights/glossary/moves-management-overview>
- HubSpot, stadio del ciclo di vita contro stadio del deal (la relazione contro la singola opportunità). <https://umbrex.com/?p=165354>
- HubSpot, stati del lead come "momento sbagliato". <https://newbreedrevenue.com/blog/lifecycle-stages-vs-lead-statuses-customer-journey>
- Lead nurturing automatico con email a intervalli (troppo per ora). <https://insidea.com/glossary/lead-nurturing>
- Tocco = interazione singola con una persona nel vivaio (da *touchpoint*); il termine si può rinominare, per esempio "interazione".

## 5. Proposta di Claude per le cadenze (non decisa, da discutere)

- Due fonti di tocchi: naturali (a calendario, a segmenti: eventi, comunicazioni standard, auguri) e personalizzati (uno a uno, secondo la cadenza di ogni contatto).
- Un solo contatore: ogni tocco, standard o personale, azzera il ritardo di chi l'ha ricevuto.
- La vista "da coltivare" mostra solo chi, nonostante i tocchi naturali, ha superato la propria cadenza.
- Peso diverso: l'invito conta come tocco leggero, la partecipazione a un evento come tocco forte.
- Opzione per contatto: basta il tocco standard, oppure serve almeno un tocco personale all'anno.
- Domanda aperta: un tocco standard azzera del tutto il ritardo, oppure per i contatti importanti conta solo in parte?

## 6. Barra di completamento: prototipo

Il prototipo visivo mostrato in chat non è stato salvato come file. Parametri usati: tappe come pillole affiancate su una traccia neutra, spazio di 4 px, pallino di 14 px a completamento zero, colore verde a 100, colore intermedio da 50, colore d'allarme sotto 50, cinque tappe di prova (Trovato 100, Assegnato 60, Finanziato 100, Forniture 20, Installato 0). Le larghezze sono proporzionali al completamento, con una larghezza minima per le tappe a zero, e la lunghezza totale corrisponde alla percentuale del progetto.
