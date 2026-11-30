-- 006 · Scritture dalla pagina (30/11/2026, passo 4, fase «scritture»)
-- La pagina (db.js) manda le differenze rispetto all'ultimo salvataggio in UNA chiamata, crm_salva(ops): tutto o niente.
-- crm_salva gira con i diritti di chi è entrato (security invoker): valgono le regole riga per riga qui sotto.
-- Regole (MODELLO_E_REGOLE.md §11, decisioni di Paolo del 29 e 30/11):
--   deal e azioni: li modifica chi li vede; un deal nuovo lo crea chi ne risulta il creatore;
--   contatti e aziende: chiunque sia entrato;
--   pipeline, stati, categorie, utenti, visibilità: solo il superamministratore;
--   cancellazioni vere solo per l'«Annulla» subito dopo una creazione (entro 10 minuti); il resto è eliminazione recuperabile
--   (eliminato_il / eliminata), come nel cestino di oggi.
--   Ogni riga con «versione»: chi salva su una versione vecchia viene rifiutato (CONFLITTO) e rilegge.

-- ---------- codici dei record nuovi ----------
create sequence if not exists crm_seq_deal;
create sequence if not exists crm_seq_azione;
create sequence if not exists crm_seq_azienda;
create sequence if not exists crm_seq_contatto;
select setval('crm_seq_deal',     greatest(1, (select coalesce(max(substring(codice from 4)::bigint), 0) from deal     where codice ~ '^DL-\d+$')));
select setval('crm_seq_azione',   greatest(1, (select coalesce(max(substring(codice from 4)::bigint), 0) from azione   where codice ~ '^AC-\d+$')));
select setval('crm_seq_azienda',  greatest(1, (select coalesce(max(substring(codice from 4)::bigint), 0) from azienda  where codice ~ '^AZ-\d+$')));
select setval('crm_seq_contatto', greatest(1, (select coalesce(max(substring(codice from 4)::bigint), 0) from contatto where codice ~ '^CT-\d+$')));
grant usage, select on sequence crm_seq_deal, crm_seq_azione, crm_seq_azienda, crm_seq_contatto to authenticated;

-- ---------- Revisione: oltre al sistema, la cancella solo chi l'ha appena creata («Annulla» subito dopo).
-- Completate e ricevute: niente giorni futuri (prima: niente ore future, più severo della pagina) ----------
create or replace function crm_controlla_azione() returns trigger language plpgsql as $$
declare com boolean;
begin
  if tg_op = 'UPDATE' and old.tipo = 'forz' and coalesce(current_setting('crm.sistema', true), '') <> 'si' then
    raise exception 'Una Revisione non si modifica';
  end if;
  if tg_op = 'DELETE' then
    if old.tipo = 'forz' and coalesce(current_setting('crm.sistema', true), '') <> 'si'
       and not (old.creato_il > now() - interval '10 minutes' and old.autore is not distinct from crm_io()) then
      raise exception 'Una Revisione non si elimina';
    end if;
    return old;
  end if;
  select comunicazione into com from azione_tipo where codice = new.tipo;
  if new.direzione is not null and not com then raise exception 'Azione %: solo le comunicazioni hanno una direzione', new.codice; end if;
  if (tg_op = 'INSERT' or new.quando is distinct from old.quando or new.stato is distinct from old.stato)
     and new.stato = 'completata' and (new.quando at time zone 'Europe/Rome')::date > (now() at time zone 'Europe/Rome')::date then
    -- come la pagina (MODELLO_E_REGOLE.md §7.7): conta il GIORNO, in ora di Roma; oggi a un'ora più tarda è ammesso
    raise exception 'Azione %: un''azione completata (o ricevuta) non può stare in un giorno futuro', new.codice;
  end if;
  return new;
end $$;

-- ---------- regole di scrittura ----------
create or replace function crm_appena_creato(t timestamptz) returns boolean language sql stable as $$ select t > now() - interval '10 minutes' $$;

