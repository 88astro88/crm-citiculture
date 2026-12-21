/* CRM Citiculture — DA SISTEMARE (29/11/2026, richiesta di Paolo): l'area dei superamministratori per i dati incompleti, soprattutto dopo
   un'importazione: deal senza pipeline, deal senza responsabile, azioni senza data. Per gli altri utenti questi elementi non si vedono
   (salvo il permesso «Non assegnati») finché non vengono sistemati. Operazioni anche su molti elementi insieme, sempre con «Annulla».
   Si apre da Impostazioni › Da sistemare. Regole: MODELLO_E_REGOLE.md §11.12. */
(function () {
"use strict";
var API = window.CRM_API, AZ = window.CRM_AZ, UT = window.CRM_UT; if (!API || !AZ || !UT) return;
function $(s, r) { return (r || document).querySelector(s); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function it(q) { if (!q) return "—"; var g = String(q).slice(0, 10).split("-"); return g.length === 3 ? g[2] + "/" + g[1] + "/" + g[0] : q; }
var dlg = $("#dsD"), DS = { tab: "pip", q: "", sel: {} };
var TABS = { pip: "Deal senza pipeline", resp: "Deal senza responsabile", data: "Azioni senza data" };

function attivi() { return UT.utenti().filter(function (u) { return u.attivo; }); }
function senzaResp(d) { var u = d.resp ? UT.perNome(d.resp) : null; return !u || !u.attivo; }   // nessun responsabile, o non è un utente attivo
function gruppi() {
  var ds = API.tuttiDeals();
  return { pip: ds.filter(function (d) { return UT.nonAssegnato(d); }), resp: ds.filter(senzaResp), data: AZ.senzaData() };
}
function conta() { var g = gruppi(); return g.pip.length + g.resp.length + g.data.length; }
function testoD(d) { return (d.titolo + " " + (d.az || []).join(" ") + " " + (d.ct || []).join(" ") + " " + (d.resp || "") + " " + (d.origine || "")).toLowerCase(); }
function dealDi(id) { return API.tuttiDeals().filter(function (d) { return d.id === id; })[0]; }

function apri() { if (!(UT.puoDaSistemare ? UT.puoDaSistemare() : UT.isSuper())) return;   /* 30/11 notte: permesso «Da sistemare» */ DS.sel = {}; disegna(); if (!dlg.open) { dlg.classList.add("center"); openDialog(dlg); } }
function righe() {
  var g = gruppi(), q = DS.q.toLowerCase(), l = g[DS.tab];
  if (q) l = l.filter(function (x) { return DS.tab === "data" ? ((x.testo || "") + " " + ((dealDi(x.deal) || {}).titolo || "")).toLowerCase().indexOf(q) >= 0 : testoD(x).indexOf(q) >= 0; });
  return { g: g, l: l };
}
function opt(v, t, s) { return '<option value="' + esc(v) + '"' + (v === s ? " selected" : "") + ">" + esc(t) + "</option>"; }
function disegna() {
  var r = righe(), l = r.l, sel = Object.keys(DS.sel).filter(function (k) { return DS.sel[k]; }), tutti = l.length && l.every(function (x) { return DS.sel[x.id]; });
  var h = '<div class="seg ds-tab" role="tablist">' + Object.keys(TABS).map(function (k) { return '<button type="button" role="tab" data-ds-tab="' + k + '" class="' + (DS.tab === k ? "on" : "") + '" aria-selected="' + (DS.tab === k) + '">' + esc(TABS[k]) + ' <span class="n">' + r.g[k].length + "</span></button>"; }).join("") + "</div>";
  h += '<p class="hint">' + (DS.tab === "pip" ? "Deal importati o rimasti senza pipeline: li vedono solo i superamministratori e chi ha il permesso «Non assegnati». Collocali in una pipeline e in uno stato."
    : DS.tab === "resp" ? "Deal senza responsabile (o con un responsabile che non è un utente attivo): li vedono solo i superamministratori e chi ha il permesso «Non assegnati». Assegna un responsabile."
    : "Azioni senza data, o con la DATA PRESUNTA (la data di creazione del deal). Dai una data vera, oppure conferma quella presunta.") + "</p>";
  h += '<div class="reg-f"><label class="grow">Cerca<input type="search" data-ds="q" value="' + esc(DS.q) + '" placeholder="deal, azienda, contatto, origine…"></label></div>';
  var pips = API.pipeline().filter(function (p) { return p !== "Non assegnati"; }), p0 = DS.pipSel || pips[0] || "", stati = p0 ? API.stati(p0) : [];
  h += '<div class="ds-bar"><span class="ds-n">' + sel.length + (sel.length === 1 ? " selezionato" : " selezionati") + "</span>";
  if (DS.tab === "pip" || DS.tab === "resp") {
    h += '<label>Pipeline<select data-ds="pip">' + pips.map(function (p) { return opt(p, p, p0); }).join("") + '</select></label><label>Stato<select data-ds="stato">' + stati.map(function (s, i) { return opt(s, s, DS.statoSel && stati.indexOf(DS.statoSel) >= 0 ? DS.statoSel : stati[0]); }).join("") + "</select></label>" +
      '<button type="button" class="small" data-ds-act="colloca"' + (sel.length ? "" : " disabled") + ">Colloca</button>" +
      '<span class="ds-sep"></span><label>Responsabile<select data-ds="resp">' + attivi().map(function (u) { return opt(u.nome, u.sigla + " · " + u.nome, DS.respSel || attivi()[0].nome); }).join("") + "</select></label>" +
      '<button type="button" class="small" data-ds-act="resp"' + (sel.length ? "" : " disabled") + ">Assegna</button>" +
      '<span class="spacer"></span><button type="button" class="small danger" data-ds-act="elimina"' + (sel.length ? "" : " disabled") + ">Elimina…</button>";
  } else {
    h += '<label>Data<input type="date" data-ds="data" value="' + esc(DS.dataSel || "") + '"></label><label>Ora<input type="time" data-ds="ora" value="' + esc(DS.oraSel || "09:00") + '"></label>' +
      '<button type="button" class="small" data-ds-act="data"' + (sel.length && DS.dataSel ? "" : " disabled") + ">Dai questa data</button>" +
      '<button type="button" class="small" data-ds-act="presunta"' + (sel.length ? "" : " disabled") + ">Conferma la data presunta</button>";
  }
  h += "</div>";
  var cb = '<input type="checkbox" data-ds-tutti aria-label="Seleziona tutti quelli in elenco"' + (tutti ? " checked" : "") + ">";
  if (DS.tab === "data") {
    h += '<div class="reg-w"><table class="reg-t ds-t"><thead><tr><th>' + cb + "</th><th>Azione</th><th>Deal</th><th>Data</th><th>Stato</th></tr></thead><tbody>" +
      (l.slice(0, 500).map(function (a) { var d = dealDi(a.deal); return '<tr><td><input type="checkbox" data-ds-id="' + esc(a.id) + '"' + (DS.sel[a.id] ? " checked" : "") + "></td><td>" + esc((a.testo || "").slice(0, 90) || "—") + '</td><td><button type="button" class="link" data-ds-deal="' + esc(a.deal) + '">' + esc(d ? d.titolo : a.deal) + "</button></td><td>" + (a.quando ? esc(it(a.quando)) + (a.datAuto ? ' <span class="hint">presunta</span>' : "") : "—") + "</td><td>" + (a.esec === "fatta" ? "COMPLETATA" : "DA FARE") + "</td></tr>"; }).join("") || '<tr><td colspan="5" class="hint">Niente da sistemare.</td></tr>') + "</tbody></table></div>";
  } else {
    h += '<div class="reg-w"><table class="reg-t ds-t"><thead><tr><th>' + cb + "</th><th>Deal</th><th>Azienda</th><th>Responsabile</th><th>Pipeline e stato</th><th>Origine</th><th>Creato</th></tr></thead><tbody>" +
      (l.slice(0, 500).map(function (d) { var p = d.pl[0] || "—"; return '<tr><td><input type="checkbox" data-ds-id="' + esc(d.id) + '"' + (DS.sel[d.id] ? " checked" : "") + '></td><td><button type="button" class="link" data-ds-deal="' + esc(d.id) + '">' + esc(d.titolo) + "</button></td><td>" + esc((d.az || []).join(", ") || "—") + "</td><td>" + esc(d.resp || "—") + "</td><td>" + esc(p) + (d.pl[0] ? " · " + esc(API.stato(d, p)) : "") + "</td><td>" + esc(d.origine || "—") + "</td><td>" + esc(it(d.creato)) + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="hint">Niente da sistemare.</td></tr>') + "</tbody></table></div>";
  }
  if (l.length > 500) h += '<p class="hint">Mostrati i primi 500 di ' + l.length + ": restringi con «Cerca». «Seleziona tutti» prende anche quelli non mostrati.</p>";
  $("#dsB").innerHTML = h;
  segno();
}
function scelti() { return Object.keys(DS.sel).filter(function (k) { return DS.sel[k]; }); }
function fatto(n, cosa, undo) { DS.sel = {}; disegna(); if (undo) toast(n + (n === 1 ? " elemento " : " elementi ") + cosa, function () { undo(); disegna(); }); }
function agisci(act) {
  var ids = scelti(); if (!ids.length) return; var n = ids.length;
  if (act === "colloca") { var p = $("#dsB [data-ds=pip]").value, s = $("#dsB [data-ds=stato]").value; fatto(n, "collocati in «" + p + " · " + s + "»", API.colloca(ids, p, s)); }
  else if (act === "resp") { var r = $("#dsB [data-ds=resp]").value; fatto(n, "assegnati a " + r, API.assegnaResp(ids, r)); }
  else if (act === "elimina") {
    API.motivo({ intro: n + (n === 1 ? " deal da eliminare" : " deal da eliminare"), ok: "Sì, elimina", html: '<div class="av-r fail"><strong>Stai eliminando ' + n + (n === 1 ? " deal" : " deal") + ".</strong><p>Finiscono nel cestino, con il motivo: da lì si possono ripristinare.</p></div>" },
      function (m) { fatto(n, "eliminati", API.eliminaMolti(ids, m)); }, function () {});
  }
  else if (act === "data") {
    var g = $("#dsB [data-ds=data]").value, o = $("#dsB [data-ds=ora]").value || "09:00"; if (!g) return; var u = AZ.datiMolte(ids, g + " " + o);
    if (!u.saltate) { fatto(n, "con la data " + it(g), u); return; }
    /* 30/11 (AU): data futura, nella selezione anche azioni già COMPLETATE: restano come sono, e il messaggio spiega perché */
    var perche = u.saltate + (u.saltate === 1 ? " azione già COMPLETATA non è stata spostata" : " azioni già COMPLETATE non sono state spostate") +
      ": una cosa già fatta non può avere una data futura. Dalle una data di oggi o passata.";
    DS.sel = {}; disegna();
    toast((u.cambiate ? u.cambiate + (u.cambiate === 1 ? " azione DA FARE spostata" : " azioni DA FARE spostate") + " al " + it(g) + ". " : "") + perche, u.cambiate ? function () { u(); disegna(); } : null, 12000);
  }
  else if (act === "presunta") fatto(n, "con la data presunta confermata", AZ.datiMolte(ids, ""));
}
if (dlg) {
  $("#dsB").addEventListener("click", function (e) {
    var t = e.target.closest("[data-ds-tab]"); if (t) { DS.tab = t.dataset.dsTab; DS.sel = {}; DS.q = ""; disegna(); return; }
    var d = e.target.closest("[data-ds-deal]"); if (d) { API.schedaDeal(d.dataset.dsDeal); return; }
    var a = e.target.closest("[data-ds-act]"); if (a && !a.disabled) agisci(a.dataset.dsAct);
  });
  $("#dsB").addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches("[data-ds-id]")) { DS.sel[t.dataset.dsId] = t.checked; disegna(); return; }
    if (t.matches("[data-ds-tutti]")) { righe().l.forEach(function (x) { DS.sel[x.id] = t.checked; }); disegna(); return; }
    if (t.dataset.ds === "pip") { DS.pipSel = t.value; DS.statoSel = ""; disegna(); }
    else if (t.dataset.ds === "stato") DS.statoSel = t.value;
    else if (t.dataset.ds === "resp") DS.respSel = t.value;
    else if (t.dataset.ds === "data") { DS.dataSel = t.value; disegna(); }
    else if (t.dataset.ds === "ora") DS.oraSel = t.value;
  });
  $("#dsB").addEventListener("input", function (e) { if (e.target.dataset.ds !== "q") return; DS.q = e.target.value; disegna(); var n = $("#dsB [data-ds=q]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
  $("#dsX").innerHTML = icon("x"); $("#dsX").addEventListener("click", function () { dlg.close(); }); makeDraggable(dlg); dlg.tryClose = function () { dlg.close(); };
}
/* ---- 11/12 (Paolo): «Deal incompleti». Solo consultazione: deal senza azienda, senza contatto, senza pipeline, senza responsabile.
   Gli amministratori vedono tutti i deal; gli altri i propri (responsabile, team o creati da loro). Un clic sul titolo apre il deal. */
var DI = { tab: "az", q: "" }, diD = null;
var TABI = { az: "Senza azienda", ct: "Senza contatto", pip: "Senza pipeline", resp: "Senza responsabile", dom: "Azienda senza dominio" };
/* 21/12 (Paolo, voce 76 punto 6): il dominio dell'azienda serve per agganciare la posta di Outlook ai deal. Un deal con azienda ma senza nessun
   dominio utile (scritto nella scheda dell'azienda, sito, email dell'azienda o dei contatti del deal; i domini generici come gmail.com o le PEC non contano)
   finisce in «Azienda senza dominio». */
var GEN_DOM = /^(gmail|googlemail|libero|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|virgilio|tiscali|alice|tin|fastwebnet|aruba|email|inwind|iol|gmx|protonmail|proton|mail|aol|web|orange|free|wanadoo)\.[a-z.]+$|(^|\.)(pec|legalmail|cert)\./;
function domOk(x) { var d = String(x || "").trim().toLowerCase().split("@").pop().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[\/?#:]/)[0]; return !!d && d.indexOf(".") > 0 && !GEN_DOM.test(d); }
function haDominio(d) {
  var A = window.CRM_ANAG && CRM_ANAG.stato ? CRM_ANAG.stato() : null, c = []; if (!A) return true;
  (d.az || []).forEach(function (k) { var r = A.az[k]; if (!r) return; c = c.concat(String(r.domini || "").split(/[\s,;]+/), [r.sito], (r.rec || []).filter(function (y) { return /^(email|email_gen|sito)$/.test(y.t); }).map(function (y) { return y.v; })); });
  (d.ct || []).forEach(function (k) { var r = A.ct[k]; if (!r) return; c = c.concat((r.rec || []).filter(function (y) { return /^(email|email_gen)$/.test(y.t); }).map(function (y) { return y.v; })); });
  return c.some(domOk);
}
function diAdmin() { return UT.isAdmin ? UT.isAdmin() : UT.isSuper(); }
function diMio(d) { var u = UT.io && UT.io(); if (!u) return false; return d.resp === u.nome || (d.collab || []).indexOf(u.nome) >= 0 || (d.creato_da && d.creato_da === u.id); }
function diBase() { return diAdmin() ? API.tuttiDeals() : API.deals().filter(diMio); }
function diGruppi() {
  var ds = diBase(), vuoto = function (l) { return !(l || []).filter(Boolean).length; };
  return { az: ds.filter(function (d) { return vuoto(d.az); }), ct: ds.filter(function (d) { return vuoto(d.ct); }), pip: ds.filter(function (d) { return UT.nonAssegnato(d); }), resp: ds.filter(senzaResp), dom: ds.filter(function (d) { return !vuoto(d.az) && !haDominio(d); }) };
}
function diConta() { var g = diGruppi(), u = {}; Object.keys(g).forEach(function (k) { g[k].forEach(function (d) { u[d.id] = 1; }); }); return Object.keys(u).length; }
function diApri() {
  if (!diD) {
    diD = document.createElement("dialog"); diD.id = "diD"; diD.setAttribute("aria-label", "Deal incompleti");
    diD.innerHTML = '<div class="dlg-head"><h3>Deal incompleti</h3><button class="icon" id="diX" aria-label="Chiudi"></button></div><div id="diB" class="dlg-body"></div>';
    document.body.appendChild(diD); $("#diX").innerHTML = icon("x"); $("#diX").addEventListener("click", function () { diD.close(); }); makeDraggable(diD); diD.tryClose = function () { diD.close(); };
    $("#diB").addEventListener("click", function (e) {
      var t = e.target.closest("[data-di-tab]"); if (t) { DI.tab = t.dataset.diTab; DI.q = ""; diDisegna(); return; }
      var d = e.target.closest("[data-di-deal]"); if (d) { API.schedaDeal(d.dataset.diDeal); return; }
      var a = e.target.closest("[data-di-ds]"); if (a) { diD.close(); apri(); }
    });
    $("#diB").addEventListener("input", function (e) { if (e.target.dataset.di !== "q") return; DI.q = e.target.value; diDisegna(); var n = $("#diB [data-di=q]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
  }
  diDisegna(); if (!diD.open) { diD.classList.add("center"); openDialog(diD); }
}
function diDisegna() {
  if (!diD) return;
  var g = diGruppi(), q = DI.q.toLowerCase(), l = g[DI.tab].filter(function (d) { return !q || testoD(d).indexOf(q) >= 0; });
  var h = '<div class="seg ds-tab" role="tablist">' + Object.keys(TABI).map(function (k) { return '<button type="button" role="tab" data-di-tab="' + k + '" class="' + (DI.tab === k ? "on" : "") + '" aria-selected="' + (DI.tab === k) + '">' + esc(TABI[k]) + ' <span class="n">' + g[k].length + "</span></button>"; }).join("") + "</div>";
  h += '<p class="hint">' + (diAdmin() ? "Tutti i deal del CRM." : "I tuoi deal: quelli di cui sei responsabile, nel team, o creati da te.") + " Clic sul titolo per aprire il deal e completarlo." + (DI.tab === "dom" ? " Il dominio (per esempio azienda.it) si scrive nella scheda dell'azienda, in «Domini email»: serve per agganciare la posta di Outlook ai deal." : "") +
    ((DI.tab === "pip" || DI.tab === "resp") && (UT.puoDaSistemare ? UT.puoDaSistemare() : UT.isSuper()) ? ' Per sistemarne molti insieme: <button type="button" class="link" data-di-ds>Da sistemare</button>.' : "") + "</p>";
  h += '<div class="reg-f"><label class="grow">Cerca<input type="search" data-di="q" value="' + esc(DI.q) + '" placeholder="deal, azienda, contatto, responsabile…"></label></div>';
  h += '<div class="reg-w"><table class="reg-t ds-t"><thead><tr><th>Deal</th><th>Azienda</th><th>Contatti</th><th>Responsabile</th><th>Pipeline e stato</th><th>Creato</th></tr></thead><tbody>' +
    (l.slice(0, 500).map(function (d) { var p = d.pl[0]; return '<tr><td><button type="button" class="link" data-di-deal="' + esc(d.id) + '">' + esc(d.titolo) + "</button></td><td>" + esc((d.az || []).join(", ") || "—") + "</td><td>" + esc((d.ct || []).join(", ") || "—") + "</td><td>" + esc(d.resp || "—") + "</td><td>" + esc(p ? p + " · " + (API.stato(d, p) || "") : "—") + "</td><td>" + esc(it(d.creato)) + "</td></tr>"; }).join("") || '<tr><td colspan="6" class="hint">Nessun deal.</td></tr>') + "</tbody></table></div>";
  if (l.length > 500) h += '<p class="hint">Mostrati i primi 500 di ' + l.length + ": restringi con «Cerca».</p>";
  $("#diB").innerHTML = h;
}
document.addEventListener("crm-stato", function () { if (diD && diD.open) diDisegna(); });
/* il numero di elementi da sistemare sulla rotellina delle Impostazioni (solo per i superamministratori) */
function segno() { var b = $("#rImpost"); if (!b) return; var n = (UT.puoDaSistemare ? UT.puoDaSistemare() : UT.isSuper()) ? conta() : 0; if (n) b.setAttribute("data-nf", n > 999 ? "999+" : n); else b.removeAttribute("data-nf"); }
document.addEventListener("crm-stato", function () { segno(); if (dlg && dlg.open) disegna(); });
segno();
window.CRM_DS = { apri: apri, conta: conta, gruppi: gruppi, apriIncompleti: diApri, contaIncompleti: diConta, incompleti: diGruppi };
})();
