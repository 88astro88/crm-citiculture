/* CRM Citiculture — LA POSTA DI OUTLOOK NEL CRM (21/12/2026, voce 76 punto 6, decisioni di Paolo del 21/12; migrazione 026, ms-collega).
   Solo nella versione online (lo carica db.js dopo outlook.js), solo con Outlook collegato e i permessi della posta. Outlook non si tocca mai.
   - Lettura: all'apertura del CRM (al massimo ogni 5 minuti) e, sul server, alle 8, 12, 15, 17 e 20. Le mail della stessa conversazione di una
     mail del deal, o con lo stesso oggetto (senza RE, I, FWD…) e almeno un interlocutore in comune, si collegano da sole al deal.
   - «Posta da collegare» (pulsante nella barra dell'area Azioni, voce nel menu della sigla, riquadro nella scheda del deal):
       Consigliate      le mail che toccano un deal per oggetto, email di un contatto o dominio dell'azienda, con i deal proposti;
                        ci tornano anche le mail scollegate a mano (catena sull'azione);
       Altre            il resto della posta in arrivo e inviata (ultime 50), letto da Outlook quando si apre: non si salva nel CRM;
       Non tracciati    gli indirizzi e i domini da non tracciare più (ognuno i suoi; il superadmin li vede tutti), con «Ripristina».
     Da ogni mail: Collega (al deal scelto), Scarta (nel cestino del CRM, sezione «Mail scartate», da cui si ripristina o si collega),
     «Non tracciare più» l'indirizzo o il dominio. Ognuno vede solo la propria casella. */
