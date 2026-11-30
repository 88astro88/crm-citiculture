-- 009 · Profili e permessi per utente (30/11/2026, richiesta di Paolo: preset «Freelance» e «Referente», tutti personalizzabili)
-- Ogni utente ha un profilo (etichetta del preset) e sei permessi, che il preset compila e che si possono cambiare a mano:
--   deal_visibilita        propri (responsabile, collaboratore, creatore + responsabili scelti + non assegnati se concesso) | pipeline (tutti quelli
--                          delle pipeline che vede) | tutti
--   pipeline_visibilita    tutte | assegnate (elenco in utente_pipeline) | proprie (create da lui). Sempre visibili: «Non assegnati» e le pipeline dei suoi deal
--   pipeline_gestione      nessuna | proprie (crea pipeline e modifica le sue) | tutte. Le categorie solo con «tutte»
--   anagrafiche_visibilita tutte | proprie (create da lui, o legate a deal che vede)
--   crea_deal              può creare deal (nelle pipeline che vede)
-- Il superamministratore vede e fa tutto. Le impostazioni di partenza riproducono le regole di prima (nessun cambiamento per chi c'era).

alter table utente
  add column profilo                text    not null default 'utente',
  add column deal_visibilita        text    not null default 'propri' check (deal_visibilita in ('propri', 'pipeline', 'tutti')),
  add column pipeline_visibilita    text    not null default 'tutte'  check (pipeline_visibilita in ('tutte', 'assegnate', 'proprie')),
  add column pipeline_gestione      text    not null default 'nessuna' check (pipeline_gestione in ('nessuna', 'proprie', 'tutte')),
  add column anagrafiche_visibilita text    not null default 'tutte'  check (anagrafiche_visibilita in ('tutte', 'proprie')),
  add column crea_deal              boolean not null default true;
alter table pipeline add column creato_da bigint references utente(id);
alter table azienda  add column creato_da bigint references utente(id);
alter table contatto add column creato_da bigint references utente(id);

create table utente_pipeline (
  utente_id   bigint not null references utente(id) on delete cascade,
  pipeline_id bigint not null references pipeline(id) on delete cascade,
  primary key (utente_id, pipeline_id)
);
alter table utente_pipeline enable row level security;
create trigger utente_pipeline_registro after insert or update or delete on utente_pipeline for each row execute function crm_registra();
create policy leggi    on utente_pipeline for select to authenticated using (utente_id = crm_io() or crm_admin());
create policy scrive   on utente_pipeline for insert to authenticated with check (crm_super());
create policy modifica on utente_pipeline for update to authenticated using (crm_super()) with check (crm_super());
create policy cancella on utente_pipeline for delete to authenticated using (crm_super());

-- ---------- chi sta usando il CRM, con i suoi permessi ----------
create or replace function crm_gest_pipeline() returns text language sql stable security definer as $$
  select case when ruolo = 'superadmin' then 'tutte' else pipeline_gestione end from utente where auth_id = auth.uid() and attivo
$$;

-- Pipeline visibile? (dai valori della riga: vale anche per una pipeline appena inserita)
create or replace function crm_vede_pipeline_riga(pid bigint, cd bigint, spec boolean) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' or u.pipeline_visibilita = 'tutte' or spec or cd = u.id then return true; end if;
  if u.pipeline_visibilita = 'assegnate' and exists (select 1 from utente_pipeline where utente_id = u.id and pipeline_id = pid) then return true; end if;
  -- le pipeline dei suoi deal restano visibili (altrimenti i suoi deal non avrebbero dove stare)
  return exists (select 1 from deal d where d.pipeline_id = pid and d.eliminato_il is null
                 and (d.responsabile_id = u.id or d.creato_da = u.id or exists (select 1 from deal_collaboratore c where c.deal_id = d.id and c.utente_id = u.id)));
end $$;
create or replace function crm_vede_pipeline(pid bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_vede_pipeline_riga(p.id, p.creato_da, p.speciale) from pipeline p where p.id = pid), false)
$$;
-- Può modificare questa pipeline (e i suoi stati)?
create or replace function crm_gestisce_pipeline(pid bigint) returns boolean language sql stable security definer as $$
  select case crm_gest_pipeline() when 'tutte' then true
                                  when 'proprie' then exists (select 1 from pipeline where id = pid and creato_da = crm_io())
                                  else false end
