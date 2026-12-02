-- 013 · Modello nuovo degli accessi: STRUTTURA (2/12/2026, voce 64 di LISTA_LAVORI_CRM.md, MODELLO_E_REGOLE.md §11.18)
-- Primo tempo (decisione di Paolo del 2/12): la tabella «utente» resta e fa da elenco delle PERSONE (il nome che compare sui deal,
-- senza login). Chi ENTRA nel CRM sta nella tabella nuova «utenza», con il suo profilo (preset + interruttori).
-- Le colonne di «utente» che riguardavano l'accesso (auth_id, ruolo, permessi…) restano FERME, non più usate dalle regole nuove:
-- si tolgono nel secondo tempo (voce 64, passo 8: «utente» → «persona», «utenza» → «utente»).
-- Questa migrazione crea solo tabelle e colonne: le regole arrivano con la 015, i dati con la 014.

-- ---------- utenza: chi entra nel CRM ----------
create table utenza (
  id               bigint generated always as identity primary key,
  persona_id       bigint not null unique references utente(id),     -- la sua persona (§11.18 punto 2.2)
  email            text unique,
  auth_id          uuid unique,                                       -- account di Supabase Auth
  attivo           boolean not null default true,                     -- disattivato: non entra più; si riattiva
  eliminato_il     timestamptz,                                       -- eliminato: come disattivato, ma non si riattiva
  superadmin       boolean not null default false,                    -- solo Paolo
  preset           text not null default 'utente' check (preset in ('superadmin', 'admin', 'referente', 'utente', 'freelance')),
  modificato       boolean not null default false,                    -- un interruttore è stato cambiato rispetto al preset
  -- interruttori (§11.18 punto 8). Livelli: nessuno | vede | modifica | gestisce
  a1_pipeline      text not null default 'nessuna'  check (a1_pipeline in ('nessuna', 'assegnate', 'tutte')),   -- assegnate: livello in pipeline_accesso
  a1_livello       text not null default 'vede'     check (a1_livello in ('vede', 'modifica', 'gestisce')),     -- livello su «tutte»
  a2_future        text not null default 'nessuno'  check (a2_future in ('nessuno', 'vede', 'modifica', 'gestisce')),
  a3_non_assegnati text not null default 'nessuno'  check (a3_non_assegnati in ('nessuno', 'vede', 'modifica', 'gestisce')),
  a4_crea_deal     text not null default 'visibili' check (a4_crea_deal in ('nessuna', 'non_assegnati', 'visibili', 'tutte')),
  a5_elimina_deal  boolean not null default false,
  b1_pipeline      text not null default 'nessuna'  check (b1_pipeline in ('nessuna', 'proprie', 'modifica', 'tutte')),
  b2_categorie     text not null default 'no'       check (b2_categorie in ('no', 'assegna', 'tutto')),
  c1_anag_vede     text not null default 'accesso'  check (c1_anag_vede in ('proprie', 'accesso', 'tutte')),
  c2_anag_modifica text not null default 'proprie'  check (c2_anag_modifica in ('proprie', 'accesso', 'tutte')),
  c3_anag_crea     boolean not null default true,
  c4_anag_elimina  text not null default 'no'       check (c4_anag_elimina in ('no', 'propri', 'tutti')),   -- 2/12 notte: «propri» = quelli creati da lui (Freelance)
  d2_registro      text not null default 'proprio'  check (d2_registro in ('nessuno', 'proprio', 'tutto')),
  d3_cestino_autori boolean not null default false,
  d4_cestino_ripristina boolean not null default false,
  creato_da        bigint references utente(id),
  creato_il        timestamptz not null default now(),
  aggiornato_il    timestamptz not null default now(),
  versione         integer not null default 1,
  check (not superadmin or preset = 'superadmin')
);
create unique index utenza_un_superadmin on utenza (superadmin) where superadmin;
create trigger utenza_tocca before update on utenza for each row execute function crm_tocca();

