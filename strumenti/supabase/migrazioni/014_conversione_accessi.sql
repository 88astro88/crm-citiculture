-- 014 · Modello nuovo degli accessi: CONVERSIONE DEI DATI (2/12/2026, MODELLO_E_REGOLE.md §11.18 punto 16)
-- Non cancella nulla: le colonne vecchie di «utente» restano come sono (ferme), si aggiungono le righe nuove.
--   1. Un'utenza per ogni persona che oggi entra nel CRM (auth_id), più il superadmin anche se non ha ancora l'accesso
--      (succede nello schema di prova). Marco (MF) oggi non ha accesso: resta solo persona (decisione di Paolo).
--   2. Il preset: superadmin → Superadmin; freelance → Freelance; admin → Admin; referente → Referente; gli altri (oggi «personalizzato»)
--      → Utente, ma con contatti e aziende «tutte» se oggi li vedevano tutti (nessuno perde nulla; segnato «modificato»).
--   3. Ogni utenza gestisce la propria persona. Il «controllo» di oggi (utente_visibilita) → l'utenza gestisce quella persona.
--      Le persone attive senza utenza sono affidate al superadmin (§11.18 punto 2.4).
--   4. Le pipeline assegnate di oggi (utente_pipeline) e quelle create da una persona → pipeline_accesso
--      (Referente: modifica; Freelance e pipeline create da lui: gestisce).
--   5. Gli «a supporto» di oggi restano a supporto (= Vede): è il valore di partenza della colonna ruolo (013).
select set_config('crm.registro', 'no', true);   -- la conversione è una migrazione, non un lavoro di qualcuno: non va nel registro riga per riga

-- 1. utenze
insert into utenza (persona_id, email, auth_id, attivo, preset, creato_da)
select u.id, u.email, u.auth_id, u.attivo,
       case when u.ruolo = 'superadmin' then 'superadmin' when u.codice = 'U-CM' then 'admin'   -- 2/12 notte (Paolo): Caterina è Admin
            when u.tipo_utente in ('admin', 'referente', 'freelance') then u.tipo_utente else 'utente' end,
       null
from utente u
where u.auth_id is not null or u.ruolo = 'superadmin';

-- 2. preset e interruttori
do $$
declare z record;
begin
  for z in select t.id, t.preset, u.anagrafiche_visibilita from utenza t join utente u on u.id = t.persona_id loop
    perform crm_applica_preset(z.id, z.preset);
    if z.preset = 'utente' and z.anagrafiche_visibilita = 'tutte' then
      update utenza set c1_anag_vede = 'tutte', modificato = true where id = z.id;
    end if;
  end loop;
end $$;

-- 3. utenze ↔ persone
insert into utenza_persona (utenza_id, persona_id) select id, persona_id from utenza;
insert into utenza_persona (utenza_id, persona_id)
select t.id, v.responsabile_id from utente_visibilita v join utenza t on t.persona_id = v.utente_id
on conflict do nothing;
insert into utenza_persona (utenza_id, persona_id)
select (select id from utenza where superadmin), u.id from utente u
where u.attivo and not exists (select 1 from utenza_persona x where x.persona_id = u.id) and exists (select 1 from utenza where superadmin)
on conflict do nothing;

-- 4. pipeline assegnate
insert into pipeline_accesso (utenza_id, pipeline_id, livello, dato_da_super)
select t.id, x.pipeline_id, case when t.preset = 'freelance' then 'gestisce' else 'modifica' end, true
from utente_pipeline x join utenza t on t.persona_id = x.utente_id
on conflict do nothing;
insert into pipeline_accesso (utenza_id, pipeline_id, livello, dato_da_super)
select t.id, p.id, 'gestisce', false from pipeline p join utenza t on t.persona_id = p.creato_da
where not t.superadmin
on conflict (utenza_id, pipeline_id) do update set livello = 'gestisce';

-- traccia unica nel registro
insert into registro (utente_id, tabella, record_id, operazione, campo, valore_prima, valore_dopo)
values ((select persona_id from utenza where superadmin), 'utenza', '-', 'modifica', 'conversione',
        '', 'Modello nuovo degli accessi (migrazione 014): ' || (select count(*) from utenza) || ' utenze, '
            || (select count(*) from utenza_persona) || ' persone gestite, ' || (select count(*) from pipeline_accesso) || ' pipeline assegnate');
select set_config('crm.registro', '', true);
