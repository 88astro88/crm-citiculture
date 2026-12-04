# COLTIVAZIONE — conclusioni della riflessione (23/11/2026)

> **Programmatico** (4/12/2026): idea della coltivazione delle aziende (23/11), non realizzata. Lo stesso tema è ripreso in `IPOTESI_SVILUPPO_POSTA_E_CRM.md`, Modulo 4 (Vivaio). Numeri superati: i «344 deal Non assegnati» oggi sono 16 (database, 4/12).

Stato: **appunti di ragionamento, rimandati**. Il lavoro sulla coltivazione si fa dopo le pipeline.

> **Nota del 29/11/2026.** Ricontrollato: tutto vale ancora come appunto, e nel programma non c'è nulla di realizzato sulla coltivazione. Cambiati nel frattempo solo due fatti citati qui sotto: i 5 deal con più pipeline sono stati separati nel programma il 25/11 (un deal per pipeline, §3), e i deal «Non assegnati» sono 344 su 396 (lista lavori, voce T). Nella lista lavori c'è anche la voce AL, «sezione Vivaio (da discutere)»: da chiarire con Paolo se è lo stesso tema.
Qui sotto: cosa ha detto Paolo, e a parte cosa ha proposto Claude (da confermare, non ancora deciso).

## 1. Detto da Paolo

1. La coltivazione riguarda aziende che seguiamo senza sapere ancora a cosa ci servono, con l'intento, la speranza o la possibilità che diventino deal. In quella fase sono potenziali clienti "di tutto".
2. Un deal sta **in una sola pipeline**. Per metterlo in un'altra si **duplica**. (Supera la decisione del 19/11 "deal in più pipeline".)
3. La coltivazione e la cura di un deal possono avvenire **in contemporanea**.
4. La coltivazione **non è una pipeline**: non ha una finalizzazione né step necessariamente progressivi. È un funnel, e una pipeline è un'altra cosa.
5. La coltivazione è **il gestore delle attività di comunicazione**: serve a sapere che l'azienda X riceve la newsletter, che Y è iscritta al gruppo WhatsApp. Sono **cerchi concentrici**, e ogni azienda può appartenere a più canali.
6. Il passaggio alla pipeline può avvenire per risposta a una sollecitazione o altro.
7. Lo **stato resta sui deal**: per ogni azienda possono esserci più deal, e ciascun deal collega persone diverse. Il **referente è un campo del deal** (relazione che dipende dal deal, non solo dall'azienda).
8. Di solito c'è un referente per azienda, ma si vuole poter gestire più referenti.

## 2. Proposto da Claude (da confermare)

- L'iscrizione a un canale è del **contatto** (indirizzo, numero, profilo), non dell'azienda; l'azienda ne è il riepilogo. Anche per la gestione dei consensi.
- Tabelle: `canale` (nome, tipo, livello di vicinanza per i cerchi), `iscrizione` (contatto, canale, stato iscritto/disiscritto/in attesa, data, fonte), `interazione` (cosa è successo su un contatto, nella lista di azioni trasversale).
- Il cerchio di un'azienda = il canale più interno tra i suoi contatti, **calcolato**, non salvato.
- **Origine** (PhantomBuster, D1, LinkedIn Outreach) ≠ **canale**. "Connessione accettata" e "CR inviata" sono stati di LinkedIn come canale.
- Il CRM **registra** le appartenenze, **non invia**: newsletter e WhatsApp partono dai loro strumenti.
- Salto coltivazione → pipeline:
  1. un evento non crea mai un deal da solo, **segnala**;
  2. coda "Da valutare" con tre scelte: Crea deal / Ignora / Rimanda (è il "Triage in corso" di oggi, da stato a coda);
  3. un deal nasce solo con pipeline, titolo e referente, precompilato da azienda, contatto e canale; "ha risposto ma non so per cosa" resta in coda, non diventa un deal senza casa;
  4. se l'azienda ha già un deal aperto in quella pipeline si propone di aggiungere il contatto a quello;
  5. il deal ricorda da dove è nato (canale, interazione, contatto, data);
  6. il contatto resta nei suoi canali; opzione per canale "non comunicare mentre c'è una trattativa".
- Conseguenze: scompare la pipeline Generica; i 344 deal "Senza etichetta" (oggi «Non assegnati») di Mokapen sono in realtà coltivazione, ma **per ora restano com'è** (vedi §3).

## 3. Decisione operativa per ora

La coltivazione si affronta **dopo** le pipeline. Intanto, alla prima importazione dall'attuale CRM (Mokapen):

- i deal con **una sola pipeline** si importano in quella pipeline;
- i deal con **più di una pipeline di appartenenza** si **tengono da parte, per ultimi**, e si valutano **uno a uno** per decidere come gestirli.

Sono 5 deal (dal file del 28/10/2026): BasicNet (GENERALE, PIACENZA, SAN LUIGI, POLITECNICO), Gruppo Iren (PIACENZA, GENOVA), AROL SPA (GENERALE, PIACENZA), Endurance Overseas (SAN LUIGI, GENERALE), EGO Energy (GENOVA, PIACENZA).

## 4. Domande aperte sulla coltivazione (per dopo)

1. L'appartenenza ai canali sta sul contatto, con l'azienda come riepilogo?
2. I cerchi concentrici sono un ordine fisso dei canali o li definisci azienda per azienda?
3. La coda "Da valutare" si riempie solo a mano o anche con regole? Chi la smista?
4. Quali interazioni contano come segnale?
5. Opzione "non comunicare in trattativa": per canale?
6. Cosa diventano alla fine i 344 deal "Senza etichetta".
