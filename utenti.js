/* CRM Citiculture — UTENTI (29/11/2026): chi usa il programma, ruoli, visibilità dei deal, registro di chi ha fatto cosa, cestino.
   Offline tutto sta nel browser e non c'è password: chi usa il CRM si sceglie (sulla fiducia). I dati hanno già la forma delle future
   tabelle «utente», «registro» e «cestino» (PASSAGGIO_PYTHON_SUPABASE.md §8–§9): con Supabase cambia solo dove si leggono e si scrivono.
   Si carica dopo stile/stile-paolo.js e PRIMA di crm.js: crm.js tiene solo i deal per cui CRM_UT.vede(deal) è vero.
   Regole: MODELLO_E_REGOLE.md §11. */
(function () {
"use strict";
var KU = "crm_utenti", KI = "crm_utente", KS = "crm_sessione", KR = "crm_registro", KC = "crm_cestino", MAXR = 6000, ITER = 150000;
/* 29/11 sera, accesso con password (uso transitorio, decisione di Paolo): le password non sono scritte da nessuna parte; si tengono solo
   sale e impronta (PBKDF2-SHA256). Queste sono le impronte delle due password iniziali scelte da Paolo (PA e CM). */
var PW_INIZIALI = {
  "U-PA": { s: "b9bc685f83575a625d8745300e683ead", h: "a9279434c8805da8336444bd498d859a6bdd6bf5797e59851a5d9d7647b39f9e", it: 150000 },
  "U-CM": { s: "6afecc2b9f4e76ddda6f4ff0c2779138", h: "0296f55bbb1702d6c12f3fe42c09c395718088d387bc99e823dd3e0c4fdf10c9", it: 150000 } };
var RUOLI = { superadmin: "Superamministratore", admin: "Amministratore", utente: "Utente" };
/* 30/11 notte (Paolo): TIPO DI UTENTE = preset dei permessi (superadmin, admin, referente, utente, freelance), poi personalizzabile
   (e il tipo diventa «personalizzato»). Il «ruolo» (superadmin | admin | utente) è solo una conseguenza del tipo: le regole guardano i permessi.
   I ruoli nella trattativa (responsabile, a supporto) sono un'altra cosa e stanno sui deal. Regole nel database: migrazioni 009 e 010.
   dealVis: propri | pipeline | tutti · pipVis: tutte | assegnate | proprie · pipGest: nessuna | proprie | tutte · anagVis: tutte | proprie
   utentiGest: nessuna | lettura · registroVis: tutto | proprio · daSistemare, cestinoAutori, creaDeal: sì/no */
var TIPI_UT = {
  superadmin: { nome: "Superadmin", ruolo: "superadmin", dealVis: "tutti",    pipVis: "tutte",     pipGest: "tutte",   anagVis: "tutte",   creaDeal: true, utentiGest: "completa", registroVis: "tutto",   daSistemare: true,  cestinoAutori: true },
  admin:      { nome: "Admin",      ruolo: "admin",      dealVis: "tutti",    pipVis: "tutte",     pipGest: "tutte",   anagVis: "tutte",   creaDeal: true, utentiGest: "lettura",  registroVis: "proprio", daSistemare: false, cestinoAutori: true },
  referente:  { nome: "Referente",  ruolo: "utente",     dealVis: "pipeline", pipVis: "assegnate", pipGest: "nessuna", anagVis: "tutte",   creaDeal: true, utentiGest: "nessuna",  registroVis: "proprio", daSistemare: false, cestinoAutori: false },
  utente:     { nome: "Utente",     ruolo: "utente",     dealVis: "propri",   pipVis: "assegnate", pipGest: "nessuna", anagVis: "tutte",   creaDeal: true, utentiGest: "nessuna",  registroVis: "proprio", daSistemare: false, cestinoAutori: false },
  freelance:  { nome: "Freelance",  ruolo: "utente",     dealVis: "propri",   pipVis: "proprie",   pipGest: "proprie", anagVis: "proprie", creaDeal: true, utentiGest: "nessuna",  registroVis: "proprio", daSistemare: false, cestinoAutori: false, vede: [], nonAss: false }
};
var PROFILI = TIPI_UT;   // nome di prima (29-30/11), per compatibilità
function tipoDi(u) { return !u ? "personalizzato" : u.ruolo === "superadmin" ? "superadmin" : (TIPI_UT[u.tipo] || u.tipo === "personalizzato" ? u.tipo : "personalizzato"); }
function nomeTipo(u) { var k = tipoDi(u); return TIPI_UT[k] ? TIPI_UT[k].nome : "Personalizzato"; }
var NA_PIPE = "Non assegnati";
function perm(u) {   // i permessi di un utente; dove mancano, quelli di prima (29/11): deal propri, tutte le pipeline e i contatti
  u = u || {};
  return { dealVis: u.dealVis || "propri", pipVis: u.pipVis || "tutte", pipGest: u.pipGest || "nessuna", anagVis: u.anagVis || "tutte", creaDeal: u.creaDeal !== false,
    utentiGest: u.ruolo === "superadmin" ? "completa" : (u.utentiGest || (u.ruolo === "admin" ? "lettura" : "nessuna")), registroVis: u.ruolo === "superadmin" ? "tutto" : (u.registroVis || "proprio"),
    daSistemare: u.ruolo === "superadmin" || !!u.daSistemare, cestinoAutori: u.ruolo === "superadmin" || u.ruolo === "admin" && u.cestinoAutori !== false || !!u.cestinoAutori, pipeline: u.pipeline || [] };
}
function creatorePip(p) { return (window.CRM_API && CRM_API.pipCd && CRM_API.pipCd(p)) || (window.CRM_PIPECD || {})[p] || ""; }
var RESP_PROG = "il responsabile del programma";   // come compare chi ha il ruolo superadmin, a tutti
var M = (window.CRM_DATI && window.CRM_DATI.meta) || {};
var LS = window.localStorage, _get = Storage.prototype.getItem, _set = Storage.prototype.setItem;
function leggi(k, def) { try { var v = JSON.parse(_get.call(LS, k)); return v == null ? def : v; } catch (e) { return def; } }
function scriviZitto(k, v) { try { _set.call(LS, k, JSON.stringify(v)); } catch (e) {} }   // senza passare dal registro
function scrivi(k, v) { try { LS.setItem(k, JSON.stringify(v)); } catch (e) {} }          // passa dal registro
function p2(n) { return ("0" + n).slice(-2); }
function ora() { var d = new Date(); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + " " + p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function $(s, r) { return (r || document).querySelector(s); }
function itDT(q) { if (!q) return "—"; var g = q.slice(0, 10).split("-"); return g[2] + "/" + g[1] + "/" + g[0] + (q.length > 10 ? " " + q.slice(11, 16) : ""); }

/* ---- utenti */
var U = leggi(KU, null);
if (!Array.isArray(U) || !U.length) {   // prima volta: i 5 utenti del report Mokapen; Paolo superamministratore
  U = (M.utenti || []).map(function (x) { return { id: "U-" + x.sigla, nome: x.nome, sigla: x.sigla, email: "", ruolo: x.sigla === "PA" ? "superadmin" : "utente", attivo: true, vede: [], nonAss: false, fuso: "Europe/Rome", fascia: "09:00-18:00", creato: ora(), creato_da: "" }; });
  scriviZitto(KU, U);
}
/* una volta (29/11 sera): Caterina Massa superamministratrice (decisione di Paolo); password iniziali di PA e CM */
if (!_get.call(LS, "crm_ut_v2")) { U.forEach(function (u) { if (u.id === "U-CM") u.ruolo = "superadmin"; if (!u.pw && PW_INIZIALI[u.id]) u.pw = PW_INIZIALI[u.id]; }); scriviZitto(KU, U); _set.call(LS, "crm_ut_v2", "1"); }
function byId(id) { for (var i = 0; i < U.length; i++) if (U[i].id === id) return U[i]; return null; }
function perSigla(s) { s = String(s || "").toUpperCase(); for (var i = 0; i < U.length; i++) if (U[i].sigla === s) return U[i]; return null; }
function perNome(n) { for (var i = 0; i < U.length; i++) if (U[i].nome === n) return U[i]; return null; }
function salvaU() { scrivi(KU, U); }

/* ---- chi sta usando il programma (offline: scelto e ricordato dal browser; ?utente=PA nell'indirizzo lo fissa, serve alle prove) */
var cur = "";
/* chi sta usando il CRM: l'accesso (utente + password) vale finché il browser resta aperto (sessionStorage); «Esci» lo chiude.
   ?utente=PA nell'indirizzo entra senza password SOLO in un browser guidato dalle prove automatiche (navigator.webdriver). */
var SS = window.sessionStorage;
try { var qs = (location.search.match(/[?&]utente=([^&#]+)/) || [])[1]; if (qs && navigator.webdriver) { var xq = perSigla(decodeURIComponent(qs)); if (xq && xq.attivo) { cur = xq.id; SS.setItem(KS, cur); } } } catch (e) {}
if (!cur) { try { cur = SS.getItem(KS) || ""; } catch (e) { cur = ""; } }
try { LS.removeItem(KI); } catch (e) {}
/* 29/11 sera (decisione di Paolo): appena entrati con la password si parte sempre dall'area Deal, vista Pipeline */
try { if (cur && SS.getItem("crm_dopo_login")) { SS.removeItem("crm_dopo_login"); _set.call(LS, "crm_area", "deal"); var vz = leggi("crm_vista", {}); vz.vista = "pipeline"; scriviZitto("crm_vista", vz); } } catch (e) {}   // la scelta senza password del primo giro non vale più
if (!byId(cur) || !byId(cur).attivo) cur = "";
function io() { return byId(cur); }
/* 2/12 (voce 64): online con il modello nuovo degli accessi (migrazioni 013-015) i permessi li calcola accessi.js (CRM_ACC), come il database.
   Le funzioni qui sotto passano la mano a CRM_ACC per chi sta usando il CRM; offline (o su un database non ancora aggiornato) restano come sono. */
var ACC = window.CRM_ACC || null;
function mio(u) { return u === undefined || u === io(); }
function haAccesso(u) { return !!u && (window.CRM_DB ? !!u.accesso : !!u.pw); }   // 30/11 (011): la persona ha un'utenza (online: account di Supabase; offline: password)
/* 30/11 (profili): cosa può fare chi usa il CRM. p undefined = qualcosa (almeno le proprie); p null = una pipeline nuova */
function puoPipeline(p) {
  if (ACC) return ACC.puoPipeline(p);
  var u = io(); if (!u) return false; if (u.ruolo === "superadmin") return true; var g = perm(u).pipGest;
  if (g === "tutte") return true; if (g !== "proprie") return false;
  return p === undefined || p === null || (p !== NA_PIPE && creatorePip(p) === u.id);
}
function puoCategorie() { if (ACC) return ACC.puoCategorie(); var u = io(); return !!u && (u.ruolo === "superadmin" || perm(u).pipGest === "tutte"); }
function puoCreareDeal() { if (ACC) return ACC.puoCreareDeal(); var u = io(); return !!u && (u.ruolo === "superadmin" || perm(u).creaDeal); }
function isSuper(u) { if (ACC && mio(u)) return ACC.isSuper(); u = u === undefined ? io() : u; return !!u && u.ruolo === "superadmin"; }
function isAdmin(u) { if (ACC && mio(u)) return ACC.isAdmin(); u = u === undefined ? io() : u; return !!u && (u.ruolo === "superadmin" || perm(u).utentiGest !== "nessuna"); }   // 30/11: chi vede almeno gli utenti
function puoDaSistemare() { if (ACC) return ACC.puoDaSistemare(); var u = io(); return !!u && perm(u).daSistemare; }
function vedeAutori() { if (ACC) return ACC.vedeAutori(); var u = io(); return !!u && perm(u).cestinoAutori; }   // nel cestino vede chi ha eliminato

/* ---- visibilità dei deal. Il superamministratore vede tutto. Gli altri vedono: i deal di cui sono responsabili o collaboratori o che hanno creato;
   i deal dei responsabili che il superamministratore ha scelto per loro («vede»); i deal non assegnati, se ha acceso «Non assegnati».
   Stessa regola, pari pari, diventerà la regola del database (sicurezza per riga) con i login veri. */
function nonAssegnato(d) { return !d.pl || !d.pl.length || d.pl[0] === "Non assegnati"; }
function pipConcessa(u, p) {   // 30/11: pipeline concessa dai permessi (senza «Non assegnati»), come crm_pipeline_concessa nel database
  var x = perm(u); if (!p || p === NA_PIPE) return false;
  return x.pipVis === "tutte" ? true : x.pipVis === "assegnate" ? x.pipeline.indexOf(p) >= 0 : creatorePip(p) === u.id;
}
function vede(d, u) {
  if (ACC && mio(u)) return ACC.vede(d);
  u = u === undefined ? io() : u; if (!u || !d) return false; if (u.ruolo === "superadmin") return true;
  if (perm(u).dealVis === "tutti") return true;
  if (d.resp === u.nome || (d.collab || []).indexOf(u.nome) >= 0 || (d.creato_da && d.creato_da === u.id)) return true;
  if (perm(u).dealVis === "pipeline" && pipConcessa(u, (d.pl || [])[0])) return true;
  var nomi = controllati(u);
  if (nomi.indexOf(d.resp) >= 0) return true;
  if ((d.collab || []).some(function (n) { return nomi.indexOf(n) >= 0; })) return true;   // 30/11 (011): una persona che controlla è a supporto
  return liberoPer(u, d);
}
function liberoPer(u, d) { var r = d.resp ? perNome(d.resp) : null; return !!u.nonAss && (nonAssegnato(d) || !r || !r.attivo); }   // 29/11 sera: senza responsabile (o non è una persona attiva) = «da sistemare»
/* 30/11 notte tardi (011, decisione di Paolo): le persone che un'utenza CONTROLLA (lei stessa compresa). Sui deal di cui sono responsabili
   agisce da responsabile; dove sono a supporto vede soltanto. */
function controllati(u) { return [u.nome].concat((u.vede || []).map(function (s) { var x = perSigla(s); return x ? x.nome : s; })); }
/* chi può MODIFICARE un deal (stessa regola di crm_modifica_deal_riga nel database). Il responsabile è il titolare; a supporto si vede e basta.
   Non peius: i permessi dell'utenza vincono (deal «tutti», o «tutti quelli delle sue pipeline»). */
function appena(q) { var t = q ? new Date(String(q).replace(" ", "T")).getTime() : NaN; return !isNaN(t) && Date.now() - t < 10 * 60000; }
function modifica(d, u) {
  if (window.CRM_DB && CRM_DB.solaLettura) return false;   // 1/12: scheda «Vedi come», sola visualizzazione
  if (ACC && mio(u)) return ACC.modifica(d);
  u = u === undefined ? io() : u; if (!u || !d) return false; if (u.ruolo === "superadmin") return true;
  var x = perm(u); if (x.dealVis === "tutti") return true;
  if (d.resp && controllati(u).indexOf(d.resp) >= 0) return true;
  if (x.dealVis === "pipeline" && pipConcessa(u, (d.pl || [])[0])) return true;
  if (!d.resp && d.creato_da && d.creato_da === u.id) return true;
  if (d.creato_da === u.id && appena(d.creato)) return true;   // appena creato da lui: come i 10 minuti del database (completa la creazione)
  return liberoPer(u, d);
}

/* ---- registro di chi ha fatto cosa: ogni scrittura dei dati (non delle preferenze di vista) lascia una riga per ogni campo cambiato.
   Si aggiunge e basta. Con Supabase lo scriverà il database stesso a ogni modifica. Lo legge solo il superamministratore. */
var DATI = { crm_spostamenti: "Stato del deal", crm_quando: "Data di ingresso nello stato", crm_campi: "Campi del deal", crm_sosp: "Standby", crm_nuovi: "Deal creati",
  crm_eliminati: "Deal eliminati", crm_chiusure: "Chiusure (motivo e cifra)", crm_forzature: "Forzature", crm_pipe: "Pipeline", crm_azioni: "Azioni", crm_anag: "Contatti e aziende",
  crm_utenti: "Utenti", crm_cestino: "Cestino" };
var R = leggi(KR, []); if (!Array.isArray(R)) R = [];
function breve(v) { if (v === undefined) return ""; var s = typeof v === "string" ? v : JSON.stringify(v); return s.length > 160 ? s.slice(0, 157) + "…" : s; }
function chiave(x) { return x && typeof x === "object" && !Array.isArray(x) ? (x.id || x.k || "") : ""; }
function diff(a, b, path, out, liv) {
  if (out.length > 60) return; if (JSON.stringify(a) === JSON.stringify(b)) return;
  var oa = a && typeof a === "object" && !Array.isArray(a), ob = b && typeof b === "object" && !Array.isArray(b);
  if (liv < 3 && (oa || a == null) && (ob || b == null) && (oa || ob)) {
    var ks = Object.keys(a || {}).concat(Object.keys(b || {})).filter(function (k, i, l) { return l.indexOf(k) === i; });
    ks.forEach(function (k) { diff((a || {})[k], (b || {})[k], path.concat(k), out, liv + 1); }); return;
  }
  if (liv < 3 && Array.isArray(a) && Array.isArray(b) && a.concat(b).every(chiave)) {
    var ma = {}, mb = {}, ids = [];
    a.forEach(function (x) { ma[chiave(x)] = x; ids.push(chiave(x)); }); b.forEach(function (x) { mb[chiave(x)] = x; if (ids.indexOf(chiave(x)) < 0) ids.push(chiave(x)); });
    ids.forEach(function (id) { diff(ma[id], mb[id], path.concat(id), out, liv + 1); }); return;
  }
  var nasc = path.indexOf("pw") >= 0;   // le impronte delle password non si mostrano
  out.push({ p: path.join(" › "), a: nasc ? (a === undefined ? "" : "•••") : breve(a), b: nasc ? (b === undefined ? "" : "••• (password cambiata)") : breve(b) });
}
/* 30/11: con Supabase il registro lo scrive il database (db.js lo legge); qui le tabelle con il loro nome a video */
var TAB = { deal: "Deal", deal_collaboratore: "A supporto dei deal", deal_azienda: "Aziende dei deal", deal_contatto: "Contatti dei deal", deal_etichetta: "Etichette dei deal",
  azione: "Azioni", azione_contatto: "Contatti delle azioni", azione_azienda: "Aziende delle azioni", azione_collegamento: "Collegamenti tra azioni",
  azienda: "Aziende", contatto: "Contatti", azienda_contatto: "Legami azienda-contatto", recapito: "Recapiti", indirizzo: "Indirizzi", valutazione: "Valutazioni",
  rapporto_social: "Rapporti social", consenso: "Consensi", azienda_progetto: "Aziende per pipeline", pipeline: "Pipeline", pipeline_stato: "Stati delle pipeline",
  pipeline_categoria: "Categorie", utente: "Utenti", utente_visibilita: "Visibilità degli utenti", esportazione: "Esportazioni in Excel" };
function annota(k, prima, dopo) {
  if (window.CRM_DB) return;   // online: niente righe locali, il registro vero è nel database
  var a, b; try { a = prima == null ? null : JSON.parse(prima); } catch (e) { a = prima; } try { b = dopo == null ? null : JSON.parse(dopo); } catch (e) { b = dopo; }
  var out = []; diff(a, b, [], out, 0); if (!out.length) return; var q = ora();
  out.forEach(function (x) { R.push({ q: q, u: cur, k: k, p: x.p, a: x.a, b: x.b }); });
  if (R.length > MAXR) R = R.slice(R.length - MAXR);
  try { _set.call(LS, KR, JSON.stringify(R)); } catch (e) { R = R.slice(Math.floor(R.length / 2)); try { _set.call(LS, KR, JSON.stringify(R)); } catch (e2) {} }
}
Storage.prototype.setItem = function (k, v) {
  if (this !== LS || !DATI[k]) return _set.call(this, k, v);
  var prima = _get.call(this, k), r = _set.call(this, k, v);
  if (prima !== String(v)) { try { annota(k, prima, String(v)); } catch (e) {} }
  return r;
};

/* ---- cestino: deal, azioni, aziende e contatti eliminati, con chi e quando; «Ripristina» li rimette al loro posto.
   Chi l'ha fatto lo vedono solo gli amministratori; se l'ha fatto il superamministratore lo vedono tutti («il responsabile del programma»). */
var C = leggi(KC, []); if (!Array.isArray(C)) C = [];
function salvaC() { scrivi(KC, C); }
function cestina(o) { var e = Object.assign({ id: "C-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q: ora(), u: cur, m: "", stato: "cestino", rq: "", ru: "" }, o); C.push(e); salvaC(); return e.id; }
function annullaCest(id) { var n = C.length; C = C.filter(function (x) { return x.id !== id; }); if (C.length !== n) salvaC(); }   // «Annulla» subito dopo: come se nulla fosse
function haRif(tipo, rif) { return C.some(function (x) { return x.tipo === tipo && x.rif === rif && x.stato === "cestino"; }); }
function chiTesto(uid) {
  var u = byId(uid);
  if (u && u.ruolo === "superadmin") return RESP_PROG + (vedeAutori() ? " (" + u.nome + ")" : "");
  if (!vedeAutori()) return "";
  return u ? u.nome : (uid ? uid : "non registrato (prima del 29/11)");
}
function vedeVoce(x) {   // gli amministratori vedono tutto il cestino; gli altri: anagrafiche sempre, deal e azioni solo se vedono il deal
  if (isAdmin()) return true; if (x.tipo === "az" || x.tipo === "ct") return true;
  return vede({ resp: x.resp || "", collab: x.collab || [], pl: x.na ? [] : ["-"], creato_da: x.cd || "" });
}
function vivo(x) {   // il cestino si allinea ai dati veri: una voce tornata indietro con «Annulla» sparisce, una ripristinata altrove passa a «Ripristinata»
  if (x.stato !== "cestino") return true; var ok = true;
  if (x.tipo === "deal" && window.CRM_API && CRM_API.eliminato) ok = CRM_API.eliminato(x.rif);
  else if (x.tipo === "azione" && window.CRM_AZ && CRM_AZ.annullata) ok = CRM_AZ.annullata(x.rif);
  else if ((x.tipo === "az" || x.tipo === "ct") && window.CRM_ANAG && CRM_ANAG.cancellato) ok = CRM_ANAG.cancellato(x.tipo, x.rif);
  return ok;
}

/* ---- interfaccia: colonna delle aree (sigla di chi usa il CRM, Impostazioni), finestre Chi sei · Utenti · Registro · Cestino */
var rIo = $("#rIo"), rImp = $("#rImpost"), rCest = $("#rCest");
if (rCest) { rCest.innerHTML = icon("trash"); rCest.addEventListener("click", function () { if (io()) apriCest(); }); }   // Cestino per tutti, sopra la sigla
function disegnaIo() {
  var u = io(); if (!rIo) return;
  rIo.innerHTML = '<span class="io-sig">' + esc(u ? u.sigla : "?") + "</span>";
  rIo.title = u ? u.nome + " · " + (ACC ? ACC.nomeProfilo() : nomeTipo(u)) + " (clic: password, il mio registro, esci)" : "Scegli chi sei";
  rIo.setAttribute("aria-label", rIo.title);
  if (rImp) {
    if (isAdmin() || puoDaSistemare() || window.CRM_DB) { rImp.removeAttribute("aria-disabled"); rImp.title = "Impostazioni"; }   // 21/12: online per tutti (Esporta e importa)
    else { rImp.setAttribute("aria-disabled", "true"); rImp.title = "Impostazioni: solo per l'amministratore"; }
  }
}
function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
function unhex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
function impronta(pw, sale, it) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"])
    .then(function (k) { return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(sale), iterations: it }, k, 256); }).then(hex);
}
function nuovaPw(pw) { var sale = hex(crypto.getRandomValues(new Uint8Array(16))); return impronta(pw, sale, ITER).then(function (h) { return { s: sale, h: h, it: ITER }; }); }
function controllaPw(u, pw) { if (!u || !u.pw) return Promise.resolve(false); return impronta(pw, u.pw.s, u.pw.it || ITER).then(function (h) { return h === u.pw.h; }); }
function esci() { if (window.CRM_DB) return CRM_DB.esci();   /* 30/11: con Supabase si esce dall'accesso vero (db.js) */
  try { SS.removeItem(KS); } catch (e) {} var u = new URL(location.href); u.searchParams.delete("utente"); location.replace(u.toString()); }
function cambia(id, pulisci) { try { SS.setItem(KS, id); } catch (e) {} var u = new URL(location.href); u.searchParams.delete("utente"); if (pulisci) u.hash = ""; if (u.toString() === location.href) location.reload(); else location.replace(u.toString()); }   // si ricarica: deal, azioni e conteggi si rifanno con le regole del nuovo utente
/* 1/12 (decisione di Paolo): «Vedi come…» apre una scheda NUOVA in sola visualizzazione, dove il database applica le regole di quella persona
   (db.js, ?vedicome=<codice>; migrazione 012). Senza database (CRM.html, offline) resta il modo di prima, nella stessa scheda. */
function vediCome(x) {
  if (!window.CRM_DB) { cambia(x.id); return; }
  var u = new URL(location.href); u.searchParams.delete("utente"); u.searchParams.set("vedicome", x.id); u.hash = "";
  window.open(u.toString(), "_blank", "noopener");
}
if (rIo) rIo.addEventListener("click", function (e) {
  var u = io(), att = U.filter(function (x) { return x.attivo && x.id !== cur && (!ACC || ACC.conUtenza(x.id)); });   // 2/12: «Vedi come» solo chi ha un'utenza
  if (!u) { apriLogin(); return; }
  var v = [{ icon: "edit", label: "Cambia password", run: apriPw }];
  if (ACC) v.unshift({ icon: "alert", label: "Messaggi", hint: ACC.nonLetti() ? String(ACC.nonLetti()) + " nuovi" : "", run: ACC.apriMessaggi });   // 2/12 (voce 64): inviti nei deal, veti   // il Cestino ha la sua icona, sopra la sigla (29/11 sera)
  if (!isSuper() && !(ACC && ACC.registro() === "nessuno")) v.push({ icon: "clock", label: "Il mio registro", hint: "le mie azioni e quelle sulle mie cose", run: apriReg });   // 30/11 notte
  if (isSuper()) v.push({ icon: "persone", label: "Vedi come…", hint: window.CRM_DB ? "in una scheda nuova, sola visualizzazione" : "senza password", sub: att.map(function (x) { return { label: x.sigla + " · " + x.nome, run: function () { vediCome(x); } }; }) });
  if (window.CRM_DS && CRM_DS.apriIncompleti) { var nI = CRM_DS.contaIncompleti(); v.push({ icon: "alert", label: "Deal incompleti", hint: nI ? String(nI) : "nessuno", run: CRM_DS.apriIncompleti }); }   // 11/12 (Paolo): senza azienda, contatto, pipeline o responsabile
  if (window.CRM_OUTLOOK) { var vo = CRM_OUTLOOK.voce(); if (vo) v.push(vo); }
  if (window.CRM_POSTA) { var vp = CRM_POSTA.voce(); if (vp) v.push(vp); }   // 21/12 (voce 76 punto 6): posta di Outlook da collegare ai deal   // 4/12 (voce 72): calendario Outlook; dal 7/12 per tutti (Paolo)
  v.push("-", { icon: "x", label: "Esci", run: esci });
  openMenu(e, { text: u.nome, tag: (ACC ? ACC.nomeProfilo() : nomeTipo(u)).toUpperCase() }, v);
});
if (rImp) rImp.addEventListener("click", function (e) {
  if (!isAdmin() && !puoDaSistemare() && !window.CRM_DB) return;
  var tutti = isAdmin() || puoDaSistemare();   // 21/12 (Paolo): chi non è amministratore vede solo «Esporta e importa» e le voci per tutti
  var exV = window.CRM_ESPORTA ? CRM_ESPORTA.voce() : null, chV = window.CRM_CHIAVI ? CRM_CHIAVI.voce() : null;   // 21/12 (029): chiavi API e MCP, per chi ha D7
  if (!tutti) { openMenu(e, "Impostazioni", [exV, chV, window.CRM_POSTA ? CRM_POSTA.voceImp() : null].filter(Boolean).concat(exV ? [] : [{ icon: "alert", label: "Niente da impostare", disabled: true }])); return; }
  openMenu(e, "Impostazioni", [
    puoDaSistemare() ? { icon: "alert", label: "Da sistemare", hint: window.CRM_DS ? String(CRM_DS.conta()) : "", run: function () { if (window.CRM_DS) CRM_DS.apri(); } } : null,
    (ACC ? isSuper() : isAdmin()) ? { icon: "persone", label: "Persone e accessi", run: apriUt } : null,
    ACC && isSuper() ? { icon: "alert", label: "Eccezioni", hint: ACC.eccAperte() ? String(ACC.eccAperte()) + " da vedere" : "", run: ACC.apriEccezioni } : null,   // 2/12 (voce 64)
    ACC && isSuper() ? { icon: "eye", label: "Da controllare", hint: "contatti e aziende cambiati da altri", run: ACC.apriControllo } : null,   // 2/12 notte: solo consultazione
    exV || (isSuper() ? { icon: "save", label: "Esporta dati", hint: "per il database", run: esporta } : null), chV,   // 21/12: online «Esporta e importa» (esporta.js); offline il file del browser di prima
    window.CRM_OUTLOOK && CRM_OUTLOOK.vocePosta ? CRM_OUTLOOK.vocePosta() : null,
    window.CRM_POSTA ? CRM_POSTA.voceImp() : null,   // 21/12: indirizzi e domini da non tracciare   // 14/12 (Paolo, voce 80): mail dal CRM accesa o spenta per tutti
    { icon: "team", label: "Team", disabled: true, hint: "in arrivo" },
    isSuper() ? { icon: "clock", label: "Registro", hint: "chi ha fatto cosa", run: apriReg } : { icon: "clock", label: "Il mio registro", hint: "dal menu della sigla", run: apriReg }
  ].filter(Boolean));
});

/* Esporta dati (29/11 sera, passaggio a Supabase): un file con tutto ciò che questo browser ha salvato (chiavi crm_…), più la data dei dati
   importati. Si fa una volta, nel browser dove si lavora; il file si importa poi nel database con gli script di strumenti/supabase. */
function esporta() {
  if (!isSuper()) return; var d = {}, n = 0;
  for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k.indexOf("crm_") !== 0) continue; var v = _get.call(LS, k); try { d[k] = JSON.parse(v); } catch (e) { d[k] = v; } n++; }
  var t = ora(), nome = "crm_esportazione_" + t.slice(0, 10) + "_" + t.slice(11, 13) + t.slice(14, 16) + ".json";
  var pac = { formato: "crm-citiculture-esportazione", versione: 1, esportato_il: t, esportato_da: cur, dati_mokapen_al: M.dati_al || "", chiavi: n, dati: d };
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(pac, null, 1)], { type: "application/json" })); a.download = nome;
  document.body.append(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("Esportati " + n + " gruppi di dati in «" + nome + "» (cartella Download)");
}

/* Accesso: utente + password (uso transitorio; con Supabase resterà la stessa finestra, cambierà solo chi controlla la password) */
var chiD = $("#chiD");
function apriLogin() {
  if (!chiD) return; var att = U.filter(function (x) { return x.attivo; });
  $("#chiH").textContent = "Accesso al CRM";
  $("#chiB").innerHTML = '<form id="loginF" class="ut-f" autocomplete="off"><label>Utente<select name="u">' + att.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.sigla + " · " + x.nome) + "</option>"; }).join("") + "</select></label>" +
    '<label>Password<input type="password" name="pw" autocomplete="current-password"></label><p class="sosp-err" id="loginErr" role="alert" hidden></p>' +
    '<div class="buttons"><span class="spacer"></span><button type="submit" class="primary">Entra</button></div>' +
    '<p class="hint">Accesso provvisorio, nel browser: tiene fuori chi non ha la password, ma i dati restano in questo computer. La protezione vera arriverà con il database.</p></form>';
  document.body.classList.add("login-on");   // pagina di accesso: il CRM resta coperto finché non si entra
  chiD.classList.add("center"); openDialog(chiD); chiD.tryClose = function () {}; var pw = $("#loginF [name=pw]"); if (pw) pw.focus();
}
function apriPw() {
  var u = io(); if (!u || !chiD) return;
  $("#chiH").textContent = "Cambia password";
  $("#chiB").innerHTML = '<form id="pwF" class="ut-f" autocomplete="off"><label>Password attuale<input type="password" name="vecchia"></label><label>Nuova password<input type="password" name="nuova"></label><label>Ripeti la nuova<input type="password" name="nuova2"></label>' +
    '<p class="sosp-err" id="pwErr" role="alert" hidden></p><div class="buttons"><span class="spacer"></span><button type="button" id="pwNo">Rinuncia</button><button type="submit" class="primary">Salva</button></div></form>';
  chiD.classList.add("center"); openDialog(chiD); chiD.tryClose = function () { chiD.close(); };
}
if (chiD) {
  $("#chiB").addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id === "loginF") {
      var u = byId(f.elements.u.value), err = $("#loginErr");
      if (u && !u.pw) { err.textContent = "Questo utente non ha ancora una password: chiedila a un superamministratore."; err.hidden = false; return; }
      controllaPw(u, f.elements.pw.value).then(function (ok) { if (ok) { try { SS.setItem("crm_dopo_login", "1"); } catch (e2) {} cambia(u.id, true); } else { err.textContent = "Password sbagliata."; err.hidden = false; f.elements.pw.select(); } });
    } else if (f.id === "pwF") {
      var me = io(), E = f.elements, er = $("#pwErr");
      if (E.nuova.value.length < 4) { er.textContent = "La nuova password ha almeno 4 caratteri."; er.hidden = false; return; }
      if (E.nuova.value !== E.nuova2.value) { er.textContent = "Le due nuove password non coincidono."; er.hidden = false; return; }
      if (window.CRM_DB) {   /* 30/11: con Supabase la password sta nell'accesso vero (almeno 6 caratteri, regola di Supabase) */
        if (E.nuova.value.length < 6) { er.textContent = "La nuova password ha almeno 6 caratteri."; er.hidden = false; return; }
        CRM_DB.verifica(E.vecchia.value).then(function () { return CRM_DB.cambiaPassword(E.nuova.value); })
          .then(function () { chiD.close(); toast("Password cambiata"); }, function (x) { er.textContent = x && x.stato === 400 ? "La password attuale è sbagliata." : "Non riuscito: " + ((x && x.message) || x); er.hidden = false; });
        return;
      }
      controllaPw(me, E.vecchia.value).then(function (ok) {
        if (!ok) { er.textContent = "La password attuale è sbagliata."; er.hidden = false; return; }
        nuovaPw(E.nuova.value).then(function (pw) { me.pw = pw; salvaU(); chiD.close(); toast("Password cambiata"); });
      });
    }
  });
  $("#chiB").addEventListener("click", function (e) { if (e.target.id === "pwNo") chiD.close(); });
}

