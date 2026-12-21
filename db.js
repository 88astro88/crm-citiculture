/* CRM Citiculture — COLLEGAMENTO A SUPABASE (30/11/2026, passo 4: lettura e, dal pomeriggio, scrittura).
   Decisione di Paolo del 30/11: la pagina parla direttamente con Supabase, con la sola chiave pubblica (config.js);
   la protezione sta nell'accesso (Supabase Auth) e nelle regole riga per riga del database (migrazione 005).
   Cosa fa, in ordine:
   1. accesso con email e password (Supabase Auth); la sessione resta in questo browser (chiave «crm_auth») finché non si esce;
   2. abbina l'account all'utente del CRM (crm_collega_utente) e legge tutte le tabelle che l'utente può vedere;
   3. rimette i dati nella forma di oggi: window.CRM_DATI (come crm_dati.js) e le chiavi «crm_…» (ARCHITETTURA.md §10),
      tenute IN MEMORIA: i dati dell'uso offline salvati in questo browser non vengono né letti né toccati;
   4. carica le parti del programma (stile-paolo.js, utenti.js, crm.js, anag.js, azioni.js, dasistemare.js), che non sanno
      da dove arrivano i dati.
   5. dal 30/11 pomeriggio salva ogni modifica (sezione SCRITTURA qui sotto); l'avviso in basso dice «Salvato», «Salvataggio…»,
      «Modifiche in attesa» (senza rete: riprova da solo) o «NON SALVATO» (conflitto o permesso: si ricarica).
   Le preferenze di vista (crm_vista, crm_gruppi, tema…) restano nel browser come oggi.
   Nessuna libreria esterna: le chiamate a Supabase sono fetch semplici (Auth: /auth/v1, dati: /rest/v1). */
(function () {
"use strict";
var VERSIONE = "db.js 2026-12-02 modello nuovo degli accessi";
var CFG = window.CRM_CONFIG || {};
var SCHEMA = (location.search.match(/[?&]schema=([a-z_]+)/) || [])[1] || CFG.schema || "public";
var KA = "crm_auth", KS = "crm_sessione";
/* 1/12: «Vedi come» (migrazione 012). Il superamministratore apre una scheda nuova con ?vedicome=<codice della persona>: ogni chiamata porta
   l'intestazione x-crm-vedi-come e il DATABASE applica le regole di quella persona (si vede esattamente quello che vede lei).
   Sola visualizzazione: la pagina non manda nessun salvataggio e il database rifiuterebbe comunque ogni scrittura. */
var VC = (function () { var v = ""; try { v = new URLSearchParams(location.search).get("vedicome") || ""; } catch (e) {} return /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : ""; })();
/* «Password dimenticata?»: acceso da config.js (recuperoPassword); nelle prove automatiche anche con ?recupero=1 */
var RECUPERO = !!CFG.recuperoPassword || (!!navigator.webdriver && /[?&]recupero=1/.test(location.search));
var PARTI = ["stile/stile-paolo.js", "utenti.js", "crm.js", "anag.js", "azioni.js", "dasistemare.js", "outlook.js", "posta.js", "esporta.js", "chiavi.js"];   /* 21/12: chiavi.js = chiavi API e MCP (migrazione 029) */   /* 21/12: esporta.js = esportazione in Excel (migrazione 028) */   /* 21/12: posta.js = posta di Outlook nel CRM (voce 76 punto 6) */   /* 4/12: outlook.js = calendario Outlook (voce 72) */
/* 2/12 (voce 64): se il database ha il modello nuovo degli accessi (migrazioni 013-015) si carica anche accessi.js, prima di utenti.js */
var ACC = null;
/* chiavi dei dati (ARCHITETTURA.md §10): servite dalla memoria, mai dal browser */
var DATI = ["crm_pipe", "crm_spostamenti", "crm_quando", "crm_campi", "crm_nuovi", "crm_sosp", "crm_chiusure", "crm_forzature", "crm_ordine",
  "crm_eliminati", "crm_utenti", "crm_utente", "crm_registro", "crm_cestino", "crm_split_v1", "crm_anag", "crm_azioni", "crm_ut_v2",
  "crm_azdata_v1", "crm_azdata_v2", "crm_azdata_v3", "crm_azdata_v4", "crm_azdata_v5", "crm_azdata_v6", "crm_azdata_v7"];
var LS = window.localStorage, SS = window.sessionStorage, MEM = {};

/* ---------- piccoli attrezzi ---------- */
function $(s) { return document.querySelector(s); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
var FMT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
function roma(ts) { if (!ts) return ""; var d = new Date(ts); return isNaN(d) ? "" : FMT.format(d).replace("T", " ").slice(0, 16); }   // «aaaa-mm-gg hh:mm», ora di Roma (orari del CRM di oggi)
function romaS(ts) { if (!ts) return ""; var d = new Date(ts); if (isNaN(d)) return ""; var s = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d); return s.replace("T", " ").slice(0, 19); }
function leggiJ(k) { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } }

/* ---------- Supabase: accesso ---------- */
function sessione() { return leggiJ(KA); }
function salvaSessione(s) { try { LS.setItem(KA, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || (Math.floor(Date.now() / 1000) + (s.expires_in || 3600)), email: (s.user && s.user.email) || "" })); } catch (e) {} }
function auth(tipo, corpo, token) {
  var h = { "apikey": CFG.chiavePubblica, "Content-Type": "application/json" }; if (token) h.Authorization = "Bearer " + token;
  return fetch(CFG.url + "/auth/v1/" + tipo, { method: tipo === "user" ? "PUT" : "POST", headers: h, body: JSON.stringify(corpo || {}) })
    .then(function (r) { return r.text().then(function (t) { var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {} if (!r.ok) { var err = new Error(j.error_description || j.msg || j.message || ("errore " + r.status)); err.stato = r.status; throw err; } return j; }); });
}
function entra(email, pw) { return auth("token?grant_type=password", { email: email, password: pw }).then(function (s) { salvaSessione(s); return s; }); }
function rinnova() {
  var s = sessione(); if (!s || !s.refresh_token) return Promise.reject(new Error("nessuna sessione"));
  if (s.expires_at - 90 > Date.now() / 1000) return Promise.resolve(s);
  return auth("token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(function (n) { salvaSessione(n); return sessione(); });
}
function esci() {
  if (VC) { chiudiVC(); return; }   // 1/12: in «Vedi come» si chiude la scheda, non si esce dall'accesso (che è quello del superamministratore)
  var s = sessione(); try { LS.removeItem(KA); SS.removeItem(KS); } catch (e) {}
  var fine = function () { var u = new URL(location.href); u.searchParams.delete("utente"); location.replace(u.toString()); };
  if (s && s.access_token) auth("logout", {}, s.access_token).then(fine, fine); else fine();
}
function verifica(pw) { var s = sessione(); return entra((s && s.email) || "", pw); }   // la password attuale è giusta? (rientra con la stessa email)
function cambiaPassword(nuova) { return rinnova().then(function (s) { return auth("user", { password: nuova }, s.access_token); }); }

/* ---------- Supabase: dati ---------- */
function rest(percorso, opz) {
  opz = opz || {};
  return rinnova().then(function (s) {
    var h = { "apikey": CFG.chiavePubblica, "Authorization": "Bearer " + s.access_token, "Accept-Profile": SCHEMA, "Content-Profile": SCHEMA, "Content-Type": "application/json" };
    if (opz.range) { h["Range-Unit"] = "items"; h.Range = opz.range; }
    if (VC) h["x-crm-vedi-come"] = VC;   // 1/12: «Vedi come»
    return fetch(CFG.url + "/rest/v1/" + percorso, { method: opz.metodo || "GET", headers: h, body: opz.corpo ? JSON.stringify(opz.corpo) : undefined });
  }).then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!r.ok) { var e = new Error((j && (j.message || j.hint)) || ("errore " + r.status) ); e.stato = r.status; throw e; } return j; }); });
}
function tutta(tab, ordine) {   // una tabella intera, a pagine di 1000 righe (limite di Supabase)
  var righe = [], PAG = 1000;
  function pagina(da) {
    return rest(tab + "?select=*&order=" + ordine, { range: da + "-" + (da + PAG - 1) }).then(function (l) { l = l || []; righe = righe.concat(l); return l.length === PAG ? pagina(da + PAG) : righe; });
  }
  return pagina(0);
}
function rpc(nome, arg) { return rest("rpc/" + nome, { metodo: "POST", corpo: arg || {} }); }
/* 30/11: funzioni che girano sui server di Supabase (Edge Functions), con l'accesso di chi è entrato */
function funzione(nome, corpo) {
  return rinnova().then(function (s) {
    return fetch(CFG.url + "/functions/v1/" + nome, { method: "POST", headers: { "apikey": CFG.chiavePubblica, "Authorization": "Bearer " + s.access_token, "Content-Type": "application/json" }, body: JSON.stringify(corpo || {}) });
  }).then(function (r) { return r.text().then(function (t) { var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {} if (!r.ok || j.errore) { var e = new Error(j.errore || j.message || ("errore " + r.status)); e.stato = r.status; throw e; } return j; }); });
}
/* 30/11 (Paolo): il superamministratore crea l'accesso di un utente o gli dà una password nuova (funzione «crm-accessi»).
   Prima si aspetta la fine dei salvataggi: l'utente appena creato nella finestra Utenti deve essere già nel database. */
function attendiSalvataggio() {   // la fine dei salvataggi in corso
  return new Promise(function (ok, ko) {
    var n = 0; (function aspetta() { if (SV.bloccato) return ko(new Error("salvataggio bloccato: ricarica la pagina")); if (!inSospeso()) return ok(); if (++n > 150) return ko(new Error("salvataggio troppo lento: riprova")); setTimeout(aspetta, 100); })();
  });
}
function impostaAccesso(email, pw) {
  return attendiSalvataggio().then(function () { return funzione("crm-accessi", { azione: "imposta_accesso", email: email, password: pw, schema: SCHEMA }); });
}
/* 2/12 (voce 64): le scritture della finestra «Persone e accessi» del modello nuovo (utenze, persone gestite, pipeline assegnate),
   dei messaggi e delle eccezioni: subito, in una chiamata crm_salva a sé, dopo gli altri salvataggi */
function salvaAcc(ops) {
  if (VC) return Promise.reject(new Error("Vedi come: sola visualizzazione"));
  return attendiSalvataggio().then(function () { return rpc("crm_salva", { ops: ops }); });
}
var TABELLE = { utente: "id", utente_visibilita: "utente_id,responsabile_id", utente_pipeline: "utente_id,pipeline_id", pipeline_categoria: "ordine,id", pipeline: "ordine,id", pipeline_stato: "pipeline_id,ordine",
  deal: "id", deal_collaboratore: "deal_id,utente_id", deal_azienda: "deal_id,ordine", deal_contatto: "deal_id,ordine", deal_etichetta: "deal_id,nome",
  azienda: "id", contatto: "id", azienda_contatto: "azienda_id,contatto_id", recapito: "id", indirizzo: "id", valutazione: "id",
  rapporto_social: "utente_id,contatto_id", consenso: "contatto_id,tipo", azienda_progetto: "azienda_id,pipeline_id",
  azione_tipo: "ordine", azione: "id", azione_contatto: "azione_id,contatto_id", azione_azienda: "azione_id,azienda_id", azione_collegamento: "azione_id,gestisce_azione_id" };
