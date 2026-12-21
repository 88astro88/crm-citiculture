/* CRM Citiculture — MODELLO NUOVO DEGLI ACCESSI, lato pagina (2/12/2026, MODELLO_E_REGOLE.md §11.18, LISTA_LAVORI_CRM.md voce 64).
   Solo nella versione online e solo se il database ha già le tabelle nuove (migrazioni 013-015): db.js lo carica dopo stile-paolo.js e
   PRIMA di utenti.js, e gli passa i dati in window.CRM_DB.acc. Il CRM offline (CRM.html con crm_dati.js) non lo carica e resta com'è.
   Le regole vere stanno nel database (015): qui si rifà lo STESSO calcolo solo per accendere e spegnere i comandi della pagina.
     Livelli: 0 nessuno · 1 vede · 2 modifica · 3 gestisce. Su un deal vale il più alto tra il profilo dell'utenza (pipeline: A1 tutte o
     assegnate; «Non assegnati»: A3), i ruoli delle persone che l'utenza gestisce (responsabile 3, collaboratore 2, a supporto 1) e
     «l'ha creato» (1; 2 nei primi 10 minuti). Cosa permette un livello: la parete dei ruoli (ruolo_parete).
   Qui anche: la finestra «Persone e accessi» del modello nuovo (persone e utenze, solo superadmin), le eccezioni con il veto
   (solo superadmin) e i messaggi (inviti nei deal, veti). */
(function () {
"use strict";
var A = window.CRM_DB && window.CRM_DB.acc; if (!A) return;
var DB = window.CRM_DB, VC = !!DB.solaLettura;
var LV = { nessuno: 0, nessuna: 0, vede: 1, modifica: 2, gestisce: 3 }, RUOLO_LV = { 3: "responsabile", 2: "collaboratore", 1: "supporto" };
var Z = A.io || {};                                   // l'utenza di chi usa il CRM (in «Vedi come»: quella della persona vista)
var SUPER = !!Z.superadmin, ADMIN = SUPER || Z.preset === "admin";
var PER = A.persone || {};                            // persone per id: {id, codice, nome, sigla, attivo, email}
var IO_COD = PER[Z.persona_id] ? PER[Z.persona_id].codice : "";
var PAR = {}; (A.parete || []).forEach(function (r) { (PAR[r.ruolo] = PAR[r.ruolo] || {})[r.permesso] = !!r.si; });
var MIEI_NOMI = {}, MIEI_COD = {}, PA_MIO = {};
function ricalcolaMiei() {
  MIEI_NOMI = {}; MIEI_COD = {}; PA_MIO = {};
  (A.up || []).forEach(function (r) { var p = PER[r.persona_id]; if (r.utenza_id === Z.id && p) { MIEI_NOMI[p.nome] = 1; MIEI_COD[p.codice] = 1; } });
  (A.pa || []).forEach(function (r) { if (r.utenza_id === Z.id && A.pipNome[r.pipeline_id]) PA_MIO[A.pipNome[r.pipeline_id]] = r.livello; });
}
ricalcolaMiei();

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function appena(q) { var t = q ? new Date(String(q).replace(" ", "T")).getTime() : NaN; return !isNaN(t) && Date.now() - t < 10 * 60000; }
function creatore(p) { return (window.CRM_API && CRM_API.pipCd && CRM_API.pipCd(p)) || (window.CRM_PIPECD || {})[p] || ""; }
function itDT(ts) { if (!ts) return ""; var d = new Date(ts); if (isNaN(d)) return ""; return d.toLocaleDateString("it-IT") + " " + d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }); }

/* ---------- livelli (come crm_livello_deal_riga) ---------- */
function lvProfilo(p) {
  if (!Z.id) return 0; if (SUPER) return 3;
  if (!p || p === A.na) return LV[Z.a3_non_assegnati] || 0;
  if (Z.a1_pipeline === "tutte") return LV[Z.a1_livello] || 0;
  if (Z.a1_pipeline === "assegnate") return Math.max(LV[PA_MIO[p]] || 0, IO_COD && creatore(p) === IO_COD ? 3 : 0);   // chi crea una pipeline la riceve in Gestisce (015)
  return 0;
}
function lvRuoli(d) {
  var l = d.resp && MIEI_NOMI[d.resp] ? 3 : 0, r = d.ruoli || {};
  (d.collab || []).forEach(function (n) { if (MIEI_NOMI[n]) l = Math.max(l, r[n] === "collaboratore" ? 2 : 1); });
  return l;
}
function livello(d) {
  if (!d || !Z.id) return 0; if (SUPER) return 3;
  var l = Math.max(lvProfilo((d.pl || [])[0]), lvRuoli(d));
  if (d.creato_da && MIEI_COD[d.creato_da]) l = Math.max(l, appena(d.creato) ? 2 : 1);
  return l;
}
function parete(lv, permesso) { return lv > 0 && !!(PAR[RUOLO_LV[lv]] || {})[permesso]; }
function puo(d, permesso) { return !VC && (SUPER || parete(livello(d), permesso)); }
/* il team del deal: lo gestisce chi ha «invita» (di base il responsabile), un Admin che vede il deal, il superadmin */
function gestisceTeam(d) { return !VC && (SUPER || ADMIN && livello(d) >= 1 || parete(livello(d), "invita")); }
/* il responsabile: chi gestisce il team, e chi ha appena creato il deal (completa la creazione) */
function puoResp(d) { return gestisceTeam(d) || (!VC && !!d && !!d.creato_da && d.creato_da === IO_COD && appena(d.creato)); }