$$;

-- Pipeline CONCESSA dai permessi (tutte / assegnate / proprie): senza «Non assegnati» e senza le pipeline dei propri deal.
-- Serve a «tutti i deal delle sue pipeline»: i deal non assegnati restano un permesso a parte (vede_non_assegnati).
create or replace function crm_pipeline_concessa(pid bigint) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if exists (select 1 from pipeline where id = pid and speciale) then return false; end if;
  if u.ruolo = 'superadmin' or u.pipeline_visibilita = 'tutte' then return true; end if;
  if u.pipeline_visibilita = 'assegnate' then return exists (select 1 from utente_pipeline where utente_id = u.id and pipeline_id = pid); end if;
  return exists (select 1 from pipeline where id = pid and creato_da = u.id);
end $$;

-- ---------- visibilità dei deal: la regola di prima + «pipeline» e «tutti» ----------
create or replace function crm_vede_deal_riga(did bigint, resp bigint, cd bigint, pid bigint) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' or u.deal_visibilita = 'tutti' then return true; end if;
  if resp = u.id or cd = u.id or exists (select 1 from deal_collaboratore where deal_id = did and utente_id = u.id) then return true; end if;
  if u.deal_visibilita = 'pipeline' and crm_pipeline_concessa(pid) then return true; end if;
  if exists (select 1 from utente_visibilita v where v.utente_id = u.id and v.responsabile_id = resp) then return true; end if;
  return u.vede_non_assegnati and (exists (select 1 from pipeline where id = pid and speciale) or resp is null
                                   or not exists (select 1 from utente where id = resp and attivo));
end $$;
create or replace function crm_vede_deal(did bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_vede_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id) from deal d where d.id = did), false)
$$;

-- ---------- contatti e aziende: tutti, oppure i propri (creati da lui o legati a deal che vede) ----------
create or replace function crm_vede_anag(tipo text, rid bigint, cd bigint) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' or u.anagrafiche_visibilita = 'tutte' or cd = u.id then return true; end if;
  if tipo = 'azienda' then return exists (select 1 from deal_azienda x where x.azienda_id = rid and crm_vede_deal(x.deal_id)); end if;
  return exists (select 1 from deal_contatto x where x.contatto_id = rid and crm_vede_deal(x.deal_id));
end $$;
create or replace function crm_vede_azienda(rid bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_vede_anag('azienda', a.id, a.creato_da) from azienda a where a.id = rid), false)
$$;
create or replace function crm_vede_contatto(rid bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_vede_anag('contatto', c.id, c.creato_da) from contatto c where c.id = rid), false)
$$;
create or replace function crm_puo_creare_deal() returns boolean language sql stable security definer as $$
  select coalesce((select ruolo = 'superadmin' or crea_deal from utente where auth_id = auth.uid() and attivo), false)
$$;

-- ---------- regole nuove ----------
-- pipeline e stati
drop policy leggi on pipeline;    create policy leggi on pipeline for select to authenticated using (crm_vede_pipeline_riga(id, creato_da, speciale));
drop policy scrive on pipeline;   create policy scrive on pipeline for insert to authenticated
  with check (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and creato_da = crm_io() and not speciale));
drop policy modifica on pipeline; create policy modifica on pipeline for update to authenticated
  using (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and creato_da = crm_io()))
  with check (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and creato_da = crm_io()));
drop policy cancella on pipeline; create policy cancella on pipeline for delete to authenticated
  using (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and creato_da = crm_io()));
