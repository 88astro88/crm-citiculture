-- 004 · Registro, importazioni, impostazioni, protezione (30/11/2026)
-- Base: PASSAGGIO_PYTHON_SUPABASE.md §9 (registro), SCHEMA.md §3.1 e §3.7.

-- ---------- registro di chi ha fatto cosa ----------
-- Solo in aggiunta. Lo scrive il database a ogni modifica, non la pagina.
-- Chi scrive si dichiara con:  set local crm.utente_id = '<id>'  (con la chiave condivisa è «in buona fede»).
-- Le importazioni lo spengono con:  set local crm.registro = 'no'  (restano in import_lotto).
create table registro (
  id           bigint generated always as identity primary key,
  quando       timestamptz not null default now(),
  utente_id    bigint references utente(id),
  tabella      text not null,
  record_id    text not null,
  operazione   text not null check (operazione in ('crea', 'modifica', 'elimina')),
  campo        text,
  valore_prima text,
  valore_dopo  text
);
create index registro_record on registro (tabella, record_id, quando);
create index registro_utente on registro (utente_id, quando);

create or replace function crm_registro_immutabile() returns trigger language plpgsql as $$
begin raise exception 'Il registro non si modifica e non si cancella'; end $$;
create trigger registro_immutabile before update or delete on registro for each row execute function crm_registro_immutabile();

create or replace function crm_registra() returns trigger language plpgsql as $$
declare o jsonb; n jsonb; k text; rid text; u bigint;
begin
  if coalesce(current_setting('crm.registro', true), '') = 'no' then return null; end if;
  u := nullif(current_setting('crm.utente_id', true), '')::bigint;
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  rid := coalesce(n ->> 'id', o ->> 'id', coalesce(n, o)::text);   -- tabelle di collegamento: la riga intera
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

do $$
declare t text;
begin
  foreach t in array array['utente', 'utente_visibilita', 'pipeline_categoria', 'pipeline', 'pipeline_stato',
                           'azienda', 'contatto', 'azienda_contatto', 'recapito', 'indirizzo', 'valutazione',
                           'rapporto_social', 'consenso', 'deal', 'deal_collaboratore', 'deal_azienda',
                           'deal_contatto', 'deal_etichetta', 'azienda_progetto',
                           'azione', 'azione_contatto', 'azione_azienda', 'azione_collegamento'] loop
    execute format('create trigger %I after insert or update or delete on %I for each row execute function crm_registra()', t || '_registro', t);
  end loop;
end $$;

-- ---------- importazioni ----------
create table import_lotto (
  id               bigint generated always as identity primary key,
  fonte            text not null,                               -- es. «crm_dati.js + esportazione browser»
  file             text,
  eseguito_il      timestamptz not null default now(),
  eseguito_da      bigint references utente(id),
  righe_lette      integer,
  righe_nuove      integer,
  righe_aggiornate integer,
  righe_scartate   integer,
  note             text
);

-- Riconoscere un record già visto (id del browser o di Mokapen) e aggiornarlo invece di duplicarlo.
create table import_mappa (
  fonte       text not null,                                    -- browser, mokapen…
  tabella     text not null,
  id_esterno  text not null,
  record_id   bigint not null,
  lotto_id    bigint references import_lotto(id),
  primary key (fonte, tabella, id_esterno)
);

-- ---------- impostazioni per utente (più avanti; all'inizio restano nel browser) ----------
create table impostazione_utente (
  utente_id bigint not null references utente(id) on delete cascade,
  chiave    text not null,
  valore    jsonb,
  primary key (utente_id, chiave)
);

create table vista_salvata (
  id          bigint generated always as identity primary key,
  utente_id   bigint not null references utente(id) on delete cascade,
  area        text not null check (area in ('deal', 'azioni', 'contatti', 'aziende')),
  nome        text not null,
  definizione jsonb not null,
  creato_il   timestamptz not null default now(),
  unique (utente_id, area, nome)
);

-- ---------- protezione ----------
-- Supabase espone lo schema public via API a chi ha la chiave pubblica. Con RLS attivo e nessuna regola
-- nessuno legge o scrive da lì; il collegamento diretto (proprietario del database) resta libero.
-- Le regole si scrivono al passo 4, quando si decide come il programma parla col database.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
