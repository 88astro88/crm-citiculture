-- 029 · API e MCP del CRM (21/12/2026, voce 81; Paolo: «prepara il lavoro ma non pubblicare niente»).
-- Chiavi personali per la funzione dei server «crm-api» (API a operazioni fisse e server MCP per Claude e altri assistenti).
--   - D7 «API e MCP» è un interruttore dell'utenza (spento di partenza; il superamministratore ce l'ha sempre). Lo dà solo il superamministratore.
--   - Ognuno crea e revoca le proprie chiavi (al massimo 5 attive); il superamministratore le vede e le revoca tutte.
--   - Della chiave il database tiene solo l'impronta (sha256) e i primi caratteri: la chiave intera si vede una volta sola, quando si crea.
--   - crm-api, con la chiave, chiama crm_api_accesso (solo dai server): controlla chiave, utenza e tetto giornaliero e restituisce l'account.
--     Poi lavora come quell'account (ruolo authenticated): valgono le stesse regole riga per riga e lo stesso crm_salva della pagina,
--     e il registro firma ogni scrittura a suo nome.
--   - Tetto: 2000 chiamate al giorno per chiave (ora di Roma).
-- Creazione e revoca delle chiavi vanno nel registro (tabella «api_chiave»).

alter table utenza add column if not exists d7_api boolean not null default false;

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

-- chi è entrato può avere chiavi? (non in «Vedi come»)
create or replace function crm_api_permesso() returns boolean language sql stable security definer as $$
  select crm_vedi_come() is null and coalesce((select superadmin or d7_api from utenza where id = crm_utenza_vera() and attivo and eliminato_il is null), false)
$$;

-- una chiave nuova: restituisce la chiave intera, una volta sola
create or replace function crm_api_chiave_nuova(p_nome text) returns jsonb language plpgsql security definer as $$
declare z bigint := crm_utenza_vera(); k text; nid bigint;
begin
  if not crm_api_permesso() then raise exception 'PERMESSO: non hai le chiavi API (D7)'; end if;
  if coalesce(btrim(p_nome), '') = '' then raise exception 'Dai un nome alla chiave (per esempio «Claude» o «Script»)'; end if;
  if (select count(*) from api_chiave where utenza_id = z and revocata_il is null) >= 5 then raise exception 'Hai già 5 chiavi attive: revocane una'; end if;
  k := 'crm_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into api_chiave (utenza_id, nome, impronta, inizio) values (z, btrim(p_nome), encode(sha256(convert_to(k, 'UTF8')), 'hex'), left(k, 10))
  returning id into nid;
  insert into registro (utente_id, tabella, record_id, operazione, valore_dopo) values (crm_io_vero(), 'api_chiave', nid::text, 'crea', btrim(p_nome) || ' (' || left(k, 10) || '…)');
  return jsonb_build_object('id', nid, 'chiave', k, 'inizio', left(k, 10), 'nome', btrim(p_nome));
end $$;

-- le proprie chiavi (il superamministratore: tutte, con la persona); mai l'impronta
create or replace function crm_api_chiavi() returns jsonb language sql stable security definer as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'inizio', c.inizio, 'creata_il', c.creata_il, 'usata_il', c.usata_il,
           'revocata_il', c.revocata_il, 'oggi', case when c.giorno = (now() at time zone 'Europe/Rome')::date then c.chiamate_giorno else 0 end,
           'totali', c.chiamate_totali, 'persona', u.nome, 'mia', z.id = crm_utenza_vera()) order by c.revocata_il is not null, c.creata_il desc), '[]')
  from api_chiave c join utenza z on z.id = c.utenza_id join utente u on u.id = z.persona_id
  where crm_vedi_come() is null and (z.id = crm_utenza_vera() or crm_super())
$$;

create or replace function crm_api_chiave_revoca(p_id bigint) returns jsonb language plpgsql security definer as $$
declare c api_chiave;
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  select * into c from api_chiave where id = p_id;
  if c.id is null or not (c.utenza_id = crm_utenza_vera() or crm_super()) then raise exception 'PERMESSO: chiave non trovata'; end if;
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

revoke execute on function crm_api_permesso(), crm_api_chiave_nuova(text), crm_api_chiavi(), crm_api_chiave_revoca(bigint), crm_api_accesso(text) from public, anon;
grant execute on function crm_api_permesso(), crm_api_chiave_nuova(text), crm_api_chiavi(), crm_api_chiave_revoca(bigint) to authenticated;
revoke execute on function crm_api_accesso(text) from authenticated;