drop policy leggi on pipeline_stato;    create policy leggi on pipeline_stato for select to authenticated using (crm_vede_pipeline(pipeline_id));
drop policy scrive on pipeline_stato;   create policy scrive on pipeline_stato for insert to authenticated with check (crm_gestisce_pipeline(pipeline_id));
drop policy modifica on pipeline_stato; create policy modifica on pipeline_stato for update to authenticated using (crm_gestisce_pipeline(pipeline_id)) with check (crm_gestisce_pipeline(pipeline_id));
drop policy cancella on pipeline_stato; create policy cancella on pipeline_stato for delete to authenticated using (crm_gestisce_pipeline(pipeline_id));
-- categorie: solo chi gestisce tutte le pipeline
drop policy scrive on pipeline_categoria;   create policy scrive on pipeline_categoria for insert to authenticated with check (crm_gest_pipeline() = 'tutte');
drop policy modifica on pipeline_categoria; create policy modifica on pipeline_categoria for update to authenticated using (crm_gest_pipeline() = 'tutte') with check (crm_gest_pipeline() = 'tutte');
drop policy cancella on pipeline_categoria; create policy cancella on pipeline_categoria for delete to authenticated using (crm_gest_pipeline() = 'tutte');
-- deal: si crea solo se si può creare deal, a proprio nome, in una pipeline visibile
drop policy crea on deal; create policy crea on deal for insert to authenticated
  with check (crm_super() or (crm_io() is not null and creato_da = crm_io() and crm_puo_creare_deal() and crm_vede_pipeline(pipeline_id)));
-- contatti e aziende
drop policy leggi on azienda;    create policy leggi on azienda for select to authenticated using (crm_vede_anag('azienda', id, creato_da));
drop policy crea on azienda;     create policy crea on azienda for insert to authenticated with check (crm_io() is not null and (creato_da = crm_io() or crm_super()));
drop policy modifica on azienda; create policy modifica on azienda for update to authenticated using (crm_vede_anag('azienda', id, creato_da)) with check (crm_io() is not null);
drop policy cancella on azienda; create policy cancella on azienda for delete to authenticated using (crm_vede_anag('azienda', id, creato_da) and crm_appena_creato(creato_il));
drop policy leggi on contatto;    create policy leggi on contatto for select to authenticated using (crm_vede_anag('contatto', id, creato_da));
drop policy crea on contatto;     create policy crea on contatto for insert to authenticated with check (crm_io() is not null and (creato_da = crm_io() or crm_super()));
drop policy modifica on contatto; create policy modifica on contatto for update to authenticated using (crm_vede_anag('contatto', id, creato_da)) with check (crm_io() is not null);
drop policy cancella on contatto; create policy cancella on contatto for delete to authenticated using (crm_vede_anag('contatto', id, creato_da) and crm_appena_creato(creato_il));
-- ciò che dipende da un contatto o da un'azienda segue la sua visibilità
do $$ declare t text; v text; begin
  foreach t in array array['recapito', 'indirizzo', 'valutazione'] loop
    v := '((azienda_id is not null and crm_vede_azienda(azienda_id)) or (contatto_id is not null and crm_vede_contatto(contatto_id)))';
    execute format('drop policy leggi on %I; create policy leggi on %I for select to authenticated using (%s)', t, t, v);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (%s) with check (crm_io() is not null)', t, t, v);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (%s)', t, t, v);
  end loop;
  foreach t in array array['rapporto_social', 'consenso'] loop
    execute format('drop policy leggi on %I; create policy leggi on %I for select to authenticated using (crm_vede_contatto(contatto_id))', t, t);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (crm_vede_contatto(contatto_id)) with check (crm_io() is not null)', t, t);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (crm_vede_contatto(contatto_id))', t, t);
  end loop;
  execute 'drop policy leggi on azienda_progetto; create policy leggi on azienda_progetto for select to authenticated using (crm_vede_azienda(azienda_id))';
  execute 'drop policy modifica on azienda_progetto; create policy modifica on azienda_progetto for update to authenticated using (crm_vede_azienda(azienda_id)) with check (crm_io() is not null)';
  execute 'drop policy cancella on azienda_progetto; create policy cancella on azienda_progetto for delete to authenticated using (crm_vede_azienda(azienda_id))';
  execute 'drop policy leggi on azienda_contatto; create policy leggi on azienda_contatto for select to authenticated using (crm_vede_azienda(azienda_id) or crm_vede_contatto(contatto_id))';
  execute 'drop policy modifica on azienda_contatto; create policy modifica on azienda_contatto for update to authenticated using (crm_vede_azienda(azienda_id) or crm_vede_contatto(contatto_id)) with check (crm_io() is not null)';
  execute 'drop policy cancella on azienda_contatto; create policy cancella on azienda_contatto for delete to authenticated using (crm_vede_azienda(azienda_id) or crm_vede_contatto(contatto_id))';
