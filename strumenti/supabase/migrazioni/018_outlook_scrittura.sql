-- 018 · Calendario Outlook, secondo passo: il CRM scrive in Outlook (7/12/2026, voce 72, decisioni di Paolo del 7/12)
-- 1. «Nuovo evento»: dal CRM si crea un evento semplice nel calendario Outlook principale (non è un'azione).
-- 2. «Salva come azione»: un evento Outlook visto nel CRM diventa un'azione (task se futura, completata se passata);
--    azione.outlook_evento ricorda da quale evento è nata, così il riquadro tratteggiato non compare due volte.
-- 3. Calendario «CRM Citiculture» nell'Outlook di ogni persona collegata: le sue task (assegnate a lei) e quelle dei suoi deal
--    assegnate ad altri; le completate degli ultimi 30 giorni restano, con «✓». Senza promemoria, «libero» (non occupa il tempo).
--    Il CRM comanda: se l'evento cambia in Outlook, il CRM lo rimette com'era al giro successivo.
-- Le scritture le fanno solo le funzioni Microsoft (chiave di servizio), come nella 017.

alter table azione add column if not exists outlook_evento text;   -- id Graph dell'evento Outlook da cui è nata l'azione («Salva come azione»)

alter table evento_outlook add column if not exists partecipanti jsonb;   -- indirizzi email degli invitati (per proporre contatti e deal)
alter table collegamento_microsoft add column if not exists calendario_crm text;   -- id Graph del calendario «CRM Citiculture»

-- un evento del calendario «CRM Citiculture» per ogni azione mandata a quella persona
create table if not exists outlook_task (
  auth_id   uuid not null,
  azione_id bigint not null,                     -- niente riferimento: se l'azione sparisce, il giro successivo toglie l'evento
  evento_id text not null,                       -- id Graph dell'evento
  firma     text not null,                       -- riassunto di ciò che si è scritto: se cambia, l'evento si riscrive
  scritto_il timestamptz not null default now(),
  primary key (auth_id, azione_id)
);
alter table outlook_task enable row level security;   -- nessuna regola: dalla pagina non si legge né si scrive
drop trigger if exists crm_vedi_come_sola_lettura on outlook_task;
create trigger crm_vedi_come_sola_lettura before insert or update or delete on outlook_task for each statement execute function crm_vedi_come_sola_lettura();

-- gli eventi: come nella 017, più gli invitati
create or replace function crm_ms_salva_eventi(p_auth uuid, p_da timestamptz, p_a timestamptz, p_eventi jsonb)
returns integer language plpgsql security definer as $$
declare n integer;
begin
  perform crm_ms_solo_servizio();
  delete from evento_outlook where auth_id = p_auth and inizio < p_a and fine > p_da;
  insert into evento_outlook (auth_id, id, ical_uid, titolo, inizio, fine, tutto_il_giorno, luogo, privato, mostra_come, organizzatore, link_web, link_call, serie, partecipanti)
  select p_auth, e->>'id', e->>'ical_uid', e->>'titolo',
         ((e->>'inizio')::timestamp at time zone 'Europe/Rome'), ((e->>'fine')::timestamp at time zone 'Europe/Rome'),
         coalesce((e->>'tutto_il_giorno')::boolean, false), e->>'luogo', coalesce((e->>'privato')::boolean, false),
         e->>'mostra_come', (e->>'organizzatore')::boolean, e->>'link_web', e->>'link_call', e->>'serie', e->'partecipanti'
  from jsonb_array_elements(coalesce(p_eventi, '[]'::jsonb)) e
  on conflict (auth_id, id) do update set ical_uid = excluded.ical_uid, titolo = excluded.titolo, inizio = excluded.inizio, fine = excluded.fine,
    tutto_il_giorno = excluded.tutto_il_giorno, luogo = excluded.luogo, privato = excluded.privato, mostra_come = excluded.mostra_come,
    organizzatore = excluded.organizzatore, link_web = excluded.link_web, link_call = excluded.link_call, serie = excluded.serie,
    partecipanti = excluded.partecipanti, aggiornato_il = now();
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function crm_outlook_eventi(p_da date, p_a date) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titolo', titolo,
    'inizio', to_char(inizio at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'), 'fine', to_char(fine at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
    'tutto', tutto_il_giorno, 'luogo', luogo, 'privato', privato, 'come', mostra_come, 'web', link_web, 'call', link_call,
    'part', coalesce(partecipanti, '[]'::jsonb)) order by inizio), '[]'::jsonb)
  from evento_outlook
  where auth_id = auth.uid() and inizio < (p_a + 1)::timestamp at time zone 'Europe/Rome' and fine > p_da::timestamp at time zone 'Europe/Rome';
$$;

-- un evento appena creato dal CRM: entra subito nella copia, senza aspettare il giro di sincronizzazione
create or replace function crm_ms_aggiungi_evento(p_auth uuid, p_e jsonb) returns void language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  insert into evento_outlook (auth_id, id, ical_uid, titolo, inizio, fine, tutto_il_giorno, luogo, privato, mostra_come, organizzatore, link_web, link_call, serie, partecipanti)
  values (p_auth, p_e->>'id', p_e->>'ical_uid', p_e->>'titolo', ((p_e->>'inizio')::timestamp at time zone 'Europe/Rome'), ((p_e->>'fine')::timestamp at time zone 'Europe/Rome'),
    coalesce((p_e->>'tutto_il_giorno')::boolean, false), p_e->>'luogo', false, p_e->>'mostra_come', true, p_e->>'link_web', null, null, '[]'::jsonb)
  on conflict (auth_id, id) do nothing;