var MAXR = 6000;   // come il registro del browser (utenti.js)
function leggiTutto(sono) {
  var nomi = Object.keys(TABELLE), T = {};
  var l = nomi.map(function (t) { return tutta(t, TABELLE[t]).then(function (x) { T[t] = x; }); });
  l.push(rpc("crm_deal_altri").then(function (x) { T.altri = x || []; }));
  l.push(rpc("crm_cestino_ripristini").then(function (x) { T.ripristini = x || []; }, function () { T.ripristini = []; }));   // 30/11 (AW): ripristini del cestino, dal registro   // deal che l'utente non vede: solo quanti sono, per azienda e contatto
  l.push(sono === "superadmin" ? registroDb().then(function (x) { T.registro = x; })
    : rpc("crm_registro_mio").then(function (x) { T.registro = x || []; }, function () { T.registro = []; }));   // 30/11 notte: il proprio registro
  return Promise.all(l).then(function () { return T; });
}
function registroDb() {   // le ultime MAXR righe, dalla più recente (solo il superamministratore: le regole del database lo garantiscono)
  var righe = [];
  function pagina(da) { return rest("registro?select=*&order=id.desc", { range: da + "-" + (da + 999) }).then(function (l) { l = l || []; righe = righe.concat(l); return l.length === 1000 && righe.length < MAXR ? pagina(da + 1000) : righe.slice(0, MAXR); }); }
  return pagina(0);
}

/* 2/12 (voce 64, modello nuovo degli accessi): se il database ha le tabelle nuove (013-015) si leggono anche le utenze (la propria;
   il superadmin tutte), le persone per cui agiscono, le pipeline assegnate, la parete dei ruoli, i messaggi e (superadmin) le eccezioni.
   Se non le ha (schema non ancora aggiornato) la pagina resta com'era. */
function leggiAcc(io) {
  return tutta("utenza", "id").then(function (z) {
    var A = { utenze: z || [], io: (z || []).filter(function (x) { return x.persona_id === io; })[0] || null, ioPersona: io };
    var l = [tutta("utenza_persona", "utenza_id,persona_id").then(function (x) { A.up = x; }), tutta("pipeline_accesso", "utenza_id,pipeline_id").then(function (x) { A.pa = x; }),
      tutta("ruolo_parete", "ruolo,permesso").then(function (x) { A.parete = x; }), tutta("messaggio", "id.desc").then(function (x) { A.messaggi = x; }),
      A.io && A.io.superadmin ? tutta("eccezione", "id.desc").then(function (x) { A.eccezioni = x; }) : Promise.resolve(A.eccezioni = [])];
    return Promise.all(l).then(function () { return A; });
  }, function (e) { if (e.stato === 404 || /PGRST205|utenza/i.test(e.message || "")) return null; throw e; });
}
function preparaAcc(T) {   // i dati del modello nuovo per accessi.js (window.CRM_DB.acc)
  var per = {}, pip = {}, dl = {};
  T.utente.forEach(function (u) { per[u.id] = { id: u.id, codice: u.codice, nome: u.nome, sigla: u.sigla, attivo: u.attivo }; });
  T.pipeline.forEach(function (p) { pip[p.id] = p.nome; });
  T.deal.forEach(function (d) { dl[d.id] = { codice: d.codice, titolo: d.titolo }; });
  window.CRM_DB.acc = Object.assign({}, ACC, { persone: per, pipNome: pip, deal: dl, na: NA_NOME });
}

