-- 003 · Azioni (30/11/2026)
-- Base: PASSAGGIO_PYTHON_SUPABASE.md §5.2–5.3, MODELLO_E_REGOLE.md §7–§8.
-- Stato salvato: solo da_fare / completata. In ritardo, programmata, gestita, manca follow-up, attende risposta, esito: calcolati.

create table azione_tipo (
  codice             text primary key,                            -- li_gen … forz (TIPI in azioni.js)
  gruppo             text not null,
  nome               text not null,
  natura             text not null check (natura in ('invito', 'messaggio', 'comunicazione', 'incontro', 'nota', 'sistema')),
  comunicazione      boolean not null default false,              -- solo le comunicazioni hanno una direzione
  ha_oggetto         boolean not null default false,
  ha_modalita        boolean not null default false,
  testo_obbligatorio boolean not null default false,
  sistema            boolean not null default false,              -- non selezionabile dall'interfaccia
  ordine             integer not null,
  attivo             boolean not null default true
);
insert into azione_tipo (codice, gruppo, nome, natura, comunicazione, ha_oggetto, ha_modalita, testo_obbligatorio, sistema, ordine) values
  ('li_gen',  'LinkedIn',     'Richiesta di collegamento generica',       'invito',        true,  false, false, false, false, 1),
  ('li_per',  'LinkedIn',     'Richiesta di collegamento personalizzata', 'invito',        true,  false, false, false, false, 2),
  ('li_inm',  'LinkedIn',     'Messaggio InMail',                         'messaggio',     true,  false, false, false, false, 3),
  ('li_dm',   'LinkedIn',     'Messaggio diretto',                        'messaggio',     true,  false, false, false, false, 4),
  ('fb_rc',   'Facebook',     'Richiesta di collegamento',                'invito',        true,  false, false, false, false, 5),
  ('fb_dm',   'Facebook',     'Messaggio diretto',                        'messaggio',     true,  false, false, false, false, 6),
  ('ig_rc',   'Instagram',    'Richiesta di collegamento',                'invito',        true,  false, false, false, false, 7),
  ('ig_dm',   'Instagram',    'Messaggio diretto',                        'messaggio',     true,  false, false, false, false, 8),
  ('email',   'Altri canali', 'Email',                                    'messaggio',     true,  true,  false, false, false, 9),
  ('tel',     'Altri canali', 'Telefonata',                               'comunicazione', true,  false, false, false, false, 10),
  ('sms',     'Altri canali', 'SMS / WhatsApp',                           'messaggio',     true,  false, false, false, false, 11),
  ('meeting', 'Incontri',     'Meeting',                                  'incontro',      false, false, true,  false, false, 12),
  ('evento',  'Incontri',     'Evento',                                   'incontro',      false, false, false, false, false, 13),
  ('nota',    'Note',         'Nota',                                     'nota',          false, false, false, true,  false, 14),
  ('forz',    'Sistema',      'Revisione',                                'sistema',       false, false, false, true,  true,  15);

