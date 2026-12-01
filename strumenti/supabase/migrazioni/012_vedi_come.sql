-- 012 · «Vedi come» in sola lettura (1/12/2026, decisione di Paolo)
-- Il superamministratore apre una scheda «Vedi come» un'altra persona: la pagina manda a ogni chiamata l'intestazione
-- x-crm-vedi-come: <codice della persona>. Il DATABASE applica allora le regole di quella persona a tutto quello che si legge
-- (deal, pipeline, aziende, contatti, azioni, registro): si vede esattamente quello che vede lei.
-- Sola lettura: con l'intestazione, ogni scrittura su ogni tabella viene rifiutata.
-- Solo il superamministratore può usarla: per chiunque altro l'intestazione fa fallire la chiamata.

-- chi è entrato davvero (l'account di Supabase Auth)
create or replace function crm_io_vero() returns bigint language sql stable security definer as $$
  select id from utente where auth_id = auth.uid() and attivo
$$;

-- la persona di «Vedi come», se la chiamata la chiede; null altrimenti
create or replace function crm_vedi_come() returns bigint language plpgsql stable security definer as $$
declare h text; v bigint;
begin
  h := nullif(current_setting('request.headers', true), '');
  if h is null then return null; end if;
  h := nullif(h::json ->> 'x-crm-vedi-come', '');
  if h is null then return null; end if;
  if not exists (select 1 from utente where id = crm_io_vero() and ruolo = 'superadmin') then
    raise exception 'VEDI COME: solo il superamministratore può vedere il CRM come un''altra persona';
  end if;
  select id into v from utente where codice = h and attivo;
  if v is null then raise exception 'VEDI COME: persona «%» non trovata o non attiva', h; end if;
  return v;
end $$;

-- chi usa il CRM per le regole: la persona di «Vedi come», se c'è; altrimenti chi è entrato
create or replace function crm_io() returns bigint language sql stable security definer as $$
  select coalesce(crm_vedi_come(), crm_io_vero())
$$;

-- Le regole che leggevano l'utente direttamente dall'account ora passano da crm_io().
-- Si riscrivono le funzioni esistenti cambiando solo «auth_id = auth.uid()» in «id = crm_io()» (controllato: una volta per funzione).
-- Restano sull'account vero, apposta: crm_io_vero, crm_collega_utente (abbina l'account), crm_registra (scrive chi ha fatto cosa).
do $$
declare f text; def text; n int;
begin
  foreach f in array array['crm_admin', 'crm_gest_pipeline', 'crm_modifica_deal_riga', 'crm_pipeline_concessa', 'crm_puo_creare_deal',
                           'crm_ruolo', 'crm_vede_anag', 'crm_vede_deal_riga', 'crm_vede_pipeline_riga'] loop
    select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname = current_schema() and p.proname = f;
    if def is null then raise exception 'manca la funzione %', f; end if;
    n := (length(def) - length(replace(def, 'auth_id = auth.uid()', ''))) / length('auth_id = auth.uid()');
    if n <> 1 then raise exception 'in % «auth_id = auth.uid()» compare % volte (atteso 1)', f, n; end if;
    execute replace(def, 'auth_id = auth.uid()', 'id = crm_io()');
  end loop;
end $$;

-- sola lettura: con l'intestazione nessuna tabella si scrive (una regola per tabella, per ogni istruzione)
create or replace function crm_vedi_come_sola_lettura() returns trigger language plpgsql security definer as $$
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione, non si salva nulla'; end if;
  return null;
end $$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() and tablename <> 'schema_migrazione' loop
    execute format('drop trigger if exists crm_vedi_come_sola_lettura on %I', t);
    execute format('create trigger crm_vedi_come_sola_lettura before insert or update or delete on %I for each statement execute function crm_vedi_come_sola_lettura()', t);
  end loop;
end $$;