end $$;

revoke execute on function crm_pipeline_concessa(bigint), crm_gest_pipeline(), crm_vede_pipeline_riga(bigint, bigint, boolean), crm_vede_pipeline(bigint), crm_gestisce_pipeline(bigint),
  crm_vede_anag(text, bigint, bigint), crm_vede_azienda(bigint), crm_vede_contatto(bigint), crm_puo_creare_deal() from public, anon;
grant execute on function crm_pipeline_concessa(bigint), crm_gest_pipeline(), crm_vede_pipeline_riga(bigint, bigint, boolean), crm_vede_pipeline(bigint), crm_gestisce_pipeline(bigint),
  crm_vede_anag(text, bigint, bigint), crm_vede_azienda(bigint), crm_vede_contatto(bigint), crm_puo_creare_deal() to authenticated;


-- chi crea un contatto, un'azienda o una pipeline ne è il creatore (vale per le scritture dalla pagina; gli script di importazione non hanno un utente)
alter table azienda  alter column creato_da set default crm_io();
alter table contatto alter column creato_da set default crm_io();
alter table pipeline alter column creato_da set default crm_io();

-- crm_salva: come nella 006, con in più la tabella utente_pipeline (pipeline assegnate)
create or replace function crm_salva(ops jsonb) returns jsonb language plpgsql security invoker as $$
declare
  op jsonb; t text; v jsonb; k text; val jsonb; cols text; sel text; agg text; dove text; nid bigint; oid bigint; nver integer; nrig integer;
  tmp jsonb := '{}'; vers jsonb := '{}';
  con_id constant text[] := array['utente', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'recapito', 'indirizzo', 'valutazione', 'deal', 'azione'];
  con_ver constant text[] := array['utente', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'deal', 'azione'];
  senza_id constant text[] := array['utente_visibilita', 'utente_pipeline', 'deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta', 'azione_contatto', 'azione_azienda',
                                    'azione_collegamento', 'azienda_contatto', 'rapporto_social', 'consenso', 'azienda_progetto'];
  prefisso constant jsonb := '{"deal": "DL-", "azione": "AC-", "azienda": "AZ-", "contatto": "CT-"}';