-- ---------- visibilità di un deal dai valori della riga (30/11) ----------
-- crm_vede_deal(id) cerca il deal nella tabella: per una riga appena inserita (che il database rilegge per restituirne l'id) non funziona.
-- Questa versione decide dai valori della riga; i collaboratori e la visibilità si cercano nelle loro tabelle. Stessa regola di vede().
create or replace function crm_vede_deal_riga(did bigint, resp bigint, cd bigint, pid bigint) returns boolean language plpgsql stable security definer as $$
declare u utente;
begin
  select * into u from utente where auth_id = auth.uid() and attivo;
  if not found then return false; end if;
  if u.ruolo = 'superadmin' then return true; end if;
  if resp = u.id or cd = u.id or exists (select 1 from deal_collaboratore where deal_id = did and utente_id = u.id) then return true; end if;
  if exists (select 1 from utente_visibilita v where v.utente_id = u.id and v.responsabile_id = resp) then return true; end if;
  return u.vede_non_assegnati and (exists (select 1 from pipeline where id = pid and speciale) or resp is null or not exists (select 1 from utente where id = resp and attivo));
end $$;
drop policy leggi on deal;
create policy leggi on deal for select to authenticated using (crm_vede_deal_riga(id, responsabile_id, creato_da, pipeline_id));
revoke execute on function crm_vede_deal_riga(bigint, bigint, bigint, bigint) from public, anon;
grant execute on function crm_vede_deal_riga(bigint, bigint, bigint, bigint) to authenticated;

-- deal
create policy crea on deal for insert to authenticated with check (crm_super() or (crm_io() is not null and creato_da = crm_io()));
create policy modifica on deal for update to authenticated using (crm_vede_deal_riga(id, responsabile_id, creato_da, pipeline_id)) with check (crm_io() is not null);
create policy cancella on deal for delete to authenticated using (crm_vede_deal(id) and crm_appena_creato(creato_il) and (crm_super() or creato_da = crm_io()));
do $$ declare t text; begin
  foreach t in array array['deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta'] loop
    execute format('create policy scrive on %I for insert to authenticated with check (crm_vede_deal(deal_id))', t);
    execute format('create policy modifica on %I for update to authenticated using (crm_vede_deal(deal_id)) with check (crm_vede_deal(deal_id))', t);
    execute format('create policy cancella on %I for delete to authenticated using (crm_vede_deal(deal_id))', t);
  end loop;
end $$;
-- azioni
create policy crea on azione for insert to authenticated with check (crm_vede_deal(deal_id));
create policy modifica on azione for update to authenticated using (crm_vede_deal(deal_id)) with check (crm_vede_deal(deal_id));
create policy cancella on azione for delete to authenticated using (crm_vede_deal(deal_id) and crm_appena_creato(creato_il));
do $$ declare t text; begin
  foreach t in array array['azione_contatto', 'azione_azienda', 'azione_collegamento'] loop
    execute format('create policy scrive on %I for insert to authenticated with check (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)))', t);
    execute format('create policy modifica on %I for update to authenticated using (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)))', t);
    execute format('create policy cancella on %I for delete to authenticated using (crm_vede_deal((select a.deal_id from azione a where a.id = azione_id)))', t);
  end loop;
end $$;
-- contatti e aziende: chiunque sia entrato (le schede si eliminano in modo recuperabile; la cancellazione vera solo subito dopo la creazione)
create policy crea on azienda for insert to authenticated with check (crm_io() is not null);
create policy modifica on azienda for update to authenticated using (crm_io() is not null) with check (crm_io() is not null);
create policy cancella on azienda for delete to authenticated using (crm_io() is not null and crm_appena_creato(creato_il));
create policy crea on contatto for insert to authenticated with check (crm_io() is not null);
create policy modifica on contatto for update to authenticated using (crm_io() is not null) with check (crm_io() is not null);
create policy cancella on contatto for delete to authenticated using (crm_io() is not null and crm_appena_creato(creato_il));
do $$ declare t text; begin
  foreach t in array array['azienda_contatto', 'recapito', 'indirizzo', 'valutazione', 'rapporto_social', 'consenso', 'azienda_progetto'] loop
    execute format('create policy scrive on %I for insert to authenticated with check (crm_io() is not null)', t);
    execute format('create policy modifica on %I for update to authenticated using (crm_io() is not null) with check (crm_io() is not null)', t);
    execute format('create policy cancella on %I for delete to authenticated using (crm_io() is not null)', t);
  end loop;
end $$;
-- pipeline, stati, categorie, utenti, visibilità: solo il superamministratore (decisione di Paolo del 30/11)
do $$ declare t text; begin
  foreach t in array array['pipeline_categoria', 'pipeline', 'pipeline_stato', 'utente', 'utente_visibilita'] loop
    execute format('create policy scrive on %I for insert to authenticated with check (crm_super())', t);
    execute format('create policy modifica on %I for update to authenticated using (crm_super()) with check (crm_super())', t);
    execute format('create policy cancella on %I for delete to authenticated using (crm_super())', t);
  end loop;
end $$;

-- ---------- crm_salva: applica le differenze mandate dalla pagina, tutto o niente ----------
-- ops = [{t: tabella, op: ins|upd|del, id?: id della riga, idtmp?: nome provvisorio di una riga creata prima nella stessa chiamata, ver?: versione attesa,
--         tmp?: nome provvisorio, k?: {colonne chiave}, v: {colonna: valore | {tmp: nome}}}]
-- Nelle tabelle di collegamento (senza id) l'inserimento di una riga che c'è già la aggiorna.
-- Restituisce {tmp: {nome provvisorio: {id, codice}}, ver: {"tabella:id": versione}, ora}.
create or replace function crm_salva(ops jsonb) returns jsonb language plpgsql security invoker as $$
declare
  op jsonb; t text; v jsonb; k text; val jsonb; cols text; sel text; agg text; dove text; nid bigint; oid bigint; nver integer; nrig integer;
  tmp jsonb := '{}'; vers jsonb := '{}';
  con_id constant text[] := array['utente', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'recapito', 'indirizzo', 'valutazione', 'deal', 'azione'];
  con_ver constant text[] := array['utente', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'deal', 'azione'];
  senza_id constant text[] := array['utente_visibilita', 'deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta', 'azione_contatto', 'azione_azienda',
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

-- Per l'uso in due: il numero dell'ultima riga di registro scritta da qualcun altro (nessun dettaglio). Un numero, non un'ora:
-- non dipende dagli orologi; se cresce, qualcun altro ha scritto.
create or replace function crm_ultima_altrui() returns bigint language sql stable security definer as $$
  select coalesce(max(id), 0) from registro where utente_id is distinct from crm_io() and crm_io() is not null
$$;

revoke execute on function crm_salva(jsonb), crm_ultima_altrui() from public, anon;
grant execute on function crm_salva(jsonb), crm_ultima_altrui(), crm_appena_creato(timestamptz) to authenticated;
