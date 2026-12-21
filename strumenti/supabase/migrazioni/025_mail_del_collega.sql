-- 025 · La mail mandata dal CRM da un collega non si modifica e non si elimina (21/12/2026, richiesta di Paolo:
-- «una persona non può modificare, eliminare, cancellare un'azione mail mandata da un collega»).
-- Un'azione con la mail (azione.posta, migrazione 024) la cambia o la elimina solo chi l'ha mandata (autore) e il superadmin.
-- Gli altri, anche responsabili o collaboratori del deal, la vedono e ne registrano l'esito (Risposta, Fail) o il follow-up:
-- sono azioni nuove, collegate, e non toccano questa riga.
-- Eccezione: la mail programmata, passata l'ora d'invio, diventa COMPLETATA da sola anche dal browser di un altro
-- (cambiano solo stato, completata_il, quando, solo_data).
-- La pagina fa lo stesso controllo (azioni.js, mailAltrui).

create or replace function crm_controlla_mail_altrui() returns trigger language plpgsql security definer as $$
declare libere constant text[] := array['stato', 'completata_il', 'quando', 'solo_data', 'aggiornato_il', 'versione'];
begin
  if old.posta is null or old.autore is null then return coalesce(new, old); end if;
  if crm_utenza() is null or crm_super() or coalesce(current_setting('crm.sistema', true), '') = 'si' then return coalesce(new, old); end if;
  if old.autore = crm_io() then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' and old.stato = 'da_fare' and new.stato = 'completata' and old.posta ? 'prog'
     and (to_jsonb(new) - libere) = (to_jsonb(old) - libere) then
    return new;   -- la programmata è partita: COMPLETATA da sola
  end if;
  raise exception 'PERMESSO: questa mail l''ha mandata un collega dalla sua casella: la modifica o la elimina solo chi l''ha mandata';
end $$;

drop trigger if exists azione_mail_altrui on azione;
create trigger azione_mail_altrui before update or delete on azione for each row execute function crm_controlla_mail_altrui();
