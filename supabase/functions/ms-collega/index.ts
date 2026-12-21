// CRM Citiculture — calendario Outlook (4/12/2026, voce 72, richiesta di Paolo; scrittura dal 7/12/2026).
// Funzione che gira sui server di Supabase (Edge Function «ms-collega»). La chiama la pagina del CRM, con l'accesso di chi è entrato.
// Azioni (POST, corpo JSON, sempre con «schema»: public | prova | collaudo):
//   «collega» {ritorno}  prepara l'accesso a Microsoft (state + PKCE) e restituisce l'indirizzo della pagina di accesso Microsoft;
//                        da lì Microsoft torna alla funzione «ms-ritorno», che salva il collegamento e rimanda a «ritorno».
//   «sincronizza» {forza} legge il calendario (calendarView, da 3 mesi fa a 12 mesi avanti) e rinnova la copia in evento_outlook;
//                        10/12 (migrazione 020): prima l'elenco dei calendari (GET /me/calendars), poi gli eventi dei soli calendari accesi
//                        nel pannello «Calendari», uno dopo l'altro; la stessa riunione in più calendari si tiene una volta sola;
//                        poi aggiorna il calendario «CRM Citiculture» della persona, controllando anche gli eventi cambiati in Outlook
//                        (il CRM comanda: si rimettono com'erano). Senza «forza» non rilegge se l'ultimo giro ha meno di 5 minuti.
//   «evento» {titolo, inizio, fine, tutto, luogo, promemoria}  7/12: crea un evento semplice nel calendario Outlook principale
//                        (non è un'azione del CRM); senza promemoria se non chiesto.
//   «task»               7/12: dopo un salvataggio di azioni, aggiorna il calendario «CRM Citiculture» di tutte le persone collegate
//                        (solo le differenze). Le task vanno senza promemoria e come «libero».
//   «mail» {a, cc, oggetto, testo, html, allegati}  11/12 (voce 76): manda una mail dalla casella Outlook di chi è entrato (POST /me/sendMail,
//                        copia nella Posta inviata). a e cc = [{nome, email}], allegati = [{nome, tipo, dati (base64)}], al massimo 3 MB in tutto.
//                        Un solo tentativo, mai ripetuto da solo (una mail ripetuta parte due volte). Nelle prove (prova, collaudo) solo al
//                        proprio indirizzo. Chiede Mail.Send a parte: chi non l'ha ancora concesso riceve l'avviso di fare «Ricollega».
//                        18/12: con «html» (testo e firma formattati dalla pagina) la mail parte in HTML, altrimenti come testo semplice.
//                        18/12: «modo»: "invia" (di base) · "bozza" = la mail resta nelle Bozze di Outlook (POST /me/messages, non parte) ·
//                        "programma" {quando} = bozza con l'ora d'invio differito (PidTagDeferredSendTime) e poi «send»: Outlook la tiene
//                        e la manda all'ora scelta. Anche «invia» passa dalla bozza (poi «send»), così ogni mail restituisce i codici della
//                        conversazione (conversationId, internetMessageId) per agganciare le risposte.
//   «posta» {forza}      21/12 (voce 76 punto 6, migrazione 026): legge la posta in arrivo e la posta inviata dall'ultima lettura (la prima volta
//                        30 giorni) e la passa a crm_posta_registra, che collega da sola quella dei deal e mette in «Da collegare» le consigliate.
//                        Senza «forza» non rilegge se l'ultima lettura ha meno di 5 minuti. Outlook non si tocca: solo lettura.
//   «altre» {dir}        21/12: le ultime 50 mail in arrivo (dir "entrata") o inviate ("uscita") che il CRM non conosce: solo intestazioni, non si salvano.
//   «prendi» {ms}        21/12: una mail scelta fra le «Altre»: si legge tutta e si salva in «Da collegare» (o si collega da sola, se tocca un deal).
//   «giro_posta»         21/12: il giro programmato (pg_cron, ogni ora; la posta si legge alle 8, 12, 15, 17 e 20 di Roma) per tutte le persone
//                        con Outlook collegato e i permessi della posta. Non c'è un utente: si presenta con la chiave «x-crm-giro», che sta
//                        solo nella cassaforte del database (crm_posta_giro_ok).
//   «scollega»           toglie token, collegamento ed eventi (e prova a togliere il calendario «CRM Citiculture» da Outlook).
// Segreti (Supabase → Edge Functions → Secrets): MS_CLIENT_ID, MS_TENANT_ID, MS_CLIENT_SECRET. Il refresh token sta nella cassaforte
// del database (Vault), letto con crm_ms_token: non passa mai dalla pagina, né da git, né dai documenti.
// Impostazione nel pannello: «Verify JWT» SPENTO (l'accesso lo controlla questa funzione, con getUser).
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SCHEMI = ["public", "prova", "collaudo"];
const PERMESSI = "openid profile email offline_access User.Read Calendars.ReadWrite";   // per il calendario (rinnovo dell'accesso)
const PERMESSI_POSTA = "offline_access Mail.Send Mail.ReadWrite";   // 11/12: per la posta, chiesti a parte (così il calendario va anche a chi non ha ancora fatto «Ricollega»)
const PERMESSI_ACCESSO = PERMESSI + " Mail.Send Mail.ReadWrite";   // all'accesso con Microsoft si chiede tutto (18/12: consenso dell'amministratore su Entra dato il 17/12)
const MAIL_MAX = 3 * 1024 * 1024, MAIL_DEST_MAX = 100;
const RITORNI = [/^https:\/\/crm-citiculture\.citiculture\.workers\.dev(\/|$)/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/];
const MESI_PRIMA = 3, MESI_DOPO = 12, PAUSA_MIN = 5;
const CAL_NOME = "CRM Citiculture", SITO = "https://crm-citiculture.citiculture.workers.dev", G = "https://graph.microsoft.com/v1.0";
const TEMPO_MAX = 110e3;
const ORE_POSTA = [8, 12, 15, 17, 20], POSTA_GIORNI = 30, POSTA_PAGINE = 6, POSTA_SEL = "id,conversationId,internetMessageId,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,bodyPreview,isDraft";   // oltre, il giro si ferma: riprende dal punto giusto al giro dopo (si scrivono solo le differenze)

