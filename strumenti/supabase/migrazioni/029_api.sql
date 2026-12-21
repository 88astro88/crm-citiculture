-- 029 · API e MCP del CRM (21/12/2026, voce 81; decisioni di Paolo del 21/12).
-- Chiavi personali per la funzione dei server «crm-api» (API a operazioni fisse e server MCP per Claude e altri assistenti).
--   - D7 «API e MCP» è un interruttore dell'utenza (spento di partenza; il superamministratore ce l'ha sempre). Lo dà solo il superamministratore.
--   - D8 «Importa da Excel»: interruttore dell'utenza, spento di partenza (l'importazione arriva dopo; Paolo: «gestione anche di import»).
--   - Le chiavi le crea e le revoca SOLO il superamministratore, per sé o per un'altra persona (Paolo: «faccio io le chiavi di Caterina»);
--     al massimo 5 attive per utenza. La chiave lavora a nome della persona a cui è intestata, solo se questa ha D7.
--   - Della chiave il database tiene solo l'impronta (sha256) e i primi caratteri: la chiave intera si vede una volta sola, quando si crea.
--   - crm-api, con la chiave, chiama crm_api_accesso (solo dai server): controlla chiave, utenza e tetto giornaliero e restituisce l'account.
--     Poi lavora come quell'account (ruolo authenticated): valgono le stesse regole riga per riga e lo stesso crm_salva della pagina,
--     e il registro firma ogni scrittura a suo nome.
--   - Tetto: 2000 chiamate al giorno per chiave (ora di Roma).
-- Creazione e revoca delle chiavi vanno nel registro (tabella «api_chiave»).

alter table utenza add column if not exists d7_api boolean not null default false;
alter table utenza add column if not exists d8_importa boolean not null default false;

create table if not exists api_chiave (
  id              bigint generated always as identity primary key,
  utenza_id       bigint not null references utenza(id) on delete cascade,
  nome            text not null check (length(btrim(nome)) between 1 and 60),
  impronta        text not null unique,
  inizio          text not null,
  creata_il       timestamptz not null default now(),
  usata_il        timestamptz,
  revocata_il     timestamptz,
  giorno          date,
  chiamate_giorno integer not null default 0,
  chiamate_totali bigint not null default 0
);
create index if not exists api_chiave_utenza on api_chiave (utenza_id);
alter table api_chiave enable row level security;   -- nessuna regola: si passa solo dalle funzioni
revoke all on api_chiave from anon, authenticated;

-- chi è entrato gestisce le chiavi? solo il superamministratore (non in «Vedi come»)
create or replace function crm_api_permesso() returns boolean language sql stable security definer as $$
  select crm_vedi_come() is null and crm_super()
$$;

-- una chiave nuova per un'utenza: restituisce la chiave intera, una volta sola
create or replace function crm_api_chiave_nuova(p_nome text, p_utenza bigint) returns jsonb language plpgsql security definer as $$
declare z utenza; k text; nid bigint;
begin
  if not crm_api_permesso() then raise exception 'PERMESSO: le chiavi API le crea solo il superamministratore'; end if;
  if coalesce(btrim(p_nome), '') = '' then raise exception 'Dai un nome alla chiave (per esempio «Claude» o «Script»)'; end if;
  select * into z from utenza where id = p_utenza and attivo and eliminato_il is null;
  if z.id is null then raise exception 'Utenza non trovata o non attiva'; end if;
  if (select count(*) from api_chiave where utenza_id = z.id and revocata_il is null) >= 5 then raise exception 'Questa persona ha già 5 chiavi attive: revocane una'; end if;
  k := 'crm_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into api_chiave (utenza_id, nome, impronta, inizio) values (z.id, btrim(p_nome), encode(sha256(convert_to(k, 'UTF8')), 'hex'), left(k, 10))
  returning id into nid;
  insert into registro (utente_id, tabella, record_id, operazione, valore_dopo) values (crm_io_vero(), 'api_chiave', nid::text, 'crea',
    btrim(p_nome) || ' (' || left(k, 10) || '…) per ' || coalesce((select nome from utente where id = z.persona_id), '?'));
  return jsonb_build_object('id', nid, 'chiave', k, 'inizio', left(k, 10), 'nome', btrim(p_nome), 'persona', (select nome from utente where id = z.persona_id), 'd7', z.superadmin or z.d7_api);