-- ---------- utenza ↔ persone: molti a molti (§11.18 punto 2) ----------
-- L'utenza agisce per le persone che gestisce e ne eredita ruoli ed eccezioni. La propria persona c'è sempre.
create table utenza_persona (
  utenza_id  bigint not null references utenza(id) on delete cascade,
  persona_id bigint not null references utente(id),
  dato_da    bigint references utente(id),
  dato_il    timestamptz not null default now(),
  primary key (utenza_id, persona_id)
);

-- ---------- pipeline assegnate, con livello e autore (§11.18 punto 9; prende il posto di utente_pipeline) ----------
create table pipeline_accesso (
  utenza_id   bigint not null references utenza(id) on delete cascade,
  pipeline_id bigint not null references pipeline(id) on delete cascade,
  livello     text not null check (livello in ('vede', 'modifica', 'gestisce')),
  dato_da     bigint references utente(id),
  dato_da_super boolean not null default false,       -- data dal superadmin: la riduce o la toglie solo lui
  dato_il     timestamptz not null default now(),
  primary key (utenza_id, pipeline_id)
);

-- ---------- ruolo nel team del deal (§11.18 punti 1 e 7) ----------
-- Il responsabile resta deal.responsabile_id. Nella tabella dei collaboratori di oggi si aggiunge il ruolo:
-- collaboratore (= Modifica) o a supporto (= Vede). Le righe di oggi sono tutte «a supporto» (decisione di Paolo).
alter table deal_collaboratore add column ruolo text not null default 'supporto' check (ruolo in ('collaboratore', 'supporto'));

-- ---------- parete dei ruoli (§11.18 punto 10): uguale per tutti, la cambia solo il superadmin ----------
create table ruolo_parete (
  ruolo    text not null check (ruolo in ('responsabile', 'collaboratore', 'supporto')),
  permesso text not null check (permesso in ('modifica_dati', 'cambia_stato', 'crea_azioni', 'elimina_azioni', 'elimina_deal', 'invita', 'vede_storico')),
  si       boolean not null,
  primary key (ruolo, permesso)
);
-- Valori di partenza: punto 7 di §11.18. Quelli ancora da decidere con Paolo (voce 64) partono come il CRM di oggi:
-- collaboratore elimina azioni = sì (oggi chi modifica le elimina); a supporto crea azioni = no; a supporto vede lo storico = sì.
insert into ruolo_parete (ruolo, permesso, si) values
  ('responsabile', 'modifica_dati', true), ('responsabile', 'cambia_stato', true), ('responsabile', 'crea_azioni', true),
  ('responsabile', 'elimina_azioni', true), ('responsabile', 'elimina_deal', true), ('responsabile', 'invita', true), ('responsabile', 'vede_storico', true),
  ('collaboratore', 'modifica_dati', true), ('collaboratore', 'cambia_stato', true), ('collaboratore', 'crea_azioni', true),
  ('collaboratore', 'elimina_azioni', true), ('collaboratore', 'elimina_deal', false), ('collaboratore', 'invita', false), ('collaboratore', 'vede_storico', true),
  ('supporto', 'modifica_dati', false), ('supporto', 'cambia_stato', false), ('supporto', 'crea_azioni', false),
  ('supporto', 'elimina_azioni', false), ('supporto', 'elimina_deal', false), ('supporto', 'invita', false), ('supporto', 'vede_storico', true);

