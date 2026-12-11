-- 020 · Calendario Outlook: più calendari, con il pannello «Calendari» (10/12/2026, voce 72, decisioni di Paolo del 10/12)
-- Prima si leggeva solo il calendario principale. Ora la funzione «ms-collega» legge l'elenco dei calendari della persona
-- (GET /me/calendars) e ne rilegge gli eventi solo di quelli accesi. Le scelte stanno qui, per persona (non nel browser):
--   acceso      la spunta del pannello. Di partenza: i calendari propri accesi, quelli condivisi da altri spenti;
--               il calendario «CRM Citiculture» (scritto dal CRM con le task) sempre spento: le task sono già nel CRM.
--   colore      salvato la prima volta che il calendario si vede: il colore che ha in Outlook (hexColor) o, se non ne ha,
--               uno della tavolozza; poi lo cambia solo la persona. Mai calcolato dalla posizione (cambierebbe agli altri).
--   non_trovato_il  il calendario non è più tornato da Microsoft: la riga e le scelte restano, nel caso torni.
-- Ogni evento ricorda il suo calendario (evento_outlook.calendario) e, se la stessa riunione sta in più calendari,
-- si tiene una copia sola (prima il principale, poi gli altri propri, poi i condivisi) con i nomi degli altri in «anche».

create table if not exists calendario_outlook (
  auth_id         uuid not null,
  id              text not null,                  -- id Graph del calendario (chiave stabile: un calendario rinominato tiene tutto)
  nome            text,                           -- riletto a ogni giro
  colore_ms       text,                           -- hexColor di Outlook (vuoto se mai scelto)
  colore          text not null,                  -- colore nel CRM, «#rrggbb»
  proprietario    text,                           -- email di chi l'ha creato (per i condivisi: chi l'ha condiviso)
  mio             boolean not null default true,  -- creato dalla persona (non condiviso da altri)
  sola_lettura    boolean not null default false, -- canEdit = false
  principale      boolean not null default false, -- isDefaultCalendar
  crm             boolean not null default false, -- è il calendario «CRM Citiculture»
  acceso          boolean not null default true,
  ordine          integer not null default 0,     -- ordine di Outlook
  errore          text,                           -- ultimo errore nella lettura degli eventi di questo calendario
  visto_il        timestamptz not null default now(),
  non_trovato_il  timestamptz,
  primary key (auth_id, id)
);
alter table calendario_outlook enable row level security;
drop policy if exists calendario_outlook_mio on calendario_outlook;
create policy calendario_outlook_mio on calendario_outlook for select using (auth_id = auth.uid());
drop trigger if exists crm_vedi_come_sola_lettura on calendario_outlook;
create trigger crm_vedi_come_sola_lettura before insert or update or delete on calendario_outlook for each statement execute function crm_vedi_come_sola_lettura();

alter table evento_outlook add column if not exists calendario text;   -- id Graph del calendario (null = principale, eventi letti prima della 020)
alter table evento_outlook add column if not exists anche jsonb;       -- nomi degli altri calendari in cui c'è la stessa riunione

-- l'elenco dei calendari letto da Microsoft: aggiorna i nomi, aggiunge i nuovi (con colore e spunta di partenza),
-- segna quelli spariti. Restituisce i calendari da leggere: accesi, trovati, non «CRM Citiculture», principale per primo.
create or replace function crm_ms_calendari(p_auth uuid, p_lista jsonb) returns jsonb language plpgsql security definer as $$
declare
  tav text[] := array['#3B6FE0','#D9603B','#2E9461','#9B59D0','#D4A21E','#1E9AB0','#D0487F','#6A7FDB','#7FA63A','#C27C3A','#5E6B7D','#1FA39A'];
  v_crm text; n int; c jsonb; r jsonb; i int := 0;
begin
  perform crm_ms_solo_servizio();
  select calendario_crm into v_crm from collegamento_microsoft where auth_id = p_auth;
  for c in select * from jsonb_array_elements(coalesce(p_lista, '[]'::jsonb)) loop
    i := i + 1;
    select count(*) into n from calendario_outlook where auth_id = p_auth;   -- un calendario nuovo prende il colore successivo della tavolozza
    insert into calendario_outlook as k (auth_id, id, nome, colore_ms, colore, proprietario, mio, sola_lettura, principale, crm, acceso, ordine)
    values (p_auth, c->>'id', c->>'nome', nullif(c->>'colore', ''),
      case when coalesce(c->>'colore', '') ~ '^#?[0-9A-Fa-f]{6}$' then '#' || ltrim(c->>'colore', '#') else tav[(n % 12) + 1] end,
      c->>'proprietario', coalesce((c->>'mio')::boolean, true), coalesce((c->>'sola_lettura')::boolean, false),
      coalesce((c->>'principale')::boolean, false), (c->>'id') = v_crm,
      coalesce((c->>'mio')::boolean, true) and (c->>'id') is distinct from v_crm, i)
    on conflict (auth_id, id) do update set nome = excluded.nome, colore_ms = excluded.colore_ms, proprietario = excluded.proprietario,
      mio = excluded.mio, sola_lettura = excluded.sola_lettura, principale = excluded.principale, crm = excluded.crm,
      acceso = case when excluded.crm then false else k.acceso end, ordine = excluded.ordine, visto_il = now(), non_trovato_il = null;
  end loop;
  update calendario_outlook set non_trovato_il = coalesce(non_trovato_il, now())
   where auth_id = p_auth and id not in (select x->>'id' from jsonb_array_elements(coalesce(p_lista, '[]'::jsonb)) x);
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'principale', principale, 'mio', mio) order by principale desc, mio desc, ordine), '[]'::jsonb)
    into r from calendario_outlook where auth_id = p_auth and acceso and not crm and non_trovato_il is null;
  return r;
