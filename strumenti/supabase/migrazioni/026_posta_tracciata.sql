-- 026 · La posta di Outlook entra nel CRM (21/12/2026, voce 76 punto 6, decisioni di Paolo del 21/12).
-- Il CRM legge la posta in arrivo e la posta inviata di chi ha collegato Outlook (all'apertura e alle 8, 12, 15, 17, 20):
--   - si collega DA SOLA al deal la mail della stessa conversazione di una mail del deal, oppure con lo stesso oggetto (senza RE, I, FWD…)
--     e almeno un interlocutore in comune, quando il deal è uno solo e chi la legge può crearvi azioni;
--   - finisce in «Da collegare» (consigliate) la mail che tocca un deal per oggetto, per email di un contatto o per dominio dell'azienda;
--   - il resto («Altre», in entrata e in uscita) non si salva: la pagina lo legge da Outlook quando lo si apre.
-- Una mail collegata è un'azione Email del deal (azione.posta con ms = codice del messaggio in Outlook), con il testo.
-- Scollegata (l'azione eliminata) torna in «Da collegare»; «Scarta» la manda nel cestino del CRM, da cui si ripristina.
-- Outlook non si tocca mai: il CRM legge e basta.
-- Indirizzi o domini «non tracciati»: ognuno ha il suo elenco (il superadmin li vede tutti); valgono dal momento in cui si aggiungono.
-- Dominio delle aziende: azienda.domini (si scrive nella scheda), più quelli delle email dell'azienda e dei suoi contatti e del sito;
-- i domini generici (gmail.com, libero.it, PEC…) non valgono.

alter table azienda add column if not exists domini text[] not null default '{}';
alter table collegamento_microsoft add column if not exists posta_letta_il timestamptz;

create table if not exists posta (
  id             bigint generated always as identity primary key,
  persona_id     bigint not null references utente(id),          -- di chi è la casella
  ms_id          text not null,                                   -- codice del messaggio in Outlook
  conv           text,                                            -- conversationId
  id_int         text,                                            -- internetMessageId
  direzione      text not null check (direzione in ('entrata', 'uscita')),
  da             jsonb not null default '{}',                     -- {email, nome}
  a              jsonb not null default '[]',
  cc             jsonb not null default '[]',
  oggetto        text,
  quando         timestamptz not null,
  anteprima      text,
  testo          text,
  stato          text not null default 'da_collegare' check (stato in ('da_collegare', 'collegata', 'scartata')),
  scollegata     boolean not null default false,                  -- tornata in «Da collegare» perché scollegata a mano
  deal_proposti  jsonb not null default '[]',                     -- [{deal: id, motivo: conversazione|oggetto|contatto|dominio}]
  deal_id        bigint references deal(id) on delete set null,
  azione_id      bigint references azione(id) on delete set null,
  scartata_il    timestamptz,
  creato_il      timestamptz not null default now(),
  unique (persona_id, ms_id)
);
create index if not exists posta_stato on posta (persona_id, stato);
alter table posta enable row level security;   -- nessuna regola: si passa solo dalle funzioni

create table if not exists posta_esclusa (
  id          bigint generated always as identity primary key,
  persona_id  bigint not null references utente(id),
  valore      text not null,                                     -- indirizzo (con @) o dominio
  tipo        text not null check (tipo in ('indirizzo', 'dominio')),
  creato_il   timestamptz not null default now(),
  unique (persona_id, valore)
);
alter table posta_esclusa enable row level security;

-- oggetto senza i prefissi di risposta e inoltro (Re, R, RE[2], I, Fw, Fwd, Inoltro, Rif, AW, WG, SV, TR, Antw, RV, Enc…) e senza spazi doppi
create or replace function crm_oggetto_norm(s text) returns text language plpgsql immutable as $$
declare t text := lower(btrim(coalesce(s, ''))); prima text;
begin
  loop
    prima := t;
    t := regexp_replace(t, '^(re|r|ri|rif|fw|fwd|i|inoltro|inoltra|aw|wg|sv|vs|tr|antw|rv|enc|odp|fs|res)\s*(\[\d+\]|\(\d+\))?\s*[:：]\s*', '');
    t := btrim(t);
    exit when t = prima;
  end loop;
  return regexp_replace(t, '\s+', ' ', 'g');
end $$;

create or replace function crm_dominio_generico(d text) returns boolean language sql immutable as $$
  select coalesce(d, '') = '' or lower(d) = any (array['gmail.com', 'googlemail.com', 'libero.it', 'hotmail.com', 'hotmail.it', 'outlook.com', 'outlook.it',
    'live.com', 'live.it', 'msn.com', 'yahoo.com', 'yahoo.it', 'ymail.com', 'icloud.com', 'me.com', 'virgilio.it', 'tiscali.it', 'alice.it', 'tin.it',
    'fastwebnet.it', 'aruba.it', 'email.it', 'inwind.it', 'iol.it', 'gmx.com', 'gmx.it', 'gmx.de', 'protonmail.com', 'proton.me', 'pec.it', 'legalmail.it',
    'postecert.it', 'arubapec.it', 'pec.aruba.it', 'cert.legalmail.it', 'mail.com', 'aol.com', 'web.de', 'orange.fr', 'free.fr', 'wanadoo.fr'])
    or lower(d) ~ '(^|\.)pec\.' or lower(d) ~ '(^|\.)legalmail\.' or lower(d) ~ '(^|\.)cert\.'
$$;
create or replace function crm_dominio(x text) returns text language sql immutable as $$
  select nullif(regexp_replace(lower(btrim(coalesce(
    case when x like '%@%' then split_part(x, '@', 2) else regexp_replace(regexp_replace(x, '^[a-z]+://', '', 'i'), '[/?#:].*$', '') end, ''))), '^www\.', ''), '')
$$;

-- domini dell'azienda: quelli scritti nella scheda, poi quelli delle email e del sito dell'azienda e delle email dei suoi contatti (non generici)
create or replace function crm_azienda_domini(az bigint) returns text[] language sql stable security definer as $$
  select coalesce(array_agg(distinct d) filter (where d is not null and not crm_dominio_generico(d)), '{}') from (
    select lower(btrim(x)) d from azienda a, unnest(a.domini) x where a.id = az
    union all select crm_dominio(r.valore) from recapito r where r.azienda_id = az and r.tipo in ('email', 'email_gen', 'sito')
    union all select crm_dominio(r.valore) from recapito r join azienda_contatto l on l.contatto_id = r.contatto_id
      where l.azienda_id = az and r.tipo in ('email', 'email_gen')
  ) q
$$;

-- indirizzi delle persone esterne di un'azione Email: quelli della mail (azione.posta) e le email dei contatti dell'azione
create or replace function crm_azione_indirizzi(aid bigint) returns text[] language sql stable security definer as $$
  select coalesce(array_agg(distinct lower(btrim(x))) filter (where x like '%@%'), '{}') from (
    select p.posta ->> 'da' x from azione p where p.id = aid and jsonb_typeof(p.posta -> 'da') = 'string'
    union all select p.posta -> 'da' ->> 'email' from azione p where p.id = aid and jsonb_typeof(p.posta -> 'da') = 'object'
    union all select e ->> 'email' from azione p, jsonb_array_elements(case when jsonb_typeof(p.posta -> 'a') = 'array' then p.posta -> 'a' else '[]' end) e where p.id = aid
    union all select e ->> 'email' from azione p, jsonb_array_elements(case when jsonb_typeof(p.posta -> 'cc') = 'array' then p.posta -> 'cc' else '[]' end) e where p.id = aid
    union all select r.valore from azione_contatto c join recapito r on r.contatto_id = c.contatto_id and r.tipo in ('email', 'email_gen') where c.azione_id = aid
  ) q
$$;

-- gli indirizzi esterni di un messaggio (tolti il mio, quelli dei colleghi e quelli del mio dominio, se non generico)
create or replace function crm_posta_esterni(m jsonb, mio text) returns text[] language sql stable security definer as $$
  with tutti as (
    select lower(btrim(m -> 'da' ->> 'email')) x
    union all select lower(btrim(e ->> 'email')) from jsonb_array_elements(coalesce(m -> 'a', '[]')) e
    union all select lower(btrim(e ->> 'email')) from jsonb_array_elements(coalesce(m -> 'cc', '[]')) e
  )
  select coalesce(array_agg(distinct x), '{}') from tutti
  where x like '%@%' and x is distinct from lower(mio)
    and not exists (select 1 from utente u where lower(u.email) = x)
    and not exists (select 1 from collegamento_microsoft c where lower(c.email_microsoft) = x)
    and (crm_dominio_generico(crm_dominio(mio)) or crm_dominio(x) is distinct from crm_dominio(mio))
$$;

create or replace function crm_posta_esclusa(io bigint, x text) returns boolean language sql stable security definer as $$
  select exists (select 1 from posta_esclusa e where e.persona_id = io and (e.valore = lower(x) or e.valore = crm_dominio(x)))
$$;

-- crea l'azione Email di una mail collegata (dalla lettura della posta) e la lega alla mail del deal a cui risponde
create or replace function crm_posta_crea_azione(io bigint, m jsonb, did bigint, est text[]) returns bigint language plpgsql security definer as $$
declare aid bigint; g bigint; dir text := m ->> 'dir'; q timestamptz := (m ->> 'quando')::timestamptz; norm text := crm_oggetto_norm(m ->> 'oggetto');
begin
  insert into azione (codice, tipo, direzione, quando, solo_data, deal_id, assegnata_a, autore, oggetto, descrizione, stato, completata_il, origine, posta)
  values ('AC-' || lpad(nextval('crm_seq_azione')::text, 6, '0'), 'email', dir, q, false, did, io, io, nullif(left(coalesce(m ->> 'oggetto', ''), 255), ''),
          nullif(left(coalesce(nullif(m ->> 'testo', ''), m ->> 'anteprima', ''), 20000), ''), 'completata', now(), 'manuale',
          jsonb_build_object('modo', 'letta', 'ms', m ->> 'ms', 'conv', coalesce(m ->> 'conv', ''), 'idInt', coalesce(m ->> 'idInt', ''),
                             'da', coalesce(m -> 'da', '{}'), 'a', coalesce(m -> 'a', '[]'), 'cc', coalesce(m -> 'cc', '[]')))
  returning id into aid;
  insert into azione_contatto (azione_id, contatto_id)
    select distinct aid, r.contatto_id from recapito r join contatto c on c.id = r.contatto_id and c.eliminato_il is null
    where r.tipo in ('email', 'email_gen') and lower(btrim(r.valore)) = any (est) on conflict do nothing;
  insert into azione_azienda (azione_id, azienda_id) select aid, x.azienda_id from deal_azienda x where x.deal_id = did on conflict do nothing;
  -- la mail a cui risponde (stessa conversazione o stesso oggetto), ancora senza seguito
  select a.id into g from azione a
   where a.deal_id = did and a.id <> aid and not a.eliminata and a.tipo = 'email' and a.stato = 'completata' and a.quando <= q
     and a.direzione = case when dir = 'entrata' then 'uscita' else 'entrata' end
     and ((coalesce(m ->> 'conv', '') <> '' and a.posta ->> 'conv' = m ->> 'conv') or (norm <> '' and crm_oggetto_norm(a.oggetto) = norm))
     and not exists (select 1 from azione_collegamento c join azione x on x.id = c.azione_id and not x.eliminata where c.gestisce_azione_id = a.id)
   order by a.quando desc limit 1;
  if g is not null then
    insert into azione_collegamento (azione_id, gestisce_azione_id) values (aid, g) on conflict do nothing;
    if dir = 'entrata' then update azione set derivazione = 'risposta' where id = aid; end if;
  end if;
  return aid;
end $$;

-- deal proposti per una mail: stessa conversazione o stesso oggetto, poi email di un contatto, poi dominio dell'azienda.
-- Solo deal visibili a chi legge (la funzione gira con la sua identità); prima quelli aperti, poi quelli con l'ultima azione più recente.
create or replace function crm_posta_proposti(m jsonb, est text[]) returns jsonb language sql stable security definer as $$
  with norm as (select crm_oggetto_norm(m ->> 'oggetto') n),
  doms as (select array_agg(distinct crm_dominio(x)) d from unnest(est) x where not crm_dominio_generico(crm_dominio(x))),
  azd as (   -- aziende con uno di quei domini: scritto nella scheda, nelle email o nel sito dell'azienda, nelle email dei suoi contatti
    select a.id from azienda a, doms where doms.d is not null and a.eliminato_il is null
       and exists (select 1 from unnest(a.domini) x where lower(btrim(x)) = any (doms.d))
    union select r.azienda_id from recapito r, doms where doms.d is not null and r.azienda_id is not null and r.tipo in ('email', 'email_gen', 'sito') and crm_dominio(r.valore) = any (doms.d)
    union select l.azienda_id from recapito r join azienda_contatto l on l.contatto_id = r.contatto_id, doms
     where doms.d is not null and r.tipo in ('email', 'email_gen') and crm_dominio(r.valore) = any (doms.d)
  ),
  c as (
    select a.deal_id did, case when coalesce(m ->> 'conv', '') <> '' and a.posta ->> 'conv' = m ->> 'conv' then 'conversazione' else 'oggetto' end motivo, 1 ord
      from azione a, norm where not a.eliminata and a.tipo = 'email'
       and ((coalesce(m ->> 'conv', '') <> '' and a.posta ->> 'conv' = m ->> 'conv') or (norm.n <> '' and crm_oggetto_norm(a.oggetto) = norm.n))
    union all select dc.deal_id, 'contatto', 2 from recapito r join deal_contatto dc on dc.contatto_id = r.contatto_id
      where r.tipo in ('email', 'email_gen') and lower(btrim(r.valore)) = any (est)
    union all select da.deal_id, 'dominio', 3 from deal_azienda da where da.azienda_id in (select id from azd)
  ),
  migliori as (select did, min(ord) ord from c group by did),
  scelti as (
    select m2.did, (select motivo from c where c.did = m2.did order by ord limit 1) motivo, m2.ord, d.chiusa_il,
           (select max(x.quando) from azione x where x.deal_id = d.id and not x.eliminata) ultima
      from migliori m2 join deal d on d.id = m2.did
     where d.eliminato_il is null and crm_vede_deal(d.id)
     order by m2.ord, (d.chiusa_il is null) desc, ultima desc nulls last limit 8
  )
  select coalesce(jsonb_agg(jsonb_build_object('deal', did, 'motivo', motivo) order by ord, (chiusa_il is null) desc, ultima desc nulls last), '[]') from scelti
$$;

-- La lettura della posta (la chiama ms-collega, con la chiave di servizio). p_lista = [{ms, conv, idInt, dir, da:{email,nome}, a, cc, oggetto, quando, anteprima, testo}]
-- p_forza: la mail scelta dalla lista «Altre»: si salva in «Da collegare» anche senza deal proposti (e se è già nota si restituisce quella).
create or replace function crm_posta_registra(p_auth uuid, p_lista jsonb, p_forza boolean default false, p_letta boolean default true) returns jsonb language plpgsql security definer as $$
declare io bigint; mio text; m jsonb; est text[]; certi bigint[]; prop jsonb; aid bigint; pid bigint; ncol int := 0; nda int := 0; ultimo bigint;
begin
  perform crm_ms_solo_servizio();   -- solo ms-collega (chiave di servizio), anche se uno schema di prova desse a tutti il diritto di eseguirla
  select z.persona_id into io from utenza z where z.auth_id = p_auth and z.attivo and z.eliminato_il is null limit 1;
  if io is null then return jsonb_build_object('errore', 'utente non riconosciuto'); end if;
  perform set_config('request.jwt.claims', json_build_object('sub', p_auth, 'role', 'authenticated')::text, true);   -- le regole di visibilità sono le sue
  select email_microsoft into mio from collegamento_microsoft where auth_id = p_auth;
  for m in select x from jsonb_array_elements(coalesce(p_lista, '[]')) x loop
    continue when coalesce(m ->> 'ms', '') = '' or coalesce(m ->> 'quando', '') = '' or m ->> 'dir' not in ('entrata', 'uscita');
    select id into pid from posta where persona_id = io and ms_id = m ->> 'ms';
    if pid is not null then ultimo := pid; continue; end if;
    -- già nel CRM: mandata dal CRM (stesso internetMessageId) o già collegata
    continue when coalesce(m ->> 'idInt', '') <> '' and exists (select 1 from azione a where a.posta ->> 'idInt' = m ->> 'idInt' and not a.eliminata);
    continue when exists (select 1 from azione a where a.posta ->> 'ms' = m ->> 'ms' and not a.eliminata);
    est := crm_posta_esterni(m, mio);
    continue when cardinality(est) = 0;   -- posta interna
    continue when not p_forza and (case when m ->> 'dir' = 'entrata' then crm_posta_esclusa(io, m -> 'da' ->> 'email')
                                        else not exists (select 1 from unnest(est) x where not crm_posta_esclusa(io, x)) end);
    certi := array(select distinct a.deal_id from azione a join deal d on d.id = a.deal_id and d.eliminato_il is null
      where not a.eliminata and a.tipo = 'email'
        and ((coalesce(m ->> 'conv', '') <> '' and a.posta ->> 'conv' = m ->> 'conv')
             or (crm_oggetto_norm(m ->> 'oggetto') <> '' and crm_oggetto_norm(a.oggetto) = crm_oggetto_norm(m ->> 'oggetto') and crm_azione_indirizzi(a.id) && est))
        and crm_vede_deal(a.deal_id));
    if cardinality(certi) = 1 and crm_modifica_deal(certi[1]) and crm_puo(certi[1], 'crea_azioni') then
      aid := crm_posta_crea_azione(io, m, certi[1], est);
      insert into posta (persona_id, ms_id, conv, id_int, direzione, da, a, cc, oggetto, quando, anteprima, testo, stato, deal_id, azione_id, deal_proposti)
      values (io, m ->> 'ms', m ->> 'conv', m ->> 'idInt', m ->> 'dir', coalesce(m -> 'da', '{}'), coalesce(m -> 'a', '[]'), coalesce(m -> 'cc', '[]'),
              left(m ->> 'oggetto', 500), (m ->> 'quando')::timestamptz, left(m ->> 'anteprima', 500), left(m ->> 'testo', 20000), 'collegata', certi[1], aid,
              jsonb_build_array(jsonb_build_object('deal', certi[1], 'motivo', 'automatico')))
      returning id into ultimo;
      ncol := ncol + 1; continue;
    end if;
    prop := crm_posta_proposti(m, est);
    continue when jsonb_array_length(prop) = 0 and not p_forza;
    insert into posta (persona_id, ms_id, conv, id_int, direzione, da, a, cc, oggetto, quando, anteprima, testo, stato, deal_proposti)
    values (io, m ->> 'ms', m ->> 'conv', m ->> 'idInt', m ->> 'dir', coalesce(m -> 'da', '{}'), coalesce(m -> 'a', '[]'), coalesce(m -> 'cc', '[]'),
            left(m ->> 'oggetto', 500), (m ->> 'quando')::timestamptz, left(m ->> 'anteprima', 500), left(m ->> 'testo', 20000), 'da_collegare', prop)
    returning id into ultimo;
    nda := nda + 1;
  end loop;
  if p_letta then update collegamento_microsoft set posta_letta_il = now() where auth_id = p_auth; end if;
  return jsonb_build_object('collegate', ncol, 'da_collegare', nda, 'id', ultimo);
end $$;

-- «Altre»: dalla lista letta da Outlook (solo intestazioni) si tolgono quelle già note, quelle mandate dal CRM, quelle interne e quelle non tracciate
create or replace function crm_posta_altre(p_auth uuid, p_lista jsonb) returns jsonb language plpgsql security definer as $$
declare io bigint; mio text; m jsonb; est text[]; r jsonb := '[]';
begin
  perform crm_ms_solo_servizio();
  select z.persona_id into io from utenza z where z.auth_id = p_auth and z.attivo and z.eliminato_il is null limit 1;
  if io is null then return '[]'; end if;
  select email_microsoft into mio from collegamento_microsoft where auth_id = p_auth;
  for m in select x from jsonb_array_elements(coalesce(p_lista, '[]')) x loop
    continue when exists (select 1 from posta where persona_id = io and ms_id = m ->> 'ms');
    continue when coalesce(m ->> 'idInt', '') <> '' and exists (select 1 from azione a where a.posta ->> 'idInt' = m ->> 'idInt' and not a.eliminata);
    est := crm_posta_esterni(m, mio);
    continue when cardinality(est) = 0;
    continue when case when m ->> 'dir' = 'entrata' then crm_posta_esclusa(io, m -> 'da' ->> 'email') else not exists (select 1 from unnest(est) x where not crm_posta_esclusa(io, x)) end;
    r := r || jsonb_build_array(m);
  end loop;
  return r;
end $$;

create or replace function crm_posta_utenti() returns setof uuid language plpgsql stable security definer as $$
begin
  perform crm_ms_solo_servizio();
  return query select c.auth_id from collegamento_microsoft c join utenza z on z.auth_id = c.auth_id and z.attivo and z.eliminato_il is null
   where coalesce(c.permessi, '') ilike '%Mail.ReadWrite%';
end $$;

-- il giro programmato (pg_cron) si presenta alla funzione con una chiave che sta solo nella cassaforte del database
create or replace function crm_posta_giro_ok(p_chiave text) returns boolean language sql stable security definer as $$
  select coalesce(p_chiave, '') <> '' and exists (select 1 from vault.decrypted_secrets where name = 'crm_giro_posta' and decrypted_secret = p_chiave)
$$;

-- ---------- la pagina (solo la propria casella) ----------
create or replace function crm_posta_riga(p posta) returns jsonb language sql stable security definer as $$
  select jsonb_build_object('id', p.id, 'ms', p.ms_id, 'conv', p.conv, 'idInt', p.id_int, 'dir', p.direzione, 'da', p.da, 'a', p.a, 'cc', p.cc,
    'oggetto', p.oggetto, 'quando', to_char(p.quando at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'), 'anteprima', p.anteprima, 'testo', p.testo,
    'stato', p.stato, 'scollegata', p.scollegata, 'scartata_il', p.scartata_il,
    'proposti', coalesce((select jsonb_agg(jsonb_build_object('deal', d.codice, 'motivo', e ->> 'motivo')) from jsonb_array_elements(p.deal_proposti) e
                          join deal d on d.id = (e ->> 'deal')::bigint and d.eliminato_il is null), '[]'))
$$;
create or replace function crm_posta_lista() returns jsonb language sql stable security definer as $$
  select coalesce(jsonb_agg(crm_posta_riga(p) order by p.quando desc), '[]') from (
    select * from posta where persona_id = crm_io_vero() and stato in ('da_collegare', 'scartata') order by quando desc limit 1000) p
$$;
create or replace function crm_posta_stato(p_id bigint, p_stato text) returns jsonb language plpgsql security definer as $$
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  if p_stato not in ('da_collegare', 'scartata') then raise exception 'Stato non ammesso'; end if;
  update posta set stato = p_stato, scartata_il = case when p_stato = 'scartata' then now() end
   where id = p_id and persona_id = crm_io_vero() and stato <> 'collegata';
  if not found then raise exception 'Mail non trovata (o già collegata)'; end if;
  return crm_posta_lista();
end $$;
create or replace function crm_posta_esclusi() returns jsonb language sql stable security definer as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'valore', e.valore, 'tipo', e.tipo, 'quando', to_char(e.creato_il at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
           'persona', u.nome, 'mio', e.persona_id = crm_io_vero()) order by e.persona_id = crm_io_vero() desc, u.nome, e.valore), '[]')
    from posta_esclusa e join utente u on u.id = e.persona_id
   where e.persona_id = crm_io_vero() or crm_super()
$$;
create or replace function crm_posta_escludi(p_valore text, p_tipo text) returns jsonb language plpgsql security definer as $$
declare v text := lower(btrim(coalesce(p_valore, ''))); io bigint := crm_io_vero();
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  if io is null then raise exception 'Utente non riconosciuto'; end if;
  if p_tipo = 'dominio' then v := crm_dominio(v); end if;
  if v is null or v = '' or (p_tipo = 'indirizzo' and v not like '%@%') or p_tipo not in ('indirizzo', 'dominio') then raise exception 'Indirizzo non valido'; end if;
  insert into posta_esclusa (persona_id, valore, tipo) values (io, v, p_tipo) on conflict do nothing;
  -- da adesso non si traccia: le mail ancora da collegare di quell'indirizzo escono dalla lista (le collegate restano dove sono)
  delete from posta p where p.persona_id = io and p.stato = 'da_collegare'
     and case when p.direzione = 'entrata' then crm_posta_esclusa(io, p.da ->> 'email')
              else not exists (select 1 from unnest(crm_posta_esterni(jsonb_build_object('da', p.da, 'a', p.a, 'cc', p.cc), (select email_microsoft from collegamento_microsoft c join utenza z on z.auth_id = c.auth_id where z.persona_id = io limit 1))) x where not crm_posta_esclusa(io, x)) end;
  return crm_posta_esclusi();
end $$;
create or replace function crm_posta_riammetti(p_id bigint) returns jsonb language plpgsql security definer as $$
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  delete from posta_esclusa where id = p_id and (persona_id = crm_io_vero() or crm_super());
  if not found then raise exception 'Indirizzo non trovato'; end if;
  return crm_posta_esclusi();
end $$;

-- un'azione con la mail letta da Outlook (posta.ms): collegata → la mail esce da «Da collegare»; eliminata (scollegata) → ci torna
create or replace function crm_posta_su_azione() returns trigger language plpgsql security definer as $$
begin
  if tg_op = 'DELETE' then
    if old.posta ? 'ms' then update posta set stato = 'da_collegare', scollegata = true, azione_id = null, deal_id = null where azione_id = old.id; end if;
    return old;
  end if;
  if not (new.posta ? 'ms') then return new; end if;
  if new.eliminata then
    update posta set stato = 'da_collegare', scollegata = true, azione_id = null, deal_id = null where azione_id = new.id;
  else
    update posta set stato = 'collegata', scollegata = false, azione_id = new.id, deal_id = new.deal_id
     where persona_id = new.autore and ms_id = new.posta ->> 'ms';
  end if;
  return new;
end $$;
drop trigger if exists azione_posta on azione;
create trigger azione_posta after insert or update or delete on azione for each row execute function crm_posta_su_azione();

revoke execute on function crm_posta_registra(uuid, jsonb, boolean, boolean), crm_posta_altre(uuid, jsonb), crm_posta_utenti(), crm_posta_giro_ok(text),
  crm_posta_crea_azione(bigint, jsonb, bigint, text[]) from public, anon, authenticated;
grant execute on function crm_posta_registra(uuid, jsonb, boolean, boolean), crm_posta_altre(uuid, jsonb), crm_posta_utenti(), crm_posta_giro_ok(text) to service_role;
revoke execute on function crm_posta_lista(), crm_posta_stato(bigint, text), crm_posta_esclusi(), crm_posta_escludi(text, text), crm_posta_riammetti(bigint) from public, anon;
grant execute on function crm_posta_lista(), crm_posta_stato(bigint, text), crm_posta_esclusi(), crm_posta_escludi(text, text), crm_posta_riammetti(bigint) to authenticated;
grant select, insert, update, delete on posta, posta_esclusa to service_role;

-- il giro programmato: ogni ora (la funzione legge la posta solo alle 8, 12, 15, 17 e 20 di Roma). Solo nei dati veri (public).
do $giro$ begin
  if current_schema() = 'public' then
    execute 'create extension if not exists pg_net';
    execute 'create extension if not exists pg_cron';
    if not exists (select 1 from vault.secrets where name = 'crm_giro_posta') then
      perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'crm_giro_posta', 'chiave del giro programmato della posta (pg_cron → ms-collega)');
    end if;
    perform cron.unschedule(jobid) from cron.job where jobname = 'crm_giro_posta';
    perform cron.schedule('crm_giro_posta', '0 * * * *', $c$select net.http_post(
      url := 'https://kfkmxzrkbyrkcdairmiv.supabase.co/functions/v1/ms-collega',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-crm-giro', (select decrypted_secret from vault.decrypted_secrets where name = 'crm_giro_posta')),
      body := '{"azione": "giro_posta", "schema": "public"}'::jsonb, timeout_milliseconds := 150000)$c$);
  end if;
end $giro$;
