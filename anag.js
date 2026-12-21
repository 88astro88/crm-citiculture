/* CRM Citiculture — aree Contatti e Aziende (v1, 23/11/2026).
   Stesso schema del resto dell'app: dati fissi (ricavati dai deal) + modifiche salvate in localStorage ("crm_anag").
   Un solo file, nessuna dipendenza da crm.js se non per window.CRM_API (deal, stati, utenti, pipeline). */
(function () {
"use strict";
var API = window.CRM_API; if (!API) return;
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var it = function (d) { if (!d) return ""; var p = d.slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : d; };
var SEP = "\u0001", KEY = "crm_anag";
Object.assign(ICONS, {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>'
});

/* ---- dati: ricavati dai deal (nomi) + modifiche salvate ---- */
var ST; try { ST = JSON.parse(localStorage.getItem(KEY)); } catch (e) { ST = null; }
if (!ST || typeof ST !== "object") ST = {};
ST.az = ST.az || {}; ST.ct = ST.ct || {}; ST.canc = ST.canc || { az: [], ct: [] }; ST.leg = ST.leg || {}; ST.seq = ST.seq || 0;
function salva() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

var TIPI_AZ = ["Cliente", "Prospect", "Fornitore", "Partner", "Istituzione"], DIM = ["Micro", "Piccola", "Media", "Grande"];
var REC_T = [["email", "Email"], ["email_gen", "Email generica"], ["cell", "Cellulare"], ["tel", "Telefono fisso"], ["centr", "Centralino"], ["sito", "Sito web"], ["linkedin", "LinkedIn profilo"], ["sales", "LinkedIn Sales Navigator"], ["cerca", "LinkedIn: link di ricerca"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["x", "X"], ["altro", "Altro"]];
var PROG_S = ["candidata", "lavorata", "scartata", "esclusa"], GRADI = ["", "1°", "2°", "3°"], RICH = [["", "—"], ["da_inviare", "Da inviare"], ["attesa", "In attesa"], ["accettata", "Accettata"], ["rifiutata", "Rifiutata"]];
var CONS = ["Privacy", "Marketing", "Newsletter", "Terzi"];
var VAL = [["pert", "Pertinenza", "quanto è in linea con ciò che facciamo e con chi cerchiamo"], ["pot", "Potenziale", "quanto può valere se va a buon fine"], ["racc", "Raggiungibilità", "quanto è facile arrivarci e ottenere una risposta"]];

function splitNome(k) { var p = String(k).trim().split(/\s+/); if (p.length < 2) return [p[0] || "", ""]; var c = p.pop(); return [p.join(" "), c]; }
function vuotaAz(k) { return { k: k, nome: k, domini: "", tipo: "", settore: "", dimensione: "", fatturato: "", sito: "", citta: "", prov: "", cap: "", indirizzo: "", paese: "", origine: "", resp: "", desc: "", note: "", etich: "", lotto: "", aff: "", fonte: "", pert: 0, pot: 0, racc: 0, rec: [], prog: [] }; }
function vuotaCt(k) { var p = splitNome(k); return { k: k, nome: p[0], cognome: p[1], saluto: "", nascita: "", lingue: "", origine: "", resp: "", desc: "", note: "", etich: "", prio: "", aff: "", fonte: "", cerca: false, nonRe: false, nonReM: "", pert: 0, pot: 0, racc: 0, rec: [], rap: [], cons: {} }; }
function nomeDi(t, r) { return t === "az" ? (r.nome || "") : ((r.nome || "") + " " + (r.cognome || "")).trim(); }

function sync() {
  var cnt = { az: {}, ct: {} }, nuovo = false;
  tuttiD().forEach(function (d) { ["az", "ct"].forEach(function (t) { (d[t] || []).forEach(function (k) {
    if (!k) return; var c = cnt[t][k] || (cnt[t][k] = {}); if (d.origine) c[d.origine] = (c[d.origine] || 0) + 1; }); }); });
  ["az", "ct"].forEach(function (t) { Object.keys(cnt[t]).forEach(function (k) {
    if (ST[t][k] || ST.canc[t].indexOf(k) >= 0) return;
    var r = t === "az" ? vuotaAz(k) : vuotaCt(k), o = cnt[t][k], best = "", n = 0; for (var x in o) if (o[x] > n) { n = o[x]; best = x; }
    r.origine = best; ST[t][k] = r; nuovo = true; }); });
  Object.keys(ST.az).forEach(function (k) { var r = ST.az[k], v = r.tipo; if (v) { var n = v === "ente" ? "Istituzione" : v.charAt(0).toUpperCase() + v.slice(1); if (n !== v) { r.tipo = n; nuovo = true; } } if (r.dimensione && r.dimensione.charAt(0) !== r.dimensione.charAt(0).toUpperCase()) { r.dimensione = r.dimensione.charAt(0).toUpperCase() + r.dimensione.slice(1); nuovo = true; } });
  if (nuovo) salva();
}
function tuttiD() { return API.tuttiDeals ? API.tuttiDeals() : API.deals(); }   // 29/11: Contatti e Aziende li vede ognuno tutti, anche quelli dei deal che non vede
var IX;   // indice: deal per nome e legami azienda↔contatto (regola: un deal con una sola azienda lega a lei tutti i suoi contatti)
function indice() {
  sync(); IX = { az: {}, ct: {}, leg: [], byA: {}, byC: {}, altri: { az: {}, ct: {} } };
  var vis = {}, miei = {}; API.deals().forEach(function (d) { miei[d.id] = 1; });
  tuttiD().forEach(function (d) {
    if (miei[d.id]) {
      (d.az || []).forEach(function (k) { (IX.az[k] = IX.az[k] || []).push(d); });
      (d.ct || []).forEach(function (k) { (IX.ct[k] = IX.ct[k] || []).push(d); });
    } else {   // deal che l'utente non vede: conta solo quanti sono
      (d.az || []).forEach(function (k) { IX.altri.az[k] = (IX.altri.az[k] || 0) + 1; });
      (d.ct || []).forEach(function (k) { IX.altri.ct[k] = (IX.altri.ct[k] || 0) + 1; });
    }
    if ((d.az || []).length === 1) (d.ct || []).forEach(function (c) { vis[d.az[0] + SEP + c] = 1; });
  });
  /* 30/11: con Supabase i deal che l'utente non vede non arrivano alla pagina; il loro numero lo dà il database (crm_deal_altri, db.js) */
  if (window.CRM_DB && CRM_DB.altri) ["az", "ct"].forEach(function (t) { var o = CRM_DB.altri[t] || {}; Object.keys(o).forEach(function (k) { IX.altri[t][k] = (IX.altri[t][k] || 0) + o[k]; }); });
  Object.keys(ST.leg).forEach(function (lk) { if (ST.leg[lk].man) vis[lk] = 1; });
  Object.keys(vis).forEach(function (lk) {
    var p = lk.split(SEP), o = ST.leg[lk] || {}; if (o.rim || !ST.az[p[0]] || !ST.ct[p[1]]) return;
    var l = { lk: lk, a: p[0], c: p[1], ruolo: o.ruolo || "", princ: !!o.princ, att: o.att !== false, dal: o.dal || "", al: o.al || "" };
    IX.leg.push(l); (IX.byA[l.a] = IX.byA[l.a] || []).push(l); (IX.byC[l.c] = IX.byC[l.c] || []).push(l);
  });
}
function setLeg(lk, props) { ST.leg[lk] = Object.assign(ST.leg[lk] || {}, props); salva(); }
function ultimo(dl) { return dl.reduce(function (m, d) { return (d.agg || "") > m ? d.agg : m; }, ""); }
function aperto(d) { return API.esito(d) === "aperto"; }
function tot(r) { return r.pert && r.pot && r.racc ? r.pert * r.pot * r.racc : 0; }   // prodotto dei tre voti: da 1 a 125

/* ---- stato dell'interfaccia ---- */
var A = { sez: null, q: "", ord: { az: "nome", ct: "nome" }, dir: { az: 1, ct: 1 }, gr: { az: "", ct: "" }, chiusi: {}, aperto: null, aTipo: null, f: { az: nf(), ct: nf() } };
function nf() { return { resp: "", orig: "", pert: "", pot: "", racc: "", chk: [] }; }
var NOMI = { az: { p: "aziende", s: "azienda", n: "Nuova azienda", Pl: "Aziende" }, ct: { p: "contatti", s: "contatto", n: "Nuovo contatto", Pl: "Contatti" } };
var CHK = {
  az: [["senzact", "Senza contatti"], ["senzadeal", "Senza deal"], ["conaperti", "Con deal aperti"], ["nonval", "Non valutate"], ["senzarec", "Senza recapiti"]],
  ct: [["senzaaz", "Senza azienda"], ["senzaruolo", "Senza ruolo"], ["senzarec", "Senza recapiti"], ["senzali", "Senza LinkedIn"], ["cerca", "Profilo da cercare"], ["nonre", "Non reinviare"], ["nonval", "Non valutati"], ["senzadeal", "Senza deal"]]
};

/* ---- righe dell'elenco ---- */
function recDi(r, tipi) { return (r.rec || []).filter(function (x) { return x.v && tipi.indexOf(x.t) >= 0; }); }
function riga(t, r) {
  var k = r.k, dl = (t === "az" ? IX.az[k] : IX.ct[k]) || [], x = { t: t, r: r, k: k, nome: nomeDi(t, r), dl: dl, nap: dl.filter(aperto).length, agg: ultimo(dl), tot: tot(r) };
  if (t === "az") { var l = IX.byA[k] || []; x.leg = l; x.nct = l.length; x.sede = [r.citta, r.prov].filter(Boolean).join(" ") ; x.cts = l.map(function (y) { return nomeDi("ct", ST.ct[y.c]); }); }
  else { var l2 = (IX.byC[k] || []).slice().sort(function (a, b) { return (b.princ ? 1 : 0) - (a.princ ? 1 : 0); }); x.leg = l2; x.azs = l2.map(function (y) { return ST.az[y.a].nome; }); x.az = x.azs[0] || ""; x.ruolo = (l2.filter(function (y) { return y.ruolo; })[0] || {}).ruolo || ""; x.cognome = (r.cognome || "").toLowerCase(); }
  return x;
}
function righe(t) { indice(); return Object.keys(ST[t]).filter(function (k) { return !ST[t][k]._bozza; }).map(function (k) { return riga(t, ST[t][k]); }); }
["az", "ct"].forEach(function (t) { Object.keys(ST[t]).forEach(function (k) { if (ST[t][k]._bozza) delete ST[t][k]; }); });
function testoR(x) {
  var r = x.r, s = [x.nome, r.settore, r.citta, r.sito, r.desc, r.note, r.origine, r.etich, r.tipo, (r.rec || []).map(function (y) { return y.v; }).join(" ")];
  if (x.t === "az") s.push(x.cts.join(" ")); else s.push(x.azs.join(" "), x.ruolo);
  return s.join(" ").toLowerCase();
}
function passa(x) {
  var t = x.t, f = A.f[t], r = x.r;
  if (A.q && testoR(x).indexOf(A.q.toLowerCase()) < 0) return false;
  if (f.resp && r.resp !== f.resp) return false; if (f.orig && r.origine !== f.orig) return false;
  var bad = false; ["pert", "pot", "racc"].forEach(function (c) { var v = f[c]; if (!v) return; if (v === "nv") { if (r[c]) bad = true; } else if (!(r[c] >= +v)) bad = true; }); if (bad) return false;
  return f.chk.every(function (c) {
    switch (c) {
      case "senzact": return !x.nct; case "senzadeal": return !x.dl.length; case "conaperti": return x.nap > 0; case "nonval": return !(r.pert && r.pot && r.racc);
      case "senzarec": return !(r.rec || []).some(function (y) { return y.v; }); case "senzaaz": return !x.leg.length; case "senzaruolo": return !x.ruolo;
      case "senzali": return !recDi(r, ["linkedin"]).length; case "cerca": return !!r.cerca; case "nonre": return !!r.nonRe;
    } return true; });
}
function chipV(v) { return v ? '<span class="sc s' + v + '">' + v + "</span>" : '<span class="sc">—</span>'; }
function icR(r) { var s = ""; if (recDi(r, ["email", "email_gen"]).length) s += icon("mail", "ic sm"); if (recDi(r, ["cell", "tel", "centr"]).length) s += icon("phone", "ic sm"); if (recDi(r, ["linkedin", "sales", "cerca"]).length) s += "in "; return s ? '<span class="can">' + s + "</span>" : "—"; }
var COLS = {
  az: [
    ["nome", "Azienda", function (x) { return x.nome.toLowerCase(); }, function (x) { return '<td class="t">' + esc(x.nome) + "</td>"; }],
    ["settore", "Settore", function (x) { return (x.r.settore || "").toLowerCase(); }, function (x) { return '<td class="cut sec">' + esc(x.r.settore || "—") + "</td>"; }],
    ["sede", "Sede", function (x) { return x.sede.toLowerCase(); }, function (x) { return '<td class="cut sec">' + esc(x.sede || "—") + "</td>"; }],
    ["nct", "Contatti", function (x) { return x.nct; }, function (x) { return '<td class="num" title="' + esc(x.cts.join(", ")) + '">' + (x.nct || "—") + "</td>"; }],
    ["ndeal", "Deal", function (x) { return x.dl.length; }, function (x) { return '<td class="num">' + (x.dl.length ? x.nap + " / " + x.dl.length : "—") + "</td>"; }],
    ["pert", "Pert.", function (x) { return x.r.pert; }, function (x) { return "<td>" + chipV(x.r.pert) + "</td>"; }],
    ["pot", "Pot.", function (x) { return x.r.pot; }, function (x) { return "<td>" + chipV(x.r.pot) + "</td>"; }],
    ["racc", "Racc.", function (x) { return x.r.racc; }, function (x) { return "<td>" + chipV(x.r.racc) + "</td>"; }],
    ["tot", "Tot.", function (x) { return x.tot; }, function (x) { return '<td class="num">' + (x.tot || "—") + "</td>"; }],
    ["resp", "Resp.", function (x) { return x.r.resp; }, function (x) { return "<td>" + esc(sig(x.r.resp) || "—") + "</td>"; }],
    ["agg", "Aggiornato", function (x) { return x.agg; }, function (x) { return '<td class="num">' + esc(it(x.agg) || "—") + "</td>"; }]
  ],
  ct: [
    ["nome", "Contatto", function (x) { return (x.cognome + " " + (x.r.nome || "")).toLowerCase(); }, function (x) { return '<td class="t">' + esc(x.nome) + "</td>"; }],
    ["az", "Azienda", function (x) { return x.az.toLowerCase(); }, function (x) { return '<td class="cut sec" title="' + esc(x.azs.join(", ")) + '">' + esc(x.azs.join(", ") || "—") + "</td>"; }],
    ["ruolo", "Ruolo", function (x) { return x.ruolo.toLowerCase(); }, function (x) { return '<td class="cut sec">' + esc(x.ruolo || "—") + "</td>"; }],
    ["can", "Canali", function (x) { return (x.r.rec || []).filter(function (y) { return y.v; }).length; }, function (x) { return "<td>" + icR(x.r) + "</td>"; }],
    ["ndeal", "Deal", function (x) { return x.dl.length; }, function (x) { return '<td class="num">' + (x.dl.length ? x.nap + " / " + x.dl.length : "—") + "</td>"; }],
    ["pert", "Pert.", function (x) { return x.r.pert; }, function (x) { return "<td>" + chipV(x.r.pert) + "</td>"; }],
    ["pot", "Pot.", function (x) { return x.r.pot; }, function (x) { return "<td>" + chipV(x.r.pot) + "</td>"; }],
    ["racc", "Racc.", function (x) { return x.r.racc; }, function (x) { return "<td>" + chipV(x.r.racc) + "</td>"; }],
    ["tot", "Tot.", function (x) { return x.tot; }, function (x) { return '<td class="num">' + (x.tot || "—") + "</td>"; }],
    ["resp", "Resp.", function (x) { return x.r.resp; }, function (x) { return "<td>" + esc(sig(x.r.resp) || "—") + (x.r.nonRe ? ' <span class="tag">non reinviare</span>' : "") + "</td>"; }],
    ["agg", "Aggiornato", function (x) { return x.agg; }, function (x) { return '<td class="num">' + esc(it(x.agg) || "—") + "</td>"; }]
  ]
};
var GRP = {
  az: [["", "Nessuno"], ["settore", "Settore"], ["sede", "Sede"], ["origine", "Origine"], ["tipo", "Tipo"], ["resp", "Responsabile"]],
  ct: [["", "Nessuno"], ["az", "Azienda"], ["ruolo", "Ruolo"], ["origine", "Origine"], ["resp", "Responsabile"]]
};
function gval(x, g) { var v = g === "origine" ? x.r.origine : g === "settore" ? x.r.settore : g === "tipo" ? x.r.tipo : g === "resp" ? x.r.resp : g === "sede" ? x.sede : g === "az" ? x.az : g === "ruolo" ? x.ruolo : ""; return v || "—"; }
var UT = {}; API.utenti().forEach(function (u) { UT[u.nome] = u.sigla; });
function sig(n) { return UT[n] || n || ""; }

/* ---- elenco ---- */
function disegna() {
  var t = A.sez; if (!t) return; var tutte = righe(t), l = tutte.filter(passa), cols = COLS[t], c = cols.filter(function (y) { return y[0] === A.ord[t]; })[0] || cols[0];
  l.sort(function (a, b) { var p = c[2](a), q = c[2](b); if (p === q) return a.nome < b.nome ? -1 : 1; return (p < q ? -1 : 1) * A.dir[t]; });
  $("#aConta").innerHTML = "<b>" + l.length + "</b> " + NOMI[t].p + (l.length !== tutte.length ? " su " + tutte.length : "");
  var el = $("#vAnag");
  if (!l.length) { el.innerHTML = '<div class="empty"><b>Nessun ' + NOMI[t].s + " con questi filtri.</b>Prova a togliere un filtro o a cambiare la ricerca.<div><button id=\"aAzz2\">Azzera filtri</button></div></div>"; return; }
  var g = A.gr[t], h = '<table class="tab"><thead><tr>' + cols.map(function (y) {
    var on = y[0] === A.ord[t]; return '<th data-o="' + y[0] + '"' + (on ? ' aria-sort="' + (A.dir[t] > 0 ? "ascending" : "descending") + '"' : "") + ">" + y[1] + (on ? icon(A.dir[t] > 0 ? "up" : "down", "ic sm") : "") + "</th>"; }).join("") + "</tr></thead><tbody>";
  var linea = function (x) { return '<tr data-k="' + esc(x.k) + '" tabindex="0"' + (A.aperto === x.k && A.aTipo === t ? ' class="sel"' : "") + ">" + cols.map(function (y) { return y[3](x); }).join("") + "</tr>"; };
  if (!g) h += l.map(linea).join("");
  else { var ks = []; l.forEach(function (x) { var v = gval(x, g); if (ks.indexOf(v) < 0) ks.push(v); }); ks.sort(function (a, b) { return a === "—" ? 1 : b === "—" ? -1 : a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    ks.forEach(function (v) { var s = l.filter(function (x) { return gval(x, g) === v; }), ch = A.chiusi[t + "|" + g + "|" + v];
      h += '<tr class="gh" data-gk="' + esc(t + "|" + g + "|" + v) + '" tabindex="0" aria-expanded="' + !ch + '"><td colspan="' + cols.length + '">' + icon(ch ? "chevR" : "down", "ic sm") + esc(g === "resp" ? v : v) + '<span class="n">' + s.length + "</span></td></tr>"; if (!ch) h += s.map(linea).join(""); }); }
  var y0 = el.scrollTop; el.innerHTML = h + "</tbody></table>"; el.scrollTop = y0;
}
function opt(vals, sel, first) { return (first != null ? '<option value="">' + first + "</option>" : "") + vals.map(function (v) { var a = Array.isArray(v) ? v : [v, v]; return '<option value="' + esc(a[0]) + '"' + (a[0] === sel ? " selected" : "") + ">" + esc(a[1]) + "</option>"; }).join(""); }
function lato() {
  var t = A.sez, f = A.f[t], tutte = Object.keys(ST[t]).map(function (k) { return ST[t][k]; });
  var orig = []; tutte.forEach(function (r) { if (r.origine && orig.indexOf(r.origine) < 0) orig.push(r.origine); }); orig.sort();
  var nvOpts = function (c) { return '<label>' + ({ pert: "Pertinenza", pot: "Potenziale", racc: "Raggiungibilità" })[c] + '<select data-fs="' + c + '">' + opt([["nv", "Non valutata"], ["2", "almeno 2"], ["3", "almeno 3"], ["4", "almeno 4"], ["5", "solo 5"]], f[c], "Qualsiasi") + "</select></label>"; };
  $("#anagSide").innerHTML = '<div class="seg" id="aSez" role="group" aria-label="Area"><button data-s="ct"' + (t === "ct" ? ' class="on"' : "") + ">Contatti</button><button data-s=\"az\"" + (t === "az" ? ' class="on"' : "") + ">Aziende</button></div>" +
    '<h2>Raggruppa per</h2><div class="stack"><select id="aGr" aria-label="Raggruppa per">' + opt(GRP[t], A.gr[t]) + "</select></div>" +
    '<h2>Filtri</h2><div class="stack"><label>Responsabile<select data-fs="resp">' + opt(API.utenti().map(function (u) { return u.nome; }), f.resp, "Tutti") + "</select></label>" +
    '<label>Origine<select data-fs="orig">' + opt(orig, f.orig, "Tutte") + "</select></label>" + nvOpts("pert") + nvOpts("pot") + nvOpts("racc") +
    '<div class="chk-l">' + CHK[t].map(function (c) { return '<label class="chk-r"><input type="checkbox" data-fc="' + c[0] + '"' + (f.chk.indexOf(c[0]) >= 0 ? " checked" : "") + "><span>" + c[1] + "</span></label>"; }).join("") + '</div><button id="aAzz" class="ghost">Azzera filtri</button></div>';
}

/* ---- scheda ---- */
function pts(c, v) { var b = ""; for (var i = 1; i <= 5; i++) b += '<button type="button" class="pt s' + i + (v === i ? " on" : "") + '" data-pt="' + c + '" data-v="' + i + '" role="radio" aria-checked="' + (v === i) + '" aria-label="' + i + '">' + i + "</button>"; b += '<button type="button" class="pt pt-x' + (v ? "" : " vuoto") + '" data-pt="' + c + '" data-v="0" aria-label="Togli il voto" title="Togli il voto">' + icon("x", "ic sm") + "</button>"; return '<div class="pts" role="radiogroup">' + b + "</div>"; }
function blocVal(r) {
  return '<div class="anag-sec val-sec"><h4>Valutazione <span class="hint">da 1 (peggiore) a 5 (migliore); la X toglie il voto</span></h4>' + VAL.map(function (v) {
    return '<div class="val-r"><div><b>' + v[1] + '</b><div class="hint">' + v[2] + "</div></div>" + pts(v[0], r[v[0]]) + "</div>"; }).join("") +
    '<div class="hint" id="valTot">' + (tot(r) ? "Totale (prodotto dei tre voti): " + tot(r) + " su 125" : "Totale (prodotto dei tre voti): si calcola quando ci sono tutti e tre") + "</div></div>";
}
function campo(f, l, v, tipo, extra) { return '<label>' + l + '<input type="' + (tipo || "text") + '" data-f="' + f + '" value="' + esc(v) + '"' + (extra || "") + "></label>"; }
function sel(f, l, vals, v, first) { return "<label>" + l + '<select data-f="' + f + '">' + opt(vals, v, first == null ? "—" : first) + "</select></label>"; }
function area(f, l, v, n) { return "<label>" + l + '<textarea data-f="' + f + '" rows="' + (n || 3) + '">' + esc(v) + "</textarea></label>"; }
function blocRec(r) {
  return '<div class="anag-sec"><h4>Recapiti</h4>' + ((r.rec || []).map(function (y, i) {
    return '<div class="rec-r"><select data-rf="t" data-i="' + i + '" aria-label="Tipo">' + opt(REC_T, y.t) + '</select><input type="text" data-rf="v" data-i="' + i + '" value="' + esc(y.v) + '" aria-label="Valore"><label class="chk-r" title="Principale"><input type="checkbox" data-rf="p" data-i="' + i + '"' + (y.p ? " checked" : "") + "><span>princ.</span></label>" +
      '<button type="button" class="icon" data-delrec="' + i + '" aria-label="Togli">' + icon("x") + "</button></div>"; }).join("") || '<div class="hint">Nessun recapito.</div>') + '<div><button type="button" class="small" id="addRec">' + icon("plus", "ic sm") + " Aggiungi recapito</button></div></div>";
}
function datalist() { return '<datalist id="dlNomi"></datalist>'; }
function blocLeg(t, k) {
  var l = (t === "az" ? IX.byA[k] : IX.byC[k]) || [], altro = t === "az" ? "ct" : "az";
  var lbP = t === "az" ? "Referente principale" : "Azienda principale", lbA = t === "az" ? "Lavora ancora qui" : "Ci lavora ancora";
  var rows = l.map(function (y) { var o = altro === "ct" ? ST.ct[y.c] : ST.az[y.a], ok = altro === "ct" ? y.c : y.a;
    return '<div class="leg-r" data-lk="' + esc(y.lk) + '"><div class="leg-t"><a href="#" class="lk" data-vai="' + altro + '" data-k="' + esc(ok) + '">' + esc(nomeDi(altro, o)) + '</a><button type="button" class="icon an-ed-b" data-anag-ed="' + altro + '" data-anag-k="' + esc(ok) + '" title="' + (altro === "az" ? "Modifica l'azienda" : "Modifica il contatto") + '" aria-label="' + (altro === "az" ? "Modifica l'azienda" : "Modifica il contatto") + '">' + icon("edit", "ic sm") + '</button><span class="grow"></span><button type="button" class="icon" data-rimleg="' + esc(y.lk) + '" aria-label="Scollega" title="Scollega">' + icon("x") + "</button></div>" +
      '<label class="leg-f">Ruolo<input type="text" data-lf="ruolo" value="' + esc(y.ruolo) + '" list="dlRuoli"></label>' +
      '<div class="leg-c"><label class="chk-r"><input type="checkbox" data-lf="princ"' + (y.princ ? " checked" : "") + "><span>" + lbP + '</span></label><label class="chk-r"><input type="checkbox" data-lf="att"' + (y.att ? " checked" : "") + "><span>" + lbA + "</span></label></div>" +
      '<div class="due"><label class="leg-f">Dal<input type="date" data-lf="dal" value="' + esc(y.dal) + '"></label><label class="leg-f">Al<input type="date" data-lf="al" value="' + esc(y.al) + '"></label></div></div>'; }).join("");
  return '<div class="anag-sec"><h4>' + (t === "az" ? "Contatti collegati" : "Aziende collegate") + '</h4>' + (rows || '<div class="hint">' + (t === "ct" ? "Nessuna azienda collegata." : "Nessun contatto collegato.") + "</div>") +
    '<div class="add-r"><input type="text" id="addLegT" list="dlNomi" placeholder="' + (t === "az" ? "Nome del contatto da collegare" : "Nome dell'azienda da collegare") + '"><button type="button" class="small" id="addLeg">Collega</button></div>' +
    '<div class="hint">' + (t === "az" ? "«Referente principale»: il contatto da cercare per primo in questa azienda. «Lavora ancora qui»: togli la spunta se ha lasciato l'azienda (il legame resta nello storico). Il ruolo vale per questa azienda." : "«Azienda principale»: quella in cui lavora adesso, per le persone con più aziende. «Ci lavora ancora»: togli la spunta se ha lasciato quell'azienda. Il ruolo vale per quell'azienda.") + "</div></div>";
}
function blocDeal(t, k) {
  var dl = ((t === "az" ? IX.az[k] : IX.ct[k]) || []).slice().sort(function (a, b) { return (b.agg || "") < (a.agg || "") ? -1 : 1; });
  return '<div class="anag-sec"><h4>Deal collegati <span class="n">' + dl.length + "</span></h4>" + (dl.map(function (d) {
    return '<button type="button" class="deal-r" data-deal="' + esc(d.id) + '"><span class="t">' + esc(d.titolo) + "</span><span>" + d.pl.map(function (p) { return '<span class="tag pip">' + esc(p) + '</span><span class="tag ' + API.tipo(API.stato(d, p)) + '">' + esc(API.stato(d, p)) + "</span>"; }).join(" ") + "</span></button>"; }).join("") || (IX.altri[t][k] ? "" : '<div class="hint">Nessun deal.</div>')) +
    (IX.altri[t][k] ? '<div class="hint anag-altri">' + IX.altri[t][k] + (IX.altri[t][k] === 1 ? " deal di altri responsabili" : " deal di altri responsabili") + "</div>" : "") + "</div>";   // 29/11: solo il numero, senza dettagli
}
function blocProg(r) {
  return '<div class="anag-sec"><h4>Stato per progetto <span class="hint">candidata, lavorata, scartata o esclusa (sostituisce i fogli «Serbatoio» ed «Esclusi»)</span></h4>' + ((r.prog || []).map(function (y, i) {
    return '<div class="prog-r"><select data-pf="pip" data-i="' + i + '" aria-label="Progetto">' + opt(API.pipeline(), y.pip) + '</select><select data-pf="stato" data-i="' + i + '" aria-label="Stato">' + opt(PROG_S, y.stato) + '</select><input type="text" data-pf="motivo" data-i="' + i + '" value="' + esc(y.motivo) + '" placeholder="motivo" aria-label="Motivo"><button type="button" class="icon" data-delprog="' + i + '" aria-label="Togli">' + icon("x") + "</button></div>"; }).join("") || '<div class="hint">Nessuno.</div>') +
    '<div><button type="button" class="small" id="addProg">' + icon("plus", "ic sm") + " Aggiungi</button></div></div>";
}
function blocRap(r) {
  return '<div class="anag-sec"><h4>Rapporto LinkedIn, per utente</h4>' + API.utenti().map(function (u, i) {
    var y = (r.rap || []).filter(function (z) { return z.u === u.nome; })[0] || {};
    return '<div class="rap-r"><b>' + esc(u.sigla) + '</b><select data-rpf="grado" data-u="' + esc(u.nome) + '" aria-label="Grado">' + opt(GRADI.slice(1).map(function (g) { return g; }), y.grado, "grado") + '</select><select data-rpf="rich" data-u="' + esc(u.nome) + '" aria-label="Richiesta">' + opt(RICH.slice(1), y.rich, "richiesta") + '</select><input type="date" data-rpf="data" data-u="' + esc(u.nome) + '" value="' + esc(y.data || "") + '" aria-label="Inviata il" title="Richiesta inviata il"></div>'; }).join("") +
    '<div class="due"><label class="chk-r"><input type="checkbox" data-f="cerca"' + (r.cerca ? " checked" : "") + "><span>Profilo LinkedIn da cercare</span></label>" + '<label class="chk-r"><input type="checkbox" data-f="nonRe"' + (r.nonRe ? " checked" : "") + "><span>Non reinviare</span></label></div>" +
    '<label' + (r.nonRe ? "" : " hidden") + ' id="nonReL">Motivo<input type="text" data-f="nonReM" value="' + esc(r.nonReM) + '"></label></div>';
}
function schedaH(t, r) {
  var u = API.utenti().map(function (x) { return x.nome; }), k = r.k, h = "";
  if (t === "az") {
    h += '<div class="anag-sec"><h4>Anagrafica</h4>' + campo("nome", "Nome", r.nome) + '<p class="hint" id="nomeNota"' + (r.nome !== r.k && !r._bozza ? "" : " hidden") + ">Nei deal compare come «" + esc(r.k) + "».</p>" + '<div class="due">' + sel("tipo", "Tipo", TIPI_AZ, r.tipo) + sel("dimensione", "Dimensione", DIM, r.dimensione) + "</div>" +
      '<div class="due">' + campo("settore", "Settore", r.settore) + campo("fatturato", "Fatturato (€)", r.fatturato, "number", ' min="0" step="any"') + "</div>" + campo("sito", "Sito web", r.sito) + campo("domini", "Domini email (es. azienda.it; più di uno separati da virgola)", r.domini || "") + campo("indirizzo", "Indirizzo", r.indirizzo) +
      '<div class="tre">' + campo("cap", "CAP", r.cap) + campo("citta", "Città", r.citta) + campo("prov", "Prov.", r.prov) + "</div>" + campo("paese", "Paese", r.paese) + "</div>" + blocVal(r);
  } else {
    h += '<div class="anag-sec"><h4>Anagrafica</h4><div class="due">' + campo("nome", "Nome", r.nome) + campo("cognome", "Cognome", r.cognome) + '</div><p class="hint" id="nomeNota"' + (nomeDi("ct", r) !== r.k && !r._bozza ? "" : " hidden") + ">Nei deal compare come «" + esc(r.k) + "».</p>" +
      '<div class="due">' + campo("saluto", "Saluto (Dott., Ing.…)", r.saluto) + campo("nascita", "Data di nascita", r.nascita, "date") + "</div>" + campo("lingue", "Lingue (separate da virgola)", r.lingue) + sel("prio", "Priorità del dato (A verificato · B da riverificare · C da verificare)", ["A", "B", "C"], r.prio) + "</div>" + blocVal(r);
  }
  h += blocRec(r) + blocLeg(t, k);
  if (t === "ct") h += blocRap(r) + '<div class="anag-sec"><h4>Consensi <span class="hint">provvisori: i 4 consensi di Mokapen vanno nominati</span></h4><div class="cons">' + CONS.map(function (c, i) { return '<label class="chk-r"><input type="checkbox" data-cons="c' + i + '"' + ((r.cons || {})["c" + i] ? " checked" : "") + "><span>" + c + "</span></label>"; }).join("") + "</div></div>";
  h += blocDeal(t, k) + '<div class="anag-sec"><h4>Note</h4><div class="due">' + sel("resp", "Responsabile", u, r.resp) + campo("origine", "Origine", r.origine) + "</div>" + area("desc", "Descrizione", r.desc) + area("note", "Note", r.note) + "</div>" +
    '<div class="anag-sec"><button type="button" class="danger" id="anagDel">' + icon("trash", "ic sm") + " Elimina " + NOMI[t].s + '</button><div class="anag-conf" id="anagConf" hidden><p><strong>Eliminare «' + esc(nomeDi(t, r)) + "»?</strong><br>I deal restano; il nome resta scritto nei deal come testo. Puoi annullare subito dopo." + '</p><div class="sosp-btns"><button type="button" id="anagNo">Annulla</button><button type="button" class="danger-solid" id="anagSi">Elimina</button></div></div></div>' +
    datalist() + '<datalist id="dlRuoli">' + ruoli().map(function (x) { return '<option value="' + esc(x) + '">'; }).join("") + "</datalist>";
  return h;
}
function ruoli() { var o = []; Object.keys(ST.leg).forEach(function (k) { var v = ST.leg[k].ruolo; if (v && o.indexOf(v) < 0) o.push(v); }); IX.leg.forEach(function (l) { if (l.ruolo && o.indexOf(l.ruolo) < 0) o.push(l.ruolo); }); return o.sort(); }
var dlg = $("#anagD");
function rec() { return A.aperto && ST[A.aTipo][A.aperto]; }
function corpo(mantieni) {
  var r = rec(); if (!r) return; indice(); var sc = $("#anagB").scrollTop, ds = dlg.scrollTop;
  titoloAnag(r); $("#anagB").innerHTML = schedaH(A.aTipo, r);
  var dl = $("#dlNomi"); if (dl) dl.innerHTML = Object.keys(ST[A.aTipo === "az" ? "ct" : "az"]).map(function (k) { return '<option value="' + esc(nomeDi(A.aTipo === "az" ? "ct" : "az", ST[A.aTipo === "az" ? "ct" : "az"][k])) + '">'; }).join("");
  if (mantieni) { $("#anagB").scrollTop = sc; dlg.scrollTop = ds; }
}
function apri(t, k, nuovo) {
  if (rec() && rec()._bozza) pulisciBozza();
  A.aTipo = t; A.aperto = k; indice(); corpo(false); if (!dlg.open) { dlg.style.left = dlg.style.top = ""; dlg.classList.add("center"); openDialog(dlg); } disegna();
  if (nuovo) { var n = $("#anagB input[data-f=nome]"); n && n.focus(); }
}
function pulisciBozza() { var r = rec(); if (r && r._bozza) { delete ST[A.aTipo][A.aperto]; salva(); } }
dlg.addEventListener("close", function () { if (dlg.open) return; dlg.dataset.tier = "50"; pulisciBozza(); A.aperto = null; disegna(); });   // 1/12: se è già stata riaperta (matita) non si tocca; torna al livello base
/* 1/12 (richiesta di Caterina e Paolo): matita accanto al nome di un'azienda o di un contatto, ovunque compaia (scheda del deal, pannello azione,
   schede di aziende e contatti), per aprirne la scheda e modificarlo. La scheda si apre davanti alla finestra da cui si parte (anche il pannello azione). */
function nomeEd(t, k) {
  if (!k) return ""; var lab = t === "az" ? "Modifica l'azienda" : "Modifica il contatto";
  var n = esc(k), i = n.lastIndexOf(" ");   // 11/12: l'ultima parola resta attaccata alla matita quando il nome va a capo
  return '<span class="an-ed">' + n.slice(0, i + 1) + '<span class="an-ed-c">' + n.slice(i + 1) + '<button type="button" class="icon an-ed-b" data-anag-ed="' + t + '" data-anag-k="' + esc(k) + '" title="' + lab + '" aria-label="' + lab + " " + esc(k) + '">' + icon("edit", "ic sm") + "</button></span></span>";
}
function nomiEd(t, ks) { return (ks || []).filter(Boolean).map(function (k) { return nomeEd(t, k); }).join(", "); }
function modifica(t, k) {
  sync(); if (!ST[t][k]) { toast((t === "az" ? "L'azienda" : "Il contatto") + " «" + k + "» non ha più una scheda (eliminat" + (t === "az" ? "a" : "o") + ")."); return; }
  var c = window.dialogInCima ? dialogInCima() : null;
  if (dlg.open && c === dlg) { apri(t, k); return; }   // dalla scheda stessa (legami): cambia solo il contenuto
  dlg.dataset.tier = String(Math.max(50, c ? +c.dataset.tier || 50 : 50));
  if (dlg.open) { dlg.close(); }
  delete dlg.dataset.seq; apri(t, k);
}
document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-anag-ed]"); if (!b) return; e.preventDefault(); e.stopPropagation(); modifica(b.dataset.anagEd, b.dataset.anagK); }, true);
function nuovaRiga() {
  var t = A.sez; ST.seq++; var k = "~nuovo" + ST.seq, r = t === "az" ? vuotaAz("") : vuotaCt(""); r.k = k; r.nome = ""; r._bozza = true; r.resp = ""; ST[t][k] = r; apri(t, k, true);
}
function nomeLibero(t, base) { var k = base, n = 2; while (ST[t][k] || ST.canc[t].indexOf(k) >= 0) { k = base + " (" + n++ + ")"; } return k; }
function simile(t, nome, esclusa) { var n = nome.trim().toLowerCase(); if (!n) return ""; var q = Object.keys(ST[t]).filter(function (k) { return k !== esclusa && nomeDi(t, ST[t][k]).trim().toLowerCase() === n; })[0]; return q || ""; }

/* ---- eventi della scheda ---- */
function dopo(rid) { salva(); disegna(); if (rid) titoloAnag(rec()); }
function titoloAnag(r) { $("#anagT").innerHTML = '<span class="azp-tp">' + icon(A.aTipo === "ct" ? "persone" : "azienda", "ic") + "<b>" + NOMI[A.aTipo].s.toUpperCase() + '</b></span><span class="sch-tt">' + esc(nomeDi(A.aTipo, r) || NOMI[A.aTipo].n) + "</span>"; }   // 29/11: angolo colorato con icona, come le schede del deal e dell'azione
$("#anagB").addEventListener("change", function (e) {
  var r = rec(), t = e.target, v; if (!r) return;
  if (t.dataset.f) {
    var f = t.dataset.f; v = t.type === "checkbox" ? t.checked : t.value;
    if (f === "fatturato") v = v === "" ? "" : +v;
    r[f] = v;
    if (r._bozza && (f === "nome" || f === "cognome") && nomeDi(A.aTipo, r)) {   // dà il nome: la bozza diventa un record vero
      var nk = nomeLibero(A.aTipo, nomeDi(A.aTipo, r)); delete ST[A.aTipo][r.k]; r.k = nk; delete r._bozza; ST[A.aTipo][nk] = r; A.aperto = nk; salva(); corpo(true); disegna(); return; }
    if (f === "nome" || f === "cognome") { var s = simile(A.aTipo, nomeDi(A.aTipo, r), r.k); var nt = $("#nomeNota"); if (nt) { var diverso = nomeDi(A.aTipo, r) !== r.k; nt.hidden = !diverso && !s; nt.textContent = s ? "Esiste già un " + NOMI[A.aTipo].s + " con questo nome." : "Nei deal compare come «" + r.k + "»."; } }
    if (f === "nonRe") { $("#nonReL").hidden = !t.checked; }
    dopo(true); return; }
  if (t.dataset.rf) { var y = r.rec[+t.dataset.i]; y[t.dataset.rf] = t.type === "checkbox" ? t.checked : t.value; if (t.dataset.rf === "p" && t.checked) r.rec.forEach(function (z, j) { if (j !== +t.dataset.i && z.t === y.t) z.p = false; }); salva(); disegna(); if (t.dataset.rf === "p") corpo(true); return; }
  if (t.dataset.pf) { r.prog[+t.dataset.i][t.dataset.pf] = t.value; salva(); return; }
  if (t.dataset.lf) { var lk = t.closest("[data-lk]").dataset.lk; setLeg(lk, (function () { var o = {}; o[t.dataset.lf] = t.type === "checkbox" ? t.checked : t.value; return o; })()); if (t.dataset.lf === "princ" && t.checked) { var ct = lk.split(SEP)[1]; (IX.byC[ct] || []).forEach(function (z) { if (z.lk !== lk) setLeg(z.lk, { princ: false }); }); corpo(true); } disegna(); return; }
  if (t.dataset.rpf) { r.rap = r.rap || []; var z = r.rap.filter(function (q) { return q.u === t.dataset.u; })[0]; if (!z) { z = { u: t.dataset.u, grado: "", rich: "", data: "" }; r.rap.push(z); } z[t.dataset.rpf] = t.value; salva(); return; }
  if (t.dataset.cons) { r.cons = r.cons || {}; r.cons[t.dataset.cons] = t.checked; salva(); return; }
});
$("#anagB").addEventListener("click", function (e) {
  var r = rec(), b = e.target.closest("button, a"); if (!r || !b) return;
  if (b.dataset.pt) { var c = b.dataset.pt, v = +b.dataset.v; r[c] = v; salva(); $(".val-sec").outerHTML = blocVal(r); disegna(); return; }
  if (b.id === "addRec") { r.rec.push({ t: "email", v: "", p: !r.rec.length }); salva(); corpo(true); var l = $$(".rec-r input[type=text]"); l[l.length - 1] && l[l.length - 1].focus(); return; }
  if (b.dataset.delrec !== undefined) { r.rec.splice(+b.dataset.delrec, 1); salva(); corpo(true); disegna(); return; }
  if (b.id === "addProg") { r.prog.push({ pip: API.pipeline()[0] || "", stato: "candidata", motivo: "" }); salva(); corpo(true); return; }
  if (b.dataset.delprog !== undefined) { r.prog.splice(+b.dataset.delprog, 1); salva(); corpo(true); return; }
  if (b.dataset.rimleg) { setLeg(b.dataset.rimleg, { rim: true, man: false }); indice(); corpo(true); disegna(); return; }
  if (b.id === "addLeg") {
    var inp = $("#addLegT"), nome = inp.value.trim(), altro = A.aTipo === "az" ? "ct" : "az", k2 = Object.keys(ST[altro]).filter(function (k) { return nomeDi(altro, ST[altro][k]).toLowerCase() === nome.toLowerCase(); })[0];
    if (!k2) { toast("Non trovo «" + nome + "»: crea prima " + (altro === "ct" ? "il contatto" : "l'azienda") + " dall'area " + NOMI[altro].Pl + "."); return; }
    var lk = A.aTipo === "az" ? A.aperto + SEP + k2 : k2 + SEP + A.aperto; setLeg(lk, { man: true, rim: false }); indice(); corpo(true); disegna(); return; }
  if (b.dataset.vai) { e.preventDefault(); vaiA(b.dataset.vai, b.dataset.k); return; }
  if (b.dataset.deal) { API.schedaDeal(b.dataset.deal); return; }
  if (b.id === "anagDel") { $("#anagConf").hidden = false; b.hidden = true; return; }
  if (b.id === "anagNo") { $("#anagConf").hidden = true; $("#anagDel").hidden = false; return; }
  if (b.id === "anagSi") { elimina(A.aTipo, A.aperto); return; }
});
function vaiA(t, k) { if (A.sez !== t) cambiaSez(t); apri(t, k); }
function elimina(t, k) {
  var r = ST[t][k]; if (!r) return; var snap = JSON.parse(JSON.stringify(r)), nome = nomeDi(t, r), eraCanc = ST.canc[t].indexOf(k) >= 0;
  delete ST[t][k]; if (!eraCanc) ST.canc[t].push(k); salva(); A.aperto = null; if (dlg.open) dlg.close(); disegna();
  var cid = window.CRM_UT ? CRM_UT.cestina({ tipo: t, rif: k, t: nome, snap: snap }) : "";   // 29/11: nel cestino, con la scheda per ripristinarla
  toast(NOMI[t].s.charAt(0).toUpperCase() + NOMI[t].s.slice(1) + " «" + nome + "» eliminat" + (t === "az" ? "a" : "o") + ".", function () { ST[t][k] = snap; ST.canc[t] = ST.canc[t].filter(function (x) { return x !== k; }); salva(); disegna(); if (cid) CRM_UT.annullaCest(cid); });
}
function $$(s) { return [].slice.call(document.querySelectorAll(s)); }

/* ---- elenco: eventi ---- */
$("#vAnag").addEventListener("click", function (e) {
  var th = e.target.closest("th[data-o]"), t = A.sez;
  if (th) { if (A.ord[t] === th.dataset.o) A.dir[t] = -A.dir[t]; else { A.ord[t] = th.dataset.o; A.dir[t] = 1; } disegna(); return; }
  var g = e.target.closest("tr.gh"); if (g) { A.chiusi[g.dataset.gk] = !A.chiusi[g.dataset.gk]; disegna(); return; }
  var tr = e.target.closest("tr[data-k]"); if (tr) { apri(t, tr.dataset.k); return; }
  if (e.target.id === "aAzz2") azzera();
});
$("#vAnag").addEventListener("keydown", function (e) { if (e.key !== "Enter") return; var g = e.target.closest("tr.gh"); if (g) { e.preventDefault(); g.click(); return; } var tr = e.target.closest("tr[data-k]"); if (tr) apri(A.sez, tr.dataset.k); });
$("#vAnag").addEventListener("contextmenu", function (e) {
  var tr = e.target.closest("tr[data-k]"); if (!tr) return; var t = A.sez, k = tr.dataset.k;
  openMenu(e, nomeDi(t, ST[t][k]), [{ icon: "open", label: "Apri la scheda", run: function () { apri(t, k); } }, "-", { icon: "trash", label: "Elimina…", danger: true, run: function () { apri(t, k); var d = $("#anagDel"); d && d.click(); } }]);
});
function azzera() { A.f[A.sez] = nf(); A.q = ""; $("#aQ").value = ""; lato(); disegna(); }
$("#anagSide").addEventListener("click", function (e) {
  var s = e.target.closest("#aSez button"); if (s) { cambiaSez(s.dataset.s); return; }
  if (e.target.id === "aAzz") azzera();
});
$("#anagSide").addEventListener("change", function (e) {
  var t = e.target, f = A.f[A.sez];
  if (t.id === "aGr") A.gr[A.sez] = t.value; else if (t.dataset.fs) f[t.dataset.fs] = t.value;
  else if (t.dataset.fc) { var i = f.chk.indexOf(t.dataset.fc); if (t.checked && i < 0) f.chk.push(t.dataset.fc); if (!t.checked && i >= 0) f.chk.splice(i, 1); }
  disegna();
});
var qT; $("#aQ").addEventListener("input", function () { clearTimeout(qT); qT = setTimeout(function () { A.q = $("#aQ").value.trim(); disegna(); }, 120); });
$("#aNuovo").addEventListener("click", nuovaRiga);
$("#anagX").innerHTML = icon("x"); $("#anagX").addEventListener("click", function () { dlg.close(); }); makeDraggable(dlg);
/* 4/12 (Paolo): pulsante Salva nella scheda di contatti e aziende, e Invio che salva come nel resto del CRM.
   I campi si registrano già cambiandoli; Salva (o Invio in un campo a una riga) chiude il campo in scrittura, manda subito al database e lo conferma. */
(function () {
  var b = document.createElement("button"); b.type = "button"; b.id = "anagSalva"; b.className = "az-sv anag-sv"; b.title = "Salva (Invio)"; b.setAttribute("aria-label", "Salva");
  b.innerHTML = icon("save", "ic") + "<span>Salva</span>"; $("#anagX").parentNode.insertBefore(b, $("#anagX"));
  function salvaOra() {
    var a = document.activeElement; if (a && dlg.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) { a.dispatchEvent(new Event("change", { bubbles: true })); }
    salva(); if (window.CRM_DB && CRM_DB.salvaOra) CRM_DB.salvaOra(); toast("Salvato");
  }
  b.addEventListener("click", salvaOra);
  $("#anagB").addEventListener("keydown", function (e) {
    var t = e.target; if (e.key !== "Enter" || e.isComposing || t.tagName !== "INPUT" || /^(checkbox|radio|button|submit)$/.test(t.type) || t.list || t.id === "addLegT") return;
    e.preventDefault(); salvaOra();
  });
})();
$("#menuToggle2").innerHTML = icon("panel"); $("#menuToggle2").addEventListener("click", function () { $("#menuToggle").click(); });

/* ---- cambio area ---- */
function cambiaSez(t) {
  if (dlg.open) dlg.close(); A.sez = t; A.q = ""; $("#aQ").value = "";
  $("#aQ").placeholder = t === "az" ? "Cerca azienda, settore, sede, contatto, testo…" : "Cerca contatto, azienda, ruolo, recapito, testo…";
  $("#aNuovo").innerHTML = icon("plus") + " " + NOMI[t].n; $("#aNuovo").title = NOMI[t].n + " (N)";
  lato(); disegna(); try { localStorage.setItem("crm_area", t); } catch (e) {}
  $("#rContatti").classList.toggle("on", t === "ct"); $("#rAziende").classList.toggle("on", t === "az");
  $("#rContatti").toggleAttribute("aria-current", t === "ct"); $("#rAziende").toggleAttribute("aria-current", t === "az");
}
function mostra(on) {
  document.body.classList.toggle("anag", on); $("#mAnag").hidden = !on; $("#anagSide").hidden = !on;
  document.querySelectorAll(".layout > main:not(#mAnag):not(#mAz):not(#mAz2)").forEach(function (m) { m.hidden = on; });
  if (on) { var sch = $("#sch"); if (sch && sch.open) sch.close(); } else { if (dlg.open) dlg.close(); $("#rDeal").classList.add("on"); $("#rContatti").classList.remove("on"); $("#rAziende").classList.remove("on"); }
  $("#rDeal").classList.toggle("on", !on); if (!on) { $("#rDeal").setAttribute("aria-current", "page"); $("#rContatti").removeAttribute("aria-current"); $("#rAziende").removeAttribute("aria-current"); } else $("#rDeal").removeAttribute("aria-current");
  try { if (!on) localStorage.setItem("crm_area", "deal"); } catch (e) {}
}
$("#rDeal").addEventListener("click", function () { mostra(false); });
$("#rContatti").addEventListener("click", function () { mostra(true); cambiaSez("ct"); });
$("#rAziende").addEventListener("click", function () { mostra(true); cambiaSez("az"); });
document.addEventListener("keydown", function (e) {
  if (!document.body.classList.contains("anag") || e.ctrlKey || e.metaKey || e.altKey) return;
  var tg = e.target, scrive = tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable); if (scrive) return;
  if ("1234".indexOf(e.key) >= 0 && e.key.length === 1) { e.stopImmediatePropagation(); return; }
  if (e.key === "n" || e.key === "N") { e.stopImmediatePropagation(); e.preventDefault(); nuovaRiga(); }
}, true);
try { var a0 = localStorage.getItem("crm_area"); if (a0 === "ct" || a0 === "az") { mostra(true); cambiaSez(a0); } } catch (e) {}
if (window.CRM_UT) ["az", "ct"].forEach(function (t) { (ST.canc[t] || []).forEach(function (k) { if (!CRM_UT.cestino().some(function (c) { return c.tipo === t && c.rif === k; })) CRM_UT.cestina({ tipo: t, rif: k, t: k, q: "", u: "" }); }); });   // eliminate prima del 29/11: entrano nel cestino una volta
window.CRM_ANAG = { stato: function () { return ST; }, altri: function (t, k) { if (!IX) indice(); return IX.altri[t][k] || 0; },   // 30/11: deal di altri responsabili (anche per le prove)
  sincronizza: sync,   // 11/12: db.js la chiama prima di salvare, così ogni nome usato in un deal ha la sua scheda
  assicura: function (t, k, o) {   // 11/12: la scheda di un nome scritto nel «Nuovo deal»; se il nome era di una scheda eliminata, ne nasce una nuova («nome (2)»). Torna la chiave.
    k = String(k || "").trim(); if (!k) return ""; if (ST[t][k] && !ST[t][k]._bozza) return k;
    var nk = nomeLibero(t, k), r = t === "az" ? vuotaAz(nk) : vuotaCt(nk);
    if (t === "az") r.nome = k; else { var p = splitNome(k); r.nome = p[0]; r.cognome = p[1]; }
    r.origine = (o && o.origine) || ""; r.resp = (o && o.resp) || ""; ST[t][nk] = r; salva(); return nk;
  },
  cancellato: function (t, k) { return (ST.canc[t] || []).indexOf(k) >= 0; },   // 29/11: per il cestino
  ripristina: function (t, k, snap) { if ((ST.canc[t] || []).indexOf(k) < 0) return false; ST.canc[t] = ST.canc[t].filter(function (x) { return x !== k; }); ST[t][k] = snap || (t === "az" ? vuotaAz(k) : vuotaCt(k)); salva(); disegna(); return true; }, righe: righe, apri: apri,
  tipiAz: TIPI_AZ, nomi: nomiEd, modifica: modifica,   // 1/12: nomi con la matita e apertura della scheda per modificarla
  aziende: function () { sync(); return Object.keys(ST.az).filter(function (k) { return !ST.az[k]._bozza; }).map(function (k) { return [k, nomeDi("az", ST.az[k]) || k]; }).sort(function (a, b) { return a[1].localeCompare(b[1], "it"); }); },
  trovaAz: function (nome) { return simile("az", nome, ""); }, trovaCt: function (nome, cognome) { return simile("ct", (nome + " " + cognome).trim(), ""); },
  /* 1/12 (Paolo): aziende e contatti gestiti dalla scheda del deal (crm.js, «ACE») */
  contatti: function () { sync(); return Object.keys(ST.ct).filter(function (k) { return !ST.ct[k]._bozza; }).map(function (k) { return [k, nomeDi("ct", ST.ct[k]) || k]; }).sort(function (a, b) { return a[1].localeCompare(b[1], "it"); }); },
  perEmail: function (m) { sync(); m = String(m || "").trim().toLowerCase(); if (!m) return ""; var ks = Object.keys(ST.ct);   // 7/12 (voce 72): il contatto con quell'indirizzo (invitati degli eventi Outlook)
    for (var i = 0; i < ks.length; i++) { var r = ST.ct[ks[i]]; if (!r || r._bozza) continue; if ((r.rec || []).some(function (x) { return (x.t === "email" || x.t === "email_gen") && String(x.v || "").trim().toLowerCase() === m; })) return ks[i]; } return ""; },
  email: function (k) { sync(); var r = ST.ct[k]; if (!r || r._bozza) return ""; var l = (r.rec || []).filter(function (x) { return (x.t === "email" || x.t === "email_gen") && String(x.v || "").trim(); });   // 11/12: l'indirizzo a cui scrivere (prima l'email principale, poi un'email, poi l'email generica)
    l.sort(function (a, b) { return (b.t === "email") - (a.t === "email") || (b.p ? 1 : 0) - (a.p ? 1 : 0); }); return l.length ? String(l[0].v).trim() : ""; },
  nome: function (t, k) { var r = ST[t] && ST[t][k]; return r ? nomeDi(t, r) || k : k; }, esiste: function (t, k) { return !!(ST[t] && ST[t][k] && !ST[t][k]._bozza); },
  legato: function (a, c) { indice(); return (IX.byC[c] || []).some(function (l) { return l.a === a; }); },
  aziendeDi: function (c) { indice(); return (IX.byC[c] || []).map(function (l) { return l.a; }); },
  contattiDi: function (a) { indice(); return (IX.byA[a] || []).map(function (l) { return l.c; }); },
  /* sì: legame scritto a mano; no: legame tolto apposta (altrimenti la regola «deal con una sola azienda» lo creerebbe da sola) */
  lega: function (a, c, si) { if (!a || !c) return; setLeg(a + SEP + c, si ? { man: true, rim: false } : { man: false, rim: true }); indice(); if (A.sez) disegna(); },
  /* creazione al volo (da un'azione): solo i campi essenziali */
  creaAzienda: function (o) { var nome = String(o.nome || "").trim(); if (!nome) return ""; var k = nomeLibero("az", nome), r = vuotaAz(k); r.nome = nome; r.tipo = o.tipo || ""; r.settore = o.settore || ""; r.sito = o.sito || ""; r.citta = o.citta || ""; r.origine = o.origine || ""; r.resp = o.resp || ""; ST.az[k] = r; salva(); return k; },
  creaContatto: function (o) { var nome = String(o.nome || "").trim(), cogn = String(o.cognome || "").trim(), full = (nome + " " + cogn).trim(); if (!full) return ""; var k = nomeLibero("ct", full), r = vuotaCt(k); r.nome = nome; r.cognome = cogn; r.origine = o.origine || ""; r.resp = o.resp || ""; ST.ct[k] = r; salva();
    if (o.azienda && ST.az[o.azienda]) setLeg(o.azienda + SEP + k, { man: true, rim: false, ruolo: o.ruolo || "" }); return k; } };
})();