function risposta(stato: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, "Content-Type": "application/json" } });
}
function chiaveServizio(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (k) return k;
  try { const s = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return s.default || (Object.values(s)[0] as string) || ""; } catch (_) { return ""; }
}
function b64url(b: Uint8Array): string { return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function casuale(n: number): string { const b = new Uint8Array(n); crypto.getRandomValues(b); return b64url(b); }
async function sfida(v: string): Promise<string> { return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)))); }
function ritornoBuono(r: string): boolean { return typeof r === "string" && r.length < 2000 && RITORNI.some((x) => x.test(r)); }

class Avviso extends Error {}   // errore da mostrare così com'è
class AvvisoModulo extends Avviso {}   // 11/12: un modulo compilato male (non è un errore del collegamento: il pallino resta verde)

// access token nuovo dal refresh token (Microsoft ne dà anche uno di refresh nuovo: si salva al posto del vecchio)
async function accessToken(db: any, auth: string, permessi = PERMESSI): Promise<string> {
  const { data: rt, error } = await db.rpc("crm_ms_token", { p_auth: auth });
  if (error) throw error;
  if (!rt) throw new Avviso("Outlook non è collegato");
  const tenant = Deno.env.get("MS_TENANT_ID") || "", cid = Deno.env.get("MS_CLIENT_ID") || "", seg = Deno.env.get("MS_CLIENT_SECRET") || "";
  if (!tenant || !cid || !seg) throw new Error("configurazione Microsoft incompleta (MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET)");
  const r = await fetch("https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cid, client_secret: seg, grant_type: "refresh_token", refresh_token: rt, scope: permessi }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    if (permessi === PERMESSI_POSTA && (j.error === "invalid_grant" || j.error === "invalid_scope" || /AADSTS65001|consent/i.test(j.error_description || ""))) throw new Avviso("Manca il permesso di mandare la posta da Outlook: ricollega Outlook dal menu della sigla (Outlook › Ricollega). Se Microsoft chiede l'approvazione dell'amministratore, va dato prima il consenso su Entra");
    if (j.error === "invalid_grant") throw new Avviso("Il collegamento a Outlook è scaduto o è stato revocato, oppure mancano i permessi nuovi: ricollegalo dal menu della sigla (Outlook › Ricollega)");
    throw new Error("Microsoft non rinnova l'accesso: " + (j.error_description || j.error || r.status));
  }
  if (j.refresh_token && j.refresh_token !== rt) {
    const { error: e2 } = await db.rpc("crm_ms_salva_collegamento", { p_auth: auth, p_email: null, p_nome: null, p_token: j.refresh_token, p_permessi: j.scope || null });
    if (e2) throw e2;
  }
  return j.access_token;
}