/* pipeline (B1): p undefined = «almeno qualcosa»; p null = una pipeline nuova */
function puoPipeline(p) {
  if (VC || !Z.id) return false; if (SUPER) return true; var b = Z.b1_pipeline;
  if (b === "tutte") return true;
  if (b === "modifica") return p !== null;
  if (b === "proprie") return p === undefined || p === null || (p !== A.na && (creatore(p) === IO_COD || PA_MIO[p] === "gestisce"));
  return false;
}
function puoCategorie() { return !VC && (SUPER || Z.b2_categorie === "assegna" || Z.b2_categorie === "tutto"); }
function puoCreareDeal() { return !VC && (SUPER || (!!Z.a4_crea_deal && Z.a4_crea_deal !== "nessuna")); }
function puoCreareIn(p) {   // A4: le pipeline sulla pagina sono già quelle che vede (il database non manda le altre)
  if (!puoCreareDeal()) return false; if (SUPER || Z.a4_crea_deal === "tutte") return true;
  if (Z.a4_crea_deal === "visibili") return lvProfilo(p) >= 1;   // 2/12 notte (Paolo): il corridoio non dà permessi, conta il profilo
  return Z.a4_crea_deal === "non_assegnati" && p === A.na;
}
/* eliminare il deal (nel cestino), come crm_controlla_team_deal (015). 2/12 notte (Paolo): VINCE IL RUOLO. Chi ha un ruolo nel deal segue la
   parete (il collaboratore non elimina); chi non ne ha: profilo almeno Modifica e A5; chi l'ha appena creato sì. */
function puoEliminare(d) {
  if (VC || !d || !Z.id) return false; if (SUPER) return true;
  if (d.creato_da && MIEI_COD[d.creato_da] && appena(d.creato)) return true;
  var rl = lvRuoli(d); if (rl >= 1) return parete(rl, "elimina_deal");
  return lvProfilo((d.pl || [])[0]) >= 2 && !!Z.a5_elimina_deal;
}

/* ---------- finestre: piccoli attrezzi ---------- */
function dialogo(id, titolo, largh) {
  var d = document.getElementById(id); if (d) return d;
  d = document.createElement("dialog"); d.id = id; d.setAttribute("aria-label", titolo); d.style.width = "min(" + (largh || 980) + "px, 96vw)";
  d.innerHTML = '<div class="dlg-head"><h3>' + esc(titolo) + '</h3><button class="icon" type="button" aria-label="Chiudi">' + (window.icon ? icon("x") : "×") + '</button></div><div class="dlg-body" style="max-height:78vh;overflow:auto"></div>';
  document.body.appendChild(d); d.querySelector(".dlg-head button").onclick = function () { d.close(); }; d.tryClose = function () { d.close(); };
  if (window.makeDraggable) makeDraggable(d);
  return d;
}
function apri(d) { if (!d.open) { d.classList.add("center"); openDialog(d); } }
function avviso(t, ms) { if (window.toast) toast(t, null, ms || 8000); }
function errore(e) { var m = (e && e.message) || String(e); return /PERMESSO|row-level|42501/i.test(m) ? "non hai il permesso" : m; }

/* ---------- messaggi (inviti nei deal, veti) ---------- */
function nonLetti() { return (A.messaggi || []).filter(function (m) { return !m.letto_il; }).length; }
function apriMessaggi() {
  var d = dialogo("accMsgD", "Messaggi", 720), b = d.querySelector(".dlg-body"), l = A.messaggi || [];
  b.innerHTML = (l.length ? '<table class="ut-t"><thead><tr><th>Quando</th><th>Messaggio</th><th></th></tr></thead><tbody>' + l.map(function (m) {
    var dl = A.deal[m.deal_id];
    return "<tr" + (m.letto_il ? "" : ' style="font-weight:600"') + "><td>" + esc(itDT(m.quando)) + "</td><td>" + esc(m.testo) + "</td><td>" +
      (dl ? '<button type="button" class="small" data-msgd="' + esc(dl.codice) + '">Apri il deal</button>' : "") + "</td></tr>";
  }).join("") + "</tbody></table>" : '<p class="hint">Nessun messaggio.</p>') +
    (nonLetti() && !VC ? '<p><button type="button" class="small" id="accMsgL">Segna tutti come letti</button></p>' : "");
  b.onclick = function (e) {
    var x = e.target.closest("[data-msgd]"); if (x) { d.close(); if (window.CRM_API) CRM_API.scheda(x.dataset.msgd); return; }
    if (e.target.id === "accMsgL") {
      var ora = new Date().toISOString(), da = l.filter(function (m) { return !m.letto_il; });
      DB.salvaAcc(da.map(function (m) { return { t: "messaggio", op: "upd", id: m.id, v: { letto_il: ora } }; })).then(function () {
        da.forEach(function (m) { m.letto_il = ora; }); apriMessaggi(); if (window.CRM_UT && CRM_UT.ridisegnaIo) CRM_UT.ridisegnaIo();
      }, function (er) { avviso("Non riuscito: " + errore(er)); });
    }
  };
  apri(d);
}

