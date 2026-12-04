# Integrazione con Outlook (Microsoft 365): calendario e posta di ogni utente

Scritto il 4/12/2026 su richiesta di Paolo: «devo creare un'app che consenta la sincronizzazione del calendario utente e delle mail utente
per utilizzare il CRM ciascuno coi suoi contatti; non posso ancora lavorare all'interfaccia, ma mi occorre produrre immediatamente
un'app da far autorizzare da Outlook».

**Stato**: guida per registrare l'app su Microsoft. Niente ancora costruito nel CRM. **Nessun segreto in questo file.**

**App registrata il 4/12/2026** da Paolo (tenant singolo Citiculture, piattaforma Web, URI di ritorno del §2). Codici pubblici (non segreti):
- ID applicazione (client): `388a4c45-9e94-4940-8748-e63daa857251`
- ID directory (tenant): `fee2ea84-e48a-4298-b528-f7316f8f734d`

~~Da fare ancora sul portale: segreto client (§2.5, solo in Supabase), permessi (§2.6) e consenso amministratore (§2.7).~~ (4/12) Segreto client creato; in Supabase (Edge Functions → Secrets) Paolo ha salvato `MS_CLIENT_SECRET`, `MS_CLIENT_ID`, `MS_TENANT_ID`. Da fare ancora: permessi (§2.6) e consenso amministratore (§2.7).

## 1. Come funziona, in breve

- **L'app.** Su Microsoft si registra un'app, «CRM Citiculture», nel tenant Microsoft 365 di Citiculture.
- **Il collegamento.** Ogni utente collega **il proprio** account Outlook al CRM, una volta, con il pulsante «Collega Outlook» (interfaccia da fare). L'app usa permessi **delegati**: legge e scrive solo nella casella e nel calendario di chi l'ha collegata, mai in quelli degli altri.
- **Dove passa tutto.** Il collegamento passa da una funzione su Supabase (Edge Function), che conserva cifrato il «refresh token» di Microsoft. La sincronizzazione gira lì, anche quando il CRM è chiuso. La pagina del CRM non vede mai i token.
- **Cosa entra nel CRM.**
  - **Posta.** Solo i messaggi scambiati con contatti che sono nel CRM. Diventano azioni «email» sul deal del contatto: data, oggetto, chi scrive a chi.
  - **Calendario.** Gli appuntamenti con quei contatti diventano azioni. Gli appuntamenti fissati dal CRM finiscono nel calendario Outlook.
  - **Contatti di Outlook.** Si possono importare, a richiesta.

## 2. Registrare l'app (lo fa Paolo, da amministratore Microsoft 365)

Serve un account **amministratore** del Microsoft 365 di Citiculture. Ci vogliono circa 10 minuti.

1. Apri **https://entra.microsoft.com** ed entra con l'account amministratore.
2. Vai su **Identità → Applicazioni → Registrazioni app → Nuova registrazione**.
3. Compila:
   - **Nome**: `CRM Citiculture`.
   - **Tipi di account supportati**: «**Solo account in questa directory organizzativa**» (solo Citiculture, tenant singolo).
   - **URI di reindirizzamento**: piattaforma **Web**, indirizzo
     `https://kfkmxzrkbyrkcdairmiv.supabase.co/functions/v1/ms-ritorno`
4. Premi **Registra**. Nella pagina «Panoramica» annota due codici. Non sono segreti e puoi mandarli a Claude:
   - **ID applicazione (client)**;
   - **ID directory (tenant)**.
5. **Certificati e segreti → Segreti client → Nuovo segreto client**:
   - Descrizione `CRM Supabase`, scadenza **24 mesi**. Segnati la data di scadenza: alla scadenza va rinnovato.
   - Copia subito il **Valore**: Microsoft lo mostra una volta sola.
   - **Non mandarlo in chat e non scriverlo in nessun file.** Va incollato direttamente in Supabase: **Project Settings → Edge Functions → Secrets → Add new secret**, nome `MS_CLIENT_SECRET`.