// chiamata a Graph: restituisce {ok, status, j}; 401/403 diventano un avviso chiaro sui permessi
async function graph(at: string, metodo: string, url: string, corpo?: unknown): Promise<{ ok: boolean; status: number; j: any }> {
  const h: Record<string, string> = { Authorization: "Bearer " + at, Prefer: 'outlook.timezone="Europe/Rome"' };
  if (corpo !== undefined) h["Content-Type"] = "application/json";
  let r = await fetch(url.startsWith("http") ? url : G + url, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  for (let k = 0; k < 3 && (r.status === 429 || r.status === 503); k++) {   // 7/12: Microsoft dice «troppe richieste» (MailboxConcurrency): si aspetta e si riprova
    await r.body?.cancel();
    const s = Math.min(10, Number(r.headers.get("Retry-After")) || 2 * (k + 1));
    await new Promise((ok) => setTimeout(ok, s * 1000));
    r = await fetch(url.startsWith("http") ? url : G + url, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  }
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (r.status === 401 || (r.status === 403 && metodo !== "GET")) throw new Avviso("Microsoft non dà il permesso di scrivere nel calendario: ricollega Outlook dal menu della sigla (Outlook › Ricollega) e accetta i permessi");
  return { ok: r.ok, status: r.status, j };
}

function ora(s: string | undefined): string { return String(s || "").slice(0, 19); }   // «2026-12-04T09:00:00.0000000» → secondi

/* 10/12 (migrazione 020): i calendari della persona. Restituisce quelli da leggere (accesi, principale per primo), oppure null
   se il database non ha ancora la 020: allora si legge solo il principale, come prima. */
async function calendari(db: any, auth: string, at: string, email: string): Promise<{ id: string; nome: string }[] | null> {
  const l: any[] = [];
  let url: string | null = "/me/calendars?$select=id,name,hexColor,canEdit,isDefaultCalendar,owner&$top=100";
  for (let g = 0; url && g < 10; g++) { const r = await graph(at, "GET", url); if (!r.ok) return null; l.push(...(r.j.value || [])); url = r.j["@odata.nextLink"] || null; }
  const me = String(email || "").toLowerCase();
  const lista = l.map((c: any) => ({ id: c.id, nome: c.name || "", colore: c.hexColor || "", principale: !!c.isDefaultCalendar, sola_lettura: c.canEdit === false,
    proprietario: c.owner?.address || null, mio: !c.owner?.address || !me || String(c.owner.address).toLowerCase() === me || !!c.isDefaultCalendar }));
  const { data, error } = await db.rpc("crm_ms_calendari", { p_auth: auth, p_lista: lista });
  if (error) return null;   // database senza la migrazione 020
  return (data || []) as { id: string; nome: string }[];
}
function romaLocale(x: string): string { return new Date(x).toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).replace(" ", "T").slice(0, 19); }

async function sincronizza(db: any, auth: string, at: string): Promise<number> {
  const oggi = new Date(), da = new Date(Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth() - MESI_PRIMA, 1)), a = new Date(Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth() + MESI_DOPO + 1, 1));
  const campi = "id,iCalUId,subject,start,end,isAllDay,location,sensitivity,showAs,isOrganizer,webLink,onlineMeeting,seriesMasterId,isCancelled,attendees,organizer";
  const { data: cm } = await db.from("collegamento_microsoft").select("email_microsoft").eq("auth_id", auth).maybeSingle();
  // il calendario «CRM Citiculture» non si rilegge mai (crm_ms_calendari lo tiene spento), altrimenti le task comparirebbero due volte
  const cals = await calendari(db, auth, at, cm?.email_microsoft || "");
  const giri: { id: string | null; nome: string; url: string }[] = cals === null
    ? [{ id: null, nome: "", url: "/me/calendarView" }]
    : cals.filter((c) => c.nome !== CAL_NOME).map((c) => ({ id: c.id, nome: c.nome, url: "/me/calendars/" + encodeURIComponent(c.id) + "/calendarView" }));   // per sicurezza anche per nome
  const ev: any[] = [], visti: Record<string, any> = {};
  let letti = 0, primoErrore: unknown = null;
  for (const c of giri) {   // uno dopo l'altro: Microsoft regge poche chiamate insieme per casella
    try {
      const mie: any[] = [];
      let url: string | null = c.url + "?startDateTime=" + da.toISOString() + "&endDateTime=" + a.toISOString() + "&$select=" + campi + "&$top=500";
      for (let n = 0; url && n < 40; n++) {
        const r = await graph(at, "GET", url);
        if (!r.ok) {
          if (r.status === 401 || r.status === 403) throw new Avviso("Microsoft non dà il permesso di leggere il calendario" + (c.nome ? " «" + c.nome + "»" : ""));
          throw new Error("Microsoft Graph: " + (r.j?.error?.message || r.status));
        }
        mie.push(...(r.j.value || [])); url = r.j["@odata.nextLink"] || null;
      }
      for (const e of mie) {
        if (e.isCancelled) continue;
        // la stessa riunione in più calendari: si tiene la prima (principale, poi gli altri propri, poi i condivisi) con «anche: …»
        const k = e.iCalUId ? e.iCalUId + "|" + ora(e.start?.dateTime) : "";
        if (k && visti[k]) { if (c.nome && visti[k].anche.indexOf(c.nome) < 0) visti[k].anche.push(c.nome); continue; }
        const part = [e.organizer?.emailAddress?.address, ...((e.attendees || []).map((x: any) => x?.emailAddress?.address))].filter((x) => !!x).map((x: string) => x.toLowerCase());
        const x = {
          id: e.id, ical_uid: e.iCalUId, titolo: e.subject || "", inizio: ora(e.start?.dateTime), fine: ora(e.end?.dateTime),
          tutto_il_giorno: !!e.isAllDay, luogo: e.location?.displayName || null, privato: e.sensitivity === "private" || e.sensitivity === "confidential",
          mostra_come: e.showAs || null, organizzatore: e.isOrganizer ?? null, link_web: e.webLink || null,
          link_call: e.onlineMeeting?.joinUrl || null, serie: e.seriesMasterId || null, partecipanti: [...new Set(part)], calendario: c.id, anche: [] as string[],
        };
        if (k) visti[k] = x;
        ev.push(x);
      }
      letti++;
      if (c.id) await db.rpc("crm_ms_calendario_esito", { p_auth: auth, p_id: c.id, p_errore: "" });
    } catch (e) {
      if (!c.id) throw e;   // solo il principale, come prima della 020
      if (!primoErrore) primoErrore = e;
      await db.rpc("crm_ms_calendario_esito", { p_auth: auth, p_id: c.id, p_errore: String((e as Error)?.message || e).slice(0, 300) });
      // calendario non letto: i suoi eventi già copiati restano (non spariscono per un errore)
      const { data: vecchi } = await db.from("evento_outlook").select("*").eq("auth_id", auth).eq("calendario", c.id).lt("inizio", a.toISOString()).gt("fine", da.toISOString());
      for (const v of vecchi || []) ev.push({ id: v.id, ical_uid: v.ical_uid, titolo: v.titolo, inizio: romaLocale(v.inizio), fine: romaLocale(v.fine), tutto_il_giorno: v.tutto_il_giorno,
        luogo: v.luogo, privato: v.privato, mostra_come: v.mostra_come, organizzatore: v.organizzatore, link_web: v.link_web, link_call: v.link_call, serie: v.serie,
        partecipanti: v.partecipanti || [], calendario: v.calendario, anche: v.anche || [] });
    }
  }
  if (giri.length && !letti && primoErrore) throw primoErrore;   // nessun calendario letto: è un errore del collegamento
  const { data: n, error } = await db.rpc("crm_ms_salva_eventi", { p_auth: auth, p_da: da.toISOString(), p_a: a.toISOString(), p_eventi: ev });
  if (error) throw error;
  return Number(n) || 0;
}

/* ---- 7/12: evento semplice nel calendario principale */
function piuMinuti(s: string, m: number): string { const d = new Date(s + "Z"); d.setUTCMinutes(d.getUTCMinutes() + m); return d.toISOString().slice(0, 19); }
function giornoDopo(g: string): string { const d = new Date(g + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
async function nuovoEvento(db: any, auth: string, at: string, c: any): Promise<{ id: string; web: string }> {
  const titolo = String(c.titolo || "").trim().slice(0, 250); if (!titolo) throw new Avviso("Scrivi il titolo dell'evento");
  const tutto = !!c.tutto, ini = String(c.inizio || "").slice(0, 16);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ini)) throw new Avviso("Indica giorno e ora d'inizio");
  let fin = String(c.fine || "").slice(0, 16);
  const s = tutto ? ini.slice(0, 10) + "T00:00:00" : ini + ":00";
  let e = tutto ? giornoDopo((fin || ini).slice(0, 10)) + "T00:00:00" : (fin ? fin + ":00" : piuMinuti(s, 60));
  if (e <= s) e = tutto ? giornoDopo(ini.slice(0, 10)) + "T00:00:00" : piuMinuti(s, 30);
  const corpo: any = { subject: titolo, start: { dateTime: s, timeZone: "Europe/Rome" }, end: { dateTime: e, timeZone: "Europe/Rome" }, isAllDay: tutto,
    isReminderOn: !!c.promemoria, showAs: "busy" };
  if (c.promemoria) corpo.reminderMinutesBeforeStart = 15;
  if (c.luogo) corpo.location = { displayName: String(c.luogo).slice(0, 250) };
  if (c.nota) corpo.body = { contentType: "text", content: String(c.nota).slice(0, 2000) };   // 8/12: «Collega a Deal» → «Deal: Titolo (Pipeline)» nel testo dell'evento
  const r = await graph(at, "POST", "/me/events", corpo);
  if (!r.ok) throw new Error("Outlook non ha creato l'evento: " + (r.j?.error?.message || r.status));
  const x = r.j;
  const { error } = await db.rpc("crm_ms_aggiungi_evento", { p_auth: auth, p_e: { id: x.id, ical_uid: x.iCalUId, titolo, inizio: ora(x.start?.dateTime) || s, fine: ora(x.end?.dateTime) || e,
    tutto_il_giorno: tutto, luogo: c.luogo || null, mostra_come: "busy", link_web: x.webLink || null } });
  if (error) throw error;
  return { id: x.id, web: x.webLink || "" };
}

