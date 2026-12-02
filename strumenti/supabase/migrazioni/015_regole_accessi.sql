-- 015 · Modello nuovo degli accessi: REGOLE (2/12/2026, MODELLO_E_REGOLE.md §11.18)
-- Chi usa il CRM è un'UTENZA (013). Per tutto ciò che firma (creato_da, autore, registro…) resta la sua PERSONA: crm_io() = la persona
-- dell'utenza, come prima. Le funzioni di sempre (crm_vede_deal_riga, crm_modifica_deal_riga, crm_vede_pipeline_riga, crm_vede_anag…)
-- si riscrivono sul calcolo nuovo del livello, così le regole che le usano seguono il modello nuovo; quelle che non bastano si rifanno.
--
-- Livelli: 0 nessuno · 1 vede · 2 modifica · 3 gestisce. Su un deal vale il PIÙ ALTO tra
--   profilo (pipeline: A1 tutte o assegnate; «Non assegnati»: A3) e ruoli delle persone che l'utenza gestisce
--   (responsabile 3, collaboratore 2, a supporto 1). Il ruolo non è mai in peius. Chi ha creato il deal lo vede (e nei primi
--   10 minuti lo modifica, per completare la creazione).
-- Cosa permette un livello sul deal: la parete dei ruoli (ruolo_parete), con gestisce = responsabile, modifica = collaboratore, vede = supporto.

-- ---------- chi sta usando il CRM ----------
create or replace function crm_lv(l text) returns int language sql immutable as $$
  select case l when 'gestisce' then 3 when 'modifica' then 2 when 'vede' then 1 else 0 end
$$;
create or replace function crm_utenza_vera() returns bigint language sql stable security definer as $$
  select id from utenza where auth_id = auth.uid() and attivo and eliminato_il is null
$$;
-- «Vedi come» (012): l'intestazione porta il codice di una persona; si usa l'utenza di cui è la persona propria
create or replace function crm_vedi_come() returns bigint language plpgsql stable security definer as $$
declare h text; v bigint;
begin
  h := nullif(current_setting('request.headers', true), '');
  if h is null then return null; end if;
  h := nullif(h::json ->> 'x-crm-vedi-come', '');
  if h is null then return null; end if;
  if not exists (select 1 from utenza where id = crm_utenza_vera() and superadmin) then
    raise exception 'VEDI COME: solo il superamministratore può vedere il CRM come un''altra persona';
  end if;
  select t.id into v from utenza t join utente u on u.id = t.persona_id where u.codice = h and t.attivo and t.eliminato_il is null;
  if v is null then raise exception 'VEDI COME: «%» non è un utente attivo', h; end if;
  return v;
end $$;
create or replace function crm_utenza() returns bigint language sql stable security definer as $$
  select coalesce(crm_vedi_come(), crm_utenza_vera())
$$;
create or replace function crm_io() returns bigint language sql stable security definer as $$
  select persona_id from utenza where id = crm_utenza()
$$;
create or replace function crm_io_vero() returns bigint language sql stable security definer as $$
  select persona_id from utenza where id = crm_utenza_vera()
$$;
create or replace function crm_super() returns boolean language sql stable security definer as $$
  select coalesce((select superadmin from utenza where id = crm_utenza()), false)
$$;
create or replace function crm_ruolo() returns text language sql stable security definer as $$
  select case when superadmin then 'superadmin' when preset = 'admin' then 'admin' else 'utente' end from utenza where id = crm_utenza()
$$;
create or replace function crm_admin() returns boolean language sql stable security definer as $$
  select coalesce((select superadmin or preset = 'admin' from utenza where id = crm_utenza()), false)
$$;
-- le persone per cui l'utenza agisce (la propria compresa)
create or replace function crm_mie_persone() returns setof bigint language sql stable security definer as $$
  select persona_id from utenza_persona where utenza_id = crm_utenza()
$$;

-- ---------- livelli ----------
-- dal profilo di un'utenza, su una pipeline
create or replace function crm_livello_profilo_di(z bigint, pid bigint) returns int language plpgsql stable security definer as $$
declare t utenza; spec boolean;
begin
  select * into t from utenza where id = z;
  if not found then return 0; end if;
  if t.superadmin then return 3; end if;
  select speciale into spec from pipeline where id = pid;
  if spec then return crm_lv(t.a3_non_assegnati); end if;
  if t.a1_pipeline = 'tutte' then return crm_lv(t.a1_livello); end if;
  if t.a1_pipeline = 'assegnate' then
    return coalesce((select crm_lv(livello) from pipeline_accesso where utenza_id = z and pipeline_id = pid), 0);
  end if;
  return 0;
end $$;
create or replace function crm_livello_profilo(pid bigint) returns int language sql stable security definer as $$
  select coalesce(crm_livello_profilo_di(crm_utenza(), pid), 0)
$$;
-- dai ruoli delle persone che l'utenza gestisce
create or replace function crm_livello_ruoli_di(z bigint, did bigint, resp bigint) returns int language sql stable security definer as $$
  select greatest(
    case when resp in (select persona_id from utenza_persona where utenza_id = z) then 3 else 0 end,
    coalesce((select max(case c.ruolo when 'collaboratore' then 2 else 1 end) from deal_collaboratore c
              where c.deal_id = did and c.utente_id in (select persona_id from utenza_persona where utenza_id = z)), 0))
$$;
-- sul deal: il più alto (dai valori della riga, così vale anche per una riga appena inserita)
create or replace function crm_livello_deal_riga(did bigint, resp bigint, cd bigint, pid bigint, cr timestamptz) returns int language plpgsql stable security definer as $$
declare z bigint := crm_utenza(); lv int;
begin
  if z is null then return 0; end if;
  if exists (select 1 from utenza where id = z and superadmin) then return 3; end if;
  lv := greatest(crm_livello_profilo_di(z, pid), crm_livello_ruoli_di(z, did, resp));
  if cd in (select persona_id from utenza_persona where utenza_id = z) then
    lv := greatest(lv, case when crm_appena_creato(cr) then 2 else 1 end);
  end if;
  return lv;
