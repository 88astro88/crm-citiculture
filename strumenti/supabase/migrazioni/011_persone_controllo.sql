-- 011 · Persone, controllo e ruolo nel deal (30/11/2026, notte tardi, decisioni di Paolo)
-- Le righe di «utente» sono PERSONE (Marco, Luca, Alberto…): possono essere responsabili o a supporto dei deal anche senza accesso al CRM.
-- L'ACCESSO (Supabase Auth, colonna auth_id) lo associa il superadmin a una persona; tipo di utente e permessi valgono quando quella persona entra.
-- CONTROLLO: il superadmin dà a un'utenza il controllo di altre persone (tabella utente_visibilita, che dal 30/11 vuol dire questo):
--   sui deal di cui quelle persone sono RESPONSABILI agisce da responsabile (vede e modifica); dove sono A SUPPORTO, vede soltanto.
-- RUOLO NEL DEAL: responsabile = titolare, modifica; a supporto (deal_collaboratore) = vede, non modifica (nemmeno le azioni).
-- Non peius: i permessi dell'utenza vincono (chi vede «tutti» i deal o «tutti quelli delle sue pipeline» li modifica come prima).

-- ---------- vedere: in più i deal dove una persona controllata è a supporto ----------
create or replace function crm_vede_deal_riga(did bigint, resp bigint, cd bigint, pid bigint) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' or u.deal_visibilita = 'tutti' then return true; end if;
  if resp = u.id or cd = u.id or exists (select 1 from deal_collaboratore where deal_id = did and utente_id = u.id) then return true; end if;
  if u.deal_visibilita = 'pipeline' and crm_pipeline_concessa(pid) then return true; end if;
  if exists (select 1 from utente_visibilita v where v.utente_id = u.id and v.responsabile_id = resp) then return true; end if;
  if exists (select 1 from deal_collaboratore c join utente_visibilita v on v.responsabile_id = c.utente_id
              where c.deal_id = did and v.utente_id = u.id) then return true; end if;
  return u.vede_non_assegnati and (exists (select 1 from pipeline where id = pid and speciale) or resp is null
                                   or not exists (select 1 from utente where id = resp and attivo));
end $$;

-- ---------- modificare ----------
-- cr = creato_il: chi ha creato il deal lo completa nei primi 10 minuti anche se ha messo un altro responsabile (salvataggio della creazione)
create or replace function crm_modifica_deal_riga(did bigint, resp bigint, cd bigint, pid bigint, cr timestamptz) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' or u.deal_visibilita = 'tutti' then return true; end if;
  if resp = u.id then return true; end if;
  if exists (select 1 from utente_visibilita v where v.utente_id = u.id and v.responsabile_id = resp) then return true; end if;
  if u.deal_visibilita = 'pipeline' and crm_pipeline_concessa(pid) then return true; end if;
  if cd = u.id and (resp is null or crm_appena_creato(cr)) then return true; end if;
  return u.vede_non_assegnati and (exists (select 1 from pipeline where id = pid and speciale) or resp is null
                                   or not exists (select 1 from utente where id = resp and attivo));
end $$;
create or replace function crm_modifica_deal(did bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_modifica_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) from deal d where d.id = did), false)
$$;
revoke execute on function crm_modifica_deal_riga(bigint, bigint, bigint, bigint, timestamptz) from public, anon;
revoke execute on function crm_modifica_deal(bigint) from public, anon;
grant execute on function crm_modifica_deal_riga(bigint, bigint, bigint, bigint, timestamptz) to authenticated;
grant execute on function crm_modifica_deal(bigint) to authenticated;

-- deal: si modifica (e si elimina appena creato) solo con il permesso di modifica
drop policy modifica on deal;
create policy modifica on deal for update to authenticated
  using (crm_modifica_deal_riga(id, responsabile_id, creato_da, pipeline_id, creato_il)) with check (crm_io() is not null);
drop policy cancella on deal;
create policy cancella on deal for delete to authenticated
  using (crm_modifica_deal_riga(id, responsabile_id, creato_da, pipeline_id, creato_il) and crm_appena_creato(creato_il) and (crm_super() or creato_da = crm_io()));

-- legami del deal e azioni: scrivere = poter modificare il deal
do $$
declare t text;
begin
  foreach t in array array['deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta'] loop
    execute format('drop policy scrive on %I; create policy scrive on %I for insert to authenticated with check (crm_modifica_deal(deal_id))', t, t);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (crm_modifica_deal(deal_id)) with check (crm_modifica_deal(deal_id))', t, t);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (crm_modifica_deal(deal_id))', t, t);
  end loop;
  foreach t in array array['azione_contatto', 'azione_azienda', 'azione_collegamento'] loop
    execute format('drop policy scrive on %I; create policy scrive on %I for insert to authenticated with check (crm_modifica_deal((select a.deal_id from azione a where a.id = azione_id)))', t, t);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (crm_modifica_deal((select a.deal_id from azione a where a.id = azione_id)))', t, t);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (crm_modifica_deal((select a.deal_id from azione a where a.id = azione_id)))', t, t);
  end loop;
end $$;
drop policy crea on azione;     create policy crea on azione for insert to authenticated with check (crm_modifica_deal(deal_id));
drop policy modifica on azione; create policy modifica on azione for update to authenticated using (crm_modifica_deal(deal_id)) with check (crm_modifica_deal(deal_id));
drop policy cancella on azione; create policy cancella on azione for delete to authenticated using (crm_modifica_deal(deal_id) and crm_appena_creato(creato_il));

-- ---------- registro proprio: anche i deal delle persone controllate ----------
create or replace function crm_registro_mio()
returns table (id bigint, quando timestamptz, utente_id bigint, da_super boolean, tabella text, record_id text, operazione text, campo text, valore_prima text, valore_dopo text)
language plpgsql stable security definer as $$
declare io bigint := crm_io();
begin
  if io is null then return; end if;
  return query
  with chi as (select io as p union select v.responsabile_id from utente_visibilita v where v.utente_id = io),
  miei as (
    select d.id from deal d where d.responsabile_id in (select p from chi) or d.creato_da = io
       or exists (select 1 from deal_collaboratore c where c.deal_id = d.id and c.utente_id in (select p from chi))
  )
  select r.id, r.quando,
         case when s.ruolo = 'superadmin' and r.utente_id <> io then null else r.utente_id end,
         coalesce(s.ruolo = 'superadmin' and r.utente_id <> io, false),
         r.tabella, r.record_id, r.operazione, r.campo, r.valore_prima, r.valore_dopo
  from registro r left join utente s on s.id = r.utente_id
  where r.utente_id = io
     or (r.tabella = 'deal' and r.record_id ~ '^\d+$' and r.record_id::bigint in (select m.id from miei m))
     or (r.tabella = 'azione' and r.record_id ~ '^\d+$' and exists (select 1 from azione a where a.id = r.record_id::bigint and a.deal_id in (select m.id from miei m)))
     or (r.tabella in ('deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta') and r.record_id like '{%'
         and ((r.record_id::jsonb ->> 'deal_id')::bigint in (select m.id from miei m)))
  order by r.id desc
  limit 6000;
end $$;
revoke execute on function crm_registro_mio() from public, anon;
grant execute on function crm_registro_mio() to authenticated;