/* ---- 7/12: calendario «CRM Citiculture» con le task della persona (il CRM comanda) */
async function calendarioCrm(db: any, auth: string, at: string): Promise<string> {
  const { data: c } = await db.from("collegamento_microsoft").select("calendario_crm").eq("auth_id", auth).maybeSingle();
  let id = c?.calendario_crm || "";
  if (id) { const r = await graph(at, "GET", "/me/calendars/" + encodeURIComponent(id) + "?$select=id"); if (r.ok) return id; id = ""; }
  // non c'è (o è stato cancellato in Outlook): si cerca per nome, altrimenti si crea
  const l = await graph(at, "GET", "/me/calendars?$select=id,name&$top=100");
  const giaC = (l.j?.value || []).find((x: any) => x.name === CAL_NOME);
  if (giaC) id = giaC.id;
  else {
    const n = await graph(at, "POST", "/me/calendars", { name: CAL_NOME, color: "lightTeal" });
    if (!n.ok) throw new Error("Outlook non ha creato il calendario «" + CAL_NOME + "»: " + (n.j?.error?.message || n.status));
    id = n.j.id;
  }
  await db.rpc("crm_ms_calendario", { p_auth: auth, p_id: null });   // si riparte da zero: gli eventi vecchi erano nel calendario di prima
  const { error } = await db.rpc("crm_ms_calendario", { p_auth: auth, p_id: id });
  if (error) throw error;
  return id;
}
/* 10/12 (Paolo, decisione 6): nel calendario «CRM Citiculture» si tolgono solo gli eventi scritti dal CRM (doppioni), non quelli aggiunti
   a mano. Gli eventi scritti dal CRM portano questo segno (proprietà nascosta di Outlook); non entra nella firma, così le task già scritte
   non si riscrivono tutte: lo prendono alla prima modifica. */