/* ---------- dal database alla forma di oggi ---------- */
function costruisci(T, io) {
  var by = function (l, k) { var m = {}; (l || []).forEach(function (x) { m[x[k || "id"]] = x; }); return m; };
  var grp = function (l, k) { var m = {}; (l || []).forEach(function (x) { (m[x[k]] = m[x[k]] || []).push(x); }); return m; };
  var U = by(T.utente), P = by(T.pipeline), S = by(T.pipeline_stato), CAT = by(T.pipeline_categoria), A = by(T.azienda), C = by(T.contatto);
  var nomeU = function (id) { return id && U[id] ? U[id].nome : ""; }, codU = function (id) { return id && U[id] ? U[id].codice : ""; };
  var nomeA = function (id) { return A[id] ? A[id].nome : ""; };
  var nomeC = function (id) { var c = C[id]; return c ? ((c.nome || "") + " " + (c.cognome || "")).trim() : ""; };
  var D = by(T.deal), codD = function (id) { return D[id] ? D[id].codice : ""; };
  var AZ = by(T.azione), codAz = function (id) { return AZ[id] ? AZ[id].codice : ""; };
  var avvisi = [];

  /* pipeline e stati → crm_pipe */
  var pl = T.pipeline.slice().sort(function (a, b) { return a.ordine - b.ordine || a.id - b.id; });
  var statiP = grp(T.pipeline_stato, "pipeline_id"), def = {}, tipo = {}, pipCd = {};
  pl.forEach(function (p) {
    var l = (statiP[p.id] || []).sort(function (a, b) { return a.ordine - b.ordine; }).map(function (s) { tipo[s.nome] = s.tipo; var x = { n: s.nome, t: s.tipo }; if (s.durata_max_giorni) x.g = s.durata_max_giorni; return x; });
    def[p.nome] = { stati: l, rinom: {} }; if (p.categoria_id && CAT[p.categoria_id]) def[p.nome].cat = CAT[p.categoria_id].nome;
    if (p.creato_da) { def[p.nome].cd = codU(p.creato_da); pipCd[p.nome] = codU(p.creato_da); }   // 30/11 (profili): chi ha creato la pipeline
  });
  var speciale = pl.filter(function (p) { return p.speciale; })[0];
  var crm_pipe = { def: def, ren: {}, canc: [], ordine: pl.map(function (p) { return p.nome; }),
    cats: T.pipeline_categoria.slice().sort(function (a, b) { return a.ordine - b.ordine; }).map(function (c) { return c.nome; }), seedCat: 1, attivati: 1 };

  /* utenti → crm_utenti */
  var vis = grp(T.utente_visibilita, "utente_id"), upip = grp(T.utente_pipeline || [], "utente_id");
  window.CRM_PIPECD = pipCd;
  var crm_utenti = T.utente.map(function (u) { return { id: u.codice, nome: u.nome, sigla: u.sigla, email: u.email || "", ruolo: u.ruolo, attivo: u.attivo,
    vede: (vis[u.id] || []).map(function (v) { return U[v.responsabile_id] ? U[v.responsabile_id].sigla : ""; }).filter(Boolean),
    nonAss: !!u.vede_non_assegnati, fuso: u.fuso_orario, fascia: u.fascia_oraria || "", creato: romaS(u.creato_il), creato_da: codU(u.creato_da),
    /* 30/11: profilo e permessi (migrazione 009) */
    tipo: u.tipo_utente || "personalizzato", dealVis: u.deal_visibilita || "propri", pipVis: u.pipeline_visibilita || "tutte", pipGest: u.pipeline_gestione || "nessuna",
    anagVis: u.anagrafiche_visibilita || "tutte", creaDeal: u.crea_deal !== false, utentiGest: u.utenti_gestione || "nessuna", registroVis: u.registro_visibilita || "proprio",
    daSistemare: !!u.da_sistemare, cestinoAutori: !!u.cestino_autori, accesso: T.utenza ? T.utenza.some(function (z) { return z.persona_id === u.id && !!z.auth_id; }) : !!u.auth_id,   /* 30/11 (011): la persona ha l'accesso al CRM */
    pipeline: (upip[u.id] || []).map(function (x) { return P[x.pipeline_id] ? P[x.pipeline_id].nome : ""; }).filter(Boolean) }; });

  /* deal → CRM_DATI.deals (importati da Mokapen) e crm_nuovi (creati e copie), più le chiavi sovrapposte */
  var collab = grp(T.deal_collaboratore, "deal_id"), dAz = grp(T.deal_azienda, "deal_id"), dCt = grp(T.deal_contatto, "deal_id"), dEt = grp(T.deal_etichetta, "deal_id");
  var deals = [], nuovi = [], quando = {}, sosp = {}, chius = {}, ordine = {}, elim = [];
  T.deal.forEach(function (d) {
    var s = S[d.stato_id] || {}, p = P[d.pipeline_id] || {};
    var x = { id: d.codice, idm: d.idm || "", titolo: d.titolo,
      az: (dAz[d.id] || []).sort(function (a, b) { return a.ordine - b.ordine; }).map(function (r) { return nomeA(r.azienda_id); }),
      ct: (dCt[d.id] || []).sort(function (a, b) { return a.ordine - b.ordine; }).map(function (r) { return nomeC(r.contatto_id); }),
      resp: nomeU(d.responsabile_id), collab: (collab[d.id] || []).map(function (r) { return nomeU(r.utente_id); }),
      stato: s.nome, esito: s.tipo, prio: "", origine: d.origine || "", tag: (dEt[d.id] || []).map(function (r) { return r.nome; }), pl: [p.nome],
      creato: roma(d.creato_il), agg: roma(d.aggiornato_il), fine: d.scadenza || "", desc: d.descrizione || "", azioni: [], scad: "" };
    if (d.obiettivo_eur != null) x.obiettivo = Number(d.obiettivo_eur);
    if (d.creato_da) x.creato_da = codU(d.creato_da);
    if (d.copia_di_deal_id) x.copia_di = codD(d.copia_di_deal_id);
    if (T.utenza) { var ru = {}; (collab[d.id] || []).forEach(function (r) { if (r.ruolo === "collaboratore") ru[nomeU(r.utente_id)] = "collaboratore"; }); x.ruoli = ru; }   // 2/12 (voce 64): collaboratore o a supporto
    if (d.idm) deals.push(x); else nuovi.push(x);
    quando[d.codice] = {}; quando[d.codice][p.nome] = roma(d.stato_dal);
    if (d.standby) sosp[d.codice] = d.standby_motivo || "";
    if (d.chiusura_motivo || d.chiusa_il || d.chiusura_importo != null) {
      var h = { m: d.chiusura_motivo || "", q: roma(d.chiusa_il) }; if (d.chiusura_importo != null) h.i = Number(d.chiusura_importo);
      if (d.chiusura_azione_id) h.az = codAz(d.chiusura_azione_id); if (d.stato_prima_chiusura_id && S[d.stato_prima_chiusura_id]) h.pr = S[d.stato_prima_chiusura_id].nome;
      chius[d.codice] = h;
    }
    if (d.posizione != null) (ordine[p.nome + "|" + s.nome] = ordine[p.nome + "|" + s.nome] || []).push({ id: d.codice, n: d.posizione });
    if (d.eliminato_il) elim.push({ id: d.codice, q: roma(d.eliminato_il), u: codU(d.eliminato_da), m: d.eliminato_motivo || "" });
  });
  GREZZI = {}; deals.concat(nuovi).forEach(function (d) { GREZZI[d.id] = JSON.parse(JSON.stringify(d)); });
  Object.keys(ordine).forEach(function (k) { ordine[k] = ordine[k].sort(function (a, b) { return a.n - b.n; }).map(function (x) { return x.id; }); });

  /* aziende e contatti → crm_anag */
  var rec = { a: grp(T.recapito.filter(function (r) { return r.azienda_id; }), "azienda_id"), c: grp(T.recapito.filter(function (r) { return r.contatto_id; }), "contatto_id") };
  var ind = grp(T.indirizzo.filter(function (r) { return r.azienda_id; }), "azienda_id");
  var val = { a: by(T.valutazione.filter(function (v) { return v.azienda_id; }), "azienda_id"), c: by(T.valutazione.filter(function (v) { return v.contatto_id; }), "contatto_id") };
  var prog = grp(T.azienda_progetto, "azienda_id"), rap = grp(T.rapporto_social, "contatto_id"), cons = grp(T.consenso, "contatto_id");
  var anag = { az: {}, ct: {}, canc: { az: [], ct: [] }, leg: {}, seq: 0 };
  T.azienda.forEach(function (a) {
    var k = a.nome; if (a.eliminato_il) { anag.canc.az.push(k); return; } if (anag.az[k]) avvisi.push("due aziende con lo stesso nome: " + k);
    var rr = rec.a[a.id] || [], sito = rr.filter(function (r) { return r.tipo === "sito" && r.principale; })[0], i0 = (ind[a.id] || [])[0] || {}, v = val.a[a.id] || {};
    anag.az[k] = { k: k, nome: a.nome, domini: (a.domini || []).join(", "), tipo: a.tipo || "", settore: a.settore || "", dimensione: a.dimensione || "", fatturato: a.fatturato || "",
      sito: sito ? sito.valore : "", citta: i0.citta || "", prov: i0.provincia || "", cap: i0.cap || "", indirizzo: i0.via || "", paese: i0.paese || "",
      origine: a.origine || "", resp: nomeU(a.responsabile_id), desc: a.descrizione || "", note: a.note || "", etich: a.etichetta || "", lotto: a.lotto || "",
      aff: a.affidabilita || "", fonte: a.fonte || "", pert: v.pertinenza || 0, pot: v.potenziale || 0, racc: v.raggiungibilita || 0,
      rec: rr.filter(function (r) { return r !== sito; }).map(function (r) { return { t: r.tipo, v: r.valore, p: !!r.principale }; }),
      prog: (prog[a.id] || []).map(function (g) { return { pip: P[g.pipeline_id] ? P[g.pipeline_id].nome : "", stato: g.stato, motivo: g.motivo || "" }; }) };
  });
  var GR = ["", "1°", "2°", "3°"];
  T.contatto.forEach(function (c) {
    var k = nomeC(c.id); if (c.eliminato_il) { anag.canc.ct.push(k); return; } if (anag.ct[k]) avvisi.push("due contatti con lo stesso nome: " + k);
    var v = val.c[c.id] || {}, cc = {}; (cons[c.id] || []).forEach(function (x) { cc[x.tipo] = !!x.si_no; });
    anag.ct[k] = { k: k, nome: c.nome || "", cognome: c.cognome || "", saluto: c.saluto || "", nascita: c.data_nascita || "", lingue: c.lingue || "", origine: c.origine || "",
      resp: nomeU(c.responsabile_id), desc: c.descrizione || "", note: c.note || "", etich: c.etichetta || "", prio: c.priorita_dato || "", aff: c.affidabilita || "",
      fonte: c.fonte || "", cerca: !!c.da_cercare, nonRe: !!c.non_reinviare, nonReM: c.non_reinviare_motivo || "",
      pert: v.pertinenza || 0, pot: v.potenziale || 0, racc: v.raggiungibilita || 0,
      rec: (rec.c[c.id] || []).map(function (r) { return { t: r.tipo, v: r.valore, p: !!r.principale }; }),
      rap: (rap[c.id] || []).map(function (r) { return { u: nomeU(r.utente_id), grado: GR[r.grado || 0] || "", rich: r.richiesta_stato || "", data: r.richiesta_il || "" }; }), cons: cc };
  });
  /* legami: nel database sono tutti scritti; la pagina li ricava dai deal con una sola azienda. Quelli del database diventano «a mano» (man),
     quelli che la pagina ricaverebbe ma il database non ha diventano «tolti» (rim). */
  var SEP = "\u0001", inDb = {};
  T.azienda_contatto.forEach(function (l) { var a = nomeA(l.azienda_id), c = nomeC(l.contatto_id); if (!anag.az[a] || !anag.ct[c]) return; var lk = a + SEP + c; inDb[lk] = 1;
    var o = { man: 1, princ: !!l.principale, att: l.attivo !== false }; if (l.ruolo) o.ruolo = l.ruolo; if (l.dal) o.dal = l.dal; if (l.al) o.al = l.al; anag.leg[lk] = o; });
  deals.concat(nuovi).forEach(function (d) { if (d.az.length === 1) d.ct.forEach(function (c) { var lk = d.az[0] + SEP + c; if (!inDb[lk]) anag.leg[lk] = { rim: 1 }; }); });

  /* azioni → crm_azioni (tutte come «nuove»: nel database non c'è differenza tra importate e create) */
  var aCt = grp(T.azione_contatto, "azione_id"), aAz = grp(T.azione_azienda, "azione_id"), lega = grp(T.azione_collegamento, "azione_id");
  var DIR = { uscita: "out", entrata: "in" }, DER = { risposta: "risp", fail: "fail", nota_fail: "failnota", accettata: "acc", rifiutata: "rif" };
  var nuove = T.azione.slice().sort(function (a, b) { return a.id - b.id; }).map(function (a) {
    var r = { id: a.codice, tipo: a.tipo, dir: DIR[a.direzione] || "", quando: roma(a.quando), deal: codD(a.deal_id),
      ct: (aCt[a.id] || []).map(function (x) { return nomeC(x.contatto_id); }), az: (aAz[a.id] || []).map(function (x) { return nomeA(x.azienda_id); }),
      assegnata: nomeU(a.assegnata_a), autore: codU(a.autore), testo: a.descrizione || "", oggetto: a.oggetto || "", mod: a.modalita || "",
      durata: a.durata_min ? String(a.durata_min) : "", esec: a.stato === "completata" ? "fatta" : "pianificata", eseguita: roma(a.completata_il), prev: roma(a.prevista_il),
      riprog: a.n_riprogrammazioni || 0, retro: !!a.retroattiva, retroIl: roma(a.registrata_retro_il),
      lega: (lega[a.id] || []).map(function (x) { return codAz(x.gestisce_azione_id); }).filter(Boolean),
      deriv: DER[a.derivazione] || "", ann: !!a.eliminata, imp: false, creata: roma(a.creato_il), att: a.attesa_max_giorni || 999, olEv: a.outlook_evento || "" };   // 7/12 (voce 72): olEv = evento Outlook da cui è nata («Salva come azione»)
    if (a.posta) r.posta = a.posta;   // 18/12 (voce 76, migrazione 024): la mail mandata dal CRM (A, Cc, codici della conversazione, ora della programmata)
    if (a.data_presunta) r.datAuto = true;
    if (a.tipo === "forz") r.fz = { k: a.revisione_casistica || "", da: a.revisione_da || "", a: a.revisione_a || "" };
    return r;
  });

  /* cestino: ciò che nel database è eliminato (eliminato_il / eliminata), nella forma di utenti.js */
  var TT = by(T.azione_tipo || [], "codice"), cest = [], itD = function (q) { return q ? q.slice(8, 10) + "/" + q.slice(5, 7) + "/" + q.slice(0, 4) : ""; };
  var naDi = function (d) { return !!(P[d.pipeline_id] && P[d.pipeline_id].speciale); };
  T.deal.forEach(function (d) { if (!d.eliminato_il) return;
    cest.push({ id: "C-deal-" + d.codice, tipo: "deal", rif: d.codice, t: d.titolo, q: romaS(d.eliminato_il), u: codU(d.eliminato_da), m: d.eliminato_motivo || "", stato: "cestino", rq: "", ru: "",
      resp: nomeU(d.responsabile_id), collab: (collab[d.id] || []).map(function (r) { return nomeU(r.utente_id); }), na: naDi(d), cd: codU(d.creato_da) }); });
  T.azione.forEach(function (a) { if (!a.eliminata || !a.eliminata_motivo) return; var d = D[a.deal_id];   // senza motivo = eliminata insieme a un'altra (risposte, fail): nel cestino sta dentro quella
    cest.push({ id: "C-az-" + a.codice, tipo: "azione", rif: a.codice, deal: codD(a.deal_id), der: [], t: (TT[a.tipo] ? TT[a.tipo].nome : a.tipo) + " del " + itD(roma(a.quando)) + (d ? " · " + d.titolo : ""),
      q: romaS(a.eliminata_il), u: codU(a.eliminata_da), m: a.eliminata_motivo || "", stato: "cestino", rq: "", ru: "",
      resp: d ? nomeU(d.responsabile_id) : "", collab: d ? (collab[d.id] || []).map(function (r) { return nomeU(r.utente_id); }) : [], na: d ? naDi(d) : false, cd: d ? codU(d.creato_da) : "" }); });
  T.azienda.forEach(function (a) { if (a.eliminato_il) cest.push({ id: "C-az-" + a.codice, tipo: "az", rif: a.nome, t: a.nome, q: romaS(a.eliminato_il), u: codU(a.eliminato_da), m: a.eliminato_motivo || "", stato: "cestino", rq: "", ru: "" }); });
  T.contatto.forEach(function (c) { if (c.eliminato_il) { var k = ((c.nome || "") + " " + (c.cognome || "")).trim(); cest.push({ id: "C-ct-" + c.codice, tipo: "ct", rif: k, t: k, q: romaS(c.eliminato_il), u: codU(c.eliminato_da), m: c.eliminato_motivo || "", stato: "cestino", rq: "", ru: "" }); } });
  /* 30/11 (AW): gli elementi ripristinati tornano nel cestino come «Ripristinato il … da …» (dal registro, crm_cestino_ripristini) */
  (T.ripristini || []).forEach(function (r, i) {
    var x = { id: "C-rip-" + i, q: romaS(r.eliminato_il), u: codU(r.eliminato_da), m: r.motivo || "", stato: "ripristinato", rq: romaS(r.ripristinato_il), ru: codU(r.ripristinato_da) };
    if (r.tabella === "deal") { var d = D[r.record_id]; if (!d) return;
      cest.push(Object.assign(x, { tipo: "deal", rif: d.codice, t: d.titolo, resp: nomeU(d.responsabile_id), collab: (collab[d.id] || []).map(function (y) { return nomeU(y.utente_id); }), na: naDi(d), cd: codU(d.creato_da) })); }
    else if (r.tabella === "azione") { var a = AZ[r.record_id]; if (!a) return; var dd = D[a.deal_id];
      cest.push(Object.assign(x, { tipo: "azione", rif: a.codice, deal: codD(a.deal_id), der: [], t: (TT[a.tipo] ? TT[a.tipo].nome : a.tipo) + " del " + itD(roma(a.quando)) + (dd ? " · " + dd.titolo : ""),
        resp: dd ? nomeU(dd.responsabile_id) : "", collab: dd ? (collab[dd.id] || []).map(function (y) { return nomeU(y.utente_id); }) : [], na: dd ? naDi(dd) : false, cd: dd ? codU(dd.creato_da) : "" })); }
    else if (r.tabella === "azienda" && A[r.record_id]) cest.push(Object.assign(x, { tipo: "az", rif: A[r.record_id].nome, t: A[r.record_id].nome }));
    else if (r.tabella === "contatto" && C[r.record_id]) cest.push(Object.assign(x, { tipo: "ct", rif: nomeC(r.record_id), t: nomeC(r.record_id) }));
  });
  cest.sort(function (a, b) { return a.q < b.q ? -1 : 1; });

  /* registro del database nella forma di utenti.js: {q, u, k = tabella, p = «riferimento › campo», a = prima, b = dopo} */
  var rifDi = { deal: codD, azione: codAz, azienda: nomeA, contatto: nomeC, utente: codU,
    pipeline: function (id) { return P[id] ? P[id].nome : ""; }, pipeline_stato: function (id) { var x = S[id]; return x ? (P[x.pipeline_id] ? P[x.pipeline_id].nome + " / " : "") + x.nome : ""; },
    pipeline_categoria: function (id) { return CAT[id] ? CAT[id].nome : ""; } };
  var FK = { deal_id: codD, azione_id: codAz, gestisce_azione_id: codAz, azienda_id: nomeA, contatto_id: nomeC, utente_id: nomeU, responsabile_id: nomeU, assegnata_a: nomeU, autore: nomeU,
    creato_da: nomeU, eliminato_da: nomeU, eliminata_da: nomeU, standby_da: nomeU, valutato_da: nomeU, pipeline_id: rifDi.pipeline, stato_id: rifDi.pipeline_stato,
    stato_prima_chiusura_id: rifDi.pipeline_stato, categoria_id: rifDi.pipeline_categoria, copia_di_deal_id: codD, chiusura_azione_id: codAz };
  var breve = function (v) { if (v == null) return ""; v = String(v); return v.length > 160 ? v.slice(0, 157) + "…" : v; };
  var valore = function (campo, v) { if (v == null || v === "") return ""; var f = FK[campo]; return f && /^\d+$/.test(v) ? (f(+v) || v) : breve(v); };
  var reg = (T.registro || []).slice().reverse().map(function (r) {
    var rif = String(r.record_id), riga = null;
    if (r.tabella === "esportazione") {   // 21/12 (migrazione 028): un'esportazione in Excel
      var rie = {}; try { rie = JSON.parse(r.valore_dopo || "{}"); } catch (e) {}
      var conti = rie.righe ? Object.keys(rie.righe).map(function (k) { return k + " " + rie.righe[k]; }).join(", ") : (rie.fogli || []).join(", ");
      return { q: romaS(r.quando), u: r.da_super ? "@super" : codU(r.utente_id), k: "esportazione", p: "Excel › " + (r.campo === "tutto" ? "tutto il CRM" : "ciò che vede") + (rie.pipeline && rie.pipeline !== "tutte" ? " › " + rie.pipeline : ""), a: "", b: conti || "(esportato)" };
    }
    if (rifDi[r.tabella] && /^\d+$/.test(rif)) rif = rifDi[r.tabella](+rif) || rif;
    else { try { riga = JSON.parse(rif); } catch (e) {} }
    if (riga) { var cap = ["deal_id", "azione_id", "azienda_id", "contatto_id", "utente_id"].filter(function (k) { return riga[k] != null; });
      rif = cap.length ? FK[cap[0]](riga[cap[0]]) : rif; var resto = cap.slice(1).map(function (k) { return FK[k](riga[k]); }).concat(riga.nome ? [riga.nome] : []);
      return { q: romaS(r.quando), u: r.da_super ? "@super" : codU(r.utente_id), k: r.tabella, p: [rif].concat(resto).join(" › "), a: r.operazione === "elimina" ? "(c'era)" : "", b: r.operazione === "crea" ? "(aggiunto)" : "(tolto)" }; }
    return { q: romaS(r.quando), u: r.da_super ? "@super" : codU(r.utente_id), k: r.tabella, p: rif + " › " + (r.campo || (r.operazione === "crea" ? "(creato)" : "(eliminato)")),
      a: r.operazione === "modifica" ? valore(r.campo, r.valore_prima) : "", b: r.operazione === "modifica" ? valore(r.campo, r.valore_dopo) : r.operazione === "crea" ? "(creato)" : "(eliminato)" };
  });

  /* deal di altri: per nome di azienda e di contatto, come li conta anag.js */
  var altri = { az: {}, ct: {} };
  (T.altri || []).forEach(function (x) { var k = x.tipo === "azienda" ? nomeA(x.rif) : nomeC(x.rif), t = x.tipo === "azienda" ? "az" : "ct"; if (k) altri[t][k] = (altri[t][k] || 0) + x.n; });
  window.CRM_DB.altri = altri;

  var collegate = nuove.reduce(function (n, a) { return n + a.lega.length; }, 0);
  MEM = {
    crm_pipe: crm_pipe, crm_utenti: crm_utenti, crm_nuovi: nuovi, crm_spostamenti: {}, crm_campi: {}, crm_quando: quando, crm_sosp: sosp, crm_chiusure: chius,
    crm_ordine: ordine, crm_eliminati: elim, crm_forzature: [], crm_registro: reg, crm_cestino: cest, crm_anag: anag,
    crm_azioni: { nuove: nuove, ov: {}, seq: nuove.length }, crm_split_v1: 5, crm_ut_v2: 1,
    crm_azdata_v1: 1, crm_azdata_v2: 1, crm_azdata_v3: 1, crm_azdata_v4: 1, crm_azdata_v5: {}, crm_azdata_v6: {}, crm_azdata_v7: { collegate: collegate }
  };
  Object.keys(MEM).forEach(function (k) { MEM[k] = JSON.stringify(MEM[k]); });
  var na = speciale ? speciale.nome : "Non assegnati";
  window.CRM_DATI = { meta: { dati_al: roma(new Date().toISOString()), fonte: "Supabase (" + SCHEMA + ")",
    stati: (def[na] ? def[na].stati : []).map(function (s) { return s.n; }), stato_tipo: tipo, pipelines: crm_pipe.ordine.slice(),
    utenti: T.utente.map(function (u) { return { nome: u.nome, sigla: u.sigla }; }), generato: roma(new Date().toISOString()) }, deals: deals };
  if (avvisi.length) console.warn("[db.js] " + avvisi.join(" · "));
  return avvisi;
}