6. **Autorizzazioni API → Aggiungi un'autorizzazione → Microsoft Graph → Autorizzazioni delegate**. Spunta:

   | Permesso | A cosa serve |
   |---|---|
   | `openid`, `profile`, `email` | sapere chi si collega |
   | `offline_access` | sincronizzare anche quando l'utente non è nel CRM (refresh token) |
   | `User.Read` | nome e indirizzo dell'utente |
   | `Mail.Read` | leggere la posta, per registrare le email con i contatti del CRM |
   | `Calendars.ReadWrite` | leggere il calendario e scriverci gli appuntamenti fissati dal CRM |
   | `Contacts.Read` | importare, a richiesta, i contatti di Outlook |

   Da aggiungere dopo, se serviranno:
   - `Mail.Send`, per mandare email dal CRM;
   - `Mail.ReadWrite`, per spostare o segnare i messaggi.

   Aggiungere un permesso più avanti si può: gli utenti dovranno solo riconfermare.
7. Sempre in **Autorizzazioni API**, premi **«Concedi consenso amministratore per Citiculture»** e conferma. Così i colleghi, collegandosi, non dovranno approvare i permessi uno per uno.
8. **Autenticazione**: controlla che l'URI di reindirizzamento sia esatto e che **«Consenti flussi client pubblici»** sia su **No**.

Fatto questo, l'app esiste ed è autorizzata. Il resto, cioè funzioni, tabella e pulsante, lo costruisce Claude.

## 3. Cosa resta da costruire (Claude), anche senza interfaccia

1. **Migrazione nuova** nel database:
   - tabella `collegamento_microsoft`: utenza, indirizzo email, tenant, refresh token **cifrato**, permessi concessi, data di collegamento, ultimo giro di sincronizzazione, «delta link» di posta e calendario;
   - lettura e scrittura riservate al sistema, mai alla pagina.
2. **Funzioni su Supabase**:
   - `ms-collega`: porta l'utente sulla pagina di accesso Microsoft;
   - `ms-ritorno`: riceve il codice, ottiene i token e salva il collegamento;
   - `ms-sincronizza`: posta e calendario in modo incrementale, con le «delta query» di Graph;
   - `ms-scollega`: revoca e cancella.
3. **Giro automatico**: la sincronizzazione parte ogni 15 minuti (cron di Supabase).
4. **Segreti** su Supabase:
   - `MS_CLIENT_ID` e `MS_TENANT_ID`, i due codici del punto 2.4;
   - `MS_CLIENT_SECRET`, lo mette Paolo;
   - una chiave per cifrare i token.
5. **Interfaccia (dopo)**:
   - «Collega Outlook» nel menu della sigla, con lo stato del collegamento;
   - nella scheda del deal, le email e gli appuntamenti arrivati da Outlook.

## 4. Decisioni di Paolo

1. **Permessi iniziali.** La proposta è il punto 2.6: posta in **sola lettura**, calendario in lettura e scrittura. In alternativa: tutto in sola lettura, oppure anche l'invio di email.
2. **Cosa si importa della posta.** La proposta è: solo oggetto, data, mittente e destinatari dei messaggi con contatti già nel CRM, **senza il testo**. In alternativa si importano anche il testo o gli allegati: più utile, ma più dati personali nel CRM.
3. **Contatti sconosciuti.** Le email con persone che non sono nel CRM:
   - si ignorano (proposta);
   - oppure finiscono in una lista «da valutare».
4. **Privacy.** Va scritta un'informativa interna per i colleghi: cosa legge il CRM, cosa conserva, come si scollega.
5. **Tenant.** Se qualcuno usa un Outlook personale, non Microsoft 365 di Citiculture, al punto 2.3 serve l'opzione «account in qualsiasi directory e account Microsoft personali».