end $$;
create or replace function crm_livello_deal(did bigint) returns int language sql stable security definer as $$
  select coalesce((select crm_livello_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) from deal d where d.id = did), 0)
$$;
-- cosa permette quel livello (parete dei ruoli)
create or replace function crm_parete(lv int, permesso text) returns boolean language sql stable security definer as $$
  select coalesce((select si from ruolo_parete where ruolo = case lv when 3 then 'responsabile' when 2 then 'collaboratore' when 1 then 'supporto' end
                     and ruolo_parete.permesso = crm_parete.permesso), false)
$$;
create or replace function crm_puo(did bigint, permesso text) returns boolean language sql stable security definer as $$
  select crm_super() or crm_parete(crm_livello_deal(did), permesso)
$$;
-- gestire il team di un deal: chi ha «invita» (di base il responsabile), un Admin, il superadmin
create or replace function crm_gestisce_team(did bigint) returns boolean language sql stable security definer as $$
  select crm_super() or crm_admin() and crm_livello_deal(did) >= 1 or crm_puo(did, 'invita')
$$;

-- ---------- le funzioni di sempre, sul calcolo nuovo ----------
create or replace function crm_vede_deal_riga(did bigint, resp bigint, cd bigint, pid bigint) returns boolean language sql stable security definer as $$
  select crm_livello_deal_riga(did, resp, cd, pid, null) >= 1
$$;
create or replace function crm_modifica_deal_riga(did bigint, resp bigint, cd bigint, pid bigint, cr timestamptz) returns boolean language sql stable security definer as $$
  select crm_livello_deal_riga(did, resp, cd, pid, cr) >= 2
$$;
-- (crm_vede_deal e crm_modifica_deal, dalla 009 e 011, chiamano queste due)

-- pipeline: si vede con il profilo, oppure come CORRIDOIO (c'è un suo deal dentro: sola lettura, solo i deal a cui ha accesso)
create or replace function crm_vede_pipeline_riga(pid bigint, cd bigint, spec boolean) returns boolean language plpgsql stable security definer as $$
begin
  if crm_utenza() is null then return false; end if;
  if crm_super() or crm_livello_profilo(pid) >= 1 then return true; end if;
  if not spec and cd is not null and cd in (select crm_mie_persone()) then return true; end if;
  return exists (select 1 from deal d where d.pipeline_id = pid and d.eliminato_il is null
                 and crm_livello_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) >= 1);
end $$;
-- gestione delle pipeline (B1): tutte | modifica (modifica, non crea né elimina) | proprie (create da lui o date in Gestisce) | nessuna
create or replace function crm_gest_pipeline() returns text language sql stable security definer as $$
  select case when superadmin then 'tutte' else b1_pipeline end from utenza where id = crm_utenza()
$$;
create or replace function crm_gestisce_pipeline(pid bigint) returns boolean language sql stable security definer as $$
  select case crm_gest_pipeline() when 'tutte' then true when 'modifica' then true
    when 'proprie' then exists (select 1 from pipeline where id = pid and creato_da in (select crm_mie_persone()))
                     or exists (select 1 from pipeline_accesso where utenza_id = crm_utenza() and pipeline_id = pid and livello = 'gestisce')
    else false end
$$;
-- dove può creare deal (A4)
create or replace function crm_puo_creare_deal_in(pid bigint) returns boolean language plpgsql stable security definer as $$
declare t utenza; spec boolean;
begin
  select * into t from utenza where id = crm_utenza();
  if not found then return false; end if;
  if t.superadmin or t.a4_crea_deal = 'tutte' then return true; end if;
  select speciale into spec from pipeline where id = pid;
  if t.a4_crea_deal = 'non_assegnati' then return coalesce(spec, false); end if;
  -- 2/12 notte (Paolo): il corridoio restringe la vista, non dà permessi: si crea solo dove il PROFILO fa vedere la pipeline
  if t.a4_crea_deal = 'visibili' then return crm_livello_profilo(pid) >= 1; end if;
  return false;
end $$;
create or replace function crm_puo_creare_deal() returns boolean language sql stable security definer as $$
  select coalesce((select superadmin or a4_crea_deal <> 'nessuna' from utenza where id = crm_utenza()), false)
$$;
create or replace function crm_pipeline_concessa(pid bigint) returns boolean language sql stable security definer as $$
  select crm_livello_profilo(pid) >= 1
$$;

-- contatti e aziende. Vedere (C1): tutte | accesso (i suoi e quelli dei deal che vede) | proprie (i suoi e quelli dei deal dove ha un
-- ruolo: vince il ruolo). Modificare (C2): tutte | accesso (tutto ciò che vede) | proprie (creati da lui). Importati = del superadmin.
create or replace function crm_vede_anag(tipo text, rid bigint, cd bigint) returns boolean language plpgsql stable security definer as $$
declare t utenza;
begin
  select * into t from utenza where id = crm_utenza();
  if not found then return false; end if;
  if t.superadmin or t.c1_anag_vede = 'tutte' then return true; end if;
  if cd is not null and cd in (select persona_id from utenza_persona where utenza_id = t.id) then return true; end if;
  if tipo = 'azienda' then
    return exists (select 1 from deal_azienda x join deal d on d.id = x.deal_id where x.azienda_id = rid and d.eliminato_il is null
                   and case when t.c1_anag_vede = 'accesso' then crm_livello_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) >= 1
                            else crm_livello_ruoli_di(t.id, d.id, d.responsabile_id) >= 1 end);
  end if;
  return exists (select 1 from deal_contatto x join deal d on d.id = x.deal_id where x.contatto_id = rid and d.eliminato_il is null
                 and case when t.c1_anag_vede = 'accesso' then crm_livello_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) >= 1
                          else crm_livello_ruoli_di(t.id, d.id, d.responsabile_id) >= 1 end);