/* ---------- le chiavi dei dati servite dalla memoria ---------- */
function installaMemoria() {
  var g0 = Storage.prototype.getItem, s0 = Storage.prototype.setItem, r0 = Storage.prototype.removeItem;
  var dato = function (st, k) { return st === LS && DATI.indexOf(k) >= 0; };
  Storage.prototype.getItem = function (k) { if (dato(this, k)) return MEM.hasOwnProperty(k) ? MEM[k] : null; return g0.call(this, k); };
  Storage.prototype.setItem = function (k, v) { if (dato(this, k)) { if (MEM[k] !== String(v)) { MEM[k] = String(v); if (pronto && k !== "crm_registro") programma(); } return; } return s0.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (dato(this, k)) { delete MEM[k]; if (pronto) programma(); return; } return r0.call(this, k); };
}
var pronto = false;

/* ---------- SCRITTURA (30/11/2026, fase «scritture») ----------
   La pagina non cambia: ogni sua modifica passa già dalle chiavi «crm_…» in memoria. Dopo ogni gesto (le scritture di uno stesso gesto
   si raccolgono) qui si ricalcolano le righe delle tabelle dallo stato della pagina, si confrontano con l'ultimo salvataggio e si mandano
   SOLO le differenze in una chiamata, crm_salva (migrazione 006): passa tutta o niente, con le regole del database e la versione di ogni riga.
   Chiavi «naturali» delle righe: deal e azioni per id della pagina (codice DL-/AC-, o NUOVO-/AZ-N per i nuovi, a cui il database dà il codice);
   aziende e contatti per nome; utenti per codice; pipeline per nome; stati per ruolo (Prospect, Attivati, win, fail) o per nome. */
var GREZZI = {};   // i deal come li ha costruiti costruisci(), prima che crm.js tolga gli eliminati dal suo elenco
var ID = {}, VER = {}, ORIG = {}, BASE = null, NOMEST = {}, STAMP = {}, IO = { id: 0, codice: "" }, NA_NOME = "Non assegnati", ULTIMA = -1;   // ULTIMA: ultima riga di registro di altri vista all'apertura
var SV = { timer: 0, inCorso: false, ancora: false, bloccato: "", interno: "", rete: false }, salvati = 0, CODICI = {};   // CODICI: id della pagina → codice dato dal database ai record nuovi
var TAB_ORD = ["pipeline_categoria", "pipeline", "pipeline_stato", "utente", "utente_visibilita", "utente_pipeline", "azienda", "contatto", "azienda_contatto", "recapito", "indirizzo",
  "valutazione", "rapporto_social", "consenso", "azienda_progetto", "deal", "deal_collaboratore", "deal_azienda", "deal_contatto", "deal_etichetta",
  "azione", "azione_contatto", "azione_azienda", "azione_collegamento"];
var CON_ID = { utente: 1, pipeline_categoria: 1, pipeline: 1, pipeline_stato: 1, azienda: 1, contatto: 1, recapito: 1, indirizzo: 1, valutazione: 1, deal: 1, azione: 1 };
var CON_VER = { utente: 1, pipeline_categoria: 1, pipeline: 1, pipeline_stato: 1, azienda: 1, contatto: 1, deal: 1, azione: 1 };
var CHIAVI = { utente_visibilita: ["utente_id", "responsabile_id"], utente_pipeline: ["utente_id", "pipeline_id"], deal_collaboratore: ["deal_id", "utente_id"], deal_azienda: ["deal_id", "azienda_id"],
  deal_contatto: ["deal_id", "contatto_id"], deal_etichetta: ["deal_id", "nome"], azione_contatto: ["azione_id", "contatto_id"], azione_azienda: ["azione_id", "azienda_id"],
  azione_collegamento: ["azione_id", "gestisce_azione_id"], azienda_contatto: ["azienda_id", "contatto_id"], rapporto_social: ["utente_id", "contatto_id", "canale"],
  consenso: ["contatto_id", "tipo"], azienda_progetto: ["azienda_id", "pipeline_id"] };
var TS = { stato_dal: 1, chiusa_il: 1, eliminato_il: 1, eliminata_il: 1, creato_il: 1, quando: 1, completata_il: 1, prevista_il: 1, registrata_retro_il: 1, standby_il: 1 };
var RIF = { utente: "utente", deal: "deal", azione: "azione", azienda: "azienda", contatto: "contatto", pipeline: "pipeline", pipeline_categoria: "pipeline_categoria", stato: "pipeline_stato" };
var SEP = "\u0001";
function chiaveStato(p, ruolo, nome) { return p + "|" + (ruolo ? "#" + ruolo : nome); }
function nomeCt(c) { return ((c.nome || "") + " " + (c.cognome || "")).trim(); }

/* Da «aaaa-mm-gg hh:mm[:ss]» (ora di Roma, come la pagina) a data e ora assolute */
function isoRoma(s) {
  if (!s) return null; var m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s); if (!m) return null;
  var g = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  var off = function (t) { var p = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(romaS(new Date(t).toISOString())); return Date.UTC(+p[1], +p[2] - 1, +p[3], +p[4], +p[5], +p[6]) - t; };
  var t = g - off(g); t = g - off(t); return new Date(t).toISOString();
}
function adessoRoma() { return romaS(new Date().toISOString()); }