/* Utenti: elenco + scheda. Gli amministratori la vedono; solo il superamministratore modifica, crea e disattiva. */
var utD = $("#utD"), UT = { sel: "", bozza: null };
function apriUt() { if (ACC) { ACC.apriUtenti(); return; } if (!isAdmin()) return; UT.sel = UT.sel || cur; UT.bozza = null; disegnaUt(); if (!utD.open) { utD.classList.add("center"); openDialog(utD); } }
function disegnaUt() {
  var ed = isSuper(), x = UT.bozza || byId(UT.sel) || U[0];
  /* 30/11 notte tardi (011): sono PERSONE; l'accesso al CRM (utenza) è un'altra cosa, che il superadmin associa a una persona */
  var lista = '<table class="ut-t"><thead><tr><th>Sigla</th><th>Nome</th><th>Accesso</th><th>Tipo</th><th>Stato</th></tr></thead><tbody>' + U.map(function (u) {
    return '<tr data-ut="' + esc(u.id) + '"' + (x && u.id === x.id ? ' class="sel"' : "") + "><td><span class=\"io-sig sm\">" + esc(u.sigla) + "</span></td><td>" + esc(u.nome) + (u.id === cur ? ' <span class="hint">(tu)</span>' : "") + "</td><td>" + (haAccesso(u) ? "Sì" : '<span class="hint">—</span>') + "</td><td>" + (haAccesso(u) ? esc(nomeTipo(u)) : '<span class="hint">—</span>') + "</td><td>" + (u.attivo ? "Attiva" : '<span class="hint">Disattivata</span>') + "</td></tr>"; }).join("") + "</tbody></table>" +
    (ed ? '<button type="button" class="small" id="utNuovo">' + icon("plus", "ic sm") + " Nuova persona</button>" : '<p class="hint">Solo il superamministratore modifica persone e accessi.</p>');
  var dis = ed ? "" : " disabled", sup = x && x.ruolo === "superadmin";
  var form = !x ? "" : '<form id="utF" class="ut-f" autocomplete="off">' +
    '<fieldset class="ut-vis"><legend>Persona</legend>' +
    '<label>Nome e cognome<input name="nome" value="' + esc(x.nome) + '"' + dis + ' maxlength="80"></label>' +
    '<div class="due"><label>Sigla<input name="sigla" value="' + esc(x.sigla) + '"' + dis + ' maxlength="3"></label>' +
    '<label class="ut-ck"><input type="checkbox" name="attivo"' + (x.attivo ? " checked" : "") + (ed && x.id !== cur ? "" : " disabled") + "> Attiva</label></div>" +
    '<p class="hint">Una persona può essere responsabile o a supporto dei deal anche senza accesso al CRM.</p></fieldset>' +
    '<fieldset class="ut-vis ut-acc"><legend>Accesso al CRM</legend>' +
    '<p class="ut-accst">' + (haAccesso(x) ? "<b>Ha l'accesso</b>" + (x.email ? " con " + esc(x.email) : "") + "." : "<b>Nessun accesso</b>: " + (ed ? "per darglielo scrivi email e password qui sotto e salva." : "è solo una persona.")) + "</p>" +
    '<label>Email<input name="email" type="email" value="' + esc(x.email) + '"' + dis + ' placeholder="serve per entrare"></label>' +
    (ed ? (window.CRM_DB   /* 30/11: online la password è l'accesso al CRM (Supabase): la si crea o la si cambia, non si legge */
      ? '<label>' + (haAccesso(x) ? "Nuova password (vuota = nessun cambio)" : "Password per creare l'accesso") + '<input type="password" name="pwN" autocomplete="new-password" placeholder="almeno 6 caratteri"></label>'
      : '<label>' + (x.pw ? "Nuova password (lasciala vuota per non cambiarla)" : "Password (non ne ha ancora una)") + '<input type="password" name="pwN" autocomplete="new-password" placeholder="almeno 4 caratteri"></label>') : "") + "</fieldset>" +
    '<div class="due"><label>Tipo di utente <span class="hint">(vale quando entra nel CRM)</span>' + (x.id === cur ? '<input value="' + esc(nomeTipo(x)) + '" disabled>' : '<select name="tipo"' + dis + ">" +
      Object.keys(TIPI_UT).map(function (k) { return '<option value="' + k + '"' + (tipoDi(x) === k ? " selected" : "") + ">" + TIPI_UT[k].nome + "</option>"; }).join("") +
      '<option value="personalizzato"' + (tipoDi(x) === "personalizzato" ? " selected" : "") + ">Personalizzato</option></select>") + "</label></div>" +
    '<p class="hint ut-supn"' + (sup ? "" : " hidden") + '>Il superamministratore vede e fa tutto.</p>' +
    (function () {   /* 30/11: permessi, compilati dal profilo e personalizzabili */
      var q = perm(x), o = function (n, v, t) { return '<option value="' + v + '"' + (q[n] === v ? " selected" : "") + ">" + t + "</option>"; };
      var pips = (window.CRM_API ? CRM_API.pipeline() : []).filter(function (p) { return p !== NA_PIPE; });
      return '<fieldset class="ut-vis ut-perm"' + (sup ? " hidden" : "") + '><legend>Permessi</legend>' +
        '<p class="hint">Li compila il tipo di utente; ognuno si può poi cambiare (il tipo diventa «Personalizzato»).</p>' +
        '<div class="due"><label>Deal che vede<select name="dealVis" data-perm' + dis + ">" + o("dealVis", "propri", "I propri (più le scelte qui sotto)") + o("dealVis", "pipeline", "Tutti quelli delle sue pipeline") + o("dealVis", "tutti", "Tutti") + "</select></label>" +
        '<label>Pipeline che vede<select name="pipVis" data-perm' + dis + ">" + o("pipVis", "tutte", "Tutte") + o("pipVis", "assegnate", "Solo quelle assegnate") + o("pipVis", "proprie", "Solo le proprie") + "</select></label></div>" +
        '<div class="ut-ckl ut-pipass"' + (q.pipVis === "assegnate" ? "" : " hidden") + "><p class=\"hint\">Pipeline assegnate:</p>" + (pips.map(function (p) { return '<label class="ut-ck"><input type="checkbox" data-pipass="' + esc(p) + '"' + (q.pipeline.indexOf(p) >= 0 ? " checked" : "") + dis + "> " + esc(p) + "</label>"; }).join("") || '<p class="hint">Nessuna pipeline.</p>') + "</div>" +
        '<div class="due"><label>Gestione delle pipeline<select name="pipGest" data-perm' + dis + ">" + o("pipGest", "nessuna", "Nessuna") + o("pipGest", "proprie", "Solo le proprie (crea e modifica le sue)") + o("pipGest", "tutte", "Tutte (anche le categorie)") + "</select></label>" +
        '<label>Contatti e aziende<select name="anagVis" data-perm' + dis + ">" + o("anagVis", "tutte", "Tutti") + o("anagVis", "proprie", "Solo i propri (creati da lui o dei suoi deal)") + "</select></label></div>" +
        '<label class="ut-ck"><input type="checkbox" name="creaDeal" data-perm' + (q.creaDeal ? " checked" : "") + dis + "> Può creare deal</label>" +
        '<div class="due"><label>Utenti (Impostazioni)<select name="utentiGest" data-perm' + dis + ">" + o("utentiGest", "nessuna", "Nessun accesso") + o("utentiGest", "lettura", "Vede, non modifica") + "</select></label>" +
        '<label>Registro<select name="registroVis" data-perm' + dis + ">" + o("registroVis", "proprio", "Il proprio") + "</select></label></div>" +
        '<label class="ut-ck"><input type="checkbox" name="daSistemare" data-perm' + (q.daSistemare ? " checked" : "") + dis + "> Usa «Da sistemare»</label>" +
        '<label class="ut-ck"><input type="checkbox" name="cestinoAutori" data-perm' + (q.cestinoAutori ? " checked" : "") + dis + "> Nel cestino vede chi ha eliminato</label></fieldset>";
    })() +
    '<fieldset class="ut-vis ut-vedef"' + (sup ? " hidden" : "") + '><legend>Controlla queste persone</legend>' +
      '<p class="hint">Sui deal di cui sono <b>responsabili</b> agisce da responsabile: vede e modifica. Dove sono <b>a supporto</b>, vede soltanto. ' + esc(x.nome || "Questa persona") + ' controlla sempre sé stessa.</p><div class="ut-ckl">' +
      U.filter(function (u) { return u.id !== x.id; }).map(function (u) { return '<label class="ut-ck"><input type="checkbox" data-vede="' + esc(u.sigla) + '"' + ((x.vede || []).indexOf(u.sigla) >= 0 ? " checked" : "") + dis + "> " + esc(u.nome) + (u.attivo ? "" : ' <span class="hint">(disattivata)</span>') + "</label>"; }).join("") + "</div>" +
      '<label class="ut-ck"><input type="checkbox" name="nonAss"' + (x.nonAss ? " checked" : "") + dis + "> Lavora anche i deal non assegnati (senza responsabile o senza pipeline)</label></fieldset>" +
    '<div class="due"><label>Fuso orario<input name="fuso" value="' + esc(x.fuso || "Europe/Rome") + '"' + dis + ' list="utFusi"></label><label>Fascia oraria di lavoro<input name="fascia" value="' + esc(x.fascia || "") + '"' + dis + ' placeholder="09:00-18:00" maxlength="11"></label></div>' +
    '<datalist id="utFusi"><option>Europe/Rome</option><option>Europe/London</option><option>Europe/Paris</option><option>Europe/Madrid</option><option>America/New_York</option><option>Asia/Dubai</option></datalist>' +
    '<p class="sosp-err" id="utErr" role="alert" hidden></p>' +
    (ed ? '<div class="buttons"><span class="spacer"></span>' + (UT.bozza ? '<button type="button" id="utAnn">Annulla</button>' : "") + '<button type="submit" class="primary">Salva</button></div>' : "") + "</form>";
  $("#utB").innerHTML = '<div class="ut-g"><div class="ut-l">' + lista + '</div><div class="ut-s">' + form + "</div></div>";
}
if (utD) {
  $("#utB").addEventListener("click", function (e) {
    var r = e.target.closest("[data-ut]"); if (r) { UT.sel = r.dataset.ut; UT.bozza = null; disegnaUt(); return; }
    if (e.target.closest("#utNuovo")) { UT.bozza = Object.assign({}, TIPI_UT.utente, { id: "", nome: "", sigla: "", email: "", ruolo: "utente", attivo: true, vede: [], nonAss: false, fuso: "Europe/Rome", fascia: "09:00-18:00", tipo: "utente", pipeline: [] }); disegnaUt(); var n = $("#utF [name=nome]"); if (n) n.focus(); return; }
    if (e.target.closest("#utAnn")) { UT.bozza = null; disegnaUt(); }
  });
  /* 30/11: scegliere un profilo compila i permessi; cambiare un permesso a mano rende il profilo «Personalizzato» */
  $("#utB").addEventListener("change", function (e) {
    var f = $("#utF"); if (!f) return; var E = f.elements;
    if (e.target.name === "tipo") {
      var su = e.target.value === "superadmin";
      [".ut-perm", ".ut-vedef"].forEach(function (q) { var n = f.querySelector(q); if (n) n.hidden = su; }); var sn = f.querySelector(".ut-supn"); if (sn) sn.hidden = !su;
    }
    if (e.target.name === "tipo" && TIPI_UT[e.target.value]) {
      var pr = TIPI_UT[e.target.value]; ["dealVis", "pipVis", "pipGest", "anagVis", "utentiGest", "registroVis"].forEach(function (k) { if (E[k] && pr[k] !== "completa" && pr[k] !== "tutto") E[k].value = pr[k]; });
      ["creaDeal", "daSistemare", "cestinoAutori"].forEach(function (k) { if (E[k]) E[k].checked = !!pr[k]; });
      if (pr.vede) f.querySelectorAll("[data-vede]").forEach(function (c) { c.checked = false; }); if (pr.nonAss === false && E.nonAss) E.nonAss.checked = false;
    } else if (e.target.hasAttribute("data-perm") && E.tipo && E.tipo.value !== "superadmin") E.tipo.value = "personalizzato";
    var pa = f.querySelector(".ut-pipass"); if (pa && E.pipVis) pa.hidden = E.pipVis.value !== "assegnate";
  });
  $("#utB").addEventListener("submit", function (e) {
    e.preventDefault(); if (!isSuper()) return; var f = e.target, E = f.elements, err = $("#utErr");
    var x = UT.bozza || byId(UT.sel), nome = E.nome.value.trim(), sig = E.sigla.value.trim().toUpperCase();
    var msg = !nome ? "Scrivi nome e cognome." : !/^[A-Z]{2,3}$/.test(sig) ? "La sigla è di 2 o 3 lettere." : U.some(function (u) { return u.id !== x.id && u.sigla === sig; }) ? "La sigla " + sig + " è già usata." : U.some(function (u) { return u.id !== x.id && u.nome === nome; }) ? "C'è già una persona con questo nome." : "";
    if (msg) { err.textContent = msg; err.hidden = false; return; }
    var v = { nome: nome, sigla: sig, email: E.email.value.trim(), fuso: E.fuso.value.trim() || "Europe/Rome", fascia: E.fascia.value.trim(),
      vede: [].map.call(f.querySelectorAll("[data-vede]:checked"), function (c) { return c.dataset.vede; }), nonAss: !!(E.nonAss && E.nonAss.checked) };
    if (x.id !== cur && E.tipo) { v.tipo = E.tipo.value; v.ruolo = TIPI_UT[v.tipo] ? TIPI_UT[v.tipo].ruolo : "utente"; }   /* 30/11 notte: il ruolo lo decide il tipo di utente */
    if (E.dealVis) {   /* 30/11: permessi */
      v.dealVis = E.dealVis.value; v.pipVis = E.pipVis.value; v.pipGest = E.pipGest.value; v.anagVis = E.anagVis.value; v.creaDeal = !!E.creaDeal.checked;
      v.utentiGest = E.utentiGest.value; v.registroVis = E.registroVis.value; v.daSistemare = !!E.daSistemare.checked; v.cestinoAutori = !!E.cestinoAutori.checked;
      v.pipeline = [].map.call(f.querySelectorAll("[data-pipass]:checked"), function (c) { return c.dataset.pipass; });
    }
    var pwN = E.pwN ? E.pwN.value : "", online = !!window.CRM_DB;
    if (pwN && pwN.length < (online ? 6 : 4)) { err.textContent = "La password ha almeno " + (online ? 6 : 4) + " caratteri."; err.hidden = false; return; }
    if (pwN && online && !v.email) { err.textContent = "Per l'accesso al CRM serve l'email."; err.hidden = false; return; }
    if (x.id !== cur) v.attivo = E.attivo.checked;
    var fine = function (pw) {
      if (pw) v.pw = pw;
      if (UT.bozza) { var nu = Object.assign({}, x, v, { id: "U-" + sig + "-" + Date.now().toString(36).slice(-4), creato: ora(), creato_da: cur }); U.push(nu); UT.sel = nu.id; UT.bozza = null; }
      else Object.assign(x, v);
      salvaU(); disegnaUt(); toast("Salvato. Le regole valgono dal suo prossimo accesso.");
      if (pwN && online) {   /* 30/11: online l'accesso lo crea (o aggiorna) la funzione dei server «crm-accessi» */
        CRM_DB.impostaAccesso(v.email, pwN).then(function (r) {
          U.forEach(function (p) { if (p.email === v.email) p.accesso = true; }); if (utD.open) disegnaUt();   // 011: la persona ora ha l'accesso
          toast((r && r.creato ? "Accesso al CRM creato per " : "Password nuova impostata per ") + v.email + ": comunicala tu all'interessato.", null, 10000);
        }, function (x2) { toast("Accesso NON impostato: " + ((x2 && x2.message) || x2), null, 12000); });
      }
    };
    if (pwN && !online) nuovaPw(pwN).then(fine); else fine(null);
  });
  utD.tryClose = function () { utD.close(); };
}

