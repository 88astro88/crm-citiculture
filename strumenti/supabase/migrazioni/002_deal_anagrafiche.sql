-- 002 · Deal, aziende, contatti (30/11/2026)
-- Base: SCHEMA.md §3.3–3.4, PASSAGGIO_PYTHON_SUPABASE.md §5.1–5.3, CAMPI_CONTATTI_AZIENDE.md.
-- Eliminazione «morbida»: eliminato_il / eliminato_da / eliminato_motivo (il cestino è una lettura di queste colonne).

-- ---------- aziende e contatti ----------
create table azienda (
  id                bigint generated always as identity primary key,
  codice            text not null unique,                        -- AZ-000001
  nome              text not null check (btrim(nome) <> ''),
  nome_normalizzato text generated always as (lower(btrim(regexp_replace(nome, '\s+', ' ', 'g')))) stored,
  tipo              text check (tipo in ('Cliente', 'Prospect', 'Fornitore', 'Partner', 'Istituzione')),
  settore           text,
  dimensione        text check (dimensione in ('Micro', 'Piccola', 'Media', 'Grande')),
  fatturato         text,
  origine           text,
  responsabile_id   bigint references utente(id),
  descrizione       text,
  note              text,
  etichetta         text,
  lotto             date,
  affidabilita      text,
  fonte             text,
  fonte_il          date,
  idm               text,                                        -- id Mokapen, se c'è
  eliminato_il      timestamptz,
  eliminato_da      bigint references utente(id),
  eliminato_motivo  text,
  creato_il         timestamptz not null default now(),
  aggiornato_il     timestamptz not null default now(),
  versione          integer not null default 1
);
create index azienda_nome_norm on azienda (nome_normalizzato);
create trigger azienda_tocca before update on azienda for each row execute function crm_tocca();

create table contatto (
  id                   bigint generated always as identity primary key,
  codice               text not null unique,                     -- CT-000001
  nome                 text not null default '',
  cognome              text not null default '',
  saluto               text,
  data_nascita         date,
  lingue               text,
  origine              text,
  responsabile_id      bigint references utente(id),
  descrizione          text,
  note                 text,
  etichetta            text,
  priorita_dato        text check (priorita_dato in ('A', 'B', 'C')),
  affidabilita         text,
  fonte                text,
  fonte_il             date,
  da_cercare           boolean not null default false,
  non_reinviare        boolean not null default false,
  non_reinviare_motivo text,
  idm                  text,
  eliminato_il         timestamptz,
  eliminato_da         bigint references utente(id),
  eliminato_motivo     text,
  creato_il            timestamptz not null default now(),
  aggiornato_il        timestamptz not null default now(),
  versione             integer not null default 1,
  check (btrim(nome || cognome) <> '')
);
create index contatto_nome on contatto (lower(cognome), lower(nome));
create trigger contatto_tocca before update on contatto for each row execute function crm_tocca();

create table azienda_contatto (
  azienda_id  bigint not null references azienda(id) on delete cascade,
  contatto_id bigint not null references contatto(id) on delete cascade,
  ruolo       text,                                              -- il ruolo sta sul legame
  principale  boolean not null default false,
  attivo      boolean not null default true,                     -- «lavora ancora qui»
  dal         date,
  al          date,
  primary key (azienda_id, contatto_id)
);
create unique index azienda_contatto_principale on azienda_contatto (contatto_id) where principale;

create table recapito (
  id                  bigint generated always as identity primary key,
  azienda_id          bigint references azienda(id) on delete cascade,
  contatto_id         bigint references contatto(id) on delete cascade,
  tipo                text not null check (tipo in ('email', 'email_gen', 'cell', 'tel', 'centr', 'sito', 'linkedin', 'sales', 'cerca', 'facebook', 'instagram', 'x', 'altro')),
  valore              text not null check (btrim(valore) <> ''),
  valore_normalizzato text,
  principale          boolean not null default false,
  note                text,
  creato_il           timestamptz not null default now(),
  check ((azienda_id is null) <> (contatto_id is null))
);
create unique index recapito_principale_az on recapito (azienda_id, tipo) where principale and azienda_id is not null;
create unique index recapito_principale_ct on recapito (contatto_id, tipo) where principale and contatto_id is not null;

create table indirizzo (
  id          bigint generated always as identity primary key,
  azienda_id  bigint references azienda(id) on delete cascade,
  contatto_id bigint references contatto(id) on delete cascade,
  tipo        text,                                              -- sede legale, operativa…
  via         text,
  cap         text,
  citta       text,
  provincia   text,
  regione     text,
  paese       text,
  check ((azienda_id is null) <> (contatto_id is null))
);

-- Tre voti da 1 a 5; il totale (prodotto) si calcola, non si salva (decisione del 24/11).
create table valutazione (
  id              bigint generated always as identity primary key,
  azienda_id      bigint unique references azienda(id) on delete cascade,
  contatto_id     bigint unique references contatto(id) on delete cascade,
  pertinenza      smallint check (pertinenza between 1 and 5),
  potenziale      smallint check (potenziale between 1 and 5),
  raggiungibilita smallint check (raggiungibilita between 1 and 5),
  valutato_da     bigint references utente(id),
  valutato_il     timestamptz,
  check ((azienda_id is null) <> (contatto_id is null))
);

create table rapporto_social (
  utente_id       bigint not null references utente(id),
  contatto_id     bigint not null references contatto(id) on delete cascade,
  canale          text not null default 'linkedin',
  grado           smallint check (grado between 1 and 3),
  richiesta_stato text check (richiesta_stato in ('da_inviare', 'attesa', 'accettata', 'rifiutata')),
  richiesta_il    date,
  primary key (utente_id, contatto_id, canale)
);

