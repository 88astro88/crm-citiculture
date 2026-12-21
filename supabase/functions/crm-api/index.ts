// CRM Citiculture — API e MCP (21/12/2026, voce 81; migrazione 029). Funzione dei server di Supabase «crm-api».
// Paolo, 21/12: le chiavi le crea solo il superamministratore; con la chiave si può anche eliminare (nel cestino) e cambiare lo stato di un deal.
//
// Due modi di chiamarla, con la stessa chiave personale (si crea nel CRM: Impostazioni › «Chiavi API e MCP»):
//   API     POST .../functions/v1/crm-api          corpo JSON {op, ...argomenti}         risposta JSON {ok, ...} o {errore}
//   MCP     POST .../functions/v1/crm-api/mcp      JSON-RPC 2.0 del Model Context Protocol (initialize, tools/list, tools/call, ping)
// La chiave viaggia nell'intestazione «Authorization: Bearer crm_…» (o «x-crm-chiave»); per i client che non sanno mandare
// intestazioni (connettori personalizzati di claude.ai) anche nell'indirizzo, «?chiave=crm_…». Lo schema: «?schema=prova» o
// {schema} nel corpo (public, prova, collaudo; di base public).
//
// Come lavora: crm_api_accesso controlla la chiave, l'utenza, D7 e il tetto giornaliero, e conta la chiamata. Poi, in una transazione,
// la funzione si presenta al database COME quell'account (ruolo authenticated, request.jwt.claims): valgono le regole riga per riga della
// pagina, le scritture passano da crm_salva come quelle della pagina, e il registro le firma a nome di chi possiede la chiave.
// Operazioni a elenco chiuso (OPS qui sotto): niente accesso libero alle tabelle. Eliminare = nel cestino, come dalla pagina.
// Collegamento al database: SUPABASE_DB_URL (lo dà Supabase alle funzioni). Impostazione nel pannello: «Verify JWT» SPENTO.
import postgres from "npm:postgres@3.4.5";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-crm-chiave, mcp-protocol-version, mcp-session-id",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const SCHEMI = ["public", "prova", "collaudo"];
const VERSIONE = "2";
type Tx = postgres.TransactionSql;
type Arg = Record<string, unknown>;
class Errore extends Error {}
const no = (m: string): never => { throw new Errore(m); };
const testo = (v: unknown) => (v == null ? "" : String(v)).trim();
const elenco = (v: unknown): string[] => (Array.isArray(v) ? v : v == null || v === "" ? [] : String(v).split(/[;,]\s*/)).map(testo).filter(Boolean);
const rows = async (tx: Tx, sql: string, p: unknown[] = []) => await tx.unsafe(sql, p as never[]) as unknown as Record<string, unknown>[];
const one = async (tx: Tx, sql: string, p: unknown[] = []) => (await rows(tx, sql, p))[0] || null;

/* ---------- come si trovano le cose ---------- */
async function persona(tx: Tx, v: unknown, base: number): Promise<number> {
  const t = testo(v); if (!t || /^(me|io)$/i.test(t)) return base;
  const r = await one(tx, "select id from utente where attivo and (upper(sigla) = upper($1) or lower(nome) = lower($1) or codice = $1) limit 1", [t]);
  return r ? Number(r.id) : no("Persona sconosciuta: «" + t + "» (scrivi la sigla o nome e cognome)");
}
async function dealId(tx: Tx, cod: unknown): Promise<Record<string, unknown>> {
  const c = testo(cod); if (!c) no("Manca il codice del deal (DL-…)");
  return await one(tx, "select d.id, d.codice, d.titolo, d.pipeline_id from deal d where d.eliminato_il is null and d.codice = upper($1)", [c]) || no("Deal " + c + " non trovato o non visibile");
}
async function schedaId(tx: Tx, tab: "contatto" | "azienda", cod: unknown): Promise<number> {
  const c = testo(cod); if (!c) no("Manca il codice");
  const r = await one(tx, `select id from ${tab} where eliminato_il is null and codice = upper($1)`, [c]);
  return r ? Number(r.id) : no((tab === "contatto" ? "Contatto " : "Azienda ") + c + " non trovato o non visibile");
}
async function tipoAz(tx: Tx, v: unknown) {
  const t = testo(v); if (!t) no("Manca il tipo dell'azione (per esempio Email, Telefonata, Meeting, Nota)");
  return await one(tx, "select codice, nome, comunicazione from azione_tipo where attivo and not sistema and (codice = lower($1) or lower(nome) = lower($1)) limit 1", [t])
    || no("Tipo di azione sconosciuto: «" + t + "». Tipi: " + (await rows(tx, "select string_agg(nome, ', ' order by ordine) n from azione_tipo where attivo and not sistema"))[0].n);
}
// «AAAA-MM-GG» o «AAAA-MM-GG HH:MM», ora di Roma → {quando (ISO), solo_data}
async function quando(tx: Tx, v: unknown, obbl = true) {
  const t = testo(v); if (!t) { if (obbl) no("Manca la data (AAAA-MM-GG, con l'ora facoltativa HH:MM)"); return null; }
  const m = t.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?$/); if (!m) no("Data non valida: «" + t + "» (AAAA-MM-GG oppure AAAA-MM-GG HH:MM)");
  const r = await one(tx, "select (($1::text || ' ' || $2::text)::timestamp at time zone 'Europe/Rome') q, (($1::text || ' ' || $2::text)::timestamp at time zone 'Europe/Rome') <= now() passata, $1::date > (now() at time zone 'Europe/Rome')::date futuro", [m![1], m![2] || "09:00"]);
  return { quando: r!.q, solo_data: !m![2], passata: !!r!.passata, futuro: !!r!.futuro };   // futuro = un giorno dopo oggi (il database non vuole completate lì)
}
async function salva(tx: Tx, ops: unknown[]) {
  return (await one(tx, "select crm_salva($1::text::jsonb) r", [JSON.stringify(ops)]))!.r as { tmp?: Record<string, { id: number; codice: string }> };
}

