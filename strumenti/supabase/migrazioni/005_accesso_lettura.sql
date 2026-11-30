-- 005 · Accesso con Supabase Auth e regole di LETTURA riga per riga (30/11/2026, passo 4, fase «sola lettura")
-- Decisione di Paolo del 30/11: la pagina parla direttamente con Supabase, con la sola chiave pubblica.
-- Visibilità = la funzione vede() di utenti.js e MODELLO_E_REGOLE.md §11.4 e §11.12. Le regole di scrittura arrivano nelle migrazioni seguenti:
-- fino ad allora nessuno può scrivere dalla pagina (nessuna regola di scrittura = scrittura rifiutata).

-- ---------- chi sta usando il CRM ----------
create or replace function crm_io() returns bigint language sql stable security definer as $$
  select id from utente where auth_id = auth.uid() and attivo
$$;
create or replace function crm_ruolo() returns text language sql stable security definer as $$
  select ruolo from utente where auth_id = auth.uid() and attivo
$$;
create or replace function crm_super() returns boolean language sql stable security definer as $$
  select coalesce(crm_ruolo() = 'superadmin', false)
$$;
create or replace function crm_admin() returns boolean language sql stable security definer as $$
  select coalesce(crm_ruolo() in ('superadmin', 'admin'), false)
$$;

-- Al primo accesso l'account di Auth si abbina all'utente con la stessa email (gli utenti li crea Paolo dal pannello Supabase).
create or replace function crm_collega_utente() returns bigint language plpgsql security definer as $$
declare e text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or e = '' then return null; end if;
  if crm_io() is null then
    perform set_config('crm.utente_id', coalesce((select id::text from utente where lower(email) = e and attivo and auth_id is null limit 1), ''), true);
    update utente set auth_id = auth.uid() where lower(email) = e and attivo and auth_id is null;
  end if;
  return crm_io();
end $$;

-- ---------- visibilità di un deal (vede() di utenti.js) ----------
-- Il superamministratore vede tutto. Gli altri: deal di cui sono responsabili, collaboratori o che hanno creato; deal dei responsabili
-- scelti per loro (utente_visibilita); con «Non assegnati» acceso anche i deal da sistemare (senza pipeline, senza responsabile,
-- o con un responsabile che non è un utente attivo).
create or replace function crm_vede_deal(did bigint) returns boolean language plpgsql stable security definer as $$
declare u utente; d deal;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' then return true; end if;
  select * into d from deal where id = did;
  if not found then return false; end if;
  if d.responsabile_id = u.id or d.creato_da = u.id
     or exists (select 1 from deal_collaboratore where deal_id = did and utente_id = u.id) then return true; end if;
  if exists (select 1 from utente_visibilita v where v.utente_id = u.id and v.responsabile_id = d.responsabile_id) then return true; end if;
  return u.vede_non_assegnati and (
    exists (select 1 from pipeline where id = d.pipeline_id and speciale)
    or d.responsabile_id is null
    or not exists (select 1 from utente where id = d.responsabile_id and attivo));
end $$;

-- Contatti e aziende: i deal che l'utente non vede compaiono solo come numero (MODELLO_E_REGOLE.md §11.5).
create or replace function crm_deal_altri() returns table (tipo text, rif bigint, n integer) language sql stable security definer as $$
  select 'azienda', da.azienda_id, count(*)::int from deal_azienda da join deal d on d.id = da.deal_id
   where crm_io() is not null and d.eliminato_il is null and not crm_vede_deal(d.id) group by da.azienda_id
  union all
  select 'contatto', dc.contatto_id, count(*)::int from deal_contatto dc join deal d on d.id = dc.deal_id
   where crm_io() is not null and d.eliminato_il is null and not crm_vede_deal(d.id) group by dc.contatto_id
$$;

-- ---------- regole di lettura ----------
-- Elenchi comuni: chiunque sia entrato.
create policy leggi on utente               for select to authenticated using (crm_io() is not null);
create policy leggi on utente_visibilita    for select to authenticated using (utente_id = crm_io() or crm_admin());
create policy leggi on pipeline_categoria   for select to authenticated using (crm_io() is not null);
create policy leggi on pipeline             for select to authenticated using (crm_io() is not null);
create policy leggi on pipeline_stato       for select to authenticated using (crm_io() is not null);
create policy leggi on azione_tipo          for select to authenticated using (true);
-- Contatti e aziende: ognuno li vede tutti (decisione di Paolo del 29/11).
create policy leggi on azienda              for select to authenticated using (crm_io() is not null);
create policy leggi on contatto             for select to authenticated using (crm_io() is not null);
create policy leggi on azienda_contatto     for select to authenticated using (crm_io() is not null);
create policy leggi on recapito             for select to authenticated using (crm_io() is not null);
create policy leggi on indirizzo            for select to authenticated using (crm_io() is not null);
create policy leggi on valutazione          for select to authenticated using (crm_io() is not null);
create policy leggi on rapporto_social      for select to authenticated using (crm_io() is not null);
create policy leggi on consenso             for select to authenticated using (crm_io() is not null);
create policy leggi on azienda_progetto     for select to authenticated using (crm_io() is not null);
-- Deal e ciò che ne dipende: secondo la visibilità.
create policy leggi on deal                 for select to authenticated using (crm_vede_deal(id));
create policy leggi on deal_collaboratore   for select to authenticated using (crm_vede_deal(deal_id));
create policy leggi on deal_azienda         for select to authenticated using (crm_vede_deal(deal_id));
create policy leggi on deal_contatto        for select to authenticated using (crm_vede_deal(deal_id));
create policy leggi on deal_etichetta       for select to authenticated using (crm_vede_deal(deal_id));
create policy leggi on azione               for select to authenticated using (crm_vede_deal(deal_id));
create policy leggi on azione_contatto      for select to authenticated using (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)));
create policy leggi on azione_azienda       for select to authenticated using (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)));
create policy leggi on azione_collegamento  for select to authenticated using (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)));
-- Registro e importazioni: solo il superamministratore. Preferenze: solo le proprie.
create policy leggi on registro             for select to authenticated using (crm_super());
create policy leggi on import_lotto         for select to authenticated using (crm_super());
create policy leggi on import_mappa         for select to authenticated using (crm_super());
create policy leggi on impostazione_utente  for select to authenticated using (utente_id = crm_io());
create policy leggi on vista_salvata        for select to authenticated using (utente_id = crm_io());
-- azione_tipo è un catalogo fisso: RLS acceso anche lì (era già acceso dalla 004).