const SEGNO = "String {6b2f6d1e-3c1a-4b7e-9a51-2f0c8e1d7a42} Name crm_citiculture";
function conSegno(corpo: any, t: any): any { return { ...corpo, singleValueExtendedProperties: [{ id: SEGNO, value: "azione:" + t.id }] }; }
function corpoTask(t: any): any {
  const tit = (t.fatta ? "✓ " : "") + (t.mia ? "" : "[" + (t.assegnata || "—") + "] ") + t.tipo + (t.oggetto ? ": " + t.oggetto : "") + " · " + t.deal;
  const testo = (t.testo ? t.testo + "\n\n" : "") + "Deal: " + t.deal + " (" + t.deal_codice + ")\nAzione " + t.codice + (t.fatta ? " · COMPLETATA" : " · DA FARE") +
    (t.mia ? "" : " · assegnata a " + (t.assegnata || "nessuno")) + "\n\nEvento del calendario «" + CAL_NOME + "»: si modifica dal CRM (" + SITO + "). Le modifiche fatte qui vengono annullate.";
  const ini = String(t.inizio).slice(0, 19), g = ini.slice(0, 10);
  const start = t.solo_data ? g + "T00:00:00" : ini, end = t.solo_data ? giornoDopo(g) + "T00:00:00" : piuMinuti(ini, Math.max(15, Number(t.durata) || 30));
  return { subject: tit.slice(0, 250), body: { contentType: "text", content: testo }, start: { dateTime: start, timeZone: "Europe/Rome" }, end: { dateTime: end, timeZone: "Europe/Rome" },
    isAllDay: !!t.solo_data, isReminderOn: false, showAs: "free", sensitivity: "normal" };
}
async function firmaDi(o: unknown): Promise<string> { return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(o))))).slice(0, 32); }
async function aPezzi<T>(l: T[], n: number, f: (x: T) => Promise<void>, fine: number) {   // n chiamate insieme (Microsoft ne regge al massimo 4 per casella), fino al tempo massimo
  for (let i = 0; i < l.length && Date.now() < fine; i += n) await Promise.all(l.slice(i, i + n).map(f));
}
type Esito = { scritte: number; tolte: number; rimesse: number; doppi: number; parziale: boolean; occupato?: boolean };
async function aggiornaTask(db: any, auth: string, at: string, controlla: boolean, fine: number): Promise<Esito> {
  // 7/12 (migrazione 019): un solo giro alla volta per persona; se un altro è in corso, questo non scrive (lo farà il prossimo)
  const { data: preso, error: eb } = await db.rpc("crm_ms_task_blocca", { p_auth: auth, p_prendi: true }); if (eb) throw eb;
  if (!preso) return { scritte: 0, tolte: 0, rimesse: 0, doppi: 0, parziale: false, occupato: true };
  try { return await scriviTask(db, auth, at, controlla, fine); }
  finally { await db.rpc("crm_ms_task_blocca", { p_auth: auth, p_prendi: false }); }
}
async function scriviTask(db: any, auth: string, at: string, controlla: boolean, fine: number): Promise<Esito> {
  const cal = await calendarioCrm(db, auth, at);
  const { data: voluti, error: e1 } = await db.rpc("crm_ms_task", { p_auth: auth }); if (e1) throw e1;
  const { data: scritti, error: e2 } = await db.rpc("crm_ms_task_scritti", { p_auth: auth }); if (e2) throw e2;
  const S: Record<string, any> = {}; for (const s of scritti || []) S[String(s.azione)] = s;
  const V: Record<string, boolean> = {}; let scritte = 0, tolte = 0, rimesse = 0, doppi = 0;
  // il CRM comanda: eventi cambiati o cancellati in Outlook dopo l'ultima scrittura si riscrivono
  const forza: Record<string, string> = {};   // «manca»: cancellato in Outlook; «cambiato»: modificato in Outlook
  const inO: Record<string, string> = {};   // eventi che ci sono davvero nel calendario CRM: id → ultima modifica
  const delCrm: Record<string, boolean> = {};   // eventi che portano il segno del CRM
  if (controlla) {
    let url: string | null = "/me/calendars/" + encodeURIComponent(cal) + "/events?$select=id,lastModifiedDateTime&$top=500&$expand=" + encodeURIComponent("singleValueExtendedProperties($filter=id eq '" + SEGNO + "')");
    for (let g = 0; url && g < 20; g++) { const r = await graph(at, "GET", url); if (!r.ok) break; for (const x of r.j.value || []) { inO[x.id] = x.lastModifiedDateTime; if ((x.singleValueExtendedProperties || []).length) delCrm[x.id] = true; } url = r.j["@odata.nextLink"] || null; }
    if (url) controlla = false;   // elenco non letto tutto: niente riscritture né cancellazioni a caso
  }
  if (controlla) {
    for (const s of scritti || []) { const m = inO[s.evento]; if (!m) forza[String(s.azione)] = "manca"; else if (Date.parse(m) > Date.parse(s.il) + 120e3) forza[String(s.azione)] = "cambiato"; }
    // un evento col segno del CRM che il CRM non conosce è un doppione e si toglie; quelli aggiunti a mano restano (Paolo, 10/12)
    const noti: Record<string, boolean> = {}; for (const s of scritti || []) noti[s.evento] = true;
    await aPezzi(Object.keys(inO).filter((id) => !noti[id] && delCrm[id]), 3, async (id: string) => {
      const r = await graph(at, "DELETE", "/me/events/" + encodeURIComponent(id)); if (r.ok || r.status === 404) doppi++;
    }, fine);
  }
  await aPezzi(voluti || [], 3, async (t: any) => {
    const k = String(t.id); V[k] = true;
    const corpo = corpoTask(t), f = await firmaDi(corpo), s = S[k];
    if (s && s.firma === f && !forza[k]) return;
    let id = s && forza[k] !== "manca" ? s.evento : "";
    if (id) { const r = await graph(at, "PATCH", "/me/events/" + encodeURIComponent(id), conSegno(corpo, t)); if (!r.ok) id = ""; }
    if (!id) { const r = await graph(at, "POST", "/me/calendars/" + encodeURIComponent(cal) + "/events", conSegno(corpo, t)); if (!r.ok) throw new Error("Outlook non ha scritto la task " + t.codice + ": " + (r.j?.error?.message || r.status)); id = r.j.id; }
    const { error } = await db.rpc("crm_ms_task_segna", { p_auth: auth, p_azione: t.id, p_evento: id, p_firma: f }); if (error) throw error;
    if (forza[k]) rimesse++; else scritte++;
  }, fine);
  const via = (scritti || []).filter((s: any) => !V[String(s.azione)]);
  await aPezzi(via, 3, async (s: any) => {
    await graph(at, "DELETE", "/me/events/" + encodeURIComponent(s.evento));   // già sparito: va bene lo stesso
    const { error } = await db.rpc("crm_ms_task_segna", { p_auth: auth, p_azione: s.azione, p_evento: null, p_firma: null }); if (error) throw error;
    tolte++;
  }, fine);
  return { scritte, tolte, rimesse, doppi, parziale: Date.now() >= fine };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta(405, { errore: "solo POST" });
  const inizio = Date.now(), fine = inizio + TEMPO_MAX;
  let db: any = null, auth = "";
  try {
    const url = Deno.env.get("SUPABASE_URL") || "", chiave = chiaveServizio();
    if (!url || !chiave) return risposta(500, { errore: "configurazione della funzione incompleta" });
    const admin = createClient(url, chiave, { auth: { persistSession: false, autoRefreshToken: false } });
    const giro = req.headers.get("x-crm-giro");
    if (giro) {   // 21/12: il giro programmato della posta (pg_cron), senza utente
      const corpo = await req.json().catch(() => ({}));
      const schema = SCHEMI.indexOf(corpo.schema) >= 0 ? corpo.schema : "public";
      const dbg = admin.schema(schema);
      const { data: ok } = await dbg.rpc("crm_posta_giro_ok", { p_chiave: giro });
      if (!ok) return risposta(401, { errore: "chiave del giro non valida" });
      const h = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hour12: false }));
      if (!corpo.forza && ORE_POSTA.indexOf(h) < 0) return risposta(200, { ok: true, saltato: true, ora: h });
      const { data: l, error } = await dbg.rpc("crm_posta_utenti"); if (error) throw error;
      const tutti: string[] = (l || []).map((x: any) => typeof x === "string" ? x : x.crm_posta_utenti || Object.values(x)[0]);
      const esiti: Record<string, unknown>[] = [];
      for (const u of tutti) {
        if (Date.now() >= fine) { esiti.push({ rimandato: true }); continue; }
        try { const at = await accessToken(dbg, u, PERMESSI_POSTA); esiti.push(await leggiPosta(dbg, u, at, fine)); }
        catch (e) { esiti.push({ errore: String((e as Error)?.message || e) }); }
      }
      return risposta(200, { ok: true, persone: tutti.length, esiti });
    }
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: chi, error: e1 } = await admin.auth.getUser(jwt);
    if (e1 || !chi?.user) return risposta(401, { errore: "accesso non valido: rientra nel CRM" });
    if (req.headers.get("x-crm-vedi-come")) return risposta(403, { errore: "VEDI COME: sola visualizzazione" });
    auth = chi.user.id;
    const corpo = await req.json().catch(() => ({}));
    const schema = SCHEMI.indexOf(corpo.schema) >= 0 ? corpo.schema : "public";
    db = admin.schema(schema);

    if (corpo.azione === "collega") {
      const ritorno = String(corpo.ritorno || "");
      if (!ritornoBuono(ritorno)) return risposta(400, { errore: "indirizzo di ritorno non ammesso" });
      const tenant = Deno.env.get("MS_TENANT_ID") || "", cid = Deno.env.get("MS_CLIENT_ID") || "";
      if (!tenant || !cid) return risposta(500, { errore: "configurazione Microsoft incompleta" });
      const stato = schema + "." + casuale(24), verifica = casuale(48);
      await db.from("accesso_microsoft_in_corso").delete().lt("creato_il", new Date(Date.now() - 3600e3).toISOString());
      const { error } = await db.from("accesso_microsoft_in_corso").insert({ stato, auth_id: auth, verifica, ritorno });
      if (error) throw error;
      const q = new URLSearchParams({
        client_id: cid, response_type: "code", response_mode: "query", scope: PERMESSI_ACCESSO, state: stato, prompt: "select_account",
        redirect_uri: url.replace(/\/$/, "") + "/functions/v1/ms-ritorno", code_challenge: await sfida(verifica), code_challenge_method: "S256",
      });
      return risposta(200, { ok: true, url: "https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/authorize?" + q.toString() });
    }
    if (corpo.azione === "sincronizza") {
      const { data: c } = await db.from("collegamento_microsoft").select("sincronizzato_il").eq("auth_id", auth).maybeSingle();
      if (!c) return risposta(200, { ok: true, collegato: false });
      if (!corpo.forza && c.sincronizzato_il && Date.now() - Date.parse(c.sincronizzato_il) < PAUSA_MIN * 60e3) return risposta(200, { ok: true, collegato: true, saltato: true });
      const at = await accessToken(db, auth);
      const n = await sincronizza(db, auth, at);
      let task: unknown = null, avvisoTask = "";
      // 11/12: il calendario «CRM Citiculture» in Outlook è uno solo per persona: lo scrive solo public. Prova e collaudo leggono e basta,
      // altrimenti scriverebbero le loro task (dati di prova) nel calendario vero e si toglierebbero gli eventi a vicenda con public.
      if (schema === "public") try { task = await aggiornaTask(db, auth, at, true, fine); } catch (e) { avvisoTask = String((e as Error)?.message || e); }   // la lettura è andata: la scrittura delle task dice a parte se non va
      await db.rpc("crm_ms_esito", { p_auth: auth, p_errore: avvisoTask ? "calendario CRM: " + avvisoTask : "" });
      return risposta(200, { ok: true, collegato: true, eventi: n, task, avvisoTask });
    }
    if (corpo.azione === "evento") {
      const at = await accessToken(db, auth);
      const r = await nuovoEvento(db, auth, at, corpo);
      return risposta(200, { ok: true, ...r });
    }
    if (corpo.azione === "task") {   // dopo un salvataggio: i calendari CRM di tutte le persone collegate (prima la mia)
      if (schema !== "public") return risposta(200, { ok: true, io: null, altri: 0, rimandati: 0, solo_public: true });   // 11/12: vedi «sincronizza»
      const { data: l, error } = await db.rpc("crm_ms_collegati"); if (error) throw error;
      const tutti: string[] = (l || []).map((x: any) => typeof x === "string" ? x : x.crm_ms_collegati || Object.values(x)[0]);
      tutti.sort((a, b) => (a === auth ? -1 : b === auth ? 1 : 0));
      let io: unknown = null, altri = 0, rimandati = 0;
      for (const u of tutti) {
        if (Date.now() >= fine) { rimandati++; continue; }
        try { const at = await accessToken(db, u); const x = await aggiornaTask(db, u, at, false, fine); if (u === auth) io = x; else altri++; }
        catch (e) { if (u === auth) throw e; try { await db.rpc("crm_ms_esito", { p_auth: u, p_errore: "calendario CRM: " + String((e as Error)?.message || e) }); } catch (_) { /* niente */ } }
      }
      return risposta(200, { ok: true, io, altri, rimandati });
    }
    if (corpo.azione === "mail") {
      const r = await mandaMail(db, auth, schema, corpo);
      return risposta(200, { ok: true, ...r });
    }
    if (corpo.azione === "posta" || corpo.azione === "altre" || corpo.azione === "prendi") {   // 21/12 (migrazione 026): gli errori della posta non toccano lo stato del calendario
      try {
        const { data: c } = await db.from("collegamento_microsoft").select("posta_letta_il, permessi").eq("auth_id", auth).maybeSingle();
        if (!c) return risposta(200, { ok: true, collegato: false });
        if (!/Mail\.ReadWrite/i.test(c.permessi || "")) return risposta(200, { ok: true, collegato: true, senzaPermessi: true });
        if (corpo.azione === "posta") {
          if (!corpo.forza && c.posta_letta_il && Date.now() - Date.parse(c.posta_letta_il) < PAUSA_MIN * 60e3) return risposta(200, { ok: true, collegato: true, saltato: true });
          const at = await accessToken(db, auth, PERMESSI_POSTA);
          return risposta(200, { ok: true, collegato: true, ...(await leggiPosta(db, auth, at, fine)) });
        }
        const at = await accessToken(db, auth, PERMESSI_POSTA);
        if (corpo.azione === "altre") return risposta(200, { ok: true, collegato: true, mail: await altrePosta(db, auth, at, corpo.dir === "uscita" ? "uscita" : "entrata") });
        return risposta(200, { ok: true, collegato: true, ...(await prendiPosta(db, auth, at, String(corpo.ms || ""))) });
      } catch (e) { return risposta(e instanceof Avviso ? 409 : 400, { errore: String((e as Error)?.message || e) }); }
    }
    if (corpo.azione === "scollega") {
      try {   // il calendario «CRM Citiculture» se ne va con il collegamento (se Microsoft lo permette ancora)
        const { data: c } = await db.from("collegamento_microsoft").select("calendario_crm").eq("auth_id", auth).maybeSingle();
        if (schema === "public" && c?.calendario_crm) { const at = await accessToken(db, auth); await graph(at, "DELETE", "/me/calendars/" + encodeURIComponent(c.calendario_crm)); }
      } catch (_) { /* scollega comunque */ }
      const { error } = await db.rpc("crm_ms_scollega", { p_auth: auth });
      if (error) throw error;
      return risposta(200, { ok: true });
    }
    return risposta(400, { errore: "azione sconosciuta" });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (db && auth && corpo_non_evento(e)) { try { await db.rpc("crm_ms_esito", { p_auth: auth, p_errore: msg }); } catch (_) { /* niente */ } }
    return risposta(e instanceof Avviso ? 409 : 400, { errore: msg });
  }
});
function corpo_non_evento(e: unknown): boolean { return !(e instanceof AvvisoModulo) && !(e instanceof Avviso && /titolo|inizio|posta/.test(String((e as Error).message))); }   // un modulo compilato male, o il permesso della posta non ancora dato, non sono errori del collegamento (il calendario va)