create table consenso (
  contatto_id bigint not null references contatto(id) on delete cascade,
  tipo        text not null,                                     -- Privacy, Marketing, Newsletter, Terzi (nomi provvisori)
  si_no       boolean not null,
  data        date,
  primary key (contatto_id, tipo)
);

-- ---------- deal ----------
create table deal (
  id                      bigint generated always as identity primary key,
  codice                  text not null unique,                  -- DL-052780 (importati) o DL- sopra il massimo (nuovi)
  idm                     text unique,                           -- id Mokapen
  titolo                  text not null check (btrim(titolo) <> ''),
  pipeline_id             bigint not null references pipeline(id),
  stato_id                bigint not null,
  stato_dal               timestamptz not null default now(),
  responsabile_id         bigint references utente(id),
  origine                 text,
  descrizione             text,
  scadenza                date,                                  -- facoltativa (ex «Data fine»)
  obiettivo_eur           numeric(12, 2) check (obiettivo_eur >= 0),
  standby                 boolean not null default false,
  standby_motivo          text check (char_length(standby_motivo) <= 300),
  standby_il              timestamptz,
  standby_da              bigint references utente(id),
  chiusura_motivo         text check (char_length(chiusura_motivo) <= 300),
  chiusura_importo        numeric(12, 2) check (chiusura_importo >= 0),
  chiusa_il               timestamptz,
  stato_prima_chiusura_id bigint references pipeline_stato(id),
  chiusura_azione_id      bigint,                                -- azione che ha generato il fail (vincolo in 003)
  copia_di_deal_id        bigint references deal(id),
  posizione               integer,                               -- ordine a mano nella colonna
  creato_da               bigint references utente(id),
  eliminato_il            timestamptz,
  eliminato_da            bigint references utente(id),
  eliminato_motivo        text,
  creato_il               timestamptz not null default now(),
  aggiornato_il           timestamptz not null default now(),
  versione                integer not null default 1,
  foreign key (pipeline_id, stato_id) references pipeline_stato (pipeline_id, id),
  check (not standby or btrim(coalesce(standby_motivo, '')) <> ''),
  check (copia_di_deal_id is null or copia_di_deal_id <> id)
);
create index deal_pipeline_stato on deal (pipeline_id, stato_id) where eliminato_il is null;
create index deal_responsabile on deal (responsabile_id);
create trigger deal_tocca before update on deal for each row execute function crm_tocca();

-- Coerenza con il tipo dello stato (PASSAGGIO §5.3, punti 2 e 3):
-- chiuso → motivo (vinto: anche importo, anche 0); aperto → niente chiusura; standby solo sugli aperti.
-- I deal chiusi importati da Mokapen (idm presente) non hanno il motivo: il controllo vale da quando cambia l'esito
-- (spostare un deal chiuso in un'altra pipeline, nello stato dello stesso tipo, non lo chiede).
create or replace function crm_controlla_deal() returns trigger language plpgsql as $$
declare t text; t0 text;
begin
  select tipo into t from pipeline_stato where id = new.stato_id;
  if tg_op = 'UPDATE' then select tipo into t0 from pipeline_stato where id = old.stato_id; end if;
  if t = 'aperto' then
    if new.chiusura_motivo is not null or new.chiusura_importo is not null or new.chiusa_il is not null then
      raise exception 'Deal %: un deal aperto non ha dati di chiusura', new.codice;
    end if;
  else
    if new.standby then raise exception 'Deal %: lo standby vale solo per i deal aperti', new.codice; end if;
    if t = 'perso' and new.chiusura_importo is not null then raise exception 'Deal %: l''importo vale solo per i vinti', new.codice; end if;
    if (tg_op = 'UPDATE' and t is distinct from t0) or (tg_op = 'INSERT' and new.idm is null) then
      if btrim(coalesce(new.chiusura_motivo, '')) = '' then raise exception 'Deal %: per chiudere serve il motivo', new.codice; end if;
      if t = 'vinto' and new.chiusura_importo is null then raise exception 'Deal %: per il vinto serve la cifra (anche 0)', new.codice; end if;
    end if;
  end if;
  return new;
end $$;
create trigger deal_controlla before insert or update on deal for each row execute function crm_controlla_deal();

create table deal_collaboratore (
  deal_id   bigint not null references deal(id) on delete cascade,
  utente_id bigint not null references utente(id),
  primary key (deal_id, utente_id)
);

create table deal_azienda (
  deal_id    bigint not null references deal(id) on delete cascade,
  azienda_id bigint not null references azienda(id),
  ordine     smallint not null default 0,
  primary key (deal_id, azienda_id)
);
create index deal_azienda_az on deal_azienda (azienda_id);

create table deal_contatto (
  deal_id     bigint not null references deal(id) on delete cascade,
  contatto_id bigint not null references contatto(id),
  principale  boolean not null default false,
  ordine      smallint not null default 0,
  primary key (deal_id, contatto_id)
);
create index deal_contatto_ct on deal_contatto (contatto_id);

-- Etichette di Mokapen (voce 36 della lista lavori): servono alle prossime importazioni, poi si tolgono.
create table deal_etichetta (
  deal_id bigint not null references deal(id) on delete cascade,
  nome    text not null,
  primary key (deal_id, nome)
);

-- Aziende candidate per pipeline (sostituisce «Serbatoio» ed «Esclusi»).
create table azienda_progetto (
  azienda_id  bigint not null references azienda(id) on delete cascade,
  pipeline_id bigint not null references pipeline(id) on delete cascade,
  stato       text not null check (stato in ('candidata', 'lavorata', 'scartata', 'esclusa')),
  motivo      text,
  primary key (azienda_id, pipeline_id)
);
