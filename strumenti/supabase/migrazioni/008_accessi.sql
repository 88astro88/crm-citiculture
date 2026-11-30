-- 008 · Accessi gestiti dal superamministratore (30/11/2026, richiesta di Paolo)
-- La funzione «crm-accessi» (supabase/functions/crm-accessi, gira sui server di Supabase con la chiave di servizio) crea l'account
-- di accesso o gli imposta una password nuova; poi chiama questa funzione per collegarlo all'utente del CRM e lasciarne traccia.
-- Si può chiamare solo con la chiave di servizio (cioè dalla funzione), mai dalla pagina.
create or replace function crm_accesso_impostato(p_email text, p_auth uuid, p_da uuid, p_creato boolean default false)
returns void language plpgsql security definer as $$
declare da bigint;
begin
  select id into da from utente where auth_id = p_da and attivo and ruolo = 'superadmin';
  if da is null then raise exception 'PERMESSO: solo il superamministratore imposta gli accessi'; end if;
  perform set_config('crm.utente_id', da::text, true);
  -- l'utente del CRM con quell'email usa questo account (se ne aveva un altro, per esempio ricreato, si aggiorna)
  update utente set auth_id = p_auth where lower(email) = lower(p_email) and auth_id is distinct from p_auth;
  insert into registro (utente_id, tabella, record_id, operazione, campo, valore_prima, valore_dopo)
  select da, 'utente', u.id::text, 'modifica', 'accesso', '',
         case when p_creato then '(accesso creato dal superamministratore)' else '(password impostata dal superamministratore)' end
  from utente u where lower(u.email) = lower(p_email);
end $$;
revoke execute on function crm_accesso_impostato(text, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function crm_accesso_impostato(text, uuid, uuid, boolean) to service_role;