create table azione (
  id                  bigint generated always as identity primary key,
  codice              text not null unique,                       -- AC-000001
  tipo                text not null references azione_tipo(codice),
  direzione           text check (direzione in ('uscita', 'entrata')),
  quando              timestamptz not null,                       -- data e ora assolute
  solo_data           boolean not null default false,             -- nel browser: ora 00:00
  deal_id             bigint not null references deal(id),        -- un'azione sta sempre su un deal
  assegnata_a         bigint references utente(id),
  autore              bigint references utente(id),
  oggetto             text,
  modalita            text,                                       -- In presenza / Da remoto (meeting)
  descrizione         text,
  durata_min          integer check (durata_min > 0),
  stato               text not null default 'da_fare' check (stato in ('da_fare', 'completata')),
  completata_il       timestamptz,
  prevista_il         timestamptz,                                -- la data di prima, se completata in un altro giorno
  n_riprogrammazioni  integer not null default 0,
  retroattiva         boolean not null default false,
  registrata_retro_il timestamptz,
  data_presunta       boolean not null default false,             -- importata senza data: data di creazione del deal
  derivazione         text check (derivazione in ('risposta', 'fail', 'nota_fail', 'accettata', 'rifiutata')),
  origine             text not null default 'manuale' check (origine in ('manuale', 'importata', 'sistema')),
  attesa_max_giorni   integer check (attesa_max_giorni > 0),      -- nulla = spenta (nel browser 999)
  revisione_casistica text,                                       -- solo Revisioni: fz.k
  revisione_da        text,
  revisione_a         text,
  eliminata           boolean not null default false,
  eliminata_il        timestamptz,
  eliminata_da        bigint references utente(id),
  eliminata_motivo    text,
  creato_il           timestamptz not null default now(),
  aggiornato_il       timestamptz not null default now(),
  versione            integer not null default 1,
  check (direzione is distinct from 'entrata' or stato = 'completata'),   -- una ricevuta è sempre completata
  check ((tipo = 'forz') = (origine = 'sistema')),
  check (tipo <> 'forz' or revisione_casistica is not null),
  check (not eliminata or eliminata_il is not null)
);
create index azione_deal_quando on azione (deal_id, quando);
create index azione_assegnata on azione (assegnata_a, stato, quando);
create trigger azione_tocca before update on azione for each row execute function crm_tocca();

alter table deal add constraint deal_chiusura_azione_fk foreign key (chiusura_azione_id) references azione(id);

-- Regole che il CHECK non può esprimere (PASSAGGIO §5.3, punti 5 e 6):
-- direzione solo per le comunicazioni; completate e ricevute mai nel futuro; la Revisione non si modifica né si elimina.
create or replace function crm_controlla_azione() returns trigger language plpgsql as $$
declare com boolean;
begin
  if tg_op in ('UPDATE', 'DELETE') and old.tipo = 'forz' and coalesce(current_setting('crm.sistema', true), '') <> 'si' then
    raise exception 'Una Revisione non si modifica e non si elimina';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  select comunicazione into com from azione_tipo where codice = new.tipo;
  if new.direzione is not null and not com then raise exception 'Azione %: solo le comunicazioni hanno una direzione', new.codice; end if;
  if (tg_op = 'INSERT' or new.quando is distinct from old.quando or new.stato is distinct from old.stato)
     and new.stato = 'completata' and new.quando > now() + interval '5 minutes' then
    raise exception 'Azione %: un''azione completata (o ricevuta) non può avere una data futura', new.codice;
  end if;
  return new;
end $$;
create trigger azione_controlla before insert or update or delete on azione for each row execute function crm_controlla_azione();

create table azione_contatto (
  azione_id   bigint not null references azione(id) on delete cascade,
  contatto_id bigint not null references contatto(id),
  primary key (azione_id, contatto_id)
);
create index azione_contatto_ct on azione_contatto (contatto_id);

create table azione_azienda (
  azione_id  bigint not null references azione(id) on delete cascade,
  azienda_id bigint not null references azienda(id),
  primary key (azione_id, azienda_id)
);

-- Il campo «lega» del browser: questa azione gestisce quella precedente.
create table azione_collegamento (
  azione_id          bigint not null references azione(id) on delete cascade,
  gestisce_azione_id bigint not null references azione(id) on delete cascade,
  primary key (azione_id, gestisce_azione_id),
  check (azione_id <> gestisce_azione_id)
);
create index azione_collegamento_gestita on azione_collegamento (gestisce_azione_id);

create or replace function crm_controlla_collegamento() returns trigger language plpgsql as $$
begin
  if (select deal_id from azione where id = new.azione_id) is distinct from (select deal_id from azione where id = new.gestisce_azione_id) then
    raise exception 'Un collegamento deve stare su un solo deal';
  end if;
  return new;
end $$;
create trigger azione_collegamento_controlla before insert or update on azione_collegamento for each row execute function crm_controlla_collegamento();