/* ---------- eccezioni e veto (solo superadmin, §11.18 punto 11) ---------- */
function eccAperte() { return (A.eccezioni || []).filter(function (e) { return e.stato === "aperta"; }).length; }
var STATO_ECC = { aperta: "Da vedere", vista: "Vista", veto: "Veto", sbloccata: "Sbloccata" };
function apriEccezioni() {
  if (!SUPER) return;
  var d = dialogo("accEccD", "Eccezioni: ruoli oltre il profilo", 1100), b = d.querySelector(".dlg-body"), l = A.eccezioni || [];
  var nome = function (id) { return PER[id] ? PER[id].nome : "?"; };
  var ruoloT = function (r) { return r === "supporto" ? "a supporto" : r || ""; };
  b.innerHTML = '<p class="hint">Qualcuno ha dato a una persona un ruolo in un deal più alto di quello che il suo profilo le darebbe. Non si blocca nulla: qui si vede e, se serve, si mette il veto (la modifica torna com\'era e da lì la ridà solo il superadmin).</p>' +
    (l.length ? '<table class="ut-t"><thead><tr><th>Quando</th><th>Deal</th><th>Persona</th><th>Ruolo dato</th><th>Prima</th><th>Profilo</th><th>Da</th><th>Stato</th><th></th></tr></thead><tbody>' + l.map(function (e) {
      var dl = A.deal[e.deal_id], prima = e.ruolo === "responsabile" ? (e.prima ? nome(+e.prima) : "—") : ruoloT(e.prima) || "—";
      var az = e.stato === "aperta" ? '<button type="button" class="small" data-eccv="' + e.id + '">Vista</button> <button type="button" class="small" data-eccx="' + e.id + '">Veto</button>'
        : e.stato === "vista" ? '<button type="button" class="small" data-eccx="' + e.id + '">Veto</button>'
        : e.stato === "veto" ? '<button type="button" class="small" data-eccs="' + e.id + '">Sblocca</button>' : "";
      return "<tr><td>" + esc(itDT(e.quando)) + "</td><td>" + (dl ? esc(dl.codice) + ' <span class="hint">' + esc(dl.titolo) + "</span>" : "#" + e.deal_id) + "</td><td>" + esc(nome(e.persona_id)) +
        "</td><td>" + esc(ruoloT(e.ruolo)) + "</td><td>" + esc(prima) + "</td><td>" + esc(e.livello_profilo || "") + "</td><td>" + esc(nome(e.autore_id)) + "</td><td>" + esc(STATO_ECC[e.stato] || e.stato) + "</td><td style=\"white-space:nowrap\">" + az + "</td></tr>";
    }).join("") + "</tbody></table>" : '<p class="hint">Nessuna eccezione.</p>');
  b.onclick = function (ev) {
    var v = ev.target.closest("[data-eccv]"), x = ev.target.closest("[data-eccx]"), s = ev.target.closest("[data-eccs]");
    var trova = function (id) { return l.filter(function (e) { return e.id === +id; })[0]; };
    if (v) { var e1 = trova(v.dataset.eccv); DB.salvaAcc([{ t: "eccezione", op: "upd", id: e1.id, v: { stato: "vista" } }]).then(function () { e1.stato = "vista"; apriEccezioni(); }, function (er) { avviso("Non riuscito: " + errore(er)); }); return; }
    if (x) {
      var e2 = trova(x.dataset.eccx); if (!confirm("Mettere il veto? Il ruolo «" + ruoloT(e2.ruolo) + "» di " + nome(e2.persona_id) + " torna com'era e da lì lo ridà solo il superadmin.")) return;
      DB.attendiSalvataggio().then(function () { return DB.rpc("crm_veto", { eid: e2.id }); }).then(function () {
        e2.stato = "veto"; apriEccezioni(); avviso("Veto messo. Il deal è cambiato nel database: ricarica la pagina per vederlo com'è ora.", 12000); if (DB.ricarica) DB.ricarica();
      }, function (er) { avviso("Veto non riuscito: " + errore(er)); }); return;
    }
    if (s) { var e3 = trova(s.dataset.eccs); DB.rpc("crm_sblocca", { eid: e3.id }).then(function () { e3.stato = "sbloccata"; apriEccezioni(); }, function (er) { avviso("Non riuscito: " + errore(er)); }); }
  };
  apri(d);
}