-- ---------- registro: dal 30/11 sa chi scrive anche dall'accesso ----------
-- Prima la dichiarazione esplicita (crm.utente_id, usata dagli script); altrimenti l'utente entrato con Supabase Auth.
-- security definer: il registro non ha regole di scrittura, ci scrive solo il database.
create or replace function crm_registra() returns trigger language plpgsql security definer as $$
declare o jsonb; n jsonb; k text; rid text; u bigint;
begin
  if coalesce(current_setting('crm.registro', true), '') = 'no' then return null; end if;
  u := coalesce(nullif(current_setting('crm.utente_id', true), '')::bigint, (select id from utente where auth_id = auth.uid()));
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  rid := coalesce(n ->> 'id', o ->> 'id', coalesce(n, o)::text);
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      continue when k in ('aggiornato_il', 'versione', 'nome_normalizzato');
      if (o -> k) is distinct from (n -> k) then
        insert into registro (utente_id, tabella, record_id, operazione, campo, valore_prima, valore_dopo)
        values (u, tg_table_name, rid, 'modifica', k, o ->> k, n ->> k);
      end if;
    end loop;
  else
    insert into registro (utente_id, tabella, record_id, operazione, valore_prima, valore_dopo)
    values (u, tg_table_name, rid, case tg_op when 'INSERT' then 'crea' else 'elimina' end, o::text, n::text);
  end if;
  return null;
end $$;

-- Le funzioni non si chiamano senza accesso.
revoke execute on function crm_io(), crm_ruolo(), crm_super(), crm_admin(), crm_collega_utente(), crm_vede_deal(bigint), crm_deal_altri() from public, anon;
grant execute on function crm_io(), crm_ruolo(), crm_super(), crm_admin(), crm_collega_utente(), crm_vede_deal(bigint), crm_deal_altri() to authenticated;