// 11/12 (voce 76): manda una mail dalla casella di chi è entrato. Controlla tutto prima, poi un solo tentativo verso Microsoft.
const MAIL_RE = /^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[^\s@<>(),;:"\[\]]+$/;
function destinatari(x: unknown, campo: string): { emailAddress: { address: string; name?: string } }[] {
  if (x === undefined || x === null) return [];
  if (!Array.isArray(x)) throw new AvvisoModulo("Destinatari non validi (" + campo + ")");
  return x.map((d: any) => {
    const m = String(d?.email || "").trim(), n = String(d?.nome || "").trim().slice(0, 200);
    if (!MAIL_RE.test(m) || m.length > 254) throw new AvvisoModulo("Indirizzo non valido in " + campo + ": " + (m || "(vuoto)"));
    return { emailAddress: n ? { address: m, name: n } : { address: m } };
  });
}
async function mandaMail(db: any, auth: string, schema: string, c: any): Promise<Record<string, unknown>> {
  const modo = c.modo === "bozza" || c.modo === "programma" ? c.modo : "invia";
  let quando = "";
  if (modo === "programma") {
    const t = Date.parse(String(c.quando || ""));
    if (isNaN(t)) throw new AvvisoModulo("Indica giorno e ora d'invio");
    if (t < Date.now() + 60e3) throw new AvvisoModulo("L'ora d'invio deve essere nel futuro");
    if (t > Date.now() + 366 * 864e5) throw new AvvisoModulo("Si può programmare al massimo un anno avanti");
    quando = new Date(t).toISOString().slice(0, 19) + "Z";
  }
  const a = destinatari(c.a, "A"), cc = destinatari(c.cc, "Cc");
  if (!a.length && modo !== "bozza") throw new AvvisoModulo("Scrivi almeno un destinatario in A");
  if (a.length + cc.length > MAIL_DEST_MAX) throw new AvvisoModulo("Troppi destinatari (al massimo " + MAIL_DEST_MAX + ")");
  const oggetto = String(c.oggetto || "").trim().slice(0, 255), testo = String(c.testo || "");
  const html = typeof c.html === "string" ? c.html : "";   // 18/12: con la firma la pagina manda anche la versione formattata (testo + firma)
  if (testo.length > 200000 || html.length > 300000) throw new AvvisoModulo("Il testo è troppo lungo");
  const al = Array.isArray(c.allegati) ? c.allegati : [];
  let peso = 0;
  const allegati = al.map((x: any) => {
    const nome = String(x?.nome || "allegato").slice(0, 200), dati = String(x?.dati || "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(dati)) throw new AvvisoModulo("Allegato non leggibile: " + nome);
    peso += Math.floor(dati.length * 3 / 4);
    return { "@odata.type": "#microsoft.graph.fileAttachment", name: nome, contentType: String(x?.tipo || "application/octet-stream").slice(0, 120), contentBytes: dati };
  });
  if (peso > MAIL_MAX) throw new AvvisoModulo("Allegati troppo pesanti: al massimo 3 MB in tutto");
  const { data: col } = await db.from("collegamento_microsoft").select("email_microsoft").eq("auth_id", auth).maybeSingle();
  if (!col) throw new Avviso("Outlook non è collegato: collegalo dal menu della sigla");
  if (schema !== "public" && modo !== "bozza") {   // nelle prove la mail va solo a chi prova (la bozza non parte: va bene a chiunque): mai a clienti veri da dati di prova
    const mio = String(col.email_microsoft || "").toLowerCase();
    const altri = a.concat(cc).filter((d) => d.emailAddress.address.toLowerCase() !== mio);
    if (!mio || altri.length) throw new AvvisoModulo("Nelle prove (" + schema + ") la mail può andare solo al tuo indirizzo Outlook");
  }
  const at = await accessToken(db, auth, PERMESSI_POSTA);
  const msg: Record<string, unknown> = { subject: oggetto, body: html ? { contentType: "HTML", content: html } : { contentType: "Text", content: testo }, toRecipients: a };
  if (cc.length) msg.ccRecipients = cc;
  if (allegati.length) msg.attachments = allegati;
  // 18/12: ogni mail nasce come bozza (POST /me/messages: dà subito i codici della conversazione), poi «send» se va mandata.
  // Programmata = bozza con l'ora d'invio differito (PidTagDeferredSendTime): Outlook la trattiene e la manda da solo a quell'ora.
  if (modo === "programma") msg.singleValueExtendedProperties = [{ id: "SystemTime 0x3FEF", value: quando }];
  const rb = await fetch(G + "/me/messages", { method: "POST", headers: { Authorization: "Bearer " + at, "Content-Type": "application/json" }, body: JSON.stringify(msg) });
  const jb = await rb.json().catch(() => ({}));
  if (!rb.ok || !jb.id) {
    const mb = jb?.error?.message || jb?.error?.code || ("errore " + rb.status);
    if (rb.status === 401 || rb.status === 403) throw new Avviso("Outlook non permette di scrivere la posta (" + mb + "): ricollega Outlook dal menu della sigla (Outlook › Ricollega)");
    if (rb.status === 429) throw new AvvisoModulo("Outlook è occupato: riprova fra qualche secondo");
    throw new AvvisoModulo((modo === "bozza" ? "Outlook non ha salvato la bozza: " : "La mail non è partita: ") + mb);
  }
  const codici = { conversazione: jb.conversationId || "", idInternet: jb.internetMessageId || "" };
  if (modo === "bozza") return { bozza: jb.id, web: jb.webLink || "", ...codici };
  const r = await fetch(G + "/me/messages/" + encodeURIComponent(jb.id) + "/send", { method: "POST", headers: { Authorization: "Bearer " + at } });
  if (r.status === 202) { await r.body?.cancel(); return { ...(modo === "programma" ? { programmata: quando } : { inviata: new Date().toISOString() }), destinatari: a.length + cc.length, ...codici }; }
  const j = await r.json().catch(() => ({}));
  const m = j?.error?.message || j?.error?.code || ("errore " + r.status);
  if (r.status === 401 || r.status === 403) throw new Avviso("Outlook non permette di mandare la posta (" + m + "): ricollega Outlook dal menu della sigla (Outlook › Ricollega). La mail è rimasta nelle Bozze");
  if (r.status === 429) throw new AvvisoModulo("Outlook è occupato: la mail non è partita (è rimasta nelle Bozze di Outlook), riprova fra qualche secondo");
  throw new AvvisoModulo("La mail non è partita (è rimasta nelle Bozze di Outlook): " + m);
}

/* ---- 21/12 (voce 76 punto 6, migrazione 026): la posta di Outlook nel CRM. Solo lettura: Outlook non si tocca. ---- */
async function graphTesto(at: string, url: string): Promise<{ ok: boolean; status: number; j: any }> {   // come graph(), con il testo delle mail in chiaro (non HTML)
  const h = { Authorization: "Bearer " + at, Prefer: 'outlook.body-content-type="text"' };
  let r = await fetch(url.startsWith("http") ? url : G + url, { headers: h });
  for (let k = 0; k < 3 && (r.status === 429 || r.status === 503); k++) {
    await r.body?.cancel();
    await new Promise((ok) => setTimeout(ok, Math.min(10, Number(r.headers.get("Retry-After")) || 2 * (k + 1)) * 1000));
    r = await fetch(url.startsWith("http") ? url : G + url, { headers: h });
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 || r.status === 403) throw new Avviso("Microsoft non dà il permesso di leggere la posta: ricollega Outlook dal menu della sigla (Outlook › Ricollega)");
  return { ok: r.ok, status: r.status, j };
}
function indirizzo(x: any): { email: string; nome: string } { return { email: String(x?.emailAddress?.address || "").toLowerCase(), nome: String(x?.emailAddress?.name || "") }; }
function messaggio(x: any, dir: string): Record<string, unknown> {
  return { ms: x.id, conv: x.conversationId || "", idInt: x.internetMessageId || "", dir, da: indirizzo(x.from), a: (x.toRecipients || []).map(indirizzo),
    cc: (x.ccRecipients || []).map(indirizzo), oggetto: String(x.subject || "").slice(0, 500), quando: (dir === "uscita" ? x.sentDateTime : x.receivedDateTime) || x.receivedDateTime,
    anteprima: String(x.bodyPreview || "").slice(0, 500), testo: x.body && x.body.content ? String(x.body.content).slice(0, 20000) : undefined };
}
async function cartella(at: string, nome: string, dir: string, da: string, conTesto: boolean, pagine: number, fine: number): Promise<Record<string, unknown>[]> {
  const campo = dir === "uscita" ? "sentDateTime" : "receivedDateTime", l: Record<string, unknown>[] = [];
  let url: string | null = "/me/mailFolders/" + nome + "/messages?$top=50&$orderby=" + campo + " desc&$select=" + POSTA_SEL + (conTesto ? ",body" : "") +
    (da ? "&$filter=" + encodeURIComponent(campo + " ge " + da) : "");
  for (let g = 0; url && g < pagine && Date.now() < fine; g++) {
    const r = await graphTesto(at, url);
    if (!r.ok) throw new Error("Outlook non dà la posta (" + nome + "): " + (r.j?.error?.message || r.status));
    for (const x of r.j.value || []) if (!x.isDraft) l.push(messaggio(x, dir));
    url = r.j["@odata.nextLink"] || null;
  }
  return l;
}
async function leggiPosta(db: any, auth: string, at: string, fine: number): Promise<Record<string, unknown>> {
  const { data: c } = await db.from("collegamento_microsoft").select("posta_letta_il").eq("auth_id", auth).maybeSingle();
  const da = new Date(c?.posta_letta_il ? Date.parse(c.posta_letta_il) - 2 * 3600e3 : Date.now() - POSTA_GIORNI * 864e5).toISOString().slice(0, 19) + "Z";
  const l = (await cartella(at, "inbox", "entrata", da, true, POSTA_PAGINE, fine)).concat(await cartella(at, "sentitems", "uscita", da, true, POSTA_PAGINE, fine));
  l.sort((a: any, b: any) => String(a.quando).localeCompare(String(b.quando)));   // dalla più vecchia: una risposta trova già collegata la mail a cui risponde
  let collegate = 0, daCollegare = 0;
  for (let i = 0; i < l.length || i === 0; i += 25) {
    const pezzo = l.slice(i, i + 25), ultimo = i + 25 >= l.length;
    const { data, error } = await db.rpc("crm_posta_registra", { p_auth: auth, p_lista: pezzo, p_forza: false, p_letta: ultimo });
    if (error) throw error;
    if (data?.errore) throw new Avviso(String(data.errore));
    collegate += data?.collegate || 0; daCollegare += data?.da_collegare || 0;
  }
  return { lette: l.length, collegate, daCollegare };
}
async function altrePosta(db: any, auth: string, at: string, dir: string): Promise<unknown> {
  const l = await cartella(at, dir === "uscita" ? "sentitems" : "inbox", dir, "", false, 1, Date.now() + 30e3);
  const { data, error } = await db.rpc("crm_posta_altre", { p_auth: auth, p_lista: l });
  if (error) throw error;
  return data || [];
}
async function prendiPosta(db: any, auth: string, at: string, ms: string): Promise<Record<string, unknown>> {
  if (!ms || ms.length > 400) throw new AvvisoModulo("Mail non indicata");
  const r = await graphTesto(at, "/me/messages/" + encodeURIComponent(ms) + "?$select=" + POSTA_SEL + ",body");
  if (!r.ok) throw new AvvisoModulo("Outlook non trova più questa mail: " + (r.j?.error?.message || r.status));
  const { data: c } = await db.from("collegamento_microsoft").select("email_microsoft").eq("auth_id", auth).maybeSingle();
  const mio = String(c?.email_microsoft || "").toLowerCase(), da = String(r.j?.from?.emailAddress?.address || "").toLowerCase();
  const m = messaggio(r.j, mio && da === mio ? "uscita" : "entrata");
  const { data, error } = await db.rpc("crm_posta_registra", { p_auth: auth, p_lista: [m], p_forza: true, p_letta: false });
  if (error) throw error;
  if (data?.errore) throw new Avviso(String(data.errore));
  return { id: data?.id || null, collegate: data?.collegate || 0 };
}