/* ---------- Persone e accessi (solo superadmin): persone a sinistra, la persona e la sua utenza a destra ---------- */
var PRESET = { admin: "Admin", referente: "Referente", utente: "Utente", freelance: "Freelance" };
/* come crm_applica_preset (013) */
function valoriPreset(p) {
  var q = function (m, alt) { return m.hasOwnProperty(p) ? m[p] : alt; };
  return { a1_pipeline: q({ admin: "tutte", referente: "assegnate", freelance: "assegnate" }, "nessuna"), a1_livello: q({ admin: "modifica" }, "vede"),
    a2_future: q({ admin: "modifica" }, "nessuno"), a3_non_assegnati: q({ admin: "modifica" }, "nessuno"), a4_crea_deal: q({ admin: "tutte" }, "visibili"), a5_elimina_deal: true,
    b1_pipeline: q({ admin: "modifica", freelance: "proprie" }, "nessuna"), b2_categorie: q({ admin: "assegna" }, "no"),
    c1_anag_vede: q({ utente: "accesso", freelance: "accesso" }, "tutte"), c2_anag_modifica: q({ utente: "proprie", freelance: "accesso" }, "tutte"),   // 2/12 notte: Freelance «accesso»
    c3_anag_crea: true, c4_anag_elimina: q({ admin: "tutti", referente: "tutti", freelance: "propri" }, "no"), d2_registro: "proprio", d3_cestino_autori: p === "admin", d4_cestino_ripristina: true, d6_esporta: "visibile", d7_api: false, d8_importa: false };   // 21/12 (028): esporta ciò che vede
}
var LIV4 = [["nessuno", "no"], ["vede", "vede"], ["modifica", "modifica"], ["gestisce", "gestisce"]], ANAG3 = [["proprie", "i propri"], ["accesso", "quelli dei deal che vede"], ["tutte", "tutti"]];
var INT = [
  ["A · Deal e pipeline"],
  ["a1_pipeline", "A1 · Pipeline che vede", [["nessuna", "nessuna"], ["assegnate", "solo le assegnate"], ["tutte", "tutte"]]],
  ["a1_livello", "A1 · Livello, se le vede tutte", [["vede", "vede"], ["modifica", "modifica"], ["gestisce", "gestisce"]]],
  ["a2_future", "A2 · Pipeline nuove, assegnate da sole", LIV4],
  ["a3_non_assegnati", "A3 · Non assegnati", LIV4],
  ["a4_crea_deal", "A4 · Crea deal", [["nessuna", "no"], ["non_assegnati", "solo in Non assegnati"], ["visibili", "nelle pipeline che vede"], ["tutte", "in tutte"]]],
  ["a5_elimina_deal", "A5 · Elimina i deal che modifica"],
  ["B · Gestione"],
  ["b1_pipeline", "B1 · Pipeline", [["nessuna", "nessuna"], ["proprie", "le proprie"], ["modifica", "modifica (non crea né elimina)"], ["tutte", "tutte"]]],
  ["b2_categorie", "B2 · Categorie", [["no", "no"], ["assegna", "assegna"], ["tutto", "tutto"]]],
  ["C · Contatti e aziende"],
  ["c1_anag_vede", "C1 · Vede", ANAG3], ["c2_anag_modifica", "C2 · Modifica", ANAG3],
  ["c3_anag_crea", "C3 · Crea"], ["c4_anag_elimina", "C4 · Elimina (nel cestino)", [["no", "no"], ["propri", "i propri"], ["tutti", "tutti"]]],
  ["D · Registro e cestino"],
  ["d2_registro", "D2 · Registro", [["nessuno", "nessuno"], ["proprio", "il proprio"], ["tutto", "tutto"]]],
  ["d3_cestino_autori", "D3 · Nel cestino vede chi ha eliminato"], ["d4_cestino_ripristina", "D4 · Ripristina dal cestino"],
  ["E · Esportazione, importazione, API e MCP"],
  ["d6_esporta", "D6 · Esporta in Excel", [["no", "no"], ["visibile", "ciò che vede"], ["tutto", "tutto il CRM"]]],
  ["d8_importa", "D8 · Importa da Excel (in arrivo)"],
  ["d7_api", "D7 · API e MCP: le sue chiavi funzionano (le crea il superadmin)"]];   // 21/12 (Paolo, 028 e 029): «tutto» lo dà solo il superadmin; D7 e D8 spenti di base