/* Mappe tra chiavi naturali e id del database, versioni delle righe */
function preparaId(T, me) {
  IO = { id: me.id, codice: me.codice }; ID = {}; VER = {}; ORIG = {};
  var m = function (t) { return ID[t] || (ID[t] = {}); }, ver = function (t, r) { if (r.versione != null) VER[t + ":" + r.id] = r.versione; };
  var P = {}, A = {}, C = {};
  T.utente.forEach(function (u) { m("utente")[u.codice] = u.id; ver("utente", u); });
  T.pipeline_categoria.forEach(function (c) { m("pipeline_categoria")[c.nome] = c.id; ver("pipeline_categoria", c); });
  T.pipeline.forEach(function (p) { P[p.id] = p.nome; m("pipeline")[p.nome] = p.id; ver("pipeline", p); if (p.speciale) NA_NOME = p.nome; });
  T.pipeline_stato.forEach(function (s) { m("pipeline_stato")[chiaveStato(P[s.pipeline_id], s.ruolo, s.nome)] = s.id; ver("pipeline_stato", s); });
  T.azienda.forEach(function (a) { A[a.id] = a.nome; m("azienda")[a.nome] = a.id; ver("azienda", a); });
  T.contatto.forEach(function (c) { C[c.id] = nomeCt(c); m("contatto")[nomeCt(c)] = c.id; ver("contatto", c); });
  var own = function (r) { return r.azienda_id ? "a:" + A[r.azienda_id] : "c:" + C[r.contatto_id]; };
  T.recapito.forEach(function (r) { m("recapito")[own(r) + "|" + r.tipo + "|" + r.valore] = r.id; });
  T.indirizzo.forEach(function (r) { if (r.azienda_id && !m("indirizzo")[own(r)]) m("indirizzo")[own(r)] = r.id; });
  T.valutazione.forEach(function (r) { m("valutazione")[own(r)] = r.id; });
  T.deal.forEach(function (d) { m("deal")[d.codice] = d.id; ver("deal", d); });
  T.azione.forEach(function (a) { m("azione")[a.codice] = a.id; ver("azione", a); ORIG[a.codice] = a.origine; });
}

/* Lo stato della pagina, come righe delle tabelle (riferimenti come {r: tipo, k: chiave}) */
function righe() {
  var R = {}; TAB_ORD.forEach(function (t) { R[t] = {}; });
  var J = function (k, d) { try { var v = JSON.parse(MEM[k]); return v == null ? d : v; } catch (e) { return d; } };
  if (window.CRM_ANAG && CRM_ANAG.sincronizza) try { CRM_ANAG.sincronizza(); } catch (e) {}   // 11/12: ogni nome usato in un deal ha la sua scheda prima di salvare
  var PP = J("crm_pipe", {}), UT = J("crm_utenti", []), AN = J("crm_anag", {}), AZ = J("crm_azioni", {}), QU = J("crm_quando", {}), SO = J("crm_sosp", {}),
      CH = J("crm_chiusure", {}), OR = J("crm_ordine", {}), EL = J("crm_eliminati", []), CE = J("crm_cestino", []);
  PP.def = PP.def || {}; AN.az = AN.az || {}; AN.ct = AN.ct || {}; AN.canc = AN.canc || { az: [], ct: [] }; AN.leg = AN.leg || {};
  var nz = function (v) { return v === "" || v === undefined ? null : v; };
  var data = function (v) { return /^\d{4}-\d{2}-\d{2}/.test(v || "") ? String(v).slice(0, 10) : null; };
  var num = function (v) { if (v === "" || v == null) return null; var n = Number(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
  var uniq = function (l) { return (l || []).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); };
  var uNome = {}; UT.forEach(function (u) { uNome[u.nome] = u.id; });
  var rU = function (nome) { return nome && uNome[nome] ? { r: "utente", k: uNome[nome] } : null; };
  var rUc = function (cod) { return cod ? { r: "utente", k: cod } : null; };
  var cest = function (tipo, rif) { var e = null; CE.forEach(function (x) { if (x.tipo === tipo && x.rif === rif && x.stato === "cestino") e = x; }); return e; };
  var stamp = function (k, q) { return q || STAMP[k] || (STAMP[k] = adessoRoma()); };
  var meta = (window.CRM_DATI && window.CRM_DATI.meta) || {};
  var base = (meta.stati || []).map(function (n) { return { n: n, t: (meta.stato_tipo || {})[n] }; });
  NOMEST = {}; var TIPO = {};
  /* categorie, pipeline, stati */
  (PP.cats || []).forEach(function (c, i) { R.pipeline_categoria[c] = { nome: c, ordine: i }; });
  (PP.ordine || []).forEach(function (p, i) {
    var d = PP.def[p] || { stati: base }, cat = d.cat && (PP.cats || []).indexOf(d.cat) >= 0 ? d.cat : "";
    R.pipeline[p] = { nome: p, categoria_id: p !== NA_NOME && cat ? { r: "pipeline_categoria", k: cat } : null, speciale: p === NA_NOME, ordine: i };
    (d.stati || []).forEach(function (x, j) {
      var ruolo = j === 0 ? "prospect" : j === 1 ? "attivati" : x.t === "vinto" ? "win" : x.t === "perso" ? "fail" : null, k = chiaveStato(p, ruolo, x.n);
      NOMEST[p + "|" + x.n] = k; TIPO[p + "|" + x.n] = x.t;
      R.pipeline_stato[k] = { pipeline_id: { r: "pipeline", k: p }, nome: x.n, ordine: j, tipo: x.t, ruolo: ruolo, durata_max_giorni: x.g && j > 0 && x.t === "aperto" ? +x.g : null };
    });
  });
  /* utenti e visibilità */
  UT.forEach(function (u) {
    R.utente[u.id] = { codice: u.id, nome: u.nome, sigla: u.sigla, email: nz(u.email), ruolo: u.ruolo || "utente", attivo: u.attivo !== false,
      vede_non_assegnati: !!u.nonAss, fuso_orario: u.fuso || "Europe/Rome", fascia_oraria: nz(u.fascia),
      tipo_utente: u.ruolo === "superadmin" ? "superadmin" : (u.tipo || "personalizzato"), deal_visibilita: u.dealVis || "propri", pipeline_visibilita: u.pipVis || "tutte",
      pipeline_gestione: u.pipGest || "nessuna", anagrafiche_visibilita: u.anagVis || "tutte", crea_deal: u.creaDeal !== false,
      utenti_gestione: u.ruolo === "superadmin" ? "completa" : (u.utentiGest === "completa" ? "lettura" : (u.utentiGest || "nessuna")), registro_visibilita: u.ruolo === "superadmin" ? "tutto" : "proprio",
      da_sistemare: u.ruolo === "superadmin" || !!u.daSistemare, cestino_autori: u.ruolo === "superadmin" || !!u.cestinoAutori };
    uniq(u.pipeline).forEach(function (p) { if (R.pipeline[p]) R.utente_pipeline[u.id + "|" + p] = { utente_id: { r: "utente", k: u.id }, pipeline_id: { r: "pipeline", k: p } }; });
    uniq(u.vede).forEach(function (s) { var x = UT.filter(function (y) { return y.sigla === s || y.nome === s; })[0]; if (x && x.id !== u.id) R.utente_visibilita[u.id + "|" + x.id] = { utente_id: { r: "utente", k: u.id }, responsabile_id: { r: "utente", k: x.id } }; });
  });
  /* aziende e contatti (le schede eliminate restano, segnate eliminate, con i loro recapiti e legami) */
  var ka = {}, kc = {}, eliminateA = {}, eliminateC = {};
  var azR = function (k, a) {
    var o = { r: "azienda", k: k };
    if (a.sito) R.recapito["a:" + k + "|sito|" + a.sito] = { azienda_id: o, contatto_id: null, tipo: "sito", valore: a.sito, principale: true };
    (a.rec || []).forEach(function (y) { if (y.v && y.t) R.recapito["a:" + k + "|" + y.t + "|" + y.v] = { azienda_id: o, contatto_id: null, tipo: y.t, valore: y.v, principale: !!y.p }; });
    if (a.indirizzo || a.cap || a.citta || a.prov || a.paese) R.indirizzo["a:" + k] = { azienda_id: o, via: nz(a.indirizzo), cap: nz(a.cap), citta: nz(a.citta), provincia: nz(a.prov), paese: nz(a.paese) };
    if (a.pert || a.pot || a.racc) R.valutazione["a:" + k] = { azienda_id: o, contatto_id: null, pertinenza: +a.pert || null, potenziale: +a.pot || null, raggiungibilita: +a.racc || null };
    (a.prog || []).forEach(function (g) { if (g.pip) R.azienda_progetto[k + "|" + g.pip] = { azienda_id: o, pipeline_id: { r: "pipeline", k: g.pip }, stato: g.stato || "candidata", motivo: nz(g.motivo) }; });
    return { nome: a.nome || k, domini: String(a.domini || "").split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase().replace(/^.*@/, "").replace(/^www\./, ""); }).filter(Boolean), tipo: nz(a.tipo), settore: nz(a.settore), dimensione: nz(a.dimensione), fatturato: nz(a.fatturato), origine: nz(a.origine),
      responsabile_id: rU(a.resp), descrizione: nz(a.desc), note: nz(a.note), etichetta: nz(a.etich), lotto: data(a.lotto), affidabilita: nz(a.aff), fonte: nz(a.fonte),
      eliminato_il: null, eliminato_da: null, eliminato_motivo: null };
  };
  var ctR = function (k, c) {
    var o = { r: "contatto", k: k }, gr = { "1°": 1, "2°": 2, "3°": 3 };
    (c.rec || []).forEach(function (y) { if (y.v && y.t) R.recapito["c:" + k + "|" + y.t + "|" + y.v] = { azienda_id: null, contatto_id: o, tipo: y.t, valore: y.v, principale: !!y.p }; });
    if (c.pert || c.pot || c.racc) R.valutazione["c:" + k] = { azienda_id: null, contatto_id: o, pertinenza: +c.pert || null, potenziale: +c.pot || null, raggiungibilita: +c.racc || null };
    (c.rap || []).forEach(function (z) { var u = rU(z.u); if (u && (z.grado || z.rich || z.data)) R.rapporto_social[k + "|" + u.k + "|linkedin"] = { utente_id: u, contatto_id: o, canale: "linkedin", grado: gr[z.grado] || (+z.grado || null), richiesta_stato: nz(z.rich), richiesta_il: data(z.data) }; });
    Object.keys(c.cons || {}).forEach(function (t) { R.consenso[k + "|" + t] = { contatto_id: o, tipo: t, si_no: !!c.cons[t] }; });
    return { nome: c.nome || "", cognome: c.cognome || "", saluto: nz(c.saluto), data_nascita: data(c.nascita), lingue: nz(c.lingue), origine: nz(c.origine),
      responsabile_id: rU(c.resp), descrizione: nz(c.desc), note: nz(c.note), etichetta: nz(c.etich), priorita_dato: nz(c.prio), affidabilita: nz(c.aff), fonte: nz(c.fonte),
      da_cercare: !!c.cerca, non_reinviare: !!c.nonRe, non_reinviare_motivo: nz(c.nonReM), eliminato_il: null, eliminato_da: null, eliminato_motivo: null };
  };
  Object.keys(AN.az).forEach(function (k) { if (AN.az[k]._bozza) return; ka[k] = 1; R.azienda[k] = azR(k, AN.az[k]); });
  Object.keys(AN.ct).forEach(function (k) { if (AN.ct[k]._bozza) return; kc[k] = 1; R.contatto[k] = ctR(k, AN.ct[k]); });
  var segnaElim = function (tab, tipo, k, mappa) {   // scheda eliminata: resta com'era all'ultimo salvataggio, segnata eliminata
    if (mappa[k] || !BASE || !BASE[tab][k]) return; var e = cest(tipo, k), b = BASE[tab][k];
    R[tab][k] = Object.assign({}, b, { eliminato_il: b.eliminato_il || stamp(tab + ":" + k, e && e.q), eliminato_da: b.eliminato_da || rUc(e && e.u) || rUc(IO.codice), eliminato_motivo: b.eliminato_motivo || nz(e && e.m) });
    var pre = (tab === "azienda" ? "a:" : "c:") + k;
    ["recapito", "indirizzo", "valutazione"].forEach(function (t) { Object.keys(BASE[t]).forEach(function (x) { if (x === pre || x.indexOf(pre + "|") === 0) R[t][x] = BASE[t][x]; }); });
    (tab === "azienda" ? ["azienda_progetto"] : ["rapporto_social", "consenso"]).forEach(function (t) { Object.keys(BASE[t]).forEach(function (x) { if (x.indexOf(k + "|") === 0) R[t][x] = BASE[t][x]; }); });
    (tab === "azienda" ? eliminateA : eliminateC)[k] = 1;
  };
  (AN.canc.az || []).forEach(function (k) { segnaElim("azienda", "az", k, ka); });
  (AN.canc.ct || []).forEach(function (k) { segnaElim("contatto", "ct", k, kc); });
  /* deal */
  var dealRiga = function (d, p, s, elimX) {
    var ch = CH[d.id], tp = TIPO[p + "|" + s] || "aperto", aperto = tp === "aperto", ord = OR[p + "|" + s], pos = ord ? ord.indexOf(d.id) : -1, stb = aperto && Object.prototype.hasOwnProperty.call(SO, d.id);
    var r = { codice: /^DL-\d+$/.test(d.id) ? d.id : null, idm: nz(d.idm), titolo: d.titolo, pipeline_id: { r: "pipeline", k: p }, stato_id: { r: "stato", k: p + "|" + s },
      stato_dal: (QU[d.id] && QU[d.id][p]) || d.agg || d.creato || null, responsabile_id: rU(d.resp), origine: nz(d.origine), descrizione: nz(d.desc), scadenza: data(d.fine),
      obiettivo_eur: num(d.obiettivo), standby: stb, standby_motivo: stb ? (SO[d.id] || "") : null,
      chiusura_motivo: !aperto && ch ? nz(ch.m) : null, chiusura_importo: tp === "vinto" && ch ? num(ch.i) : null, chiusa_il: !aperto && ch ? nz(ch.q) : null,
      stato_prima_chiusura_id: !aperto && ch && ch.pr && NOMEST[p + "|" + ch.pr] ? { r: "stato", k: p + "|" + ch.pr } : null,
      chiusura_azione_id: !aperto && ch && ch.az ? { r: "azione", k: ch.az } : null, copia_di_deal_id: d.copia_di ? { r: "deal", k: d.copia_di } : null,
      posizione: pos >= 0 ? pos : null, creato_da: rUc(d.creato_da), creato_il: d.creato || null, eliminato_il: null, eliminato_da: null, eliminato_motivo: null };
    if (elimX) { r.eliminato_il = stamp("deal:" + d.id, elimX.q); r.eliminato_da = rUc(elimX.u) || rUc(IO.codice); r.eliminato_motivo = nz(elimX.m); }
    R.deal[d.id] = r; var o = { r: "deal", k: d.id };
    uniq(d.collab).forEach(function (n) { var u = rU(n); if (!u) return; var r = { deal_id: o, utente_id: u }; if (ACC) r.ruolo = (d.ruoli || {})[n] === "collaboratore" ? "collaboratore" : "supporto";   // 2/12 (voce 64)
      R.deal_collaboratore[d.id + "|" + u.k] = r; });
    uniq(d.az).forEach(function (k, i) { R.deal_azienda[d.id + "|" + k] = { deal_id: o, azienda_id: { r: "azienda", k: k }, ordine: i }; });
    uniq(d.ct).forEach(function (k, i) { R.deal_contatto[d.id + "|" + k] = { deal_id: o, contatto_id: { r: "contatto", k: k }, ordine: i, principale: i === 0 }; });
    uniq(d.tag).forEach(function (t) { R.deal_etichetta[d.id + "|" + t] = { deal_id: o, nome: t }; });
  };
  var vivi = window.CRM_API && CRM_API.tuttiDeals ? CRM_API.tuttiDeals() : [];
  vivi.forEach(function (d) { var p = (d.pl || [])[0] || NA_NOME; dealRiga(d, p, CRM_API.stato(d, p)); });
  /* deal eliminati (crm.js li toglie dal suo elenco): restano com'erano all'ultimo salvataggio, segnati eliminati, con le loro azioni */
  var grezzi = Object.assign({}, GREZZI); J("crm_nuovi", []).forEach(function (d) { if (!grezzi[d.id]) grezzi[d.id] = d; });
  EL.forEach(function (x) {
    if (R.deal[x.id]) return; var b = BASE && BASE.deal[x.id];
    if (b) {
      R.deal[x.id] = Object.assign({}, b, { eliminato_il: b.eliminato_il || stamp("deal:" + x.id, x.q), eliminato_da: b.eliminato_da || rUc(x.u) || rUc(IO.codice), eliminato_motivo: b.eliminato_motivo || nz(x.m) });
      ["deal_collaboratore", "deal_azienda", "deal_contatto", "deal_etichetta"].forEach(function (t) { Object.keys(BASE[t]).forEach(function (k) { if (k.indexOf(x.id + "|") === 0) R[t][k] = BASE[t][k]; }); });
      return;
    }
    var d = grezzi[x.id]; if (!d) return; var p = (d.pl || [])[0] || NA_NOME; dealRiga(d, p, d.stato, x);
  });
  /* legami azienda-contatto: come li ricava la pagina (deal con una sola azienda + legami a mano − legami tolti); quelli delle schede eliminate restano */
  var vis = {}; vivi.forEach(function (d) { if ((d.az || []).length === 1) (d.ct || []).forEach(function (c) { vis[d.az[0] + SEP + c] = 1; }); });
  Object.keys(AN.leg).forEach(function (lk) { if (AN.leg[lk].man) vis[lk] = 1; });
  Object.keys(vis).forEach(function (lk) { var p = lk.split(SEP), o = AN.leg[lk] || {}; if (o.rim || !ka[p[0]] || !kc[p[1]]) return;
    R.azienda_contatto[lk] = { azienda_id: { r: "azienda", k: p[0] }, contatto_id: { r: "contatto", k: p[1] }, ruolo: nz(o.ruolo), principale: !!o.princ, attivo: o.att !== false, dal: data(o.dal), al: data(o.al) }; });
  if (BASE) Object.keys(BASE.azienda_contatto).forEach(function (lk) { var p = lk.split(SEP); if (eliminateA[p[0]] || eliminateC[p[1]]) R.azienda_contatto[lk] = BASE.azienda_contatto[lk]; });
  /* azioni */
  var DER2 = { risp: "risposta", fail: "fail", failnota: "nota_fail", acc: "accettata", rif: "rifiutata" }, ov = AZ.ov || {};
  var tutte = (AZ.nuove || []).map(function (a) { return Object.assign({}, a, ov[a.id] || {}); }), esiste = {};
  tutte.forEach(function (a) { esiste[a.id] = 1; });
  tutte.forEach(function (a) {
    if (!a.deal || !R.deal[a.deal]) return; var e = a.ann ? cest("azione", a.id) : null, forz = a.tipo === "forz", o = { r: "azione", k: a.id };
    R.azione[a.id] = { codice: /^AC-\d+$/.test(a.id) ? a.id : null, tipo: a.tipo, direzione: a.dir === "out" ? "uscita" : a.dir === "in" ? "entrata" : null, quando: nz(a.quando),
      solo_data: !a.quando || a.quando.length <= 10 || a.quando.slice(11, 16) === "00:00", deal_id: { r: "deal", k: a.deal }, assegnata_a: rU(a.assegnata), autore: rUc(a.autore),
      oggetto: nz(a.oggetto), modalita: nz(a.mod), descrizione: nz(a.testo), durata_min: /^\d+$/.test(String(a.durata || "")) && +a.durata > 0 ? +a.durata : null,
      stato: a.esec === "fatta" ? "completata" : "da_fare", completata_il: nz(a.eseguita), prevista_il: nz(a.prev), n_riprogrammazioni: +a.riprog || 0,
      retroattiva: !!a.retro, registrata_retro_il: nz(a.retroIl), data_presunta: !!a.datAuto, derivazione: DER2[a.deriv] || null,
      origine: forz ? "sistema" : (ORIG[a.id] || "manuale"), attesa_max_giorni: a.att && +a.att !== 999 ? +a.att : null,
      revisione_casistica: forz ? ((a.fz && a.fz.k) || "vecchia") : null, revisione_da: forz && a.fz ? nz(a.fz.da) : null, revisione_a: forz && a.fz ? nz(a.fz.a) : null,
      eliminata: !!a.ann, eliminata_il: a.ann ? stamp("azione:" + a.id, e && e.q) : null, eliminata_da: a.ann ? (rUc(e && e.u) || rUc(IO.codice)) : null, eliminata_motivo: a.ann ? nz(e && e.m) : null,
      creato_il: nz(a.creata), outlook_evento: nz(a.olEv) };
    if (a.posta) R.azione[a.id].posta = a.posta;   // 18/12 (migrazione 024): solo se c'è, così le azioni senza mail non toccano la colonna
    uniq(a.ct).forEach(function (k) { R.azione_contatto[a.id + "|" + k] = { azione_id: o, contatto_id: { r: "contatto", k: k } }; });
    uniq(a.az).forEach(function (k) { R.azione_azienda[a.id + "|" + k] = { azione_id: o, azienda_id: { r: "azienda", k: k } }; });
    uniq(a.lega).forEach(function (g) { if (esiste[g]) R.azione_collegamento[a.id + "|" + g] = { azione_id: o, gestisce_azione_id: { r: "azione", k: g } }; });
  });
  return R;
}

