-- 019 · Calendario «CRM Citiculture»: un solo giro di scrittura alla volta per persona (7/12/2026, voce 72)
-- Il 7/12, alla prima prova vera, due giri partiti quasi insieme (quello automatico all'apertura della pagina e uno a mano)
-- hanno scritto due volte molte task in Outlook. Ora chi scrive prende il «lucchetto» della persona: un altro giro che arriva
-- nel frattempo non scrive (lo farà il giro successivo). Il lucchetto scade da solo dopo 3 minuti (la funzione dura al massimo ~2).

alter table collegamento_microsoft add column if not exists task_in_corso timestamptz;   -- giro di scrittura delle task in corso da quando

create or replace function crm_ms_task_blocca(p_auth uuid, p_prendi boolean) returns boolean language plpgsql security definer as $$
declare n int;
begin
  perform crm_ms_solo_servizio();
  if not p_prendi then
    update collegamento_microsoft set task_in_corso = null where auth_id = p_auth;
    return true;
  end if;
  update collegamento_microsoft set task_in_corso = now()
   where auth_id = p_auth and (task_in_corso is null or task_in_corso < now() - interval '3 minutes');
  get diagnostics n = row_count;
  return n = 1;
end $$;

revoke execute on function crm_ms_task_blocca(uuid, boolean) from public, anon, authenticated;
grant execute on function crm_ms_task_blocca(uuid, boolean) to service_role;