/* Registro (solo superamministratore), filtrabile */
var regD = $("#regD"), RG = { u: "", k: "", da: "", a: "", t: "" };
function apriReg() { if (!io()) return; disegnaReg(); if (!regD.open) { regD.classList.add("center"); openDialog(regD); } }
function nomeRif(id) {
  if (window.CRM_API && CRM_API.tuttiDeals) { var d = CRM_API.tuttiDeals().filter(function (x) { return x.id === id; })[0]; if (d) return d.titolo; }
  var u = byId(id); return u ? u.nome : id;
}
function disegnaReg() {
  var f = function (v, l) { return '<option value="' + esc(v) + '"' + (RG[l.k] === v ? " selected" : "") + ">" + esc(l.t) + "</option>"; };
  var tutto = isSuper();   // 30/11 notte: gli altri vedono il PROPRIO registro (online lo prepara il database; offline le proprie righe)
  var l = R.filter(function (x) {
    if (!tutto && !window.CRM_DB && x.u !== cur) return false;
    if (RG.u && x.u !== RG.u) return false; if (RG.k && x.k !== RG.k) return false; var g = x.q.slice(0, 10);
    if (RG.da && g < RG.da) return false; if (RG.a && g > RG.a) return false;
    if (RG.t) { var s = (x.p + " " + x.a + " " + x.b + " " + nomeRif(x.p.split(" › ")[0])).toLowerCase(); if (s.indexOf(RG.t.toLowerCase()) < 0) return false; }
    return true; }).reverse();
  var h = '<div class="reg-f">' +
    (tutto ? '<label>Chi<select data-rg="u"><option value="">Tutti</option>' + U.map(function (u) { return f(u.id, { k: "u", t: u.sigla + " · " + u.nome }); }).join("") + "</select></label>" : "") +
    '<label>Cosa<select data-rg="k"><option value="">Tutto</option>' + (function (L) { return Object.keys(L).map(function (k) { return f(k, { k: "k", t: L[k] }); }).join(""); })(window.CRM_DB ? TAB : DATI) + "</select></label>" +
    '<label>Dal<input type="date" data-rg="da" value="' + esc(RG.da) + '"></label><label>Al<input type="date" data-rg="a" value="' + esc(RG.a) + '"></label>' +
    '<label class="grow">Cerca<input type="search" data-rg="t" value="' + esc(RG.t) + '" placeholder="deal, campo, valore…"></label></div>' +
    '<p class="hint">' + l.length + (l.length === 1 ? " voce" : " voci") + (l.length > 300 ? " (mostrate le ultime 300)" : "") + (window.CRM_DB ? ". Dal database: le ultime " + MAXR + " voci al momento dell'apertura del CRM.</p>" : ". Nel browser si tengono le ultime " + MAXR + "; con il database il registro sarà completo.</p>") +
    '<div class="reg-w"><table class="reg-t"><thead><tr><th>Quando</th><th>Chi</th><th>Cosa</th><th>Dove</th><th>Prima</th><th>Dopo</th></tr></thead><tbody>' +
    l.slice(0, 300).map(function (x) { var u = byId(x.u), ps = x.p.split(" › "); return "<tr><td>" + esc(itDT(x.q)) + "</td><td>" + esc(x.u === "@super" ? "superadmin" : u ? u.sigla : x.u || "—") + "</td><td>" + esc(DATI[x.k] || TAB[x.k] || x.k) + '</td><td title="' + esc(x.p) + '">' + esc([nomeRif(ps[0])].concat(ps.slice(1)).join(" › ")) + '</td><td class="reg-v">' + esc(x.a) + '</td><td class="reg-v">' + esc(x.b) + "</td></tr>"; }).join("") +
    "</tbody></table></div>";
  $("#regB").innerHTML = h;
}
if (regD) { $("#regB").addEventListener("input", function (e) { var k = e.target.dataset.rg; if (!k) return; RG[k] = e.target.value; var foc = k; disegnaReg(); var n = $('#regB [data-rg="' + foc + '"]'); if (n && n.type !== "date") { n.focus(); if (n.setSelectionRange && n.type === "search") n.setSelectionRange(n.value.length, n.value.length); } }); regD.tryClose = function () { regD.close(); }; }