end $$;
create or replace function crm_modifica_anag(tipo text, rid bigint, cd bigint) returns boolean language plpgsql stable security definer as $$
declare t utenza;
begin
  select * into t from utenza where id = crm_utenza();
  if not found then return false; end if;
  if t.superadmin or t.c2_anag_modifica = 'tutte' then return true; end if;
  if cd is not null and cd in (select persona_id from utenza_persona where utenza_id = t.id) then return true; end if;
  if t.c2_anag_modifica = 'accesso' then return crm_vede_anag(tipo, rid, cd); end if;
  return false;
end $$;
create or replace function crm_modifica_azienda(rid bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_modifica_anag('azienda', a.id, a.creato_da) from azienda a where a.id = rid), false)
$$;
create or replace function crm_modifica_contatto(rid bigint) returns boolean language sql stable security definer as $$
  select coalesce((select crm_modifica_anag('contatto', c.id, c.creato_da) from contatto c where c.id = rid), false)
$$;
create or replace function crm_anag_c(campo text) returns boolean language sql stable security definer as $$
  select coalesce((select superadmin or case campo when 'crea' then c3_anag_crea when 'elimina' then c4_anag_elimina = 'tutti' else false end
                   from utenza where id = crm_utenza()), false)
$$;
-- eliminare (nel cestino) un contatto o un'azienda (C4): tutti | propri (creati da una delle sue persone) | no
create or replace function crm_anag_elimina(cd bigint) returns boolean language sql stable security definer as $$
  select coalesce((select superadmin or c4_anag_elimina = 'tutti' or (c4_anag_elimina = 'propri' and cd in (select crm_mie_persone()))
                   from utenza where id = crm_utenza()), false)
$$;

-- ---------- regole riscritte ----------
-- deal: crea dove A4 lo permette, a proprio nome
drop policy crea on deal; create policy crea on deal for insert to authenticated
  with check (crm_super() or (crm_io() is not null and creato_da = crm_io() and crm_puo_creare_deal_in(pipeline_id)));
-- team: invita, toglie e cambia ruolo chi gestisce il team; il collaboratore toglie sé stesso
drop policy scrive on deal_collaboratore;   create policy scrive on deal_collaboratore for insert to authenticated with check (crm_gestisce_team(deal_id));
drop policy modifica on deal_collaboratore; create policy modifica on deal_collaboratore for update to authenticated using (crm_gestisce_team(deal_id)) with check (crm_gestisce_team(deal_id));
drop policy cancella on deal_collaboratore; create policy cancella on deal_collaboratore for delete to authenticated
  using (crm_gestisce_team(deal_id) or utente_id in (select crm_mie_persone()));
-- azioni: crea ed elimina secondo la parete
drop policy crea on azione;     create policy crea on azione for insert to authenticated with check (crm_modifica_deal(deal_id) and crm_puo(deal_id, 'crea_azioni'));
drop policy cancella on azione; create policy cancella on azione for delete to authenticated
  using (crm_modifica_deal(deal_id) and crm_appena_creato(creato_il) and crm_puo(deal_id, 'elimina_azioni'));
-- pipeline (B1) e categorie (B2)
drop policy scrive on pipeline;   create policy scrive on pipeline for insert to authenticated
  with check (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and creato_da = crm_io() and not speciale));
drop policy modifica on pipeline; create policy modifica on pipeline for update to authenticated using (crm_gestisce_pipeline(id)) with check (crm_gestisce_pipeline(id));
drop policy cancella on pipeline; create policy cancella on pipeline for delete to authenticated
  using (crm_gest_pipeline() = 'tutte' or (crm_gest_pipeline() = 'proprie' and crm_gestisce_pipeline(id)));
drop policy scrive on pipeline_categoria;   create policy scrive on pipeline_categoria for insert to authenticated
  with check (crm_super() or (select b2_categorie in ('assegna', 'tutto') from utenza where id = crm_utenza()));
drop policy modifica on pipeline_categoria; create policy modifica on pipeline_categoria for update to authenticated
  using (crm_super() or (select b2_categorie = 'tutto' from utenza where id = crm_utenza())) with check (crm_io() is not null);
drop policy cancella on pipeline_categoria; create policy cancella on pipeline_categoria for delete to authenticated
  using (crm_super() or (select b2_categorie = 'tutto' from utenza where id = crm_utenza()));
-- contatti e aziende: crea (C3), modifica (C2), cancellazione vera solo subito dopo la creazione («Annulla»)
drop policy crea on azienda;     create policy crea on azienda for insert to authenticated with check (crm_anag_c('crea') and (creato_da = crm_io() or crm_super()));
drop policy modifica on azienda; create policy modifica on azienda for update to authenticated using (crm_modifica_anag('azienda', id, creato_da)) with check (crm_io() is not null);
drop policy cancella on azienda; create policy cancella on azienda for delete to authenticated using (crm_modifica_anag('azienda', id, creato_da) and crm_appena_creato(creato_il));
drop policy crea on contatto;     create policy crea on contatto for insert to authenticated with check (crm_anag_c('crea') and (creato_da = crm_io() or crm_super()));
drop policy modifica on contatto; create policy modifica on contatto for update to authenticated using (crm_modifica_anag('contatto', id, creato_da)) with check (crm_io() is not null);
drop policy cancella on contatto; create policy cancella on contatto for delete to authenticated using (crm_modifica_anag('contatto', id, creato_da) and crm_appena_creato(creato_il));
do $$ declare t text; v text; begin
  foreach t in array array['recapito', 'indirizzo', 'valutazione'] loop
    v := '((azienda_id is not null and crm_modifica_azienda(azienda_id)) or (contatto_id is not null and crm_modifica_contatto(contatto_id)))';
    execute format('drop policy scrive on %I; create policy scrive on %I for insert to authenticated with check (%s)', t, t, v);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (%s) with check (crm_io() is not null)', t, t, v);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (%s)', t, t, v);
  end loop;
  foreach t in array array['rapporto_social', 'consenso'] loop
    execute format('drop policy scrive on %I; create policy scrive on %I for insert to authenticated with check (crm_modifica_contatto(contatto_id))', t, t);
    execute format('drop policy modifica on %I; create policy modifica on %I for update to authenticated using (crm_modifica_contatto(contatto_id)) with check (crm_io() is not null)', t, t);
    execute format('drop policy cancella on %I; create policy cancella on %I for delete to authenticated using (crm_modifica_contatto(contatto_id))', t, t);
  end loop;
  execute 'drop policy scrive on azienda_progetto; create policy scrive on azienda_progetto for insert to authenticated with check (crm_modifica_azienda(azienda_id))';
  execute 'drop policy modifica on azienda_progetto; create policy modifica on azienda_progetto for update to authenticated using (crm_modifica_azienda(azienda_id)) with check (crm_io() is not null)';
  execute 'drop policy cancella on azienda_progetto; create policy cancella on azienda_progetto for delete to authenticated using (crm_modifica_azienda(azienda_id))';
  -- legare un contatto a un'azienda non è modificarne la scheda: basta vederli entrambi (scheda del deal, §11.17)
  execute 'drop policy scrive on azienda_contatto; create policy scrive on azienda_contatto for insert to authenticated with check (crm_vede_azienda(azienda_id) and crm_vede_contatto(contatto_id))';
  execute 'drop policy modifica on azienda_contatto; create policy modifica on azienda_contatto for update to authenticated using (crm_vede_azienda(azienda_id) and crm_vede_contatto(contatto_id)) with check (crm_io() is not null)';
  execute 'drop policy cancella on azienda_contatto; create policy cancella on azienda_contatto for delete to authenticated using (crm_vede_azienda(azienda_id) and crm_vede_contatto(contatto_id))';