/* ---------- le operazioni ---------- */
type Op = { d: string; p: Record<string, [string, string, boolean?]>; scrive?: boolean; f: (tx: Tx, a: Arg, io: number) => Promise<unknown> };
const OPS: Record<string, Op> = {
  chi_sono: { d: "Chi sta usando la chiave: persona, sigla, ruolo nel CRM.", p: {},
    f: async (tx) => await one(tx, "select u.codice, u.nome, u.sigla, crm_ruolo() ruolo from utente u where u.id = crm_io()") },

  pipeline: { d: "Le pipeline che vedi, con i loro stati in ordine (nome, esito aperto/vinto/perso; il primo aperto è Prospect).", p: {},
    f: async (tx) => await rows(tx, `select p.nome, p.speciale non_assegnati,
        (select json_agg(json_build_object('stato', s.nome, 'esito', s.tipo, 'ruolo', s.ruolo) order by s.ordine) from pipeline_stato s where s.pipeline_id = p.id) stati
        from pipeline p where p.attiva order by p.ordine, p.id`) },

  persone: { d: "Le persone del CRM (nome, sigla): servono per responsabile e assegnata_a.", p: {},
    f: async (tx) => await rows(tx, "select nome, sigla from utente where attivo order by nome") },

  cerca: { d: "Cerca deal, contatti e aziende per testo (nome, codice, email, dominio). Restituisce al massimo 'limite' risultati per tipo.",
    p: { testo: ["string", "Testo da cercare", true], cosa: ["string", "deal, contatto, azienda o tutto (di base tutto)"], limite: ["number", "Risultati per tipo, massimo 50 (di base 20)"] },
    f: async (tx, a) => {
      const t = testo(a.testo); if (t.length < 2) no("Scrivi almeno 2 caratteri");
      const cosa = testo(a.cosa) || "tutto", lim = Math.min(50, Math.max(1, Number(a.limite) || 20)), like = "%" + t.replace(/[%_\\]/g, (c) => "\\" + c) + "%", out: Record<string, unknown> = {};
      if (cosa === "tutto" || cosa === "deal") out.deal = await rows(tx, `select d.codice, d.titolo, p.nome pipeline, s.nome stato, s.tipo esito, r.nome responsabile
          from deal d join pipeline p on p.id = d.pipeline_id join pipeline_stato s on s.id = d.stato_id left join utente r on r.id = d.responsabile_id
          where d.eliminato_il is null and (d.titolo ilike $1 or d.codice ilike $1
            or exists (select 1 from deal_azienda x join azienda z on z.id = x.azienda_id where x.deal_id = d.id and z.nome ilike $1))
          order by d.titolo limit $2`, [like, lim]);
      if (cosa === "tutto" || cosa === "contatto") out.contatti = await rows(tx, `select c.codice, btrim(coalesce(c.nome,'') || ' ' || coalesce(c.cognome,'')) nome,
          (select z.nome from azienda_contatto x join azienda z on z.id = x.azienda_id where x.contatto_id = c.id order by x.principale desc limit 1) azienda,
          (select r.valore from recapito r where r.contatto_id = c.id and r.tipo = 'email' order by r.principale desc, r.id limit 1) email
          from contatto c where c.eliminato_il is null and (btrim(coalesce(c.nome,'') || ' ' || coalesce(c.cognome,'')) ilike $1 or c.codice ilike $1
            or exists (select 1 from recapito r where r.contatto_id = c.id and r.valore ilike $1))
          order by 2 limit $2`, [like, lim]);
      if (cosa === "tutto" || cosa === "azienda") out.aziende = await rows(tx, `select z.codice, z.nome, z.domini,
          (select i.citta from indirizzo i where i.azienda_id = z.id limit 1) citta
          from azienda z where z.eliminato_il is null and (z.nome ilike $1 or z.codice ilike $1 or array_to_string(z.domini, ' ') ilike $1
            or exists (select 1 from recapito r where r.azienda_id = z.id and r.valore ilike $1))
          order by z.nome limit $2`, [like, lim]);
      return out;
    } },

  deal: { d: "La scheda di un deal: pipeline, stato, team, aziende, contatti con email, ultime 50 azioni.",
    p: { codice: ["string", "Codice del deal, DL-…", true] },
    f: async (tx, a) => {
      const d = await dealId(tx, a.codice);
      const s = await one(tx, `select d.codice, d.titolo, p.nome pipeline, s.nome stato, s.tipo esito, r.nome responsabile, d.descrizione, d.origine,
          d.obiettivo_eur, d.scadenza, d.standby, d.standby_motivo, to_char(d.stato_dal at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI') nello_stato_dal,
          to_char(d.chiusa_il at time zone 'Europe/Rome', 'YYYY-MM-DD') chiuso_il, d.chiusura_motivo, d.chiusura_importo,
          (select json_agg(json_build_object('nome', u.nome, 'ruolo', c.ruolo)) from deal_collaboratore c join utente u on u.id = c.utente_id where c.deal_id = d.id) team,
          (select json_agg(json_build_object('codice', z.codice, 'nome', z.nome) order by x.ordine) from deal_azienda x join azienda z on z.id = x.azienda_id where x.deal_id = d.id and z.eliminato_il is null) aziende,
          (select json_agg(json_build_object('codice', c.codice, 'nome', btrim(coalesce(c.nome,'') || ' ' || coalesce(c.cognome,'')), 'principale', x.principale,
             'email', (select r.valore from recapito r where r.contatto_id = c.id and r.tipo = 'email' order by r.principale desc, r.id limit 1)) order by x.principale desc, x.ordine)
             from deal_contatto x join contatto c on c.id = x.contatto_id where x.deal_id = d.id and c.eliminato_il is null) contatti
          from deal d join pipeline p on p.id = d.pipeline_id join pipeline_stato s on s.id = d.stato_id left join utente r on r.id = d.responsabile_id where d.id = $1`, [d.id]);
      const az = await rows(tx, `select a.codice, t.nome tipo, a.direzione, to_char(a.quando at time zone 'Europe/Rome', case when a.solo_data then 'YYYY-MM-DD' else 'YYYY-MM-DD HH24:MI' end) quando,
          case a.stato when 'da_fare' then 'da fare' else a.stato end stato, u.nome assegnata_a, a.oggetto, left(a.descrizione, 500) descrizione,
          (select string_agg(g.codice, '; ') from azione_collegamento k join azione g on g.id = k.gestisce_azione_id where k.azione_id = a.id) gestisce
          from azione a left join azione_tipo t on t.codice = a.tipo left join utente u on u.id = a.assegnata_a
          where a.deal_id = $1 and not a.eliminata order by a.quando desc limit 50`, [d.id]);
      return { ...s, azioni: az };
    } },

  contatto: { d: "La scheda di un contatto: recapiti, aziende, deal.", p: { codice: ["string", "Codice del contatto, CT-…", true] },
    f: async (tx, a) => {
      const id = await schedaId(tx, "contatto", a.codice);
      return await one(tx, `select c.codice, c.nome, c.cognome, c.saluto, c.lingue, c.priorita_dato priorita, c.non_reinviare, c.non_reinviare_motivo, c.descrizione, c.note, c.fonte,
          (select json_agg(json_build_object('tipo', r.tipo, 'valore', r.valore, 'principale', r.principale) order by r.tipo, r.principale desc) from recapito r where r.contatto_id = c.id) recapiti,
          (select json_agg(json_build_object('codice', z.codice, 'nome', z.nome, 'ruolo', x.ruolo, 'principale', x.principale)) from azienda_contatto x join azienda z on z.id = x.azienda_id where x.contatto_id = c.id and z.eliminato_il is null) aziende,
          (select json_agg(json_build_object('codice', d.codice, 'titolo', d.titolo)) from deal_contatto x join deal d on d.id = x.deal_id where x.contatto_id = c.id and d.eliminato_il is null) deal
          from contatto c where c.id = $1`, [id]);
    } },

  azienda: { d: "La scheda di un'azienda: domini, recapiti, indirizzo, contatti, deal.", p: { codice: ["string", "Codice dell'azienda, AZ-…", true] },
    f: async (tx, a) => {
      const id = await schedaId(tx, "azienda", a.codice);
      return await one(tx, `select z.codice, z.nome, z.tipo, z.settore, z.dimensione, z.domini, z.descrizione, z.note, z.fonte,
          (select json_agg(json_build_object('tipo', r.tipo, 'valore', r.valore, 'principale', r.principale)) from recapito r where r.azienda_id = z.id) recapiti,
          (select json_build_object('via', i.via, 'cap', i.cap, 'citta', i.citta, 'provincia', i.provincia) from indirizzo i where i.azienda_id = z.id limit 1) indirizzo,
          (select json_agg(json_build_object('codice', c.codice, 'nome', btrim(coalesce(c.nome,'') || ' ' || coalesce(c.cognome,'')), 'ruolo', x.ruolo)) from azienda_contatto x join contatto c on c.id = x.contatto_id where x.azienda_id = z.id and c.eliminato_il is null) contatti,
          (select json_agg(json_build_object('codice', d.codice, 'titolo', d.titolo)) from deal_azienda x join deal d on d.id = x.deal_id where x.azienda_id = z.id and d.eliminato_il is null) deal
          from azienda z where z.id = $1`, [id]);
    } },

  agenda: { d: "Le azioni da fare (o fatte) in un periodo: di base le tue da fare dei prossimi 14 giorni, comprese quelle in ritardo.",
    p: { da: ["string", "Dal giorno AAAA-MM-GG (di base: tutte le precedenti, cioè anche quelle in ritardo)"], a: ["string", "Al giorno AAAA-MM-GG (di base: fra 14 giorni)"],
         stato: ["string", "da fare, completata o tutte (di base da fare)"], di: ["string", "Di chi: me (di base), una sigla o tutti"] },
    f: async (tx, a, io) => {
      const st = testo(a.stato) || "da fare", chi = testo(a.di) || "me";
      const pid = /^tutti$/i.test(chi) ? null : await persona(tx, chi, io);
      return await rows(tx, `select a.codice, t.nome tipo, a.direzione, to_char(a.quando at time zone 'Europe/Rome', case when a.solo_data then 'YYYY-MM-DD' else 'YYYY-MM-DD HH24:MI' end) quando,
          case a.stato when 'da_fare' then 'da fare' else a.stato end stato, a.oggetto, left(a.descrizione, 300) descrizione, d.codice deal, d.titolo deal_titolo, u.nome assegnata_a
          from azione a join deal d on d.id = a.deal_id and d.eliminato_il is null left join azione_tipo t on t.codice = a.tipo left join utente u on u.id = a.assegnata_a
          where not a.eliminata and a.tipo <> 'forz'
            and ($1::date is null or (a.quando at time zone 'Europe/Rome')::date >= $1::date)
            and (a.quando at time zone 'Europe/Rome')::date <= coalesce($2::date, (now() at time zone 'Europe/Rome')::date + 14)
            and ($3 = 'tutte' or a.stato = case $3 when 'completata' then 'completata' else 'da_fare' end)
            and ($4::bigint is null or a.assegnata_a = $4::bigint)
          order by a.quando limit 300`, [testo(a.da) || null, testo(a.a) || null, st, pid]);
    } },

  crea_azione: { scrive: true, d: "Registra un'azione su un deal (mail, telefonata, LinkedIn, meeting, nota…). Nel passato o adesso è completata; nel futuro è da fare. Restituisce il codice AC-….",
    p: { deal: ["string", "Codice del deal, DL-…", true], tipo: ["string", "Tipo di azione (nome o codice: Email, Telefonata, Meeting, Nota, …; vedi Valori ammessi dell'export)", true],
         quando: ["string", "AAAA-MM-GG oppure AAAA-MM-GG HH:MM, ora di Roma", true], direzione: ["string", "Per le comunicazioni: uscita (di base) o entrata"],
         stato: ["string", "da fare o completata (di base: dipende dalla data)"], oggetto: ["string", "Oggetto (mail, inviti)"], descrizione: ["string", "Testo"],
         contatti: ["string", "Codici dei contatti coinvolti, separati da ; (di base il contatto principale del deal)"], gestisce: ["string", "Codici delle azioni precedenti a cui risponde o dà seguito, separati da ;"],
         assegnata_a: ["string", "Sigla o nome della persona (di base chi usa la chiave)"] },
    f: async (tx, a, io) => {
      const d = await dealId(tx, a.deal), t = await tipoAz(tx, a.tipo), q = (await quando(tx, a.quando))!;
      const dir = t!.comunicazione ? (testo(a.direzione) || "uscita").toLowerCase() : null;
      if (dir && dir !== "uscita" && dir !== "entrata") no("Direzione: uscita o entrata");
      let st = testo(a.stato).toLowerCase() || (q.passata || dir === "entrata" || (q.solo_data && !q.futuro) ? "completata" : "da fare");
      st = st === "da fare" || st === "da_fare" ? "da_fare" : st === "completata" ? "completata" : no("Stato: da fare o completata");
      if (dir === "entrata") st = "completata";
      if (st === "completata" && (q.futuro || (!q.passata && !q.solo_data))) no("Un'azione completata non può stare nel futuro");
      const v: Arg = { tipo: t!.codice, direzione: dir, quando: q.quando, solo_data: q.solo_data, deal_id: d.id, assegnata_a: await persona(tx, a.assegnata_a, io), autore: io,
        oggetto: testo(a.oggetto) || null, descrizione: testo(a.descrizione) || null, stato: st, completata_il: st === "completata" ? new Date().toISOString() : null, origine: "manuale" };
      const ops: unknown[] = [{ t: "azione", op: "ins", tmp: "az", v }];
      let ct = elenco(a.contatti);
      if (!ct.length) ct = (await rows(tx, "select c.codice from deal_contatto x join contatto c on c.id = x.contatto_id where x.deal_id = $1 and c.eliminato_il is null order by x.principale desc, x.ordine limit 1", [d.id])).map((r) => String(r.codice));
      for (const c of ct) ops.push({ t: "azione_contatto", op: "ins", v: { azione_id: { tmp: "az" }, contatto_id: await schedaId(tx, "contatto", c) } });
      for (const r of await rows(tx, "select azienda_id from deal_azienda where deal_id = $1", [d.id])) ops.push({ t: "azione_azienda", op: "ins", v: { azione_id: { tmp: "az" }, azienda_id: r.azienda_id } });
      for (const g of elenco(a.gestisce)) {
        const x = await one(tx, "select id from azione where codice = upper($1) and deal_id = $2 and not eliminata", [g, d.id]) || no("Azione " + g + " non trovata su questo deal");
        ops.push({ t: "azione_collegamento", op: "ins", v: { azione_id: { tmp: "az" }, gestisce_azione_id: x.id } });
      }
      const r = await salva(tx, ops);
      return { codice: r.tmp!.az.codice, deal: d.codice, stato: st === "da_fare" ? "da fare" : "completata" };
    } },

  completa_azione: { scrive: true, d: "Segna come completata un'azione da fare (di base con la sua data; con 'quando' alla data scelta).",
    p: { codice: ["string", "Codice dell'azione, AC-…", true], quando: ["string", "Quando è stata fatta, AAAA-MM-GG [HH:MM] (facoltativo)"] },
    f: async (tx, a) => {
      const x = await one(tx, "select id, versione, stato from azione where codice = upper($1) and not eliminata", [testo(a.codice)]) || no("Azione " + testo(a.codice) + " non trovata o non visibile");
      if (x.stato === "completata") return { codice: testo(a.codice).toUpperCase(), stato: "completata", nota: "era già completata" };
      const v: Arg = { stato: "completata", completata_il: new Date().toISOString() }, q = await quando(tx, a.quando, false);
      if (q) { if (q.futuro || (!q.passata && !q.solo_data)) no("Un'azione completata non può stare nel futuro"); v.quando = q.quando; v.solo_data = q.solo_data; }
      await salva(tx, [{ t: "azione", op: "upd", id: x.id, ver: x.versione, v }]);
      return { codice: testo(a.codice).toUpperCase(), stato: "completata" };
    } },

  cambia_stato: { scrive: true, d: "Cambia lo stato di un deal nella sua pipeline (per esempio Attivati, Vinto, Perso). Per chiudere (vinto o perso) serve il motivo, per il vinto anche la cifra (anche 0); per riaprire un deal chiuso serve il motivo, che resta nello storico come «Revisione».",
    p: { deal: ["string", "Codice del deal, DL-…", true], stato: ["string", "Nome dello stato nella pipeline del deal (vedi «pipeline»)", true],
         motivo: ["string", "Perché: obbligatorio per chiudere e per riaprire"], importo: ["number", "Cifra in euro, per il vinto"] },
    f: async (tx, a, io) => {
      const d = await dealId(tx, a.deal);
      const x = (await one(tx, "select d.versione, d.stato_id, s.tipo, s.nome from deal d join pipeline_stato s on s.id = d.stato_id where d.id = $1", [d.id]))!;
      const n = await one(tx, "select id, nome, tipo from pipeline_stato where pipeline_id = $1 and lower(nome) = lower($2)", [d.pipeline_id, testo(a.stato)])
        || no("Stato «" + testo(a.stato) + "» non c'è nella pipeline di questo deal. Stati: " + (await one(tx, "select string_agg(nome, ', ' order by ordine) n from pipeline_stato where pipeline_id = $1", [d.pipeline_id]))!.n);
      if (n.id === x.stato_id) return { deal: d.codice, stato: n.nome, nota: "era già in questo stato" };
      const mot = testo(a.motivo), ora = new Date().toISOString(), v: Arg = { stato_id: n.id, stato_dal: ora }, ops: unknown[] = [];
      if (x.tipo !== "aperto" && !mot) no("Per " + (n.tipo === "aperto" ? "riaprire" : "cambiare l'esito di") + " un deal " + (x.tipo === "vinto" ? "vinto" : "perso") + " serve il motivo");
      if (n.tipo === "aperto") {
        if (x.tipo !== "aperto") Object.assign(v, { chiusura_motivo: null, chiusura_importo: null, chiusa_il: null, stato_prima_chiusura_id: null, chiusura_azione_id: null });
      } else {
        if (!mot) no("Per chiudere il deal serve il motivo");
        const imp = a.importo == null || a.importo === "" ? null : Number(a.importo);
        if (n.tipo === "vinto" && (imp == null || isNaN(imp))) no("Per il vinto serve la cifra in euro (anche 0)");
        Object.assign(v, { chiusura_motivo: mot.slice(0, 300), chiusa_il: ora, chiusura_importo: n.tipo === "vinto" ? imp : null, standby: false, standby_motivo: null });
        if (x.tipo === "aperto") v.stato_prima_chiusura_id = x.stato_id;
      }
      if (x.tipo !== "aperto")   // come la pagina (registraForz): la forzatura di un deal chiuso resta nello storico come «Revisione»
        ops.push({ t: "azione", op: "ins", v: { tipo: "forz", quando: ora, deal_id: d.id, autore: io, assegnata_a: io, stato: "completata", completata_il: ora, origine: "sistema",
          revisione_casistica: "chiuso", revisione_da: "«" + x.nome + "»", revisione_a: "«" + n.nome + "»", modalita: "Da «" + x.nome + "» a «" + n.nome + "»", descrizione: mot,
          oggetto: n.tipo === "aperto" ? (x.tipo === "vinto" ? "Deal riaperto dopo la vittoria" : "Deal riaperto dopo il fail") : "Esito cambiato su deal chiuso" } });
      ops.unshift({ t: "deal", op: "upd", id: d.id, ver: x.versione, v });
      await salva(tx, ops);
      return { deal: d.codice, stato: n.nome, prima: x.nome };
    } },

  elimina: { scrive: true, d: "Mette nel cestino del CRM un deal, un'azione, un contatto o un'azienda (si può ripristinare dal cestino). Serve il motivo.",
    p: { codice: ["string", "Codice: DL-…, AC-…, CT-… o AZ-…", true], motivo: ["string", "Perché lo elimini (resta nel cestino)", true] },
    f: async (tx, a, io) => {
      const c = testo(a.codice).toUpperCase(), mot = testo(a.motivo); if (!mot) no("Serve il motivo dell'eliminazione");
      const T: Record<string, [string, string]> = { "DL-": ["deal", "eliminato"], "AC-": ["azione", "eliminata"], "CT-": ["contatto", "eliminato"], "AZ-": ["azienda", "eliminato"] };
      const [tab, pre] = T[c.slice(0, 3)] || no("Il codice comincia con DL-, AC-, CT- o AZ-");
      const del = tab === "azione" ? "not eliminata" : "eliminato_il is null";
      const x = await one(tx, `select id, versione from ${tab} where codice = $1 and ${del}`, [c]) || no(c + " non trovato, non visibile o già nel cestino");
      const ora = new Date().toISOString(), v: Arg = tab === "azione" ? { eliminata: true } : {};
      v[pre + "_il"] = ora; v[pre + "_da"] = io; v[pre + "_motivo"] = mot.slice(0, 300);
      await salva(tx, [{ t: tab, op: "upd", id: x.id, ver: x.versione, v }]);
      return { codice: c, cestino: true };
    } },

  crea_contatto: { scrive: true, d: "Crea un contatto, collegato alla sua azienda e (se dato) a un deal. Se l'email c'è già nel CRM non lo crea e restituisce il contatto esistente.",
    p: { nome: ["string", "Nome"], cognome: ["string", "Cognome (serve almeno nome o cognome)"], azienda: ["string", "Codice dell'azienda, AZ-…"], ruolo: ["string", "Ruolo in azienda"],
         email: ["string", "Email"], cellulare: ["string", "Cellulare"], telefono: ["string", "Telefono"], linkedin: ["string", "Indirizzo del profilo LinkedIn"],
         deal: ["string", "Codice del deal a cui collegarlo, DL-…"], note: ["string", "Note"], fonte: ["string", "Da dove arriva il dato"] },
    f: async (tx, a) => {
      const nome = testo(a.nome), cogn = testo(a.cognome), em = testo(a.email).toLowerCase();
      if (!nome && !cogn) no("Serve almeno il nome o il cognome");
      if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) no("Email non valida: " + em);
      if (em) { const e = await one(tx, "select c.codice from recapito r join contatto c on c.id = r.contatto_id where c.eliminato_il is null and lower(r.valore) = $1 limit 1", [em]); if (e) return { esiste: true, codice: e.codice, nota: "c'è già un contatto con questa email" }; }
      const ops: unknown[] = [{ t: "contatto", op: "ins", tmp: "ct", v: { nome: nome || null, cognome: cogn || null, note: testo(a.note) || null, fonte: testo(a.fonte) || null } }];
      const rec = (tipo: string, val: string) => { if (val) ops.push({ t: "recapito", op: "ins", v: { contatto_id: { tmp: "ct" }, tipo, valore: val, principale: true } }); };
      rec("email", em); rec("cell", testo(a.cellulare)); rec("tel", testo(a.telefono)); rec("linkedin", testo(a.linkedin));
      if (testo(a.azienda)) ops.push({ t: "azienda_contatto", op: "ins", v: { azienda_id: await schedaId(tx, "azienda", a.azienda), contatto_id: { tmp: "ct" }, ruolo: testo(a.ruolo) || null, principale: true, attivo: true } });
      let d: Record<string, unknown> | null = null;
      if (testo(a.deal)) {
        d = await dealId(tx, a.deal);
        const n = await one(tx, "select count(*)::int n from deal_contatto where deal_id = $1", [d.id]);
        ops.push({ t: "deal_contatto", op: "ins", v: { deal_id: d.id, contatto_id: { tmp: "ct" }, principale: n!.n === 0, ordine: n!.n } });
      }
      const r = await salva(tx, ops);
      return { codice: r.tmp!.ct.codice, deal: d ? d.codice : null };
    } },

  crea_azienda: { scrive: true, d: "Crea un'azienda. Se esiste già un'azienda con lo stesso nome o lo stesso dominio non la crea e restituisce quella esistente.",
    p: { nome: ["string", "Nome dell'azienda", true], tipo: ["string", "Cliente, Prospect, Fornitore, Partner o Istituzione"], settore: ["string", "Settore"],
         domini: ["string", "Domini email senza @, separati da ;"], sito: ["string", "Sito web"], email_generica: ["string", "Casella generica (info@…)"], telefono: ["string", "Centralino"],
         via: ["string", "Via"], cap: ["string", "CAP"], citta: ["string", "Città"], provincia: ["string", "Sigla della provincia"], note: ["string", "Note"], fonte: ["string", "Da dove arriva il dato"] },
    f: async (tx, a) => {
      const nome = testo(a.nome); if (!nome) no("Serve il nome");
      const dom = elenco(a.domini).map((x) => x.toLowerCase().replace(/^.*@/, "").replace(/^www\./, ""));
      const e = await one(tx, "select codice, nome from azienda where eliminato_il is null and (lower(btrim(nome)) = lower($1) or domini && $2::text[]) limit 1", [nome, dom]);
      if (e) return { esiste: true, codice: e.codice, nome: e.nome, nota: "c'è già un'azienda con questo nome o dominio" };
      const tipo = testo(a.tipo); if (tipo && !["Cliente", "Prospect", "Fornitore", "Partner", "Istituzione"].includes(tipo)) no("Tipo: Cliente, Prospect, Fornitore, Partner o Istituzione");
      const ops: unknown[] = [{ t: "azienda", op: "ins", tmp: "az", v: { nome, tipo: tipo || null, settore: testo(a.settore) || null, domini: dom, note: testo(a.note) || null, fonte: testo(a.fonte) || null } }];
      const rec = (t: string, val: string) => { if (val) ops.push({ t: "recapito", op: "ins", v: { azienda_id: { tmp: "az" }, tipo: t, valore: val, principale: true } }); };
      rec("sito", testo(a.sito)); rec("email_gen", testo(a.email_generica).toLowerCase()); rec("centr", testo(a.telefono));
      if (testo(a.citta) || testo(a.via) || testo(a.provincia)) ops.push({ t: "indirizzo", op: "ins", v: { azienda_id: { tmp: "az" }, via: testo(a.via) || null, cap: testo(a.cap) || null, citta: testo(a.citta) || null, provincia: testo(a.provincia).toUpperCase() || null, paese: "Italia" } });
      const r = await salva(tx, ops);
      return { codice: r.tmp!.az.codice };
    } },

  crea_deal: { scrive: true, d: "Crea un deal in una pipeline, nello stato Prospect, con la sua azienda e il contatto principale.",
    p: { titolo: ["string", "Nome del deal", true], pipeline: ["string", "Nome esatto della pipeline", true], azienda: ["string", "Codice dell'azienda, AZ-…"],
         contatto: ["string", "Codice del contatto principale, CT-…"], responsabile: ["string", "Sigla o nome (di base chi usa la chiave)"], descrizione: ["string", "Descrizione"] },
    f: async (tx, a, io) => {
      const tit = testo(a.titolo); if (!tit) no("Serve il nome del deal");
      const p = await one(tx, "select p.id, (select s.id from pipeline_stato s where s.pipeline_id = p.id and s.ruolo = 'prospect') stato from pipeline p where p.attiva and lower(p.nome) = lower($1)", [testo(a.pipeline)])
        || no("Pipeline «" + testo(a.pipeline) + "» non trovata o non visibile");
      const ops: unknown[] = [{ t: "deal", op: "ins", tmp: "dl", v: { titolo: tit, pipeline_id: p.id, stato_id: p.stato, responsabile_id: await persona(tx, a.responsabile, io), creato_da: io, descrizione: testo(a.descrizione) || null } }];
      if (testo(a.azienda)) ops.push({ t: "deal_azienda", op: "ins", v: { deal_id: { tmp: "dl" }, azienda_id: await schedaId(tx, "azienda", a.azienda), ordine: 0 } });
      if (testo(a.contatto)) ops.push({ t: "deal_contatto", op: "ins", v: { deal_id: { tmp: "dl" }, contatto_id: await schedaId(tx, "contatto", a.contatto), principale: true, ordine: 0 } });
      const r = await salva(tx, ops);
      return { codice: r.tmp!.dl.codice, stato: "Prospect" };
    } },

  aggiungi_recapito: { scrive: true, d: "Aggiunge un recapito (email, cellulare, telefono, centralino, linkedin, sito, email generica, altro) a un contatto o a un'azienda.",
    p: { scheda: ["string", "Codice del contatto (CT-…) o dell'azienda (AZ-…)", true], tipo: ["string", "email, email_gen, cell, tel, centr, sito, linkedin, altro", true],
         valore: ["string", "Il recapito", true], principale: ["boolean", "Diventa il principale del suo tipo (di base no)"] },
    f: async (tx, a) => {
      const cod = testo(a.scheda).toUpperCase(), tab = cod.startsWith("CT-") ? "contatto" : cod.startsWith("AZ-") ? "azienda" : no("La scheda è un codice CT-… o AZ-…");
      const ALIAS: Record<string, string> = { cellulare: "cell", telefono: "tel", centralino: "centr", "email generica": "email_gen", mail: "email" };
      const t0 = testo(a.tipo).toLowerCase(), tipo = ALIAS[t0] || t0, val = testo(a.valore);
      if (!["email", "email_gen", "cell", "tel", "centr", "sito", "linkedin", "sales", "facebook", "instagram", "x", "altro"].includes(tipo)) no("Tipo di recapito sconosciuto: " + tipo);
      if (!val) no("Manca il valore");
      const id = await schedaId(tx, tab as "contatto" | "azienda", cod), col = tab + "_id";
      if (await one(tx, `select 1 from recapito where ${col} = $1 and lower(valore) = lower($2)`, [id, val])) return { esiste: true, nota: "recapito già presente" };
      const ops: unknown[] = [];
      if (a.principale === true) for (const r of await rows(tx, `select id from recapito where ${col} = $1 and tipo = $2 and principale`, [id, tipo])) ops.push({ t: "recapito", op: "upd", id: r.id, v: { principale: false } });
      ops.push({ t: "recapito", op: "ins", v: { [col]: id, tipo, valore: val, principale: a.principale === true || !(await one(tx, `select 1 from recapito where ${col} = $1 and tipo = $2`, [id, tipo])) } });
      await salva(tx, ops);
      return { scheda: cod, tipo, valore: val };
    } },
};

