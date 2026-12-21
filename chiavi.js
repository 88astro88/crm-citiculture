/* CRM Citiculture — CHIAVI API E MCP (21/12/2026, voce 81; migrazione 029, funzione dei server «crm-api»).
   Solo nella versione online (lo carica db.js dopo esporta.js). Impostazioni › «Chiavi API e MCP», solo per il superamministratore.
   - Le chiavi le crea e le revoca solo il superamministratore, per sé o per un'altra persona (Paolo, 21/12); al massimo 5 attive per persona.
   - Una chiave lavora a nome della persona a cui è intestata e con i suoi permessi, solo se questa ha D7 (Persone e accessi).
   - La chiave intera si vede una volta sola, appena creata: il database ne tiene solo l'impronta.
   - La finestra dà gli indirizzi dell'API e del server MCP (anche nella forma con la chiave nell'indirizzo, per i connettori di claude.ai). */
(function () {
"use strict";
var DB = window.CRM_DB;
var VUOTO = { voce: function () { return null; }, apri: function () {} };
if (!DB || !DB.rpc || DB.solaLettura) { window.CRM_CHIAVI = VUOTO; return; }
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
function avviso(m, ms) { if (typeof toast === "function") toast(m, null, ms || 6000); }
function ic(n, c) { return typeof icon === "function" ? icon(n, c || "ic sm") : ""; }
var CFG = window.CRM_CONFIG || {}, PERM = false, L = [], U = [], NUOVA = null, ERR = "", chD = null;
function base() { return String(CFG.url || "").replace(/\/$/, "") + "/functions/v1/crm-api"; }
function suff(conChiave) { var q = []; if (DB.schema && DB.schema !== "public") q.push("schema=" + DB.schema); if (conChiave) q.push("chiave=" + conChiave); return q.length ? "?" + q.join("&") : ""; }
function data(t) { if (!t) return "—"; var d = new Date(t); return isNaN(d) ? String(t) : d.toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
function leggiPermesso() { return DB.rpc("crm_api_permesso").then(function (p) { PERM = p === true; return PERM; }, function () { PERM = false; return false; }); }
function prendi(r) { r = r || {}; L = r.chiavi || []; U = r.utenze || []; }
function leggi() { return DB.rpc("crm_api_chiavi").then(function (r) { prendi(r); ERR = ""; }, function (e) { ERR = (e && e.message) || String(e); }); }
var css = document.createElement("style");
css.textContent = "#chD{width:min(860px,96vw)}#chB .ch-t{width:100%;border-collapse:collapse;font-size:13px}#chB .ch-t th,#chB .ch-t td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--c-line)}" +
  "#chB .ch-rev td{opacity:.55}#chB code{font-size:12px;word-break:break-all}#chB .ch-n{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}#chB .ch-k{padding:10px;border:1px solid var(--c-line);border-radius:8px;margin:10px 0;background:var(--c-bg-2, transparent)}" +
  "#chB fieldset{margin:0 0 14px}";
document.head.appendChild(css);
function apri() {
  if (!chD) {
    chD = document.createElement("dialog"); chD.id = "chD"; chD.setAttribute("aria-label", "Chiavi API e MCP");
    chD.innerHTML = '<div class="dlg-head"><h3>Chiavi API e MCP</h3><button class="icon" type="button" id="chX" aria-label="Chiudi">' + ic("x", "ic") + '</button></div><div id="chB" class="dlg-body" style="max-height:78vh;overflow:auto"></div>';
    document.body.appendChild(chD); chD.querySelector("#chX").onclick = function () { NUOVA = null; chD.close(); }; chD.tryClose = function () { NUOVA = null; chD.close(); };
    if (window.makeDraggable) makeDraggable(chD);
    chD.addEventListener("click", function (e) {
      if (e.target.closest("#chCrea")) crea();
      var r = e.target.closest("[data-ch-rev]"); if (r) revoca(+r.dataset.chRev);
      var cp = e.target.closest("[data-ch-copia]"); if (cp) copia(cp.dataset.chCopia);
    });
    chD.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "chNome") { e.preventDefault(); crea(); } });
  }
  NUOVA = null;
  if (!chD.open) { chD.classList.add("center"); if (typeof openDialog === "function") openDialog(chD); else chD.showModal(); }
  chD.querySelector("#chB").innerHTML = '<p class="hint">Un momento…</p>';
  leggiPermesso().then(function () { return PERM ? leggi() : null; }).then(disegna);
}
function copia(t) {
  var fatto = function () { avviso("Copiato."); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(fatto, function () { avviso("Copia non riuscita: selezionalo e copialo a mano."); });
  else avviso("Selezionalo e copialo a mano.");
}
function riga(t, v, nota) { return "<tr><td>" + esc(t) + "</td><td><code>" + esc(v) + '</code></td><td><button type="button" class="small" data-ch-copia="' + esc(v) + '">Copia</button>' + (nota ? ' <span class="hint">' + esc(nota) + "</span>" : "") + "</td></tr>"; }
function disegna() {
  var b = chD.querySelector("#chB");
  if (!PERM) { b.innerHTML = "<p>Le chiavi API e MCP le gestisce solo il superamministratore.</p>"; return; }
  var h = '<p class="hint">Con una chiave un programma o un assistente come Claude lavora nel CRM <b>a nome della persona a cui è intestata e con i suoi permessi</b>: vede ciò che vede lei, scrive ed elimina solo dove può lei, e ogni scrittura resta nel registro come sua. ' +
    "La chiave funziona solo se la persona ha D7 (Persone e accessi). Va consegnata come una password; se l'ha vista qualcun altro, revocala. Al massimo 5 chiavi attive per persona, 2000 chiamate al giorno per chiave.</p>";
  if (NUOVA) h += '<div class="ch-k" role="status"><p><b>Chiave «' + esc(NUOVA.nome) + "» creata per " + esc(NUOVA.persona) + ".</b> Copiala adesso: non si potrà più vedere." +
    (NUOVA.d7 ? "" : ' <span class="err">' + esc(NUOVA.persona) + " non ha D7: la chiave non funziona finché non glielo accendi.</span>") + "</p><table class=\"ch-t\"><tbody>" +
    riga("Chiave", NUOVA.chiave, "nel connettore: intestazione «Authorization», valore «Bearer » + la chiave") +
    riga("MCP con la chiave nell'indirizzo", base() + "/mcp" + suff(NUOVA.chiave), "solo se il connettore non permette le intestazioni: chi vede l'indirizzo vede la chiave") + "</tbody></table></div>";
  h += '<fieldset class="ut-vis"><legend>Indirizzi</legend><table class="ch-t"><tbody>' +
    riga("MCP", base() + "/mcp" + suff(), "Claude: Impostazioni › Connettori › Aggiungi connettore personalizzato") + riga("API", base() + suff(), "POST con {op, …} e «Authorization: Bearer <chiave>»") + "</tbody></table>" +
    '<p class="hint">Elenco delle operazioni: apri l\'indirizzo dell\'API nel browser.</p></fieldset>';
  var attive = function (id) { return L.filter(function (k) { return k.utenza === id && !k.revocata_il; }).length; };
  h += '<fieldset class="ut-vis"><legend>Chiavi</legend>' +
    '<div class="ch-n"><label>Per <select id="chPer">' + U.map(function (u) { return '<option value="' + u.id + '"' + (u.mia ? " selected" : "") + ">" + esc(u.persona) + (u.d7 ? "" : " (senza D7)") + (attive(u.id) >= 5 ? " (5 attive)" : "") + "</option>"; }).join("") + "</select></label>" +
    '<label>Nome della chiave <input id="chNome" maxlength="60" placeholder="per esempio Claude, Script inviti"></label><button type="button" class="primary small" id="chCrea">' + ic("plus") + " Nuova chiave</button>" +
    '<span class="hint" id="chSt" role="alert"></span></div>' +
    (ERR ? '<p class="err">' + esc(ERR) + "</p>" : "") +
    '<table class="ch-t"><thead><tr><th>Persona</th><th>Nome</th><th>Inizia con</th><th>Creata</th><th>Ultimo uso</th><th>Oggi</th><th>Totale</th><th></th></tr></thead><tbody>' +
    (L.map(function (k) {
      return '<tr class="' + (k.revocata_il ? "ch-rev" : "") + '"><td>' + esc(k.persona) + (k.d7 || k.revocata_il ? "" : ' <span class="hint">senza D7</span>') + "</td><td>" + esc(k.nome) + "</td><td><code>" + esc(k.inizio) + "…</code></td><td>" + esc(data(k.creata_il)) +
        "</td><td>" + esc(data(k.usata_il)) + "</td><td>" + esc(k.oggi) + "</td><td>" + esc(k.totali) + "</td><td>" +
        (k.revocata_il ? "revocata il " + esc(data(k.revocata_il)) : '<button type="button" class="small" data-ch-rev="' + k.id + '">Revoca</button>') + "</td></tr>";
    }).join("") || '<tr><td colspan="8" class="hint">Nessuna chiave.</td></tr>') + "</tbody></table></fieldset>";
  b.innerHTML = h;
}
function crea() {
  var n = chD.querySelector("#chNome"), st = chD.querySelector("#chSt"), nome = n ? n.value.trim() : "", per = +(chD.querySelector("#chPer") || {}).value;
  if (!nome) { st.textContent = "Dai un nome alla chiave."; if (n) n.focus(); return; }
  if (!per) { st.textContent = "Scegli la persona."; return; }
  DB.rpc("crm_api_chiave_nuova", { p_nome: nome, p_utenza: per }).then(function (r) { NUOVA = r; return leggi(); }).then(disegna, function (e) { st.textContent = "Non riuscito: " + ((e && e.message) || e); });
}
function revoca(id) {
  var k = L.filter(function (x) { return x.id === id; })[0]; if (!k) return;
  if (!window.confirm("Revocare la chiave «" + k.nome + "» di " + k.persona + "? Chi la usa non entrerà più.")) return;
  DB.rpc("crm_api_chiave_revoca", { p_id: id }).then(function (r) { prendi(r); NUOVA = null; disegna(); avviso("Chiave revocata."); }, function (e) { avviso("Non revocata: " + ((e && e.message) || e), 10000); });
}
function voce() { return PERM ? { icon: "link", label: "Chiavi API e MCP", hint: "programmi e assistenti", run: apri } : null; }

leggiPermesso();
window.CRM_CHIAVI = { apri: apri, voce: voce, permesso: function () { return PERM; } };
})();
