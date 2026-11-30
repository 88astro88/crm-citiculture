// CRM Citiculture — accessi al CRM (30/11/2026, richiesta di Paolo).
// Funzione che gira sui server di Supabase (Edge Function «crm-accessi»). La chiama la finestra Utenti del CRM, solo il superamministratore.
// Azione «imposta_accesso» {email, password, schema?}: se l'account di accesso con quell'email non esiste lo crea (già confermato),
// se esiste gli imposta la password nuova. Poi lo collega all'utente del CRM con la stessa email e lo scrive nel registro.
// La chiave segreta di Supabase la dà Supabase stesso alla funzione (variabili d'ambiente): non passa mai dalla pagina né da git.
// Le password non si leggono e non si conservano: si passano a Supabase Auth, che ne tiene solo l'impronta.
// Impostazione nel pannello: «Verify JWT» SPENTO (l'accesso lo controlla questa funzione, con getUser).
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function risposta(stato: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, "Content-Type": "application/json" } });
}
function chiaveServizio(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (k) return k;
  try { const s = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return s.default || (Object.values(s)[0] as string) || ""; } catch (_) { return ""; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta(405, { errore: "solo POST" });
  try {
    const url = Deno.env.get("SUPABASE_URL") || "", chiave = chiaveServizio();
    if (!url || !chiave) return risposta(500, { errore: "configurazione della funzione incompleta" });
    const admin = createClient(url, chiave, { auth: { persistSession: false, autoRefreshToken: false } });

    // chi chiama? deve essere entrato nel CRM ed essere il superamministratore
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: chi, error: e1 } = await admin.auth.getUser(jwt);
    if (e1 || !chi?.user) return risposta(401, { errore: "accesso non valido: rientra nel CRM" });
    const corpo = await req.json().catch(() => ({}));
    const schema = corpo.schema === "prova" ? "prova" : "public";
    const db = admin.schema(schema);
    const { data: io } = await db.from("utente").select("id, ruolo, attivo").eq("auth_id", chi.user.id).maybeSingle();
    if (!io || !io.attivo || io.ruolo !== "superadmin") return risposta(403, { errore: "PERMESSO: solo il superamministratore imposta gli accessi" });

    if (corpo.azione !== "imposta_accesso") return risposta(400, { errore: "azione sconosciuta" });
    const email = String(corpo.email || "").trim().toLowerCase(), pw = String(corpo.password || "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return risposta(400, { errore: "email non valida" });
    if (pw.length < 6) return risposta(400, { errore: "la password ha almeno 6 caratteri" });

    // l'account esiste già? (pochi utenti: si scorre l'elenco)
    let trovato: { id: string } | null = null;
    for (let pagina = 1; pagina < 50 && !trovato; pagina++) {
      const { data, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: 200 });
      if (error) throw error;
      trovato = data.users.find((u) => (u.email || "").toLowerCase() === email) || null;
      if (data.users.length < 200) break;
    }
    let id: string, creato = false;
    if (trovato) {
      const { error } = await admin.auth.admin.updateUserById(trovato.id, { password: pw });
      if (error) throw error;
      id = trovato.id;
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true });
      if (error) throw error;
      id = data.user!.id; creato = true;
    }
    // collega l'account all'utente del CRM con quell'email e lo scrive nel registro (firmato dal superamministratore)
    const { error: e3 } = await db.rpc("crm_accesso_impostato", { p_email: email, p_auth: id, p_da: chi.user.id, p_creato: creato });
    if (e3) throw e3;
    return risposta(200, { ok: true, creato });
  } catch (e) {
    return risposta(400, { errore: String((e as Error)?.message || e) });
  }
});