/* ---------- accesso ed esecuzione ---------- */
const DB_URL = Deno.env.get("SUPABASE_DB_URL") || "";
async function esegui(chiave: string, schema: string, op: string, arg: Arg) {
  if (!SCHEMI.includes(schema)) no("Schema sconosciuto: " + schema);
  const o = OPS[op]; if (!o) no("Operazione sconosciuta: «" + op + "». Operazioni: " + Object.keys(OPS).join(", "));
  if (!/^crm_[0-9a-f]{64}$/.test(chiave)) no("Chiave mancante o scritta male (crm_…)");
  const sql = postgres(DB_URL, { prepare: false, max: 1, idle_timeout: 5, connect_timeout: 10 });
  try {
    // tutto dentro transazioni (con il pooler di Supabase un «set» fuori da una transazione può finire su un'altra connessione)
    const acc = await sql.begin(async (tx) => {
      await tx.unsafe(`set local search_path to ${schema}`);
      return (await tx.unsafe("select crm_api_accesso($1) a", [chiave]))[0].a as { errore?: string; auth: string; persona: number };
    });
    if (acc.errore) no(acc.errore);
    return await sql.begin(async (tx) => {
      await tx.unsafe(`set local search_path to ${schema}`);
      await tx.unsafe("select set_config('request.jwt.claims', $1::text, true), set_config('request.headers', '{}', true)", [JSON.stringify({ sub: acc.auth, role: "authenticated" })]);
      await tx.unsafe("set local role authenticated");
      return await o.f(tx, arg || {}, Number(acc.persona));
    });
  } finally { await sql.end({ timeout: 2 }); }
}
const NOMI_T: Record<string, string> = { deal: "il deal", azione: "le azioni di questo deal", azione_contatto: "le azioni di questo deal", azione_azienda: "le azioni di questo deal",
  azione_collegamento: "le azioni di questo deal", deal_contatto: "i contatti di questo deal", deal_azienda: "le aziende di questo deal", contatto: "i contatti",
  azienda: "le aziende", recapito: "i recapiti di questa scheda", indirizzo: "l'indirizzo di questa scheda", azienda_contatto: "i legami di questa scheda" };