(function () {
"use strict";
var DB = window.CRM_DB;
var VUOTO = { cestino: function () {}, voce: function () { return null; }, voceImp: function () { return null; }, leggi: function () {}, apri: function () {} };
if (!DB || !DB.rpc || !DB.funzione || DB.solaLettura) { window.CRM_POSTA = VUOTO; return; }
var L = [], ESCL = [], ALT = { entrata: null, uscita: null }, PS = { tab: "cons", deal: "", q: "" }, ATTIVA = false, poD = null, ERR = "";
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
function avviso(m, ms) { if (typeof toast === "function") toast(m, null, ms || 6000); }
function ic(n, c) { return typeof icon === "function" ? icon(n, c || "ic sm") : ""; }
var API = window.CRM_API;
function dealDi(k) { return API && API.tuttiDeals ? API.tuttiDeals().filter(function (d) { return d.id === k; })[0] : null; }
function dataIt(q) { q = String(q || ""); return q.length >= 16 ? q.slice(8, 10) + "/" + q.slice(5, 7) + "/" + q.slice(0, 4) + " " + q.slice(11, 16) : q; }
function chi(x) { return x && (x.nome || x.email) ? (x.nome ? x.nome + " <" + x.email + ">" : x.email) : ""; }
function daColl() { return L.filter(function (x) { return x.stato === "da_collegare"; }); }
function scartate() { return L.filter(function (x) { return x.stato === "scartata"; }); }
function perDeal(k) { return daColl().filter(function (x) { return (x.proposti || []).some(function (p) { return p.deal === k; }); }); }

var css = document.createElement("style");
css.textContent = "#poD{width:min(1100px,96vw)}#poB .po-r{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:start;padding:10px 4px;border-bottom:1px solid var(--c-line)}" +
  "#poB .po-m b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#poB .po-m small{display:block;opacity:.75}#poB .po-p{font-size:12.5px;opacity:.8;margin-top:3px;max-height:3.2em;overflow:hidden}" +
  "#poB .po-a{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}#poB .po-a select{max-width:300px}#poB .po-tag{font-size:11px;font-weight:600;padding:1px 6px;border:1px solid var(--c-line-strong);border-radius:6px;margin-left:6px}" +
  "#poB .po-vuoto{padding:24px 4px}.po-btn .n{margin-left:4px;font-weight:700}#schPosta{margin:6px 0}#cesPosta h4{margin:18px 0 6px}";
document.head.appendChild(css);

/* ---- lettura ---- */
function leggi() { return DB.rpc("crm_posta_lista").then(function (l) { L = Array.isArray(l) ? l : []; ATTIVA = true; aggiorna(); }, function () { L = []; aggiorna(); }); }
function leggiEscl() { return DB.rpc("crm_posta_esclusi").then(function (l) { ESCL = Array.isArray(l) ? l : []; }, function () { ESCL = []; }); }
function giro(forza) {
  return DB.funzione("ms-collega", { azione: "posta", schema: DB.schema, forza: !!forza }).then(function (r) {
    r = r || {}; ERR = "";
    if (r.senzaPermessi) ERR = "Outlook è collegato senza i permessi della posta: ricollegalo dal menu della sigla (Outlook › Ricollega).";
    if (r.collegate) avviso(r.collegate === 1 ? "1 mail collegata da sola a un deal: ricarica la pagina per vederla" : r.collegate + " mail collegate da sole ai deal: ricarica la pagina per vederle", 9000);
    return leggi();
  }, function (e) { ERR = "Lettura della posta non riuscita: " + ((e && e.message) || e); return leggi(); });
}
window.addEventListener("crm-azioni-salvate", function () { if (ATTIVA) setTimeout(leggi, 400); });   // collegata o scollegata dal CRM: il database aggiorna la lista

/* ---- punti di ingresso ---- */
function aggiorna() { pulsante(); scheda(); if (poD && poD.open) disegna(); var c = document.getElementById("cesPosta"); if (c && c.isConnected) cestino(c); }
function pulsante() {   // nella barra dell'area Azioni, dopo «+ Azione» / «+ Evento»
  var n = document.getElementById("az2Evento") || document.getElementById("az2Nuovo"), b = document.getElementById("az2Posta"); if (!n || !ATTIVA) { if (b && !ATTIVA) b.remove(); return; }
  if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "az2Posta"; b.className = "ol-nuovo po-btn"; b.title = "Mail di Outlook da collegare ai deal"; b.addEventListener("click", function () { apri("cons"); }); }
  if (b.previousElementSibling !== n) n.insertAdjacentElement("afterend", b);
  var k = daColl().length; b.innerHTML = ic("mail", "ic") + " Da collegare" + (k ? '<span class="n">' + k + "</span>" : "");
}
function scheda() {   // nella scheda del deal: «Mail da collegare (n)»
  var sch = document.getElementById("sch"), bar = document.getElementById("schBar"); if (!sch || !bar) return;
  var vecchio = document.getElementById("schPosta"), k = sch.open && API && API.dealAperto ? API.dealAperto() || "" : "";
  var l = k ? perDeal(k) : [];
  if (!l.length) { if (vecchio) vecchio.remove(); return; }
  if (!vecchio) { vecchio = document.createElement("div"); vecchio.id = "schPosta"; }
  vecchio.innerHTML = '<button type="button" class="small" data-posta-deal="' + esc(k) + '">' + ic("mail") + " Mail da collegare a questo deal: " + l.length + "</button>";
  if (vecchio.previousElementSibling !== bar) bar.insertAdjacentElement("afterend", vecchio);
}
document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-posta-deal]"); if (b) { PS.deal = b.dataset.postaDeal; apri("cons"); } });
var MO = new MutationObserver(function () { if (!ATTIVA) return; clearTimeout(MO.t); MO.t = setTimeout(function () { pulsante(); scheda(); }, 60); });
MO.observe(document.body, { childList: true, subtree: true });
function voce() { if (!ATTIVA) return null; var k = daColl().length; return { icon: "mail", label: "Posta da collegare", hint: k ? String(k) : "nessuna", run: function () { apri("cons"); } }; }
function voceImp() { if (!ATTIVA) return null; return { icon: "mail", label: "Indirizzi non tracciati", hint: "posta di Outlook", run: function () { apri("escl"); } }; }