/* Le differenze tra due fotografie, come operazioni per crm_salva */
function differenze(B, N) {
  var ops = [], dopo = [], nuovi = {}, errRif = [];
  TAB_ORD.forEach(function (t) { if (CON_ID[t]) Object.keys(N[t]).forEach(function (k) { if (!B[t][k] && !(ID[t] && ID[t][k])) nuovi[t + ":" + k] = 1; }); });   // già nel database (es. ripristino dal cestino): è una modifica
  var risolvi = function (v) {   // un riferimento: id, oppure {tmp} se il record nasce in questa stessa chiamata
    var t = RIF[v.r], k = v.r === "stato" ? NOMEST[v.k] : v.k;
    if (k === undefined) { errRif.push(v.r + " «" + v.k + "»"); return null; }
    if (nuovi[t + ":" + k]) return { tmp: t + ":" + k };
    var id = ID[t] && ID[t][k]; if (id) return id; errRif.push(v.r + " «" + v.k + "»"); return null;
  };
  var valore = function (c, v) { if (v && typeof v === "object" && v.r) return risolvi(v); if (TS[c] && typeof v === "string") return isoRoma(v); return v; };
  var uguali = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  TAB_ORD.forEach(function (t) {
    var chiavi = Object.keys(N[t]);
    if (t === "deal") chiavi.sort(function (a, b) { return (N.deal[a].copia_di_deal_id ? 1 : 0) - (N.deal[b].copia_di_deal_id ? 1 : 0); });   // prima gli originali, poi le copie
    chiavi.forEach(function (k) {
      var n = N[t][k], b = B[t][k], v = {}, rimanda = {};
      Object.keys(n).forEach(function (c) {
        if (b && uguali(b[c], n[c])) return;
        if (!b && c === "codice" && n[c] == null) return;   // il codice dei record nuovi lo dà il database
        var x = valore(c, n[c]);
        if (t === "deal" && (c === "copia_di_deal_id" || c === "chiusura_azione_id") && x && x.tmp) { rimanda[c] = x; if (!b) v[c] = null; return; }
        v[c] = x;
      });
      if (!b && CON_ID[t] && ID[t] && ID[t][k]) ops.push({ t: t, op: "upd", id: ID[t][k], ver: CON_VER[t] ? VER[t + ":" + ID[t][k]] : null, v: v });
      else if (!b) {
        if ((t === "azienda" || t === "contatto") && !v.creato_il) v.creato_il = new Date().toISOString();
        ops.push(CON_ID[t] ? { t: t, op: "ins", tmp: t + ":" + k, v: v } : { t: t, op: "ins", v: v });
      } else if (Object.keys(v).length) {
        if (CON_ID[t]) ops.push({ t: t, op: "upd", id: ID[t][k], ver: CON_VER[t] ? VER[t + ":" + ID[t][k]] : null, v: v });
        else { var kk = {}; CHIAVI[t].forEach(function (c) { kk[c] = valore(c, n[c]); }); ops.push({ t: t, op: "upd", k: kk, v: v }); }
      }
      if (Object.keys(rimanda).length) dopo.push(b ? { t: t, op: "upd", id: ID[t][k], v: rimanda } : { t: t, op: "upd", idtmp: t + ":" + k, v: rimanda });
    });
  });
  /* 2/12 (voce 64): chi passa la mano si aggiunge PRIMA al team (come collaboratore) e POI cambia il responsabile: le regole di lettura del
     database non vedrebbero, nella stessa istruzione, la riga che si aggiunge da solo. Quindi le aggiunte al team di quei deal vanno prima. */
  var passa = {}; ops.forEach(function (o) { if (o.t === "deal" && o.op === "upd" && o.v && Object.prototype.hasOwnProperty.call(o.v, "responsabile_id")) passa[o.id] = 1; });
  if (Object.keys(passa).length) {
    var primaOps = [], resto = [];
    ops.forEach(function (o) { var did = o.t === "deal_collaboratore" ? (o.op === "ins" ? o.v.deal_id : o.k && o.k.deal_id) : null; (typeof did === "number" && passa[did] ? primaOps : resto).push(o); });
    ops = primaOps.concat(resto);
  }
  /* 2/12 notte (Paolo): «Disconnettimi». Chi passa la mano e non resta nel team: il database non lascia cambiare il responsabile di un deal
     che poi non si vedrebbe più. Quindi, in questa stessa chiamata: si aggiunge a supporto (prima), cambia il responsabile, si toglie (alla fine). */
  var via = [];
  if (window.CRM_ACC && CRM_ACC.miaCod) Object.keys(N.deal).forEach(function (k) {
    var b = B.deal[k], n = N.deal[k], vr = b && b.responsabile_id;
    if (!vr || !vr.k || uguali(vr, n.responsabile_id) || !(ID.deal && ID.deal[k]) || !CRM_ACC.miaCod(vr.k) || N.deal_collaboratore[k + "|" + vr.k]) return;
    var uid = valore("utente_id", vr); if (typeof uid === "number") via.push({ deal_id: ID.deal[k], utente_id: uid });
  });
  if (via.length) ops = via.map(function (x) { return { t: "deal_collaboratore", op: "ins", v: { deal_id: x.deal_id, utente_id: x.utente_id, ruolo: "supporto" } }; }).concat(ops);
  ops = ops.concat(dopo);
  TAB_ORD.slice().reverse().forEach(function (t) {
    Object.keys(B[t]).forEach(function (k) {
      if (N[t][k]) return;
      if (CON_ID[t]) { if (ID[t] && ID[t][k]) ops.push({ t: t, op: "del", id: ID[t][k], _k: k }); }
      else { var kk = {}; CHIAVI[t].forEach(function (c) { kk[c] = valore(c, B[t][k][c]); }); ops.push({ t: t, op: "del", v: kk }); }
    });
  });
  if (errRif.length) { var e = new Error("riferimenti non risolti: " + errRif.slice(0, 5).join(", ")); throw e; }
  return ops.concat(via.map(function (x) { return { t: "deal_collaboratore", op: "del", v: x }; }));
}

