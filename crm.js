/* CRM Citiculture — area Deal (elenco, pipeline, bacheca, scheda del deal, gestione delle pipeline), con lo stile di Paolo. Mappa: ARCHITETTURA.md. */
(function () {
"use strict";
Object.assign(ICONS, {
  deal: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18"/>',
  persona: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20a7 7 0 0114 0"/>',   // 11/12: per il bollino «Deal senza contatto»
  persone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.7a3.5 3.5 0 010 6.6M18 14a6.5 6.5 0 013.5 6"/>',
  team: '<circle cx="12" cy="7.5" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20a5.5 5.5 0 0111 0"/><path d="M1.5 18a3.6 3.6 0 013.6-3.6M22.5 18a3.6 3.6 0 00-3.6-3.6"/>',
  azienda: '<path d="M4 21V5a1 1 0 011-1h8a1 1 0 011 1v16M14 10h5a1 1 0 011 1v10M3 21h18"/><path d="M8 8h2M8 12h2M8 16h2M17 14h.01M17 18h.01"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  columns: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  move: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  board: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chevL: '<path d="M15 6l-6 6 6 6"/>', chevR: '<path d="M9 6l6 6-6 6"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'
});
var D = window.CRM_DATI, M = D.meta, deals = D.deals, TIPO = M.stato_tipo;
function iso(x) { return x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); }
var OGGI = iso(new Date());
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var sigla = {}; M.utenti.forEach(function (u) { sigla[u.nome] = u.sigla; });
var byId = function (id) { return deals.filter(function (d) { return d.id === id; })[0]; };
function it(d) { if (!d) return ""; var p = d.slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }

/* ---- pipeline personalizzabili: ognuna ha la sua lista di stati (nome e tipo aperto/vinto/perso). Per ora restano in questo browser. */
var NA = "Non assegnati";   // dove finiscono i deal di una pipeline eliminata (prima si chiamava «Senza etichetta»)
["crm_pipe", "crm_spostamenti", "crm_campi", "crm_ordine", "crm_nuovi", "crm_quando", "crm_amb", "crm_gruppi"].forEach(function (k) { try { var v = localStorage.getItem(k); if (v && v.indexOf("Senza etichetta") >= 0) localStorage.setItem(k, v.split("Senza etichetta").join(NA)); } catch (e) {} });
var BASEP = M.pipelines.slice(), BASES = M.stati.map(function (n) { return { n: n, t: M.stato_tipo[n] }; });
if (!BASES.some(function (x) { return x.n === "Attivati"; })) { BASES.splice(1, 0, { n: "Attivati", t: "aperto" }); M.stato_tipo["Attivati"] = "aperto"; }   // secondo stato obbligatorio dopo il Prospect (28/11): chi è stato contattato, in qualsiasi modo
var PP = {}; try { PP = JSON.parse(localStorage.getItem("crm_pipe") || "{}") || {}; } catch (e) { PP = {}; }
PP.def = PP.def || {}; PP.ren = PP.ren || {}; PP.canc = PP.canc || [];
if (!Array.isArray(PP.ordine)) PP.ordine = BASEP.map(function (p) { return PP.ren[p] || p; });
BASEP.forEach(function (p) { var c = PP.ren[p] || p; if (PP.ordine.indexOf(c) < 0 && PP.canc.indexOf(p) < 0) PP.ordine.push(c); });
function salvaPP() { try { localStorage.setItem("crm_pipe", JSON.stringify(PP)); } catch (e) {} }
function pipNomi() { return PP.ordine.slice(); }
/* 30/11 (decisione di Paolo, lista lavori AV): pipeline, stati e categorie li gestisce solo il superamministratore.
   Interruttore unico per riaprirla a tutti (Paolo ci pensa più avanti): PIPE_TUTTI = true. Nella versione online va cambiata anche
   la regola del database (migrazione 006, regole «scrive / modifica / cancella» su pipeline, pipeline_stato, pipeline_categoria). */
var PIPE_TUTTI = false;
/* 30/11 notte tardi (011): chi è solo a supporto di un deal lo vede ma non lo modifica (regola in utenti.js, CRM_UT.modifica, uguale al database) */
function ro(d) { return !!(d && window.CRM_UT && CRM_UT.solaLettura && CRM_UT.solaLettura(d)); }
var MSG_RO = "Questo deal lo vedi soltanto: lo modifica il responsabile.";
function puoPipeline(p) { return PIPE_TUTTI || !window.CRM_UT || CRM_UT.puoPipeline(p); }   // 30/11 (profili): p = una pipeline; senza p = «gestisce almeno le proprie»
function nuovaPipCd(nome) { var me = window.CRM_UT ? CRM_UT.ioId() : ""; if (me) { PP.def[nome].cd = me; (window.CRM_PIPECD = window.CRM_PIPECD || {})[nome] = me; } }   // chi crea la pipeline
var CAT_BASE = ["Adozione", "Location", "Formazione"], CAT_MAX = 15;   // lista chiusa: si modifica solo dal pulsante «Gestisci categorie» (fino a 15)
if (!Array.isArray(PP.cats)) PP.cats = CAT_BASE.slice();
function catNomi() { return PP.cats.slice(); }
function catP(p) { var c = PP.def[p] && PP.def[p].cat; return c && PP.cats.indexOf(c) >= 0 ? c : ""; }
function normCat(s) { return PP.cats.indexOf(s) >= 0 ? s : ""; }
/* prima assegnazione (25/11): PIACENZA, SAN LUIGI, POLITECNICO = Adozione; GENOVA e MILANO = Location (MILANO è nuova, con gli stati di PIACENZA) */
if (!PP.seedCat) {
  var seed = { "PIACENZA": "Adozione", "SAN LUIGI": "Adozione", "POLITECNICO": "Adozione", "GENOVA": "Location" };
  Object.keys(seed).forEach(function (p) { if (PP.ordine.indexOf(p) >= 0 && !(PP.def[p] && PP.def[p].cat)) { if (!PP.def[p]) PP.def[p] = defP(p); PP.def[p].cat = seed[p]; } });
  if (PP.ordine.indexOf("MILANO") < 0) { var gi = PP.ordine.indexOf("GENOVA"); PP.ordine.splice(gi >= 0 ? gi + 1 : PP.ordine.length, 0, "MILANO"); PP.def["MILANO"] = { stati: defP(PP.ordine.indexOf("PIACENZA") >= 0 ? "PIACENZA" : "MILANO").stati.map(function (x) { return { n: x.n, t: x.t }; }), rinom: {}, cat: "Location" }; }
  PP.seedCat = 1; salvaPP();
}
function defP(p) { return PP.def[p] || { stati: BASES.map(function (x) { return { n: x.n, t: x.t }; }), rinom: {} }; }
function matP(p) { if (!PP.def[p]) PP.def[p] = defP(p); if (!PP.def[p].rinom) PP.def[p].rinom = {}; return PP.def[p]; }
function statiP(p) { return defP(p).stati.map(function (x) { return x.n; }); }
function statiTutti() { var r = []; PP.ordine.forEach(function (p) { statiP(p).forEach(function (s) { if (r.indexOf(s) < 0) r.push(s); }); }); return r; }
function etS(s) { var t = TIPO[s]; return t === "vinto" ? "\u2714 " + s : t === "perso" ? "\u26D4 " + s : s; }   // nei menu: win con la V verde, fail con il divieto rosso
function optS(l, sel) { return l.map(function (s) { var t = TIPO[s]; return '<option value="' + esc(s) + '"' + (s === sel ? " selected" : "") + (t === "vinto" ? ' style="color:var(--c-ok)"' : t === "perso" ? ' style="color:var(--c-danger)"' : "") + ">" + esc(etS(s)) + "</option>"; }).join(""); }
function ricostruisciTIPO() { Object.keys(TIPO).forEach(function (k) { delete TIPO[k]; }); PP.ordine.forEach(function (p) { defP(p).stati.forEach(function (x) { TIPO[x.n] = x.t; }); }); }
if (!PP.attivati) { Object.keys(PP.def).forEach(function (p) { var l = PP.def[p].stati; if (l && l.length && !l.some(function (x) { return x.n === "Attivati"; })) l.splice(1, 0, { n: "Attivati", t: "aperto" }); }); PP.attivati = 1; salvaPP(); }   // una tantum: «Attivati» al secondo posto in ogni pipeline già personalizzata
ricostruisciTIPO();
function mapBase(p, s) { var r = defP(p).rinom; return (r && r[s] !== undefined) ? r[s] : s; }   // i deal del file portano i nomi di stato originali: qui diventano quelli attuali della pipeline
function statoValido(p, s) { var l = defP(p).stati; if (!l.length || l.some(function (x) { return x.n === s; })) return s; var a = l.filter(function (x) { return x.t === "aperto"; })[0]; return (a || l[0]).n; }

/* ---- spostamenti di stato: per ogni coppia deal+pipeline. Per ora restano in questo browser. */
var mod = {}; try { mod = JSON.parse(localStorage.getItem("crm_spostamenti") || "{}") || {}; } catch (e) { mod = {}; }
function salva() { try { localStorage.setItem("crm_spostamenti", JSON.stringify(mod)); } catch (e) {} }
function baseSt(d, p) { return d._nuovo ? d.stato : mapBase(p, d.stato); }
function st(d, p) { var m = mod[d.id], s = (m && p && m[p] !== undefined) ? m[p] : (p ? baseSt(d, p) : d.stato); return p ? statoValido(p, s) : s; }
/* da quando il deal sta nello stato attuale: l'ultimo spostamento fatto qui, se no la data di aggiornamento del file */
var quando = {}; try { quando = JSON.parse(localStorage.getItem("crm_quando") || "{}") || {}; } catch (e) { quando = {}; }
function salvaQuando() { try { localStorage.setItem("crm_quando", JSON.stringify(quando)); } catch (e) {} }
function adesso() { var n = new Date(); return iso(n) + " " + ("0" + n.getHours()).slice(-2) + ":" + ("0" + n.getMinutes()).slice(-2); }
function setSt(d, p, s) {
  mod[d.id] = mod[d.id] || {};
  if (s === baseSt(d, p)) { delete mod[d.id][p]; if (quando[d.id]) { delete quando[d.id][p]; if (!Object.keys(quando[d.id]).length) delete quando[d.id]; } }
  else { mod[d.id][p] = s; quando[d.id] = quando[d.id] || {}; quando[d.id][p] = adesso(); }
  if (!Object.keys(mod[d.id]).length) delete mod[d.id];
  salva(); salvaQuando();
}
function forzaSt(d, p, s) {   // come setSt, ma ricorda sempre lo stato scelto e la data (usato quando un deal entra in una pipeline)
  mod[d.id] = mod[d.id] || {}; mod[d.id][p] = s; quando[d.id] = quando[d.id] || {}; quando[d.id][p] = adesso(); salva(); salvaQuando();
}
/* ---- campi cambiati trascinando nella bacheca (responsabile): per ora restano in questo browser */
var campi = {}; try { campi = JSON.parse(localStorage.getItem("crm_campi") || "{}") || {}; } catch (e) { campi = {}; }
function salvaCampi() { try { localStorage.setItem("crm_campi", JSON.stringify(campi)); } catch (e) {} }
var KCAMPI = ["resp", "pl", "collab", "ct", "az", "titolo", "origine", "fine", "desc", "obiettivo", "ruoli"];   // 2/12 (voce 64): «ruoli» = chi del team è collaboratore (gli altri sono a supporto), solo online   // «fine» = scadenza del deal (29/11), «obiettivo» = obiettivo economico in euro (29/11), facoltativi
function applicaCampi() { deals.forEach(function (d) { KCAMPI.forEach(function (k) { if (d["_o" + k] === undefined) d["_o" + k] = (k === "pl" && !d._nuovo) ? d.pl.map(function (x) { return PP.ren[x] || x; }) : d[k]; var m = campi[d.id]; d[k] = (m && m[k] !== undefined) ? m[k] : d["_o" + k]; }); prepara(d); }); }
function setCampoQ(d, k, v) {   // senza salvare né ridisegnare (per più modifiche di fila)
  campi[d.id] = campi[d.id] || {}; if (JSON.stringify(v) === JSON.stringify(d["_o" + k])) delete campi[d.id][k]; else campi[d.id][k] = v;
  if (!Object.keys(campi[d.id]).length) delete campi[d.id];
}
function setCampo(d, k, v) { setCampoQ(d, k, v); salvaCampi(); applicaCampi(); }
/* ---- sospeso: attributo del deal, si imposta solo dalla scheda; vale solo con un motivo (max 300 caratteri); per ora resta in questo browser */
var sosp = {}; try { sosp = JSON.parse(localStorage.getItem("crm_sosp") || "{}") || {}; } catch (e) { sosp = {}; }
function salvaSosp() { try { localStorage.setItem("crm_sosp", JSON.stringify(sosp)); } catch (e) {} }
function sospeso(d) { return sosp[d.id] !== undefined; }
function sc(d) { return sospeso(d) ? " sosp" : ""; }
function sTit(d) { return sospeso(d) ? ' title="Standby: ' + esc(sosp[d.id]) + '"' : ""; }
var ord = {}; try { ord = JSON.parse(localStorage.getItem("crm_ordine") || "{}") || {}; } catch (e) { ord = {}; }
function salvaOrd() { try { localStorage.setItem("crm_ordine", JSON.stringify(ord)); } catch (e) {} }
function nMod() { var o = {}; [mod, campi, chius].forEach(function (x) { Object.keys(x).forEach(function (k) { var d = byId(k); if (!d || !d._nuovo) o[k] = 1; }); }); return Object.keys(o).length; }   // quanti deal ho toccato (spostamenti, cambi di campo, chiusure)
function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
function stati(d, p) {   // p: una pipeline, più pipeline (array) o nessuna (= tutte quelle del deal)
  if (Array.isArray(p)) { var ps = p.filter(function (x) { return d.pl.indexOf(x) >= 0; }); return uniq((ps.length ? ps : d.pl).map(function (x) { return st(d, x); })); }
  return p ? [st(d, p)] : uniq(d.pl.map(function (x) { return st(d, x); }));
}
function esito(d, p) { var s = stati(d, p); return s.some(function (x) { return TIPO[x] === "aperto"; }) ? "aperto" : TIPO[s[0]]; }

var PROG = "tacche"; try { PROG = localStorage.getItem("crm_progresso") || "tacche"; } catch (e) {}
var MENU = "aperto"; try { MENU = localStorage.getItem("crm_menu") || "aperto"; } catch (e) {}
var S = { prog: PROG, menu: MENU, vista: "elenco", pip: "", pipP: "", fl: { cat: [], pip: [], sta: [], res: [], esi: ["aperto"] }, q: "", scope: "tutto", ord: "agg", dir: -1 };
try {
  var sv = JSON.parse(localStorage.getItem("crm_vista") || "{}"); if (sv.vista !== undefined) S.vista = sv.vista; if (typeof sv.pipP === "string") S.pipP = sv.pipP;
  if (sv.fl) ["cat", "pip", "sta", "res", "esi"].forEach(function (k) { if (Array.isArray(sv.fl[k])) S.fl[k] = sv.fl[k]; });
} catch (e) {}
if (["elenco", "pipeline", "bacheca"].indexOf(S.vista) < 0) S.vista = "elenco";
S.gr = { elenco: ["", ""], bacheca: ["resp", ""] }; S.chiusi = {};
try { var sg0 = JSON.parse(localStorage.getItem("crm_gruppi") || "{}"); ["elenco", "bacheca"].forEach(function (k) { if (sg0[k] && sg0[k].length === 2) S.gr[k] = sg0[k]; }); } catch (e) {}
if (["stato", ""].indexOf(S.gr.bacheca[0]) >= 0) S.gr.bacheca[0] = "resp";
if (S.gr.bacheca[1] === "stato") S.gr.bacheca[1] = "";   // lo stato non è un raggruppamento secondario: ogni pipeline ha il suo
function salvaGr() { try { localStorage.setItem("crm_gruppi", JSON.stringify(S.gr)); } catch (e) {} }

function testo(d) { return (d.titolo + " " + d.az.join(" ") + " " + d.ct.join(" ") + " " + d.desc + " " + d.azioni.map(function (a) { return a.x; }).join(" ")).toLowerCase(); }
function lc(a) { return (a || []).join(" ").toLowerCase(); }
function prepara(d) { d._t = testo(d); d._s = { deal: d.titolo.toLowerCase(), azienda: lc(d.az), contatto: lc(d.ct), etichetta: lc(d.tag) }; }
var nuovi = []; try { nuovi = JSON.parse(localStorage.getItem("crm_nuovi") || "[]") || []; } catch (e) { nuovi = []; }
function salvaNuovi() { try { localStorage.setItem("crm_nuovi", JSON.stringify(nuovi.map(function (d) { var c = {}; for (var k in d) if (k.charAt(0) !== "_") c[k] = d[k]; return c; }))); } catch (e) {} }
nuovi.forEach(function (d) { d._nuovo = true; deals.push(d); });
/* deal eliminati (29/11, menu del tasto destro): gli id restano in «crm_eliminati»; i dati non si toccano, il deal non si carica più */
var elim = []; try { elim = JSON.parse(localStorage.getItem("crm_eliminati") || "[]") || []; } catch (e) { elim = []; }
function salvaElim() { try { localStorage.setItem("crm_eliminati", JSON.stringify(elim)); } catch (e) {} }
var elimObj = {}, nascosti = [];   // elimObj: i deal eliminati (per il cestino); nascosti: i deal che l'utente di adesso non vede (29/11, utenti.js)
if (elim.length) { var elimIds = elim.map(function (x) { return x.id; }); for (var ei = deals.length - 1; ei >= 0; ei--) if (elimIds.indexOf(deals[ei].id) >= 0) { elimObj[deals[ei].id] = deals[ei]; deals.splice(ei, 1); } }
deals.forEach(prepara);
function corrisponde(d, q) {
  var sc = S.scope; if (sc === "tutto") return d._t.indexOf(q) >= 0;
  return d._s[sc].indexOf(q) >= 0;
}

function ctx() { return S.pip || (S.vista !== "pipeline" && S.fl.pip.length > 1 ? S.fl.pip : ""); }   // la pipeline (o le pipeline) con cui leggere stato ed esito
function filtrati() {
  var q = S.q.trim().toLowerCase(), el = S.vista !== "pipeline", F = S.fl, P = ctx(), pp = el ? F.pip : [S.pip], E = el ? F.esi : S.esiP;   // elenco e bacheca usano gli stessi filtri
  return deals.filter(function (d) {
    if (pp.length && !pp.some(function (x) { return d.pl.indexOf(x) >= 0; })) return false;
    if (el && F.cat.length && !d.pl.some(function (x) { return F.cat.indexOf(catP(x)) >= 0; })) return false;   // 29/11: Categoria della pipeline (Elenco e Bacheca); i «Non assegnati» non hanno categoria
    if (F.sta.length && !stati(d, P).some(function (s) { return F.sta.indexOf(s) >= 0; })) return false;
    if (F.res.length && F.res.indexOf(d.resp) < 0) return false;
    if (E.length && E.indexOf(esito(d, P)) < 0) return false;
    if (q && !corrisponde(d, q)) return false;
    return true;
  });
}

/* ---- filtri nella colonna laterale */
function opts(sel, vals, first) { sel.innerHTML = (first ? '<option value="">' + first + '</option>' : "") + vals.map(function (v) { return "<option>" + esc(v) + "</option>"; }).join(""); }
var FILTRI = [["cat", "Categoria"], ["pip", "Pipeline"], ["sta", "Stato"], ["res", "Responsabile"], ["esi", "Esito"]];
function opzioniF(k) {
  if (k === "cat") return catNomi().filter(function (c) { return pipNomi().some(function (p) { return catP(p) === c; }); }).map(function (c) { return [c, c]; });   // solo le categorie usate da almeno una pipeline
  if (k === "pip") return pipNomi().map(function (p) { return [p, p]; });
  if (k === "sta") return (S.pip ? statiP(S.pip) : statiTutti()).map(function (s) { return [s, s]; });
  if (k === "res") return M.utenti.map(function (u) { return u.nome; }).filter(function (n) { return deals.some(function (d) { return d.resp === n; }); }).map(function (n) { return [n, n]; });
  return [["aperto", "Aperti"], ["vinto", "Vinti"], ["perso", "Persi"]];
}
$("#chkList").innerHTML = FILTRI.map(function (f) { return '<details class="chk" data-f="' + f[0] + '" id="c' + f[0] + '"><summary><span>' + f[1] + '</span><b class="riep"></b></summary><div class="chk-l"></div></details>'; }).join("");
function riempiChk() {
  if (S.amb && pipNomi().indexOf(S.amb) < 0) { S.amb = ""; salvaAmb(); }
  var pipV = S.vista === "pipeline", conDeal = opzioniF("pip").map(function (o) { return o[0]; }), fa = document.activeElement, rec = fa && fa.closest && fa.closest(".chk-l") ? [fa.closest(".chk").dataset.f, fa.value] : null;
  if (pipV && (!S.pipP || conDeal.indexOf(S.pipP) < 0)) S.pipP = S.fl.pip[0] || conDeal[0];
  S.amb = pipV ? S.pipP : "";   // il selettore in barra c'è solo nella vista a pipeline (ogni pipeline ha colonne diverse); nelle altre viste vale il filtro a sinistra
  S.pip = pipV ? S.pipP : (S.fl.pip.length === 1 ? S.fl.pip[0] : "");   // S.pip: la pipeline «scelta» (una sola); vuota se sono più d'una o nessuna
  FILTRI.forEach(function (f) {
    var k = f[0], d = $("#c" + k), op = opzioniF(k); if (k === "pip" && !pipV && S.fl.cat.length) op = op.filter(function (o) { return S.fl.cat.indexOf(catP(o[0])) >= 0 || S.fl.pip.indexOf(o[0]) >= 0; });   // con una categoria scelta, solo le sue pipeline
    var radio = pipV && k === "pip", sel = radio ? [S.pipP] : (pipV && k === "esi" ? S.esiP : S.fl[k]);
    d.hidden = pipV && (k === "pip" || k === "cat");
    d.querySelector(".chk-l").innerHTML = op.map(function (o) { return '<label><input type="' + (radio ? "radio" : "checkbox") + '" name="f-' + k + '" value="' + esc(o[0]) + '"' + (sel.indexOf(o[0]) >= 0 ? " checked" : "") + "><span>" + esc(o[1]) + "</span></label>"; }).join("");
    var nomi = sel.map(function (v) { return (op.filter(function (o) { return o[0] === v; })[0] || [0, v])[1]; });
    d.querySelector(".riep").textContent = !nomi.length ? (k === "pip" || k === "cat" ? "Tutte" : "Tutti") : nomi.length === 1 ? nomi[0] : nomi.length + " scelti";
    d.classList.toggle("attivo", !!sel.length && !(k === "esi" && !pipV && sel.length === 1 && sel[0] === "aperto"));
  });
  if (rec) { var el = document.querySelector('#c' + rec[0] + ' input[value="' + rec[1].replace(/"/g, '\\"') + '"]'); if (el) el.focus(); }
}
$("#chkList").addEventListener("change", function (e) {
  var i = e.target, f = i.closest(".chk").dataset.f, v = i.value;
  if (i.type === "radio") S.pipP = v; else { var a = (f === "esi" && S.vista === "pipeline") ? S.esiP : S.fl[f], p = a.indexOf(v); if (p >= 0) a.splice(p, 1); else a.push(v); }
  disegna(false, true);
});
$("#bElenco").innerHTML = icon("list") + "Elenco";
$("#bPipeline").innerHTML = icon("columns") + "Pipeline";
$("#schX").innerHTML = icon("x");
function aggiornaDati() { var t = "Dati Mokapen al " + it(M.dati_al) + " · " + deals.length + " deal" + (nuovi.length ? " (" + nuovi.length + " nuovi)" : ""); $("#dati").textContent = t; $("#titolo").title = t; }
aggiornaDati();
$("#rDeal").innerHTML = icon("deal"); $("#rContatti").innerHTML = icon("persone"); $("#rAziende").innerHTML = icon("azienda");
/* 29/11: due aree ancora inattive nella colonna di sinistra: Vivaio (sopra Deal) e Impostazioni (in fondo; per tutti, contenuti solo dell'amministratore) */
if (!ICONS.pianta) ICONS.pianta = '<path d="M12 21v-8"/><path d="M12 13c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6z"/><path d="M12 11c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6z"/>';
$("#rVivaio").innerHTML = icon("pianta"); $("#rImpost").innerHTML = icon("settings");
$("#bBacheca").innerHTML = icon("board") + "Bacheca";
$("#nuovo").innerHTML = icon("plus") + '<span class="lab">Nuovo deal</span>';

/* ---- elenco */
var COLS = [["titolo", "Deal"], ["az", "Azienda"], ["ct", "Contatti"], ["pl", "Pipeline"], ["stato", "Stato"], ["gg", "Nello stato"], ["resp", "Resp."], ["scad", "Scadenza"], ["agg", "Aggiornato"]];
function valOrd(d, k) {
  if (k === "titolo") return d.titolo.toLowerCase();
  if (k === "az") return (d.az[0] || "").toLowerCase();
  if (k === "ct") return (d.ct[0] || "").toLowerCase();
  if (k === "pl") return d.pl.join(",");
  if (k === "gg") { var g = giorniStato(d, pRif(d)); return g == null ? -1 : g; }
  if (k === "scad") return d.scad || "9999";
  if (k === "agg") return d.agg || "";
  if (k === "stato") return Math.min.apply(null, stati(d, ctx()).map(function (x) { return statiTutti().indexOf(x); }));
  return (d[k] || "").toString().toLowerCase();
}
function tagStato(s) { return '<span class="tag ' + TIPO[s] + '">' + esc(s) + "</span>"; }
function scadH(d) { return d.scad ? '<span class="dt-scad ' + (d.scad < OGGI ? "pass" : "") + '">' + it(d.scad) + "</span>" : ""; }
/* ---- raggruppamenti (stesso motore per elenco e bacheca) */
var MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
function mese(x) { return function (d) { return [d[x] ? d[x].slice(0, 7) : ""]; }; }
var CAMPIG = {
  stato: { n: "Stato", val: function (d) { return stati(d, ctx()); }, tutti: function () { return S.pip ? statiP(S.pip) : statiTutti(); } },
  esito: { n: "Esito", val: function (d) { return [esito(d, ctx())]; }, tutti: function () { return ["aperto", "vinto", "perso"]; } },
  resp: { n: "Responsabile", val: function (d) { return [d.resp || ""]; }, tutti: function () { return M.utenti.map(function (u) { return u.nome; }); } },
  pip: { n: "Pipeline", val: function (d) { return d.pl; }, tutti: function () { return pipNomi(); } },
  cat: { n: "Categoria della pipeline", val: function (d) { return uniq(d.pl.map(catP)); }, tutti: function () { return catNomi(); } },
  az: { n: "Azienda", val: function (d) { return d.az; } },
  ct: { n: "Contatto", val: function (d) { return d.ct; } },
  origine: { n: "Origine", val: function (d) { return [d.origine || ""]; } },
  tag: { n: "Etichetta", val: function (d) { return d.tag || []; } },
  scad: { n: "Scadenza (mese)", val: mese("scad") },
  creato: { n: "Creazione (mese)", val: mese("creato") },
  agg: { n: "Aggiornamento (mese)", val: mese("agg") }
};
/* scelte salvate che puntano a campi non più esistenti (es. la vecchia priorità) tornano al valore di base */
["elenco", "bacheca"].forEach(function (k) { S.gr[k] = S.gr[k].map(function (c) { return c && !CAMPIG[c] ? "" : c; }); });
if (!COLS.some(function (c) { return c[0] === S.ord; })) { S.ord = "agg"; S.dir = -1; }
var CAMPI_MOD = { resp: 1 };   // si cambiano trascinando; «stato» solo con una pipeline scelta
function modificabile(c) { return !!CAMPI_MOD[c] || (c === "stato" && !!S.pip); }
function haVal(d, c, k) { var v = CAMPIG[c].val(d); return v.length ? v.indexOf(k) >= 0 : k === ""; }
function etich(c, k) {
  if (k === "") return { stato: "— senza stato —", resp: "— senza responsabile —", origine: "— senza origine —", scad: "— senza scadenza —", creato: "— senza data —", agg: "— senza data —" }[c] || "— senza " + CAMPIG[c].n.toLowerCase() + " —";
  if (c === "scad" || c === "creato" || c === "agg") { var p = k.split("-"); return MESI[+p[1] - 1] + " " + p[0]; }
  if (c === "esito") return k.charAt(0).toUpperCase() + k.slice(1);
  return k;
}
function chiavi(l, c, soloPresenti) {   // i gruppi di un campo: quelli fissi (stati, utenti…) anche se vuoti, gli altri solo se presenti; «senza valore» in fondo
  var F = CAMPIG[c], pres = {}; l.forEach(function (d) { var v = F.val(d); if (!v.length) pres[""] = 1; v.forEach(function (x) { pres[x] = 1; }); });
  var base = (F.tutti && !soloPresenti) ? F.tutti() : (F.tutti ? F.tutti().filter(function (x) { return pres[x]; }) : []);
  var altri = Object.keys(pres).filter(function (x) { return x !== "" && base.indexOf(x) < 0; }).sort(function (a, b) { return a.localeCompare(b, "it"); });
  var r = base.concat(altri); if (pres[""]) r.push(""); return r;
}
var ordCol = {}; try { ordCol = JSON.parse(localStorage.getItem("crm_ordcol") || "{}") || {}; } catch (e) { ordCol = {}; }
function salvaOrdCol() { try { localStorage.setItem("crm_ordcol", JSON.stringify(ordCol)); } catch (e) {} }
function ordinaCol(c, K) {   // l'ordine delle colonne della bacheca è libero: quello scelto trascinando, poi le altre
  var o = ordCol[c]; if (!o) return K; var pos = {}; o.forEach(function (x, i) { pos[x] = i; });
  return K.map(function (x, i) { return [x, i]; }).sort(function (a, b) { var p = pos[a[0]] === undefined ? 1e9 : pos[a[0]], q = pos[b[0]] === undefined ? 1e9 : pos[b[0]]; return (p - q) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
}
function opzioniGr(sel, val, vuoto, escludi) {
  sel.innerHTML = (vuoto ? '<option value="">' + vuoto + "</option>" : "") + Object.keys(CAMPIG).filter(function (c) { return [].concat(escludi).indexOf(c) < 0; }).map(function (c) { return '<option value="' + c + '">' + CAMPIG[c].n + "</option>"; }).join("");
  sel.value = val;
}
function riempiGr() {
  var bac = S.vista === "bacheca", g = S.gr[bac ? "bacheca" : "elenco"];
  $("#lg1").textContent = bac ? "Colonne per" : "Raggruppa per"; $("#lg2").textContent = bac ? "Raggruppa per" : "Poi per";
  opzioniGr($("#g1"), g[0], bac ? "" : "Nessuno (elenco piatto)", bac ? ["stato"] : "");
  $("#g1").value = g[0];
  opzioniGr($("#g2"), g[1], bac ? "Nessun raggruppamento" : "Nessuno", bac ? [g[0], "stato"] : g[0]); $("#g2").disabled = !bac && !g[0];
}

function rigaElenco(d) {
  return '<tr class="' + sc(d).trim() + '"' + sTit(d) + ' data-id="' + d.id + '" tabindex="0"><td class="t">' + esc(d.titolo) + '</td><td class="cut" title="' + esc(d.az.join(", ")) + '">' + esc(d.az.join(", ")) +
    '</td><td class="cut sec" title="' + esc(d.ct.join(", ")) + '">' + esc(d.ct.join(", ")) + "</td><td>" + d.pl.map(function (p) { return '<span class="tag pip">' + esc(p) + "</span>"; }).join("") +
    "</td><td>" + stati(d, ctx()).map(tagStato).join(" ") + "</td><td>" + (ggH(d, pRif(d)) || "—") + "</td><td>" + esc(sigla[d.resp] || d.resp) + "</td><td>" + scadH(d) + '</td><td class="num">' + esc(it(d.agg)) + "</td></tr>";
}
function rigaGr(chiave, liv, testo, n) {
  var ch = S.chiusi[chiave];
  return '<tr class="gh' + (liv === 2 ? " gh2" : "") + '" data-gk="' + esc(chiave) + '" tabindex="0" aria-expanded="' + !ch + '"><td colspan="' + COLS.length + '">' + icon(ch ? "chevR" : "down", "ic sm") + esc(testo) + '<span class="n">' + n + "</span></td></tr>";
}
function disegnaElenco(l) {
  if (!l.length) { $("#vElenco").innerHTML = '<div class="empty"><b>Nessun deal con questi filtri.</b>Prova a togliere un filtro.<div><button id="azz2">Azzera filtri</button></div></div>'; return 0; }
  l = l.slice().sort(function (a, b) { var x = valOrd(a, S.ord), y = valOrd(b, S.ord); return (x < y ? -1 : x > y ? 1 : 0) * S.dir; });
  var h = '<table class="tab"><thead><tr>' + COLS.map(function (c) {
    return '<th data-o="' + c[0] + '"' + (S.ord === c[0] ? ' aria-sort="' + (S.dir > 0 ? "ascending" : "descending") + '"' : "") + ">" + c[1] + (S.ord === c[0] ? icon(S.dir > 0 ? "up" : "down", "ic sm") : "") + "</th>";
  }).join("") + "</tr></thead><tbody>", g1 = S.gr.elenco[0], g2 = g1 ? S.gr.elenco[1] : "", righe = 0;
  var rows = function (s) { righe += s.length; return s.map(rigaElenco).join(""); };
  if (!g1) h += rows(l);
  else chiavi(l, g1, true).forEach(function (k1) {
    var s1 = l.filter(function (d) { return haVal(d, g1, k1); }), c1 = "1|" + g1 + "|" + k1;
    h += rigaGr(c1, 1, etich(g1, k1), s1.length);
    if (!g2) { if (S.chiusi[c1]) righe += s1.length; else h += rows(s1); return; }
    if (S.chiusi[c1]) { chiavi(s1, g2, true).forEach(function (k2) { righe += s1.filter(function (d) { return haVal(d, g2, k2); }).length; }); return; }
    chiavi(s1, g2, true).forEach(function (k2) {
      var s2 = s1.filter(function (d) { return haVal(d, g2, k2); }), c2 = "2|" + g1 + "|" + k1 + "|" + g2 + "|" + k2;
      h += rigaGr(c2, 2, etich(g2, k2), s2.length);
      if (S.chiusi[c2]) righe += s2.length; else h += rows(s2);
    });
  });
  $("#vElenco").innerHTML = h + "</tbody></table>"; return righe;
}

/* ---- pipeline */
function defCmp(a, b) { return (b.agg || "") < (a.agg || "") ? -1 : 1; }
function colAll(p, s) {   // tutti i deal di una colonna, nell'ordine scelto (o di default)
  var l = deals.filter(function (d) { return d.pl.indexOf(p) >= 0 && st(d, p) === s; }).sort(defCmp), o = ord[p + "|" + s];
  if (o) { var pos = {}; o.forEach(function (id, i) { pos[id] = i; }); l.sort(function (a, b) { var x = pos[a.id] === undefined ? 1e9 : pos[a.id], y = pos[b.id] === undefined ? 1e9 : pos[b.id]; return (x - y) || defCmp(a, b); }); }
  return l;
}
function disegnaPipeline(l) {
  var p = S.pip, vis = {}; l.forEach(function (d) { vis[d.id] = 1; });
  var h = '<div class="board">';
  statiP(p).forEach(function (s, ix) {
    var cl = colAll(p, s).filter(function (d) { return vis[d.id]; });
    h += '<div class="col ' + TIPO[s] + (ix === 0 && TIPO[s] === "aperto" ? " pros" : "") + '" data-s="' + esc(s) + '"><div class="col-h"><span>' + esc(s) + '</span><span class="col-r"><span class="n">' + cl.length + '</span><button class="icon piu" data-nuovo-stato="' + esc(s) + '" aria-label="Nuovo deal in ' + esc(s) + '" title="Nuovo deal in questa colonna">' + icon("plus") + '</button></span></div><div class="cards">';
    if (!cl.length) h += '<div class="hint">Trascina qui un deal</div>';
    cl.forEach(function (d) {
      var mosso = mod[d.id] && mod[d.id][p] !== undefined;
      h += '<div class="block card' + (TIPO[s] === "perso" ? " perso" : "") + etC(d, p) + (mosso ? " pending" : "") + sc(d) + '"' + sTit(d) + ' draggable="true" tabindex="0" data-id="' + d.id + '" style="--c:' + "var(--c-text-3)" + '">' +
        cardCorpo(d, p) + "</div>";
    });
    h += "</div></div>";
  });
  $("#vPipeline").innerHTML = h + "</div>";
}

/* ---- bacheca: colonne (1° raggruppamento) e corsie (2°) per un campo scelto */
function disegnaBacheca(l) {
  var g1 = S.gr.bacheca[0] || "resp", g2 = S.gr.bacheca[1] || "";
  var K1 = ordinaCol(g1, chiavi(l, g1)), K2 = g2 ? chiavi(l, g2) : [null], righe = 0, ed1 = modificabile(g1);
  var h = '<div class="bac' + (g2 ? "" : " uno") + '" style="--n:' + K1.length + '">';
  K1.forEach(function (k) {
    var n = l.filter(function (d) { return haVal(d, g1, k); }).length, t = g1 === "stato" ? TIPO[k] : g1 === "esito" ? k : "";
    var nuovoBtn = (g1 === "stato" || g1 === "resp" || g1 === "pip") && k !== "" ? '<button class="icon piu" data-nuovo-g="' + g1 + '" data-k="' + esc(k) + '" aria-label="Nuovo deal in ' + esc(etich(g1, k)) + '" title="Nuovo deal qui">' + icon("plus") + "</button>" : "";
    h += '<div class="col-h bac-h" draggable="true" data-k="' + esc(k) + '" title="Trascina per spostare la colonna"><span>' + esc(etich(g1, k)) + '</span><span class="col-r"><span class="n">' + n + "</span>" + nuovoBtn + "</span></div>";
  });
  K2.forEach(function (k2) {
    var sl = g2 ? l.filter(function (d) { return haVal(d, g2, k2); }) : l;
    if (g2) h += '<div class="lane-h">' + esc(etich(g2, k2)) + ' <span class="n">' + sl.length + "</span></div>";
    K1.forEach(function (k1) {
      var cl = sl.filter(function (d) { return haVal(d, g1, k1); }).sort(defCmp); righe += cl.length;
      h += '<div class="cell" data-g="' + esc(k1) + '" data-l="' + esc(k2 == null ? "" : k2) + '"><div class="cards">';
      if (!cl.length) h += '<div class="hint vuoto">' + (modificabile(g1) || (g2 && modificabile(g2)) ? "Trascina qui un deal" : "Nessun deal") + "</div>";
      cl.forEach(function (d) {
        var perso = esito(d, ctx()) === "perso";
        h += '<div class="block card' + (perso ? " perso" : "") + etC(d, pRif(d)) + sc(d) + '"' + sTit(d) + ' draggable="true" tabindex="0" data-id="' + d.id + '" style="--c:' + "var(--c-text-3)" + '">' +
          cardCorpo(d, pRif(d)) + "</div>";
      });
      h += "</div></div>";
    });
  });
  for (var si = 0; si <= K1.length; si++) h += '<i class="bac-sep' + (si === 0 || si === K1.length ? " ext" : "") + '" style="--i:' + si + '"></i>';
  $("#vBacheca").innerHTML = h + "</div>"; return righe;
}

function dData(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }

/* ---- nuovo deal (da ogni vista) */
var nd = $("#nuovoD"), nf = $("#nuovoF"), nbar = $("#nuovoBar"), NF = nf.elements;
makeDraggable(nd);
$("#nuovoX").innerHTML = icon("x");
function elenca(s) { return s.split(";").map(function (x) { return x.trim(); }).filter(Boolean); }
function riempiStatiNuovo(pref) { var l = statiP(NF.pip.value); NF.stato.innerHTML = optS(l); NF.stato.value = l.indexOf(pref) >= 0 ? pref : l[0]; }
NF.pip.addEventListener("change", function () { riempiStatiNuovo(NF.stato.value); });
function apriNuovo(pre) {
  if (window.CRM_UT && !CRM_UT.puoCreareDeal()) { toast("Non puoi creare deal: chiedi al responsabile del programma."); return; }   // 30/11 (profili)
  pre = pre || {};
  var pipOk = pipNomi().filter(function (p) { return !window.CRM_ACC || CRM_ACC.puoCreareIn(p); });   // 2/12 (voce 64, A4): solo dove può creare deal
  if (!pipOk.length) { toast(window.CRM_UT && CRM_UT.puoPipeline(null) ? "Per creare un deal ti serve prima una tua pipeline: creala da «Gestisci pipeline» (la rotellina), poi crea il deal lì."   // 2/12 (Paolo): avvisare chi, come Ben, crea deal solo nelle sue pipeline
    : "Non c'è una pipeline dove tu possa creare deal: chiedi al responsabile del programma.", null, 10000); return; }
  opts(NF.pip, pipOk, ""); opts(NF.resp, M.utenti.map(function (u) { return u.nome; }), "—");
  NF.titolo.value = ""; NF.titolo.setCustomValidity(""); NF.az.value = NF.ct.value = NF.origine.value = NF.desc.value = "";
  NF.pip.value = pipOk.indexOf(pre.pip || S.pip) >= 0 ? (pre.pip || S.pip) : pipOk[0]; riempiStatiNuovo(pre.stato); NF.resp.value = pre.resp || ""; NF.scad.value = pre.scad || "";
  nbar.hidden = true; nd.style.left = nd.style.top = ""; nd.classList.add("center");
  NCK = null; $("#nuovoChk").hidden = true; var dlA = $("#nAzL"); if (dlA) dlA.innerHTML = (ANAG() ? ANAG().aziende() : []).map(function (x) { return '<option value="' + esc(x[1]) + '">'; }).join("");   // 1/12
  if (!nd.open) openDialog(nd); else NF.titolo.focus();
  guardClose(nd, nf, nbar);
}
nd.addEventListener("close", function () { nbar.hidden = true; });
$("#nuovoX").addEventListener("click", function () { nd.tryClose(); });
$("#nuovoAnn").addEventListener("click", function () { nd.close(); });
$("#nBarNo").addEventListener("click", function () { nd.close(); });
$("#nBarCont").addEventListener("click", function () { nbar.hidden = true; NF.titolo.focus(); });
$("#nBarSi").addEventListener("click", function () { nf.requestSubmit(); });
NF.titolo.addEventListener("input", function () { NF.titolo.setCustomValidity(""); });
nf.addEventListener("submit", function (e) {
  e.preventDefault();
  if (!NF.titolo.value.trim()) { NF.titolo.setCustomValidity("Scrivi il titolo del deal"); NF.titolo.reportValidity(); NF.titolo.focus(); nbar.hidden = true; return; }
  if (!nuovoVerifica()) { nbar.hidden = true; return; }   // 1/12: azienda e contatti (domande prima di creare)
  var stato = NF.stato.value, t = TIPO[stato];
  if (t === "aperto") { creaDeal(); nd.close(); return; }
  chiediChiusura({ deal: { titolo: NF.titolo.value.trim() }, tipo: t, stato: stato, ok: function (dati) { creaDeal(dati); nd.close(); } });
});
/* 1/12 (Paolo): prima di creare un deal. Una sola azienda. Senza azienda o senza contatto: conferma («Sì, lo so» / «No»).
   Con azienda e contatti non ancora legati a lei: a quali contatti associarla (le aziende di oggi di ognuno accanto al nome).
   I nomi che corrispondono a schede esistenti si scrivono come quelle (stesse maiuscole), gli altri diventano schede nuove. */
var NCK = null;
function nuovoChk(html) { var c = $("#nuovoChk"); c.innerHTML = html; c.hidden = !html; if (html) c.scrollIntoView({ block: "nearest" }); }
["az", "ct"].forEach(function (n) { NF[n].addEventListener("input", function () { NCK = null; nuovoChk(""); }); });
function nuovoVerifica() {
  var A = ANAG(), az = elenca(NF.az.value), ct = elenca(NF.ct.value);
  if (az.length > 1) { nuovoChk('<p><strong>Una sola azienda per deal.</strong> Lasciane una nel campo «Azienda».</p>'); NF.az.focus(); return false; }
  NCK = NCK || {}; NCK.az = az.map(function (x) { return (A && A.trovaAz(x)) || x; }); NCK.ct = ct.map(function (x) { return (A && A.trovaCt(x, "")) || x; });
  if (!az.length && !ct.length && NF.stato.value !== primoStato(NF.pip.value)) { NCK = null; nuovoChk('<p><strong>Senza azienda e senza contatto un deal può nascere solo in «' + esc(primoStato(NF.pip.value)) + '».</strong> Scegli quello stato, oppure scrivi un\'azienda o un contatto.</p>'); NF.stato.focus(); return false; }   // 11/12 (Paolo)
  if (!NCK.vuotiOk && (!az.length || !ct.length)) {
    var manca = !az.length && !ct.length ? "né un'azienda né un contatto" : !az.length ? "un'azienda" : "un contatto";
    nuovoChk('<p><strong>Non hai associato ' + manca + ' a questo deal.</strong> Vuoi crearlo lo stesso?</p><div class="sosp-btns"><button type="button" class="primary" data-nck="vuoti">Sì, lo so: crea il deal</button><button type="button" data-nck="torna">No, torno al modulo</button></div>');
    return false;
  }
  if (!NCK.legOk && NCK.az.length === 1 && NCK.ct.length && A) {
    var a = NCK.az[0], cs = NCK.ct.filter(function (c) { return !A.legato(a, c); });
    if (cs.length) {
      NCK.cs = cs;
      nuovoChk('<p><strong>Vuoi associare i contatti anche all\'azienda «' + esc(A.nome("az", a)) + '»?</strong></p><div class="sp-c">' + cs.map(function (c) { var l = A.aziendeDi(c); return '<label class="chk-r"><input type="checkbox" data-nck-c value="' + esc(c) + '" checked><span><b>' + esc(A.nome("ct", c)) + '</b> <span class="hint">· oggi: ' + (l.length ? esc(l.map(function (x) { return A.nome("az", x); }).join(", ")) : "nessuna azienda") + "</span></span></label>"; }).join("") +
        '</div><div class="sosp-btns"><button type="button" class="primary" data-nck="lega">Associa i selezionati e crea</button><button type="button" data-nck="nessuno">Nessuno: crea il deal</button></div>');
      return false;
    }
  }
  return true;
}
$("#nuovoChk").addEventListener("click", function (e) {
  var b = e.target.closest("[data-nck]"); if (!b || !NCK) return; var k = b.dataset.nck;
  if (k === "torna") { nuovoChk(""); (elenca(NF.az.value).length ? NF.ct : NF.az).focus(); return; }
  if (k === "vuoti") NCK.vuotiOk = true;
  if (k === "lega" || k === "nessuno") { var sel = [].map.call(document.querySelectorAll("#nuovoChk [data-nck-c]:checked"), function (x) { return x.value; }); NCK.leg = {}; (NCK.cs || []).forEach(function (c) { NCK.leg[c] = k === "lega" && sel.indexOf(c) >= 0; }); NCK.legOk = true; }
  nuovoChk(""); nf.requestSubmit();
});
function nuovoId() { var max = 0; nuovi.forEach(function (x) { var m = /^NUOVO-(\d+)$/.exec(x.id); if (m) max = Math.max(max, +m[1]); }); return "NUOVO-" + ("00" + (max + 1)).slice(-3); }   // 29/11: conta tutti i deal creati (anche nascosti a questo utente o eliminati), così un id non si ripete
function creaDeal(chiu) {
  var now = new Date(), ts = iso(now) + " " + ("0" + now.getHours()).slice(-2) + ":" + ("0" + now.getMinutes()).slice(-2), pip = NF.pip.value, stato = NF.stato.value, scad = NF.scad.value;
  var d = { id: nuovoId(), _nuovo: true, idm: "", titolo: NF.titolo.value.trim(), az: NCK && NCK.az ? NCK.az.slice() : elenca(NF.az.value), ct: NCK && NCK.ct ? NCK.ct.slice() : elenca(NF.ct.value), resp: NF.resp.value, collab: [], stato: stato, esito: TIPO[stato],
    origine: NF.origine.value.trim(), tag: [], pl: [pip], creato: ts, agg: ts, fine: "", desc: NF.desc.value.trim(), azioni: [], scad: scad || "", creato_da: window.CRM_UT ? CRM_UT.ioId() : "" };
  if (scad) d.azioni.push({ t: "scadenza", s: "aperta", x: "Scadenza", d: scad });
  var An = ANAG();   // 11/12: le schede di azienda e contatti scritti qui nascono subito (prima il salvataggio online li cercava e si bloccava)
  if (An && An.assicura) { var nk = {}; d.az = d.az.map(function (k) { return An.assicura("az", k, d); }); d.ct = d.ct.map(function (k) { var x = An.assicura("ct", k, d); nk[k] = x; return x; });
    if (NCK && NCK.leg) { var lg = {}; Object.keys(NCK.leg).forEach(function (c) { lg[nk[c] || c] = NCK.leg[c]; }); NCK.leg = lg; } }
  deals.push(d); prepara(d); nuovi.push(d); salvaNuovi(); aggiornaDati();
  if (NCK && NCK.leg && ANAG() && d.az.length === 1) Object.keys(NCK.leg).forEach(function (c) { ANAG().lega(d.az[0], c, NCK.leg[c]); });   // 1/12: risposte alla domanda sull'azienda
  NCK = null;
  if (chiu) { chius[d.id] = chiu; salvaChius(); }
  if (S.vista === "pipeline" && S.pipP !== pip) { S.pipP = pip; S.amb = pip; salvaAmb(); }
  var azz = false;
  if (S.vista === "pipeline") S.pipP = pip; else if (S.fl.pip.length && S.fl.pip.indexOf(pip) < 0) { S.fl.pip = []; azz = true; }
  S.pip = S.vista === "pipeline" ? pip : (S.fl.pip.length === 1 ? S.fl.pip[0] : "");
  if (filtrati().indexOf(d) < 0) { S.fl.sta = []; S.fl.res = []; S.q = ""; S.fl.esi = ["aperto"]; S.esiP = []; $("#fQ").value = ""; azz = true; }
  if (filtrati().indexOf(d) < 0) { S.fl.esi = []; S.esiP = []; }
  disegna();
  var el = elDi(d.id); if (el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
  scheda(d.id);
  toast("«" + d.titolo + "» creato" + (azz ? " (filtri tolti per mostrarlo)" : ""), function () {
    var i = deals.indexOf(d); if (i >= 0) deals.splice(i, 1); i = nuovi.indexOf(d); if (i >= 0) nuovi.splice(i, 1);
    salvaNuovi(); delete mod[d.id]; salva(); delete chius[d.id]; salvaChius(); delete quando[d.id]; salvaQuando(); aggiornaDati(); if (aperto === d.id) dlg.close(); disegna();
  });
}

var ultVista = null;
function disegna(cambioVista, cercato) {
  if (ultVista !== null && S.vista !== ultVista && typeof dlg !== "undefined" && dlg.open) dlg.tryClose();   // cambiando visualizzazione l'anteprima del deal si chiude
  ultVista = S.vista;
  var v = S.vista, el = v === "elenco", pipe = v === "pipeline", bac = v === "bacheca", righe = -1;
  riempiChk(); riempiAmb();
  $("#vElenco").hidden = !el; $("#vPipeline").hidden = !pipe; $("#vBacheca").hidden = !bac; $("#grp").hidden = !(el || bac); if (el || bac) riempiGr();
  document.querySelectorAll("#vista button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === v); });
  var l = filtrati();
  $("#conta").innerHTML = "<b>" + l.length + "</b> deal" + (pipe ? (S.amb ? "" : '<span class="in-p"> in ' + esc(S.pip) + "</span>") : (S.fl.esi.length ? " (" + S.fl.esi.map(function (x) { return { aperto: "aperti", vinto: "vinti", perso: "persi" }[x]; }).join(", ") + ")" : ""));
  var vb = $("#vBacheca"), bs = [vb.scrollLeft, vb.scrollTop];
  var board = $(".board"), sx = board ? board.scrollLeft : 0, sy = {};
  document.querySelectorAll(".col").forEach(function (c) { sy[c.dataset.s] = c.querySelector(".cards").scrollTop; });
  if (el) righe = disegnaElenco(l); else if (bac) righe = disegnaBacheca(l); else disegnaPipeline(l);
  if (bac && !cambioVista) { vb.scrollLeft = bs[0]; vb.scrollTop = bs[1]; }
  if (bac && (cercato || cambioVista)) {   // come nella pipeline: la prima colonna con un risultato diventa la prima a sinistra
    var hh = [].slice.call(vb.querySelectorAll(".bac-h")).filter(function (h) { return [].slice.call(vb.querySelectorAll(".cell")).some(function (c) { return c.dataset.g === h.dataset.k && c.querySelector(".card"); }); })[0];
    if (hh) vb.scrollTo({ left: leftDi(hh, vb), behavior: (matchMedia("(prefers-reduced-motion: reduce)").matches || !cercato) ? "auto" : "smooth" });
  }
  if (righe > l.length) $("#conta").innerHTML += " · " + righe + (el ? " righe" : " carte");
  if (pipe) {
    // la pipeline scelta è sempre un filtro: ricerca, pipeline, responsabile e azzera portano alla prima colonna con risultati
    var b2 = $(".board"), attivo = true; b2.classList.toggle("coda", attivo); b2.scrollLeft = sx;
    document.querySelectorAll(".col").forEach(function (c) { c.querySelector(".cards").scrollTop = sy[c.dataset.s] || 0; });
    if (cercato || cambioVista) {   // ricerca, filtro, apertura della pipeline o cambio di pipeline: la prima colonna con un risultato diventa la prima a sinistra
      var pc = attivo ? [].slice.call(b2.querySelectorAll(".col")).filter(function (c) { return c.querySelector(".card"); })[0] : b2.querySelector(".col");
      if (!pc) pc = b2.querySelector(".col");
      if (pc) b2.scrollTo({ left: pc.getBoundingClientRect().left - b2.getBoundingClientRect().left + b2.scrollLeft, behavior: (matchMedia("(prefers-reduced-motion: reduce)").matches || !cercato) ? "auto" : "smooth" });
    }
  }
  if (cambioVista) { var t = el ? $("#vElenco") : bac ? $("#vBacheca") : $("#vPipeline"); t.classList.remove("swap-in"); void t.offsetWidth; t.classList.add("swap-in"); }
  $("#navCol").hidden = !(pipe || bac); $("#stile").hidden = $("#navInizio").hidden = bac; progresso(); navStato(); evidenzia(); agganciaScheda(false); segnoFiltri($("#menuToggle"), (!pipe && S.fl.cat.length ? 1 : 0) + (!pipe && S.fl.pip.length ? 1 : 0) + (S.fl.sta.length ? 1 : 0) + (S.fl.res.length ? 1 : 0) + (pipe ? (S.esiP.length ? 1 : 0) : (S.fl.esi.join() !== "aperto" ? 1 : 0)));   // filtri diversi da quelli di partenza (Esito: «Aperti» in Elenco e Bacheca, «Tutti» in Pipeline)
  var n = nMod(), nn = nuovi.length, parti = [];
  if (n) parti.push(n + (n === 1 ? " spostamento" : " spostamenti")); if (nn) parti.push(nn + (nn === 1 ? " deal nuovo" : " deal nuovi"));
  $("#bar").hidden = !parti.length || !!window.CRM_DB; $("#azzMod").hidden = !n;   // 30/11: online tutto è già nel database, la barra «solo in questo browser» non serve
  $("#barT").textContent = parti.join(" e ") + " solo in questo browser: non sono ancora nel file Excel.";
  try { history.replaceState(null, "", "#" + v); localStorage.setItem("crm_vista", JSON.stringify({ vista: S.vista, pipP: S.pipP, fl: S.fl })); } catch (e) {}
}

/* ---- spostare un deal di stato (trascinamento, menu, scheda) */
function clona(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
function notaFailId(d, m) { return window.CRM_AZ && window.CRM_AZ.notaFail ? window.CRM_AZ.notaFail(d.id, m) : ""; }
function applicaChius(d, r) {
  if (r && r.forz && !r.forzId) r.forzId = registraForz(d, r.forz);
  if (r && r.canc) delete chius[d.id];
  else if (r && r.dati) { if (r.dati.nota) { delete r.dati.nota; var id = notaFailId(d, r.dati.m); if (id) r.dati.az = id; } chius[d.id] = r.dati; }   // un fail messo a mano registra la descrizione anche come nota
  salvaChius();
}
function ripristinaChius(d, c0) {
  var cur = chius[d.id]; if (cur && cur.az && (!c0 || c0.az !== cur.az) && window.CRM_AZ && window.CRM_AZ.elimina) window.CRM_AZ.elimina(cur.az);
  if (c0) chius[d.id] = c0; else delete chius[d.id]; salvaChius();
}
/* ---- avvisi: cambiare lo stato di un deal già vinto/perso, o riportare in Prospect un deal con messaggi già inviati, chiede conferma; se confermi, la forzatura viene registrata */
var forzLog = []; try { forzLog = JSON.parse(localStorage.getItem("crm_forzature") || "[]") || []; } catch (e) { forzLog = []; }
function salvaForz() { try { localStorage.setItem("crm_forzature", JSON.stringify(forzLog)); } catch (e) {} }
function nUscita(d) { return window.CRM_AZ && window.CRM_AZ.contattati ? window.CRM_AZ.contattati(d.id) : []; }   // comunicazioni già avvenute, in uscita o ricevute
function prospectDi(p) { var l = defP(p).stati; return l.length ? l[0].n : ""; }   // il Prospect è sempre il primo stato della pipeline (si può rinominare)
function avvisi(d, p, nuovo) {
  var prima = st(d, p), r = []; if (prima === nuovo) return r; var tp = TIPO[prima];
  if (tp === "vinto" || tp === "perso") r.push({ k: "chiuso", tp: tp, prima: prima });
  if (nuovo === prospectDi(p)) { var u = nUscita(d); if (u.length) r.push({ k: "prospect", n: u.length, ult: u[0] }); }
  return r;
}
var avD = $("#avD"), avCtx = null; makeDraggable(avD); $("#avX").innerHTML = icon("x");
function mostraAv(h, lab, ok, ko, nota) {   // finestra «Attenzione»: spiega il rischio e chiede sempre il motivo, che resta nello storico come «Revisione»
  avCtx = { ok: ok, ko: ko, fatto: false };
  h += '<label class="av-m">Spiega cosa è successo e perché <span class="hint">(obbligatorio)</span><textarea id="avM" rows="3" maxlength="400" placeholder="Es.: il cliente ci ha richiamato dopo il rifiuto e vuole ripartire"></textarea></label><p class="hint">' + (nota || "Resterà nello storico del deal come «Revisione» e non si potrà modificare.") + '</p><div class="buttons"><span class="spacer"></span><button type="button" id="avNo">Rinuncia</button><button type="button" class="danger-solid" id="avSi" disabled>' + esc(lab) + "</button></div>";
  $("#avB").innerHTML = h; avD.style.left = avD.style.top = ""; avD.classList.add("center"); openDialog(avD); $("#avM").focus();
}
function confermaAv(h, lab, ok, ko) {   // stessa finestra «Attenzione», ma solo conferma: niente motivo da scrivere
  avCtx = { ok: ok, ko: ko, fatto: false };
  $("#avB").innerHTML = h + '<div class="buttons"><span class="spacer"></span><button type="button" id="avNo">Rinuncia</button><button type="button" class="danger-solid" id="avSi">' + esc(lab) + "</button></div>";
  avD.style.left = avD.style.top = ""; avD.classList.add("center"); openDialog(avD); $("#avNo").focus();
}
function chiediAvviso(d, nuovo, rs, ok, ko) {
  avCtx = { ok: ok, ko: ko, fatto: false }; var h = '<p class="desc">«' + esc(d.titolo) + "» → «" + esc(nuovo) + "»</p>";
  rs.forEach(function (x) {
    if (x.k === "chiuso") h += '<div class="av-r ' + x.tp + '"><strong>' + (x.tp === "vinto" ? '<span class="st-i win">\u2714</span> Il deal è VINTO' : '<span class="st-i fail">\u26D4</span> Il deal è PERSO (fail)') + " (stato «" + esc(x.prima) + "»).</strong><p>" +
      (TIPO[nuovo] === "aperto" ? "Spostarlo in uno stato aperto lo riapre: la trattativa riparte e il motivo " + (x.tp === "vinto" ? "(e la cifra) " : "") + "registrato viene tolto." : "Cambiare stato cambia l'esito della trattativa chiusa: ti chiederò di registrare il nuovo motivo.") + "</p></div>";
    else h += '<div class="av-r prospect"><strong>Il deal ha già ' + x.n + (x.n === 1 ? " comunicazione già registrata (in uscita o ricevuta)" : " comunicazioni già registrate (in uscita o ricevute)") + ".</strong><p>Ultima: " + esc(x.ult) + ". Riportarlo in «" + esc(nuovo) + "» (il Prospect) vuol dire ricominciare da capo una trattativa già avviata: di solito non è quello che serve.</p></div>";
  });
  mostraAv(h, "Confermo: forza lo spostamento", ok, ko);
}
$("#avB").addEventListener("click", function (e) { var c = avCtx; if (!c) return; if (e.target.id === "avSi") { var mt = ($("#avM") ? $("#avM").value : "").trim(); if (!mt && $("#avM")) { $("#avM").focus(); return; } c.fatto = true; avCtx = null; avD.close(); c.ok(mt); } else if (e.target.id === "avNo") avD.close(); });
$("#avB").addEventListener("input", function (e) { if (e.target.id === "avM") $("#avSi").disabled = !e.target.value.trim(); });
$("#avX").addEventListener("click", function () { avD.close(); }); avD.tryClose = function () { avD.close(); };
avD.addEventListener("close", function () { var c = avCtx; avCtx = null; if (c && !c.fatto && c.ko) c.ko(); });
function titoliForz(f) { var tp = TIPO[f.a]; return f.rs.map(function (x) { return x.k === "chiuso" ? (tp === "aperto" ? (x.tp === "vinto" ? "Deal riaperto dopo la vittoria" : "Deal riaperto dopo il fail") : "Esito cambiato su deal chiuso") : "Ritorno in Prospect"; }).join(" · "); }
function registraForz(d, f) {   // ogni forzatura diventa una «Revisione» automatica nello storico del deal, col motivo scritto da chi forza
  var id = window.CRM_AZ && window.CRM_AZ.forzatura ? window.CRM_AZ.forzatura(d.id, { k: f.rs.map(function (x) { return x.k; }).join("+"), titolo: titoliForz(f), da: "«" + f.da + "»", a: "«" + f.a + "»", motivo: f.motivo || "" }) : "";
  forzLog.push({ deal: d.id, da: f.da, a: f.a, q: adesso(), motivi: f.rs.map(function (x) { return x.k; }), az: id }); salvaForz(); return id;
}
function annullaForz(r) { if (!r || !r.forzId) return; if (window.CRM_AZ && window.CRM_AZ.elimina) window.CRM_AZ.elimina(r.forzId); forzLog = forzLog.filter(function (x) { return x.az !== r.forzId; }); salvaForz(); r.forzId = ""; }
/* 11/12 (Paolo): un deal senza azienda e senza contatto può stare solo nel primo stato della pipeline («Prospect») finché qualcuno non gliene mette uno */
function senzaAnag(d) { return !(d.az || []).filter(Boolean).length && !(d.ct || []).filter(Boolean).length; }
function primoStato(p) { return aperteDi(p)[0]; }
var MSG_VUOTO = "Un deal senza azienda e senza contatto può stare solo in «Prospect»: aggiungi prima un'azienda o un contatto.";
function conChiusura(d, p, nuovo, vai, ko) {
  if (senzaAnag(d) && nuovo !== primoStato(p)) { toast(MSG_VUOTO.replace("«Prospect»", "«" + primoStato(p) + "»")); if (ko) ko(); return; }
  var rs = avvisi(d, p, nuovo); if (!rs.length) { conChiusura0(d, p, nuovo, vai, ko, false); return; }
  var da = st(d, p);
  chiediAvviso(d, nuovo, rs, function (motivo) { conChiusura0(d, p, nuovo, function (r) { r = r || {}; r.forz = { da: da, a: nuovo, rs: rs, motivo: motivo }; vai(r); }, ko, true); }, ko);
}
function conChiusura0(d, p, nuovo, vai, ko, senzaRiapri) {   // se il nuovo stato chiude (vinto/perso) chiede motivo e cifra; se riapre un deal chiuso chiede conferma
  var t = TIPO[nuovo], era = TIPO[st(d, p)], c = chius[d.id];
  if (t === "aperto") {
    if (era !== "aperto" && c && senzaRiapri) vai({ canc: true });
    else if (era !== "aperto" && c) chiediChiusura({ deal: d, tipo: "riapri", ok: function () { vai({ canc: true }); }, ko: ko });
    else vai({});
    return;
  }
  chiediChiusura({ deal: d, tipo: t, stato: nuovo, pre: c, ok: function (dati) { if (t === "perso") dati.nota = true; vai({ dati: dati }); }, ko: ko });
}
function sposta(d, p, nuovo) {
  if (ro(d)) { toast(MSG_RO); disegna(); if (aperto === d.id) schedaCorpo(d); return; }
  var prima = st(d, p); if (prima === nuovo) return; var c0 = clona(chius[d.id]);
  conChiusura(d, p, nuovo, function (r) {
    setSt(d, p, nuovo); if (r && r.dati && TIPO[prima] === "aperto") r.dati.pr = prima; applicaChius(d, r); disegna(); if (aperto === d.id) schedaCorpo(d); document.dispatchEvent(new Event("crm-stato"));
    toast("«" + d.titolo + "» spostato in «" + nuovo + "»" + (d.pl.length > 1 ? " (" + p + ")" : ""), function () { setSt(d, p, prima); ripristinaChius(d, c0); annullaForz(r); disegna(); if (aperto === d.id) schedaCorpo(d); document.dispatchEvent(new Event("crm-stato")); });
  }, function () { disegna(); if (aperto === d.id) schedaCorpo(d); document.dispatchEvent(new Event("crm-stato")); });
}
/* trascinamento: sposta (o riordina) e ricorda dove l'hai messo; prima = id del deal davanti al quale va inserito */
function posiziona(d, p, nuovo, prima) {
  if (ro(d)) { toast(MSG_RO); disegna(); return; }
  var vecchio = st(d, p), k = p + "|" + nuovo, snap = JSON.stringify(ord), c0 = clona(chius[d.id]);
  var prec = colAll(p, nuovo).map(function (x) { return x.id; }), lista = prec.filter(function (id) { return id !== d.id; });
  var i = prima ? lista.indexOf(prima) : -1; if (i < 0) lista.push(d.id); else lista.splice(i, 0, d.id);
  if (vecchio === nuovo && prec.join() === lista.join()) return;
  var fai = function (r) {
    ord[k] = lista; salvaOrd(); if (vecchio !== nuovo) { setSt(d, p, nuovo); applicaChius(d, r); }
    disegna(); if (aperto === d.id) schedaCorpo(d);
    toast(vecchio === nuovo ? "«" + d.titolo + "» riordinato" : "«" + d.titolo + "» spostato in «" + nuovo + "»" + (d.pl.length > 1 ? " (" + p + ")" : ""),
      function () { ord = JSON.parse(snap); salvaOrd(); if (vecchio !== nuovo) { setSt(d, p, vecchio); ripristinaChius(d, c0); annullaForz(r); } disegna(); if (aperto === d.id) schedaCorpo(d); });
  };
  if (vecchio === nuovo) fai(); else conChiusura(d, p, nuovo, fai, function () { disegna(); });
}
/* voci «Sposta / Duplica in un'altra pipeline»: ogni pipeline con le sue colonne (usate dal tasto destro e dal pulsante della pipeline nella scheda) */
function subSposta(d, modo, altre) { return altre.map(function (q) {
  var v = aperteDi(q).map(function (s) { return { label: s, run: function () { apriSposta(d, modo, { dest: q, stato: s }); } }; });
  if (modo === "sposta") {   // 4/12 (Paolo): spostare riapre, tranne se lo metti Vinto, Perso o in Standby nella pipeline di arrivo
    var ch = chiusiDi(q); if (ch.length) v.push("-");
    ch.forEach(function (s) { v.push({ label: s, hint: TIPO[s] === "vinto" ? "arriva vinto" : "arriva perso", run: function () { apriSposta(d, modo, { dest: q, stato: s }); } }); });
    v.push({ label: "Standby…", hint: "arriva in standby", run: function () { apriSposta(d, modo, { dest: q, standby: true }); } });
  }
  return { label: q, sub: v }; }); }
/* 4/12 (Paolo): nella scheda il nome della pipeline è un pulsante: apre, lì sotto, il menu delle altre pipeline con le loro colonne */
function menuPipScheda(b, d) {
  var src = b.dataset.plc, altre = pipNomi().filter(function (x) { return x !== src; }), r = b.getBoundingClientRect();
  var ev = { preventDefault: function () {}, clientX: r.left, clientY: r.bottom + 4 };
  if (!altre.length) { openMenu(ev, "Sposta in un'altra pipeline", [{ icon: "move", label: "Nessun'altra pipeline", disabled: true }]); return; }
  openMenu(ev, "Sposta «" + d.titolo + "» in…", subSposta(d, "sposta", altre));
}
function menuDeal(e, d) {
  var items = [{ icon: "open", label: "Apri deal", run: function () { scheda(d.id); } }], src = pSorg(d);
  if (ro(d)) { items.push("-", { icon: "eye", label: "Lo vedi soltanto", disabled: true, hint: "lo modifica il responsabile" }); openMenu(e, d.titolo, items); return; }
  var altre = pipNomi().filter(function (x) { return x !== src; });
  function sub(modo) { return subSposta(d, modo, altre); }
  items.push("-");
  if (altre.length) items.push({ icon: "move", label: "Sposta in un'altra pipeline", sub: sub("sposta") }, { icon: "plus", label: "Duplica in un'altra pipeline", sub: sub("duplica") });
  else items.push(puoPipeline() ? { icon: "move", label: "Nessun'altra pipeline", hint: "creane una", run: function () { apriPip(null); } } : { icon: "move", label: "Nessun'altra pipeline", disabled: true, hint: "le crea il responsabile del programma" });
  if (window.CRM_AZ && window.CRM_AZ.gestisci) items.push({ icon: "flag", label: "Stato", sub: statoSub(d) });
  if (window.CRM_ACC && !CRM_ACC.puoEliminare(d)) items.push("-", { icon: "trash", label: "Elimina…", disabled: true, hint: "lo elimina il responsabile" });   // 2/12 notte: vince il ruolo
  else items.push("-", { icon: "trash", label: "Elimina…", danger: true, run: function () { eliminaDeal(d); } });
  openMenu(e, d.titolo, items);
}
/* sottomenu «Stato» del tasto destro: Standby, Vinto, Perso sull'intero deal, con gli stessi flussi della tendina «Stato del deal» (motivo, cifra, Revisione) */
function statoSub(d) {
  var p = d.pl[0], t = TIPO[st(d, p)], ch = t !== "aperto", sb = !ch && sospeso(d), q = p === NA ? [] : defP(p).stati;
  var ha = function (x) { return q.some(function (s) { return s.t === x; }); };
  var voce = function (k, nome) {
    var att = k === "stb" ? sb : t === k, off = k === "stb" ? ch : (ch || !ha(k));
    var hint = att ? (k === "stb" ? "Attuale · clic per toglierlo" : "Attuale") : ch ? "Deal chiuso" : (k !== "stb" && !ha(k)) ? "Pipeline senza questo stato" : (k === "vinto" ? "Chiede motivo e cifra" : "Chiede il motivo");
    return { label: nome, hint: hint, disabled: off && !(k === "stb" && sb), run: function () { window.CRM_AZ.gestisci(d.id, k); } };
  };
  return [voce("stb", "Standby"), voce("vinto", "Vinto"), voce("perso", "Perso")];
}
/* elimina il deal: conferma, poi sparisce da tutte le viste (con le sue azioni); si può annullare dal messaggio in basso */
function eliminaDeal(d) {
  if (window.CRM_ACC && !CRM_ACC.puoEliminare(d)) { toast("Questo deal lo elimina il responsabile."); return; }
  var n = window.CRM_AZ ? window.CRM_AZ.perDeal(d.id).length : 0, cp = deals.filter(function (x) { return x.copia_di === d.id; }).length;
  mostraAv('<p class="desc">«' + esc(d.titolo) + "» · " + esc(d.pl.join(", ")) + '</p><div class="av-r fail"><strong>Stai per eliminare il deal.</strong><p>Sparisce dall\'elenco, dalla pipeline, dalla bacheca, dall\'area Azioni' + (n ? " insieme alle sue " + n + (n === 1 ? " azione" : " azioni") : "") + " e dai legami con contatti e aziende (che restano)." + (cp ? " Le sue " + cp + (cp === 1 ? " copia resta" : " copie restano") + " al loro posto." : "") + " Subito dopo puoi annullare dal messaggio in basso; più avanti lo ripristini dal cestino.</p></div>", "Sì, elimina il deal", function (m) {
    var i = deals.indexOf(d); if (i < 0) return;
    var io = window.CRM_UT ? CRM_UT.ioId() : "";
    deals.splice(i, 1); elimObj[d.id] = d; elim.push({ id: d.id, q: adesso(), u: io, m: m }); salvaElim();
    var cid = window.CRM_UT ? CRM_UT.cestina({ tipo: "deal", rif: d.id, t: d.titolo, m: m, resp: d.resp, collab: d.collab || [], na: CRM_UT.nonAssegnato(d), cd: d.creato_da || "" }) : "";
    if (aperto === d.id) dlg.close(); var pz = $("#azP"); if (pz && pz.open) pz.close();
    aggiornaDati(); disegna(); document.dispatchEvent(new Event("crm-stato"));
    toast("«" + d.titolo + "» eliminato", function () {
      elim = elim.filter(function (x) { return x.id !== d.id; }); salvaElim(); deals.splice(Math.min(i, deals.length), 0, d); if (cid) CRM_UT.annullaCest(cid);
      aggiornaDati(); disegna(); document.dispatchEvent(new Event("crm-stato"));
    });
  }, null, "Il motivo è obbligatorio: resta nel cestino, con chi ha eliminato il deal e quando.");
}
function ripristinaDeal(id) {   // dal cestino (29/11)
  var e = elim.filter(function (x) { return x.id === id; })[0], d = elimObj[id]; if (!e || !d) return false;
  elim = elim.filter(function (x) { return x.id !== id; }); salvaElim();
  if (!window.CRM_UT || CRM_UT.vede(d)) { deals.push(d); prepara(d); } else nascosti.push(d);
  aggiornaDati(); disegna(); document.dispatchEvent(new Event("crm-stato")); return true;
}

/* ---- scheda deal (finestra che non blocca il resto) */
var dlg = $("#sch"), aperto = null;
var trascinata = false, freccia = document.createElement("div"); freccia.className = "freccia"; document.body.append(freccia);
var VISTA_EL = { elenco: "#vElenco tr", pipeline: "#vPipeline .card", bacheca: "#vBacheca .card" }, VISTA_SEZ = { elenco: "#vElenco", pipeline: "#vPipeline", bacheca: "#vBacheca" };
function elDi(id) { return document.querySelector(VISTA_EL[S.vista] + '[data-id="' + id + '"]'); }
function parteVisibile(el) {   // il pezzo della tessera che si vede davvero (ritagliato dai contenitori che scorrono e dallo schermo)
  var r = el.getBoundingClientRect(), L = Math.max(r.left, 0), T = Math.max(r.top, 0), R = Math.min(r.right, innerWidth), B = Math.min(r.bottom, innerHeight);
  for (var p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
    var cs = getComputedStyle(p);
    if (/auto|scroll|hidden|clip/.test(cs.overflowX + cs.overflowY)) { var q = p.getBoundingClientRect(); L = Math.max(L, q.left); T = Math.max(T, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); }
  }
  return R - L > 1 && B - T > 1 ? { left: L, right: R, top: T, bottom: B } : null;
}
function agganciaScheda(anima) {   // a destra della tessera, se no a sinistra, se no sopra; centrata sul pezzo visibile; sempre dentro lo schermo
  if (!dlg.open || trascinata) return;
  dlg.style.maxHeight = Math.max(240, innerHeight - Math.max(8, $(VISTA_SEZ[S.vista]).getBoundingClientRect().top) - 8) + "px";   // mai più alta dello spazio sotto la barra
  var G = 10, M = 8, Y0 = Math.max(M, ($(VISTA_SEZ[S.vista])).getBoundingClientRect().top), w = dlg.offsetWidth, h = dlg.offsetHeight, el = aperto && elDi(aperto), a = el && parteVisibile(el), x, y, lato = "", cy = 0;
  if (!a) {   // tessera sparita o fuori vista: la scheda resta dov'è, senza freccina (prima volta: al centro)
    freccia.classList.remove("on");
    if (!dlg.style.left) { dlg.style.left = Math.max(M, (innerWidth - w) / 2) + "px"; dlg.style.top = Math.max(M, (innerHeight - h) / 2) + "px"; }
    return;
  }
  cy = (Math.max(a.top, Y0) + Math.min(a.bottom, innerHeight - M)) / 2;   // la scheda non copre la barra degli strumenti
  if (innerWidth - a.right - G - M >= w) { x = a.right + G; lato = "dx"; }
  else if (a.left - G - M >= w) { x = a.left - G - w; lato = "sx"; }
  else x = (a.left + a.right) / 2 - w / 2;
  y = lato ? cy - h / 2 : (a.top - G - h >= Y0 ? a.top - G - h : a.bottom + G);
  x = Math.min(Math.max(M, x), innerWidth - w - M); y = Math.min(Math.max(Y0, y), Math.max(Y0, innerHeight - h - M));
  if (anima) { dlg.classList.add("moving"); freccia.classList.add("moving"); clearTimeout(agganciaScheda.t); agganciaScheda.t = setTimeout(function () { dlg.classList.remove("moving"); freccia.classList.remove("moving"); }, 260); }
  dlg.style.left = x + "px"; dlg.style.top = y + "px";
  if (!lato) { freccia.classList.remove("on"); return; }
  var rel = Math.min(Math.max(cy - y, 18), h - 18), sz = freccia.offsetWidth, testa = dlg.querySelector(".dlg-head");
  freccia.style.left = (lato === "dx" ? x : x + w) - sz / 2 + "px"; freccia.style.top = y + rel - sz / 2 + "px";
  freccia.className = "freccia " + (lato === "dx" ? "sx" : "dx") + (rel < testa.offsetHeight ? " testa" : "") + (freccia.classList.contains("moving") ? " moving" : "") + " on";
}
function evidenzia() {   // il deal di cui si vede la scheda resta leggermente evidenziato (tessera o riga)
  document.querySelectorAll(".sel").forEach(function (x) { x.classList.remove("sel"); });
  if (aperto) document.querySelectorAll('.card[data-id="' + aperto + '"], tr[data-id="' + aperto + '"], .ev[data-id="' + aperto + '"]').forEach(function (x) { x.classList.add("sel"); });
}
makeDraggable(dlg);
dlg.querySelector(".dlg-head").addEventListener("pointerdown", function (e) { if (!e.target.closest("button")) { trascinata = true; freccia.classList.remove("on"); } });
addEventListener("resize", function () { agganciaScheda(false); });
document.addEventListener("scroll", function (e) { if (dlg.open && !dlg.contains(e.target)) requestAnimationFrame(function () { agganciaScheda(false); }); }, true);
/* clic fuori dalla scheda: sul vuoto si chiude (e il clic prosegue); su un'altra tessera passa a quella; i controlli di visualizzazione non la chiudono */
var TILE = "tr[data-id], .card[data-id]", ESENTI = ".toolbar, .cal-bar, #nastro, aside, .ctx, .toast, #bar, dialog, " + TILE;
function suBarra(e) { var t = e.target, r = t.getBoundingClientRect(); return (t.offsetWidth > t.clientWidth && e.clientX - r.left > t.clientWidth) || (t.offsetHeight > t.clientHeight && e.clientY - r.top > t.clientHeight); }
document.addEventListener("pointerdown", function (e) {
  if (!dlg.open || e.button !== 0 || e.target.closest(ESENTI) || suBarra(e)) return;
  dlg.tryClose();
}, true);
/* ---- «Presente in altri deal»: gli altri deal della stessa azienda o dello stesso contatto */
function lcs(a) { return String(a || "").trim().toLowerCase(); }
function condivisi(d, campo) {
  return (d[campo] || []).map(function (nome) {
    var k = lcs(nome); return { nome: nome, deals: deals.filter(function (x) { return x.id !== d.id && (x[campo] || []).some(function (y) { return lcs(y) === k; }); }) };
  }).filter(function (g) { return g.deals.length; });
}
function altriN(d) { var ids = {}; condivisi(d, "az").concat(condivisi(d, "ct")).forEach(function (g) { g.deals.forEach(function (x) { ids[x.id] = 1; }); }); return Object.keys(ids).length; }
function relBtn(d) {
  var n = altriN(d); if (!n) return "";
  return '<button type="button" class="rel-btn" data-rel="1"><span class="rel-t">' + (n === 1 ? "PRESENTE IN 1 ALTRO DEAL" : "PRESENTE IN ALTRI " + n + " DEAL") + '</span><span class="rel-v">visualizza</span></button>';
}
var rd = $("#relD"), relCtx = { id: "", modo: "az" };
makeDraggable(rd); $("#relX").innerHTML = icon("x"); rd.tryClose = function () { rd.close(); };
function relDisegna() {
  var d = byId(relCtx.id); if (!d) return; var m = relCtx.modo, campo = m === "az" ? "az" : "ct", altro = m === "az" ? "ct" : "az";
  var gr = condivisi(d, campo), h = '<div class="az-sw rel-sw" role="group" aria-label="Raggruppa per"><button type="button" data-relm="az" class="' + (m === "az" ? "on" : "") + '">Per azienda</button><button type="button" data-relm="ct" class="' + (m === "ct" ? "on" : "") + '">Per contatto</button></div>';
  if (!gr.length) h += '<p class="hint">Nessun altro deal ' + (m === "az" ? "per questa azienda." : "per questo contatto.") + "</p>";
  gr.forEach(function (g) {
    h += '<h4 class="rel-h">' + esc(g.nome) + ' <span class="hint">· ' + g.deals.length + (g.deals.length === 1 ? " deal" : " deal") + "</span></h4>";
    var per = {}, ord = []; g.deals.forEach(function (x) { x.pl.forEach(function (p) { if (!per[p]) { per[p] = []; ord.push(p); } per[p].push(x); }); });
    ord.sort(function (a, b) { return pipNomi().indexOf(a) - pipNomi().indexOf(b); }).forEach(function (p) {
      h += '<div class="rel-p"><span class="tag pip">' + esc(p) + "</span></div>";
      per[p].forEach(function (x) { h += '<a href="#" class="rel-r" data-apri="' + esc(x.id) + '"><b>' + esc(x.titolo) + '</b><span class="rel-s">' + esc(st(x, p)) + '</span><span class="hint rel-a">' + esc((x[altro] || []).join(", ") || "—") + "</span></a>"; });
    });
  });
  $("#relB").innerHTML = h; $("#relT").textContent = "Altri deal · " + d.titolo;
}
function apriRel(d) {
  relCtx.id = d.id; relCtx.modo = condivisi(d, "az").length ? "az" : "ct"; relDisegna();
  rd.style.left = rd.style.top = ""; rd.classList.add("center"); openDialog(rd);
}
rd.addEventListener("click", function (e) {
  var m = e.target.closest("[data-relm]"); if (m) { relCtx.modo = m.dataset.relm; relDisegna(); return; }
  var a = e.target.closest("[data-apri]"); if (a) { e.preventDefault(); rd.close(); scheda(a.dataset.apri); }
});
$("#relX").addEventListener("click", function () { rd.close(); });
var schMod = null, schSnap = "", schCb = null;   // schMod = id del deal in modifica (matita); schSnap = valori all'apertura della modifica
function schVals() { var v = {}; [].forEach.call($("#schB").querySelectorAll("[data-ed]"), function (e) { if (e.dataset.ed === "collab") v.collab = [].map.call(e.querySelectorAll("input:checked"), function (c) { return c.value; });
  else if (e.dataset.ed === "team") { v.collab = []; v.ruoli = {}; [].forEach.call(e.querySelectorAll("input[data-tr]:checked"), function (x) { if (v.collab.indexOf(x.value) >= 0) return; v.collab.push(x.value); if (x.dataset.tr === "collaboratore") v.ruoli[x.value] = "collaboratore"; }); }   // 4/12: un campo per ruolo, caselle nella tendina
  else v[e.dataset.ed] = e.value; }); return v; }
/* 2/12 (voce 64, solo online con il modello nuovo): il TEAM del deal. Ognuno è collaboratore (modifica) o a supporto (vede).
   Lo cambia chi gestisce il team (di base il responsabile; un Admin; il superadmin); gli altri possono solo togliere sé stessi. */
var RUOLI_T = { collaboratore: "Collaboratore", supporto: "A supporto" };
function ruoloDi(d, n) { return d.collab.indexOf(n) < 0 ? "" : (d.ruoli || {})[n] === "collaboratore" ? "collaboratore" : "supporto"; }
function teamTxt(d) { return esc(d.collab.map(function (n) { return n + " (" + RUOLI_T[ruoloDi(d, n)].toLowerCase() + ")"; }).join(", ") || "—"); }
/* 4/12 (Paolo): un campo per ogni ruolo ripetibile (Collaboratori, A supporto) con una tendina di caselle per scegliere le persone;
   il Responsabile resta un campo singolo. Una persona sta in un solo ruolo: spuntarla in uno la toglie dall'altro. */
var RUOLI_TL = { collaboratore: ["Collaboratori", "vedono e modificano"], supporto: ["A supporto", "vedono"] };
function tmSom(l) { return l.length ? esc(l.join(", ")) : '<span class="hint">— nessuno —</span>'; }
function teamH(d, utenti) {
  var gt = CRM_ACC.gestisceTeam(d), cand = utenti.filter(function (n) { return n !== d.resp; });
  var riga = function (r) {
    var sel = cand.filter(function (n) { return ruoloDi(d, n) === r; }), vis = gt ? cand : sel;
    var box = vis.map(function (n) { var on = ruoloDi(d, n) === r, dis = !gt && !(CRM_ACC.mia(n) && on);
      return '<label class="chk-r"><input type="checkbox" data-tr="' + r + '" value="' + esc(n) + '"' + (on ? " checked" : "") + (dis ? " disabled" : "") + "><span>" + esc(n) + "</span></label>"; }).join("");
    return '<div class="tm-ruolo"><span class="tm-lab">' + RUOLI_TL[r][0] + ' <span class="hint">' + RUOLI_TL[r][1] + '</span></span><details class="tm-dd"><summary data-som="' + r + '">' + tmSom(sel) + "</summary>" +
      '<div class="tm-pop">' + (box || '<span class="hint">Nessuno.</span>') + "</div></details></div>";
  };
  return '<div class="tm-c" data-ed="team">' + riga("collaboratore") + riga("supporto") + "</div>" +
    (gt ? "" : '<p class="hint">Il team lo cambia il responsabile' + (d.resp ? " (" + esc(d.resp) + ")" : "") + ": tu puoi solo toglierti.</p>") + mioRuoloH(d);
}
document.addEventListener("change", function (e) {   // 4/12: spuntare in un ruolo toglie dall'altro; i riepiloghi delle tendine si aggiornano
  var t = e.target; if (!t.matches || !t.matches("#schB input[data-tr]")) return; var box = t.closest("[data-ed=team]");
  if (t.checked) [].forEach.call(box.querySelectorAll('input[data-tr]:not([data-tr="' + t.dataset.tr + '"])'), function (x) { if (x.value === t.value && !x.disabled) x.checked = false; });
  ["collaboratore", "supporto"].forEach(function (r) { var s = box.querySelector('summary[data-som="' + r + '"]'); if (s) s.innerHTML = tmSom([].map.call(box.querySelectorAll('input[data-tr="' + r + '"]:checked'), function (x) { return x.value; })); });
});
document.addEventListener("click", function (e) { [].forEach.call(document.querySelectorAll(".tm-dd[open]"), function (x) { if (!x.contains(e.target)) x.open = false; }); });   // 4/12: un clic fuori chiude la tendina
/* 2/12 notte (Paolo): chi passa la mano (cambia il responsabile da sé a un altro) sceglie il suo ruolo nel deal: Collaboratore (preselezionato),
   A supporto, oppure «Disconnettimi del tutto» (con avviso). Compare solo quando nella scheda il responsabile cambia. */
var MIO_R = { collaboratore: "Collaboratore (vede e modifica)", supporto: "A supporto (vede)", via: "Disconnettimi del tutto" };
function mioRuoloH(d) {
  if (!d.resp || !CRM_ACC.mia(d.resp)) return "";
  return '<label class="tm-r tm-mio" hidden><span>Il tuo ruolo dopo il passaggio</span><select data-ed="mioRuolo" aria-label="Il tuo ruolo dopo il passaggio">' +
    Object.keys(MIO_R).map(function (k) { return '<option value="' + k + '">' + MIO_R[k] + "</option>"; }).join("") + "</select></label>";
}
document.addEventListener("change", function (e) {
  var t = e.target; if (!window.CRM_ACC || !t.closest || !t.closest("#schB")) return;
  if (t.matches("select[data-ed=resp]")) { var d = byId(aperto), l = $("#schB .tm-mio"); if (d && l) { l.hidden = !(d.resp && t.value !== d.resp); if (l.hidden) l.querySelector("select").value = "collaboratore"; } }
  if (t.matches("select[data-ed=mioRuolo]") && t.value === "via")
    alert("Disconnettendoti esci dal team di questo deal: non lo vedrai più, a meno che il tuo profilo non te lo faccia vedere. Per rientrare dovrà invitarti il nuovo responsabile.");
});
function schSporco() { return !!schMod && schSnap !== "" && JSON.stringify(schVals()) !== schSnap; }
function schAgg() {   // in modifica: il resto della scheda si spegne (si rifarebbe da capo e perderebbe le modifiche), lo sfondo è inerte
  var ed = !!schMod; document.body.classList.toggle("sch-mod", ed);
  [].forEach.call($("#schB").children, function (c) { var off = ed && !c.classList.contains("sch-dlw") && !c.classList.contains("pl-tab") && c.id !== "schAvv"   /* 4/12: pipeline e stato restano attivi in modifica */ && !c.matches("[data-ed]") && !(c.tagName === "H2" && c.nextElementSibling && c.nextElementSibling.matches("[data-ed]")); c.inert = off; c.classList.toggle("sch-spento", off); });
  schSnap = ed ? JSON.stringify(schVals()) : "";
}
function schEsci(cb) {   // se ci sono modifiche non salvate chiede, altrimenti procede
  if (!schSporco()) { cb(); return; }
  var a = $("#schAvv"); if (!a) { cb(); return; }
  if (!a.hidden && a.querySelector("#schScSi")) { nudge(dlg); return; }
  schCb = cb; a.innerHTML = '<p><strong>Hai modifiche non salvate.</strong><br>Se esci adesso andranno perse.</p><div class="sosp-btns"><button type="button" class="primary" id="schScSalva">Salva</button><button type="button" id="schScSi">Scarta</button><button type="button" id="schScNo">Continua a modificare</button></div>'; a.hidden = false;
}
function schSalva() {
  var d = byId(aperto); if (!d || !schMod) return false; var v = schVals(), t = (v.titolo || "").trim(), a = $("#schAvv");
  if (!t) { a.innerHTML = "<p><strong>Il titolo del deal non può essere vuoto.</strong></p>"; a.hidden = false; nudge(dlg); return false; }
  if (ACE && ACE.dom.length) { a.innerHTML = "<p><strong>Rispondi prima alla domanda su azienda e contatti.</strong></p>"; a.hidden = false; nudge(dlg); var qd = dlg.querySelector(".ace-dom"); if (qd) qd.scrollIntoView({ block: "nearest" }); return false; }   // 1/12
  if (ACE && ACE.id === d.id && !ACE.az.length && !ACE.ct.length && st(d, d.pl[0]) !== primoStato(d.pl[0])) { a.innerHTML = "<p><strong>" + esc(MSG_VUOTO.replace("«Prospect»", "«" + primoStato(d.pl[0]) + "»").replace("aggiungi prima", "lascia almeno")) + "</strong></p>"; a.hidden = false; nudge(dlg); return false; }   // 11/12 (Paolo)
  var legami = ACE && ACE.id === d.id ? aceSalva(d) : null;
  var dsc = (v.desc || "").trim(), dOrig = String(d._odesc || "").replace(/&nbsp;/g, " ").trim(), fOrig = String(d._ofine || "").slice(0, 10);
  var collab = v.collab || [];
  if (window.CRM_ACC && v.ruoli) {   // 2/12 notte (Paolo): chi passa la mano sceglie il suo ruolo (Collaboratore, A supporto, Disconnettimi); il responsabile non sta anche nel team
    var nr = v.resp || "", ru = v.ruoli, mr = v.mioRuolo || "collaboratore";
    if (d.resp && nr !== d.resp && CRM_ACC.mia(d.resp)) {
      if (mr === "via") { collab = collab.filter(function (n) { return n !== d.resp; }); delete ru[d.resp]; }   // db.js lo manda in tre passi (a supporto, nuovo responsabile, via)
      else { if (collab.indexOf(d.resp) < 0) collab.push(d.resp); if (mr === "collaboratore") ru[d.resp] = "collaboratore"; else delete ru[d.resp]; }
    }
    collab = collab.filter(function (n) { return n !== nr; }); delete ru[nr];
    Object.keys(ru).forEach(function (n) { if (collab.indexOf(n) < 0) delete ru[n]; });
    setCampoQ(d, "ruoli", ru);
  }
  setCampoQ(d, "titolo", t); setCampoQ(d, "resp", v.resp || ""); setCampoQ(d, "collab", collab); setCampoQ(d, "origine", (v.origine || "").trim());
  setCampoQ(d, "fine", (v.fine || "") === fOrig ? d._ofine : (v.fine || "")); setCampoQ(d, "desc", dsc === dOrig ? d._odesc : dsc);
  var ob = String(v.obiettivo == null ? "" : v.obiettivo).trim(), obN = ob === "" ? "" : String(Math.max(0, Math.round(+ob) || 0)); setCampoQ(d, "obiettivo", obN === String(d._oobiettivo == null ? "" : d._oobiettivo) ? d._oobiettivo : obN);
  salvaCampi(); applicaCampi(); if (legami) legami(); schMod = null; schedaCorpo(d); disegna(); toast("Deal salvato"); return true;
}
/* ---- 1/12 (Paolo, segnalazione di Caterina): AZIENDA E CONTATTI NELLA SCHEDA DEL DEAL («ACE»), in modifica (matita).
   Contatti: si aggiungono come nel pannello azione (contatti dell'azienda, ricerca, nuovo), più di uno, e si tolgono.
   Azienda: una sola per deal (decisione di Paolo dell'1/12); si aggiunge cercandola o scrivendone una nuova, si toglie per cambiarla.
   Domande: contatto nuovo nel deal con un'azienda → «associarlo anche all'azienda?»; azienda aggiunta a un deal con contatti → a quali associarla
   (con le aziende di oggi di ogni contatto; un contatto può avere più aziende). Tutto vale solo con «Salva»; «Scarta» toglie tutto.
   Le risposte «no» si scrivono come legame tolto (CRM_ANAG.lega), altrimenti la regola «deal con una sola azienda» lo creerebbe da sola. */
var ACE = null, SEPA = "\u0001";
function ANAG() { return window.CRM_ANAG && CRM_ANAG.lega ? CRM_ANAG : null; }
function aceInit(d) { if (!ACE || ACE.id !== d.id) ACE = { id: d.id, az: d.az.slice(), ct: d.ct.slice(), leg: {}, dom: [], nuovi: { az: {}, ct: {} }, modo: "az", cerca: "" }; }
function aceNome(t, k) { var A = ANAG(); return A ? A.nome(t, k) : k; }
function aceLegato(a, c) { var k = a + SEPA + c; if (k in ACE.leg) return ACE.leg[k]; var A = ANAG(); return A ? A.legato(a, c) : false; }
function aceAzDi(c) { var A = ANAG(), l = A ? A.aziendeDi(c) : []; Object.keys(ACE.leg).forEach(function (k) { var p = k.split(SEPA); if (p[1] !== c) return; var i = l.indexOf(p[0]); if (ACE.leg[k] && i < 0) l.push(p[0]); if (!ACE.leg[k] && i >= 0) l.splice(i, 1); }); return l; }
function aceCandidati() {   // «Contatti dell'azienda»: legati all'azienda del deal, più quelli degli altri deal della stessa azienda
  var a = ACE.az[0], r = []; if (!a) return r; var A = ANAG(); (A ? A.contattiDi(a) : []).forEach(function (c) { if (r.indexOf(c) < 0) r.push(c); });
  deals.concat(nascosti).forEach(function (x) { if (x.id !== ACE.id && x.az.indexOf(a) >= 0) x.ct.forEach(function (c) { if (r.indexOf(c) < 0) r.push(c); }); });
  return r.sort(function (x, y) { return aceNome("ct", x).localeCompare(aceNome("ct", y), "it"); });
}
function aceChip(t, k) { return '<span class="ace-chip">' + nomiAn(t, [k]) + '<button type="button" class="icon ace-x" data-ace-rm="' + t + '" data-k="' + esc(k) + '" title="Togli dal deal" aria-label="Togli ' + esc(aceNome(t, k)) + ' dal deal">' + icon("x", "ic sm") + "</button></span>"; }
function aceDomH(tipo) {
  var q = ACE.dom[0]; if (!q || q.tipo !== tipo) return "";
  if (q.tipo === "ct") return '<div class="ace-dom" role="alertdialog"><p><strong>Stai associando «' + esc(aceNome("ct", q.c)) + '» a questo deal.</strong><br>Vuoi associarlo anche all\'azienda «' + esc(aceNome("az", q.a)) + '»?</p><div class="sosp-btns"><button type="button" class="primary" data-ace-dom="si">Sì, associa</button><button type="button" data-ace-dom="no">No</button></div></div>';
  return '<div class="ace-dom" role="alertdialog"><p><strong>Hai aggiunto l\'azienda «' + esc(aceNome("az", q.a)) + '».</strong><br>Vuoi associarla a uno o più contatti del deal?</p><div class="sp-c">' +
    q.cs.map(function (c) { var l = aceAzDi(c); return '<label class="chk-r"><input type="checkbox" data-ace-dc value="' + esc(c) + '"><span><b>' + esc(aceNome("ct", c)) + '</b> <span class="hint">· oggi: ' + (l.length ? esc(l.map(function (a) { return aceNome("az", a); }).join(", ")) : "nessuna azienda") + "</span></span></label>"; }).join("") +
    '</div><div class="sosp-btns"><button type="button" class="primary" data-ace-dom="sel">Associa i selezionati</button><button type="button" data-ace-dom="nessuno">Nessuno</button></div></div>';
}
function aceAzH() {
  var h = ACE.az.map(function (a) { return aceChip("az", a); }).join("");
  if (!ACE.az.length) h += '<div class="ace-add"><input type="text" id="aceAzQ" list="aceAzL" placeholder="Cerca o scrivi il nome dell\'azienda" aria-label="Azienda da aggiungere"><button type="button" class="small" data-ace="addaz">Aggiungi</button></div>' +
    '<datalist id="aceAzL">' + (ANAG() ? ANAG().aziende() : []).map(function (x) { return '<option value="' + esc(x[1]) + '">'; }).join("") + "</datalist>";
  else h += '<p class="hint">' + (ACE.az.length > 1 ? "Questo deal ha più aziende (dall'importazione): una sola per deal, togli quelle in più." : "Una sola azienda per deal: per cambiarla toglila e aggiungi l'altra.") + "</p>";
  return h + aceDomH("az");
}
function aceRisH() {
  var q = ACE.cerca.trim().toLowerCase(); if (q.length < 2) return '<span class="hint">Scrivi almeno due lettere del nome o del cognome.</span>';
  var l = (ANAG() ? ANAG().contatti() : []).filter(function (x) { return ACE.ct.indexOf(x[0]) < 0 && x[1].toLowerCase().indexOf(q) >= 0; }).slice(0, 30);
  return l.length ? l.map(function (x) { var az = aceAzDi(x[0]); return '<button type="button" class="ace-ris" data-ace-addct="' + esc(x[0]) + '">' + icon("plus", "ic sm") + "<b>" + esc(x[1]) + "</b>" + (az.length ? ' <span class="hint">· ' + esc(az.map(function (a) { return aceNome("az", a); }).join(", ")) + "</span>" : "") + "</button>"; }).join("") : '<span class="hint">Nessun contatto trovato: crealo con «+ Nuovo».</span>';
}
function aceCtH() {
  var h = (ACE.ct.length ? '<div class="ace-chips">' + ACE.ct.map(function (c) { return aceChip("ct", c); }).join("") + "</div>" : "") + aceDomH("ct");
  h += '<div class="az-sw az-sw4 ace-sw" role="group" aria-label="Aggiungi contatti">' + [["az", "Contatti dell'azienda"], ["cerca", "Cerca"], ["nuovo", "+ Nuovo"]].map(function (m) { return '<button type="button" data-ace-modo="' + m[0] + '" class="' + (ACE.modo === m[0] ? "on" : "") + '">' + m[1] + "</button>"; }).join("") + "</div><div class=\"ace-l\">";
  if (ACE.modo === "az") { var c = aceCandidati(); h += !ACE.az.length ? '<span class="hint">Il deal non ha un\'azienda: usa «Cerca» o «+ Nuovo».</span>' : c.length ? c.map(function (k) { return '<label class="chk-r"><input type="checkbox" data-ace-ctc value="' + esc(k) + '"' + (ACE.ct.indexOf(k) >= 0 ? " checked" : "") + "><span>" + esc(aceNome("ct", k)) + "</span></label>"; }).join("") : '<span class="hint">Nessun contatto per l\'azienda: usa «Cerca» o «+ Nuovo».</span>'; }
  else if (ACE.modo === "cerca") h += '<input type="search" id="aceCtQ" placeholder="Cerca un contatto per nome o cognome" aria-label="Cerca un contatto" value="' + esc(ACE.cerca) + '"><div id="aceRis" class="ace-risl">' + aceRisH() + "</div>";
  else h += '<div class="due"><input type="text" id="aceNN" placeholder="Nome" aria-label="Nome"><input type="text" id="aceNC" placeholder="Cognome" aria-label="Cognome"></div><div><button type="button" class="small" data-ace="nuovo">Aggiungi il contatto</button></div>';
  return h + "</div>";
}
function aceRender(foco) {
  var a = $("#aceAzW"), c = $("#aceCtW"), v = $("#aceV"); if (!ACE || !a || !c) return;
  a.innerHTML = aceAzH(); c.innerHTML = aceCtH(); if (v) v.value = JSON.stringify([ACE.az, ACE.ct, ACE.leg]);
  if (foco) { var f = $(foco); if (f) { f.focus(); if (f.setSelectionRange && f.value) f.setSelectionRange(f.value.length, f.value.length); } }
}
function aceAddCt(k) {
  if (!k || ACE.ct.indexOf(k) >= 0) return; ACE.ct.push(k);
  if (ACE.az.length === 1 && !aceLegato(ACE.az[0], k)) ACE.dom.push({ tipo: "ct", c: k, a: ACE.az[0] });
}
function aceTogli(t, k) {
  ACE[t] = ACE[t].filter(function (x) { return x !== k; });
  ACE.dom = ACE.dom.filter(function (q) { return t === "az" ? q.a !== k : (q.tipo !== "ct" || q.c !== k); });
  ACE.dom.forEach(function (q) { if (q.tipo === "az" && t === "ct") q.cs = q.cs.filter(function (c) { return c !== k; }); }); ACE.dom = ACE.dom.filter(function (q) { return q.tipo !== "az" || q.cs.length; });
  Object.keys(ACE.leg).forEach(function (x) { var p = x.split(SEPA); if ((t === "az" && p[0] === k) || (t === "ct" && p[1] === k)) delete ACE.leg[x]; });
  delete ACE.nuovi[t][k];
}
function aceAddAz(nome) {
  nome = String(nome || "").trim(); if (!nome || ACE.az.length) return; var A = ANAG(), k = (A && A.trovaAz(nome)) || nome;
  if (!A || !A.esiste("az", k)) ACE.nuovi.az[k] = nome;
  ACE.az.push(k); var cs = ACE.ct.filter(function (c) { return !aceLegato(k, c); }); if (cs.length) ACE.dom.push({ tipo: "az", a: k, cs: cs });
}
function aceEvento(e) {   // clic e cambi dentro la scheda in modifica
  if (!ACE) return false; var t = e.target, b = t.closest("[data-ace], [data-ace-rm], [data-ace-modo], [data-ace-addct], [data-ace-dom]");
  if (e.type === "change" && t.matches("[data-ace-ctc]")) { if (t.checked) aceAddCt(t.value); else aceTogli("ct", t.value); aceRender(); return true; }
  if (e.type !== "click" || !b) return false;
  if (b.dataset.aceRm) aceTogli(b.dataset.aceRm, b.dataset.k);
  else if (b.dataset.aceModo) ACE.modo = b.dataset.aceModo;
  else if (b.dataset.aceAddct) { aceAddCt(b.dataset.aceAddct); ACE.cerca = ""; }
  else if (b.dataset.ace === "addaz") { var q = $("#aceAzQ"); if (!q || !q.value.trim()) { if (q) q.focus(); return true; } aceAddAz(q.value); }
  else if (b.dataset.ace === "nuovo") {
    var n = ($("#aceNN") || {}).value || "", c = ($("#aceNC") || {}).value || "", full = (n.trim() + " " + c.trim()).trim(); if (!full) { var f0 = $("#aceNN"); if (f0) f0.focus(); return true; }
    var A = ANAG(), ex = A ? A.trovaCt(n.trim(), c.trim()) : "";
    if (ex) toast("«" + full + "» esiste già: ho aggiunto quello che c'è.");
    else ACE.nuovi.ct[full] = { nome: n.trim(), cognome: c.trim() };
    aceAddCt(ex || full);
  }
  else if (b.dataset.aceDom) {
    var d0 = ACE.dom.shift(); if (!d0) return true;
    if (d0.tipo === "ct") ACE.leg[d0.a + SEPA + d0.c] = b.dataset.aceDom === "si";
    else { var sel = [].map.call(document.querySelectorAll("#aceAzW [data-ace-dc]:checked"), function (x) { return x.value; }); d0.cs.forEach(function (c) { ACE.leg[d0.a + SEPA + c] = b.dataset.aceDom === "sel" && sel.indexOf(c) >= 0; }); }
  }
  aceRender(b.dataset.ace === "addaz" ? null : b.dataset.aceModo === "cerca" ? "#aceCtQ" : b.dataset.aceModo === "nuovo" ? "#aceNN" : null); return true;
}
function aceSalva(d) {   // dentro schSalva: crea le schede nuove, scrive aziende e contatti del deal; i legami dopo applicaCampi
  var A = ANAG();
  if (A) { Object.keys(ACE.nuovi.az).forEach(function (k) { var i = ACE.az.indexOf(k); if (i >= 0 && !A.esiste("az", k)) { var x = A.creaAzienda({ nome: ACE.nuovi.az[k], origine: d.origine || "", resp: d.resp || "" }); if (x) ACE.az[i] = x; } });   // 11/12: la chiave vera (può essere «nome (2)»)
    Object.keys(ACE.nuovi.ct).forEach(function (k) { var i = ACE.ct.indexOf(k); if (i >= 0 && !A.esiste("ct", k)) { var x = A.creaContatto({ nome: ACE.nuovi.ct[k].nome, cognome: ACE.nuovi.ct[k].cognome, origine: d.origine || "", resp: d.resp || "" }); if (x) ACE.ct[i] = x; } }); }
  setCampoQ(d, "az", ACE.az.slice()); setCampoQ(d, "ct", ACE.ct.slice());
  var leg = ACE.leg; return function () { if (!A) return; Object.keys(leg).forEach(function (k) { var p = k.split(SEPA); A.lega(p[0], p[1], leg[k]); }); };
}
function schedaCorpo(d) {
  var RO = ro(d); if (RO && schMod === d.id) schMod = null;
  var ED = schMod === d.id, utenti = M.utenti.map(function (u) { return u.nome; });
  var tieni = ED && aperto === d.id && schSnap !== "" ? schCampi() : null, snap0 = schSnap;   // 3/12: in modifica la scheda si può ridisegnare (stato del deal dalla barra in fondo): i campi scritti e non salvati restano
  if (ED) aceInit(d); else ACE = null;
  var trio = '<span class="az-vmw"><span class="az-vm" role="group" aria-label="Visualizza o modifica"><button type="button" data-sv="v" class="' + (ED ? "" : "on") + '" title="Visualizza" aria-label="Visualizza">' + icon("eye", "ic") + '</button><button type="button" data-sv="m" class="' + (ED ? "on" : "") + '" title="Modifica" aria-label="Modifica">' + icon("edit", "ic") + '</button></span>' + (ED ? '<button type="button" class="az-sv" id="schSalva" title="Salva (Invio)" aria-label="Salva">' + icon("save", "ic") + "</button>" : "") + "</span>";
  if (RO) trio = '<span class="sch-ro" title="' + esc(MSG_RO) + '">' + icon("eye", "ic") + " Solo lettura</span>";
  $("#schT").innerHTML = '<span class="azp-tp">' + icon("deal", "ic") + "<b>DEAL</b></span>" + '<span class="sch-tt">' + esc(d.titolo) + "</span>";
  var az = d.azioni.map(function (a) {
    return '<div class="block az' + "" + '" style="--c:' + (a.s === "fatta" ? "var(--c-text-3)" : "var(--c-accent)") + '">' + esc(a.x) + '<div class="hint">' + (a.s === "fatta" ? "COMPLETATA" : "DA FARE") + (a.d ? " · " + it(a.d) : "") + (a.t === "scadenza" ? " · scadenza" : "") + "</div></div>";
  }).join("") || '<div class="hint">Nessuna azione registrata.</div>';
  var pl = d.pl.map(function (p) {
    return '<div class="pl-row">' + (RO ? '<span class="tag pip">' + esc(p) + "</span>" : '<button type="button" class="tag pip pl-cambia" data-plc="' + esc(p) + '" title="Sposta in un\'altra pipeline" aria-haspopup="menu">' + esc(p) + ' <span aria-hidden="true">▾</span></button>') + '<select data-pip="' + esc(p) + '" aria-label="Stato in ' + esc(p) + '"' + (RO ? " disabled" : "") + ">" +
      optS(statiP(p), st(d, p)) + "</select></div>";
  }).join("");
  var sp = sosp[d.id] !== undefined;
  var bloccoSosp = sp ? '<p class="sosp-mot"><b>Motivo dello standby:</b> ' + esc(sosp[d.id]) + "</p>" : "";   // lo standby si mette e si toglie dalla barra «Stato» in fondo alla finestra
  $("#schBar").innerHTML = RO ? "" : window.CRM_AZ && CRM_AZ.dealBar ? CRM_AZ.dealBar(d.id) : "";
  $("#schB").innerHTML = '<div class="sosp-conf" id="schAvv" role="alertdialog" aria-label="Modifiche non salvate" hidden></div><div class="pl-tab"><span class="pl-lab">Pipeline</span><span class="pl-lab">Stato</span>' + pl + '</div>' + (RO ? '<p class="sch-ro-n">' + icon("eye", "ic sm") + (window.CRM_DB && CRM_DB.solaLettura ? " Vedi come: sola visualizzazione, qui non si modifica nulla." : " Vedi questo deal ma non lo modifichi: lo modifica il responsabile" + (d.resp ? " (" + esc(d.resp) + ")" : "") + ".") + "</p>" : '<div class="pl-az"><button type="button" class="small" data-sp="sposta">Sposta in un\'altra pipeline…</button><button type="button" class="small" data-sp="duplica">Duplica…</button></div>') + relBtn(d) + '<div class="sch-dlw"><dl class="dl">' + (ED ? '<dt>Titolo</dt><dd><input type="text" data-ed="titolo" maxlength="200" value="' + esc(d.titolo) + '"></dd>' : "") + "<dt>Responsabile</dt><dd>" + (ED ? '<select data-ed="resp"' + (window.CRM_ACC && !CRM_ACC.puoResp(d) ? " disabled" : "") + '><option value="">— nessuno —</option>' + optH(utenti, d.resp) + "</select>" : esc(d.resp || "—")) +
    (window.CRM_ACC ? "</dd><dt>Team</dt><dd>" + (ED ? teamH(d, utenti) : teamTxt(d)) :
    "</dd><dt>A supporto</dt><dd>" + (ED ? '<div class="sp-c" data-ed="collab">' + utenti.map(function (u) { return chkH("ed-collab", u, d.collab.indexOf(u) >= 0); }).join("") + "</div>" : esc(d.collab.join(", ") || "—"))) +
    "</dd>" + "</dd><dt>" + (ED ? "Azienda" : "Aziende") + "</dt><dd>" + (ED ? '<div class="ace" id="aceAzW">' + aceAzH() + '</div><input type="hidden" data-ed="ace" id="aceV" value="' + esc(JSON.stringify([ACE.az, ACE.ct, ACE.leg])) + '">' : (nomiAn("az", d.az) || "—")) +
    "</dd><dt>Contatti</dt><dd>" + (ED ? '<div class="ace" id="aceCtW">' + aceCtH() + "</div>" : (nomiAn("ct", d.ct) || "—")) +
    "</dd><dt>Origine</dt><dd>" + (ED ? '<input type="text" data-ed="origine" maxlength="120" value="' + esc(d.origine || "") + '">' : esc(d.origine || "—")) + "</dd><dt>Creato</dt><dd>" + esc(it(d.creato) || "—") + "</dd><dt>Aggiornato</dt><dd>" + esc(it(d.agg) || "—") +
    "</dd><dt>Scadenza</dt><dd>" + (ED ? '<input type="date" data-ed="fine" value="' + esc(String(d.fine || "").slice(0, 10)) + '"> <span class="hint">facoltativa</span>' : scadTxt(d)) + "</dd><dt>Obiettivo economico</dt><dd>" + (ED ? '<input type="number" data-ed="obiettivo" min="0" step="1" value="' + esc(d.obiettivo == null ? "" : d.obiettivo) + '"> € <span class="hint">facoltativo</span>' : obTxt(d)) + "</dd><dt>Nello stato</dt><dd>" + ggTxt(d, pRif(d)) + "</dd>" + copieH(d) + "<dt>Id</dt><dd>" + esc(d.id) + (d.idm ? " · Mokapen " + esc(d.idm) : " · creato qui") + "</dd></dl>" + trio + "</div>" + bloccoChiusura(d) + bloccoSosp + (window.CRM_AZ ? window.CRM_AZ.blocco(d.id) : "<h2>Azioni</h2>" + az) + (ED ? '<h2>Descrizione</h2><textarea data-ed="desc" rows="6">' + esc(String(d.desc || "").replace(/&nbsp;/g, " ")) + "</textarea>" : (d.desc ? '<h2>Descrizione</h2><div class="desc">' + esc(String(d.desc).replace(/&nbsp;/g, " ")) + "</div>" : ""));
  if (tieni) { schRimetti(tieni); schAgg(); schSnap = snap0; } else schAgg();
  if (dlg.open) agganciaScheda(false);
}
function schCampi() {   // valori dei campi in modifica, per rimetterli dopo un ridisegno
  var r = []; [].forEach.call($("#schB").querySelectorAll("input, select, textarea"), function (e) { var w = e.closest("[data-ed]"); if (!w || e.type === "hidden") return;
    r.push({ k: w.dataset.ed + "|" + (e.dataset.tm || e.dataset.tr || "") + "|" + (e.type === "checkbox" ? e.value : ""), v: e.value, c: e.checked }); });
  return r;
}
function schRimetti(r) {
  var m = {}; r.forEach(function (x) { m[x.k] = x; });
  [].forEach.call($("#schB").querySelectorAll("input, select, textarea"), function (e) { var w = e.closest("[data-ed]"); if (!w || e.type === "hidden") return;
    var x = m[w.dataset.ed + "|" + (e.dataset.tm || e.dataset.tr || "") + "|" + (e.type === "checkbox" ? e.value : "")]; if (!x) return; if (e.type === "checkbox") e.checked = x.c; else e.value = x.v; });
  var rs = $("#schB select[data-ed=resp]"), l = $("#schB .tm-mio"), d = byId(aperto); if (rs && l && d) l.hidden = !(d.resp && rs.value !== d.resp);
}
function nomiAn(t, ks) { return window.CRM_ANAG && CRM_ANAG.nomi ? CRM_ANAG.nomi(t, ks) : esc((ks || []).join(", ")); }   // 1/12: aziende e contatti con la matita per modificarli (anag.js)
function scheda(id) {
  var d = byId(id); if (!d) return; var era = dlg.open;
  if (schMod !== id) schMod = null;
  aperto = id; trascinata = false; schedaCorpo(d);
  if (!era) { openDialog(dlg); dlg.classList.remove("appear"); dlg.style.opacity = "0"; }   // apertura vera: invisibile finché non è al suo posto (29/11: niente «flash» in una posizione sbagliata), poi la comparsa animata
  evidenzia(); agganciaScheda(era); if (!era) requestAnimationFrame(function () { agganciaScheda(false); requestAnimationFrame(function () { if (!dlg.open) return; agganciaScheda(false); dlg.style.opacity = ""; void dlg.offsetWidth; dlg.classList.add("appear"); }); });   // già aperta: scivola accanto alla nuova tessera
}
dlg.addEventListener("close", function () { schMod = null; document.body.classList.remove("sch-mod"); aperto = null; trascinata = false; evidenzia(); freccia.classList.remove("on"); });
/* ---- standby: segna tessere e righe (lo standby si mette e si toglie dalla barra «Stato» della scheda; tolto il 29/11 il vecchio interruttore, voce AN) */
function segnaSosp(id) {
  var d = byId(id); if (!d) return;
  document.querySelectorAll('[data-id="' + id + '"]').forEach(function (x) {
    x.classList.toggle("sosp", sospeso(d));
    if (x.matches("tr, .card")) { if (sospeso(d)) x.title = "Standby: " + sosp[id]; else x.removeAttribute("title"); }
  });
}
document.addEventListener("crm-stato", function () { if (aperto && dlg.open && window.CRM_AZ && CRM_AZ.dealBar) $("#schBar").innerHTML = CRM_AZ.dealBar(aperto); });   // dopo un cambio di stato la barra si rilegge (i dati di azioni.js si aggiornano con questo evento)
$("#schBar").addEventListener("click", function (e) { var b = e.target.closest("[data-dbx]"); if (!b || b.disabled || !aperto || !window.CRM_AZ) return; CRM_AZ.gestisci(aperto, b.dataset.dbx); });
dlg.tryClose = function () { if (schSporco()) { schEsci(function () { dlg.close(); }); return; } dlg.close(); };
dlg.addEventListener("click", function (e) {   // occhio / matita / Salva della scheda
  var b = e.target.closest("[data-sv]");
  if (b && aperto) {
    if (b.dataset.sv === "m" && ro(byId(aperto))) { toast(MSG_RO); return; }
    if (b.dataset.sv === "m" && !schMod) { schMod = aperto; ACE = null; schedaCorpo(byId(aperto)); var t = dlg.querySelector("[data-ed=titolo]"); if (t) { t.focus(); t.select(); } }
    else if (b.dataset.sv === "v" && schMod) schEsci(function () { schMod = null; schedaCorpo(byId(aperto)); });
    return;
  }
  var plc = e.target.closest("[data-plc]"); if (plc && aperto) { e.stopPropagation(); menuPipScheda(plc, byId(aperto)); return; }   // 4/12: pulsante della pipeline
  if (schMod && aceEvento(e)) return;   // 1/12: azienda e contatti in modifica
  if (e.target.closest("#schSalva")) { schSalva(); return; }
  if (e.target.closest("#schScSalva")) { var cb = schCb; if (schSalva() && cb) cb(); return; }
  if (e.target.closest("#schScSi")) { var c2 = schCb; schMod = null; schSnap = ""; if (c2) c2(); return; }
  if (e.target.closest("#schScNo")) { $("#schAvv").hidden = true; }
});
dlg.addEventListener("change", function (e) { if (schMod) aceEvento(e); });
dlg.addEventListener("input", function (e) {   // 1/12: ricerca dei contatti mentre si scrive (si ridisegna solo l'elenco dei risultati)
  if (!schMod || !ACE || e.target.id !== "aceCtQ") return; ACE.cerca = e.target.value; var r = $("#aceRis"); if (r) r.innerHTML = aceRisH();
});
dlg.addEventListener("keydown", function (e) {   // Invio salva (nella descrizione: Ctrl+Invio)
  if (!schMod || e.key !== "Enter" || e.isComposing) return; var t = e.target;
  if (ACE && /^ace(AzQ|NN|NC|CtQ)$/.test(t.id)) { e.preventDefault(); var bt = t.id === "aceAzQ" ? dlg.querySelector('[data-ace="addaz"]') : t.id === "aceCtQ" ? dlg.querySelector("#aceRis [data-ace-addct]") : dlg.querySelector('[data-ace="nuovo"]'); if (bt) bt.click(); return; }   // 1/12: Invio aggiunge, non salva
  if ((t.tagName === "INPUT" && t.dataset.ed && /^(text|date)$/.test(t.type)) || (t.tagName === "TEXTAREA" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); schSalva(); }
});
document.addEventListener("click", function (e) {   // in modifica lo sfondo è inerte: un clic fuori esce (con avviso se ci sono modifiche non salvate)
  if (!e.isTrusted || !schMod || !document.body.classList.contains("sch-mod") || e.target.closest("dialog, #toast, .toast, .ctx")) return;
  if (window.dialogInCima && window.dialogInCima() !== dlg) return;
  e.preventDefault(); e.stopPropagation(); dlg.tryClose();
}, true);   // punto unico di chiusura
dlg.addEventListener("change", function (e) { var s = e.target.closest("select[data-pip]"); if (s && aperto) sposta(byId(aperto), s.dataset.pip, s.value); });
$("#schX").addEventListener("click", function () { dlg.tryClose(); });
dlg.addEventListener("click", function (e) {   // 3/12: «Sposta la scadenza» del riquadro CHECK DATE: apre la matita col cursore sulla scadenza
  if (!e.target.closest("[data-sch-scad]") || !aperto || schMod) return; var d = byId(aperto); if (!d || ro(d)) return;
  schMod = aperto; ACE = null; schedaCorpo(d); var f = dlg.querySelector("[data-ed=fine]"); if (f) { f.scrollIntoView({ block: "center" }); f.focus(); }
});

/* ---- chiusure: un deal vinto o perso registra il perché (e, se vinto, la cifra). Per ora restano in questo browser. */
var chius = {}; try { chius = JSON.parse(localStorage.getItem("crm_chiusure") || "{}") || {}; } catch (e) { chius = {}; }
function salvaChius() { try { localStorage.setItem("crm_chiusure", JSON.stringify(chius)); } catch (e) {} }
function euro(n) { return Number(n).toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " €"; }
var cd = $("#chiuD"), cf = $("#chiuF"), chiuCtx = null;
makeDraggable(cd); $("#chiuX").innerHTML = icon("x");
function chiediChiusura(o) {   // o: { deal, tipo: "vinto"|"perso"|"riapri", stato, pre: {m,i}, ok(dati), ko() }
  chiuCtx = o; var riap = o.tipo === "riapri", v = o.tipo === "vinto", E = cf.elements;
  $("#chiuT").textContent = riap ? "Riaprire il deal" : v ? "Deal vinto" : "Deal perso (fail)";
  $("#chiuMl").textContent = v ? "Perché?" : "Descrizione delle cause del fail (si salva anche come nota)";
  $("#chiuDeal").textContent = "«" + o.deal.titolo + "»" + (riap ? "" : " → " + o.stato);
  $("#chiuRiapri").hidden = !riap; $("#chiuDati").hidden = riap; $("#chiuCifraL").hidden = !v;
  E.motivo.value = (o.pre && o.pre.m) || ""; E.cifra.value = (o.pre && o.pre.i != null) ? o.pre.i : "";
  $("#chiuN").textContent = E.motivo.value.length + "/300"; $("#chiuErr").hidden = true; $("#chiuOk").textContent = riap ? "Sì, riapri" : "Conferma";
  cd.style.left = cd.style.top = ""; cd.classList.add("center"); openDialog(cd); (riap ? $("#chiuAnn") : E.motivo).focus();
}
cf.addEventListener("submit", function (e) {
  e.preventDefault(); var o = chiuCtx; if (!o) return;
  if (o.tipo === "riapri") { chiuCtx = null; cd.close(); o.ok(); return; }
  var E = cf.elements, m = E.motivo.value.trim(), c = E.cifra.value, err = "";
  if (!m) err = "Scrivi il motivo."; else if (o.tipo === "vinto" && (c === "" || isNaN(+c) || +c < 0)) err = "Scrivi la cifra del deal (anche 0).";
  if (err) { $("#chiuErr").textContent = err; $("#chiuErr").hidden = false; nudge(cd); return; }
  chiuCtx = null; cd.close(); o.ok({ m: m, i: o.tipo === "vinto" ? +c : null, q: adesso() });
});
cd.addEventListener("close", function () { var o = chiuCtx; chiuCtx = null; if (o && o.ko) o.ko(); });
cd.tryClose = function () { cd.close(); };
$("#chiuX").addEventListener("click", function () { cd.close(); }); $("#chiuAnn").addEventListener("click", function () { cd.close(); });
cf.elements.motivo.addEventListener("input", function () { $("#chiuN").textContent = this.value.length + "/300"; $("#chiuErr").hidden = true; });
function bloccoChiusura(d) {
  var t = esito(d), c = chius[d.id]; if (t === "aperto") return "";
  var fail = t === "perso", az = fail && c && c.az && window.CRM_AZ && window.CRM_AZ.dettaglio ? window.CRM_AZ.dettaglio(c.az) : null;
  return '<div class="chiu-blk ' + t + '"><div class="chiu-h"><strong>' + (fail ? '<span class="st-i fail">\u26D4</span> FAIL \u2014 trattativa finita' : '<span class="st-i win">\u2714</span> Vinto' + (c && c.i != null ? " \u00B7 " + esc(euro(c.i)) : "")) + '</strong><button type="button" class="small" data-chiu="mod">' + (c ? "Modifica" : fail ? "Registra le cause" : "Registra il motivo") + "</button></div>" +
    (c ? '<div class="desc">' + (fail ? "<b>Motivo:</b> " : "") + esc(c.m) + '</div>' + (az ? '<div class="chiu-az">' + az + "</div>" : "") + '<div class="hint">Registrato il ' + esc(it(c.q)) + (fail && c.az && !az ? "" : "") + "</div>" : '<div class="hint">' + (fail ? "Motivo del fail non registrato." : "Motivo non registrato.") + "</div>") + "</div>";
}
/* ---- tempo nello stato */
function giorniStato(d, p) { var q = (quando[d.id] && quando[d.id][p]) || d.agg || d.creato || ""; if (!q) return null; return Math.max(0, Math.round((dData(OGGI) - dData(q.slice(0, 10))) / 864e5)); }
function pRif(d) { var c = ctx(); return (typeof c === "string" && c && d.pl.indexOf(c) >= 0) ? c : d.pl[0]; }
function etD(d, p) { return window.CRM_AZ && CRM_AZ.etichettaDeal ? CRM_AZ.etichettaDeal(d.id, p) : null; }   // 29/11: etichetta del deal (regole in azioni.js)
function etH(d, p) { var e = etD(d, p); return e ? '<span class="det ' + (e.k === "scad" ? "scaduto" : e.k === "chk" ? "chkdate" : e.k) + '" title="' + esc(e.tip || e.t) + '">' + (e.k === "chk" ? icon("calendar", "ic") : "") + esc(e.t) + "</span>" : ""; }   /* 1/12: la classe non si chiama più «scad»: i blocchi pubblicità nascondono .scad */
function etC(d, p) { var e = etD(d, p); return e && (e.k === "vinto" || e.k === "scad" || e.k === "fermo" || e.k === "chk") ? " et-" + e.k : ""; }   // colore della tessera (perso e standby hanno già le loro classi)
/* 4/12 (Paolo): corpo della tessera (vista Pipeline e Bacheca). In alto il titolo e, a destra, le iniziali del responsabile in un cerchio;
   poi contatti o azienda; in basso a sinistra scadenza e giorni nello stato, a destra l'etichetta del deal allineata a destra. */
function cardCorpo(d, p) {
  var n = TIPO[st(d, p)] === "aperto" ? giorniStato(d, p) : null, r = d.resp ? (sigla[d.resp] || "?") : "";
  var g = n == null ? "" : '<span class="gg' + (n >= 30 ? " vec" : "") + '" title="Nello stato da ' + n + (n === 1 ? " giorno" : " giorni") + '">' + n + " g</span>";
  var senza = function (ic, t) { return '<span class="card-no" title="' + t + '" aria-label="' + t + '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[ic] + '<path class="card-sbh" d="M4 4l16 16"/><path class="card-sb" d="M4 4l16 16"/></svg></span>'; };   // 11/12 (Paolo): bollini a sinistra della sigla
  var no = (d.ct && d.ct.length ? "" : senza("persona", "Deal senza contatto")) + (d.az && d.az.length ? "" : senza("azienda", "Deal senza azienda"));
  return '<div class="card-h"><div class="card-t">' + esc(d.titolo) + '</div>' + no + '<span class="card-av' + (r ? "" : " vuoto") + '" title="' + esc(d.resp ? "Responsabile: " + d.resp : "Senza responsabile") + '">' + esc(r || "–") + "</span></div>" +
    '<div class="hint card-s">' + esc(d.ct.join(", ") || d.az.join(", ")) + "</div>" +
    '<div class="card-l"><span class="card-i">' + scadH(d) + g + '</span><span class="card-e">' + etH(d, p) + "</span></div>";
}
function ggH(d, p) { if (TIPO[st(d, p)] !== "aperto") { var e0 = etH(d, p); return e0 ? '<span class="gg-w">' + e0 + "</span>" : ""; } var n = giorniStato(d, p); var e = etH(d, p), g = n == null ? "" : '<span class="gg' + (n >= 30 ? " vec" : "") + '" title="Nello stato da ' + n + (n === 1 ? " giorno" : " giorni") + '">' + n + " g</span>"; return '<span class="gg-w">' + g + e + "</span>"; }
function scadTxt(d) { var g = String(d.fine || "").slice(0, 10); if (!g) return "—"; var n = Math.round((dData(OGGI) - dData(g)) / 864e5); return esc(it(g)) + (n > 0 ? ' <span class="hint">superata da ' + n + (n === 1 ? " giorno" : " giorni") + "</span>" : ""); }   // 29/11: scadenza del deal, solo data
function obTxt(d) { var v = d.obiettivo; if (v === "" || v == null) return "—"; return "€ " + esc(Number(v).toLocaleString("it-IT")); }
function maxStato(p, s) { var x = defP(p).stati.filter(function (y) { return y.n === s; })[0]; return x && x.g > 0 && x.g < 999 ? x.g : 0; }   // 29/11: durata massima facoltativa dello stato (giorni); 0 = spenta
function ggTxt(d, p) {
  if (TIPO[st(d, p)] !== "aperto") return "—"; var n = giorniStato(d, p); if (n == null) return "—";
  var propria = quando[d.id] && quando[d.id][p];
  var mx = maxStato(p, st(d, p));
  return n + (n === 1 ? " giorno" : " giorni") + (mx ? " (max " + mx + ")" : "") + ' <span class="hint">(dal ' + esc(it((propria || d.agg || d.creato || "").slice(0, 10))) + (propria ? "" : ", data di aggiornamento del file") + ")</span>";
}
function copieH(d) {
  var h = "", f = d.copia_di ? byId(d.copia_di) : null, cp = deals.filter(function (x) { return x.copia_di === d.id; });
  if (d.copia_di) h += "<dt>Copia di</dt><dd>" + (f ? '<a href="#" data-apri="' + esc(f.id) + '">' + esc(f.titolo) + "</a> · " + esc(f.pl.join(", ")) : esc(d.copia_di)) + "</dd>";
  if (cp.length) h += "<dt>Copie</dt><dd>" + cp.map(function (x) { return '<a href="#" data-apri="' + esc(x.id) + '">' + esc(x.pl.join(", ")) + "</a>"; }).join(", ") + "</dd>";
  return h;
}
dlg.addEventListener("click", function (e) {
  var a = e.target.closest("[data-apri]"); if (a) { e.preventDefault(); scheda(a.dataset.apri); return; }
  var c = e.target.closest("[data-chiu]"); if (c && aperto) {
    var d = byId(aperto);
    chiediChiusura({ deal: d, tipo: esito(d), stato: st(d, pRif(d)), pre: chius[d.id], ok: function (dati) { var o = chius[d.id]; if (esito(d) === "perso") { if (o && o.az && window.CRM_AZ.aggiornaTesto(o.az, dati.m)) dati.az = o.az; else { var nid = notaFailId(d, dati.m); if (nid) dati.az = nid; } } chius[d.id] = dati; salvaChius(); schedaCorpo(d); }, ko: function () {} }); return;
  }
  var rb = e.target.closest("[data-rel]"); if (rb && aperto) { apriRel(byId(aperto)); return; }
  var b = e.target.closest("[data-sp]"); if (b && aperto && ro(byId(aperto))) { toast(MSG_RO); return; } if (b && aperto) apriSposta(byId(aperto), b.dataset.sp);
});
/* ---- sposta o duplica in un'altra pipeline: chi lo fa vede e sceglie responsabile, collaboratori e referenti che il deal si porta dietro */
var sd = $("#spD"), sf = $("#spF"), spCtx = null;
makeDraggable(sd); $("#spX").innerHTML = icon("x");
function contattiNoti() { var r = []; deals.forEach(function (d) { d.ct.forEach(function (c) { if (r.indexOf(c) < 0) r.push(c); }); }); return r.sort(function (a, b) { return a.localeCompare(b, "it"); }); }
function pSorg(d) { return (S.pip && d.pl.indexOf(S.pip) >= 0) ? S.pip : d.pl[0]; }
function aperteDi(p) { var l = defP(p).stati.filter(function (x) { return x.t === "aperto"; }).map(function (x) { return x.n; }); return l.length ? l : statiP(p); }
function chiusiDi(p) { return defP(p).stati.filter(function (x) { return x.t === "vinto" || x.t === "perso"; }).map(function (x) { return x.n; }); }   // 4/12: Vinto e Perso della pipeline
/* 4/12: stati che si possono scegliere spostando (aperti, poi Vinto e Perso); duplicando solo gli aperti */
function statiSpH(p, modo, sel) { var a = aperteDi(p), c = modo === "sposta" ? chiusiDi(p) : []; return optH(a, sel) + (c.length ? '<optgroup label="Chiuso">' + optH(c, sel) + "</optgroup>" : ""); }
function spAvviso() {   // spiega cosa succede al deal con la scelta fatta nella finestra «Sposta»
  var o = spCtx, E = sf.elements, a = $("#spAvv"); if (!o || o.modo !== "sposta" || !a) return;
  var d = byId(o.id), eC = esito(d, o.src), t = TIPO[E.stato.value], sb = E.standby && E.standby.checked && t === "aperto", txt;
  if (E.standby) { E.standby.disabled = t !== "aperto"; if (t !== "aperto") E.standby.checked = false; $("#spSbW").hidden = !(E.standby.checked && t === "aperto"); }
  if (t !== "aperto") txt = eC === t ? "Il deal resta " + (t === "vinto" ? "vinto" : "perso") + ": motivo" + (t === "vinto" ? " e cifra restano" : " resta") + " quelli registrati." : "Il deal arriva " + (t === "vinto" ? "vinto" : "perso") + ": ti chiederò il motivo" + (t === "vinto" ? " e la cifra." : ".");
  else if (sb) txt = "Il deal arriva in standby nello stato «" + E.stato.value + "»" + (eC !== "aperto" ? ": si riapre e il motivo registrato della chiusura viene tolto." : ".");
  else txt = eC !== "aperto" ? "Il deal è chiuso: nella nuova pipeline si riapre e il motivo (e la cifra) registrati vengono tolti." : sospeso(d) ? "Il deal è in standby: nella nuova pipeline torna attivo (spunta «In standby» per lasciarlo fermo)." : "";
  a.textContent = txt; a.hidden = !txt;
}
function optH(vals, sel) { return vals.map(function (v) { return "<option" + (v === sel ? " selected" : "") + ">" + esc(v) + "</option>"; }).join(""); }
function chkH(name, v, on) { return '<label class="chk-r"><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (on ? " checked" : "") + "><span>" + esc(v) + "</span></label>"; }
function spVals(name) { return [].slice.call(sf.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.value; }); }
function apriSposta(d, modo, pre) {
  var src = pSorg(d), altre = pipNomi().filter(function (x) { return x !== src && (!window.CRM_ACC || (modo === "duplica" ? CRM_ACC.puoCreareIn(x) : CRM_ACC.profilo(x) >= 1)); });   // 2/12 (voce 64): dove il profilo lo permette
  if (!altre.length) { toast("Non c'è un'altra pipeline: creane una da «Gestisci pipeline»."); return; }
  spCtx = { id: d.id, modo: modo, src: src };
  var dup = modo === "duplica", utenti = M.utenti.map(function (u) { return u.nome; }), chiuso = esito(d, src) !== "aperto";
  var dest0 = (pre && altre.indexOf(pre.dest) >= 0) ? pre.dest : altre[0], sOk = aperteDi(dest0).concat(dup ? [] : chiusiDi(dest0)), cur = st(d, src), s0 = (pre && sOk.indexOf(pre.stato) >= 0) ? pre.stato : (aperteDi(dest0).indexOf(cur) >= 0 ? cur : aperteDi(dest0)[0]);
  $("#spT").textContent = (dup ? "Duplica" : "Sposta") + " il deal in un'altra pipeline";
  sf.innerHTML = '<p class="hint">«' + esc(d.titolo) + '» · ora in <b>' + esc(src) + "</b>, stato <b>" + esc(cur) + "</b></p>" +
    (dup ? '<label>Titolo della copia<input type="text" name="titolo" value="' + esc(d.titolo) + '"></label>' : "") +
    '<div class="due"><label>Pipeline di destinazione<select name="dest">' + optH(altre, dest0) + '</select></label><label>' + (dup ? "Stato di partenza" : "Stato nella nuova pipeline") + '<select name="stato">' + statiSpH(dest0, modo, s0) + "</select></label></div>" +
    (!dup ? '<label class="chk-r"><input type="checkbox" name="standby"' + ((pre && pre.standby) ? " checked" : "") + '><span>In standby <span class="hint">(il deal arriva fermo, con il motivo)</span></span></label>' +
      '<label id="spSbW"' + ((pre && pre.standby) ? "" : " hidden") + '>Motivo dello standby <span class="hint">(obbligatorio, fino a 300 caratteri)</span><textarea name="sbMot" rows="2" maxlength="300">' + esc(sospeso(d) ? sosp[d.id] : "") + "</textarea></label>" : "") +
    '<fieldset class="sp-f"><legend>Cosa si porta dietro</legend>' +
    '<label>Responsabile <span class="hint">(attuale: ' + esc(d.resp || "nessuno") + ')</span><select name="resp"><option value="">— nessuno —</option>' + optH(utenti, d.resp) + "</select></label>" +
    '<div class="sp-g"><span class="sp-l">A supporto</span><div class="sp-c">' + utenti.map(function (u) { return chkH("collab", u, d.collab.indexOf(u) >= 0); }).join("") + "</div></div>" +
    '<div class="sp-g"><span class="sp-l">Referenti (contatti)</span><div class="sp-c" id="spCt">' + (d.ct.length ? d.ct.map(function (c) { return chkH("ct", c, true); }).join("") : '<span class="hint" id="spCt0">Nessun contatto.</span>') + "</div>" +
    '<select name="ctAdd" aria-label="Aggiungi un altro contatto"><option value="">Aggiungi un altro contatto…</option>' + contattiNoti().filter(function (c) { return d.ct.indexOf(c) < 0; }).map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + "</select></div>" +
    '<p class="hint">Azienda: ' + esc(d.az.join(", ") || "—") + (dup ? ". Le azioni, la scadenza e lo standby restano sul deal originale." : ".") + "</p></fieldset>" +
    (!dup ? '<p class="hint sp-av" id="spAvv" hidden></p>' : "") +
    (!dup ? '<label>Perché cambi pipeline? <span class="hint">(obbligatorio: resta nello storico del deal come «Revisione»)</span><textarea name="motivo" rows="3" maxlength="400" placeholder="Es.: dopo il primo contatto è emerso che interessa il corso, non il prodotto"></textarea></label>' : "") +
    '<p class="sosp-err" id="spErr" role="alert" hidden></p>' +
    '<div class="buttons"><span class="spacer"></span><button type="button" id="spAnn">Annulla</button><button type="submit" class="primary" id="spOk">' + (dup ? "Duplica" : "Sposta") + "</button></div>";
  if (window.CRM_ACC && !dup) {   // 2/12 (voce 64): responsabile e team li cambia chi gestisce il team
    if (!CRM_ACC.puoResp(d)) sf.elements.resp.disabled = true;
    if (!CRM_ACC.gestisceTeam(d)) [].forEach.call(sf.querySelectorAll('input[name="collab"]'), function (i) { i.disabled = true; });
  }
  sd.style.left = sd.style.top = ""; sd.classList.add("center"); openDialog(sd); spAvviso();
}
sf.addEventListener("change", function (e) {
  var n = e.target.name, E = sf.elements;
  if (n === "dest") { var d = byId(spCtx.id), l = aperteDi(E.dest.value), cur = st(d, spCtx.src), pr = E.stato.value, tutti = l.concat(spCtx.modo === "sposta" ? chiusiDi(E.dest.value) : []);
    E.stato.innerHTML = statiSpH(E.dest.value, spCtx.modo, tutti.indexOf(pr) >= 0 ? pr : l.indexOf(cur) >= 0 ? cur : l[0]); }
  if (n === "dest" || n === "stato" || n === "standby") spAvviso();   // 4/12
  if (n === "ctAdd" && e.target.value) {
    var v = e.target.value, z = $("#spCt0"); if (z) z.remove();
    $("#spCt").insertAdjacentHTML("beforeend", chkH("ct", v, true));
    [].slice.call(e.target.options).forEach(function (o) { if (o.value === v) o.remove(); }); e.target.value = "";
  }
});
sf.addEventListener("click", function (e) { if (e.target.id === "spAnn") sd.close(); });
$("#spX").addEventListener("click", function () { sd.close(); }); sd.tryClose = function () { sd.close(); };
sd.addEventListener("close", function () { spCtx = null; });
function foto(d) { return JSON.stringify({ c: campi[d.id] || null, m: mod[d.id] || null, q: quando[d.id] || null, h: chius[d.id] || null }); }
function ripFoto(d, f) {
  var x = JSON.parse(f);
  [[campi, "c", salvaCampi], [mod, "m", salva], [quando, "q", salvaQuando], [chius, "h", salvaChius]].forEach(function (a) { if (x[a[1]]) a[0][d.id] = x[a[1]]; else delete a[0][d.id]; a[2](); });
  applicaCampi();
}
/* 4/12: lo spostamento vero e proprio (dopo l'eventuale richiesta di motivo e cifra per Vinto o Perso) */
function spEsegui(d, o, E, mot, dest, stato, resp, collab, ct, tA, sb, sbM, dati) {
    var da0 = st(d, o.src), eC = esito(d, o.src), f0 = foto(d), pl = uniq(d.pl.map(function (x) { return x === o.src ? dest : x; }));
    if (window.CRM_ACC && d.resp && resp !== d.resp && CRM_ACC.mia(d.resp)) {   // 2/12 notte: chi passa la mano spostando il deal resta collaboratore
      var ru0 = Object.assign({}, d.ruoli || {}); if (collab.indexOf(d.resp) < 0) collab.push(d.resp); ru0[d.resp] = "collaboratore"; setCampoQ(d, "ruoli", ru0); }
    if (window.CRM_ACC) collab = collab.filter(function (n) { return n !== resp; });
    setCampoQ(d, "pl", pl); setCampoQ(d, "resp", resp); setCampoQ(d, "collab", collab); setCampoQ(d, "ct", ct); salvaCampi();
    if (mod[d.id]) { delete mod[d.id][o.src]; if (!Object.keys(mod[d.id]).length) delete mod[d.id]; }
    if (quando[d.id]) { delete quando[d.id][o.src]; if (!Object.keys(quando[d.id]).length) delete quando[d.id]; }
    forzaSt(d, dest, stato); if (tA === "aperto") delete chius[d.id]; else if (dati) applicaChius(d, { dati: dati }); salvaChius(); applicaCampi();
    var sb0 = sosp[d.id], azN = dati && chius[d.id] ? chius[d.id].az : ""; if (sb) sosp[d.id] = sbM.slice(0, 300); else delete sosp[d.id]; salvaSosp(); segnaSosp(d.id);
    var fid = window.CRM_AZ && window.CRM_AZ.forzatura ? window.CRM_AZ.forzatura(d.id, { k: "pipeline", titolo: "Cambio di pipeline", da: "«" + o.src + "» · «" + da0 + "»", a: "«" + dest + "» · «" + stato + "»" + (sb ? " in standby" : "") + (eC !== "aperto" ? " (il deal era " + (eC === "vinto" ? "vinto" : "perso") + ")" : ""), motivo: mot }) : "";
    sd.close(); disegna(); if (aperto === d.id) schedaCorpo(d);
    toast("«" + d.titolo + "» spostato in «" + dest + "» (" + stato + ")", function () { ripFoto(d, f0); if (sb0 === undefined) delete sosp[d.id]; else sosp[d.id] = sb0; salvaSosp(); segnaSosp(d.id); if (azN && window.CRM_AZ) window.CRM_AZ.elimina(azN); if (fid && window.CRM_AZ) window.CRM_AZ.elimina(fid); disegna(); if (aperto === d.id) schedaCorpo(d); });
}
sf.addEventListener("submit", function (e) {
  e.preventDefault(); var o = spCtx; if (!o) return; var d = byId(o.id), E = sf.elements;
  var dest = E.dest.value, stato = E.stato.value, resp = E.resp.value, collab = spVals("collab"), ct = spVals("ct");
  if (stato !== primoStato(dest) && (o.modo === "sposta" ? senzaAnag(d) : senzaAnag({ az: d.az, ct: ct }))) { var er0 = $("#spErr"); er0.textContent = MSG_VUOTO.replace("«Prospect»", "«" + primoStato(dest) + "»"); er0.hidden = false; return; }   // 11/12 (Paolo)
  if (o.modo === "sposta") {
    var mot = (E.motivo ? E.motivo.value : "").trim(); if (!mot) { var er = $("#spErr"); er.textContent = "Spiega perché cambi pipeline: resterà nello storico del deal."; er.hidden = false; E.motivo.focus(); return; }
    /* 4/12 (Paolo): spostare riapre, tranne se lo metti Vinto, Perso o in Standby nella pipeline di arrivo */
    var tA = TIPO[stato], sb = !!(E.standby && E.standby.checked && tA === "aperto"), sbM = sb ? (E.sbMot.value || "").trim() : "";
    if (sb && !sbM) { var er2 = $("#spErr"); er2.textContent = "Scrivi il motivo dello standby."; er2.hidden = false; E.sbMot.focus(); return; }
    var eC0 = esito(d, o.src);
    if (tA !== "aperto" && eC0 !== tA) { chiediChiusura({ deal: d, tipo: tA, stato: stato, ok: function (dati) { if (tA === "perso") dati.nota = true; spEsegui(d, o, E, mot, dest, stato, resp, collab, ct, tA, sb, sbM, dati); } }); return; }
    spEsegui(d, o, E, mot, dest, stato, resp, collab, ct, tA, sb, sbM, null);
  } else {
    var ts = adesso(), n = { id: nuovoId(), _nuovo: true, idm: "", titolo: (E.titolo.value || "").trim() || d.titolo, az: d.az.slice(), ct: ct, resp: resp, collab: collab, stato: stato, esito: TIPO[stato],
      origine: d.origine || "", tag: (d.tag || []).slice(), pl: [dest], creato: ts, agg: ts, fine: "", desc: d.desc || "", azioni: [], scad: "", copia_di: d.id , creato_da: window.CRM_UT ? CRM_UT.ioId() : "" };
    deals.push(n); prepara(n); nuovi.push(n); salvaNuovi(); applicaCampi(); aggiornaDati(); sd.close(); disegna();
    toast("«" + n.titolo + "» duplicato in «" + dest + "» (" + stato + ")", function () {
      var i = deals.indexOf(n); if (i >= 0) deals.splice(i, 1); i = nuovi.indexOf(n); if (i >= 0) nuovi.splice(i, 1);
      salvaNuovi(); delete mod[n.id]; salva(); delete quando[n.id]; salvaQuando(); delete campi[n.id]; salvaCampi(); aggiornaDati(); if (aperto === n.id) dlg.close(); disegna(); if (aperto === d.id) schedaCorpo(d);
    });
    if (aperto === d.id) schedaCorpo(d);
  }
});
/* ---- pipeline scelta in barra: lavora in una sola pipeline (le altre spariscono da tutte le viste e dalla ricerca) */
try { var ap = localStorage.getItem("crm_amb"); if (ap && !S.pipP) S.pipP = ap; } catch (e) {} S.amb = "";
function salvaAmb() { try { localStorage.setItem("crm_amb", S.pipP || ""); } catch (e) {} }
S.esiP = [];   // esito nella vista a pipeline: di norma tutti, così le colonne Vinto e Perso restano piene
function riempiAmb() { var a = $("#amb"), pv = S.vista === "pipeline"; a.hidden = !pv; document.querySelector(".toolbar").classList.toggle("vp", pv); var op = function (p) { return "<option>" + esc(p) + "</option>"; }, gruppi = catNomi().filter(function (c) { return pipNomi().some(function (p) { return catP(p) === c; }); });
  a.innerHTML = (gruppi.length ? gruppi.map(function (c) { return '<optgroup label="' + esc(c) + '">' + pipNomi().filter(function (p) { return catP(p) === c; }).map(op).join("") + "</optgroup>"; }).join("") + pipNomi().filter(function (p) { return !catP(p); }).map(op).join("") : pipNomi().map(op).join("")) + (puoPipeline() ? '<option value="__gest">GESTISCI  \u2699</option>' : ""); a.value = S.amb; a.classList.toggle("attivo", !!S.amb); }
$("#amb").addEventListener("change", function (e) { if (e.target.value === "__gest") { e.target.value = S.pipP; apriPip(); return; } S.pipP = e.target.value; S.amb = S.pipP; salvaAmb(); disegna(true); });

/* ---- gestione delle pipeline: elenco, creazione, nome e stati (nome, tipo, ordine), eliminazione */
var pd = $("#pipD"), pb = $("#pipB"), PM = null, TIPI = ["aperto", "vinto", "perso"], TN = { aperto: "Aperto", vinto: "Vinto", perso: "Perso" };
var SCHEMA_BASE = [{ n: "Prospect", t: "aperto" }, { n: "Attivati", t: "aperto" }, { n: "In corso", t: "aperto" }, { n: "Vinto", t: "vinto" }, { n: "Perso", t: "perso" }];
makeDraggable(pd); $("#pipX").innerHTML = icon("x"); $("#gestPip").innerHTML = icon("settings");
function nDeal(p) { return deals.filter(function (d) { return d.pl.indexOf(p) >= 0; }).length; }
function nStato(p, s) { return deals.filter(function (d) { return d.pl.indexOf(p) >= 0 && st(d, p) === s; }).length; }
function copiaStati(da) { return (da ? defP(da).stati : SCHEMA_BASE).map(function (x) { return { o: null, n: x.n, t: x.t, g: x.g || 0 }; }); }
function dupPip(p) {   // copia della struttura (gli stati), senza deal; il nome riceve un numero progressivo da cambiare a mano
  var base = p.replace(/ \(\d+\)$/, ""), n = 2, nomi = pipNomi();
  while (nomi.indexOf(base + " (" + n + ")") >= 0) n++;
  var nome = base + " (" + n + ")";
  PP.ordine.splice(PP.ordine.indexOf(p) + 1, 0, nome); PP.def[nome] = { stati: defP(p).stati.map(function (x) { return { n: x.n, t: x.t, g: x.g || 0 }; }), rinom: {}, cat: catP(p) };
  nuovaPipCd(nome); ricostruisciTIPO(); salvaPP(); apriEd(nome); disegna(); toast("Creata «" + nome + "»: cambia il nome qui sotto");
  var i = $("#pnNome"); if (i) { i.focus(); i.select(); }
}
function apriPip(sel) {
  if (!puoPipeline()) { toast("Le pipeline le gestisce il responsabile del programma."); return; }   // 30/11, AV
  PM = { sel: null, ed: null }; apriEd(sel === undefined ? (S.pip || S.pipP || pipNomi()[0] || null) : sel);
  if (!pd.open) { pd.style.left = pd.style.top = ""; pd.classList.add("center"); openDialog(pd); }
}
function apriEd(p) {
  if (p && !puoPipeline(p)) { toast("«" + p + "» non è tua: puoi modificare solo le pipeline che hai creato."); p = null; }   // 30/11 (profili)
  PM.sel = p;
  PM.ed = p ? { orig: p, nome: p, cat: catP(p), stati: defP(p).stati.map(function (x) { return { o: x.n, n: x.n, t: x.t, g: x.g || 0 }; }), via: [], eli: false, dest: "" } : { orig: null, nome: "", cat: "", stati: copiaStati(""), via: [], eli: false, copia: "" };
  if (PM.ed.orig) ["vinto", "perso"].forEach(function (t) { var vistoUno = false; PM.ed.stati.forEach(function (x) { if (x.t === t) { if (vistoUno) x.t = "aperto"; vistoUno = true; } }); });
  rendiPip();
}
function leggiEd() {
  var E = PM && PM.ed; if (!E) return; var n = $("#pnNome"); if (n) E.nome = n.value; var ct = $("#pnCat"); if (ct) E.cat = ct.value;
  pb.querySelectorAll(".pst-r").forEach(function (r) { var x = E.stati[+r.dataset.i]; if (x) { x.n = r.querySelector(".pst-n").value; var on = r.querySelector(".pst-gon"), gv = r.querySelector(".pst-gv"); x.g = on && on.checked && gv ? Math.min(998, Math.max(1, parseInt(gv.value, 10) || 1)) : 0; } });
  pb.querySelectorAll("[data-via]").forEach(function (x) { if (E.via[+x.dataset.via]) E.via[+x.dataset.via].sost = x.value; });
  var c = $("#pnCopia"); if (c) E.copia = c.value; var dd = $("#pipDest"); if (dd) E.dest = dd.value;
}
/* win e fail: ogni pipeline ha esattamente uno stato di win e uno di fail, scelti da elenco o creati sul posto */
function idxT(E, t) { for (var i = 0; i < E.stati.length; i++) if (E.stati[i].t === t) return i; return -1; }
function wfH(E) {
  function blocco(t, id, tit, cls, ic, altro) {
    var cur = idxT(E, t), nuovo = t === "vinto" ? E.nuovoW : E.nuovoF;
    return '<div class="pst-wf ' + cls + '"><label>' + ic + " " + tit + ' <span class="hint">(obbligatorio)</span><select id="' + id + '"><option value="">\u2014 scegli \u2014</option>' +
      E.stati.map(function (x, i) { return x.n.trim() && i !== 0 && x.t !== altro ? '<option value="' + i + '"' + (i === cur ? " selected" : "") + ">" + esc(x.n.trim()) + "</option>" : ""; }).join("") +
      '<option value="__nuovo"' + (nuovo ? " selected" : "") + ">+ Crea nuovo stato\u2026</option></select></label>" +
      (nuovo ? '<input type="text" id="' + id + 'N" maxlength="40" placeholder="Nome del nuovo stato" aria-label="Nome del nuovo stato">' : "") + "</div>";
  }
  return '<div class="pst-wfs">' + blocco("vinto", "pnWin", "Stato di WIN", "win", '<span class="st-i win">\u2714</span>', "perso") + blocco("perso", "pnFail", "Stato di FAIL", "fail", '<span class="st-i fail">\u26D4</span>', "vinto") + "</div>";
}
function rendiPip() {
  var E = PM.ed, nomi = pipNomi(), corpo, eli = !!E.eli;
  pd.classList.toggle("pip-danger", eli); $("#pipT").textContent = eli ? "Elimina la pipeline «" + E.orig + "»" : "Pipeline: crea, modifica, gestisci, elimina";
  var lista = nomi.map(function (p, i) {
    return '<div class="pip-it' + (p === PM.sel ? " on" : "") + '" data-pit="' + esc(p) + '"><button type="button" class="pip-nome" data-p="' + esc(p) + '"><span>' + esc(p) + (catP(p) ? ' <span class="tag cat">' + esc(catP(p)) + "</span>" : "") + '</span> <span class="n">' + nDeal(p) + '</span></button><span class="pip-ord">' +
      '<button type="button" class="icon" data-dup="' + esc(p) + '" aria-label="Duplica ' + esc(p) + '" title="Duplica: copia gli stati, senza deal">' + icon("copy") + "</button>" +
      '<button type="button" class="icon" data-ord="-1" data-p="' + esc(p) + '" aria-label="Sposta su ' + esc(p) + '"' + (i === 0 ? " disabled" : "") + ">" + icon("up") + "</button>" +
      '<button type="button" class="icon" data-ord="1" data-p="' + esc(p) + '" aria-label="Sposta giù ' + esc(p) + '"' + (i === nomi.length - 1 ? " disabled" : "") + ">" + icon("down") + "</button></span></div>";
  }).join("") + (eli ? "" : '<button type="button" class="pip-nuova' + (PM.sel === null ? " on" : "") + '" id="pipNuova">+ Nuova pipeline</button>');
  if (E.eli) {
    var n = nDeal(E.orig);
    corpo = '<div class="pip-conf"><p class="pip-grave"><strong>Stai per eliminare la pipeline «' + esc(E.orig) + '».</strong></p>' +
      '<p class="pip-grave">Questa azione <strong>NON si può annullare</strong>: la pipeline e i suoi stati spariscono per sempre.</p>' +
      '<p class="pip-grave">I deal <strong>non vengono eliminati</strong>: ' + (n ? "tutti i " + n + " deal vanno nel gruppo «" + NA + "»" : "la pipeline è vuota, nessun deal da spostare") + (n ? ", e potrai riassegnarli a un\'altra pipeline." : ".") + "</p>" +
      '<div class="buttons"><span class="spacer"></span><button type="button" id="pipEliNo">Annulla</button><button type="button" class="danger-solid" id="pipEliSi">Sì, elimina la pipeline</button></div></div>';
  } else {
    var opz = E.stati.map(function (x) { return x.n.trim(); }).filter(Boolean), def = (E.stati.filter(function (x) { return x.t === "aperto" && x.n.trim(); })[0] || { n: opz[0] || "" }).n.trim();
    var righe = E.stati.map(function (x, i) {
      var cnt = (E.orig && x.o) ? nStato(E.orig, x.o) : 0;
      return '<div class="pst-r" data-i="' + i + '"><input type="text" class="pst-n" value="' + esc(x.n) + '" maxlength="40"' + (i === 0 ? ' title="Primo stato: è il Prospect, obbligatorio in ogni pipeline (si può rinominare, non eliminare né spostare)"' : i === 1 ? ' title="Secondo stato: «Attivati» di default, obbligatorio in ogni pipeline (si può rinominare, non eliminare né spostare). Qui passa chi è stato contattato in qualsiasi modo"' : "") + ' aria-label="Nome dello stato ' + (i + 1) + '"><span class="pst-t pst-' + x.t + '" title="' + TN[x.t] + '">' + (x.t === "vinto" ? "\u2714 Win" : x.t === "perso" ? "\u26D4 Fail" : "") + '</span>' + (i > 0 && x.t === "aperto" ? '<label class="pst-g" title="Durata massima in questo stato (facoltativa): oltre questi giorni, se nessuno lavora il deal, il deal risulta fermo"><input type="checkbox" class="pst-gon"' + (x.g ? " checked" : "") + ' aria-label="Durata massima"><input type="number" class="pst-gv" min="1" max="998" value="' + (x.g || 30) + '"' + (x.g ? "" : " disabled") + ' aria-label="Giorni"><span>g max</span></label>' : '<span class="pst-g"></span>') + '<span class="n" title="Deal in questo stato">' + (cnt || "") + "</span>" +
        '<button type="button" class="icon" data-act="su" aria-label="Sposta su"' + (i <= 2 ? " disabled" : "") + ">" + icon("up") + '</button><button type="button" class="icon" data-act="giu" aria-label="Sposta giù"' + (i <= 1 || i === E.stati.length - 1 ? " disabled" : "") + ">" + icon("down") + '</button><button type="button" class="icon" data-act="del" aria-label="Elimina lo stato"' + (i <= 1 ? " disabled" : "") + ">" + icon("x") + "</button></div>";
    }).join("");
    var via = E.via.map(function (v, j) {
      if (!v.sost || opz.indexOf(v.sost) < 0) v.sost = def;
      return '<div class="pst-via"><span>Stato «' + esc(v.o) + "» eliminato: sposta i " + v.cnt + " deal in</span><select data-via=\"" + j + '">' + optH(opz, v.sost) + "</select></div>";
    }).join("");
    corpo = '<label>Nome della pipeline<input type="text" id="pnNome" value="' + esc(E.nome) + '" maxlength="60"' + (E.orig === NA ? " disabled" : "") + "></label>" + (E.orig === NA ? '<p class="hint">«' + NA + '» è il gruppo dei deal senza pipeline: non si può rinominare né eliminare.</p>' : "") +
      '<label>Categoria<select id="pnCat"' + (E.orig === NA ? " disabled" : "") + '><option value="">— Nessuna —</option>' + catNomi().map(function (c) { return "<option" + (c === E.cat ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
      (!window.CRM_UT || CRM_UT.puoCategorie() ? '<div><button type="button" class="small" id="catGest">Gestisci categorie</button></div>' : "") +
      (!E.orig ? '<label>Parti da<select id="pnCopia"><option value="">Schema base (Prospect, Attivati, In corso, Vinto, Perso)</option>' + nomi.map(function (p) { return "<option" + (E.copia === p ? " selected" : "") + ">" + esc(p) + "</option>"; }).join("") + "</select></label>" : "") +
      wfH(E) + '<div class="pst-h"><span>Stati, nell\'ordine in cui compaiono</span><span class="hint">gli aperti vanno prima dei vinti e dei persi</span></div>' + righe +
      '<button type="button" id="pstAdd" class="small">+ Aggiungi uno stato</button>' + via + '<p class="sosp-err" id="pipErr" role="alert" hidden></p>' +
      '<div class="buttons">' + (E.orig ? '<button type="button" class="danger" id="pipEli"' + (E.orig === NA ? ' disabled title="Non si può eliminare: è dove finiscono i deal senza pipeline"' : "") + ">Elimina pipeline</button>" : "") +
      '<span class="spacer"></span><button type="button" id="pipChiudi">Chiudi</button><button type="button" class="primary" id="pipSalva">' + (E.orig ? "Salva" : "Crea pipeline") + "</button></div>";
  }
  pb.innerHTML = '<div class="pip-wrap"><div class="pip-lista">' + lista + '</div><div class="pip-ed">' + corpo + "</div></div>";
}
/* ---- gestione delle categorie delle pipeline: lista chiusa (fino a 15), rinominare cambia la categoria in tutte le pipeline che la usano */
var cdlg = $("#catD"), cb = $("#catB"), CM = null;
makeDraggable(cdlg); $("#catX").innerHTML = icon("x");
function nPipCat(c) { return PP.ordine.filter(function (p) { return catP(p) === c; }).length; }
function leggiCat() { if (!CM) return; cb.querySelectorAll("[data-ci]").forEach(function (i) { if (CM.righe[+i.dataset.ci]) CM.righe[+i.dataset.ci].n = i.value; }); }
function rendiCat() {
  var n = CM.righe.length, orf = PP.cats.filter(function (c) { return !CM.righe.some(function (r) { return r.o === c; }); }).reduce(function (s, c) { return s + nPipCat(c); }, 0);
  cb.innerHTML = '<p class="hint">Le categorie sono una lista chiusa: le pipeline ne scelgono una dal menu. Se cambi un nome, cambia in tutte le pipeline che lo usano.</p>' +
    CM.righe.map(function (r, i) { var c = r.o ? nPipCat(r.o) : 0;
      return '<div class="cat-r"><input type="text" data-ci="' + i + '" value="' + esc(r.n) + '" maxlength="30" aria-label="Nome della categoria ' + (i + 1) + '"><span class="n" title="Pipeline che la usano">' + (c ? c + (c === 1 ? " pipeline" : " pipeline") : "") + '</span><button type="button" class="icon" data-cdel="' + i + '" aria-label="Elimina la categoria" title="Elimina">' + icon("x") + "</button></div>"; }).join("") +
    '<div class="cat-add"><button type="button" class="small" id="catAdd"' + (n >= CAT_MAX ? " disabled" : "") + ">+ Aggiungi categoria</button><span class=\"hint\" id=\"catCont\">" + n + " / " + CAT_MAX + " categorie</span></div>" +
    (orf ? '<p class="hint">Eliminando, ' + orf + (orf === 1 ? " pipeline resta" : " pipeline restano") + " senza categoria.</p>" : "") + '<p class="sosp-err" id="catErr" role="alert" hidden></p>' +
    '<div class="buttons"><span class="spacer"></span><button type="button" id="catAnn">Annulla</button><button type="button" class="primary" id="catSalva">Salva</button></div>';
}
function apriCat() { if (PM && PM.ed) leggiEd(); CM = { righe: PP.cats.map(function (c) { return { o: c, n: c }; }) }; rendiCat(); if (!cdlg.open) { cdlg.style.left = cdlg.style.top = ""; cdlg.classList.add("center"); openDialog(cdlg); } }
function salvaCat() {
  leggiCat(); var m = $("#catErr"), nomi = CM.righe.map(function (r) { r.n = r.n.trim().replace(/\s+/g, " "); if (r.n) r.n = r.n.charAt(0).toUpperCase() + r.n.slice(1); return r.n; }), err = "";
  if (nomi.some(function (x) { return !x; })) err = "Ogni categoria ha bisogno di un nome."; else if (nomi.length > CAT_MAX) err = "Al massimo " + CAT_MAX + " categorie.";
  else nomi.forEach(function (x, i) { if (!err && nomi.some(function (y, q) { return q !== i && y.toLowerCase() === x.toLowerCase(); })) err = "La categoria «" + x + "» compare due volte."; });
  if (err) { m.textContent = err; m.hidden = false; nudge(cdlg); return; }
  var mappa = {}; CM.righe.forEach(function (r) { if (r.o) mappa[r.o] = r.n; });
  PP.ordine.forEach(function (p) { var c = PP.def[p] && PP.def[p].cat; if (c) PP.def[p].cat = mappa[c] || ""; });
  if (PM && PM.ed) PM.ed.cat = mappa[PM.ed.cat] || "";
  PP.cats = nomi; salvaPP(); cdlg.close(); if (pd.open) rendiPip(); disegna(); toast("Categorie salvate");
}
pb.addEventListener("click", function (e) { if (e.target.closest("#catGest")) apriCat(); });
cb.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; leggiCat();
  if (b.id === "catAdd") { CM.righe.push({ o: null, n: "" }); rendiCat(); var l = cb.querySelectorAll("[data-ci]"); l[l.length - 1].focus(); }
  else if (b.dataset.cdel !== undefined) { CM.righe.splice(+b.dataset.cdel, 1); rendiCat(); }
  else if (b.id === "catAnn") cdlg.close(); else if (b.id === "catSalva") salvaCat();
});
cb.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.dataset.ci !== undefined) { e.preventDefault(); salvaCat(); } });
function ordina(l) { return l.filter(function (x) { return x.t === "aperto"; }).concat(l.filter(function (x) { return x.t !== "aperto"; })); }
function validaEd(E) {
  if (E.orig === NA) E.nome = NA;
  var nome = E.nome.trim(), altri = pipNomi().filter(function (x) { return x !== E.orig; }), nomiS = E.stati.map(function (x) { return x.n.trim(); }), vis = {}, i;
  if (!nome) return "Scrivi il nome della pipeline.";
  if (nome.indexOf("|") >= 0) return "Il nome non può contenere il segno |.";
  if (altri.some(function (x) { return x.toLowerCase() === nome.toLowerCase(); })) return "Esiste già una pipeline chiamata «" + nome + "».";
  if (!nomiS.length) return "Serve almeno uno stato.";
  if (nomiS.some(function (x) { return !x; })) return "Ogni stato ha bisogno di un nome.";
  for (i = 0; i < nomiS.length; i++) { var k = nomiS[i].toLowerCase(); if (vis[k]) return "Lo stato «" + nomiS[i] + "» compare due volte."; vis[k] = 1; }
  if (!E.stati.some(function (x) { return x.t === "aperto"; })) return "Serve almeno uno stato di tipo Aperto.";
  if (E.stati[0].t !== "aperto") return "Il primo stato è il Prospect e deve essere uno stato aperto.";
  if (E.stati.length < 2 || E.stati[1].t !== "aperto") return "Il secondo stato (Attivati) è obbligatorio e deve essere uno stato aperto.";
  if (E.nuovoW || idxT(E, "vinto") < 0) return "Indica lo stato di WIN: sceglilo dall'elenco o crealo.";
  if (E.nuovoF || idxT(E, "perso") < 0) return "Indica lo stato di FAIL: sceglilo dall'elenco o crealo.";
  for (i = 0; i < E.stati.length; i++) {
    var x = E.stati[i], n = x.n.trim(), cf = null;
    altri.forEach(function (q) { defP(q).stati.forEach(function (y) { if (y.n === n && y.t !== x.t) cf = [q, y.t]; }); });
    if (cf) return "«" + n + "» è già usato in «" + cf[0] + "» come " + TN[cf[1]].toLowerCase() + ": un nome di stato ha lo stesso tipo in tutte le pipeline.";
  }
  for (i = 0; i < E.via.length; i++) if (nomiS.indexOf(E.via[i].sost) < 0) return "Scegli dove spostare i deal dello stato «" + E.via[i].o + "».";
  return "";
}
function comp(rin, a, b) {   // dal nome a al nome b, componendo con le rinomine già fatte (i deal del file portano i nomi originali)
  BASES.forEach(function (x) { var cur = rin[x.n] !== undefined ? rin[x.n] : x.n; if (cur === a) rin[x.n] = b; });
  Object.keys(rin).forEach(function (k) { if (rin[k] === a) rin[k] = b; });
}
function remapStato(p, a, b) {   // tutti i deal della pipeline p che stanno nello stato a passano a b
  if (a === b) return; var df = matP(p); comp(df.rinom, a, b);
  Object.keys(mod).forEach(function (id) { if (mod[id][p] === a) mod[id][p] = b; });
  nuovi.forEach(function (d) { if (d.pl.indexOf(p) >= 0 && d.stato === a) d.stato = b; });
  var ka = p + "|" + a, kb = p + "|" + b; if (ord[ka]) { ord[kb] = (ord[kb] || []).concat(ord[ka]); delete ord[ka]; }
}
function rinominaPip(a, b) {
  var cambia = function (arr) { return arr.map(function (x) { return x === a ? b : x; }); }, sposta = function (o) { Object.keys(o).forEach(function (id) { if (o[id][a] !== undefined) { o[id][b] = o[id][a]; delete o[id][a]; } }); };
  PP.ordine = cambia(PP.ordine); if (PP.def[a]) { PP.def[b] = PP.def[a]; delete PP.def[a]; }
  BASEP.forEach(function (x) { if ((PP.ren[x] || x) === a) PP.ren[x] = b; });
  sposta(mod); sposta(quando);
  Object.keys(ord).forEach(function (k) { if (k.indexOf(a + "|") === 0) { ord[b + k.slice(a.length)] = ord[k]; delete ord[k]; } });
  Object.keys(campi).forEach(function (id) { if (campi[id].pl) campi[id].pl = cambia(campi[id].pl); });
  deals.forEach(function (d) { if (d._opl) d._opl = cambia(d._opl); d.pl = cambia(d.pl); });
  if (S.pipP === a) S.pipP = b; S.fl.pip = cambia(S.fl.pip); if (S.amb === a) { S.amb = b; salvaAmb(); }
  applicaCampi();
}
function mappaStato(dest, s, t) {
  var l = defP(dest).stati, uguale = l.filter(function (x) { return x.n === s && x.t === t; })[0]; if (uguale) return s;
  var perTipo = l.filter(function (x) { return x.t === t; })[0], ap = l.filter(function (x) { return x.t === "aperto"; })[0]; return (perTipo || ap || l[0]).n;
}
function salvaTutto() { salvaPP(); salvaOrd(); salvaNuovi(); salva(); salvaCampi(); salvaQuando(); }
function salvaEd() {
  leggiEd(); var E = PM.ed, err = validaEd(E), m = $("#pipErr");
  if (err) { m.textContent = err; m.hidden = false; nudge(pd); return; }
  if (E.orig === NA) E.nome = NA;
  var nome = E.nome.trim(), stati = ordina(E.stati.map(function (x) { return { o: x.o, n: x.n.trim(), t: x.t, g: x.t === "aperto" ? (x.g || 0) : 0 }; }));
  if (!E.orig) {
    PP.ordine.push(nome); PP.def[nome] = { stati: stati.map(function (x) { return { n: x.n, t: x.t, g: x.g || 0 }; }), rinom: {}, cat: normCat(E.cat) }; nuovaPipCd(nome);
    ricostruisciTIPO(); salvaPP(); PM.sel = nome; apriEd(nome); disegna(); toast("Pipeline «" + nome + "» creata"); return;
  }
  var p = E.orig, ops = [], k = 0; matP(p);
  E.via.forEach(function (v) { ops.push({ da: v.o, a: v.sost, tmp: "\u0001" + (k++) }); });
  stati.forEach(function (x) { if (x.o && x.o !== x.n) ops.push({ da: x.o, a: x.n, tmp: "\u0001" + (k++) }); });
  ops.forEach(function (o) { remapStato(p, o.da, o.tmp); }); ops.forEach(function (o) { remapStato(p, o.tmp, o.a); });   // passando da un nome provvisorio, così anche gli scambi di nome funzionano
  PP.def[p].stati = stati.map(function (x, i) { return { n: x.n, t: x.t, g: i > 0 ? (x.g || 0) : 0 }; });   // durata massima: mai sul Prospect
  PP.def[p].cat = E.orig === NA ? "" : normCat(E.cat);
  if (nome !== p) rinominaPip(p, nome);
  ricostruisciTIPO(); salvaTutto(); PM.sel = nome; apriEd(nome); disegna(); toast("Pipeline «" + nome + "» salvata");
}
function eliminaPip(p, dest) {
  deals.forEach(function (d) {
    if (d.pl.indexOf(p) < 0) return; var s0 = st(d, p), t0 = TIPO[s0];
    if (d.pl.indexOf(dest) >= 0) setCampoQ(d, "pl", d.pl.filter(function (x) { return x !== p; }));
    else { setCampoQ(d, "pl", d.pl.map(function (x) { return x === p ? dest : x; })); var ns = mappaStato(dest, s0, t0); forzaSt(d, dest, ns); if (window.CRM_AZ && window.CRM_AZ.forzatura) window.CRM_AZ.forzatura(d.id, { k: "pipeline", titolo: "Cambio di pipeline", da: "«" + p + "» · «" + s0 + "»", a: "«" + dest + "» · «" + ns + "»", motivo: "La pipeline «" + p + "» è stata eliminata: il deal è stato spostato qui in automatico." }); }
    if (mod[d.id]) { delete mod[d.id][p]; if (!Object.keys(mod[d.id]).length) delete mod[d.id]; }
    if (quando[d.id]) { delete quando[d.id][p]; if (!Object.keys(quando[d.id]).length) delete quando[d.id]; }
  });
  Object.keys(ord).forEach(function (k) { if (k.indexOf(p + "|") === 0) delete ord[k]; });
  PP.ordine = PP.ordine.filter(function (x) { return x !== p; }); BASEP.forEach(function (b) { if ((PP.ren[b] || b) === p) { PP.canc.push(b); delete PP.ren[b]; } }); delete PP.def[p];
  if (S.pipP === p) S.pipP = dest || PP.ordine[0]; S.fl.pip = S.fl.pip.filter(function (x) { return x !== p; }); if (S.amb === p) { S.amb = ""; salvaAmb(); }
  applicaCampi(); ricostruisciTIPO(); salvaTutto();
}
pb.addEventListener("click", function (e) {
  var t = e.target, E = PM && PM.ed; if (!E) return;
  var b = t.closest("button"); if (!b) return;
  if (b.classList.contains("pip-nome")) { leggiEd(); apriEd(b.dataset.p); return; }
  if (b.dataset.ord) {
    leggiEd(); var i = PP.ordine.indexOf(b.dataset.p), j = i + (+b.dataset.ord); if (i < 0 || j < 0 || j >= PP.ordine.length) return;
    var x = PP.ordine[i]; PP.ordine[i] = PP.ordine[j]; PP.ordine[j] = x; salvaPP(); rendiPip(); disegna(); return;
  }
  if (b.dataset.dup) { leggiEd(); dupPip(b.dataset.dup); return; }
  if (b.id === "pipNuova") { leggiEd(); apriEd(null); return; }
  if (b.dataset.act) {
    leggiEd(); var r = b.closest(".pst-r"), k = +r.dataset.i;
    if (b.dataset.act === "su" && k > 2) { var a = E.stati[k]; E.stati[k] = E.stati[k - 1]; E.stati[k - 1] = a; }
    if (b.dataset.act === "giu" && k > 1 && k < E.stati.length - 1) { var c = E.stati[k]; E.stati[k] = E.stati[k + 1]; E.stati[k + 1] = c; }
    if (b.dataset.act === "del" && k > 1) { var z = E.stati.splice(k, 1)[0], cnt = (E.orig && z.o) ? nStato(E.orig, z.o) : 0; if (cnt > 0) E.via.push({ o: z.o, cnt: cnt, sost: "" }); }
    rendiPip(); return;
  }
  if (b.id === "pstAdd") { leggiEd(); E.stati.push({ o: null, n: "", t: "aperto" }); rendiPip(); var ins = pb.querySelectorAll(".pst-n"); ins[ins.length - 1].focus(); return; }
  if (b.id === "pipSalva") { salvaEd(); return; }
  if (b.id === "pipChiudi") { pd.close(); return; }
  if (b.id === "pipEli") { leggiEd(); E.eli = true; rendiPip(); return; }
  if (b.id === "pipEliNo") { leggiEd(); E.eli = false; rendiPip(); return; }
  if (b.id === "pipEliSi") {
    leggiEd(); var nome = E.orig; if (nome === NA) return;
    eliminaPip(nome, NA); PM.sel = pipNomi()[0] || null; apriEd(PM.sel); disegna(); toast("Pipeline «" + nome + "» eliminata"); return;
  }
});
pb.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.target.id === "pnWinN" || e.target.id === "pnFailN")) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); } });
pb.addEventListener("change", function (e) {
  var E = PM && PM.ed; if (!E) return;
  if (e.target.id === "pnCopia") { var v = e.target.value; leggiEd(); E.copia = v; E.stati = copiaStati(v); rendiPip(); return; }
  if (e.target.id === "pnWin" || e.target.id === "pnFail") {
    leggiEd(); var vt = e.target.id === "pnWin" ? "vinto" : "perso", v = e.target.value, chiave = vt === "vinto" ? "nuovoW" : "nuovoF";
    E.stati.forEach(function (x) { if (x.t === vt) x.t = "aperto"; }); E[chiave] = v === "__nuovo";
    if (v !== "" && v !== "__nuovo") E.stati[+v].t = vt; rendiPip(); var ni = $("#" + e.target.id + "N"); if (ni) ni.focus(); return;
  }
  if (e.target.id === "pnWinN" || e.target.id === "pnFailN") {
    var nm = e.target.value.trim().replace(/\s+/g, " "), vt2 = e.target.id === "pnWinN" ? "vinto" : "perso", ch2 = vt2 === "vinto" ? "nuovoW" : "nuovoF"; if (!nm) return; leggiEd();
    var ex = -1; E.stati.forEach(function (x, i) { if (x.n.trim().toLowerCase() === nm.toLowerCase()) ex = i; });
    E.stati.forEach(function (x) { if (x.t === vt2) x.t = "aperto"; });
    if (ex >= 0) E.stati[ex].t = vt2; else E.stati.push({ o: null, n: nm, t: vt2 }); E[ch2] = false; setTimeout(function () { if (PM && PM.ed === E) rendiPip(); }, 0); return;
  }
  if (e.target.matches(".pst-n") && E.via.length) { leggiEd(); rendiPip(); }
  if (e.target.matches(".pst-gon")) { var gv = e.target.parentNode.querySelector(".pst-gv"); if (gv) { gv.disabled = !e.target.checked; if (e.target.checked) gv.focus(); } }
});
pb.addEventListener("contextmenu", function (e) {
  var it = e.target.closest(".pip-it"); if (!it || !PM) return; var p = it.dataset.pit;
  var voci = [{ icon: "copy", label: "Duplica", run: function () { leggiEd(); dupPip(p); } }];
  if (p !== NA) voci.push({ icon: "trash", label: "Elimina…", danger: true, run: function () { leggiEd(); apriEd(p); PM.ed.eli = true; rendiPip(); } });
  openMenu(e, p, voci);
});
$("#pipX").addEventListener("click", function () { pd.close(); }); pd.tryClose = function () { pd.close(); };
pd.addEventListener("close", function () { PM = null; });
$("#gestPip").addEventListener("click", function () { apriPip(); });
$("#gestPip").hidden = !puoPipeline();
$("#nuovaPip").innerHTML = icon("plus", "ic sm") + " Pipeline";   // 1/12 (Paolo): accanto al titolo, solo a chi può creare pipeline
$("#nuovaPip").hidden = !puoPipeline(null);
$("#nuovaPip").addEventListener("click", function (e) { e.stopPropagation(); apriPip(null); });
$("#nuovo").hidden = !!(window.CRM_UT && !CRM_UT.puoCreareDeal());   // 30/11 (profili): «Nuovo deal» solo a chi può crearne   // 30/11, AV: la rotellina solo per chi può gestire le pipeline
/* ==MODULI== */

/* ---- navigazione tra le colonne */
function leftDi(c, b) { return c.getBoundingClientRect().left - b.getBoundingClientRect().left + b.scrollLeft; }
function scorr() { return S.vista === "bacheca" ? $("#vBacheca") : $(".board"); }   // il contenitore che scorre: la board della pipeline o la bacheca
function colonne(b) { return [].slice.call(b.querySelectorAll(S.vista === "bacheca" ? ".bac-h" : ".col")); }   // nella bacheca le colonne si leggono dalle intestazioni
function vaA(x) { var b = scorr(); if (b) b.scrollTo({ left: x, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
function passo(dir) {
  var b = scorr(); if (!b) return; var cs = colonne(b), x = b.scrollLeft, t;
  if (dir > 0) { t = cs.map(function (c) { return leftDi(c, b); }).filter(function (l) { return l > x + 2; })[0]; if (t === undefined) t = b.scrollWidth; }
  else { t = cs.map(function (c) { return leftDi(c, b); }).filter(function (l) { return l < x - 2; }).pop(); if (t === undefined) t = 0; }
  vaA(t);
}
var SHORT = { "Connessione accettata": "Connessione", "Chiamata senza risposta": "Senza risposta", "Fissata call meeting": "Call fissata" };
function voci() {   // le colonne di cui costruire tacche e frecce: stati (pipeline) o gruppi scelti (bacheca)
  if (S.vista === "bacheca") return [].slice.call(document.querySelectorAll("#vBacheca .bac-h")).map(function (h) { return { s: h.querySelector("span").textContent, n: +h.querySelector(".n").textContent, esito: false, sep: false, tipo: "" }; });
  var conta = [].slice.call(document.querySelectorAll(".col")).map(function (c) { return +c.querySelector(".n").textContent; });
  var LS = statiP(S.pip), nAp = LS.filter(function (s) { return TIPO[s] === "aperto"; }).length;
  return LS.map(function (s, i) { return { s: s, n: conta[i], esito: TIPO[s] !== "aperto", sep: i === nAp, tipo: TIPO[s] }; });
}
var MAXTACCHE = 16;
function scrubVai(e) {   // clic o trascinamento sulla barra: porta in vista la colonna corrispondente
  var sc = document.querySelector(".scrub"), b = scorr(); if (!sc || !b) return;
  var cs = colonne(b), r = sc.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), c = cs[Math.min(cs.length - 1, Math.floor(f * cs.length))];
  if (c) b.scrollLeft = leftDi(c, b);
}
document.addEventListener("pointerdown", function (e) {
  var sc = e.target.closest && e.target.closest(".scrub"); if (!sc) return; e.preventDefault(); scrubVai(e);
  var mv = function (x) { scrubVai(x); }, up = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
  addEventListener("pointermove", mv); addEventListener("pointerup", up);
});
function progresso() {   // costruisce l'indicatore scelto (tacche, frecce o nessuno)
  var pip = S.vista === "pipeline" || S.vista === "bacheca", m = S.vista === "bacheca" ? "tacche" : S.prog;   // nella bacheca solo le tacche, fisse
  $("#tacche").hidden = !(pip && m === "tacche"); $("#nastro").hidden = !(pip && m === "frecce");
  document.querySelectorAll("#prog button").forEach(function (x) { x.classList.toggle("on", x.dataset.p === m); });
  if (!pip) return;
  var V = voci();
  var TC = $("#tacche"), compatto = m === "tacche" && V.length > MAXTACCHE;   // con troppe colonne (per esempio la bacheca per azienda) le tacche non ci stanno: al loro posto una barra con il tratto in vista
  TC.classList.toggle("compatto", compatto);
  if (compatto) TC.innerHTML = '<div class="scrub" role="slider" aria-label="Posizione tra le colonne" aria-valuemin="1" aria-valuemax="' + V.length + '" title="Clic o trascina per scorrere tra le ' + V.length + ' colonne"><div class="scrub-th"></div></div><span class="scrub-t"></span>';
  else if (m === "tacche") TC.innerHTML = V.map(function (v, i) {
    return '<button class="tick' + (v.esito ? " esito" : "") + (v.sep ? " sep" : "") + '" data-i="' + i + '" title="' + esc(v.s) + " · " + v.n + ' deal" aria-label="Vai a ' + esc(v.s) + '"></button>';
  }).join("");
  if (m === "frecce") $("#nastro").innerHTML = V.map(function (v, i) {
    return '<button class="step' + (v.esito ? " esito " + v.tipo + (v.sep ? " sep" : "") : "") + '" data-i="' + i + '" title="' + esc(v.s) + '"><b>' + v.n + '</b><span class="lab">' + esc(SHORT[v.s] || v.s) + "</span></button>";
  }).join("");
}
function navStato() {
  var b = scorr(); if (!b) return;
  $("#navSx").disabled = $("#navInizio").disabled = b.scrollLeft <= 1;
  $("#navDx").disabled = b.scrollLeft >= b.scrollWidth - b.clientWidth - 1;
  var br = b.getBoundingClientRect(), pos = colonne(b).map(function (c) {
    var r = c.getBoundingClientRect(), ov = Math.min(r.right, br.right) - Math.max(r.left, br.left);
    var p = ov >= r.width * 0.5 ? "vista" : (r.left < br.left ? "prima" : "dopo");
    c.classList.toggle("vistacol", p === "vista" && S.prog === "frecce" && S.vista !== "bacheca"); return p;
  });
  document.querySelectorAll("button.tick").forEach(function (t) { t.classList.toggle("on", pos[+t.dataset.i] === "vista"); });
  var th = document.querySelector(".scrub-th");
  if (th) {
    var N = pos.length, a = pos.indexOf("vista"), z = pos.lastIndexOf("vista"); if (a < 0) { a = pos.indexOf("dopo"); if (a < 0) a = Math.max(0, N - 1); z = a; }
    th.style.left = (a / N * 100) + "%"; th.style.width = Math.max(3, (z - a + 1) / N * 100) + "%";
    $(".scrub-t").textContent = (a + 1) + "–" + (z + 1) + " di " + N; document.querySelector(".scrub").setAttribute("aria-valuenow", a + 1);
  }
  document.querySelectorAll("button.step").forEach(function (t) {
    var p = pos[+t.dataset.i], esito = t.classList.contains("esito");
    t.classList.toggle("vista", p === "vista"); t.classList.toggle("prima", p === "prima" && !esito);
  });
}
/* ---- stile dell'indicatore: pulsante con menu a tendina (tacche / frecce / nessuno) */
$("#stile").innerHTML = 'Stile' + icon("down");
var STILI = [["tacche", "Tacche", "una lineetta per colonna"], ["frecce", "Frecce", "il percorso in una riga"], ["nessuno", "Nessuno", ""]];
function menuStile(btn) {
  var r = btn.getBoundingClientRect(); btn.setAttribute("aria-expanded", "true");
  openMenu({ preventDefault: function () {}, clientX: r.left, clientY: r.bottom + 4 }, "Indicatore di posizione", STILI.map(function (s) {
    return { label: s[1], hint: S.prog === s[0] ? "Attuale" : s[2], run: function () { S.prog = s[0]; try { localStorage.setItem("crm_progresso", S.prog); } catch (x) {} progresso(); navStato(); } };
  }));
  var f = function () { if (!document.querySelector(".ctx")) { btn.setAttribute("aria-expanded", "false"); removeEventListener("pointerup", f, true); removeEventListener("keyup", f, true); } };
  setTimeout(function () { addEventListener("pointerup", function g() { setTimeout(f); removeEventListener("pointerup", g, true); }, true); addEventListener("keyup", f, true); }, 0);
}
/* ---- menu laterale nascondibile */
$("#menuToggle").innerHTML = icon("panel");
function menuLaterale(v) {
  if (v) S.menu = v; else S.menu = S.menu === "aperto" ? "chiuso" : "aperto";
  var chiuso = S.menu === "chiuso", lay = $(".layout");
  lay.classList.toggle("chiuso", chiuso); lay.querySelector("aside").inert = chiuso;
  var t = $("#menuToggle"); t.setAttribute("aria-expanded", String(!chiuso)); t.setAttribute("aria-label", chiuso ? "Mostra il menu" : "Nascondi il menu");
  try { localStorage.setItem("crm_menu", S.menu); } catch (e) {}
  setTimeout(navStato, 300);
}
function segnoFiltri(btn, n) { if (!btn) return; if (n) btn.setAttribute("data-nf", n); else btn.removeAttribute("data-nf"); btn.title = "Nascondi o mostra il menu (M)" + (n ? " · " + n + (n === 1 ? " filtro attivo" : " filtri attivi") : ""); }   // 29/11: a menu chiuso il pulsante mostra quanti filtri laterali sono attivi
menuLaterale(S.menu);
function vaColonna(i) {   // tacche e frecce: a sinistra torna indietro fino a quella colonna; a destra avanza il minimo (a passi di colonna) finché è tutta in vista; se è già in vista, la segna con una scossa
  var b = scorr(), cs = b ? colonne(b) : [], c = cs[i]; if (!c) return;
  var br = b.getBoundingClientRect(), r = c.getBoundingClientRect(), x = b.scrollLeft, L = leftDi(c, b);
  if (r.left < br.left - 2) { vaA(L); return; }
  if (r.right <= br.right + 2) { nudge(c.querySelector(".col-h") || c); return; }
  var prima = cs.filter(function (k) { var q = k.getBoundingClientRect(); return q.left > br.left - 2 && Math.min(q.right, br.right) - Math.max(q.left, br.left) < q.width * 0.5; })[0];   // come navStato: «in vista» = almeno metà visibile
  if (c === prima) {   // la prima colonna non (del tutto) in vista a destra: la vista scala di una sola colonna
    var uno = cs.map(function (k) { return leftDi(k, b); }).filter(function (l) { return l > x + 2; })[0];
    vaA(uno === undefined ? b.scrollWidth - b.clientWidth : uno); return;
  }
  var serve = L + r.width - b.clientWidth, t = cs.map(function (k) { return leftDi(k, b); }).filter(function (l) { return l >= serve - 2 && l > x + 2; })[0];
  vaA(t === undefined ? b.scrollWidth - b.clientWidth : t);
}
$("#navSx").addEventListener("click", function () { passo(-1); });
$("#navDx").addEventListener("click", function () { passo(1); });
$("#navInizio").addEventListener("click", function () { vaA(0); });
$("#vPipeline").addEventListener("scroll", navStato, true); $("#vBacheca").addEventListener("scroll", navStato, true);
addEventListener("resize", navStato);

/* ---- gesti */
document.addEventListener("click", function (e) {
  var b = e.target.closest("#vista button"); if (b) { S.vista = b.dataset.v; disegna(true); return; }
  var sb = e.target.closest("#stile"); if (sb) { menuStile(sb); return; }
  if (e.target.closest("#nuovo")) { apriNuovo(); return; }
  var ng = e.target.closest("[data-nuovo-g]"); if (ng) { var gc = ng.dataset.nuovoG, gk = ng.dataset.k; apriNuovo(gc === "stato" ? { stato: gk } : gc === "resp" ? { resp: gk } : { pip: gk }); return; }
  var gh = e.target.closest("tr.gh"); if (gh) { S.chiusi[gh.dataset.gk] = !S.chiusi[gh.dataset.gk]; disegna(); var q = document.querySelector('tr.gh[data-gk="' + gh.dataset.gk.replace(/"/g, "\\\"") + '"]'); if (q) q.focus(); return; }
  var ns = e.target.closest("[data-nuovo-stato]"); if (ns) { apriNuovo({ stato: ns.dataset.nuovoStato }); return; }
  var mt = e.target.closest("#menuToggle"); if (mt) { menuLaterale(); return; }
  var ti = e.target.closest("button.tick, button.step"); if (ti) { vaColonna(+ti.dataset.i); return; }
  var tb = e.target.closest("#tema button"); if (tb) { applyTheme(tb.dataset.t); segTema(); return; }
  var th = e.target.closest("th[data-o]"); if (th) { var o = th.dataset.o; if (S.ord === o) S.dir *= -1; else { S.ord = o; S.dir = (o === "agg" ? -1 : 1); } disegna(); return; }
  if (e.target.closest("#azz2")) { azzera(); return; }
  var r = e.target.closest(TILE); if (r) scheda(r.dataset.id);
});
document.addEventListener("keydown", function (e) {
  if (e.key !== "Enter" || isTyping(e)) return;
  var gr = e.target.closest && e.target.closest("tr.gh"); if (gr) { e.preventDefault(); gr.click(); return; }
  var r = e.target.closest && e.target.closest(TILE); if (!r) return;
  scheda(r.dataset.id);
});
/* ---- nuovo deal dall'area: doppio clic o tasto destro su un giorno del calendario, una colonna della pipeline
   o una colonna/cella della bacheca; precompila il campo di quell'area (scadenza, stato, responsabile, pipeline) */
function preGr(c, k) { return k === "" || k == null ? null : c === "stato" ? { stato: k } : c === "resp" ? { resp: k } : c === "pip" ? { pip: k } : null; }
function areaNuovo(t) {
  if (!t.closest || t.closest(TILE + ", button, input, select, textarea, a, dialog, .ctx, .toast, #bar, .lane-h, .bac-sep, .toolbar, .cal-bar, #nastro, aside")) return null;
  var g1 = S.gr.bacheca[0] || "resp", g2 = S.gr.bacheca[1] || "", el, pre, ds;
  if (S.vista === "pipeline" && (el = t.closest(".col"))) return { pre: { stato: el.dataset.s }, ds: "stato " + el.dataset.s };
  if (S.vista === "bacheca") {
    if ((el = t.closest(".cell"))) { pre = Object.assign({}, preGr(g2, el.dataset.l) || {}, preGr(g1, el.dataset.g) || {}); }
    else if ((el = t.closest(".bac-h"))) pre = preGr(g1, el.dataset.k) || {};
    else return null;
    ds = Object.keys(pre).map(function (c) { return c === "resp" ? "responsabile " + pre.resp : c === "pip" ? "pipeline " + pre.pip : "stato " + pre.stato; }).join(", ");
    return { pre: pre, ds: ds };
  }
  return null;
}
document.addEventListener("dblclick", function (e) {
  var a = areaNuovo(e.target); if (!a) return;
  var sel = getSelection(); if (sel) sel.removeAllRanges();
  apriNuovo(a.pre);
});
document.addEventListener("contextmenu", function (e) {
  var r = e.target.closest(TILE); if (r) { menuDeal(e, byId(r.dataset.id)); return; }
  var a = areaNuovo(e.target); if (!a) return;
  openMenu(e, "Questa area", [{ icon: "plus", label: "Nuovo deal", hint: a.ds, run: function () { apriNuovo(a.pre); } }]);
});

var vp = $("#vPipeline"), dragId = null;
vp.addEventListener("dragstart", function (e) {
  var c = e.target.closest(".card"); if (!c) return;
  if (ro(byId(c.dataset.id))) { e.preventDefault(); toast(MSG_RO); return; }
  dragId = c.dataset.id; e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move";
  setTimeout(function () { c.classList.add("dragging"); }, 0);
});
var dropBefore = null;
function togliLinea() { var l = vp.querySelector(".drop-line"); if (l) l.remove(); }
vp.addEventListener("dragend", function () { dragId = null; togliLinea(); vp.querySelectorAll(".dragging,.over").forEach(function (x) { x.classList.remove("dragging", "over"); }); });
vp.addEventListener("dragover", function (e) {
  var c = e.target.closest(".col"); if (!c || !dragId) return;
  e.preventDefault(); e.dataTransfer.dropEffect = "move";
  if (!c.classList.contains("over")) { vp.querySelectorAll(".over").forEach(function (x) { x.classList.remove("over"); }); c.classList.add("over"); }
  var cards = c.querySelector(".cards"), line = vp.querySelector(".drop-line");
  if (!line) { line = document.createElement("div"); line.className = "drop-line"; }
  if (line.parentNode !== cards) cards.append(line);
  var list = [].slice.call(cards.querySelectorAll(".card:not(.dragging)")), before = null, i;
  for (i = 0; i < list.length; i++) { var r = list[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = list[i]; break; } }
  var half = (parseFloat(getComputedStyle(cards).rowGap) || 0) / 2, top = 0;
  if (before) top = before.offsetTop - half; else if (list.length) { var u = list[list.length - 1]; top = u.offsetTop + u.offsetHeight + half; }
  line.style.top = top + "px"; dropBefore = before ? before.dataset.id : null;
});
vp.addEventListener("dragleave", function (e) { var c = e.target.closest(".col"); if (c && !c.contains(e.relatedTarget)) { c.classList.remove("over"); togliLinea(); } });
vp.addEventListener("drop", function (e) {
  var c = e.target.closest(".col"); if (!c || !dragId) return;
  e.preventDefault(); var d = byId(dragId); dragId = null; c.classList.remove("over"); togliLinea(); posiziona(d, S.pip, c.dataset.s, dropBefore);
});

/* ---- raggruppamenti: menu «Visualizza per» e trascinamento nella bacheca */
function cambiaGr(i, v) {
  var k = S.vista === "bacheca" ? "bacheca" : "elenco", g = S.gr[k];
  g[i] = v; if (g[0] && g[0] === g[1]) g[1] = ""; if (!g[0]) g[1] = ""; if (k === "bacheca" && (!g[0] || g[0] === "stato")) g[0] = "resp"; if (k === "bacheca" && g[1] === "stato") g[1] = "";
  S.chiusi = {}; salvaGr(); disegna();
}
$("#g1").addEventListener("change", function (e) { cambiaGr(0, e.target.value); });
$("#g2").addEventListener("change", function (e) { cambiaGr(1, e.target.value); });
var vbac = $("#vBacheca"), dragB = null, dragC = null;
vbac.addEventListener("dragstart", function (e) {
  var h = e.target.closest && e.target.closest(".bac-h"); if (!h) return;
  dragC = h.dataset.k; e.dataTransfer.setData("text/plain", dragC); e.dataTransfer.effectAllowed = "move"; setTimeout(function () { h.classList.add("dragging"); }, 0);
});
function latoCol(e, h) { var r = h.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? "l" : "r"; }
function pulisciCol() { vbac.querySelectorAll(".bac-h").forEach(function (x) { x.classList.remove("dragging"); }); spegniSep(); }
function spegniSep() { vbac.querySelectorAll(".bac-sep.on").forEach(function (x) { x.classList.remove("on"); }); }
function accendiSep(a, b) { spegniSep(); var s = vbac.querySelectorAll(".bac-sep"); [a, b].forEach(function (i) { if (i != null && s[i]) s[i].classList.add("on"); }); }
function indiceCol(k) { return [].slice.call(vbac.querySelectorAll(".bac-h")).map(function (h) { return h.dataset.k; }).indexOf(k); }
function colDaX(e) {   // la colonna sotto il cursore in orizzontale, a qualunque altezza (anche sotto l'intestazione, o nello spazio tra le colonne)
  var H = [].slice.call(vbac.querySelectorAll(".bac-h")), best = -1, bd = 1e9; if (!H.length) return null;
  H.forEach(function (h, i) { var r = h.getBoundingClientRect(), d = e.clientX < r.left ? r.left - e.clientX : e.clientX > r.right ? e.clientX - r.right : 0; if (d < bd) { bd = d; best = i; } });
  var r = H[best].getBoundingClientRect(); return { i: best, k: H[best].dataset.k, lato: e.clientX < r.left + r.width / 2 ? "l" : "r" };
}
vbac.addEventListener("dragover", function (e) {
  if (dragC === null) return; var t = colDaX(e); if (!t) return; e.preventDefault(); e.dataTransfer.dropEffect = "move";
  var da = indiceCol(dragC), b = t.i + (t.lato === "r" ? 1 : 0);
  if (t.k === dragC || b === da || b === da + 1) spegniSep(); else accendiSep(b);   // la linea di inserimento sta nello spazio tra le colonne
});
vbac.addEventListener("drop", function (e) {
  if (dragC === null) return; var t = colDaX(e); if (!t) return; e.preventDefault();
  var da = dragC, a = t.k, lato = t.lato; dragC = null; pulisciCol(); if (da === a) return;
  var g1 = S.gr.bacheca[0] || "resp", cur = [].slice.call(vbac.querySelectorAll(".bac-h")).map(function (x) { return x.dataset.k; }), prima = ordCol[g1];
  cur = cur.filter(function (x) { return x !== da; }); var i = cur.indexOf(a) + (lato === "r" ? 1 : 0); cur.splice(i, 0, da);
  ordCol[g1] = cur; salvaOrdCol(); disegna();
  toast("Colonna «" + etich(g1, da) + "» spostata", function () { if (prima) ordCol[g1] = prima; else delete ordCol[g1]; salvaOrdCol(); disegna(); });
});
vbac.addEventListener("dragend", function () { if (dragC !== null) { dragC = null; pulisciCol(); } });
vbac.addEventListener("dragstart", function (e) {
  var c = e.target.closest(".card"); if (!c) return; var cell = c.closest(".cell");
  if (ro(byId(c.dataset.id))) { e.preventDefault(); toast(MSG_RO); return; }
  dragB = { id: c.dataset.id, g: cell.dataset.g, l: cell.dataset.l }; e.dataTransfer.setData("text/plain", c.dataset.id); e.dataTransfer.effectAllowed = "move";
  setTimeout(function () { c.classList.add("dragging"); }, 0);
});
vbac.addEventListener("dragend", function () { dragB = null; vbac.querySelectorAll(".dragging,.over").forEach(function (x) { x.classList.remove("dragging", "over"); }); spegniSep(); });
vbac.addEventListener("dragover", function (e) {
  var c = e.target.closest(".cell"); if (!c || !dragB) return; e.preventDefault(); e.dataTransfer.dropEffect = "move";
  if (!c.classList.contains("over")) { vbac.querySelectorAll(".over").forEach(function (x) { x.classList.remove("over"); }); c.classList.add("over"); var ci = indiceCol(c.dataset.g); accendiSep(ci, ci + 1); }
});
vbac.addEventListener("dragleave", function (e) { var c = e.target.closest(".cell"); if (c && !c.contains(e.relatedTarget)) { c.classList.remove("over"); spegniSep(); } });
vbac.addEventListener("drop", function (e) {
  var c = e.target.closest(".cell"); if (!c || !dragB) return; e.preventDefault(); c.classList.remove("over"); spegniSep();
  var s = dragB; dragB = null; var d = byId(s.id), g1 = S.gr.bacheca[0] || "resp", g2 = S.gr.bacheca[1] || "", mod2 = [];
  if (c.dataset.g !== s.g) mod2.push([g1, c.dataset.g]);
  if (g2 && c.dataset.l !== s.l) mod2.push([g2, c.dataset.l]);
  if (!mod2.length) return;
  var no = mod2.filter(function (m) { return !modificabile(m[0]); })[0];
  if (no) { toast(no[0] === "stato" ? "Per spostare di stato scegli prima una pipeline nei filtri." : "«" + CAMPIG[no[0]].n + "» non si cambia trascinando."); return; }
  var prima = mod2.map(function (m) { return [m[0], m[0] === "stato" ? st(d, S.pip) : (d[m[0]] || "")]; }), pip = S.pip;
  var imposta = function (lst) { lst.forEach(function (m) { if (m[0] === "stato") setSt(d, pip, m[1]); else setCampo(d, m[0], m[1]); }); disegna(); if (aperto === d.id) schedaCorpo(d); };
  var vai = function (forz) {
    var fr = forz ? { da: st(d, pip), a: mod2.filter(function (m) { return m[0] === "stato"; })[0][1], rs: forz.rs, motivo: forz.motivo } : null, rr = {}; imposta(mod2); if (fr) { rr.forz = fr; applicaChius(d, rr); }
    toast("«" + d.titolo + "»: " + mod2.map(function (m) { return CAMPIG[m[0]].n.toLowerCase() + " → " + etich(m[0], m[1]); }).join(", "), function () { imposta(prima); annullaForz(rr); });
  }, ms = mod2.filter(function (m) { return m[0] === "stato"; })[0], rs0 = ms ? avvisi(d, pip, ms[1]) : [];
  if (rs0.length) chiediAvviso(d, ms[1], rs0, function (motivo) { vai({ rs: rs0, motivo: motivo }); }, function () { disegna(); }); else vai(null);
});

var PH = { tutto: "Cerca in tutto…", deal: "Cerca un deal…", azienda: "Cerca un'azienda…", contatto: "Cerca un contatto…", etichetta: "Cerca un'etichetta…" };
function cerca() {
  var q = S.q.trim().toLowerCase();
  disegna(false, true);
}
var tq; $("#fQ").addEventListener("input", function (e) { clearTimeout(tq); var v = e.target.value; tq = setTimeout(function () { S.q = v; cerca(); }, 150); });
$("#fScope").value = "tutto";   // all'apertura la ricerca è sempre su «Tutto»; poi ognuno la personalizza
$("#fScope").addEventListener("change", function (e) { S.scope = e.target.value; $("#fQ").placeholder = PH[S.scope]; cerca(); });
function azzera() { S.fl.sta = []; S.fl.res = []; S.q = ""; if (S.vista !== "pipeline") { S.fl.pip = []; S.fl.cat = []; } S.fl.esi = ["aperto"]; S.esiP = []; $("#fQ").value = ""; disegna(false, true); }
$("#azz").addEventListener("click", azzera);
$("#azzMod").addEventListener("click", function () {
  var prima = JSON.stringify(mod), cprima = JSON.stringify(campi), hprima = JSON.stringify(chius), qprima = JSON.stringify(quando), soloNuovi = function (o) { var r = {}; Object.keys(o).forEach(function (k) { var d = byId(k); if (d && d._nuovo) r[k] = o[k]; }); return r; };
  mod = {}; campi = {}; chius = soloNuovi(chius); quando = soloNuovi(quando); salva(); salvaCampi(); salvaChius(); salvaQuando(); applicaCampi(); disegna();
  toast("Spostamenti azzerati", function () { mod = JSON.parse(prima); campi = JSON.parse(cprima); chius = JSON.parse(hprima); quando = JSON.parse(qprima); salva(); salvaCampi(); salvaChius(); salvaQuando(); applicaCampi(); disegna(); });
});
function segTema() { var m = document.documentElement.dataset.theme; document.querySelectorAll("#tema button").forEach(function (b) { b.classList.toggle("on", b.dataset.t === m); }); }
segTema();
shortcuts({ "1": function () { S.vista = "elenco"; disegna(true); }, "2": function () { S.vista = "pipeline"; disegna(true); }, "3": function () { S.vista = "bacheca"; disegna(true); }, "n": function () { apriNuovo(); }, "/": function () { $("#fQ").focus(); }, "m": function () { menuLaterale(); } });
if (location.hash === "#pipeline") S.vista = "pipeline"; else if (location.hash === "#elenco") S.vista = "elenco"; else if (location.hash === "#bacheca") S.vista = "bacheca";
applicaCampi();
/* ---- una tantum (25/11): i deal importati con più pipeline diventano un deal per pipeline (copie con «copia_di») */
(function separaPipeline() {
  try { if (localStorage.getItem("crm_split_v1")) return; } catch (e) { return; }
  var multi = deals.filter(function (d) { return d.pl.length > 1; });
  multi.forEach(function (d) {
    var pl = d.pl.slice(), ts = adesso();
    pl.slice(1).forEach(function (p) {
      var s0 = st(d, p), n = { id: nuovoId(), _nuovo: true, idm: "", titolo: d.titolo, az: d.az.slice(), ct: d.ct.slice(), resp: d.resp, collab: d.collab.slice(), stato: s0, esito: TIPO[s0],
        origine: d.origine || "", tag: (d.tag || []).slice(), pl: [p], creato: ts, agg: ts, fine: "", desc: d.desc || "", azioni: [], scad: "", copia_di: d.id };
      deals.push(n); prepara(n); nuovi.push(n);
    });
    setCampoQ(d, "pl", [pl[0]]);
  });
  if (multi.length) { salvaNuovi(); salvaCampi(); }
  try { localStorage.setItem("crm_split_v1", String(multi.length)); } catch (e) {}
})();
applicaCampi();
/* 29/11, utenti: restano in «deals» solo i deal che l'utente di adesso può vedere (regola in utenti.js, CRM_UT.vede); gli altri stanno in «nascosti»
   e servono solo a Contatti e Aziende (che ognuno vede tutte) e ai conteggi «di altri responsabili». Dopo applicaCampi: il responsabile può essere stato cambiato. */
if (window.CRM_UT) { for (var vi = deals.length - 1; vi >= 0; vi--) if (!CRM_UT.vede(deals[vi])) nascosti.push(deals.splice(vi, 1)[0]); }
if (window.CRM_UT) elim.forEach(function (x) { var d = elimObj[x.id]; if (d && !CRM_UT.haRif("deal", d.id) && !CRM_UT.cestino().some(function (c) { return c.tipo === "deal" && c.rif === d.id; }))   // eliminazioni di prima del 29/11: entrano nel cestino una volta
  CRM_UT.cestina({ tipo: "deal", rif: d.id, t: d.titolo, q: (x.q || "") + (x.q && x.q.length === 16 ? ":00" : ""), u: x.u || "", m: x.m || "", resp: d.resp, collab: d.collab || [], na: CRM_UT.nonAssegnato(d), cd: d.creato_da || "" }); });
aggiornaDati();   // 29/11 (voce AN): il suggerimento del titolo conta anche le copie nate dalla separazione
disegna(true);
/* ---- punto di aggancio per le aree Contatti e Aziende (anag.js): letture, apertura della scheda di un deal e alcune scritture (stato, standby, campi, durata degli stati): elenco completo in ARCHITETTURA.md */
window.CRM_API = { segnoFiltri: segnoFiltri, scheda: function (id) { scheda(id); }, setCampo: function (id, k, v) { var d = byId(id); if (d) { setCampo(d, k, v); disegna(); } },   // 30/11 (011): per le prove
   pipCd: function (p) { return (PP.def[p] && PP.def[p].cd) || ""; },   // 30/11: chi ha creato la pipeline
  tuttiDeals: function () { return deals.concat(nascosti); }, dealAperto: function () { return dlg.open ? aperto : null; }   /* 21/12: il deal della scheda aperta (posta.js) */,   // 29/11: anche quelli che l'utente non vede (per Contatti e Aziende)
  eliminato: function (id) { return elim.some(function (x) { return x.id === id; }); }, ripristinaDeal: ripristinaDeal,
  /* 29/11 sera, area «Da sistemare» (dasistemare.js): operazioni su più deal insieme; ognuna restituisce l'annullamento */
  colloca: function (ids, p, s) {
    var c0 = clona(campi), m0 = clona(mod), q0 = clona(quando), l = ids.map(byId).filter(Boolean); if (!l.length || statiP(p).indexOf(s) < 0) return null;
    l.forEach(function (d) { setCampoQ(d, "pl", [p]); }); salvaCampi(); applicaCampi(); l.forEach(function (d) { forzaSt(d, p, s); });
    disegna(); document.dispatchEvent(new Event("crm-stato"));
    return function () { campi = c0; mod = m0; quando = q0; salvaCampi(); salva(); salvaQuando(); applicaCampi(); disegna(); document.dispatchEvent(new Event("crm-stato")); };
  },
  assegnaResp: function (ids, nome) {
    var c0 = clona(campi), l = ids.map(byId).filter(Boolean); if (!l.length || !nome) return null;
    l.forEach(function (d) { setCampoQ(d, "resp", nome); }); salvaCampi(); applicaCampi(); disegna(); document.dispatchEvent(new Event("crm-stato"));
    return function () { campi = c0; salvaCampi(); applicaCampi(); disegna(); document.dispatchEvent(new Event("crm-stato")); };
  },
  eliminaMolti: function (ids, m) {
    var io = window.CRM_UT ? CRM_UT.ioId() : "", fatti = [];
    ids.map(byId).filter(function (d) { return d && (!window.CRM_ACC || CRM_ACC.puoEliminare(d)); }).forEach(function (d) { var i = deals.indexOf(d); if (i < 0) return; deals.splice(i, 1); elimObj[d.id] = d; elim.push({ id: d.id, q: adesso(), u: io, m: m });
      fatti.push({ d: d, i: i, c: window.CRM_UT ? CRM_UT.cestina({ tipo: "deal", rif: d.id, t: d.titolo, m: m, resp: d.resp, collab: d.collab || [], na: CRM_UT.nonAssegnato(d), cd: d.creato_da || "" }) : "" }); });
    if (!fatti.length) return null; salvaElim(); aggiornaDati(); disegna(); document.dispatchEvent(new Event("crm-stato"));
    return function () { fatti.slice().reverse().forEach(function (f) { elim = elim.filter(function (x) { return x.id !== f.d.id; }); deals.splice(Math.min(f.i, deals.length), 0, f.d); if (f.c) CRM_UT.annullaCest(f.c); });
      salvaElim(); aggiornaDati(); disegna(); document.dispatchEvent(new Event("crm-stato")); };
  },
  motivo: function (o, ok, ko) { mostraAv('<p class="desc">' + esc(o.intro || "") + "</p>" + (o.html || ""), o.ok || "Confermo", ok, ko); },
  deals: function () { return deals; },
  stato: function (d, p) { return st(d, p); },
  tipo: function (s) { return TIPO[s]; },
  sospeso: function (id) { var d = byId(id); return d ? sospeso(d) : false; },
  standby: function (id) { var d = byId(id); return d && sospeso(d) ? sosp[id] : null; },   // il motivo dello standby, o null se il deal è attivo
  impostaStandby: function (id, m) {   // m = motivo: mette in standby; null: toglie lo standby. Restituisce l'annullamento
    var d = byId(id); if (!d) return null; var prima = sosp[id], rifa = function () { salvaSosp(); segnaSosp(id); disegna(); if (aperto === id) { var dd = byId(id); if (dd) schedaCorpo(dd); } };
    if (m === null) delete sosp[id]; else sosp[id] = String(m || "").slice(0, 300).trim() || "—"; rifa();
    return function () { if (prima === undefined) delete sosp[id]; else sosp[id] = prima; rifa(); };
  },
  utenti: function () { return M.utenti; },
  esito: function (d) { return esito(d); },
  pipeline: function () { return pipNomi(); },
  categoria: function (p) { return catP(p); },
  schedaDeal: function (id) { scheda(id); },
  stati: function (p) { return statiP(p); },
  statiDeal: function (id) { var d = byId(id); if (!d) return null; var p = d.pl[0]; return { p: p, cur: st(d, p), stati: defP(p).stati.map(function (x) { return { n: x.n, t: x.t, g: x.g || 0 }; }) }; },
  maxStato: function (p, s) { return maxStato(p, s); }, giorniStato: function (id) { var d = byId(id); return d ? giorniStato(d, d.pl[0]) : null; },   // 29/11: per le etichette del deal
  statoPrimaChiusura: function (id) { var c = chius[id]; return c && c.pr ? c.pr : ""; },
  sposta: function (id, stato) { var d = byId(id); if (d) sposta(d, d.pl[0], stato); },
  fail: function (id, m, az) {   // chiude il deal nello stato di fail della sua pipeline, con il motivo (e l'azione che l'ha generato); restituisce l'annullamento
    var d = byId(id); if (!d) return null; var p = d.pl[0], fs = defP(p).stati.filter(function (x) { return x.t === "perso"; })[0]; if (!fs) return null;
    var prima = st(d, p), c0 = clona(chius[d.id]); setSt(d, p, fs.n); chius[d.id] = { m: String(m || "").slice(0, 300), i: null, q: adesso(), az: az || "" }; salvaChius(); disegna(); if (aperto === d.id) schedaCorpo(d);
    return function () { setSt(d, p, prima); if (c0) chius[d.id] = c0; else delete chius[d.id]; salvaChius(); disegna(); if (aperto === d.id) schedaCorpo(d); };
  },
  ridisegna: function () { disegna(); },
  aggiungiAlDeal: function (id, campo, nome) { var d = byId(id); if (!d || (campo !== "ct" && campo !== "az") || !nome) return; if (d[campo].indexOf(nome) < 0) setCampo(d, campo, d[campo].concat([nome])); disegna(); },
  rischeda: function () { if (aperto) { var dd = byId(aperto); if (dd) schedaCorpo(dd); } }
};
/* 4/12 (Paolo): guardia leggera contro l'«indietro» non voluto (Alt+←, tasti laterali del mouse, tasto Indietro della tastiera).
   Al primo clic o tasto il CRM mette un passo di guardia nella cronologia; un «indietro» consuma quello, la pagina resta e avvisa.
   Si riarma al gesto successivo. Non chiede conferme e non impedisce di chiudere la scheda. (Il touchpad a due dita lo ferma crm.css.) */
(function () {
  var armata = false;
  function arma() { if (armata) return; try { history.pushState({ crmGuardia: 1 }, "", location.href); armata = true; } catch (e) {} }
  ["pointerdown", "keydown"].forEach(function (t) { document.addEventListener(t, arma, true); });
  window.addEventListener("popstate", function () { if (!armata) return; armata = false; toast("Il CRM resta aperto: per uscire chiudi la scheda del browser."); });
})();
document.dispatchEvent(new Event("crm-pronto"));
})();