/* ---- finestra ---- */
function apri(tab) {
  if (!poD) {
    poD = document.createElement("dialog"); poD.id = "poD"; poD.setAttribute("aria-label", "Posta da collegare");
    poD.innerHTML = '<div class="dlg-head"><h3>Posta da collegare</h3><button class="icon" id="poX" aria-label="Chiudi"></button></div><div id="poB" class="dlg-body"></div>';
    document.body.appendChild(poD); document.getElementById("poX").innerHTML = ic("x", "ic"); document.getElementById("poX").addEventListener("click", function () { poD.close(); });
    if (typeof makeDraggable === "function") makeDraggable(poD); poD.tryClose = function () { poD.close(); };
    poD.addEventListener("close", function () { PS.deal = ""; });
    document.getElementById("poB").addEventListener("click", clic);
    document.getElementById("poB").addEventListener("input", function (e) { if (e.target.dataset.po !== "q") return; PS.q = e.target.value; disegna(); var n = document.querySelector("#poB [data-po=q]"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
  }
  PS.tab = tab || PS.tab; disegna(); if (!poD.open) { poD.classList.add("center"); openDialog(poD); }
  if (PS.tab === "escl") leggiEscl().then(disegna);
  if ((PS.tab === "entrata" || PS.tab === "uscita") && !ALT[PS.tab]) altre(PS.tab);
}
function altre(dir) {
  ALT[dir] = "carico"; disegna();
  DB.funzione("ms-collega", { azione: "altre", schema: DB.schema, dir: dir }).then(function (r) { ALT[dir] = (r && r.mail) || []; if (r && r.senzaPermessi) ERR = "Outlook è collegato senza i permessi della posta: ricollegalo (Outlook › Ricollega)."; disegna(); },
    function (e) { ALT[dir] = { errore: (e && e.message) || String(e) }; disegna(); });
}
function opzioniDeal(m) {   // prima i deal proposti, poi tutti gli altri aperti che vedo
  var prop = (m.proposti || []).map(function (p) { return p.deal; }).filter(dealDi), sel = PS.deal && prop.indexOf(PS.deal) >= 0 ? PS.deal : prop[0] || PS.deal || "";
  var MOT = { conversazione: "stessa conversazione", oggetto: "stesso oggetto", contatto: "contatto", dominio: "dominio dell'azienda", automatico: "" };
  var o = function (k, t) { return '<option value="' + esc(k) + '"' + (k === sel ? " selected" : "") + ">" + esc(t) + "</option>"; };
  var altri = (API && API.deals ? API.deals() : []).filter(function (d) { return prop.indexOf(d.id) < 0; }).sort(function (a, b) { return String(a.titolo).localeCompare(String(b.titolo)); });
  return '<select data-po-deal aria-label="Deal">' + (sel ? "" : o("", "— scegli il deal —")) +
    (prop.length ? '<optgroup label="Proposti">' + (m.proposti || []).filter(function (p) { return dealDi(p.deal); }).map(function (p) { var d = dealDi(p.deal); return o(p.deal, d.titolo + ((d.az || [])[0] ? " · " + d.az[0] : "") + (MOT[p.motivo] ? " (" + MOT[p.motivo] + ")" : "")); }).join("") + "</optgroup>" : "") +
    '<optgroup label="Tutti i deal">' + altri.map(function (d) { return o(d.id, d.titolo + ((d.az || [])[0] ? " · " + d.az[0] : "")); }).join("") + "</optgroup></select>";
}
function riga(m, modo) {   // modo: cons · altra · scartata
  var dir = m.dir === "uscita", con = dir ? (m.a || []).concat(m.cc || []).map(chi).join(", ") : chi(m.da);
  var az = modo === "scartata" ? '<button type="button" class="small" data-po="ripristina">' + ic("undo") + " Ripristina</button>" : "";
  return '<div class="po-r" data-po-id="' + esc(m.id || "") + '" data-po-ms="' + esc(m.ms) + '">' +
    '<div class="po-i" title="' + (dir ? "Inviata" : "Ricevuta") + '">' + ic(dir ? "mail_out" : "mail_in", "ic") + "</div>" +
    '<div class="po-m"><b>' + esc(m.oggetto || "(senza oggetto)") + (m.scollegata ? '<span class="po-tag">scollegata</span>' : "") + "</b><small>" + (dir ? "A: " : "Da: ") + esc(con || "—") + " · " + esc(dataIt(m.quando)) + "</small>" +
    '<div class="po-p">' + esc(m.anteprima || "") + "</div></div>" +
    '<div class="po-a">' + opzioniDeal(m) + '<button type="button" class="small primary" data-po="collega">' + ic("link") + " Collega</button>" +
    (modo === "scartata" ? az : '<button type="button" class="small" data-po="scarta">' + ic("trash") + " Scarta</button>") +
    '<button type="button" class="small icon" data-po="menu" title="Altro" aria-label="Altro">' + ic("more") + "</button></div></div>";
}
function filtra(l) { var q = PS.q.toLowerCase(); return !q ? l : l.filter(function (m) { return [m.oggetto, m.anteprima, chi(m.da), (m.a || []).map(chi).join(" ")].join(" ").toLowerCase().indexOf(q) >= 0; }); }
function disegna() {
  if (!poD) return;
  var nC = daColl().length, T = { cons: "Consigliate", entrata: "Altre in entrata", uscita: "Altre in uscita", escl: "Non tracciati" };
  var h = '<div class="seg ds-tab" role="tablist">' + Object.keys(T).map(function (k) { return '<button type="button" role="tab" data-po-tab="' + k + '" class="' + (PS.tab === k ? "on" : "") + '" aria-selected="' + (PS.tab === k) + '">' + esc(T[k]) + (k === "cons" ? ' <span class="n">' + nC + "</span>" : "") + "</button>"; }).join("") + "</div>";
  if (ERR) h += '<p class="hint" role="status">' + esc(ERR) + "</p>";
  if (PS.tab !== "escl") h += '<div class="reg-f"><label class="grow">Cerca<input type="search" data-po="q" value="' + esc(PS.q) + '" placeholder="oggetto, mittente, testo…"></label>' +
    (PS.tab === "cons" ? '<button type="button" class="small" data-po="rileggi">' + ic("undo") + " Rileggi la posta</button>" : '<button type="button" class="small" data-po="ricarica">' + ic("undo") + " Aggiorna</button>") + "</div>";
  if (PS.tab === "cons") {
    var l = filtra(PS.deal ? perDeal(PS.deal) : daColl()), d0 = PS.deal ? dealDi(PS.deal) : null;
    h += '<p class="hint">' + (d0 ? "Mail proposte per «" + esc(d0.titolo) + "». " + '<button type="button" class="link" data-po="tutte">Mostra tutte</button>' :
      "Mail che toccano un deal per oggetto, email di un contatto o dominio dell'azienda, e quelle scollegate a mano. Quelle della stessa conversazione o con lo stesso oggetto e interlocutore si collegano da sole.") + "</p>";
    h += l.map(function (m) { return riga(m, "cons"); }).join("") || '<p class="hint po-vuoto">Nessuna mail da collegare.</p>';
  } else if (PS.tab === "entrata" || PS.tab === "uscita") {
    var a = ALT[PS.tab];
    h += '<p class="hint">Le ultime 50 mail ' + (PS.tab === "entrata" ? "ricevute" : "inviate") + " che il CRM non conosce, lette adesso da Outlook (non si salvano nel CRM finché non le colleghi o le scarti).</p>";
    h += a === "carico" || !a ? '<p class="hint po-vuoto">Leggo da Outlook…</p>' : a.errore ? '<p class="hint po-vuoto">Non riuscito: ' + esc(a.errore) + "</p>" :
      (filtra(a).map(function (m) { return riga(m, "altra"); }).join("") || '<p class="hint po-vuoto">Niente da mostrare.</p>');
  } else {
    h += '<p class="hint">Le mail di questi indirizzi e domini non entrano più nel CRM (da quando li hai aggiunti: quelle già collegate restano dove sono). Si aggiungono dal menu «Altro» di una mail.</p>' +
      '<div class="reg-w"><table class="reg-t"><thead><tr><th>Indirizzo o dominio</th><th>Tipo</th><th>Dal</th><th>Di</th><th></th></tr></thead><tbody>' +
      (ESCL.map(function (x) { return "<tr><td>" + esc(x.valore) + "</td><td>" + (x.tipo === "dominio" ? "dominio" : "indirizzo") + "</td><td>" + esc(dataIt(x.quando)) + "</td><td>" + esc(x.persona || "") + "</td><td>" +
        '<button type="button" class="small" data-po-riammetti="' + esc(x.id) + '">' + ic("undo") + " Ripristina</button></td></tr>"; }).join("") || '<tr><td colspan="5" class="hint">Nessun indirizzo.</td></tr>') + "</tbody></table></div>";
  }
  document.getElementById("poB").innerHTML = h;
}
function trova(el) {   // la mail di una riga: da «Da collegare»/cestino (con id) o dalle «Altre» (solo intestazione)
  var r = el.closest("[data-po-ms]"); if (!r) return null; var id = r.dataset.poId, ms = r.dataset.poMs;
  var m = id ? L.filter(function (x) { return String(x.id) === id; })[0] : null;
  if (!m) ["entrata", "uscita"].forEach(function (k) { if (!m && Array.isArray(ALT[k])) m = ALT[k].filter(function (x) { return x.ms === ms; })[0]; });
  return { m: m, r: r, dealSel: (r.querySelector("[data-po-deal]") || {}).value || "" };
}
function salvata(ms) {   // una mail delle «Altre» entra nel CRM («Da collegare»; o collegata da sola, se tocca un deal); restituisce la riga
  return DB.funzione("ms-collega", { azione: "prendi", schema: DB.schema, ms: ms }).then(function (r) {
    ["entrata", "uscita"].forEach(function (k) { if (Array.isArray(ALT[k])) ALT[k] = ALT[k].filter(function (x) { return x.ms !== ms; }); });
    if (r && r.collegate) { avviso("La mail si è collegata da sola al suo deal: ricarica la pagina per vederla", 9000); return leggi().then(function () { return null; }); }
    return leggi().then(function () { return L.filter(function (x) { return x.ms === ms; })[0] || null; });
  });
}
function collega(m, k) {
  var d = dealDi(k); if (!d) { avviso("Scegli il deal"); return; }
  if (!window.CRM_AZ || !CRM_AZ.daPosta) return;
  var a = CRM_AZ.daPosta(m, k); if (!a) return;
  L = L.filter(function (x) { return x !== m; }); aggiorna();
  avviso("Mail collegata a «" + d.titolo + "»");
}
function clic(e) {
  var t = e.target.closest("[data-po-tab]"); if (t) { PS.tab = t.dataset.poTab; PS.q = ""; apri(PS.tab); return; }
  var ri = e.target.closest("[data-po-riammetti]"); if (ri) { DB.rpc("crm_posta_riammetti", { p_id: +ri.dataset.poRiammetti }).then(function (l) { ESCL = l || []; disegna(); avviso("Indirizzo di nuovo tracciato"); }, function (er) { avviso("Non riuscito: " + er.message); }); return; }
  var b = e.target.closest("[data-po]"); if (!b || b.tagName === "INPUT") return; var act = b.dataset.po;
  if (act === "tutte") { PS.deal = ""; disegna(); return; }
  if (act === "rileggi") { b.disabled = true; giro(true).then(function () { avviso("Posta riletta"); }); return; }
  if (act === "ricarica") { altre(PS.tab); return; }
  var x = trova(b); if (!x || !x.m) return; var m = x.m;
  if (act === "menu") {
    var em = (m.dir === "uscita" ? ((m.a || [])[0] || {}).email : (m.da || {}).email) || "", dom = em.split("@")[1] || "";
    var r = b.getBoundingClientRect();
    openMenu({ preventDefault: function () {}, clientX: r.left - 160, clientY: r.bottom + 2 }, "Altro", [
      em ? { icon: "x", label: "Non tracciare più " + em, run: function () { escludi(em, "indirizzo"); } } : null,
      dom ? { icon: "x", label: "Non tracciare più il dominio " + dom, run: function () { escludi(dom, "dominio"); } } : null].filter(Boolean));
    return;
  }
  var dopo = function (riga) { if (!riga) return; if (act === "collega") collega(riga, x.dealSel);
    else if (act === "scarta" || act === "ripristina") DB.rpc("crm_posta_stato", { p_id: riga.id, p_stato: act === "scarta" ? "scartata" : "da_collegare" }).then(function (l) { L = l || []; aggiorna(); avviso(act === "scarta" ? "Mail scartata: è nel cestino del CRM (in Outlook resta dov'è)" : "Mail di nuovo da collegare"); }, function (er) { avviso("Non riuscito: " + er.message); }); };
  if (act === "collega" && !x.dealSel) { avviso("Scegli il deal"); return; }
  b.disabled = true;
  if (m.id) dopo(m); else salvata(m.ms).then(dopo, function (er) { b.disabled = false; avviso("Non riuscito: " + ((er && er.message) || er)); });
}
function escludi(v, tipo) {
  DB.rpc("crm_posta_escludi", { p_valore: v, p_tipo: tipo }).then(function (l) {
    ESCL = l || []; var vl = v.toLowerCase(), dentro = function (y) { var a = [((y.da || {}).email || "")].concat((y.a || []).map(function (z) { return z.email; })).map(function (z) { return String(z).toLowerCase(); }); return a.some(function (z) { return z === vl || z.split("@")[1] === vl; }); };
    ["entrata", "uscita"].forEach(function (k) { if (Array.isArray(ALT[k])) ALT[k] = ALT[k].filter(function (y) { return !dentro(y); }); });
    avviso((tipo === "dominio" ? "Dominio " : "Indirizzo ") + v + " non più tracciato (Posta da collegare › Non tracciati per ripristinarlo)"); return leggi();
  }, function (er) { avviso("Non riuscito: " + er.message); });
}

/* ---- cestino (utenti.js): sezione «Mail scartate» ---- */
function cestino(el) {
  if (!el) return; var l = scartate();
  el.innerHTML = !ATTIVA ? "" : '<h4>Mail scartate <span class="hint">(' + l.length + ")</span></h4>" + (l.length ? '<p class="hint">Mail di Outlook scartate da «Posta da collegare»: in Outlook restano dove sono. Ripristina = di nuovo da collegare; oppure collegala a un deal.</p><div id="poCes">' + l.map(function (m) { return riga(m, "scartata"); }).join("") + "</div>" : '<p class="hint">Nessuna.</p>');
  var c = el.querySelector("#poCes"); if (c && !c._po) { c._po = true; c.id = "poB2"; c.addEventListener("click", clic); }
}

window.CRM_POSTA = { leggi: leggi, giro: giro, apri: apri, voce: voce, voceImp: voceImp, cestino: cestino, lista: function () { return L.slice(); } };

/* avvio: solo con Outlook collegato (la funzione risponde «collegato: false» altrimenti) */
setTimeout(function () {
  DB.rpc("crm_outlook_stato").then(function (s) { if (!s || !s.collegato) return; return giro(false); }).catch(function () {});
}, 1500);
setInterval(function () { if (ATTIVA && !document.hidden) giro(false); }, 30 * 60e3);
})();
