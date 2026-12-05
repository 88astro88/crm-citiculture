// CRM Citiculture — calendario Outlook, primo passo (4/12/2026, voce 72, richiesta di Paolo). Sola lettura del calendario.
// Funzione che gira sui server di Supabase (Edge Function «ms-collega»). La chiama la pagina del CRM, con l'accesso di chi è entrato.
// Azioni (POST, corpo JSON, sempre con «schema»: public | prova | collaudo):
//   «collega» {ritorno}  prepara l'accesso a Microsoft (state + PKCE) e restituisce l'indirizzo della pagina di accesso Microsoft;
//                        da lì Microsoft torna alla funzione «ms-ritorno», che salva il collegamento e rimanda a «ritorno».
//   «sincronizza» {forza} legge il calendario (calendarView, da 3 mesi fa a 12 mesi avanti) e rinnova la copia in evento_outlook;
//                        senza «forza» non rilegge se l'ultimo giro ha meno di 5 minuti.
//   «scollega»           toglie token, collegamento ed eventi.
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
const PERMESSI = "openid profile email offline_access User.Read Calendars.Read";
const RITORNI = [/^https:\/\/crm-citiculture\.citiculture\.workers\.dev(\/|$)/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/];
const MESI_PRIMA = 3, MESI_DOPO = 12, PAUSA_MIN = 5;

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

// access token nuovo dal refresh token (Microsoft ne dà anche uno di refresh nuovo: si salva al posto del vecchio)
async function accessToken(db: any, auth: string): Promise<string> {
  const { data: rt, error } = await db.rpc("crm_ms_token", { p_auth: auth });
  if (error) throw error;
  if (!rt) throw new Avviso("Outlook non è collegato");
  const tenant = Deno.env.get("MS_TENANT_ID") || "", cid = Deno.env.get("MS_CLIENT_ID") || "", seg = Deno.env.get("MS_CLIENT_SECRET") || "";
  if (!tenant || !cid || !seg) throw new Error("configurazione Microsoft incompleta (MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET)");
  const r = await fetch("https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cid, client_secret: seg, grant_type: "refresh_token", refresh_token: rt, scope: PERMESSI }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    if (j.error === "invalid_grant") throw new Avviso("Il collegamento a Outlook è scaduto o è stato revocato: ricollegalo dal menu della sigla");
    throw new Error("Microsoft non rinnova l'accesso: " + (j.error_description || j.error || r.status));
  }
  if (j.refresh_token && j.refresh_token !== rt) {
    const { error: e2 } = await db.rpc("crm_ms_salva_collegamento", { p_auth: auth, p_email: null, p_nome: null, p_token: j.refresh_token, p_permessi: j.scope || null });
    if (e2) throw e2;
  }
  return j.access_token;
}

function ora(s: string | undefined): string { return String(s || "").slice(0, 19); }   // «2026-12-04T09:00:00.0000000» → secondi

async function sincronizza(db: any, auth: string): Promise<number> {
  const at = await accessToken(db, auth);
  const oggi = new Date(), da = new Date(Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth() - MESI_PRIMA, 1)), a = new Date(Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth() + MESI_DOPO + 1, 1));
  const campi = "id,iCalUId,subject,start,end,isAllDay,location,sensitivity,showAs,isOrganizer,webLink,onlineMeeting,seriesMasterId,isCancelled";
  let url: string | null = "https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=" + da.toISOString() + "&endDateTime=" + a.toISOString() + "&$select=" + campi + "&$top=500";
  const ev: unknown[] = [];
  for (let giri = 0; url && giri < 40; giri++) {
    const r: Response = await fetch(url, { headers: { Authorization: "Bearer " + at, Prefer: 'outlook.timezone="Europe/Rome"' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) throw new Avviso("Microsoft non dà il permesso di leggere il calendario (manca il consenso per Calendars.Read)");
      throw new Error("Microsoft Graph: " + (j?.error?.message || r.status));
    }
    for (const e of j.value || []) {
      if (e.isCancelled) continue;
      ev.push({
        id: e.id, ical_uid: e.iCalUId, titolo: e.subject || "", inizio: ora(e.start?.dateTime), fine: ora(e.end?.dateTime),
        tutto_il_giorno: !!e.isAllDay, luogo: e.location?.displayName || null, privato: e.sensitivity === "private" || e.sensitivity === "confidential",
        mostra_come: e.showAs || null, organizzatore: e.isOrganizer ?? null, link_web: e.webLink || null,
        link_call: e.onlineMeeting?.joinUrl || null, serie: e.seriesMasterId || null,
      });
    }
    url = j["@odata.nextLink"] || null;
  }
  const { data: n, error } = await db.rpc("crm_ms_salva_eventi", { p_auth: auth, p_da: da.toISOString(), p_a: a.toISOString(), p_eventi: ev });
  if (error) throw error;
  return Number(n) || 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta(405, { errore: "solo POST" });
  let db: any = null, auth = "";
  try {
    const url = Deno.env.get("SUPABASE_URL") || "", chiave = chiaveServizio();
    if (!url || !chiave) return risposta(500, { errore: "configurazione della funzione incompleta" });
    const admin = createClient(url, chiave, { auth: { persistSession: false, autoRefreshToken: false } });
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
        client_id: cid, response_type: "code", response_mode: "query", scope: PERMESSI, state: stato, prompt: "select_account",
        redirect_uri: url.replace(/\/$/, "") + "/functions/v1/ms-ritorno", code_challenge: await sfida(verifica), code_challenge_method: "S256",
      });
      return risposta(200, { ok: true, url: "https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/authorize?" + q.toString() });
    }
    if (corpo.azione === "sincronizza") {
      const { data: c } = await db.from("collegamento_microsoft").select("sincronizzato_il").eq("auth_id", auth).maybeSingle();
      if (!c) return risposta(200, { ok: true, collegato: false });
      if (!corpo.forza && c.sincronizzato_il && Date.now() - Date.parse(c.sincronizzato_il) < PAUSA_MIN * 60e3) return risposta(200, { ok: true, collegato: true, saltato: true });
      const n = await sincronizza(db, auth);
      await db.rpc("crm_ms_esito", { p_auth: auth, p_errore: "" });
      return risposta(200, { ok: true, collegato: true, eventi: n });
    }
    if (corpo.azione === "scollega") {
      const { error } = await db.rpc("crm_ms_scollega", { p_auth: auth });
      if (error) throw error;
      return risposta(200, { ok: true });
    }
    return risposta(400, { errore: "azione sconosciuta" });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (db && auth) { try { await db.rpc("crm_ms_esito", { p_auth: auth, p_errore: msg }); } catch (_) { /* niente */ } }
    return risposta(e instanceof Avviso ? 409 : 400, { errore: msg });
  }
});