-- ---------- eccezioni e veti (§11.18 punto 11) ----------
-- Un'eccezione: qualcuno dà a una persona un ruolo che supera il profilo dell'utenza che la gestisce. Non si blocca: si registra.
-- Il superadmin la vede, può metterci il veto (la modifica si annulla e torna com'era) e solo lui può sbloccarla.
create table eccezione (
  id           bigint generated always as identity primary key,
  quando       timestamptz not null default now(),
  autore_id    bigint references utente(id),          -- persona di chi ha dato il ruolo
  utenza_id    bigint references utenza(id),          -- utenza il cui profilo è superato
  persona_id   bigint not null references utente(id), -- persona che ha ricevuto il ruolo
  deal_id      bigint not null references deal(id),
  ruolo        text not null check (ruolo in ('responsabile', 'collaboratore', 'supporto')),
  prima        text,                                  -- ruolo di prima sullo stesso deal (null = nessuno; per il responsabile: id della persona di prima)
  livello_profilo text not null,                      -- quello che dava il profilo
  stato        text not null default 'aperta' check (stato in ('aperta', 'vista', 'veto', 'sbloccata')),
  veto_da      bigint references utente(id),
  veto_il      timestamptz
);
create index eccezione_aperte on eccezione (stato, quando desc);

-- ---------- messaggi nel programma (§11.18 punto 15: niente notifiche vere, messaggi e contatori) ----------
create table messaggio (
  id         bigint generated always as identity primary key,
  utenza_id  bigint not null references utenza(id) on delete cascade,
  quando     timestamptz not null default now(),
  testo      text not null,
  deal_id    bigint references deal(id),
  letto_il   timestamptz
);
create index messaggio_utenza on messaggio (utenza_id, letto_il);

-- ---------- preset: la posizione di partenza (§11.18 punto 8) ----------
-- Valori «da decidere» nella tabella di §11.18 (A5, D4, e C2/C4 del Freelance): partono come il CRM di oggi o al più prudente,
-- e restano interruttori che il superadmin cambia. Vedi la voce 64 per l'elenco.
create or replace function crm_applica_preset(z bigint, p text) returns void language plpgsql security definer as $$
begin
  update utenza set preset = p, modificato = false, superadmin = (p = 'superadmin'),
    a1_pipeline      = case p when 'superadmin' then 'tutte' when 'admin' then 'tutte' when 'referente' then 'assegnate' when 'freelance' then 'assegnate' else 'nessuna' end,
    a1_livello       = case p when 'superadmin' then 'gestisce' when 'admin' then 'modifica' else 'vede' end,
    a2_future        = case p when 'superadmin' then 'gestisce' when 'admin' then 'modifica' else 'nessuno' end,
    a3_non_assegnati = case p when 'superadmin' then 'gestisce' when 'admin' then 'modifica' else 'nessuno' end,
    a4_crea_deal     = case p when 'superadmin' then 'tutte' when 'admin' then 'tutte' else 'visibili' end,
    a5_elimina_deal  = true,                                                                      -- da decidere: oggi chi modifica un deal lo elimina (nel cestino)
    b1_pipeline      = case p when 'superadmin' then 'tutte' when 'admin' then 'modifica' when 'freelance' then 'proprie' else 'nessuna' end,
    b2_categorie     = case p when 'superadmin' then 'tutto' when 'admin' then 'assegna' else 'no' end,
    c1_anag_vede     = case p when 'utente' then 'accesso' when 'freelance' then 'accesso' else 'tutte' end,
    c2_anag_modifica = case p when 'utente' then 'proprie' when 'freelance' then 'accesso' else 'tutte' end,   -- 2/12 notte (Paolo): Freelance = «accesso»
    c3_anag_crea     = true,
    c4_anag_elimina  = case when p in ('superadmin', 'admin', 'referente') then 'tutti' when p = 'freelance' then 'propri' else 'no' end,   -- 2/12 notte
    d2_registro      = case p when 'superadmin' then 'tutto' else 'proprio' end,
    d3_cestino_autori = p in ('superadmin', 'admin'),
    d4_cestino_ripristina = true                                                                  -- da decidere: oggi chi modifica ripristina
  where id = z;
  if not found then raise exception 'Utenza % non trovata', z; end if;
end $$;
revoke execute on function crm_applica_preset(bigint, text) from public, anon, authenticated;

-- ---------- registro e protezione ----------
do $$
declare t text;
begin
  foreach t in array array['utenza', 'utenza_persona', 'pipeline_accesso', 'ruolo_parete', 'eccezione', 'messaggio'] loop
    execute format('alter table %I enable row level security', t);
    if t <> 'messaggio' then
      execute format('create trigger %I after insert or update or delete on %I for each row execute function crm_registra()', t || '_registro', t);
    end if;
    -- «Vedi come»: sola lettura anche sulle tabelle nuove (012)
    execute format('create trigger crm_vedi_come_sola_lettura before insert or update or delete on %I for each statement execute function crm_vedi_come_sola_lettura()', t);
  end loop;
end $$;
-- Senza regole nessuno legge né scrive dalla pagina: le regole arrivano con la 015.