begin
  if crm_io() is null then raise exception 'ACCESSO: utente non riconosciuto'; end if;
  for op in select x from jsonb_array_elements(ops) x loop
    t := op ->> 't';
    if not (t = any (con_id) or t = any (senza_id)) then raise exception 'Tabella non ammessa: %', t; end if;
    -- riferimenti provvisori (record creati prima in questa stessa chiamata)
    v := '{}';
    for k, val in select key, value from jsonb_each(coalesce(op -> 'v', '{}')) loop
      if jsonb_typeof(val) = 'object' and val ? 'tmp' then
        if not tmp ? (val ->> 'tmp') then raise exception 'Riferimento sconosciuto: %', val ->> 'tmp'; end if;
        val := tmp -> (val ->> 'tmp') -> 'id';
      end if;
      v := v || jsonb_build_object(k, val);
    end loop;
    oid := (op ->> 'id')::bigint;
    if op ? 'idtmp' then
      if not tmp ? (op ->> 'idtmp') then raise exception 'Riferimento sconosciuto: %', op ->> 'idtmp'; end if;
      oid := (tmp -> (op ->> 'idtmp') ->> 'id')::bigint;
    end if;
    if op ->> 'op' = 'ins' then
      if prefisso ? t and not v ? 'codice' then
        v := v || jsonb_build_object('codice', (prefisso ->> t) || lpad(nextval('crm_seq_' || t)::text, 6, '0'));
      end if;
      select string_agg(quote_ident(key), ', '), string_agg('x.' || quote_ident(key), ', ') into cols, sel from jsonb_object_keys(v) key;
      if t = any (con_id) then
        execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) x returning id', t, cols, sel, t) into nid using v;
        if op ? 'tmp' then tmp := tmp || jsonb_build_object(op ->> 'tmp', jsonb_build_object('id', nid, 'codice', v ->> 'codice')); end if;
        if t = any (con_ver) then vers := vers || jsonb_build_object(t || ':' || nid, 1); end if;
      else
        select string_agg(quote_ident(key) || ' = excluded.' || quote_ident(key), ', ') into agg from jsonb_object_keys(v) key;
        execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) x on conflict on constraint %I do update set %s', t, cols, sel, t, t || '_pkey', agg) using v;
      end if;
    elsif op ->> 'op' = 'upd' then
      select string_agg(quote_ident(key) || ' = x.' || quote_ident(key), ', ') into cols from jsonb_object_keys(v) key;
      if cols is null then continue; end if;
      if t = any (con_id) then
        if t = any (con_ver) then
          execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x where r.id = $2 and ($3::int is null or r.versione = $3::int) returning r.versione', t, cols, t)
            into nver using v, oid, (op ->> 'ver')::int;
          if nver is null then   -- perché no? riga sparita o cambiata da altri (CONFLITTO), oppure nessun permesso (PERMESSO)
            execute format('select versione from %I where id = $1', t) into nver using oid;
            if nver is null then raise exception 'CONFLITTO: % % non trovato o non più visibile', t, oid; end if;
            if (op ->> 'ver') is not null and nver <> (op ->> 'ver')::int then raise exception 'CONFLITTO: % % cambiato da qualcun altro', t, oid; end if;
            raise exception 'PERMESSO: non puoi modificare % %', t, oid;
          end if;
          vers := vers || jsonb_build_object(t || ':' || oid, nver);
        else
          execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x where r.id = $2', t, cols, t) using v, oid;
          get diagnostics nrig = row_count; if nrig = 0 then raise exception 'CONFLITTO: % % non trovato', t, op ->> 'id'; end if;
        end if;
      else
        select string_agg('r.' || quote_ident(key) || ' is not distinct from y.' || quote_ident(key), ' and ') into dove from jsonb_object_keys(op -> 'k') key;
        execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x, jsonb_populate_record(null::%I, $2) y where %s', t, cols, t, t, dove) using v, op -> 'k';
        get diagnostics nrig = row_count; if nrig = 0 then raise exception 'CONFLITTO: riga di % non trovata', t; end if;
      end if;
    elsif op ->> 'op' = 'del' then
      if t = any (con_id) then
        execute format('delete from %I where id = $1', t) using oid;
      else
        select string_agg('r.' || quote_ident(key) || ' is not distinct from y.' || quote_ident(key), ' and ') into dove from jsonb_object_keys(v) key;
        execute format('delete from %I r using jsonb_populate_record(null::%I, $1) y where %s', t, t, dove) using v;
      end if;
      get diagnostics nrig = row_count;
      if nrig = 0 then raise exception 'CONFLITTO: % da eliminare non trovato (o non permesso)', t; end if;
    else
      raise exception 'Operazione sconosciuta: %', op ->> 'op';
    end if;
  end loop;
  return jsonb_build_object('tmp', tmp, 'ver', vers, 'ora', now());
end $$;

-- I controlli interni (trigger) leggono tutto, senza le regole di chi scrive: devono giudicare la riga, non ciò che l'utente vede
alter function crm_controlla_deal() security definer;
alter function crm_controlla_azione() security definer;
alter function crm_controlla_pipeline() security definer;
alter function crm_controlla_collegamento() security definer;