end $$;

-- tutte le chiavi (solo il superamministratore; mai l'impronta) e le utenze a cui intestarle
create or replace function crm_api_chiavi() returns jsonb language sql stable security definer as $$
  select case when not crm_api_permesso() then jsonb_build_object('chiavi', '[]'::jsonb, 'utenze', '[]'::jsonb) else jsonb_build_object(
    'chiavi', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'inizio', c.inizio, 'creata_il', c.creata_il, 'usata_il', c.usata_il,
           'revocata_il', c.revocata_il, 'oggi', case when c.giorno = (now() at time zone 'Europe/Rome')::date then c.chiamate_giorno else 0 end,
           'totali', c.chiamate_totali, 'persona', u.nome, 'utenza', z.id, 'd7', z.superadmin or z.d7_api) order by c.revocata_il is not null, c.creata_il desc), '[]')
      from api_chiave c join utenza z on z.id = c.utenza_id join utente u on u.id = z.persona_id),
    'utenze', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'persona', u.nome, 'd7', z.superadmin or z.d7_api, 'mia', z.id = crm_utenza_vera()) order by u.nome), '[]')
      from utenza z join utente u on u.id = z.persona_id where z.attivo and z.eliminato_il is null)) end
$$;

create or replace function crm_api_chiave_revoca(p_id bigint) returns jsonb language plpgsql security definer as $$
declare c api_chiave;
begin
  if not crm_api_permesso() then raise exception 'PERMESSO: le chiavi API le revoca solo il superamministratore'; end if;
  select * into c from api_chiave where id = p_id;
  if c.id is null then raise exception 'Chiave non trovata'; end if;
  if c.revocata_il is null then
    update api_chiave set revocata_il = now() where id = p_id;
    insert into registro (utente_id, tabella, record_id, operazione, valore_prima) values (crm_io_vero(), 'api_chiave', p_id::text, 'elimina', c.nome || ' (' || c.inizio || '…)');
  end if;
  return crm_api_chiavi();
end $$;

-- solo dai server (crm-api, con il collegamento diretto al database): la chiave è buona? conta la chiamata; restituisce l'account
create or replace function crm_api_accesso(p_chiave text) returns jsonb language plpgsql security definer as $$
declare c api_chiave; z utenza; oggi date := (now() at time zone 'Europe/Rome')::date; tetto constant int := 2000;
begin
  select * into c from api_chiave where impronta = encode(sha256(convert_to(coalesce(p_chiave, ''), 'UTF8')), 'hex');
  if c.id is null or c.revocata_il is not null then return jsonb_build_object('errore', 'chiave non valida o revocata'); end if;
  select * into z from utenza where id = c.utenza_id;
  if z.id is null or not z.attivo or z.eliminato_il is not null or z.auth_id is null then return jsonb_build_object('errore', 'utenza non attiva'); end if;
  if not (z.superadmin or z.d7_api) then return jsonb_build_object('errore', 'API e MCP non concessi a questa utenza (D7)'); end if;
  if c.giorno = oggi and c.chiamate_giorno >= tetto then return jsonb_build_object('errore', 'tetto giornaliero raggiunto (' || tetto || ' chiamate): riprova domani'); end if;
  update api_chiave set usata_il = now(), chiamate_totali = chiamate_totali + 1,
         chiamate_giorno = case when giorno = oggi then chiamate_giorno + 1 else 1 end, giorno = oggi where id = c.id;
  return jsonb_build_object('auth', z.auth_id, 'persona', z.persona_id, 'utenza', z.id, 'chiave', c.id);
end $$;

revoke execute on function crm_api_permesso(), crm_api_chiave_nuova(text, bigint), crm_api_chiavi(), crm_api_chiave_revoca(bigint), crm_api_accesso(text) from public, anon;
grant execute on function crm_api_permesso(), crm_api_chiave_nuova(text, bigint), crm_api_chiavi(), crm_api_chiave_revoca(bigint) to authenticated;
revoke execute on function crm_api_accesso(text) from authenticated;