/* Salvataggio: dopo ogni gesto, una chiamata sola; una alla volta */
function chiudiVC() { try { window.close(); } catch (e) {} setTimeout(function () { var u = new URL(location.href); u.searchParams.delete("vedicome"); location.replace(u.toString()); }, 300); }
function programma() { if (VC) { statoSalva("vc"); return; } if (!BASE || SV.bloccato) return; clearTimeout(SV.timer); SV.timer = setTimeout(salva, 40); statoSalva("…"); }
function salva() {
  SV.timer = 0; if (SV.bloccato || VC) return;
  if (SV.inCorso) { SV.ancora = true; return; }
  var N, ops;
  try { N = righe(); ops = differenze(BASE, N); } catch (e) { SV.interno = "errore interno (" + (e.message || e) + ")"; statoSalva("errore"); console.error("[db.js] salvataggio non riuscito: " + SV.interno); return; }   // 11/12: nulla è partito, si riprova alla prossima modifica
  SV.interno = "";
  if (!ops.length) { SV.rete = false; statoSalva("ok"); return; }
  SV.inCorso = true; statoSalva("…");
  var invio = ops.map(function (o) { var c = Object.assign({}, o); delete c._k; return c; });
  rpc("crm_salva", { ops: invio }).then(function (r) {
    SV.inCorso = false; SV.rete = false;
    Object.keys((r && r.tmp) || {}).forEach(function (x) { var i = x.indexOf(":"), t = x.slice(0, i), k = x.slice(i + 1); (ID[t] = ID[t] || {})[k] = r.tmp[x].id; if (r.tmp[x].codice) CODICI[k] = r.tmp[x].codice; });
    Object.keys((r && r.ver) || {}).forEach(function (x) { VER[x] = r.ver[x]; });
    ops.forEach(function (o) { if (o.op === "del" && o._k !== undefined && ID[o.t]) delete ID[o.t][o._k]; });
    Object.keys(N.azione).forEach(function (k) { if (!ORIG[k]) ORIG[k] = N.azione[k].origine; });
    BASE = JSON.parse(JSON.stringify(N)); salvati += ops.length;
    if (SV.ancora) { SV.ancora = false; salva(); } else statoSalva("ok");
    if (ops.some(function (o) { return o.t === "azione"; })) try { window.dispatchEvent(new CustomEvent("crm-azioni-salvate")); } catch (e) {}   // 7/12 (voce 72): outlook.js aggiorna i calendari «CRM Citiculture»
  }, function (e) {
    SV.inCorso = false;
    var msg = (e && e.message) || String(e);
    if (e instanceof TypeError || /Failed to fetch|NetworkError|network/i.test(msg)) { SV.rete = true; statoSalva("attesa"); clearTimeout(SV.timer); SV.timer = setTimeout(salva, 5000); return; }   // senza rete: si riprova, la modifica non si perde
    blocca(/CONFLITTO/.test(msg) ? "qualcun altro ha cambiato gli stessi dati" : /PERMESSO|row-level security|permission denied|42501/i.test(msg) ? "non hai il permesso per questa modifica" : msg);
  });
}
function blocca(motivo) { SV.bloccato = motivo; statoSalva("errore"); console.error("[db.js] salvataggio non riuscito: " + motivo); }
function statoSalva(s) {
  var b = $("#dbSola"); if (!b) return; var sp = b.querySelector("span");
  if (s === "vc") { b.className = "mod"; b.style.pointerEvents = "none"; b.onclick = null; sp.textContent = "Vedi come: sola visualizzazione · questa modifica NON viene salvata"; return; }
  b.className = s === "errore" ? "mod" : s === "attesa" ? "att" : s === "altri" ? "alt" : "";
  if (s === "errore" || s === "altri") {
    sp.textContent = s === "errore" ? (SV.bloccato ? "NON SALVATO: " + SV.bloccato + " · clic per ricaricare (l'ultima modifica si perde)" : "NON SALVATO: " + SV.interno + " · riprovo alla prossima modifica; clic per ricaricare (le modifiche non salvate si perdono)") : "Altre persone hanno modificato il CRM · clic per ricaricare";
    b.style.pointerEvents = "auto"; b.style.cursor = "pointer"; b.onclick = function () { location.reload(); }; return;
  }
  b.style.pointerEvents = "none"; b.onclick = null;
  sp.textContent = s === "…" ? "Salvataggio…" : s === "attesa" ? "Modifiche in attesa: nessuna connessione, riprovo" : "Salvato" + (SCHEMA !== "public" ? " · database di prova" : "");
}
function inSospeso() { return !!(SV.timer || SV.inCorso || SV.rete || SV.bloccato || SV.interno); }
/* Uso in due: tornando sulla finestra (e ogni 2 minuti) si guarda se altri hanno scritto dopo l'ultima lettura */
function controllaAltri() {
  if (document.hidden || inSospeso()) return;
  if (ULTIMA < 0) return;
  rpc("crm_ultima_altrui").then(function (q) { if (+q > ULTIMA && !inSospeso()) statoSalva("altri"); }, function () {});
}


/* ---------- interfaccia: accesso, attesa, avviso di sola lettura ---------- */
var STILE = "#dbV{position:fixed;inset:0;z-index:200;background:var(--c-panel);display:flex;align-items:flex-start;justify-content:center;padding:18vh 16px 0;font:inherit;color:var(--c-text)}" +
  "#dbV .box{width:min(360px,100%);background:var(--c-bg);border:1px solid var(--c-line);border-radius:10px;padding:22px 22px 18px;box-shadow:0 8px 30px rgba(0,0,0,.08)}" +
  "#dbV h1{font-size:var(--fs-xl,20px);margin:0 0 4px}#dbV p{margin:0 0 14px;color:var(--c-text-2,inherit);font-size:var(--fs-sm,13px)}" +
  "#dbV label{display:block;margin:0 0 10px;font-size:var(--fs-sm,13px)}#dbV input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;border:1px solid var(--c-line-strong);border-radius:6px;background:var(--c-bg);color:inherit;font:inherit}" +
  "#dbV button{margin-top:6px;width:100%;padding:9px;border:0;border-radius:6px;background:var(--c-accent);color:#fff;font:inherit;font-weight:600;cursor:pointer}#dbV button[disabled]{opacity:.6;cursor:wait}" +
  "#dbV .err{color:var(--c-danger);margin:8px 0 0;font-size:var(--fs-sm,13px)}#dbV .alt{background:transparent;color:var(--c-accent-text);border:1px solid var(--c-line-strong)}" +
  "#dbSola{position:fixed;left:50%;transform:translateX(-50%);bottom:10px;z-index:2147483000;background:var(--c-panel);border:1px solid var(--c-line-strong);border-radius:999px;padding:5px 14px;font-size:12px;color:var(--c-text);box-shadow:0 2px 10px rgba(0,0,0,.08);pointer-events:none;letter-spacing:.02em}" +
  "#dbVC{position:fixed;top:0;left:0;right:0;height:36px;z-index:2147483001;display:flex;align-items:center;justify-content:center;gap:14px;padding:0 12px;background:repeating-linear-gradient(-45deg,#b26b00 0 14px,#9a5c00 14px 28px);color:#fff;font-size:13px;font-weight:600;letter-spacing:.02em;box-shadow:0 2px 8px rgba(0,0,0,.25)}" +
  "#dbVC b{background:#fff;color:#8a4f00;padding:2px 8px;border-radius:4px;font-weight:800}#dbVC button{border:1px solid #fff;background:transparent;color:#fff;border-radius:6px;padding:3px 10px;font:inherit;cursor:pointer}" +
  "#dbVC button:hover{background:rgba(255,255,255,.18)}body.vedi-come .layout{margin-top:36px;height:calc(100vh - 36px)}body.vedi-come dialog{margin-top:18px}" +
  "#dbSola.mod{border-color:var(--c-danger);color:var(--c-danger);font-weight:600}#dbSola.att{border-color:var(--c-warn,#b26b00);color:var(--c-warn,#b26b00);font-weight:600}#dbSola.alt{border-color:var(--c-accent);color:var(--c-accent-text);font-weight:600}";