end $$;

-- tabelle nuove
create policy leggi    on utenza for select to authenticated using (id = crm_utenza() or crm_super());
create policy scrive   on utenza for insert to authenticated with check (crm_super());
create policy modifica on utenza for update to authenticated using (crm_super()) with check (crm_super());
create policy cancella on utenza for delete to authenticated using (crm_super());
create policy leggi    on utenza_persona for select to authenticated using (utenza_id = crm_utenza() or crm_super());
create policy scrive   on utenza_persona for insert to authenticated with check (crm_super());
create policy modifica on utenza_persona for update to authenticated using (crm_super()) with check (crm_super());
create policy cancella on utenza_persona for delete to authenticated using (crm_super());
create policy leggi    on pipeline_accesso for select to authenticated using (utenza_id = crm_utenza() or crm_admin());
-- 2/12 notte (Paolo): le pipeline assegnate le cambia SOLO il superadmin (l'Admin no)
create policy scrive   on pipeline_accesso for insert to authenticated with check (crm_super());
create policy modifica on pipeline_accesso for update to authenticated using (crm_super()) with check (crm_super());
create policy cancella on pipeline_accesso for delete to authenticated using (crm_super());
create policy leggi    on ruolo_parete for select to authenticated using (crm_io() is not null);
create policy modifica on ruolo_parete for update to authenticated using (crm_super()) with check (crm_super());
create policy leggi    on eccezione for select to authenticated using (crm_super());
create policy modifica on eccezione for update to authenticated using (crm_super()) with check (crm_super());
create policy leggi    on messaggio for select to authenticated using (utenza_id = crm_utenza());
create policy modifica on messaggio for update to authenticated using (utenza_id = crm_utenza()) with check (utenza_id = crm_utenza());

-- ---------- controlli che una regola riga per riga non sa fare ----------
-- il veto: dare di nuovo lo stesso ruolo (o più alto) a quella persona su quel deal lo fa solo il superadmin
create or replace function crm_sotto_veto(persona bigint, did bigint, ruolo text) returns boolean language sql stable security definer as $$
  select exists (select 1 from eccezione e where e.stato = 'veto' and e.persona_id = persona and e.deal_id = did
                 and (case e.ruolo when 'responsabile' then 3 when 'collaboratore' then 2 else 1 end)
                     <= (case ruolo when 'responsabile' then 3 when 'collaboratore' then 2 else 1 end))
$$;

-- deal: responsabile, stato, pipeline, eliminazione (§11.18 punti 3, 7, 12)
create or replace function crm_controlla_team_deal() returns trigger language plpgsql security definer as $$
declare lv int; rl int;
begin
  if crm_utenza() is null or crm_super() or coalesce(current_setting('crm.sistema', true), '') = 'si' then return new; end if;
  lv := crm_livello_deal_riga(old.id, old.responsabile_id, old.creato_da, old.pipeline_id, old.creato_il);
  if new.responsabile_id is distinct from old.responsabile_id then
    if new.responsabile_id is null then raise exception 'PERMESSO: il responsabile si toglie solo indicando il nuovo'; end if;
    if not (crm_parete(lv, 'invita') or (crm_admin() and lv >= 1) or (old.creato_da = crm_io() and crm_appena_creato(old.creato_il))) then
      raise exception 'PERMESSO: il responsabile lo cambia il responsabile, un Admin o il superadmin';
    end if;
    if crm_sotto_veto(new.responsabile_id, new.id, 'responsabile') then
      raise exception 'VETO: il superadmin ha annullato questa nomina. Rivolgiti al superadmin';
    end if;
    -- 2/12 notte (Paolo): chi passa la mano SCEGLIE il suo ruolo (Collaboratore, A supporto, Disconnettimi): niente aggiunta automatica.
    -- La pagina manda PRIMA la riga del team (le regole di lettura non vedono una riga aggiunta nella stessa istruzione) e POI il cambio
    -- di responsabile; per «Disconnettimi» aggiunge sé a supporto, cambia il responsabile e alla fine toglie la propria riga.
  end if;
  if new.stato_id is distinct from old.stato_id and not crm_parete(lv, 'cambia_stato') then
    raise exception 'PERMESSO: non puoi cambiare lo stato di questo deal';
  end if;
  if new.pipeline_id is distinct from old.pipeline_id and crm_livello_profilo(new.pipeline_id) < 1 then
    raise exception 'PERMESSO: non puoi spostare il deal in una pipeline che il tuo profilo non vede';
  end if;
  -- eliminare (nel cestino) — 2/12 notte (Paolo): VINCE IL RUOLO. Chi ha un ruolo nel deal segue la parete (il collaboratore non elimina
  -- anche se il profilo con A5 glielo darebbe); chi non ha ruoli: profilo almeno Modifica e A5; chi l'ha appena creato sì.
  if new.eliminato_il is not null and old.eliminato_il is null then
    rl := crm_livello_ruoli_di(crm_utenza(), old.id, old.responsabile_id);
    if not (case when rl >= 1 then crm_parete(rl, 'elimina_deal')
                 else crm_livello_profilo(old.pipeline_id) >= 2 and (select a5_elimina_deal from utenza where id = crm_utenza()) end
            or (old.creato_da in (select crm_mie_persone()) and crm_appena_creato(old.creato_il))) then
      raise exception 'PERMESSO: non puoi eliminare questo deal';
    end if;
  end if;
  return new;
end $$;
create trigger deal_team before update on deal for each row execute function crm_controlla_team_deal();

create or replace function crm_controlla_collaboratore() returns trigger language plpgsql security definer as $$
begin
  if tg_op <> 'DELETE' and crm_utenza() is not null and not crm_super() and coalesce(current_setting('crm.sistema', true), '') <> 'si'
     and crm_sotto_veto(new.utente_id, new.deal_id, new.ruolo) then
    raise exception 'VETO: il superadmin ha annullato questo ruolo. Rivolgiti al superadmin';
  end if;
  return coalesce(new, old);
end $$;
create trigger deal_collaboratore_veto before insert or update on deal_collaboratore for each row execute function crm_controlla_collaboratore();

-- contatti e aziende: l'eliminazione (nel cestino) secondo C4
create or replace function crm_controlla_elimina_anag() returns trigger language plpgsql security definer as $$
begin
  if new.eliminato_il is not null and old.eliminato_il is null and crm_utenza() is not null and not crm_anag_elimina(old.creato_da)
     and not (old.creato_da = crm_io() and crm_appena_creato(old.creato_il)) then
    raise exception 'PERMESSO: non puoi eliminare contatti o aziende';
  end if;
  return new;
end $$;
create trigger azienda_elimina before update on azienda for each row execute function crm_controlla_elimina_anag();
create trigger contatto_elimina before update on contatto for each row execute function crm_controlla_elimina_anag();

-- pipeline assegnate: l'Admin allarga, non restringe; quella data dal superadmin la tocca solo lui (§11.18 punto 9)
create or replace function crm_controlla_pipeline_accesso() returns trigger language plpgsql security definer as $$
begin
  if crm_utenza() is not null and not crm_super() then
    if tg_op in ('UPDATE', 'DELETE') and old.dato_da_super then
      raise exception 'PERMESSO: questa assegnazione l''ha data il superadmin: la riduce o la toglie solo lui';
    end if;
    if tg_op = 'UPDATE' and crm_lv(new.livello) < crm_lv(old.livello) then
      raise exception 'PERMESSO: un''assegnazione si può allargare, non restringere';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if crm_utenza() is not null then new.dato_da := crm_io(); new.dato_da_super := crm_super(); new.dato_il := now(); end if;
  return new;
end $$;
create trigger pipeline_accesso_controlla before insert or update or delete on pipeline_accesso for each row execute function crm_controlla_pipeline_accesso();

-- pipeline nuova: chi la crea (non superadmin) la riceve in Gestisce; chi ha A2 la riceve al suo livello (§11.18 punto 8)
create or replace function crm_pipeline_nuova() returns trigger language plpgsql security definer as $$
begin
  if new.speciale then return null; end if;
  if crm_utenza() is not null and not crm_super() then
    insert into pipeline_accesso (utenza_id, pipeline_id, livello) values (crm_utenza(), new.id, 'gestisce') on conflict do nothing;
  end if;
  insert into pipeline_accesso (utenza_id, pipeline_id, livello)
  select t.id, new.id, t.a2_future from utenza t where t.a1_pipeline = 'assegnate' and t.a2_future <> 'nessuno' and t.attivo
  on conflict do nothing;
  return null;
end $$;
create trigger pipeline_nuova after insert on pipeline for each row execute function crm_pipeline_nuova();

-- ---------- eccezioni e messaggi d'invito (§11.18 punti 11 e 15) ----------
-- Dopo che una persona riceve un ruolo: un messaggio a chi la gestisce (se non è chi l'ha dato) e, se il ruolo supera il profilo
-- di quell'utenza, un'eccezione per il superadmin. Non si blocca nulla. Non sono eccezioni: il superadmin che assegna, gli script,
-- chi crea un deal e ne è responsabile.
create or replace function crm_ruolo_dato(persona bigint, did bigint, ruolo text, prima text) returns void language plpgsql security definer as $$
declare t record; pid bigint; cod text; lvp int; lvr int;
begin
  if crm_utenza() is null or persona is null then return; end if;
  if persona in (select crm_mie_persone()) then return; end if;   -- un ruolo dato a sé stessi (es. chi passa la mano resta collaboratore) non è un invito
  select pipeline_id, codice into pid, cod from deal where id = did;
  lvr := case ruolo when 'responsabile' then 3 when 'collaboratore' then 2 else 1 end;
  for t in select z.id from utenza z join utenza_persona x on x.utenza_id = z.id where x.persona_id = persona and z.attivo and z.eliminato_il is null loop
    if t.id <> crm_utenza() then
      insert into messaggio (utenza_id, testo, deal_id)
      values (t.id, 'Sei stato invitato nel deal ' || cod || ' come ' || case ruolo when 'supporto' then 'a supporto' else ruolo end
                    || ' (da ' || coalesce((select nome from utente where id = crm_io()), '?') || ')', did);
    end if;
    if not crm_super() and not exists (select 1 from utenza where id = t.id and superadmin) then
      lvp := crm_livello_profilo_di(t.id, pid);
      if lvr > lvp then
        insert into eccezione (autore_id, utenza_id, persona_id, deal_id, ruolo, prima, livello_profilo)
        values (crm_io(), t.id, persona, did, ruolo, prima, case lvp when 3 then 'gestisce' when 2 then 'modifica' when 1 then 'vede' else 'nessuno' end);
      end if;
    end if;
  end loop;
end $$;
create or replace function crm_dopo_collaboratore() returns trigger language plpgsql security definer as $$
begin
  if tg_op = 'INSERT' then perform crm_ruolo_dato(new.utente_id, new.deal_id, new.ruolo, null);
  elsif new.ruolo is distinct from old.ruolo then perform crm_ruolo_dato(new.utente_id, new.deal_id, new.ruolo, old.ruolo); end if;
  return null;
end $$;
create trigger deal_collaboratore_dopo after insert or update on deal_collaboratore for each row execute function crm_dopo_collaboratore();
create or replace function crm_dopo_responsabile() returns trigger language plpgsql security definer as $$
begin
  if tg_op = 'INSERT' then
    if new.responsabile_id is distinct from new.creato_da then perform crm_ruolo_dato(new.responsabile_id, new.id, 'responsabile', null); end if;
  elsif new.responsabile_id is distinct from old.responsabile_id then
    perform crm_ruolo_dato(new.responsabile_id, new.id, 'responsabile', old.responsabile_id::text);
  end if;
  return null;
end $$;
create trigger deal_responsabile_dopo after insert or update of responsabile_id on deal for each row execute function crm_dopo_responsabile();

-- veto: la modifica si annulla e torna com'era; da qui solo il superadmin la ridà. Sul responsabile: torna chi aveva fatto la nomina,
-- che riceve il messaggio (§11.18 punto 11.4).
create or replace function crm_veto(eid bigint) returns void language plpgsql security definer as $$
declare e eccezione; cod text;
begin
  if not crm_super() then raise exception 'PERMESSO: il veto lo mette solo il superadmin'; end if;
  select * into e from eccezione where id = eid;
  if not found then raise exception 'Eccezione % non trovata', eid; end if;
  if e.stato = 'veto' then return; end if;
  select codice into cod from deal where id = e.deal_id;
  if e.ruolo = 'responsabile' then
    update deal set responsabile_id = e.autore_id where id = e.deal_id;
    insert into messaggio (utenza_id, testo, deal_id)
    select z.id, 'Non è stato possibile mantenere questa modifica: «responsabile del deal ' || cod || ': '
                 || coalesce((select nome from utente where id = e.persona_id), '?') || '». Rivolgiti al superadmin', e.deal_id
    from utenza z where z.persona_id = e.autore_id;
  elsif e.prima is null then
    delete from deal_collaboratore where deal_id = e.deal_id and utente_id = e.persona_id;
  else
    update deal_collaboratore set ruolo = e.prima where deal_id = e.deal_id and utente_id = e.persona_id;
  end if;
  update eccezione set stato = 'veto', veto_da = crm_io(), veto_il = now() where id = eid;
end $$;
create or replace function crm_sblocca(eid bigint) returns void language plpgsql security definer as $$
begin
  if not crm_super() then raise exception 'PERMESSO: lo sblocco lo fa solo il superadmin'; end if;
  update eccezione set stato = 'sbloccata' where id = eid and stato = 'veto';
end $$;

-- ---------- registro, accessi, numeri ----------
-- chi scrive nel registro: lo script (crm.utente_id) o la persona dell'utenza entrata davvero
create or replace function crm_registra() returns trigger language plpgsql security definer as $$
declare o jsonb; n jsonb; k text; rid text; u bigint;
begin
  if coalesce(current_setting('crm.registro', true), '') = 'no' then return null; end if;
  u := coalesce(nullif(current_setting('crm.utente_id', true), '')::bigint, crm_io_vero());
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  rid := coalesce(n ->> 'id', o ->> 'id', coalesce(n, o)::text);
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      continue when k in ('aggiornato_il', 'versione', 'nome_normalizzato');
      if (o -> k) is distinct from (n -> k) then
        insert into registro (utente_id, tabella, record_id, operazione, campo, valore_prima, valore_dopo)
        values (u, tg_table_name, rid, 'modifica', k, o ->> k, n ->> k);
      end if;
    end loop;
  else
    insert into registro (utente_id, tabella, record_id, operazione, valore_prima, valore_dopo)
    values (u, tg_table_name, rid, case tg_op when 'INSERT' then 'crea' else 'elimina' end, o::text, n::text);
  end if;
  return null;
end $$;
-- al primo accesso l'account si abbina all'utenza con la stessa email
create or replace function crm_collega_utente() returns bigint language plpgsql security definer as $$
declare e text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or e = '' then return null; end if;
  if crm_utenza_vera() is null then
    perform set_config('crm.utente_id', coalesce((select persona_id::text from utenza where lower(email) = e and attivo and auth_id is null limit 1), ''), true);
    update utenza set auth_id = auth.uid() where lower(email) = e and attivo and eliminato_il is null and auth_id is null;
  end if;
  return crm_io();
end $$;
-- la funzione dei server «crm-accessi» (008): ora l'accesso è dell'utenza. Il superadmin si riconosce dall'utenza
-- o, finché la funzione dei server non è aggiornata (secondo tempo), dalla colonna ferma di utente.
create or replace function crm_accesso_impostato(p_email text, p_auth uuid, p_da uuid, p_creato boolean default false)
returns void language plpgsql security definer as $$
declare da bigint;
begin
  select persona_id into da from utenza where auth_id = p_da and attivo and superadmin;
  if da is null then select id into da from utente where auth_id = p_da and attivo and ruolo = 'superadmin'; end if;
  if da is null then raise exception 'PERMESSO: solo il superamministratore imposta gli accessi'; end if;
  if not exists (select 1 from utenza where lower(email) = lower(p_email)) then
    raise exception 'Nessun utente del CRM con l''email %: crealo prima nella finestra Utenti', p_email;
  end if;
  perform set_config('crm.utente_id', da::text, true);
  update utenza set auth_id = p_auth where lower(email) = lower(p_email) and auth_id is distinct from p_auth;
  insert into registro (utente_id, tabella, record_id, operazione, campo, valore_prima, valore_dopo)
  select da, 'utenza', z.id::text, 'modifica', 'accesso', '',
         case when p_creato then '(accesso creato dal superamministratore)' else '(password impostata dal superamministratore)' end
  from utenza z where lower(z.email) = lower(p_email);
end $$;
-- discrezione (§11.18 punto 6): niente più «N deal di altri»
create or replace function crm_deal_altri() returns table (tipo text, rif bigint, n integer) language sql stable security definer as $$
  select null::text, null::bigint, null::integer where false
$$;
-- il registro proprio (D2): le sue azioni e quelle degli altri sui deal che vede; con D2 «nessuno» niente
create or replace function crm_registro_mio()
returns table (id bigint, quando timestamptz, utente_id bigint, da_super boolean, tabella text, record_id text, operazione text, campo text, valore_prima text, valore_dopo text)
language plpgsql stable security definer as $$
declare io bigint := crm_io(); d2 text;
begin
  if io is null then return; end if;
  select z.d2_registro into d2 from utenza z where z.id = crm_utenza();
  if d2 = 'nessuno' then return; end if;
  return query
  with miei as (select d.id from deal d where crm_livello_deal_riga(d.id, d.responsabile_id, d.creato_da, d.pipeline_id, d.creato_il) >= 1),
  sup as (select persona_id from utenza where superadmin)
  select r.id, r.quando,
         case when r.utente_id in (select persona_id from sup) and r.utente_id <> io then null else r.utente_id end,
         coalesce(r.utente_id in (select persona_id from sup) and r.utente_id <> io, false),
         r.tabella, r.record_id, r.operazione, r.campo, r.valore_prima, r.valore_dopo
  from registro r
  where r.utente_id = io
     or (r.tabella = 'deal' and r.record_id ~ '^\d+$' and r.record_id::bigint in (select m.id from miei m))
     or (r.tabella = 'azione' and r.record_id ~ '^\d+$' and exists (select 1 from azione a where a.id = r.record_id::bigint and a.deal_id in (select m.id from miei m)))
     or (r.tabella in ('deal_collaboratore', 'deal_azienda', 'deal_contatto', 'deal_etichetta') and r.record_id like '{%'
         and ((r.record_id::jsonb ->> 'deal_id')::bigint in (select m.id from miei m)))
  order by r.id desc
  limit 6000;
end $$;

-- crm_salva: come nella 009, con le tabelle nuove che la pagina scrive
create or replace function crm_salva(ops jsonb) returns jsonb language plpgsql security invoker as $$
declare
  op jsonb; t text; v jsonb; k text; val jsonb; cols text; sel text; agg text; dove text; nid bigint; oid bigint; nver integer; nrig integer;
  tmp jsonb := '{}'; vers jsonb := '{}';
  con_id constant text[] := array['utente', 'utenza', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'recapito', 'indirizzo', 'valutazione', 'deal', 'azione', 'messaggio', 'eccezione'];   -- eccezione: «vista» (pagina, superadmin)
  con_ver constant text[] := array['utente', 'utenza', 'pipeline_categoria', 'pipeline', 'pipeline_stato', 'azienda', 'contatto', 'deal', 'azione'];
  senza_id constant text[] := array['utente_visibilita', 'utente_pipeline', 'utenza_persona', 'pipeline_accesso', 'ruolo_parete', 'deal_collaboratore', 'deal_azienda', 'deal_contatto',
                                    'deal_etichetta', 'azione_contatto', 'azione_azienda', 'azione_collegamento', 'azienda_contatto', 'rapporto_social', 'consenso', 'azienda_progetto'];
  prefisso constant jsonb := '{"deal": "DL-", "azione": "AC-", "azienda": "AZ-", "contatto": "CT-"}';
begin
  if crm_io() is null then raise exception 'ACCESSO: utente non riconosciuto'; end if;
  for op in select x from jsonb_array_elements(ops) x loop
    t := op ->> 't';
    if not (t = any (con_id) or t = any (senza_id)) then raise exception 'Tabella non ammessa: %', t; end if;
    v := '{}';
    for k, val in select key, value from jsonb_each(coalesce(op -> 'v', '{}')) loop
      if jsonb_typeof(val) = 'object' and val ? 'tmp' then
        if not tmp ? (val ->> 'tmp') then raise exception 'Riferimento sconosciuto: %', val ->> 'tmp'; end if;
        val := tmp -> (val ->> 'tmp') -> 'id';
      end if;
      v := v || jsonb_build_object(k, val);
    end loop;
    oid := (op ->> 'id')::bigint;
    if op ? 'idtmp' then
      if not tmp ? (op ->> 'idtmp') then raise exception 'Riferimento sconosciuto: %', op ->> 'idtmp'; end if;
      oid := (tmp -> (op ->> 'idtmp') ->> 'id')::bigint;
    end if;
    if op ->> 'op' = 'ins' then
      if prefisso ? t and not v ? 'codice' then
        v := v || jsonb_build_object('codice', (prefisso ->> t) || lpad(nextval('crm_seq_' || t)::text, 6, '0'));
      end if;
      select string_agg(quote_ident(key), ', '), string_agg('x.' || quote_ident(key), ', ') into cols, sel from jsonb_object_keys(v) key;
      if t = any (con_id) then
        execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) x returning id', t, cols, sel, t) into nid using v;
        if op ? 'tmp' then tmp := tmp || jsonb_build_object(op ->> 'tmp', jsonb_build_object('id', nid, 'codice', v ->> 'codice')); end if;
        if t = any (con_ver) then vers := vers || jsonb_build_object(t || ':' || nid, 1); end if;
      else
        select string_agg(quote_ident(key) || ' = excluded.' || quote_ident(key), ', ') into agg from jsonb_object_keys(v) key;
        execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) x on conflict on constraint %I do update set %s', t, cols, sel, t, t || '_pkey', agg) using v;
      end if;
    elsif op ->> 'op' = 'upd' then
      select string_agg(quote_ident(key) || ' = x.' || quote_ident(key), ', ') into cols from jsonb_object_keys(v) key;
      if cols is null then continue; end if;
      if t = any (con_id) then
        if t = any (con_ver) then
          execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x where r.id = $2 and ($3::int is null or r.versione = $3::int) returning r.versione', t, cols, t)
            into nver using v, oid, (op ->> 'ver')::int;
          if nver is null then
            execute format('select versione from %I where id = $1', t) into nver using oid;
            if nver is null then raise exception 'CONFLITTO: % % non trovato o non più visibile', t, oid; end if;
            if (op ->> 'ver') is not null and nver <> (op ->> 'ver')::int then raise exception 'CONFLITTO: % % cambiato da qualcun altro', t, oid; end if;
            raise exception 'PERMESSO: non puoi modificare % %', t, oid;
          end if;
          vers := vers || jsonb_build_object(t || ':' || oid, nver);
        else
          execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x where r.id = $2', t, cols, t) using v, oid;
          get diagnostics nrig = row_count; if nrig = 0 then raise exception 'CONFLITTO: % % non trovato', t, op ->> 'id'; end if;
        end if;
      else
        select string_agg('r.' || quote_ident(key) || ' is not distinct from y.' || quote_ident(key), ' and ') into dove from jsonb_object_keys(op -> 'k') key;
        execute format('update %I r set %s from jsonb_populate_record(null::%I, $1) x, jsonb_populate_record(null::%I, $2) y where %s', t, cols, t, t, dove) using v, op -> 'k';
        get diagnostics nrig = row_count; if nrig = 0 then raise exception 'CONFLITTO: riga di % non trovata', t; end if;
      end if;
    elsif op ->> 'op' = 'del' then
      if t = any (con_id) then
        execute format('delete from %I where id = $1', t) using oid;
      else
        select string_agg('r.' || quote_ident(key) || ' is not distinct from y.' || quote_ident(key), ' and ') into dove from jsonb_object_keys(v) key;
        execute format('delete from %I r using jsonb_populate_record(null::%I, $1) y where %s', t, t, dove) using v;
      end if;
      get diagnostics nrig = row_count;
      if nrig = 0 then raise exception 'CONFLITTO: % da eliminare non trovato (o non permesso)', t; end if;
    else
      raise exception 'Operazione sconosciuta: %', op ->> 'op';
    end if;
  end loop;
  return jsonb_build_object('tmp', tmp, 'ver', vers, 'ora', now());