function messaggio(e: unknown) {
  if (e instanceof Errore) return e.message;
  const m = (e as { message?: string })?.message || String(e), code = (e as { code?: string })?.code || "";
  const rls = m.match(/row-level security policy for table "([a-z_]+)"/);
  if (rls) return "Non hai il permesso di modificare " + (NOMI_T[rls[1]] || rls[1]) + " con il tuo profilo nel CRM (per esempio: sei solo a supporto del deal, o la scheda non è tua).";
  if (/PERMESSO|42501/i.test(m) || code === "42501") return "Non hai il permesso: " + m.replace(/^.*?PERMESSO:\s*/, "");
  if (code === "P0001" || /CONFLITTO/.test(m)) return m;   // messaggi scritti dalle regole del database: già in italiano
  return "Errore del database: " + m.slice(0, 300);
}

/* ---------- MCP (JSON-RPC 2.0, trasporto HTTP «streamable», risposte JSON) ---------- */
function strumenti() {
  return Object.entries(OPS).map(([nome, o]) => ({
    name: nome, description: o.d + (o.scrive ? " Scrive nel CRM a tuo nome (resta nel registro)." : ""),
    inputSchema: { type: "object", properties: Object.fromEntries(Object.entries(o.p).map(([k, [t, d]]) => [k, { type: t, description: d }])),
      required: Object.entries(o.p).filter(([, x]) => x[2]).map(([k]) => k), additionalProperties: false },
    annotations: { readOnlyHint: !o.scrive, destructiveHint: nome === "elimina" || nome === "cambia_stato" },
  }));
}
async function mcp(msg: Record<string, unknown>, chiave: string, schema: string) {
  const id = msg.id, m = String(msg.method || ""), p = (msg.params || {}) as Record<string, unknown>;
  const ris = (result: unknown) => ({ jsonrpc: "2.0", id, result }), err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (id === undefined || id === null) return null;   // notifiche (notifications/initialized…): nessuna risposta
  if (m === "initialize") return ris({ protocolVersion: String(p.protocolVersion || "2025-06-18"), capabilities: { tools: { listChanged: false } },
    serverInfo: { name: "crm-citiculture", title: "CRM Citiculture", version: VERSIONE },
    instructions: "CRM di Citiculture (deal, azioni, contatti, aziende). Ogni scheda ha un codice: DL- deal, AC- azioni, CT- contatti, AZ- aziende. Prima di creare cerca con «cerca» per non fare doppioni. Date AAAA-MM-GG [HH:MM], ora di Roma. Le scritture valgono a nome di chi possiede la chiave, con i suoi permessi." });
  if (m === "ping") return ris({});
  if (m === "tools/list") return ris({ tools: strumenti() });
  if (m === "tools/call") {
    const nome = String(p.name || "");
    if (!OPS[nome]) return err(-32602, "Strumento sconosciuto: " + nome);
    try { const r = await esegui(chiave, schema, nome, (p.arguments || {}) as Arg); return ris({ content: [{ type: "text", text: JSON.stringify(r, null, 1) }], structuredContent: Array.isArray(r) ? { righe: r } : r ?? {}, isError: false }); }
    catch (e) { return ris({ content: [{ type: "text", text: messaggio(e) }], isError: true }); }
  }
  return err(-32601, "Metodo non previsto: " + m);
}

