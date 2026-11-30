-- 007 · Ripristini del cestino ricostruiti dal registro (30/11/2026, lista lavori AW, ok di Paolo)
-- Il cestino della pagina è una lettura delle righe eliminate; un elemento ripristinato non è più eliminato e spariva dal cestino
-- al ricaricamento. Il registro però ha tutto: questa funzione restituisce, per ogni ripristino, chi aveva eliminato, quando e perché,
-- chi ha ripristinato e quando. Ognuno riceve solo i ripristini di ciò che vede (deal e azioni secondo vede(); contatti e aziende tutti).
-- Il registro resta leggibile solo dal superamministratore: qui escono solo questi campi, non il resto.
create or replace function crm_cestino_ripristini()
returns table (tabella text, record_id bigint, eliminato_il timestamptz, eliminato_da bigint, motivo text, ripristinato_il timestamptz, ripristinato_da bigint)
language sql stable security definer as $$
  with rip as (
    select r.id, r.tabella, r.record_id::bigint as rid, r.quando, r.utente_id
    from registro r
    where crm_io() is not null and r.operazione = 'modifica' and r.record_id ~ '^\d+$'
      and ((r.tabella in ('deal', 'azienda', 'contatto') and r.campo = 'eliminato_il' and r.valore_prima is not null and r.valore_dopo is null)
        or (r.tabella = 'azione' and r.campo = 'eliminata' and r.valore_prima = 'true' and r.valore_dopo = 'false'))
  )
  select rip.tabella, rip.rid, el.quando, el.utente_id,
         (select m.valore_dopo from registro m
           where m.tabella = rip.tabella and m.record_id = rip.rid::text and m.id < rip.id
             and m.campo in ('eliminato_motivo', 'eliminata_motivo') and m.valore_dopo is not null
           order by m.id desc limit 1),
         rip.quando, rip.utente_id
  from rip
  left join lateral (
    select e.quando, e.utente_id from registro e
    where e.tabella = rip.tabella and e.record_id = rip.rid::text and e.id < rip.id
      and ((e.campo = 'eliminato_il' and e.valore_dopo is not null) or (e.campo = 'eliminata' and e.valore_dopo = 'true'))
    order by e.id desc limit 1) el on true
  where case rip.tabella
          when 'deal' then crm_vede_deal(rip.rid)
          when 'azione' then crm_vede_deal((select a.deal_id from azione a where a.id = rip.rid))
          else true end
  order by rip.id
$$;
revoke execute on function crm_cestino_ripristini() from public, anon;
grant execute on function crm_cestino_ripristini() to authenticated;
