-- 024 · La mail mandata dal CRM resta nell'azione (18/12/2026, voce 76 punti 2 e 3, richieste di Paolo).
-- Paolo, 18/12: salvare nell'azione A, Cc e i codici della conversazione; la mail programmata si vede come «PROGRAMMATA»
-- con giorno e ora d'invio e, passata l'ora, l'azione diventa COMPLETATA da sola.
-- azione.posta (null per le azioni senza mail dal CRM):
--   {modo: "invia" | "bozza" | "programma",
--    a: [{nome, email}], cc: [{nome, email}],
--    conv: conversationId, idInt: internetMessageId   (codici di Outlook per agganciare le risposte),
--    prog: "AAAA-MM-GG HH:MM" ora d'invio della programmata (ora di Roma)}
-- La scrive la pagina con crm_salva, come le altre colonne dell'azione.

alter table azione add column if not exists posta jsonb;