end $$;

-- esito della lettura di un calendario (errore vuoto = letto)
create or replace function crm_ms_calendario_esito(p_auth uuid, p_id text, p_errore text) returns void language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  update calendario_outlook set errore = nullif(p_errore, '') where auth_id = p_auth and id = p_id;
end $$;

-- gli eventi: come nella 018, più il calendario e gli altri calendari della stessa riunione
create or replace function crm_ms_salva_eventi(p_auth uuid, p_da timestamptz, p_a timestamptz, p_eventi jsonb)
returns integer language plpgsql security definer as $$
declare n integer;
begin
  perform crm_ms_solo_servizio();
  delete from evento_outlook where auth_id = p_auth and inizio < p_a and fine > p_da;
  insert into evento_outlook (auth_id, id, ical_uid, titolo, inizio, fine, tutto_il_giorno, luogo, privato, mostra_come, organizzatore, link_web, link_call, serie, partecipanti, calendario, anche)
  select p_auth, e->>'id', e->>'ical_uid', e->>'titolo',
         ((e->>'inizio')::timestamp at time zone 'Europe/Rome'), ((e->>'fine')::timestamp at time zone 'Europe/Rome'),
         coalesce((e->>'tutto_il_giorno')::boolean, false), e->>'luogo', coalesce((e->>'privato')::boolean, false),
         e->>'mostra_come', (e->>'organizzatore')::boolean, e->>'link_web', e->>'link_call', e->>'serie', e->'partecipanti',
         e->>'calendario', case when jsonb_typeof(e->'anche') = 'array' and jsonb_array_length(e->'anche') > 0 then e->'anche' end
  from jsonb_array_elements(coalesce(p_eventi, '[]'::jsonb)) e
  on conflict (auth_id, id) do update set ical_uid = excluded.ical_uid, titolo = excluded.titolo, inizio = excluded.inizio, fine = excluded.fine,
    tutto_il_giorno = excluded.tutto_il_giorno, luogo = excluded.luogo, privato = excluded.privato, mostra_come = excluded.mostra_come,
    organizzatore = excluded.organizzatore, link_web = excluded.link_web, link_call = excluded.link_call, serie = excluded.serie,
    partecipanti = excluded.partecipanti, calendario = excluded.calendario, anche = excluded.anche, aggiornato_il = now();
  get diagnostics n = row_count;
  return n;
end $$;

-- per la pagina: gli eventi con il loro calendario
create or replace function crm_outlook_eventi(p_da date, p_a date) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titolo', titolo,
    'inizio', to_char(inizio at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'), 'fine', to_char(fine at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
    'tutto', tutto_il_giorno, 'luogo', luogo, 'privato', privato, 'come', mostra_come, 'web', link_web, 'call', link_call,
    'part', coalesce(partecipanti, '[]'::jsonb), 'cal', calendario, 'anche', anche) order by inizio), '[]'::jsonb)
  from evento_outlook
  where auth_id = auth.uid() and inizio < (p_a + 1)::timestamp at time zone 'Europe/Rome' and fine > p_da::timestamp at time zone 'Europe/Rome';
$$;

-- per la pagina: i MIEI calendari
create or replace function crm_outlook_calendari() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'colore', colore, 'colore_ms', colore_ms, 'proprietario', proprietario,
    'mio', mio, 'sola', sola_lettura, 'principale', principale, 'crm', crm, 'acceso', acceso, 'errore', errore,
    'non_trovato', non_trovato_il is not null) order by principale desc, crm, mio desc, ordine), '[]'::jsonb)
  from calendario_outlook where auth_id = auth.uid();
$$;

-- per la pagina: spunta e colore di un MIO calendario (il «CRM Citiculture» resta spento)
create or replace function crm_outlook_calendario_imposta(p_id text, p_acceso boolean, p_colore text) returns void language plpgsql security definer as $$
begin
  if auth.uid() is null then raise exception 'PERMESSO: serve l''accesso'; end if;
  if p_colore is not null and p_colore !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Colore non valido'; end if;
  update calendario_outlook set acceso = case when crm then false else coalesce(p_acceso, acceso) end, colore = coalesce(p_colore, colore)
   where auth_id = auth.uid() and id = p_id;
end $$;

-- scollega: come nella 018, più i calendari
create or replace function crm_ms_scollega(p_auth uuid) returns void language plpgsql security definer as $$
declare s uuid;
begin
  perform crm_ms_solo_servizio();
  select segreto_id into s from collegamento_microsoft where auth_id = p_auth;
  if s is not null then delete from vault.secrets where id = s; end if;
  delete from evento_outlook where auth_id = p_auth;
  delete from outlook_task where auth_id = p_auth;
  delete from calendario_outlook where auth_id = p_auth;
  delete from collegamento_microsoft where auth_id = p_auth;
  delete from accesso_microsoft_in_corso where auth_id = p_auth;
end $$;

revoke execute on function crm_ms_calendari(uuid, jsonb), crm_ms_calendario_esito(uuid, text, text) from public, anon, authenticated;
grant execute on function crm_ms_calendari(uuid, jsonb), crm_ms_calendario_esito(uuid, text, text), crm_ms_salva_eventi(uuid, timestamptz, timestamptz, jsonb), crm_ms_scollega(uuid) to service_role;
revoke execute on function crm_outlook_calendario_imposta(text, boolean, text) from public, anon;
grant execute on function crm_outlook_calendario_imposta(text, boolean, text) to authenticated;
grant select, insert, update, delete on calendario_outlook to service_role;
