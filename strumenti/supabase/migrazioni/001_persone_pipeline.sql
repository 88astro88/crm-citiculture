-- 001 · Persone e pipeline (30/11/2026)
-- Base: SCHEMA.md §3.1–3.2, PASSAGGIO_PYTHON_SUPABASE.md §5.2 (ruolo degli stati) e §8 (utenti, visibilità).
-- Id interni bigint; i codici leggibili sono colonne a parte. Ogni riga ha creato_il, aggiornato_il, versione.

-- Funzione comune: a ogni modifica aggiorna aggiornato_il e versione (salvataggio ottimistico, SCHEMA.md principio 7).
create or replace function crm_tocca() returns trigger language plpgsql as $$
begin
  new.creato_il := old.creato_il;
  new.aggiornato_il := now();
  new.versione := old.versione + 1;
  return new;
end $$;

-- ---------- utenti ----------
create table utente (
  id                 bigint generated always as identity primary key,
  codice             text not null unique,                       -- U-PA, come nel browser
  nome               text not null check (btrim(nome) <> ''),
  sigla              text not null unique check (sigla ~ '^[A-Z]{2,3}$'),
  email              text unique,
  ruolo              text not null default 'utente' check (ruolo in ('superadmin', 'admin', 'utente')),
  attivo             boolean not null default true,              -- un utente non si cancella: si disattiva
  vede_non_assegnati boolean not null default false,
  fuso_orario        text not null default 'Europe/Rome',
  fascia_oraria      text check (fascia_oraria ~ '^\d{2}:\d{2}-\d{2}:\d{2}$'),
  auth_id            uuid unique,                                -- per il login vero (passo 4)
  creato_da          bigint references utente(id),
  creato_il          timestamptz not null default now(),
  aggiornato_il      timestamptz not null default now(),
  versione           integer not null default 1
);
create trigger utente_tocca before update on utente for each row execute function crm_tocca();

-- Visibilità (MODELLO_E_REGOLE.md §11.4): i responsabili di cui l'utente vede i deal.
create table utente_visibilita (
  utente_id      bigint not null references utente(id) on delete cascade,
  responsabile_id bigint not null references utente(id),
  primary key (utente_id, responsabile_id),
  check (utente_id <> responsabile_id)
);

-- ---------- pipeline ----------
create table pipeline_categoria (
  id            bigint generated always as identity primary key,
  nome          text not null unique check (btrim(nome) <> ''),
  ordine        integer not null default 0,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  versione      integer not null default 1
);
create trigger pipeline_categoria_tocca before update on pipeline_categoria for each row execute function crm_tocca();

create table pipeline (
  id            bigint generated always as identity primary key,
  nome          text not null unique check (btrim(nome) <> '' and position('|' in nome) = 0),
  categoria_id  bigint references pipeline_categoria(id),
  speciale      boolean not null default false,                  -- «Non assegnati»: una sola, senza categoria
  ordine        integer not null default 0,
  attiva        boolean not null default true,
  colore        text,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  versione      integer not null default 1,
  check (not speciale or categoria_id is null)
);
create unique index pipeline_una_speciale on pipeline (speciale) where speciale;
create trigger pipeline_tocca before update on pipeline for each row execute function crm_tocca();

create table pipeline_stato (
  id                bigint generated always as identity primary key,
  pipeline_id       bigint not null references pipeline(id) on delete cascade,
  nome              text not null check (btrim(nome) <> ''),
  ordine            integer not null,
  tipo              text not null check (tipo in ('aperto', 'vinto', 'perso')),
  ruolo             text check (ruolo in ('prospect', 'attivati', 'win', 'fail')),
  durata_max_giorni integer check (durata_max_giorni > 0),       -- nulla = spenta
  creato_il         timestamptz not null default now(),
  aggiornato_il     timestamptz not null default now(),
  versione          integer not null default 1,
  unique (pipeline_id, nome),
  unique (pipeline_id, id),                                      -- per il vincolo composto deal → (pipeline, stato)
  check (ruolo is null
         or (ruolo in ('prospect', 'attivati') and tipo = 'aperto')
         or (ruolo = 'win' and tipo = 'vinto')
         or (ruolo = 'fail' and tipo = 'perso')),
  check (tipo = 'aperto' or ruolo is not null),                  -- esattamente uno stato vinto e uno perso: quelli col ruolo
  check (durata_max_giorni is null or (tipo = 'aperto' and coalesce(ruolo, '') <> 'prospect'))
);
create unique index pipeline_stato_ruolo on pipeline_stato (pipeline_id, ruolo) where ruolo is not null;
create trigger pipeline_stato_tocca before update on pipeline_stato for each row execute function crm_tocca();

-- Forma della pipeline, controllata a fine transazione (così si possono riordinare gli stati):
-- 1° Prospect, 2° Attivati, poi gli altri aperti, infine win e fail; ruoli tutti presenti.
create or replace function crm_controlla_pipeline() returns trigger language plpgsql as $$
declare p bigint; r record; n int := 0; visto_chiuso boolean := false;
begin
  p := coalesce(new.pipeline_id, old.pipeline_id);
  if not exists (select 1 from pipeline where id = p) then return null; end if;
  for r in select * from pipeline_stato where pipeline_id = p order by ordine, id loop
    n := n + 1;
    if n = 1 and coalesce(r.ruolo, '') <> 'prospect' then raise exception 'Pipeline %: il primo stato deve essere il Prospect', p; end if;
    if n = 2 and coalesce(r.ruolo, '') <> 'attivati' then raise exception 'Pipeline %: il secondo stato deve essere «Attivati»', p; end if;
    if r.tipo <> 'aperto' then visto_chiuso := true;
    elsif visto_chiuso then raise exception 'Pipeline %: gli stati aperti devono venire prima di win e fail', p; end if;
  end loop;
  if (select count(*) from pipeline_stato where pipeline_id = p and ruolo is not null) <> 4 then
    raise exception 'Pipeline %: servono Prospect, Attivati, uno stato di win e uno di fail', p;
  end if;
  return null;
end $$;
create constraint trigger pipeline_stato_forma after insert or update or delete on pipeline_stato
  deferrable initially deferred for each row execute function crm_controlla_pipeline();
