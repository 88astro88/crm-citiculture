// CRM Citiculture — ritorno da Microsoft dopo «Collega Outlook» (4/12/2026, voce 72). È l'«URI di reindirizzamento» registrato
// nell'app «CRM Citiculture» su Microsoft Entra (INTEGRAZIONE_OUTLOOK.md §2). Microsoft ci manda il browser con ?code=…&state=…
// (o ?error=…). La funzione:
//   1. ritrova il biglietto (accesso_microsoft_in_corso) dallo «state»: lo schema è scritto davanti allo state («prova.xxxx»);
//   2. scambia il codice con i token (segreto dell'app + PKCE);
//   3. legge nome e indirizzo dell'account Microsoft (Graph /me);
//   4. salva il refresh token nella cassaforte del database (crm_ms_salva_collegamento) e rimanda alla pagina del CRM con
//      ?outlook=collegato (o ?outlook=errore&motivo=…).
// 7/12/2026: permesso Calendars.ReadWrite (il CRM scrive nel calendario); basta anche la sola lettura, la scrittura poi dirà se manca.
// Nessun segreto nella pagina, nell'indirizzo o nei documenti. Impostazione nel pannello: «Verify JWT» SPENTO (Microsoft non ha il JWT).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SCHEMI = ["public", "prova", "collaudo"];
const PERMESSI = "openid profile email offline_access User.Read Calendars.ReadWrite";   // 7/12: anche scrittura (Nuovo evento, calendario «CRM Citiculture»). 11/12 (voce 76): Mail.Send e Mail.ReadWrite si aggiungono qui e in ms-collega (PERMESSI_ACCESSO) solo dopo il consenso dell'amministratore su Entra, altrimenti Microsoft blocca ogni «Collega»

function chiaveServizio(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (k) return k;
  try { const s = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return s.default || (Object.values(s)[0] as string) || ""; } catch (_) { return ""; }
}
function pagina(testo: string, stato = 400): Response {
  const t = testo.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
  return new Response('<!doctype html><meta charset="utf-8"><title>CRM Citiculture · Outlook</title><body style="font:16px system-ui;margin:3em">' +
    "<h2>Collegamento a Outlook</h2><p>" + t + "</p><p>Puoi chiudere questa scheda e tornare al CRM.</p></body>", { status: stato, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
function torna(ritorno: string, esito: string, motivo?: string): Response {
  const u = new URL(ritorno); u.searchParams.set("outlook", esito); if (motivo) u.searchParams.set("motivo", motivo.slice(0, 200));
  return new Response(null, { status: 302, headers: { Location: u.toString() } });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return pagina("Richiesta non valida.", 405);
  const q = new URL(req.url).searchParams, state = q.get("state") || "";
  const schema = state.split(".")[0];
  if (!state || SCHEMI.indexOf(schema) < 0) return pagina("Richiesta non valida: manca il riferimento del collegamento.");
  const url = Deno.env.get("SUPABASE_URL") || "", chiave = chiaveServizio();
  if (!url || !chiave) return pagina("Configurazione della funzione incompleta.", 500);
  const db: any = createClient(url, chiave, { auth: { persistSession: false, autoRefreshToken: false } }).schema(schema);

  // il biglietto vale una volta sola e per 15 minuti
  const { data: b } = await db.from("accesso_microsoft_in_corso").select("*").eq("stato", state).maybeSingle();
  if (!b) return pagina("Il collegamento è scaduto o è già stato usato: riprova da «Collega Outlook» nel CRM.");
  await db.from("accesso_microsoft_in_corso").delete().eq("stato", state);
  if (Date.now() - Date.parse(b.creato_il) > 15 * 60e3) return torna(b.ritorno, "errore", "Tempo scaduto: riprova.");

  if (q.get("error")) {
    const d = q.get("error_description") || q.get("error") || "";
    const m = /AADSTS65001|AADSTS90094|admin/i.test(d) ? "Serve il consenso dell'amministratore Microsoft 365 per i permessi chiesti (calendario e posta)."
      : q.get("error") === "access_denied" ? "Accesso a Microsoft annullato." : "Microsoft ha risposto: " + d.split("\n")[0];
    return torna(b.ritorno, "errore", m);
  }
  const code = q.get("code") || "";
  if (!code) return torna(b.ritorno, "errore", "Microsoft non ha mandato il codice di accesso.");

  try {
    const tenant = Deno.env.get("MS_TENANT_ID") || "", cid = Deno.env.get("MS_CLIENT_ID") || "", seg = Deno.env.get("MS_CLIENT_SECRET") || "";
    if (!tenant || !cid || !seg) return torna(b.ritorno, "errore", "Configurazione Microsoft incompleta su Supabase.");
    const r = await fetch("https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: cid, client_secret: seg, grant_type: "authorization_code", code, code_verifier: b.verifica,
        redirect_uri: url.replace(/\/$/, "") + "/functions/v1/ms-ritorno", scope: PERMESSI }),
    });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || !t.access_token) return torna(b.ritorno, "errore", "Microsoft non ha dato l'accesso: " + String(t.error_description || t.error || r.status).split("\n")[0]);
    if (!t.refresh_token) return torna(b.ritorno, "errore", "Microsoft non ha dato l'accesso continuativo (offline_access).");
    if (!/Calendars\.Read/i.test(t.scope || "")) return torna(b.ritorno, "errore", "Microsoft non ha concesso il permesso di leggere il calendario.");
    const me = await fetch("https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName", { headers: { Authorization: "Bearer " + t.access_token } }).then((x) => x.json()).catch(() => ({}));
    const { error } = await db.rpc("crm_ms_salva_collegamento", { p_auth: b.auth_id, p_email: me.mail || me.userPrincipalName || null, p_nome: me.displayName || null,
      p_token: t.refresh_token, p_permessi: t.scope || null });
    if (error) throw error;
    return torna(b.ritorno, "collegato");
  } catch (e) {
    return torna(b.ritorno, "errore", String((e as Error)?.message || e));
  }
});