function vista(html) {
  var v = $("#dbV"); if (!v) { var st = document.createElement("style"); st.textContent = STILE; document.head.appendChild(st); v = document.createElement("div"); v.id = "dbV"; document.body.appendChild(v); }
  v.innerHTML = '<div class="box"><h1>CRM Citiculture</h1>' + html + "</div>"; return v;
}
function attesa(t) { vista("<p>" + esc(t) + "</p>"); }
function errore(t, conEsci) {
  vista('<p class="err">' + esc(t) + '</p><button type="button" id="dbRiprova">Riprova</button>' + (conEsci ? '<button type="button" class="alt" id="dbEsci">Esci</button>' : ""));
  $("#dbRiprova").onclick = function () { location.reload(); }; if (conEsci) $("#dbEsci").onclick = esci;
}
function login(msg) {
  var s = sessione();
  vista("<p>Accedi con l'email e la password del CRM" + (SCHEMA !== "public" ? " · <b>database di prova (" + esc(SCHEMA) + ")</b>" : "") + ".</p>" +
    '<form id="dbF" autocomplete="on"><label>Email<input name="email" type="email" required autocomplete="username" value="' + esc((s && s.email) || "") + '"></label>' +
    '<label>Password<input name="pw" type="password" required autocomplete="current-password"></label><button type="submit">Entra</button>' +
    (RECUPERO ? '<button type="button" class="alt" id="dbDim">Password dimenticata?</button>' : "") +
    (msg ? '<p class="err">' + esc(msg) + "</p>" : "") + "</form>");
  if (RECUPERO) $("#dbDim").onclick = function () { recupero($("#dbF").email.value.trim()); };
  var f = $("#dbF"); (f.email.value ? f.pw : f.email).focus();
  f.onsubmit = function (e) {
    e.preventDefault(); var b = f.querySelector("button"); b.disabled = true; b.textContent = "Accesso…";
    entra(f.email.value.trim(), f.pw.value).then(avvia, function (er) {
      login(er.stato === 400 ? "Email o password sbagliate." : "Accesso non riuscito: " + er.message);
    });
  };
}

/* ---------- password dimenticata (30/11, decisione di Paolo: email automatica) ----------
   Supabase manda un'email con un CODICE (non un link: un link passerebbe dal cancello di Cloudflare e perderebbe i dati);
   l'utente scrive il codice e la password nuova qui. Servono la posta aziendale configurata in Supabase (SMTP) e il modello
   dell'email «Reset password» con il codice ({{ .Token }}). */
function recupero(email, fase, msg) {
  var errH = msg ? '<p class="err">' + esc(msg) + "</p>" : "";
  if (fase !== "codice") {
    vista("<p>Scrivi la tua email: ti mandiamo un codice per scegliere una password nuova.</p>" +
      '<form id="dbR"><label>Email<input name="email" type="email" required autocomplete="username" value="' + esc(email || "") + '"></label>' +
      '<button type="submit">Mandami il codice</button><button type="button" class="alt" id="dbInd">Torna all\'accesso</button>' + errH + "</form>");
    var r = $("#dbR"); r.email.focus(); $("#dbInd").onclick = function () { login(); };
    r.onsubmit = function (e) {
      e.preventDefault(); var em = r.email.value.trim(), b = r.querySelector("button"); b.disabled = true; b.textContent = "Invio…";
      auth("recover", { email: em }).then(function () { recupero(em, "codice"); }, function (er) {
        recupero(em, "", er.stato === 429 ? "Troppe richieste: riprova tra qualche minuto." : "Invio non riuscito: " + er.message);
      });
    };
    return;
  }
  vista("<p>Ti abbiamo scritto a <b>" + esc(email) + "</b> (guarda anche nella posta indesiderata). Scrivi il codice e la password nuova.</p>" +
    '<form id="dbC"><label>Codice<input name="codice" inputmode="numeric" autocomplete="one-time-code" required maxlength="10"></label>' +
    '<label>Nuova password<input name="pw" type="password" required autocomplete="new-password" minlength="6"></label>' +
    '<label>Ripeti la nuova<input name="pw2" type="password" required autocomplete="new-password" minlength="6"></label>' +
    '<button type="submit">Salva ed entra</button><button type="button" class="alt" id="dbInd">Torna all\'accesso</button>' + errH + "</form>");
  var f = $("#dbC"); f.codice.focus(); $("#dbInd").onclick = function () { login(); };
  f.onsubmit = function (e) {
    e.preventDefault();
    if (f.pw.value.length < 6) return recupero(email, "codice", "La password ha almeno 6 caratteri.");
    if (f.pw.value !== f.pw2.value) return recupero(email, "codice", "Le due password non coincidono.");
    var b = f.querySelector("button"); b.disabled = true; b.textContent = "Salvataggio…"; var pw = f.pw.value;
    auth("verify", { type: "recovery", email: email, token: f.codice.value.trim() }).then(function (s) {
      salvaSessione(s); return auth("user", { password: pw }, s.access_token);
    }).then(function () { avvia(); }, function (er) {
      recupero(email, "codice", er.stato === 400 || er.stato === 401 || er.stato === 403 ? "Codice sbagliato o scaduto: controlla o chiedine un altro." : "Non riuscito: " + er.message);
    });
  };
}

/* ---------- avvio ---------- */
function barraVC(nome) {   // 1/12: la barra in cima, sempre visibile, della scheda «Vedi come»
  var b = document.createElement("div"); b.id = "dbVC"; b.setAttribute("role", "status");
  b.innerHTML = "<b>VEDI COME</b><span>" + nome.replace(/[&<>"]/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }) + " · sola visualizzazione: qui non si salva nulla</span><button type=\"button\">Chiudi questa scheda</button>";
  b.querySelector("button").onclick = chiudiVC; document.body.appendChild(b); document.body.classList.add("vedi-come");
  document.title = "VEDI COME " + nome + " · " + document.title;
}
function caricaParti() {
  return (ACC ? PARTI.slice(0, 1).concat(["accessi.js"], PARTI.slice(1)) : PARTI).reduce(function (p, src) {
    return p.then(function () { return new Promise(function (ok, ko) { var s = document.createElement("script"); s.src = src; s.async = false; s.onload = ok; s.onerror = function () { ko(new Error("non riesco a caricare " + src)); }; document.body.appendChild(s); }); });
  }, Promise.resolve());
}
function avvia() {
  attesa("Collegamento al database…");
  var ioCod = "", ioNome = "";
  return rpc("crm_collega_utente").then(function (id) {
    if (!id) { var e = new Error("Questo account non corrisponde a nessun utente attivo del CRM. Chiedi al responsabile del programma."); e.utente = true; throw e; }
    attesa("Lettura dei dati…");
    return leggiAcc(id).then(function (acc) {
      ACC = acc; if (acc) return acc.io && acc.io.superadmin ? "superadmin" : "";   // 2/12 (voce 64): chi è il superadmin lo dice l'utenza
      return rest("utente?select=ruolo&id=eq." + id).then(function (r) { return r && r[0] ? r[0].ruolo : ""; });
    }).then(leggiTutto).then(function (T) {
      var me = T.utente.filter(function (u) { return u.id === id; })[0]; ioCod = me.codice;
      if (ACC) T.utenza = ACC.utenze;
      costruisci(T, me);
      preparaId(T, me);
      if (ACC) preparaAcc(T);
      installaMemoria();
      /* chi usa il CRM: chi è entrato. Il superamministratore può «Vedi come…» un altro utente (utenti.js), che resta finché non esce. */
      var prima = ""; try { prima = SS.getItem(KS) || ""; } catch (e) {}
      var altro = T.utente.filter(function (u) { return u.codice === prima && u.attivo; })[0];
      var guidato = navigator.webdriver && /[?&]utente=/.test(location.search);   // prove automatiche: come in utenti.js, niente «dopo l'accesso» (vista Pipeline)
      if (VC) ioNome = me.nome + (me.sigla ? " (" + me.sigla + ")" : "");
      var sup = ACC ? !!(ACC.io && ACC.io.superadmin) : me.ruolo === "superadmin";
      try { if (!(sup && altro)) { if (prima !== ioCod && !guidato && !VC) SS.setItem("crm_dopo_login", "1"); SS.setItem(KS, ioCod); } } catch (e) {}
      return caricaParti();
    });
  }).then(function () {
    var v = $("#dbV"); if (v) v.remove();
    var b = document.createElement("div"); b.id = "dbSola"; b.innerHTML = "<span></span>"; document.body.appendChild(b);
    if (VC) barraVC(ioNome);
    BASE = righe(); pronto = true; statoSalva("ok");   // la fotografia di partenza: da qui in poi si salvano le differenze
    rpc("crm_ultima_altrui").then(function (q) { ULTIMA = +q || 0; }, function () { ULTIMA = -1; });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) controllaAltri(); });
    setInterval(controllaAltri, 120000);
    window.addEventListener("beforeunload", function (e) { if (SV.timer || SV.inCorso || SV.rete) { e.preventDefault(); e.returnValue = ""; } });
    console.info("[db.js] " + VERSIONE + " · schema " + SCHEMA + " · utente " + ioCod);
  }).catch(function (e) {
    if (e.stato === 401 || /JWT|token/i.test(e.message || "")) { try { LS.removeItem(KA); } catch (x) {} return login("Sessione scaduta: entra di nuovo."); }
    errore(e.utente ? e.message : "Non riesco a leggere il database: " + (e.message || e), true);
  });
}

window.CRM_DB = { esci: esci, verifica: verifica, cambiaPassword: cambiaPassword, impostaAccesso: impostaAccesso, schema: SCHEMA, versione: VERSIONE, solaLettura: !!VC, vediCome: VC, _costruisci: costruisci,
  /* 2/12 (voce 64): per accessi.js */
  attendiSalvataggio: attendiSalvataggio, salvaAcc: salvaAcc, rpc: rpc, funzione: funzione, leggi: function (t, ordine) { return tutta(t, ordine || TABELLE[t] || "id"); },   /* 21/12: per esporta.js, una tabella letta di nuovo con le regole di chi è entrato */   /* 4/12: funzione per outlook.js (voce 72) */ idDi: function (t, k) { return (ID[t] || {})[k] || null; }, ricarica: function () { statoSalva("altri"); },
  /* per le prove: stato del salvataggio e salvataggio immediato */
  salvataggio: function () { return { salvati: salvati, inSospeso: inSospeso(), bloccato: SV.bloccato, inCorso: SV.inCorso }; },
  salvaOra: function () { clearTimeout(SV.timer); SV.timer = 0; salva(); }, _codici: function () { return Object.assign({}, CODICI); }, _righe: function () { return righe(); }, _differenze: function () { return differenze(BASE, righe()); } };
if (!CFG.url || !CFG.chiavePubblica) { errore("Manca config.js (indirizzo e chiave pubblica di Supabase).", false); return; }
var s0 = sessione();
if (s0 && s0.refresh_token) avvia(); else login();
})();
