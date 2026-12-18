-- 023 · Firme delle mail mandate dal CRM (18/12/2026, voce 76 punto 4, richiesta di Paolo).
-- Microsoft non dà alle app le firme di Outlook e una mail mandata dal CRM parte senza firma: la firma sta qui.
-- Paolo, 18/12: «falle per tutti gli utenti, preattivata e con eventuale pulsante per disattivarla, e mettila nella lista del gestisci firme.
-- Come formato ispirati a quella di Caterina. Ognuno ha solo le sue».
--   persona       di chi è la firma: sempre la persona vera (crm_io_vero), anche in «Vedi come»; nessuno vede le firme degli altri
--   html          la firma formattata (grassetti, link…); la pagina la ripulisce prima di salvarla e di mostrarla
--   predefinita   si aggiunge da sola in fondo a ogni mail nuova (una sola per persona); nella colonna della mail si può spegnere
--   eliminata_il  le firme tolte restano (non si cancella nulla); una persona che non ha mai avuto firme riceve quella di partenza
-- Nessuna lettura diretta della tabella: solo dalle funzioni qui sotto.

create table if not exists firma (
  id             bigserial primary key,
  persona        bigint not null references utente(id) on delete cascade,
  nome           text not null default 'Firma',
  html           text not null default '',
  predefinita    boolean not null default false,
  creata_il      timestamptz not null default now(),
  aggiornata_il  timestamptz not null default now(),
  eliminata_il   timestamptz
);
create index if not exists firma_persona on firma (persona);
create unique index if not exists firma_una_predefinita on firma (persona) where predefinita and eliminata_il is null;
alter table firma enable row level security;   -- nessuna regola di lettura: si passa solo dalle funzioni

-- la firma di partenza, sul modello di quella di Caterina (nome in grassetto, ruolo, M telefono, A indirizzo, sito, avviso di riservatezza)
create or replace function crm_firma_base(p_nome text, p_ruolo text default null, p_tel text default null) returns text language sql immutable as $$
  select '<div style="font-family:Aptos,Calibri,Helvetica,sans-serif;font-size:11pt;color:#000000">'
    || '<p style="margin:0"><b>' || replace(replace(replace(coalesce(p_nome, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</b></p>'
    || case when coalesce(p_ruolo, '') <> '' then '<p style="margin:0">' || replace(replace(replace(p_ruolo, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</p>' else '' end
    || '<p style="margin:0">&nbsp;</p>'
    || case when coalesce(p_tel, '') <> '' then '<p style="margin:0"><b>M</b> ' || replace(replace(replace(p_tel, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || '</p>' else '' end
    || '<p style="margin:0"><b>A</b> Via S.Francesco da Paola, 17 - 10153 Torino, ITALY</p>'
    || '<p style="margin:0">&nbsp;</p>'
    || '<p style="margin:0"><a href="https://www.citiculture.com/">www.citiculture.com</a></p>'
    || '<p style="margin:0">&nbsp;</p>'
    || '<p style="margin:0">❦ Please don’t print this e-mail.</p>'
    || '<p style="margin:0">Confidentiality Notice – This e-mail message including any attachments is for the sole use of the intended recipient</p>'
    || '<p style="margin:0">and may contain confidential and privileged information pursuant to the European General Data Protection Regulation 679/2016 – GDPR.</p>'
    || '<p style="margin:0">Any unauthorized review, use, disclosure, or distribution of this e-mail and its contents is strictly prohibited.<br>'
    || 'If you have received this e-mail in error, please notify the sender immediately and delete it from your system.<br>'
    || 'Thank you for your cooperation in maintaining the confidentiality of this communication.</p></div>'
$$;

-- una firma di partenza, predefinita, per ogni utente che non ne ha mai avuta una
insert into firma (persona, nome, html, predefinita)
  select u.id, 'Firma Citiculture', crm_firma_base(u.nome), true from utente u
  where not exists (select 1 from firma f where f.persona = u.id);

-- le mie firme (non eliminate), la predefinita per prima; chi non ne ha mai avuta una riceve quella di partenza
create or replace function crm_firme() returns jsonb language plpgsql security definer as $$
declare io bigint := crm_io_vero();
begin
  if io is null then return '[]'::jsonb; end if;
  if not exists (select 1 from firma where persona = io) then
    insert into firma (persona, nome, html, predefinita) select io, 'Firma Citiculture', crm_firma_base(u.nome), true from utente u where u.id = io;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'html', html, 'predefinita', predefinita) order by predefinita desc, creata_il, id)
    from firma where persona = io and eliminata_il is null), '[]'::jsonb);
end $$;

-- crea (p_id null) o cambia una mia firma; con p_predefinita le altre smettono di esserlo
create or replace function crm_firma_salva(p_id bigint, p_nome text, p_html text, p_predefinita boolean) returns jsonb language plpgsql security definer as $$
declare io bigint := crm_io_vero(); n text := left(btrim(coalesce(p_nome, '')), 80);
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  if io is null then raise exception 'Utente non riconosciuto'; end if;
  if n = '' then raise exception 'Dai un nome alla firma'; end if;
  if length(coalesce(p_html, '')) > 50000 then raise exception 'La firma è troppo lunga'; end if;
  if p_id is not null and not exists (select 1 from firma where id = p_id and persona = io and eliminata_il is null) then raise exception 'Firma non trovata'; end if;
  if coalesce(p_predefinita, false) then update firma set predefinita = false, aggiornata_il = now() where persona = io and predefinita and id is distinct from p_id; end if;
  if p_id is null then insert into firma (persona, nome, html, predefinita) values (io, n, coalesce(p_html, ''), coalesce(p_predefinita, false));
  else update firma set nome = n, html = coalesce(p_html, ''), predefinita = coalesce(p_predefinita, false), aggiornata_il = now() where id = p_id; end if;
  return crm_firme();
end $$;

-- toglie una mia firma (resta nella tabella con la data)
create or replace function crm_firma_elimina(p_id bigint) returns jsonb language plpgsql security definer as $$
declare io bigint := crm_io_vero();
begin
  if crm_vedi_come() is not null then raise exception 'VEDI COME: sola visualizzazione'; end if;
  update firma set eliminata_il = now(), predefinita = false, aggiornata_il = now() where id = p_id and persona = io and eliminata_il is null;
  if not found then raise exception 'Firma non trovata'; end if;
  return crm_firme();
end $$;

revoke execute on function crm_firme(), crm_firma_salva(bigint, text, text, boolean), crm_firma_elimina(bigint), crm_firma_base(text, text, text) from public, anon;
grant execute on function crm_firme(), crm_firma_salva(bigint, text, text, boolean), crm_firma_elimina(bigint) to authenticated;