end $$;

-- ---------- svuota cestino (2/12 notte, Paolo): solo il superadmin, ed è DEFINITIVO ----------
-- Cancella davvero deal, azioni, aziende e contatti eliminati (nel cestino) con ciò che vi è legato. Resta il registro (che segna ogni
-- riga cancellata con chi e quando). Gli altri ripristinano dal cestino, non lo svuotano.
create or replace function crm_svuota_cestino() returns jsonb language plpgsql security definer as $$
declare nd int; na int; nz int; nc int; dv bigint[];
begin
  if not crm_super() then raise exception 'PERMESSO: il cestino lo svuota solo il superadmin'; end if;
  dv := array(select id from deal where eliminato_il is not null);
  update deal set chiusura_azione_id = null where id = any(dv) and chiusura_azione_id is not null;
  update deal set chiusura_azione_id = null where chiusura_azione_id in (select id from azione where eliminata);
  update deal set copia_di_deal_id = null where copia_di_deal_id = any(dv);
  delete from messaggio where deal_id = any(dv);
  delete from eccezione where deal_id = any(dv);
  delete from azione where eliminata or deal_id = any(dv);
  get diagnostics na = row_count;
  delete from deal where id = any(dv);
  get diagnostics nd = row_count;
  delete from deal_azienda where azienda_id in (select id from azienda where eliminato_il is not null);
  delete from azione_azienda where azienda_id in (select id from azienda where eliminato_il is not null);
  delete from azienda where eliminato_il is not null;
  get diagnostics nz = row_count;
  delete from deal_contatto where contatto_id in (select id from contatto where eliminato_il is not null);
  delete from azione_contatto where contatto_id in (select id from contatto where eliminato_il is not null);
  delete from contatto where eliminato_il is not null;
  get diagnostics nc = row_count;
  return jsonb_build_object('deal', nd, 'azioni', na, 'aziende', nz, 'contatti', nc);
end $$;

-- ---------- chi può chiamare le funzioni ----------
do $$
declare f text;
begin
  foreach f in array array['crm_utenza_vera()', 'crm_utenza()', 'crm_mie_persone()', 'crm_livello_profilo_di(bigint, bigint)', 'crm_livello_profilo(bigint)',
    'crm_livello_ruoli_di(bigint, bigint, bigint)', 'crm_livello_deal_riga(bigint, bigint, bigint, bigint, timestamptz)', 'crm_livello_deal(bigint)',
    'crm_parete(integer, text)', 'crm_puo(bigint, text)', 'crm_gestisce_team(bigint)', 'crm_puo_creare_deal_in(bigint)', 'crm_modifica_anag(text, bigint, bigint)',
    'crm_modifica_azienda(bigint)', 'crm_modifica_contatto(bigint)', 'crm_anag_c(text)', 'crm_sotto_veto(bigint, bigint, text)', 'crm_veto(bigint)', 'crm_sblocca(bigint)',
    'crm_ruolo_dato(bigint, bigint, text, text)', 'crm_anag_elimina(bigint)', 'crm_svuota_cestino()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on function crm_accesso_impostato(text, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function crm_accesso_impostato(text, uuid, uuid, boolean) to service_role;