Deno.serve(async (req) => {
  const json = (x: unknown, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url), suMcp = /\/mcp\/?$/.test(u.pathname);
  const chiave = (req.headers.get("x-crm-chiave") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || u.searchParams.get("chiave") || "").trim();
  if (req.method === "GET") return suMcp ? new Response("Usa POST (MCP con risposte JSON)", { status: 405, headers: { ...CORS, Allow: "POST" } })
    : json({ ok: true, nome: "crm-api", versione: VERSIONE, operazioni: Object.fromEntries(Object.entries(OPS).map(([k, o]) => [k, { descrizione: o.d, argomenti: o.p, scrive: !!o.scrive }])) });
  if (req.method !== "POST") return json({ errore: "metodo non ammesso" }, 405);
  let corpo: unknown; try { corpo = await req.json(); } catch (_) { return suMcp ? json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON non valido" } }, 400) : json({ errore: "corpo JSON non valido" }, 400); }
  const schema = String((corpo as Arg)?.schema || u.searchParams.get("schema") || "public");
  if (suMcp) {
    if (!chiave) return json({ jsonrpc: "2.0", id: (corpo as Arg)?.id ?? null, error: { code: -32001, message: "Manca la chiave del CRM" } }, 401);
    if (Array.isArray(corpo)) { const r = (await Promise.all(corpo.map((x) => mcp(x, chiave, schema)))).filter(Boolean); return r.length ? json(r) : new Response(null, { status: 202, headers: CORS }); }
    const r = await mcp(corpo as Arg, chiave, schema); return r ? json(r) : new Response(null, { status: 202, headers: CORS });
  }
  const { op, ...arg } = (corpo || {}) as Arg;
  try { return json({ ok: true, risultato: await esegui(chiave, schema, String(op || ""), arg) }); }
  catch (e) { return json({ ok: false, errore: messaggio(e) }, e instanceof Errore ? 400 : 500); }
});

export { OPS, esegui, mcp, strumenti };