end $$;

-- chi ha collegato Outlook (per aggiornare i calendari CRM di tutti dopo una modifica)
create or replace function crm_ms_collegati() returns setof uuid language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  return query select auth_id from collegamento_microsoft where segreto_id is not null;
end $$;

-- le azioni da mettere nel calendario «CRM Citiculture» di una persona
--   sue: assegnate a lei; del team: sui deal di cui è responsabile, assegnate ad altri (o a nessuno)
--   da fare: dagli ultimi 90 giorni in avanti; completate: degli ultimi 30 giorni; mai Revisioni né ricevute;
--   non quelle nate da un evento del suo Outlook («Salva come azione»): l'evento c'è già.
create or replace function crm_ms_task(p_auth uuid) returns jsonb language plpgsql security definer as $$
declare io bigint; r jsonb;
begin
  perform crm_ms_solo_servizio();
  select persona_id into io from utenza where auth_id = p_auth and attivo and eliminato_il is null;
  if io is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'codice', a.codice, 'tipo', t.nome, 'dir', a.direzione, 'oggetto', a.oggetto, 'testo', left(coalesce(a.descrizione, ''), 600),
      'deal', d.titolo, 'deal_codice', d.codice,
      'inizio', to_char(a.quando at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI:SS'), 'solo_data', a.solo_data or to_char(a.quando at time zone 'Europe/Rome', 'HH24:MI') = '00:00',
      'durata', coalesce(a.durata_min, 30), 'fatta', a.stato = 'completata', 'mia', a.assegnata_a = io,
      'assegnata', (select u.sigla from utente u where u.id = a.assegnata_a)) order by a.quando), '[]'::jsonb)
  into r
  from azione a join deal d on d.id = a.deal_id join azione_tipo t on t.codice = a.tipo
  where not a.eliminata and a.tipo <> 'forz' and a.direzione is distinct from 'entrata' and d.eliminato_il is null
    and (a.assegnata_a = io or (d.responsabile_id = io and a.assegnata_a is distinct from io))
    and not (a.outlook_evento is not null and a.autore = io)
    and ((a.stato = 'da_fare' and a.quando >= now() - interval '90 days') or (a.stato = 'completata' and a.quando >= now() - interval '30 days'))
    and a.quando < now() + interval '400 days';
  return r;
end $$;

create or replace function crm_ms_task_scritti(p_auth uuid) returns jsonb language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  return (select coalesce(jsonb_agg(jsonb_build_object('azione', azione_id, 'evento', evento_id, 'firma', firma, 'il', scritto_il)), '[]'::jsonb) from outlook_task where auth_id = p_auth);
end $$;

create or replace function crm_ms_task_segna(p_auth uuid, p_azione bigint, p_evento text, p_firma text) returns void language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  if p_evento is null then delete from outlook_task where auth_id = p_auth and azione_id = p_azione; return; end if;
  insert into outlook_task (auth_id, azione_id, evento_id, firma, scritto_il) values (p_auth, p_azione, p_evento, p_firma, now())
  on conflict (auth_id, azione_id) do update set evento_id = excluded.evento_id, firma = excluded.firma, scritto_il = now();
end $$;

create or replace function crm_ms_calendario(p_auth uuid, p_id text) returns void language plpgsql security definer as $$
begin
  perform crm_ms_solo_servizio();
  update collegamento_microsoft set calendario_crm = p_id where auth_id = p_auth;
  if p_id is null then delete from outlook_task where auth_id = p_auth; end if;   -- calendario sparito: si riparte da zero
end $$;

-- scollega: come nella 017, più il calendario CRM
create or replace function crm_ms_scollega(p_auth uuid) returns void language plpgsql security definer as $$
declare s uuid;
begin
  perform crm_ms_solo_servizio();
  select segreto_id into s from collegamento_microsoft where auth_id = p_auth;
  if s is not null then delete from vault.secrets where id = s; end if;
  delete from evento_outlook where auth_id = p_auth;
  delete from outlook_task where auth_id = p_auth;
  delete from collegamento_microsoft where auth_id = p_auth;
  delete from accesso_microsoft_in_corso where auth_id = p_auth;
end $$;

revoke execute on function crm_ms_aggiungi_evento(uuid, jsonb), crm_ms_collegati(), crm_ms_task(uuid), crm_ms_task_scritti(uuid),
  crm_ms_task_segna(uuid, bigint, text, text), crm_ms_calendario(uuid, text) from public, anon, authenticated;
grant execute on function crm_ms_aggiungi_evento(uuid, jsonb), crm_ms_collegati(), crm_ms_task(uuid), crm_ms_task_scritti(uuid),
  crm_ms_task_segna(uuid, bigint, text, text), crm_ms_calendario(uuid, text), crm_ms_salva_eventi(uuid, timestamptz, timestamptz, jsonb), crm_ms_scollega(uuid) to service_role;
grant select, insert, update, delete on outlook_task to service_role;
