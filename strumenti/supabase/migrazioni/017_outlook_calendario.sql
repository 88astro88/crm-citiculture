-- 017 · Calendario Outlook nel CRM, primo passo: sola lettura (4/12/2026, voce 72, richiesta di Paolo)
-- «Senza modificare l'aspetto della vista calendario, colleghiamolo in modo che mostri anche gli eventi del mio calendario».
-- Ogni persona collega il PROPRIO calendario Microsoft 365 (app «CRM Citiculture», permessi delegati, INTEGRAZIONE_OUTLOOK.md).
-- Tre tabelle:
--   collegamento_microsoft      chi ha collegato Outlook; il refresh token NON sta qui ma cifrato nella cassaforte di Supabase (Vault),
--                               qui c'è solo il codice del segreto. La pagina vede solo il proprio collegamento (stato), mai il token.
--   accesso_microsoft_in_corso  il «biglietto» (state + PKCE) tra «Collega Outlook» e il ritorno da Microsoft; nessuno lo legge dalla pagina.
--   evento_outlook              copia degli eventi del calendario, per finestra di date; la vede SOLO il proprietario (auth.uid()).
-- Le scritture le fanno solo le funzioni ms-collega e ms-ritorno (chiave di servizio), attraverso le funzioni crm_ms_* qui sotto,
-- che rifiutano chiunque non sia il servizio (anche se uno schema di prova desse a tutti il diritto di eseguirle).
-- Gli eventi Outlook NON sono azioni del CRM: non hanno deal, non entrano nei conteggi, nei filtri, nel registro.

create table if not exists collegamento_microsoft (
  auth_id          uuid primary key,             -- account di accesso al CRM (auth.users) di chi ha collegato
  email_microsoft  text,                          -- l'account Microsoft collegato
  nome_microsoft   text,
  segreto_id       uuid,                          -- codice del refresh token nella cassaforte (vault.secrets)
  permessi         text,                          -- permessi concessi da Microsoft
  collegato_il     timestamptz not null default now(),
  sincronizzato_il timestamptz,                   -- ultimo giro riuscito
  tentato_il       timestamptz,                   -- ultimo giro tentato
  errore           text                           -- ultimo errore, in parole (vuoto se l'ultimo giro è andato)
);
alter table collegamento_microsoft enable row level security;
drop policy if exists collegamento_microsoft_mio on collegamento_microsoft;
create policy collegamento_microsoft_mio on collegamento_microsoft for select using (auth_id = auth.uid());

create table if not exists accesso_microsoft_in_corso (
  stato     text primary key,                     -- il parametro «state» mandato a Microsoft
  auth_id   uuid not null,
  verifica  text not null,                        -- PKCE: code_verifier
  ritorno   text not null,                        -- dove tornare dopo (indirizzo del CRM, controllato dalla funzione)
  creato_il timestamptz not null default now()
);
alter table accesso_microsoft_in_corso enable row level security;   -- nessuna regola: dalla pagina non si legge né si scrive

create table if not exists evento_outlook (
  auth_id         uuid not null,
  id              text not null,                  -- id Graph dell'evento (o dell'occorrenza di una serie)
  ical_uid        text,
  titolo          text,
  inizio          timestamptz not null,
  fine            timestamptz not null,
  tutto_il_giorno boolean not null default false,
  luogo           text,
  privato         boolean not null default false,
  mostra_come     text,                           -- free, tentative, busy, oof, workingElsewhere
  organizzatore   boolean,
  link_web        text,                           -- apre l'evento in Outlook sul web
  link_call       text,                           -- Teams o altro servizio
  serie           text,                           -- id della serie, se è un'occorrenza
  aggiornato_il   timestamptz not null default now(),
  primary key (auth_id, id)
);
create index if not exists evento_outlook_periodo on evento_outlook (auth_id, inizio);
alter table evento_outlook enable row level security;
drop policy if exists evento_outlook_mio on evento_outlook;
create policy evento_outlook_mio on evento_outlook for select using (auth_id = auth.uid());

-- «Vedi come»: sola lettura anche qui (stessa regola delle altre tabelle, migrazione 012)
do $$
declare t text;
begin
  foreach t in array array['collegamento_microsoft', 'accesso_microsoft_in_corso', 'evento_outlook'] loop
    execute format('drop trigger if exists crm_vedi_come_sola_lettura on %I', t);
    execute format('create trigger crm_vedi_come_sola_lettura before insert or update or delete on %I for each statement execute function crm_vedi_come_sola_lettura()', t);
  end loop;
end $$;

-- solo il servizio (le funzioni su Supabase con la chiave di servizio)
create or replace function crm_ms_solo_servizio() returns void language plpgsql stable as $$
begin
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role', '') <> 'service_role' then
    raise exception 'PERMESSO: riservato alle funzioni Microsoft del CRM';
  end if;
end $$;

-- il collegamento: salva o aggiorna il refresh token nella cassaforte
create or replace function crm_ms_salva_collegamento(p_auth uuid, p_email text, p_nome text, p_token text, p_permessi text)
returns void language plpgsql security definer as $$
declare s uuid; nome text := 'crm_ms_' || current_schema() || '_' || p_auth::text;
begin
  perform crm_ms_solo_servizio();
  select segreto_id into s from collegamento_microsoft where auth_id = p_auth;
  if s is not null and exists (select 1 from vault.secrets where id = s) then
    perform vault.update_secret(s, p_token);
  else
    delete from vault.secrets where name = nome;
    s := vault.create_secret(p_token, nome, 'Refresh token Microsoft del CRM (schema ' || current_schema() || ')');
  end if;
  insert into collegamento_microsoft (auth_id, email_microsoft, nome_microsoft, segreto_id, permessi, collegato_il, errore)
  values (p_auth, p_email, p_nome, s, p_permessi, now(), null)
  on conflict (auth_id) do update set
    email_microsoft = coalesce(excluded.email_microsoft, collegamento_microsoft.email_microsoft),
    nome_microsoft  = coalesce(excluded.nome_microsoft, collegamento_microsoft.nome_microsoft),
    segreto_id = excluded.segreto_id,
    permessi = coalesce(excluded.permessi, collegamento_microsoft.permessi),
    errore = null;
