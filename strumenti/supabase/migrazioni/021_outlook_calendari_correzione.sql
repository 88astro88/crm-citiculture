-- 021 · Correzione della 020 (11/12/2026, voce 72). crm_ms_calendari si fermava («null value in column crm») quando la persona
-- non ha ancora il calendario «CRM Citiculture» registrato (collegamento_microsoft.calendario_crm vuoto): (id = null) dà null.
-- Capita sempre in prova e collaudo, dove dall'11/12 il calendario CRM lo scrive solo public. Ora: crm = falso se non si sa,
-- e il calendario si riconosce anche dal nome «CRM Citiculture» (resta spento e bloccato).

create or replace function crm_ms_calendari(p_auth uuid, p_lista jsonb) returns jsonb language plpgsql security definer as $$
declare
  tav text[] := array['#3B6FE0','#D9603B','#2E9461','#9B59D0','#D4A21E','#1E9AB0','#D0487F','#6A7FDB','#7FA63A','#C27C3A','#5E6B7D','#1FA39A'];
  v_crm text; n int; c jsonb; r jsonb; i int := 0;
begin
  perform crm_ms_solo_servizio();
  select calendario_crm into v_crm from collegamento_microsoft where auth_id = p_auth;
  for c in select * from jsonb_array_elements(coalesce(p_lista, '[]'::jsonb)) loop
    i := i + 1;
    select count(*) into n from calendario_outlook where auth_id = p_auth;   -- un calendario nuovo prende il colore successivo della tavolozza
    insert into calendario_outlook as k (auth_id, id, nome, colore_ms, colore, proprietario, mio, sola_lettura, principale, crm, acceso, ordine)
    values (p_auth, c->>'id', c->>'nome', nullif(c->>'colore', ''),
      case when coalesce(c->>'colore', '') ~ '^#?[0-9A-Fa-f]{6}$' then '#' || ltrim(c->>'colore', '#') else tav[(n % 12) + 1] end,
      c->>'proprietario', coalesce((c->>'mio')::boolean, true), coalesce((c->>'sola_lettura')::boolean, false),
      coalesce((c->>'principale')::boolean, false), coalesce((c->>'id') = v_crm or (c->>'nome') = 'CRM Citiculture', false),
      coalesce((c->>'mio')::boolean, true) and (c->>'id') is distinct from v_crm and (c->>'nome') is distinct from 'CRM Citiculture', i)
    on conflict (auth_id, id) do update set nome = excluded.nome, colore_ms = excluded.colore_ms, proprietario = excluded.proprietario,
      mio = excluded.mio, sola_lettura = excluded.sola_lettura, principale = excluded.principale, crm = excluded.crm,
      acceso = case when excluded.crm then false else k.acceso end, ordine = excluded.ordine, visto_il = now(), non_trovato_il = null;
  end loop;
  update calendario_outlook set non_trovato_il = coalesce(non_trovato_il, now())
   where auth_id = p_auth and id not in (select x->>'id' from jsonb_array_elements(coalesce(p_lista, '[]'::jsonb)) x);
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'principale', principale, 'mio', mio) order by principale desc, mio desc, ordine), '[]'::jsonb)
    into r from calendario_outlook where auth_id = p_auth and acceso and not crm and non_trovato_il is null;
  return r;
end $$;

