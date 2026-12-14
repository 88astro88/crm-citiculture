-- 022 · Impostazioni generali, uguali per tutti (14/12/2026, voce 80, richiesta di Paolo).
-- Prima impostazione: «posta_attiva» = la colonna della mail nel pannello azione (voce 76). Spenta: la vede solo il superamministratore,
-- così finché è in costruzione non disturba nessuno. La legge chiunque sia entrato; la cambia solo il superamministratore (crm_super(); Paolo, 14/12: «solo superadmin»).

create table if not exists impostazione_generale (
  chiave         text primary key,
  valore         jsonb not null,
  aggiornato_il  timestamptz not null default now(),
  aggiornato_da  bigint
);
alter table impostazione_generale enable row level security;
drop policy if exists impostazione_generale_lettura on impostazione_generale;
create policy impostazione_generale_lettura on impostazione_generale for select using (crm_io() is not null);
grant select on impostazione_generale to authenticated;

insert into impostazione_generale (chiave, valore) values ('posta_attiva', 'false'::jsonb) on conflict (chiave) do nothing;

-- tutte le impostazioni in un oggetto {chiave: valore}; vuoto per chi non è un utente attivo
create or replace function crm_impostazioni() returns jsonb language sql stable security definer as $$
  select case when crm_io() is null then '{}'::jsonb
    else coalesce((select jsonb_object_agg(chiave, valore) from impostazione_generale), '{}'::jsonb) end
$$;

-- cambia un'impostazione: solo il superamministratore (non in «Vedi come»), solo le chiavi conosciute
create or replace function crm_imposta(p_chiave text, p_valore jsonb) returns jsonb language plpgsql security definer as $$
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  if not crm_super() then raise exception 'Solo il superamministratore può cambiare le impostazioni generali'; end if;
  if p_chiave not in ('posta_attiva') then raise exception 'Impostazione sconosciuta: %', p_chiave; end if;
  if p_chiave = 'posta_attiva' and jsonb_typeof(p_valore) <> 'boolean' then raise exception 'posta_attiva vuole vero o falso'; end if;
  insert into impostazione_generale (chiave, valore, aggiornato_il, aggiornato_da) values (p_chiave, p_valore, now(), crm_io())
  on conflict (chiave) do update set valore = excluded.valore, aggiornato_il = now(), aggiornato_da = crm_io();
  return crm_impostazioni();
end $$;

revoke execute on function crm_impostazioni(), crm_imposta(text, jsonb) from public, anon;
grant execute on function crm_impostazioni(), crm_imposta(text, jsonb) to authenticated;
