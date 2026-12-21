-- 028 · Esportazione in Excel (21/12/2026, richiesta e decisioni di Paolo, thread «Import, export, API e MCP»).
-- D6 «Esporta» è un interruttore dell'utenza, non più «solo superadmin, fisso» (decisione dell'1/12, superata):
--   no        = non esporta
--   visibile  = esporta ciò che vede (preimpostazione per tutti)
--   tutto     = esporta tutto il CRM, anche ciò che non vede; lo dà solo il superamministratore (le utenze le scrive solo lui: regola della 015)
-- Il superamministratore esporta sempre tutto. Più avanti il permesso potrà allargarsi a oggetti e campi (una colonna di dettaglio a parte).
-- Ogni esportazione va nel registro: tabella «esportazione», operazione «crea», campo = ambito, valore_dopo = riepilogo (fogli, righe, scelte).
-- «visibile»: la pagina legge le tabelle con le regole di chi è entrato (le stesse letture di db.js) e poi chiama crm_esporta_registra.
-- «tutto»: crm_esporta_tutto legge le tabelle con i diritti del proprietario, dopo aver controllato il permesso, e scrive da sé il registro.

alter table utenza add column if not exists d6_esporta text not null default 'visibile';
alter table utenza drop constraint if exists utenza_d6_esporta_check;
alter table utenza add constraint utenza_d6_esporta_check check (d6_esporta in ('no', 'visibile', 'tutto'));

-- il permesso di chi è entrato: 'no', 'visibile', 'tutto' (superamministratore: 'tutto'; in «Vedi come»: 'no')
create or replace function crm_esporta_permesso() returns text language sql stable security definer as $$
  select case when crm_vedi_come() is not null then 'no'
              when crm_super() then 'tutto'
              else coalesce((select d6_esporta from utenza where id = crm_utenza_vera()), 'no') end
$$;

-- una riga di registro per un'esportazione fatta dalla pagina («visibile», o «tutto» del superamministratore, che vede già tutto)
create or replace function crm_esporta_registra(p_ambito text, p_riepilogo jsonb) returns bigint language plpgsql security definer as $$
declare perm text := crm_esporta_permesso(); rid bigint;
begin
  if perm = 'no' then raise exception 'PERMESSO: non puoi esportare'; end if;
  if p_ambito not in ('visibile', 'tutto') then raise exception 'Ambito sconosciuto: %', p_ambito; end if;
  if p_ambito = 'tutto' and perm <> 'tutto' then raise exception 'PERMESSO: non puoi esportare tutto'; end if;
  insert into registro (utente_id, tabella, record_id, operazione, campo, valore_dopo)
  values (crm_io_vero(), 'esportazione', to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI:SS'), 'crea', p_ambito, coalesce(p_riepilogo, '{}')::text)
  returning id into rid;
  return rid;
end $$;

-- tutto il CRM (righe non eliminate) per chi ha D6 = «tutto»: le stesse tabelle che la pagina legge, nella stessa forma
create or replace function crm_esporta_tutto(p_riepilogo jsonb default '{}') returns jsonb language plpgsql security definer as $$
declare perm text := crm_esporta_permesso(); r jsonb;
begin
  if perm <> 'tutto' then raise exception 'PERMESSO: non puoi esportare tutto'; end if;
  select jsonb_build_object(
    'utente',             coalesce((select jsonb_agg(to_jsonb(x) - 'auth_id' order by x.id) from utente x), '[]'),
    'pipeline',           coalesce((select jsonb_agg(to_jsonb(x) order by x.ordine, x.id) from pipeline x), '[]'),
    'pipeline_stato',     coalesce((select jsonb_agg(to_jsonb(x) order by x.pipeline_id, x.ordine) from pipeline_stato x), '[]'),
    'deal',               coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from deal x where x.eliminato_il is null), '[]'),
    'deal_collaboratore', coalesce((select jsonb_agg(to_jsonb(x)) from deal_collaboratore x), '[]'),
    'deal_azienda',       coalesce((select jsonb_agg(to_jsonb(x) order by x.deal_id, x.ordine) from deal_azienda x), '[]'),
    'deal_contatto',      coalesce((select jsonb_agg(to_jsonb(x) order by x.deal_id, x.ordine) from deal_contatto x), '[]'),
    'azienda',            coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from azienda x where x.eliminato_il is null), '[]'),
    'contatto',           coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from contatto x where x.eliminato_il is null), '[]'),
    'azienda_contatto',   coalesce((select jsonb_agg(to_jsonb(x)) from azienda_contatto x), '[]'),
    'recapito',           coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from recapito x), '[]'),
    'indirizzo',          coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from indirizzo x), '[]'),
    'azione_tipo',        coalesce((select jsonb_agg(to_jsonb(x) order by x.ordine) from azione_tipo x), '[]'),
    'azione',             coalesce((select jsonb_agg(to_jsonb(x) - 'posta' order by x.id) from azione x where not x.eliminata), '[]'),
    'azione_contatto',    coalesce((select jsonb_agg(to_jsonb(x)) from azione_contatto x), '[]'),
    'azione_azienda',     coalesce((select jsonb_agg(to_jsonb(x)) from azione_azienda x), '[]'),
    'azione_collegamento',coalesce((select jsonb_agg(to_jsonb(x)) from azione_collegamento x), '[]')
  ) into r;
  perform crm_esporta_registra('tutto', p_riepilogo);
  return r;
end $$;

revoke execute on function crm_esporta_permesso(), crm_esporta_registra(text, jsonb), crm_esporta_tutto(jsonb) from public, anon;
grant execute on function crm_esporta_permesso(), crm_esporta_registra(text, jsonb), crm_esporta_tutto(jsonb) to authenticated;