/* Cestino (tutti), filtrabile, con «Ripristina» */
var cesD = $("#cesD"), CS = { tipo: "", stato: "cestino", da: "", a: "", t: "", u: "" };
var TIPI = { deal: "Deal", azione: "Azione", az: "Azienda", ct: "Contatto" };
function apriCest() { disegnaCest(); if (!cesD.open) { cesD.classList.add("center"); openDialog(cesD); } }
function disegnaCest() {
  var cambiato = false;
  C.forEach(function (x) { if (x.stato === "cestino" && !vivo(x)) { x._via = true; cambiato = true; } });
  if (cambiato) { C = C.filter(function (x) { return !x._via; }); salvaC(); }
  var adm = vedeAutori();
  var l = C.filter(function (x) {
    if (!vedeVoce(x)) return false; if (CS.tipo && x.tipo !== CS.tipo) return false; if (CS.stato && x.stato !== CS.stato) return false;
    var g = (x.q || "").slice(0, 10); if (CS.da && g < CS.da) return false; if (CS.a && g > CS.a) return false;
    if (adm && CS.u && x.u !== CS.u) return false;
    if (CS.t && ((x.t || "") + " " + (x.m || "")).toLowerCase().indexOf(CS.t.toLowerCase()) < 0) return false;
    return true; }).slice().reverse();
  var o = function (v, t, k) { return '<option value="' + esc(v) + '"' + (CS[k] === v ? " selected" : "") + ">" + esc(t) + "</option>"; };
  var h = '<div class="reg-f">' +
    '<label>Tipo<select data-cs="tipo">' + o("", "Tutto", "tipo") + Object.keys(TIPI).map(function (k) { return o(k, TIPI[k], "tipo"); }).join("") + "</select></label>" +
    '<label>Stato<select data-cs="stato">' + o("cestino", "Nel cestino", "stato") + o("ripristinato", "Ripristinati", "stato") + o("", "Tutti", "stato") + "</select></label>" +
    (adm ? '<label>Chi<select data-cs="u">' + o("", "Tutti", "u") + U.map(function (u) { return o(u.id, u.sigla + " · " + u.nome, "u"); }).join("") + "</select></label>" : "") +
    '<label>Dal<input type="date" data-cs="da" value="' + esc(CS.da) + '"></label><label>Al<input type="date" data-cs="a" value="' + esc(CS.a) + '"></label>' +
    '<label class="grow">Cerca<input type="search" data-cs="t" value="' + esc(CS.t) + '" placeholder="nome, motivo…"></label></div>' +
    '<p class="hint">' + l.length + (l.length === 1 ? " elemento" : " elementi") + "." + (adm ? "" : " Chi ha eliminato un elemento lo vedono solo gli amministratori, tranne quando è stato il responsabile del programma.") + "</p>" +
    (ACC && isSuper() && window.CRM_DB && CRM_DB.rpc ? '<p><button type="button" class="small danger" id="cesSvuota">' + icon("trash", "ic sm") + " Svuota cestino</button> <span class=\"hint\">Solo tu: elimina per sempre tutto ciò che è nel cestino. Resta il registro.</span></p>" : "") +   // 2/12 notte (Paolo)
    '<div class="reg-w"><table class="reg-t ces-t"><thead><tr><th>Tipo</th><th>Elemento</th><th>Eliminato il</th><th>Da</th><th>Motivo</th><th>Stato</th><th></th></tr></thead><tbody>' +
    (l.map(function (x) {
      return "<tr><td>" + esc(TIPI[x.tipo] || x.tipo) + "</td><td>" + esc(x.t || x.rif) + "</td><td>" + esc(itDT(x.q)) + "</td><td>" + esc(chiTesto(x.u) || "—") + '</td><td class="reg-v">' + esc(x.m || "—") + "</td><td>" +
        (x.stato === "cestino" ? "Nel cestino" : "Ripristinato il " + esc(itDT(x.rq)) + (chiTesto(x.ru) ? " da " + esc(chiTesto(x.ru)) : "")) + "</td><td>" +
        (x.stato === "cestino" ? '<button type="button" class="small" data-rip="' + esc(x.id) + '">' + icon("undo", "ic sm") + " Ripristina</button>" : "") + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="hint">Il cestino è vuoto.</td></tr>') +
    "</tbody></table></div>" + (window.CRM_POSTA ? '<div id="cesPosta"></div>' : "");   // 21/12: «Mail scartate» (posta.js)
  $("#cesB").innerHTML = h; if (window.CRM_POSTA) CRM_POSTA.cestino($("#cesPosta"));
}
/* 2/12 notte (Paolo): il cestino lo svuota solo il superadmin, e svuotare è un'eliminazione DEFINITIVA (crm_svuota_cestino, 015) */
function svuotaCest() {
  if (!(ACC && isSuper()) || !window.CRM_DB || !CRM_DB.rpc) return;
  if (!confirm("Svuotare il cestino?\n\nDeal, azioni, aziende e contatti eliminati spariscono PER SEMPRE dal database: non si potranno più ripristinare. Resta solo la traccia nel registro.")) return;
  CRM_DB.attendiSalvataggio().then(function () { return CRM_DB.rpc("crm_svuota_cestino", {}); }).then(function (r) {
    r = r || {}; toast("Cestino svuotato: " + (r.deal || 0) + " deal, " + (r.azioni || 0) + " azioni, " + (r.aziende || 0) + " aziende, " + (r.contatti || 0) + " contatti. Ricarico…", null, 6000);
    setTimeout(function () { location.reload(); }, 1500);
  }, function (e) { toast("Il cestino non è stato svuotato: " + (e && e.message || e), null, 10000); });
}
function ripristina(id) {
  var x = C.filter(function (y) { return y.id === id; })[0]; if (!x || x.stato !== "cestino") return; var ok = false;
  if (x.tipo === "deal" && window.CRM_API && CRM_API.ripristinaDeal) ok = CRM_API.ripristinaDeal(x.rif);
  else if (x.tipo === "azione" && window.CRM_AZ && CRM_AZ.ripristina) ok = CRM_AZ.ripristina(x.rif, x.der || []);
  else if ((x.tipo === "az" || x.tipo === "ct") && window.CRM_ANAG && CRM_ANAG.ripristina) ok = CRM_ANAG.ripristina(x.tipo, x.rif, x.snap);
  if (!ok) { toast("Non è stato possibile ripristinare «" + (x.t || x.rif) + "»."); return; }
  x.stato = "ripristinato"; x.rq = ora(); x.ru = cur; salvaC(); disegnaCest(); toast("«" + (x.t || x.rif) + "» ripristinato");
}
if (cesD) {
  $("#cesB").addEventListener("input", function (e) { var k = e.target.dataset.cs; if (!k) return; CS[k] = e.target.value; disegnaCest(); var n = $('#cesB [data-cs="' + k + '"]'); if (n && n.type === "search") { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } });
  $("#cesB").addEventListener("click", function (e) { var b = e.target.closest("[data-rip]"); if (b) ripristina(b.dataset.rip); if (e.target.closest("#cesSvuota")) svuotaCest(); });
  cesD.tryClose = function () { cesD.close(); };
}
[["#utX", utD], ["#regX", regD], ["#cesX", cesD]].forEach(function (p) { var b = $(p[0]); if (b && p[1]) { b.innerHTML = icon("x"); b.addEventListener("click", function () { p[1].close(); }); makeDraggable(p[1]); } });

disegnaIo();
if (!io()) document.addEventListener("crm-pronto", function () { setTimeout(apriLogin, 0); });

window.CRM_UT = { puoPipeline: puoPipeline, puoCategorie: puoCategorie, puoCreareDeal: puoCreareDeal, puoDaSistemare: puoDaSistemare, vedeAutori: vedeAutori, TIPI_UT: TIPI_UT, PROFILI: PROFILI, nomeTipo: nomeTipo,
  esporta: esporta, esci: esci, io: io, ioId: function () { return cur; }, utenti: function () { return U.slice(); }, byId: byId, perSigla: perSigla, perNome: perNome,
  isSuper: function () { return isSuper(); }, isAdmin: function () { return isAdmin(); }, vede: function (d) { return vede(d); }, modifica: function (d) { return modifica(d); }, solaLettura: function (d) { return !!d && !modifica(d); }, nonAssegnato: nonAssegnato,
  cestina: cestina, annullaCest: annullaCest, haRif: haRif, chiTesto: chiTesto, registro: function () { return R.slice(); }, cestino: function () { return C.slice(); },
  apriCestino: apriCest, apriUtenti: apriUt, apriRegistro: apriReg, RUOLI: RUOLI,
  /* 2/12 (voce 64): per accessi.js (le persone si salvano come sempre, dalla chiave crm_utenti) */
  _U: function () { return U; }, _salvaU: salvaU, ridisegnaIo: disegnaIo
};
})();
