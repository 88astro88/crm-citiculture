-- 016 · «Un solo principale» controllato alla fine del salvataggio (4/12/2026, difetto segnalato da Paolo il 3/12)
-- Errore: «NON SALVATO: duplicate key value violates unique constraint recapito_principale_ct». Non dipende dal doppio clic:
-- cambiando quale recapito è principale, la pagina manda in una sola chiamata (crm_salva) «questo diventa principale» e
-- «quello non lo è più»; se la prima arriva prima, per un istante ce ne sono due e l'indice unico rifiuta tutto.
-- Gli indici unici parziali non si possono rimandare: diventano vincoli di esclusione (stessa regola) controllati alla fine
-- della transazione (deferrable initially deferred). Stesso caso per l'«azienda principale» di un contatto.

drop index if exists recapito_principale_ct;
alter table recapito add constraint recapito_principale_ct
  exclude using btree (contatto_id with =, tipo with =) where (principale and contatto_id is not null) deferrable initially deferred;

drop index if exists recapito_principale_az;
alter table recapito add constraint recapito_principale_az
  exclude using btree (azienda_id with =, tipo with =) where (principale and azienda_id is not null) deferrable initially deferred;

drop index if exists azienda_contatto_principale;
alter table azienda_contatto add constraint azienda_contatto_principale
  exclude using btree (contatto_id with =) where (principale) deferrable initially deferred;