end $$;

-- il refresh token, in chiaro, solo per il servizio
create or replace function crm_ms_token(p_auth uuid) returns text language plpgsql security definer as $$
declare t text;
begin
  perform crm_ms_solo_servizio();
  select d.decrypted_secret into t from collegamento_microsoft c join vault.decrypted_secrets d on d.id = c.segreto_id where c.auth_id = p_auth;
  return t;
end $$;

-- esito di un giro di sincronizzazione (errore vuoto = riuscito)
create or replace function crm_ms_esito(p_auth uuid, p_errore text) returns void language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  update collegamento_microsoft set tentato_il = now(), errore = nullif(p_errore, ''),
    sincronizzato_il = case when coalesce(p_errore, '') = '' then now() else sincronizzato_il end
  where auth_id = p_auth;
end $$;

-- gli eventi di una finestra di date: si sostituiscono tutti (quelli spariti da Outlook spariscono anche qui).
-- Orari come li dà Graph con «Prefer: outlook.timezone="Europe/Rome"»: ora di Roma senza fuso, convertiti qui.
create or replace function crm_ms_salva_eventi(p_auth uuid, p_da timestamptz, p_a timestamptz, p_eventi jsonb)
returns integer language plpgsql security definer as $$
declare n integer;
begin
  perform crm_ms_solo_servizio();
  delete from evento_outlook where auth_id = p_auth and inizio < p_a and fine > p_da;
  insert into evento_outlook (auth_id, id, ical_uid, titolo, inizio, fine, tutto_il_giorno, luogo, privato, mostra_come, organizzatore, link_web, link_call, serie)
  select p_auth, e->>'id', e->>'ical_uid', e->>'titolo',
         ((e->>'inizio')::timestamp at time zone 'Europe/Rome'), ((e->>'fine')::timestamp at time zone 'Europe/Rome'),
         coalesce((e->>'tutto_il_giorno')::boolean, false), e->>'luogo', coalesce((e->>'privato')::boolean, false),
         e->>'mostra_come', (e->>'organizzatore')::boolean, e->>'link_web', e->>'link_call', e->>'serie'
  from jsonb_array_elements(coalesce(p_eventi, '[]'::jsonb)) e
  on conflict (auth_id, id) do update set ical_uid = excluded.ical_uid, titolo = excluded.titolo, inizio = excluded.inizio, fine = excluded.fine,
    tutto_il_giorno = excluded.tutto_il_giorno, luogo = excluded.luogo, privato = excluded.privato, mostra_come = excluded.mostra_come,
    organizzatore = excluded.organizzatore, link_web = excluded.link_web, link_call = excluded.link_call, serie = excluded.serie, aggiornato_il = now();
  get diagnostics n = row_count;
  return n;
end $$;

-- scollega: toglie token, collegamento ed eventi
create or replace function crm_ms_scollega(p_auth uuid) returns void language plpgsql security definer as $$
declare s uuid;
begin
  perform crm_ms_solo_servizio();
  select segreto_id into s from collegamento_microsoft where auth_id = p_auth;
  if s is not null then delete from vault.secrets where id = s; end if;
  delete from evento_outlook where auth_id = p_auth;
  delete from collegamento_microsoft where auth_id = p_auth;
  delete from accesso_microsoft_in_corso where auth_id = p_auth;
end $$;

-- per la pagina: lo stato del MIO collegamento e i MIEI eventi (in un solo valore, senza il limite di righe dell'API)
create or replace function crm_outlook_stato() returns jsonb language sql stable as $$
  select coalesce((select jsonb_build_object('collegato', true, 'email', email_microsoft, 'nome', nome_microsoft,
    'sincronizzato_il', sincronizzato_il, 'tentato_il', tentato_il, 'errore', errore)
    from collegamento_microsoft where auth_id = auth.uid()), jsonb_build_object('collegato', false));
$$;

create or replace function crm_outlook_eventi(p_da date, p_a date) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titolo', titolo,
    'inizio', to_char(inizio at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'), 'fine', to_char(fine at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
    'tutto', tutto_il_giorno, 'luogo', luogo, 'privato', privato, 'come', mostra_come, 'web', link_web, 'call', link_call) order by inizio), '[]'::jsonb)
  from evento_outlook
  where auth_id = auth.uid() and inizio < (p_a + 1)::timestamp at time zone 'Europe/Rome' and fine > p_da::timestamp at time zone 'Europe/Rome';
$$;

revoke execute on function crm_ms_salva_collegamento(uuid, text, text, text, text), crm_ms_token(uuid), crm_ms_esito(uuid, text),
  crm_ms_salva_eventi(uuid, timestamptz, timestamptz, jsonb), crm_ms_scollega(uuid) from public, anon, authenticated;
grant execute on function crm_ms_salva_collegamento(uuid, text, text, text, text), crm_ms_token(uuid), crm_ms_esito(uuid, text),
  crm_ms_salva_eventi(uuid, timestamptz, timestamptz, jsonb), crm_ms_scollega(uuid) to service_role;
grant select, insert, update, delete on collegamento_microsoft, accesso_microsoft_in_corso, evento_outlook to service_role;
do $$ begin execute format('grant usage on schema %I to service_role', current_schema()); end $$;
