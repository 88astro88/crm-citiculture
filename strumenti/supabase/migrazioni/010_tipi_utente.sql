-- 010 · Tipo di utente e permessi personalizzabili (30/11/2026, notte, decisioni di Paolo)
-- Tipi: superadmin, admin, referente, utente, freelance, oppure personalizzato. Il tipo compila i permessi; i permessi si cambiano
-- a mano (e il tipo diventa «personalizzato»). Il «ruolo» (superadmin | admin | utente) resta solo come conseguenza del tipo:
-- le regole guardano i PERMESSI; il ruolo serve solo a riconoscere il superamministratore, che vede e fa tutto.
-- I ruoli nella trattativa (responsabile, a supporto) sono un'altra cosa e restano sui deal.
--
-- Permessi (colonne di utente):
--   deal_visibilita, pipeline_visibilita, pipeline_gestione, anagrafiche_visibilita, crea_deal   (dalla 009)
--   utenti_gestione       nessuna | lettura | completa      (Impostazioni › Utenti)
--   registro_visibilita   tutto | proprio                   (proprio = le sue azioni e quelle di altri sulle sue cose)
--   da_sistemare          vede e usa l'area «Da sistemare»
--   cestino_autori        nel cestino vede chi ha eliminato

alter table utente rename column profilo to tipo_utente;
alter table utente
  add column utenti_gestione     text    not null default 'nessuna' check (utenti_gestione in ('nessuna', 'lettura', 'completa')),
  add column registro_visibilita text    not null default 'proprio' check (registro_visibilita in ('tutto', 'proprio')),
  add column da_sistemare        boolean not null default false,
  add column cestino_autori      boolean not null default false;
alter table utente add constraint utente_tipo_valido check (tipo_utente in ('superadmin', 'admin', 'referente', 'utente', 'freelance', 'personalizzato'));

-- Gli utenti di prima: il superamministratore resta tale; gli altri tengono ESATTAMENTE i permessi che avevano
-- (Utente di prima: pipeline tutte) e risultano «personalizzato» finché Paolo non sceglie il loro tipo.
update utente set tipo_utente = 'superadmin', utenti_gestione = 'completa', registro_visibilita = 'tutto', da_sistemare = true, cestino_autori = true,
                  deal_visibilita = 'tutti', pipeline_visibilita = 'tutte', pipeline_gestione = 'tutte', anagrafiche_visibilita = 'tutte', crea_deal = true
 where ruolo = 'superadmin';
update utente set utenti_gestione = 'lettura', cestino_autori = true where ruolo = 'admin';
update utente set tipo_utente = 'personalizzato' where ruolo <> 'superadmin' and tipo_utente = 'utente';

-- «Admin» nel senso dei permessi: chi può almeno leggere gli utenti
create or replace function crm_admin() returns boolean language sql stable security definer as $$
  select coalesce((select ruolo = 'superadmin' or utenti_gestione <> 'nessuna' from utente where auth_id = auth.uid() and attivo), false)
$$;

-- Il registro PROPRIO: le azioni di chi chiede, e quelle degli altri sulle sue cose (i deal di cui è responsabile, collaboratore o
-- creatore, e le loro azioni). Chi le ha fatte: se è il superamministratore non si dice chi (solo «dal superamministratore»).
-- Le ultime 6000 righe, dalla più recente. Il registro intero lo legge solo il superamministratore (regola della 004/005).
create or replace function crm_registro_mio()
returns table (id bigint, quando timestamptz, utente_id bigint, da_super boolean, tabella text, record_id text, operazione text, campo text, valore_prima text, valore_dopo text)
language plpgsql stable security definer as $$
declare io bigint := crm_io();
begin
  if io is null then return; end if;
  return query
  with miei as (
    select d.id from deal d where d.responsabile_id = io or d.creato_da = io
       or exists (select 1 from deal_collaboratore c where c.deal_id = d.id and c.utente_id = io)
  )
  select r.id, r.quando,
         case when s.ruolo = 'superadmin' and r.utente_id <> io then null else r.utente_id end,
         coalesce(s.ruolo = 'superadmin' and r.utente_id <> io, false),
         r.tabella, r.record_id, r.operazione, r.campo, r.valore_prima, r.valore_dopo
  from registro r left join utente s on s.id = r.utente_id
  where r.utente_id = io
     or (r.tabella = 'deal' and r.record_id ~ '^\d+$' and r.record_id::bigint in (select m.id from miei m))
     or (r.tabella = 'azione' and r.record_id ~ '^\d+$' and exists (select 1 from azione a where a.id = r.record_id::bigint and a.deal_id in (select m.id from miei m)))
     or (r.tabella in ('deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta') and r.record_id like '{%'
         and ((r.record_id::jsonb ->> 'deal_id')::bigint in (select m.id from miei m)))
  order by r.id desc
  limit 6000;
end $$;
revoke execute on function crm_registro_mio() from public, anon;
grant execute on function crm_registro_mio() to authenticated;
