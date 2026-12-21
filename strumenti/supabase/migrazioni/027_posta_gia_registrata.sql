-- 027 · La posta già registrata a mano non si raddoppia (21/12/2026, dalla prima lettura vera: 36 mail inviate dal 16 al 18/12
-- erano già nei deal come azioni Email scritte a mano, e la lettura le aveva aggiunte una seconda volta).
-- Una mail letta da Outlook che nel deal c'è già (azione Email non letta da Outlook, stesso verso, stesso oggetto senza RE/I/FWD,
-- almeno un interlocutore in comune, entro 36 ore) si aggancia a quell'azione: la mail risulta collegata e l'azione prende i codici
-- della conversazione. Non compare neanche fra le «Altre».

create or replace function crm_posta_gia(m jsonb, est text[]) returns bigint language sql stable security definer as $$
  select a.id from azione a join deal d on d.id = a.deal_id and d.eliminato_il is null
   where not a.eliminata and a.tipo = 'email' and a.direzione = m ->> 'dir' and not coalesce(a.posta ? 'ms', false)
     and crm_oggetto_norm(m ->> 'oggetto') <> '' and crm_oggetto_norm(a.oggetto) = crm_oggetto_norm(m ->> 'oggetto')
     and abs(extract(epoch from a.quando - (m ->> 'quando')::timestamptz)) < 36 * 3600
     and not exists (select 1 from posta p where p.azione_id = a.id)
     and crm_azione_indirizzi(a.id) && est
     and crm_vede_deal(a.deal_id)
   order by abs(extract(epoch from a.quando - (m ->> 'quando')::timestamptz)) limit 1
$$;
revoke execute on function crm_posta_gia(jsonb, text[]) from public, anon, authenticated;

create or replace function crm_posta_registra(p_auth uuid, p_lista jsonb, p_forza boolean default false, p_letta boolean default true) returns jsonb language plpgsql security definer as $$
declare io bigint; mio text; m jsonb; est text[]; certi bigint[]; prop jsonb; aid bigint; pid bigint; ncol int := 0; nda int := 0; ngia int := 0; ultimo bigint; ex bigint;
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
    -- 027: già registrata a mano nel deal (stesso verso, stesso oggetto, un interlocutore in comune, entro 36 ore): non si raddoppia, si aggancia
    ex := crm_posta_gia(m, est);
    if ex is not null then
      insert into posta (persona_id, ms_id, conv, id_int, direzione, da, a, cc, oggetto, quando, anteprima, testo, stato, deal_id, azione_id, deal_proposti)
      select io, m ->> 'ms', m ->> 'conv', m ->> 'idInt', m ->> 'dir', coalesce(m -> 'da', '{}'), coalesce(m -> 'a', '[]'), coalesce(m -> 'cc', '[]'),
             left(m ->> 'oggetto', 500), (m ->> 'quando')::timestamptz, left(m ->> 'anteprima', 500), left(m ->> 'testo', 20000), 'collegata', x.deal_id, x.id,
             jsonb_build_array(jsonb_build_object('deal', x.deal_id, 'motivo', 'gia_registrata'))
        from azione x where x.id = ex
      returning id into ultimo;
      -- i codici della conversazione passano all'azione (così le risposte la trovano), se non li ha e se è di chi legge o senza mail del CRM
      update azione set posta = coalesce(posta, '{}'::jsonb) || jsonb_build_object('conv', coalesce(m ->> 'conv', ''), 'idInt', coalesce(m ->> 'idInt', ''))
       where id = ex and coalesce(posta ->> 'conv', '') = '' and (posta is null or autore = io);
      ngia := ngia + 1; continue;
    end if;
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
  return jsonb_build_object('collegate', ncol, 'da_collegare', nda, 'gia', ngia, 'id', ultimo);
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
    continue when crm_posta_gia(m, est) is not null;
    continue when case when m ->> 'dir' = 'entrata' then crm_posta_esclusa(io, m -> 'da' ->> 'email') else not exists (select 1 from unnest(est) x where not crm_posta_esclusa(io, x)) end;
    r := r || jsonb_build_array(m);
  end loop;
  return r;
end $$;

revoke execute on function crm_posta_registra(uuid, jsonb, boolean, boolean), crm_posta_altre(uuid, jsonb) from public, anon, authenticated;
grant execute on function crm_posta_registra(uuid, jsonb, boolean, boolean), crm_posta_altre(uuid, jsonb) to service_role;