var CAMPI = INT.filter(function (x) { return x.length > 1; }).map(function (x) { return x[0]; });
var PU = { sel: "", bozza: null };
function persone() { return window.CRM_UT && CRM_UT._U ? CRM_UT._U() : []; }
function personaId(cod) { return DB.idDi("utente", cod); }
function utenzaDi(cod) { var id = personaId(cod); return id ? (A.utenze || []).filter(function (z) { return z.persona_id === id; })[0] || null : null; }
function apriUtenti() { if (!SUPER || VC) return; PU.sel = PU.sel || IO_COD; PU.bozza = null; disegnaUtenti(); apri(dialogo("accUtD", "Persone e accessi", 1100)); }
function disegnaUtenti() {
  var d = dialogo("accUtD", "Persone e accessi", 1100), b = d.querySelector(".dlg-body"), U = persone();
  var x = PU.bozza || U.filter(function (u) { return u.id === PU.sel; })[0] || U[0];
  var lista = '<table class="ut-t"><thead><tr><th>Sigla</th><th>Nome</th><th>Utenza</th><th>Stato</th></tr></thead><tbody>' + U.map(function (u) {
    var z = utenzaDi(u.id);
    return '<tr data-pu="' + esc(u.id) + '"' + (x && u.id === x.id ? ' class="sel"' : "") + '><td><span class="io-sig sm">' + esc(u.sigla) + "</span></td><td>" + esc(u.nome) + (u.id === IO_COD ? ' <span class="hint">(tu)</span>' : "") +
      "</td><td>" + (z ? (z.superadmin ? "Superadmin" : esc(PRESET[z.preset] || z.preset) + (z.modificato ? " <span class=\"hint\">(modificato)</span>" : "")) + (z.attivo ? "" : ' <span class="hint">· disattivata</span>') : '<span class="hint">—</span>') +
      "</td><td>" + (u.attivo ? "Attiva" : '<span class="hint">Disattivata</span>') + "</td></tr>";
  }).join("") + '</tbody></table><button type="button" class="small" id="puNuova">' + (window.icon ? icon("plus", "ic sm") : "") + " Nuova persona</button>" +
    '<p class="hint">Una <b>persona</b> può essere responsabile, collaboratore o a supporto nei deal anche senza entrare nel CRM. Chi entra ha un\'<b>utenza</b>: il profilo (preset e interruttori), le persone per cui agisce, le pipeline assegnate.</p>';
  var form = !x ? "" : formPersona(x) + (x.id && personaId(x.id) ? formUtenza(x, utenzaDi(x.id)) : x.id ? '<p class="hint">La persona si sta salvando: poi qui potrai darle un\'utenza.</p>' : "");
  b.innerHTML = '<div class="ut-g"><div class="ut-l">' + lista + "</div><div>" + form + "</div></div>";
}
function formPersona(x) {
  return '<form id="puF" class="ut-f" autocomplete="off"><fieldset class="ut-vis"><legend>Persona</legend>' +
    '<label>Nome e cognome<input name="nome" value="' + esc(x.nome) + '" maxlength="80"></label>' +
    '<div class="due"><label>Sigla<input name="sigla" value="' + esc(x.sigla) + '" maxlength="3"></label>' +
    '<label class="ut-ck"><input type="checkbox" name="attivo"' + (x.attivo ? " checked" : "") + (x.id === IO_COD ? " disabled" : "") + "> Attiva</label></div>" +
    '<p class="err" id="puErr" hidden></p><div><button type="submit" class="primary small">Salva la persona</button>' + (PU.bozza ? ' <button type="button" class="small" id="puAnn">Annulla</button>' : "") + "</div></fieldset></form>";
}
function sel(nome, val, opz, dis) { return '<select name="' + nome + '"' + (dis ? " disabled" : "") + ">" + opz.map(function (o) { return '<option value="' + o[0] + '"' + (val === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>"; }
function formUtenza(x, z) {
  if (!z) {
    return '<form id="puZ" class="ut-f" autocomplete="off" data-nuova="1" style="margin-top:12px"><fieldset class="ut-vis"><legend>Utenza</legend>' +
      "<p><b>Nessuna utenza</b>: è solo una persona. Per farla entrare nel CRM crea l'utenza, poi impostale la password.</p>" +
      '<div class="due"><label>Email per entrare<input name="email" type="email" value="' + esc(x.email || "") + '"></label><label>Preset' + sel("preset", "utente", Object.keys(PRESET).map(function (k) { return [k, PRESET[k]]; })) + "</label></div>" +
      '<p class="err" id="puZErr" hidden></p><div><button type="submit" class="primary small">Crea l\'utenza</button></div></fieldset></form>';
  }
  var su = !!z.superadmin, mie = {}, pa = {};
  (A.up || []).forEach(function (r) { if (r.utenza_id === z.id) mie[r.persona_id] = 1; });
  (A.pa || []).forEach(function (r) { if (r.utenza_id === z.id) pa[r.pipeline_id] = r.livello; });
  var interr = su ? '<p class="hint">Il superamministratore vede e fa tutto: niente interruttori.</p>' : INT.map(function (r) {
    if (r.length === 1) return '<p class="hint" style="margin:6px 0 0;font-weight:600">' + esc(r[0]) + "</p>";
    if (!r[2]) return '<label class="ut-ck"><input type="checkbox" name="' + r[0] + '" data-int="1"' + (z[r[0]] ? " checked" : "") + "> " + esc(r[1]) + "</label>";
    return '<label>' + esc(r[1]) + sel(r[0], z[r[0]], r[2]).replace("<select ", '<select data-int="1" ') + "</label>";
  }).join("");
  var pips = (window.CRM_API ? CRM_API.pipeline() : []).filter(function (p) { return p !== A.na; });
  var pipH = su ? "" : '<fieldset class="ut-vis"><legend>Pipeline assegnate</legend><p class="hint">Valgono quando A1 è «solo le assegnate».</p>' + (pips.map(function (p) {
    var id = DB.idDi("pipeline", p); return '<label class="due" style="align-items:center">' + esc(p) + sel("pa:" + id, pa[id] || "", [["", "—"], ["vede", "vede"], ["modifica", "modifica"], ["gestisce", "gestisce"]]) + "</label>"; }).join("") || '<p class="hint">Nessuna pipeline.</p>') + "</fieldset>";
  var perH = '<fieldset class="ut-vis"><legend>Persone per cui agisce</legend><p class="hint">Sui deal dove queste persone hanno un ruolo, l\'utenza agisce con quel ruolo.</p>' + persone().map(function (u) {
    var pid = personaId(u.id); if (!pid) return ""; var propria = pid === z.persona_id;
    return '<label class="ut-ck"><input type="checkbox" data-per="' + pid + '"' + (mie[pid] || propria ? " checked" : "") + (propria ? " disabled" : "") + "> " + esc(u.nome) + (propria ? ' <span class="hint">(la sua)</span>' : "") + (u.attivo ? "" : ' <span class="hint">(disattivata)</span>') + "</label>";
  }).join("") + "</fieldset>";
  return '<form id="puZ" class="ut-f" autocomplete="off" style="margin-top:12px"><fieldset class="ut-vis"><legend>Utenza</legend>' +
    "<p>" + (z.auth_id ? "<b>Entra nel CRM</b>" : "<b>Non è ancora entrata</b> (manca la password o il primo accesso)") + (z.email ? " con " + esc(z.email) : "") + ".</p>" +
    '<div class="due"><label>Email per entrare<input name="email" type="email" value="' + esc(z.email || "") + '"' + (su ? " disabled" : "") + "></label>" +
    '<label>' + (z.auth_id ? "Nuova password (vuota = nessun cambio)" : "Password per l'accesso") + '<input type="password" name="pwN" autocomplete="new-password" placeholder="almeno 6 caratteri"></label></div>' +
    (su ? "" : '<div class="due"><label>Preset' + sel("preset", z.preset, Object.keys(PRESET).map(function (k) { return [k, PRESET[k]]; })) + '</label><label class="ut-ck"><input type="checkbox" name="attivo"' + (z.attivo ? " checked" : "") + "> Utenza attiva</label></div>" +
      '<p class="hint" id="puMod"' + (z.modificato ? "" : " hidden") + ">Interruttori modificati a mano rispetto al preset.</p>") +
    interr + "</fieldset>" + perH + pipH +
    '<p class="err" id="puZErr" hidden></p><div><button type="submit" class="primary small">Salva l\'utenza</button></div></form>';
}
function err(id, t) { var e = document.getElementById(id); if (e) { e.textContent = t; e.hidden = !t; } }
function salvaPersona(f) {
  var E = f.elements, U = persone(), x = PU.bozza || U.filter(function (u) { return u.id === PU.sel; })[0], nome = E.nome.value.trim(), sig = E.sigla.value.trim().toUpperCase();
  var msg = !nome ? "Scrivi nome e cognome." : !/^[A-Z]{2,3}$/.test(sig) ? "La sigla è di 2 o 3 lettere." : U.some(function (u) { return u.id !== x.id && u.sigla === sig; }) ? "La sigla " + sig + " è già usata." : U.some(function (u) { return u.id !== x.id && u.nome === nome; }) ? "C'è già una persona con questo nome." : "";
  if (msg) return err("puErr", msg);
  var v = { nome: nome, sigla: sig }; if (x.id !== IO_COD) v.attivo = E.attivo.checked;
  if (PU.bozza) { var nu = Object.assign({}, x, v, { id: "U-" + sig + "-" + Date.now().toString(36).slice(-4), creato_da: IO_COD }); U.push(nu); PU.sel = nu.id; PU.bozza = null; }
  else Object.assign(x, v);
  CRM_UT._salvaU(); disegnaUtenti();
  DB.attendiSalvataggio().then(function () { if (document.getElementById("accUtD").open) disegnaUtenti(); avviso("Persona salvata."); }, function (e) { avviso("Persona NON salvata: " + errore(e), 12000); });
}
function salvaUtenza(f) {
  var E = f.elements, x = persone().filter(function (u) { return u.id === PU.sel; })[0], pid = personaId(x.id), z = utenzaDi(x.id), ops = [];
  var email = E.email ? E.email.value.trim() : "", pwN = E.pwN ? E.pwN.value : "";
  if (f.dataset.nuova) {
    if (!email) return err("puZErr", "Serve l'email con cui entrerà.");
    if ((A.utenze || []).some(function (y) { return (y.email || "").toLowerCase() === email.toLowerCase(); })) return err("puZErr", "Questa email è già di un'altra utenza.");
    var v0 = Object.assign({ persona_id: pid, email: email, attivo: true, preset: E.preset.value, modificato: false, superadmin: false, creato_da: A.ioPersona }, valoriPreset(E.preset.value));
    ops.push({ t: "utenza", op: "ins", tmp: "utenza:nuova", v: v0 }, { t: "utenza_persona", op: "ins", v: { utenza_id: { tmp: "utenza:nuova" }, persona_id: pid } });
    return DB.salvaAcc(ops).then(function (r) {
      var nid = r && r.tmp && r.tmp["utenza:nuova"] && r.tmp["utenza:nuova"].id;
      A.utenze.push(Object.assign({ id: nid, auth_id: null, versione: 1 }, v0)); A.up.push({ utenza_id: nid, persona_id: pid });
      disegnaUtenti(); avviso("Utenza creata. Ora imposta la password per farla entrare.");
    }, function (e) { err("puZErr", "Non riuscito: " + errore(e)); });
  }
  if (pwN && pwN.length < 6) return err("puZErr", "La password ha almeno 6 caratteri.");
  if (!z.superadmin) {
    if (!email) return err("puZErr", "Serve l'email con cui entra.");
    if ((A.utenze || []).some(function (y) { return y.id !== z.id && (y.email || "").toLowerCase() === email.toLowerCase(); })) return err("puZErr", "Questa email è già di un'altra utenza.");
    var v = { email: email, attivo: E.attivo.checked, preset: E.preset.value, modificato: !document.getElementById("puMod").hidden };
    CAMPI.forEach(function (k) { var c = E[k]; if (c) v[k] = c.type === "checkbox" ? c.checked : c.value; });
    var cambi = {}; Object.keys(v).forEach(function (k) { if (v[k] !== z[k]) cambi[k] = v[k]; });
    if (Object.keys(cambi).length) ops.push({ t: "utenza", op: "upd", id: z.id, ver: z.versione, v: cambi });
    var prima = {}, dopo = {}; (A.pa || []).forEach(function (r) { if (r.utenza_id === z.id) prima[r.pipeline_id] = r.livello; });
    [].forEach.call(f.querySelectorAll("select[name^='pa:']"), function (s) { var id = +s.name.slice(3); if (id && s.value) dopo[id] = s.value; });
    Object.keys(prima).forEach(function (id) { if (!dopo[id]) ops.push({ t: "pipeline_accesso", op: "del", v: { utenza_id: z.id, pipeline_id: +id } }); });
    Object.keys(dopo).forEach(function (id) { if (prima[id] !== dopo[id]) ops.push({ t: "pipeline_accesso", op: "ins", v: { utenza_id: z.id, pipeline_id: +id, livello: dopo[id] } }); });
  }
  var pp = {}, pd = {}; (A.up || []).forEach(function (r) { if (r.utenza_id === z.id) pp[r.persona_id] = 1; });
  [].forEach.call(f.querySelectorAll("[data-per]"), function (c) { if (c.checked) pd[+c.dataset.per] = 1; }); pd[z.persona_id] = 1;
  Object.keys(pp).forEach(function (id) { if (!pd[id]) ops.push({ t: "utenza_persona", op: "del", v: { utenza_id: z.id, persona_id: +id } }); });
  Object.keys(pd).forEach(function (id) { if (!pp[id]) ops.push({ t: "utenza_persona", op: "ins", v: { utenza_id: z.id, persona_id: +id } }); });
  var fatto = function () {
    disegnaUtenti(); avviso("Utenza salvata. Le regole nuove valgono dal suo prossimo accesso.");
    if (pwN) DB.impostaAccesso(z.email, pwN).then(function (r) {
      avviso((r && r.creato ? "Accesso al CRM creato per " : "Password nuova impostata per ") + z.email + ": comunicala tu all'interessato.", 10000);
    }, function (e) { avviso("Accesso NON impostato: " + errore(e), 12000); });
  };
  if (!ops.length) return fatto();
  DB.salvaAcc(ops).then(function (r) {
    ops.forEach(function (o) {
      if (o.t === "utenza") { Object.assign(z, o.v); if (r && r.ver && r.ver["utenza:" + z.id]) z.versione = r.ver["utenza:" + z.id]; }
      if (o.t === "utenza_persona") { A.up = A.up.filter(function (y) { return !(y.utenza_id === o.v.utenza_id && y.persona_id === o.v.persona_id); }); if (o.op === "ins") A.up.push(o.v); }
      if (o.t === "pipeline_accesso") { A.pa = A.pa.filter(function (y) { return !(y.utenza_id === o.v.utenza_id && y.pipeline_id === o.v.pipeline_id); }); if (o.op === "ins") A.pa.push(o.v); }
    });
    if (z.id === Z.id) ricalcolaMiei();
    fatto();
  }, function (e) { err("puZErr", "Non riuscito: " + errore(e)); });
}
document.addEventListener("click", function (e) {
  if (!e.target.closest || !e.target.closest("#accUtD")) return;
  var r = e.target.closest("[data-pu]"); if (r) { PU.sel = r.dataset.pu; PU.bozza = null; disegnaUtenti(); return; }
  if (e.target.closest("#puNuova")) { PU.bozza = { id: "", nome: "", sigla: "", email: "", ruolo: "utente", attivo: true, vede: [], nonAss: false, fuso: "Europe/Rome", fascia: "09:00-18:00", tipo: "utente", pipeline: [] }; disegnaUtenti(); var n = document.querySelector("#puF [name=nome]"); if (n) n.focus(); return; }
  if (e.target.closest("#puAnn")) { PU.bozza = null; disegnaUtenti(); }
});
document.addEventListener("change", function (e) {
  var f = e.target.closest && e.target.closest("#puZ"); if (!f || f.dataset.nuova) return;
  if (e.target.name === "preset") { var pv = valoriPreset(e.target.value); CAMPI.forEach(function (k) { var c = f.elements[k]; if (!c) return; if (c.type === "checkbox") c.checked = !!pv[k]; else c.value = pv[k]; }); document.getElementById("puMod").hidden = true; }
  else if (e.target.dataset.int) document.getElementById("puMod").hidden = false;
});
document.addEventListener("submit", function (e) {
  if (!e.target.closest || !e.target.closest("#accUtD")) return; e.preventDefault();
  if (e.target.id === "puF") salvaPersona(e.target); else if (e.target.id === "puZ") salvaUtenza(e.target);
});

/* ---------- Da controllare (solo superadmin) — 2/12 notte (Paolo) ----------
   Le modifiche e le eliminazioni di contatti e aziende (e dei loro dati: recapiti, indirizzi, valutazioni…) fatte da altri, dal registro.
   SOLO CONSULTAZIONE: nessun pulsante, nessuna azione automatica. Il superadmin guarda e poi, se serve, agisce lui dai posti di sempre. */
var CTRL_T = { azienda: "Azienda", contatto: "Contatto", recapito: "Recapito", indirizzo: "Indirizzo", valutazione: "Valutazione", rapporto_social: "Rapporto",
  consenso: "Consenso", azienda_progetto: "Azienda · progetto", azienda_contatto: "Azienda ↔ contatto" };
var CT = { u: "", t: "" };
function daControllare() {
  var reg = window.CRM_UT && CRM_UT.registro ? CRM_UT.registro() : [];
  return reg.filter(function (x) {
    if (!CTRL_T[x.k] || !x.u || x.u === "@super" || x.u === IO_COD) return false;
    if ((x.k === "azienda" || x.k === "contatto") && x.b === "(creato)") return false;   // creare non è modificare
    return true;
  }).reverse();
}
function cosaCtrl(x) {
  var campo = (x.p.split(" › ")[1] || "");
  if (campo === "eliminato_il") return x.b ? "Eliminato (nel cestino)" : "Ripristinato";
  if (x.b === "(eliminato)" || x.b === "(tolto)") return "Tolto";
  if (x.b === "(creato)" || x.b === "(aggiunto)") return "Aggiunto";
  return "Modificato";
}
function apriControllo() { if (!SUPER || VC) return; disegnaControllo(); apri(dialogo("accCtrD", "Da controllare: contatti e aziende", 1100)); }
function disegnaControllo() {
  var d = dialogo("accCtrD", "Da controllare: contatti e aziende", 1100), b = d.querySelector(".dlg-body"), tutte = daControllare();
  var chi = {}; tutte.forEach(function (x) { chi[x.u] = 1; });
  var l = tutte.filter(function (x) { return (!CT.u || x.u === CT.u) && (!CT.t || (x.p + " " + x.a + " " + x.b).toLowerCase().indexOf(CT.t.toLowerCase()) >= 0); });
  var nome = function (cod) { var u = window.CRM_UT && CRM_UT.byId ? CRM_UT.byId(cod) : null; return u ? u.sigla + " · " + u.nome : cod; };
  b.innerHTML = '<p class="hint">Modifiche ed eliminazioni di contatti e aziende fatte da altri (dal registro: le ultime voci lette all\'apertura del CRM). Solo da consultare: se serve, intervieni tu dalla scheda o dal cestino.</p>' +
    '<div class="reg-f"><label>Chi<select data-ct="u"><option value="">Tutti</option>' + Object.keys(chi).map(function (c) { return '<option value="' + esc(c) + '"' + (CT.u === c ? " selected" : "") + ">" + esc(nome(c)) + "</option>"; }).join("") + "</select></label>" +
    '<label class="grow">Cerca<input type="search" data-ct="t" value="' + esc(CT.t) + '" placeholder="nome, campo, valore…"></label></div>' +
    '<p class="hint">' + l.length + (l.length === 1 ? " voce" : " voci") + (l.length > 300 ? " (mostrate le ultime 300)" : "") + ".</p>" +
    '<div class="reg-w"><table class="reg-t" id="accCtrT"><thead><tr><th>Quando</th><th>Chi</th><th>Cosa</th><th>Dove</th><th>Prima</th><th>Dopo</th></tr></thead><tbody>' +
    (l.slice(0, 300).map(function (x) {
      return "<tr><td>" + esc(itDT(x.q)) + "</td><td>" + esc(nome(x.u)) + "</td><td>" + esc(CTRL_T[x.k] + " · " + cosaCtrl(x)) + '</td><td title="' + esc(x.p) + '">' + esc(x.p) + "</td><td>" + esc(x.a || "") + "</td><td>" + esc(x.b || "") + "</td></tr>";
    }).join("") || '<tr><td colspan="6" class="hint">Niente da controllare.</td></tr>') + "</tbody></table></div>";
  if (!b._ct) { b._ct = 1; b.addEventListener("input", function (e) { var k = e.target.dataset.ct; if (!k) return; CT[k] = e.target.value; disegnaControllo();
    var n = b.querySelector('[data-ct="' + k + '"]'); if (n && n.type === "search") { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }
}

/* all'apertura: messaggi nuovi */
if (nonLetti() && !VC) setTimeout(function () { avviso("Hai " + nonLetti() + (nonLetti() === 1 ? " messaggio nuovo" : " messaggi nuovi") + ": clic sulla tua sigla, «Messaggi».", 10000); }, 1500);

window.CRM_ACC = { livello: livello, puo: puo, gestisceTeam: gestisceTeam, puoResp: puoResp, vede: function (d) { return livello(d) >= 1; }, modifica: function (d) { return !VC && livello(d) >= 2; },
  isSuper: function () { return SUPER; }, isAdmin: function () { return ADMIN; }, puoPipeline: puoPipeline, puoCategorie: puoCategorie, puoCreareDeal: puoCreareDeal, puoCreareIn: puoCreareIn,
  puoDaSistemare: function () { return SUPER && !VC; }, vedeAutori: function () { return SUPER || !!Z.d3_cestino_autori; }, registro: function () { return SUPER ? "tutto" : Z.d2_registro || "proprio"; },
  profilo: lvProfilo, nomeProfilo: function () { return SUPER ? "Superadmin" : PRESET[Z.preset] || Z.preset || ""; },
  mia: function (nome) { return !!MIEI_NOMI[nome]; }, miaCod: function (cod) { return !!MIEI_COD[cod]; }, puoEliminare: puoEliminare, conUtenza: function (cod) { var z = utenzaDi(cod); return !!(z && z.attivo); },
  nonLetti: nonLetti, eccAperte: eccAperte, apriMessaggi: apriMessaggi, apriEccezioni: apriEccezioni, apriUtenti: apriUtenti,
  daControllare: function () { return SUPER ? daControllare().length : 0; }, apriControllo: apriControllo };
})();
