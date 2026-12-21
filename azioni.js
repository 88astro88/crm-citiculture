/* CRM Citiculture — AZIONI (activity log + cose da fare in un unico registro), v1 25/11/2026.
   Dati: le vecchie "azioni" dei deal (Mokapen) sono la base fissa; le modifiche e le azioni nuove stanno in localStorage ("crm_azioni").
   Ogni azione è DA FARE o COMPLETATA; una DA FARE con data passata è «In ritardo». Regole: MODELLO_E_REGOLE.md §7. */
(function () {
"use strict";
var API = window.CRM_API; if (!API) return;
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var it = function (d) { if (!d) return ""; var p = d.slice(0, 10).split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : d; };
var KEY = "crm_azioni";
var FR_OUT = '<path d="M6 19.5h13M16 16.5l3 3-3 3"/>', FR_IN = '<path d="M19 19.5H6M9 16.5l-3 3 3 3"/>';
var P_MAIL = '<path d="M3 3.5h13a1 1 0 011 1v8a1 1 0 01-1 1H3a1 1 0 01-1-1v-8a1 1 0 011-1z"/><path d="M2.5 5l7 5 7-5"/>',
  P_PERS = '<circle cx="8" cy="6" r="3"/><path d="M2 15a6 6 0 0112 0"/><path d="M18 4.5v6M15 7.5h6"/>', P_CHAT = '<path d="M3 3h18v13H10l-4 4v-4H3z"/>',
  P_TEL = '<path d="M5 6h3l1.5 4-2 1.2a9 9 0 004.3 4.3L13 13.5l4 1.5v3a1.5 1.5 0 01-1.5 1.5A13 13 0 013.5 7.5 1.5 1.5 0 015 6z"/>', P_PLANE = '<path d="M21 3L3 10.5l7 2.5 2.5 7z"/><path d="M10 13L21 3"/>';
Object.assign(ICONS, {
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',   // 21/12: mail collegata al deal (catena)
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',   // tendina dei filtri dell'area Azioni (29/11)
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  swap: '<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4 2.5 4H5"/>',
  mail_out: P_MAIL + FR_OUT, mail_in: P_MAIL + FR_IN,
  inv_out: P_PERS + FR_OUT, inv_in: P_PERS + FR_IN,
  chat_out: P_CHAT + '<path d="M8 9.5h8M13.5 7l2.5 2.5-2.5 2.5"/>', chat_in: P_CHAT + '<path d="M16 9.5H8M10.5 7L8 9.5l2.5 2.5"/>',
  tel_out: P_TEL + '<path d="M14 2.5h6.5V9M20.5 2.5L14 9"/>', tel_in: P_TEL + '<path d="M20.5 2.5L14 9M14 3.5V9h5.5"/>',
  plane_out: P_PLANE, plane_in: '<g transform="translate(24 0) scale(-1 1)">' + P_PLANE + "</g>"
});
if (!ICONS.mail) ICONS.mail = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>';
if (!ICONS.phone) ICONS.phone = '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>';

/* ---- catalogo dei tipi (lista chiusa): inv = richiesta di collegamento, as = messaggio asincrono, com = comunicazione sincrona */
var TIPI = [
  { k: "li_gen", g: "LinkedIn", n: "Richiesta di collegamento generica", ic: "inv", inv: 1 },
  { k: "li_per", g: "LinkedIn", n: "Richiesta di collegamento personalizzata", ic: "inv", inv: 1 },
  { k: "li_inm", g: "LinkedIn", n: "Messaggio InMail", ic: "mail", as: 1 },
  { k: "li_dm", g: "LinkedIn", n: "Messaggio diretto", ic: "chat", as: 1 },
  { k: "fb_rc", g: "Facebook", n: "Richiesta di collegamento", ic: "inv", inv: 1 },
  { k: "fb_dm", g: "Facebook", n: "Messaggio diretto", ic: "chat", as: 1 },
  { k: "ig_rc", g: "Instagram", n: "Richiesta di collegamento", ic: "inv", inv: 1 },
  { k: "ig_dm", g: "Instagram", n: "Messaggio diretto", ic: "plane", as: 1 },
  { k: "email", g: "Altri canali", n: "Email", ic: "mail", as: 1, og: 1 },
  { k: "tel", g: "Altri canali", n: "Telefonata", ic: "tel", com: 1 },
  { k: "sms", g: "Altri canali", n: "SMS / WhatsApp", ic: "chat", as: 1 },
  { k: "meeting", g: "Incontri", n: "Meeting", ic: "persone", mod: 1 },
  { k: "evento", g: "Incontri", n: "Evento", ic: "flag" },
  { k: "nota", g: "Note", n: "Nota", ic: "note", solo: 1 },
  { k: "forz", g: "Sistema", n: "Revisione", ic: "swap", solo: 1, sis: 1 }   // tipo di sistema: nasce solo da eventi automatici, mai a mano
], T = {}, TIPIU = TIPI.filter(function (t) { return !t.sis; });   // TIPIU = tipi che l'utente può scegliere
var _T0 = 0; TIPI.forEach(function (t) { T[t.k] = t; });
var RAPIDI = ["email", "tel", "li_dm", "li_per", "meeting", "nota"];
function icoA(a) { var t = T[a.tipo] || T.nota; return icon(t.ic + (comm(t) ? (a.dir === "in" ? "_in" : "_out") : ""), "ic sm"); }
function comm(t) { return !!(t.inv || t.as || t.com); }
function eLab(t) { return t.inv ? ["Accettata", "Rifiutata"] : t.com ? ["Risposto", "Non risposto"] : ["Risposto", "Nessuna risposta"]; }

/* ---- tempo (ora locale = Roma; il fuso per utente è nello schema, qui si usa l'orologio del computer) */
function pad(n) { return ("0" + n).slice(-2); }
function isoD(x) { return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
function adesso() { var x = new Date(); return isoD(x) + " " + pad(x.getHours()) + ":" + pad(x.getMinutes()); }
function oggi() { return adesso().slice(0, 10); }
function plus(g, n) { var p = g.split("-"), x = new Date(+p[0], +p[1] - 1, +p[2]); x.setDate(x.getDate() + n); return isoD(x); }
function fmt(q) { if (!q) return "senza data"; var s = it(q.slice(0, 10)), h = q.slice(11, 16); return h && h !== "00:00" ? s + " " + h : s; }
function toLoc(q) { return q ? q.slice(0, 10) + "T" + (q.slice(11, 16) || "00:00") : ""; }
function fromLoc(v) { return v ? v.slice(0, 10) + " " + (v.slice(11, 16) || "00:00") : ""; }

/* ---- dati */
var ST; try { ST = JSON.parse(localStorage.getItem(KEY)); } catch (e) { ST = null; }
if (!ST || typeof ST !== "object") ST = {};
ST.nuove = ST.nuove || []; ST.ov = ST.ov || {}; ST.seq = ST.seq || 0;
function salva() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }
var cache = null, cacheN = -1, DM = {};
function vuota() { return { id: "", tipo: "nota", dir: "", quando: "", deal: "", ct: [], az: [], assegnata: "", autore: "", testo: "", oggetto: "", mod: "", durata: "", esec: "fatta", eseguita: "", prev: "", riprog: 0, retro: false, retroIl: "", lega: [], deriv: "", ann: false, imp: false, creata: "", att: 999, olEv: "" }; }   // olEv (7/12) = evento Outlook da cui è nata · att = attesa massima in giorni; 999 = spenta (29/11)
function tutte() {
  var ds = API.deals(); if (cache && cacheN === ds.length) return cache.filter(function (a) { return !a.ann; });
  var l = []; DM = {};
  ds.forEach(function (d) { DM[d.id] = d;
    (d.azioni || []).forEach(function (a, i) {
      var r = vuota(); r.id = "AZ-" + d.id + "-" + i; r.deal = d.id; r.imp = true; r.testo = a.x || ""; r.quando = a.d ? a.d.slice(0, 10) + " 00:00" : (d.creato ? d.creato.slice(0, 16) : ""); if (!a.d && d.creato) r.datAuto = true;   // azione importata senza data: si usa la data di creazione del deal, e lo si segnala
      r.esec = a.s === "fatta" ? "fatta" : "pianificata"; r.assegnata = d.resp || ""; r.creata = d.creato || ""; var o = ST.ov[r.id]; if (o) Object.assign(r, o); l.push(r); }); });
  ST.nuove.forEach(function (r) { if (r.deal && !DM[r.deal]) return; l.push(Object.assign(vuota(), r)); });   // azioni di un deal eliminato: restano salvate ma non compaiono
  cache = l; cacheN = ds.length; return l.filter(function (a) { return !a.ann; });
}
function deal(id) { tutte(); return DM[id]; }
/* 30/11 notte tardi (011): sui deal che vede soltanto (a supporto) le azioni si aprono ma non si cambiano (CRM_UT.modifica, come il database) */
function roA(id) { var d = id ? deal(id) : null; return !!(d && window.CRM_UT && CRM_UT.solaLettura && CRM_UT.solaLettura(d)); }
var MSG_ROA = window.CRM_DB && CRM_DB.solaLettura ? "Vedi come: sola visualizzazione, qui non si modifica nulla." : "Le azioni di questo deal le vedi soltanto: le modifica il responsabile.";   // 1/12: «Vedi come»
function mod(r, p) { Object.assign(r, p); if (r.imp) ST.ov[r.id] = Object.assign(ST.ov[r.id] || {}, p); else { for (var i = 0; i < ST.nuove.length; i++) if (ST.nuove[i].id === r.id) ST.nuove[i] = r; } salva(); }
function aggiungi(p) { var r = Object.assign(vuota(), p); r.id = "AZ-N" + ("0000" + (++ST.seq)).slice(-4); r.creata = adesso(); if (!r.autore && window.CRM_UT) r.autore = CRM_UT.ioId();   /* 29/11: firma di chi la registra */ ST.nuove.push(r); tutte(); cache.push(r); salva(); return r; }
function perDeal(id) { return tutte().filter(function (a) { return a.deal === id; }); }
function fase(a) {
  if (a.esec === "fatta") return "fatta";
  return a.quando && a.quando.slice(0, 10) < oggi() ? "da_confermare" : "pianificata";   // «in ritardo» solo dal giorno dopo la scadenza: tutto il giorno di scadenza è «da fare oggi»
}
/* 21/12 (Paolo): la mail mandata dal CRM da un collega (dalla sua casella) non si modifica, non si elimina, non cambia stato né data:
   la tocca solo chi l'ha mandata (e il superadmin). Se ne può ancora registrare l'esito (Risposta, Fail) e fare il follow-up. Database: migrazione 025. */
function mailAltrui(a) { if (!a || !a.posta || !a.autore || !window.CRM_UT || !CRM_UT.ioId) return false; if (CRM_UT.isSuper && CRM_UT.isSuper()) return false; return a.autore !== CRM_UT.ioId(); }
function chiMail(a) { var u = window.CRM_UT && CRM_UT.byId ? CRM_UT.byId(a.autore) : null; return u && u.nome ? u.nome : "un collega"; }
function msgMail(a) { return "Questa mail l\u2019ha mandata " + chiMail(a) + " dalla sua casella: la modifica o la elimina solo chi l\u2019ha mandata"; }
/* 21/12 (voce 76 punto 6, posta.js, migrazione 026): una mail letta da Outlook e collegata al deal (posta.ms). Si scollega con la catena
   (solo chi ne ha la casella, e il superadmin): l'azione esce dal deal e la mail torna in «Posta da collegare». */
function mailLetta(a) { return !!(a && a.posta && a.posta.ms); }
function normOgg(s) { var t = String(s || "").trim().toLowerCase(), p; do { p = t; t = t.replace(/^(re|r|ri|rif|fw|fwd|i|inoltro|inoltra|aw|wg|sv|vs|tr|antw|rv|enc|odp|fs|res)\s*(\[\d+\]|\(\d+\))?\s*[:：]\s*/, "").trim(); } while (t !== p); return t.replace(/\s+/g, " "); }
function daPosta(p, did) {   // collega al deal una mail di «Posta da collegare»: Email COMPLETATA alla data della mail, con il testo; lega la mail a cui risponde
  var d = deal(did); if (!d || !p || !p.ms) return null; if (roA(did)) { toast(MSG_ROA); return null; }
  var dir = p.dir === "uscita" ? "out" : "in", q = String(p.quando || adesso()).slice(0, 16), norm = normOgg(p.oggetto);
  var em = [(p.da || {}).email].concat((p.a || []).map(function (x) { return x.email; }), (p.cc || []).map(function (x) { return x.email; })).filter(Boolean).map(function (x) { return String(x).toLowerCase(); });
  var cts = (d.ct || []).filter(function (k) { var m = window.CRM_ANAG && CRM_ANAG.email ? String(CRM_ANAG.email(k) || "").toLowerCase() : ""; return m && em.indexOf(m) >= 0; });
  var g = perDeal(did).filter(function (x) { return !x.ann && x.tipo === "email" && x.esec === "fatta" && x.dir === (dir === "in" ? "out" : "in") && String(x.quando) <= q && !gestita(x) &&
    ((p.conv && x.posta && x.posta.conv === p.conv) || (norm && normOgg(x.oggetto) === norm)); }).sort(function (a, b) { return String(b.quando).localeCompare(String(a.quando)); })[0];
  var io = window.CRM_UT && CRM_UT.io ? CRM_UT.io() : null;
  var r = aggiungi({ tipo: "email", dir: dir, quando: q, deal: did, ct: cts, az: d.az || [], assegnata: io ? io.nome : (d.resp || ""), testo: p.testo || p.anteprima || "", oggetto: p.oggetto || "",
    esec: "fatta", eseguita: adesso(), lega: g ? [g.id] : [], deriv: g && dir === "in" ? "risp" : "",
    posta: { modo: "letta", ms: p.ms, conv: p.conv || "", idInt: p.idInt || "", da: p.da || {}, a: p.a || [], cc: p.cc || [] } });
  ridisegnaTutto(); return r;
}
function scollega(a) {
  if (!mailLetta(a)) return; if (mailAltrui(a)) { toast(msgMail(a)); return; } if (roA(a.deal)) { toast(MSG_ROA); return; }
  opera("Mail scollegata dal deal: torna in «Posta da collegare» (in Outlook resta dov'è)", function () { derivati(a).forEach(function (x) { if (x.deriv === "failnota") mod(x, { ann: true }); }); mod(a, { ann: true }); riapriDa(a); });
}
function mailProg(a) { return !a.ann && a.esec !== "fatta" && !!(a.posta && a.posta.prog); }   // 18/12 (Paolo): mail programmata da Outlook, non ancora partita
function progr(a) { return !a.ann && a.dir !== "in" && a.esec !== "fatta" && !!a.quando && a.quando.slice(0, 10) > oggi(); }   // programmata: da fare, con data dopo oggi = già gestita (è in agenda)
function inAp(a) { return !a.ann && a.dir === "in" && !gestita(a) && dealAttivo(a.deal); }   // ricevuta ancora «In attesa di risposta»
function ritardo(a) { return fase(a) === "da_confermare" && a.dir !== "in"; }   // «In ritardo» non esiste per le ricevute
function etichetta(a) { var t = T[a.tipo] || T.nota; return a.deriv === "fail" ? "Risposta negativa (fail)" : a.deriv === "failnota" ? "Causa del fail" : a.deriv === "acc" ? "Richiesta accettata" : a.deriv === "rif" ? "Richiesta rifiutata" : a.deriv === "risp" ? "Risposta ricevuta" : t.n; }
function prossima(id) { var m = ""; perDeal(id).forEach(function (a) { var f = fase(a); if (a.dir !== "in" && (f === "pianificata" || f === "da_confermare") && a.quando) { var g = a.quando.slice(0, 10); if (!m || g < m) m = g; } }); return m; }
function aggiornaScad() { tutte(); API.deals().forEach(function (d) { d.scad = prossima(d.id); }); }
function contatti(a) { var d = deal(a.deal); return a.ct && a.ct.length ? a.ct : d ? d.ct : []; }
/* 29/11: etichetta del deal (tessere e scheda). Una sola, in quest'ordine: VINTO/PERSO · STANDBY · DEAL SCADUTO · DEAL FERMO · etichetta dell'ultima azione · niente.
   «Ultima azione» = la più recente per data e ora (programmate comprese), escluse le Revisioni. Sostituisce la vecchia regola dei 14 giorni («Fermo»). */
function ultimaAz(id) { var u = null; perDeal(id).forEach(function (a) { if (a.ann || a.tipo === "forz") return; if (!u || (a.quando || "") > (u.quando || "")) u = a; }); return u; }
function debitoAz(a) { if (!a) return null; if (ferma(a)) return { k: "ferma", t: "Azione ferma" }; if (inAp(a)) return { k: "rip", t: "Attende risposta" }; if (ritardo(a)) return { k: "conf", t: "In ritardo" }; if (manca(a)) return { k: "sf", t: "Manca follow-up" }; return null; }
function etichettaDeal(id, p) {
  var d = deal(id); if (!d || !d.pl || !d.pl.length) return null; p = p && d.pl.indexOf(p) >= 0 ? p : d.pl[0];
  var s = API.stato(d, p), tp = API.tipo(s);
  if (tp === "vinto") return { k: "vinto", t: "Vinto", tip: "Deal vinto" };
  if (tp === "perso") return { k: "perso", t: "Perso", tip: "Deal perso" };
  if (API.sospeso && API.sospeso(id)) return { k: "stb", t: "Standby", tip: "Deal in standby" };
  if (!dealAttivo(id)) return null;   // «Non assegnati»: solo vinto, perso, standby
  var u = ultimaAz(id), deb = debitoAz(u), fu = u && progr(u);
  if (!deb && !fu && senzaSeguito(id)) deb = { k: "sf", t: "Manca follow-up" };   // ultima azione senza debito ma nulla in programma (es. fail dopo una riapertura)
  var dU = u ? (deb ? "Ultima azione: " + deb.t.toLowerCase() + " (" + fmt(u.quando) + ")" : "Ultima azione: " + fmt(u.quando)) : "Nessuna azione";
  /* 3/12 (Paolo): i limiti del deal si controllano sempre, anche senza azioni o con l'azione di oggi.
     In agenda = un'azione da fare in uscita con data da oggi in poi. Scadenza superata: con agenda «CHECK DATE», senza «DEAL SCADUTO».
     Durata massima superata: con agenda niente, senza «DEAL FERMO». */
  var ag = inAgenda(id), g = String(d.fine || "").slice(0, 10);
  if (g && g < oggi()) return ag ? { k: "chk", t: "Check date", tip: "Scadenza del deal superata (" + it(g) + ") ma c'è un'azione in agenda il " + fmt(ag.quando) + ": la scadenza va controllata", g: g, ag: ag.quando }
                              : { k: "scad", t: "Deal scaduto", tip: "Scadenza del deal superata (" + it(g) + ") · " + dU };
  var mx = API.maxStato ? API.maxStato(p, s) : 0, n = API.giorniStato ? API.giorniStato(id) : null;
  if (!ag && mx && n != null && n > mx) return { k: "fermo", t: "Deal fermo", tip: "Nello stato «" + s + "» da " + n + " g (max " + mx + ") · " + dU };
  return deb ? { k: deb.k, t: deb.t, tip: dU } : null;
}
function inAgenda(id) {   // 3/12: la prima azione da fare in uscita del deal con data da oggi in poi (null se non ce n'è)
  var m = null; perDeal(id).forEach(function (a) { if (a.ann || a.tipo === "forz" || a.dir === "in" || a.esec === "fatta" || !a.quando || a.quando.slice(0, 10) < oggi()) return; if (!m || a.quando < m.quando) m = a; }); return m;
}
function senzaSeguito(id) {   // ultima azione fatta di un deal aperto che non ha più nulla in programma (né uscite da fare né ricevute aperte); null se il deal è chiuso, in standby o ha già un seguito
  var d = deal(id); if (!d || !d.pl || !d.pl.length) return null; var p = d.pl[0];
  if (p === "Non assegnati" || API.tipo(API.stato(d, p)) !== "aperto" || (API.sospeso && API.sospeso(id))) return null;
  var l = perDeal(id).filter(function (a) { return !a.ann && a.tipo !== "forz"; }), ult = null;
  for (var i = 0; i < l.length; i++) { var a = l[i]; if (a.esec !== "fatta" || inAp(a)) return null; if (!ult || (a.quando || "") > (ult.quando || "")) ult = a; }
  return ult;
}
function chiuso(d) { return !!d && !!d.pl && !!d.pl.length && API.tipo(API.stato(d, pipDi(d))) !== "aperto"; }   // vinto o perso: le sue azioni aperte non sono più da fare
function derivati(a) { return tutte().filter(function (x) { return x.deriv && lega(x).indexOf(a.id) >= 0 && !x.ann; }); }   // azioni di risposta / fail nate da a
function lega(a) { return a.lega || []; }   // collegamenti: ids delle azioni precedenti che questa azione gestisce
function gestitaDa(a) { return tutte().filter(function (x) { return x.id !== a.id && lega(x).indexOf(a.id) >= 0; }); }
function gestita(a) { return a.deriv === "fail" || gestitaDa(a).length > 0; }   // gestita = esiste un'azione successiva collegata (follow-up o risposta)
function chiusaDi(a) { if (a.dir !== "in") return ""; var g = gestitaDa(a); return a.deriv === "fail" || g.some(function (x) { return x.deriv === "fail" || x.deriv === "failnota"; }) ? "fail" : g.length ? "followup" : ""; }   // come è stata gestita una ricevuta (calcolato)
function esitoDi(a) { var t = T[a.tipo] || T.nota; if (a.dir !== "out" || a.esec !== "fatta" || !comm(t)) return ""; var g = gestitaDa(a); return g.some(function (x) { return x.deriv === "fail" || x.deriv === "failnota"; }) ? "fail" : g.some(function (x) { return x.deriv === "risp"; }) ? "risposta" : t.as ? "attesa" : ""; }   // esito di una comunicazione in uscita (calcolato)
function dealAttivo(id) { var d = deal(id); if (!d || !d.pl || !d.pl.length) return false; var p = d.pl[0]; return p !== "Non assegnati" && API.tipo(API.stato(d, p)) === "aperto" && !(API.sospeso && API.sospeso(id)); }   // deal aperto, assegnato e non in standby
function manca(a) { return !a.ann && a.tipo !== "forz" && a.dir !== "in" && a.esec === "fatta" && !gestita(a) && dealAttivo(a.deal); }   // azione fatta che non ha né follow-up né risposta collegati
function nonGestite(id) { return perDeal(id).filter(function (a) { return a.tipo !== "forz" && !a.ann && (inAp(a) || manca(a)); }); }
/* 29/11: attesa massima e «AZIONE FERMA». Un debito (in ritardo, manca follow-up, attende risposta) aperto da più giorni dell'attesa massima
   diventa «AZIONE FERMA», che vince sull'etichetta di partenza e si comporta come «In ritardo». Attesa spenta (999) = nessuna azione ferma. */
function attGG(a) { var g = +(a && a.att); return g > 0 && g < 999 ? g : 0; }
function ferma(a) {
  if (!a || a.ann || a.tipo === "forz" || !a.deal || !dealAttivo(a.deal)) return false; var g = attGG(a); if (!g) return false;
  var da = ritardo(a) ? a.quando : manca(a) ? (a.eseguita || a.quando) : inAp(a) ? a.quando : "";   // da quando il debito è aperto
  return !!da && oggi() > plus(String(da).slice(0, 10), g);
}
function servSeguito(a) { return !!a && a.dir !== "in" && a.tipo !== "forz" && !a.ann && a.esec !== "fatta" && !!a.deal && dealAttivo(a.deal); }   // segnarla fatta richiede uno step successivo
var CF = null;
function confermaFatta(a, ok, ko, data) {   // «per ogni azione completata serve un follow-up»: avviso (sempre, senza «Non mostrare più»); se confermi si apre il pannello del follow-up
  // data = true (pulsante «Segna come completata», 7/12): se l'azione è di un altro giorno chiede anche la data. Passata: «Sì, completata il …» la tiene, «No, completata oggi» la porta ad adesso; futura: diventa oggi.
  // ok(oggi): oggi = true se la data va portata ad adesso
  var g = data && a.quando ? a.quando.slice(0, 10) : "", pas = !!g && g < oggi(), fut = !!g && g > oggi(), seg = servSeguito(a);
  if (!seg && !pas && !fut) { ok(!!data && !a.quando); return; }
  CF = { ok: ok, ko: ko, fatto: false }; var d = $("#cfD"); $("#cfD .dlg-head h3").textContent = "Segna come completata";
  var fu = seg ? "<p>Per ogni azione segnata come completata è necessario stabilire uno step successivo (follow-up): dopo si apre il pannello per crearlo.</p>" : "";
  if (pas) $("#cfB").innerHTML = "<p>Questa azione era prevista per il <b>" + esc(it(g)) + "</b>.</p><p><b>Stai per salvare questa azione come COMPLETATA nel passato, il " + esc(it(g)) + ". Sei sicuro?</b></p>" + fu + '<div class="buttons"><span class="spacer"></span><button type="button" id="cfAnn">Annulla</button><button type="button" id="cfOggi">No, completata oggi</button><button type="button" class="primary" id="cfSi">Sì, completata il ' + esc(it(g)) + "</button></div>";
  else if (fut) $("#cfB").innerHTML = "<p>Questa azione era prevista per il <b>" + esc(it(g)) + "</b>. Un'azione completata non può avere una data futura: <b>la data diventa oggi</b>.</p>" + fu + '<div class="buttons"><span class="spacer"></span><button type="button" id="cfAnn">Annulla</button><button type="button" class="primary" id="cfSi" data-cf-oggi="1">Sì, completata oggi</button></div>';
  else $("#cfB").innerHTML = '<p>Per ogni azione segnata come completata \u00e8 necessario stabilire uno step successivo (follow-up).</p><p><b>Sei sicuro di volerla segnare come completata?</b></p><div class="buttons"><span class="spacer"></span><button type="button" id="cfAnn">Annulla</button><button type="button" class="primary" id="cfSi">S\u00ec, segna come completata</button></div>';
  d.style.left = d.style.top = ""; d.classList.add("center"); openDialog(d); $("#cfSi").focus();
}
function confermaGestita(a, ok, ko) {   // trascinamento in «Gestite» di un'azione non gestita: avviso su cosa succede (come per le «in ritardo»); confermando si apre il pannello che la gestisce
  var ric = a.dir === "in", d = $("#cfD");
  CF = { ok: ok, ko: ko, fatto: false };
  $("#cfD .dlg-head h3").textContent = ric ? "Gestisci la ricevuta" : "Gestisci l'azione";
  $("#cfB").innerHTML = ric
    ? '<p>Questa ricevuta \u00e8 <b>senza risposta</b>. Per considerarla gestita serve una risposta.</p><p>Se continui si apre il pannello per registrare la risposta: finch\u00e9 non la salvi, la ricevuta resta in \u00abDa gestire\u00bb.</p><div class="buttons"><span class="spacer"></span><button type="button" id="cfAnn">Annulla</button><button type="button" class="primary" id="cfSi">S\u00ec, registra la risposta</button></div>'
    : '<p>Questa azione \u00e8 gi\u00e0 COMPLETATA ma <b>non ha un follow-up</b>. Per considerarla gestita serve uno step successivo.</p><p>Se continui si apre il pannello per creare il follow-up: finch\u00e9 non lo salvi, l\u2019azione resta in \u00abDa gestire\u00bb.</p><div class="buttons"><span class="spacer"></span><button type="button" id="cfAnn">Annulla</button><button type="button" class="primary" id="cfSi">S\u00ec, crea il follow-up</button></div>';
  d.style.left = d.style.top = ""; d.classList.add("center"); openDialog(d); $("#cfSi").focus();
}
function chiediSeguito(a) { if (a && manca(a)) apriPannello(a.deal, { tipo: comm(T[a.tipo]) ? a.tipo : "email", dir: "out", chiudi: a.id, suff: "Follow-up" }); }   // segnata come fatta: si propone subito il follow-up (o la risposta) che la gestisce
function riapriDa(x) {   // x è stata annullata: le azioni che gestiva tornano non gestite, con una nota automatica nello storico
  lega(x).forEach(function (id) { var p = azione(id); if (!p || p.ann || p.tipo === "forz" || gestita(p)) return;
    creaForz(p.deal, { k: "azione_annullata", titolo: "Azione annullata", da: "\u00abGestita\u00bb", a: p.dir === "in" ? "\u00abSenza risposta\u00bb" : "\u00abSenza follow-up\u00bb", motivo: "\u00c8 stata annullata \u00ab" + etichetta(x) + "\u00bb del " + fmt(x.quando) + ": \u00ab" + etichetta(p) + "\u00bb del " + fmt(p.quando) + (p.dir === "in" ? " torna in attesa di risposta." : " torna senza follow-up.") }); });
}

/* ---- operazioni (ognuna offre «Annulla» tramite un'istantanea dello stato) */
function istantanea() { return JSON.stringify(ST); }
function ripristina(s) { ST = JSON.parse(s); cache = null; salva(); ridisegnaTutto(); }
function ridisegnaTutto() {
  aggiornaScad(); var sb = document.querySelector("#sch .dlg-body"), y = sb ? sb.scrollTop : 0;
  API.ridisegna(); API.rischeda(); if (sb) sb.scrollTop = y; if (typeof aggDbx === "function") aggDbx(); if (az2On) disegna2(); if (pdlg.open) rendiR();
}
function opera(msg, fn) { var s = istantanea(); fn(); ridisegnaTutto(); toast(msg, function () { ripristina(s); }); }
function compTardi(a) { return a.esec === "fatta" && a.tipo !== "forz" && !!a.eseguita && !!a.quando && a.eseguita.slice(0, 10) > a.quando.slice(0, 10); }   // 7/12: completata in un giorno successivo alla sua data (registrazione retroattiva del completamento)
function segnaFatta(a, og) {   // 7/12 (Paolo): un'azione passata resta completata alla sua data, salvo «No, completata oggi» (og); una futura, o senza data, diventa adesso. eseguita = quando è stata segnata (registrazione)
  var p = { esec: "fatta", eseguita: adesso() }, g = a.quando ? a.quando.slice(0, 10) : ""; if (!g || g > oggi() || (og && g !== oggi())) { p.prev = a.quando; p.quando = adesso(); }
  mod(a, p); }
function azione(id) { return tutte().filter(function (a) { return a.id === id; })[0]; }
function creaForz(dealId, o) { var d = deal(dealId), n = aggiungi({ tipo: "forz", dir: "", quando: adesso(), deal: dealId, ct: d ? d.ct : [], az: d ? d.az : [], oggetto: o.titolo, mod: o.da && o.a ? "Da " + o.da + " a " + o.a : (o.mod || ""), testo: o.motivo || "", esec: "fatta", eseguita: adesso(), fz: { k: o.k || "", da: o.da || "", a: o.a || "" } }); return n.id; }
function stbBtn(id) { var d = deal(id); if (!d || chiuso(d)) return ""; var on = API.standby(id) !== null; return '<button type="button" id="azStb" class="' + (on ? "stb on" : "stb") + '" title="Standby dell\'intero deal">' + (on ? "Togli dallo standby" : "Metti il deal in standby") + "</button>"; }
function dealBox(id) {   // «Stato del deal»: tendina con Aperta / Standby / Vinta / Persa (stesso componente nel pannello azione e nella scheda del deal); ogni scelta agisce sull'intero deal coi flussi esistenti
  var d = id ? deal(id) : null; if (!d || !d.pl || !d.pl.length) return "";
  var p = pipDi(d), t = API.tipo(API.stato(d, p)), sb = t === "aperto" && API.standby(id) !== null, q = p === "Non assegnati" ? [] : (API.statiDeal(id) || {}).stati || [];
  var ha = function (x) { return q.some(function (s) { return s.t === x; }); }, ch = t !== "aperto";
  var cur = ch ? (t === "vinto" ? "vinto" : "perso") : sb ? "stb" : "aperta", NOME = { aperta: "Aperto", stb: "Standby", vinto: "Vinto", perso: "Perso" }, ICO = { aperta: "bolt", stb: "pause", vinto: "trophy", perso: "x" };
  var HINT = { aperta: ch ? "Riapre il deal" : sb ? "Toglie lo standby" : "Il deal è in corso", stb: "Chiede il motivo", vinto: "Chiede motivo e cifra", perso: "Chiede il motivo" };
  var off = { aperta: !ch && !sb && false, stb: ch, vinto: ch || !ha("vinto"), perso: ch || !ha("perso") };
  var item = function (k) { return '<button type="button" role="menuitem" class="dbx-i dbx-k-' + k + (cur === k ? " sel" : "") + '" data-dbx="' + k + '"' + (off[k] ? " disabled" : "") + '><i class="dbx-dot"></i>' + icon(ICO[k], "ic") + "<span>" + NOME[k] + "</span><small>" + HINT[k] + "</small>" + icon("check", "ic ck") + "</button>"; };
  return '<div class="az-dbx" id="azDbx" data-w="dealbox"><span class="dbx-t">Stato del deal</span><div class="dbx-dd"><button type="button" class="dbx-btn dbx-k-' + cur + '" data-dbxm="1" aria-haspopup="menu" aria-expanded="false"><i class="dbx-dot"></i><span class="dbx-lab">' + NOME[cur] + "</span>" + icon("down", "ic chev") + '</button>'
    + '<div class="dbx-menu" role="menu" hidden>' + ["aperta", "stb", "vinto", "perso"].map(item).join("") + "</div></div></div>";
}
function gestisciDeal(id, kk) {
  if (roA(id)) { toast(MSG_ROA); return; }   // Aperta / Standby / Vinta / Persa sull'intero deal (usata dal pannello azione e dalla scheda del deal)
  if (!id) return;
  var d = deal(id); if (!d) return;
  if (kk === "stb") standbyDeal(id);
  else if (kk === "aperta") {
    var sd = API.statiDeal(id), t = sd ? API.tipo(sd.cur) : "aperto";
    if (t === "aperto") { if (API.standby(id) !== null) standbyDeal(id); }   // già aperta: se è in standby lo toglie
    else { var ab = sd ? sd.stati.filter(function (x) { return x.t === "aperto"; }) : [], pr = API.statoPrimaChiusura ? API.statoPrimaChiusura(id) : "", ap = ab.filter(function (x) { return x.n === pr; })[0] || ab[0]; if (ap) API.sposta(id, ap.n); }   // chiusa: riapre nello stato da cui era stata chiusa (o nel primo stato aperto); chiede il motivo, come dal menu dello stato
  }
  else { var sd2 = API.statiDeal(id), tg = sd2 && sd2.stati.filter(function (x) { return x.t === kk; })[0]; if (tg) API.sposta(id, tg.n); else toast("Questa pipeline non ha uno stato «" + (kk === "vinto" ? "Vinto" : "Perso") + "»"); }
}
/* tendina «Stato del deal»: si apre/chiude col pulsante, si chiude con un clic fuori o Esc */
function chiudiDbx() { document.querySelectorAll(".dbx-menu:not([hidden])").forEach(function (m) { m.hidden = true; var b = m.parentNode.querySelector(".dbx-btn"); if (b) b.setAttribute("aria-expanded", "false"); }); }
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-dbxm]");
  if (b) { var m = b.parentNode.querySelector(".dbx-menu"), apri = m.hidden; chiudiDbx(); if (apri) { m.hidden = false; b.setAttribute("aria-expanded", "true"); } e.stopPropagation(); return; }
  if (!e.target.closest(".dbx-menu")) chiudiDbx(); else if (e.target.closest("[data-dbx]")) setTimeout(chiudiDbx, 0);
}, true);
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.querySelector(".dbx-menu:not([hidden])")) { chiudiDbx(); e.stopPropagation(); e.preventDefault(); } }, true);
function aggDbx() { var b = $("#azDbx"); if (!b || !PN.deal) return; var t = document.createElement("div"); t.innerHTML = dealBox(PN.deal); if (t.firstChild) b.replaceWith(t.firstChild); }
document.addEventListener("crm-stato", aggDbx);
function standbyDeal(id) {   // standby dell'intero deal dal modifica-task: sempre con motivo, che resta come «Revisione» (anche per toglierlo)
  var d = deal(id); if (!d) return; var vecchio = API.standby(id), on = vecchio !== null;
  API.motivo({ intro: "«" + d.titolo + "»", ok: on ? "Confermo: togli lo standby" : "Confermo: metti in standby",
    html: '<div class="av-r prospect"><strong>' + (on ? "Stai togliendo il deal dallo standby." : "Stai mettendo l'intero deal in standby.") + "</strong><p>" + (on ? "Il deal torna attivo. Il motivo dello standby non resta nella scheda, ma lo ritrovi nello storico." : "Il deal resta fermo finché non lo riattivi e non compare tra quelli senza follow-up. Scrivi perché e fino a quando.") + " Non è la norma: serve una spiegazione che resti nello storico.</p></div>" },
    function (m) { var s = istantanea(), undo = API.impostaStandby(id, on ? null : m);
      creaForz(id, { k: on ? "standby_tolto" : "standby", titolo: on ? "Standby tolto" : "Deal in standby", da: on ? "«Standby»" : "«Attivo»", a: on ? "«Attivo»" : "«Standby»", motivo: m + (on && vecchio && vecchio !== "—" ? "\nMotivo dello standby: " + vecchio : "") });
      ridisegnaTutto(); aggDbx(); titolo();
      toast(on ? "Standby tolto" : "Deal in standby", function () { ripristina(s); if (undo) undo(); aggDbx(); titolo(); }); }, function () {});
}
/* standby impostato dall'interruttore della scheda deal: lascia la stessa traccia «Revisione» del «Gestisci deal».
   on = true: mette (o aggiorna, mentre si scrive) la nota «Deal in standby» col motivo; on = false: se c'è una nota di standby ancora aperta, scrive «Standby tolto».
   pieno: ridisegna anche la scheda (no mentre si sta scrivendo il motivo: si perderebbe il cursore). */
function standbyScheda(id, on, motivo, pieno) {
  if (!deal(id)) return;
  var fz = perDeal(id).filter(function (a) { return a.tipo === "forz" && a.fz && (a.fz.k === "standby" || a.fz.k === "standby_tolto"); }), u = fz.length ? fz[fz.length - 1] : null, ap = u && u.fz.k === "standby" ? u : null;
  if (on) { var m = String(motivo || "").trim(); if (!m) return; if (ap) { if (ap.testo === m) return; mod(ap, { testo: m }); } else creaForz(id, { k: "standby", titolo: "Deal in standby", da: "«Attivo»", a: "«Standby»", motivo: m }); }
  else if (ap) creaForz(id, { k: "standby_tolto", titolo: "Standby tolto", da: "«Standby»", a: "«Attivo»", motivo: "Motivo dello standby: " + ap.testo });
  else return;
  if (pieno) ridisegnaTutto(); else { if (az2On) disegna2(); if (pdlg.open) rendiR(); }
}
function apriFailRic(a) {   // Fail su una ricevuta: il deal va in fail con il motivo (precompilato dal testo ricevuto); la ricevuta resta come causa
  var d = deal(a.deal); if (!d) return; var sd = API.statiDeal(a.deal), fs = sd ? sd.stati.filter(function (x) { return x.t === "perso"; })[0] : null; RS = { id: a.id, kind: "failric" };
  $("#rsT").textContent = "Fail sulla ricevuta";
  rsF.innerHTML = '<label>Deal<input type="text" disabled value="' + esc(d.titolo) + '"></label><label>Ricevuta<input type="text" disabled value="' + esc(etichetta(a) + " del " + fmt(a.quando)) + '"></label>' +
    '<label>Motivo del fail<textarea name="testo" rows="5" maxlength="300" required placeholder="Perché la trattativa finisce">' + esc(a.testo || "") + "</textarea></label>" +
    '<p class="hint"><span class="st-i fail">\u26D4</span> Il deal passa a «' + esc(fs ? fs.n : "Fail") + "» e la trattativa finisce. La ricevuta resta nello storico come causa.</p>" +
    '<p class="sosp-err" id="rsErr" role="alert" hidden></p><div class="buttons"><span class="spacer"></span><button type="button" id="rsAnn">Annulla</button><button type="submit" class="primary">Registra il fail</button></div>';
  rsD.style.left = rsD.style.top = ""; rsD.classList.add("center"); openDialog(rsD); rsF.elements.testo.focus();
}
function agisci(act, id) {
  var a = azione(id); if (!a) return; if (roA(a.deal)) { toast(MSG_ROA); ridisegnaTutto(); return; }
  if ((act === "fatta" || act === "ripristina" || act === "modifica") && mailAltrui(a)) { toast(msgMail(a)); ridisegnaTutto(); return; }
  if (act === "fatta") confermaFatta(a, function (og) { opera("Azione segnata come COMPLETATA", function () { segnaFatta(a, og); }); chiediSeguito(a); }, ridisegnaTutto, true);
  else if (act === "followup") { if (inAp(a)) apriPannello(a.deal, { tipo: comm(T[a.tipo]) ? a.tipo : "email", dir: "out", chiudi: a.id, suff: "Rispondi" }); }
  else if (act === "infail") { if (inAp(a)) apriFailRic(a); }
  else if (act === "ripristina") opera("Azione di nuovo DA FARE", function () { mod(a, { esec: "pianificata", eseguita: "" }); });
  else if (act === "risposta" || act === "fail") { if (esitoDi(a) !== "risposta" && esitoDi(a) !== "fail") apriRisposta(a, act); }
  else if (act === "modifica") apriForm({ id: id });
  else if (act === "scollega") scollega(a);
}

/* ---- menu del tasto destro sulle azioni (29/11): tessere di Agenda, Settimana e Mese, righe «Ultime azioni» della scheda deal.
   Voci sempre presenti, spente con il motivo a destra quando non si possono usare. Non nella «Lista azioni associate» del pannello. */
function percheDeal(id) { var d = deal(id); if (!d) return "Senza deal"; if (chiuso(d)) return "Deal chiuso"; if (!d.pl || !d.pl.length || d.pl[0] === "Non assegnati") return "Deal non assegnato"; if (API.sospeso && API.sospeso(id)) return "Deal in standby"; return ""; }
function spostaData(a, g) { if (mailAltrui(a)) { toast(msgMail(a)); return; } var ora = a.quando && a.quando.slice(11, 16) && a.quando.slice(11, 16) !== "00:00" ? a.quando.slice(11, 16) : "09:00";
  opera("Azione spostata al " + it(g), function () { mod(a, { quando: g + " " + ora, riprog: (a.riprog || 0) + 1, datAuto: false }); }); }
function eliminaAzione(a, dopo) {   // elimina con motivo obbligatorio (dal menu e dal pannello): le azioni che gestiva tornano non gestite e resta una Revisione «Azione eliminata»
  if (!a || a.tipo === "forz") return; if (mailAltrui(a)) { toast(msgMail(a)); return; } var d = deal(a.deal), g = lega(a).length;
  API.motivo({ intro: "«" + etichetta(a) + "» del " + fmt(a.quando) + (d ? " · " + d.titolo : ""), ok: "Sì, elimina l'azione",
    html: '<div class="av-r fail"><strong>Stai eliminando un\'azione.</strong><p>Sparisce dallo storico e da tutte le viste' + (g ? "; " + (g === 1 ? "l'azione che gestiva torna" : "le " + g + " azioni che gestiva tornano") + " non gestita" + (g === 1 ? "" : "e") : "") + '. Scrivi perché: il motivo resta nello storico del deal. Subito dopo puoi annullare dal messaggio in basso.</p></div>' },
    function (m) { var s = istantanea(), der = derivati(a).map(function (x) { return x.id; });
      derivati(a).forEach(function (x) { mod(x, { ann: true }); }); mod(a, { ann: true }); riapriDa(a);
      var cid = window.CRM_UT ? CRM_UT.cestina({ tipo: "azione", rif: a.id, der: der, deal: a.deal, t: etichetta(a) + " del " + fmt(a.quando) + (d ? " · " + d.titolo : ""), m: m, resp: d ? d.resp : "", collab: d ? d.collab || [] : [], na: d ? CRM_UT.nonAssegnato(d) : false, cd: d ? d.creato_da || "" : "" }) : "";   // 29/11: nel cestino
      if (a.deal) creaForz(a.deal, { k: "azione_eliminata", titolo: "Azione eliminata", mod: etichetta(a) + " del " + fmt(a.quando) + (a.esec === "fatta" ? " (COMPLETATA)" : " (DA FARE)"), motivo: m + (a.testo ? "\nTesto dell'azione: " + a.testo.slice(0, 300) : "") });
      if (dopo) dopo(); ridisegnaTutto(); toast("Azione eliminata", function () { ripristina(s); if (cid) CRM_UT.annullaCest(cid); }); }, function () {});
}
function menuCollega(e, a) {   // 21/12 (Paolo): menu del pulsante «Collega»: Risposta (in entrata) · Follow-up (in uscita), con le icone
  if (!a) return; if (roA(a.deal)) { toast(MSG_ROA); return; }
  var t = T[a.tipo] || T.nota, es = esitoDi(a), fermo = es === "risposta" || es === "fail";
  openMenu(e, "Collega", [
    fermo ? { icon: t.ic + "_in", label: "Risposta", hint: "Esito già registrato", disabled: true } : { icon: t.ic + "_in", label: "Risposta", run: function () { agisci("risposta", a.id); } },
    manca(a) ? { icon: t.ic + "_out", label: "Follow-up", run: function () { chiediSeguito(a); } } : { icon: t.ic + "_out", label: "Follow-up", hint: gestita(a) ? "Già gestita" : "Non serve", disabled: true }]);
}
function menuAzione(e, a) {
  var f = fase(a), sis = a.tipo === "forz", ric = a.dir === "in", fatta = f === "fatta", t = T[a.tipo] || T.nota, d = deal(a.deal), pd = percheDeal(a.deal);
  var off = function (o, h) { o.disabled = true; o.hint = h; return o; };
  var v = [{ icon: "eye", label: "Apri azione", run: function () { apriPannello(a.deal, { id: a.id }); } }];
  if (roA(a.deal)) { v.push("-", off({ icon: "edit", label: "Lo vedi soltanto" }, "la modifica il responsabile")); openMenu(e, etichetta(a), v); return; }
  var mA = mailAltrui(a), hM = mA ? "Mail di " + chiMail(a) : "";
  v.push(sis ? off({ icon: "edit", label: "Modifica" }, "Non modificabile") : mA ? off({ icon: "edit", label: "Modifica" }, hM) : { icon: "edit", label: "Modifica", run: function () { apriPannello(a.deal, { id: a.id, modifica: true }); } });
  v.push("-");
  // Stato › DA FARE · COMPLETATA (come l'interruttore)
  var stato = sis ? off({ icon: "check", label: "Stato" }, "Non modificabile") : ric ? off({ icon: "check", label: "Stato" }, "Ricevuta: sempre completata") : mA ? off({ icon: "check", label: "Stato" }, hM) : { icon: "check", label: "Stato", sub: [
    fatta ? { label: "DA FARE", run: function () { agisci("ripristina", a.id); } } : { label: "DA FARE", hint: "Attuale", disabled: true },
    fatta ? { label: "COMPLETATA", hint: "Attuale", disabled: true } : { label: "COMPLETATA", hint: servSeguito(a) ? "Chiede il follow-up" : "", run: function () { agisci("fatta", a.id); } }] };
  v.push(stato);
  // Gestisci › esito (uscite completate) o Lascia in sospeso · Follow-up · Fail (ricevute)
  var ges;
  if (sis) ges = off({ icon: "swap", label: "Gestisci" }, "Non modificabile");
  else if (ric) { var ap = inAp(a), cd = chiusaDi(a);
    ges = !ap ? off({ icon: "swap", label: "Gestisci" }, cd ? "Già gestita" : pd || "Già gestita") : { icon: "swap", label: "Gestisci", sub: [
      { label: "Lascia in sospeso", hint: "Attuale", disabled: true },
      { label: "Follow-up", run: function () { agisci("followup", a.id); } },
      { label: "⛔ Fail", danger: true, run: function () { agisci("infail", a.id); } }] }; }
  else if (!comm(t)) ges = off({ icon: "swap", label: "Gestisci" }, "Senza esito");
  else if (!fatta) ges = off({ icon: "swap", label: "Gestisci" }, "Prima segnala COMPLETATA");
  else if (d && chiuso(d)) ges = off({ icon: "swap", label: "Gestisci" }, "Deal chiuso");
  else { var es = esitoDi(a), fermo2 = es === "risposta" || es === "fail";
    ges = { icon: "swap", label: "Gestisci", sub: [
      { label: "In attesa", hint: es === "attesa" ? "Attuale" : "", disabled: true },
      fermo2 ? { label: "Registra risposta", hint: es === "risposta" ? "Attuale" : "Esito già registrato", disabled: true } : { label: "Registra risposta", run: function () { agisci("risposta", a.id); } },
      fermo2 ? { label: "⛔ Fail", hint: es === "fail" ? "Attuale" : "Esito già registrato", disabled: true } : { label: "⛔ Fail", danger: true, run: function () { agisci("fail", a.id); } }] }; }
  v.push(ges);
  // Crea follow-up (uscite) / Rispondi (ricevute): sempre presente, spenta quando non serve
  if (ric) v.push(inAp(a) ? { icon: "bolt", label: "Rispondi", run: function () { agisci("followup", a.id); } } : off({ icon: "bolt", label: "Rispondi" }, chiusaDi(a) ? "Già gestita" : pd || "Già gestita"));
  else v.push(manca(a) ? { icon: "bolt", label: "Crea follow-up", run: function () { chiediSeguito(a); } } : off({ icon: "bolt", label: "Crea follow-up" }, sis ? "Non modificabile" : !fatta ? "Prima segnala COMPLETATA" : gestita(a) ? "Già gestita" : pd || "Non serve"));
  // Sposta data › solo per le azioni DA FARE
  var g0 = a.quando ? a.quando.slice(0, 10) : "", dd = function (lab, g) { return g === g0 ? { label: lab, hint: "Attuale", disabled: true } : { label: lab, hint: it(g), run: function () { spostaData(a, g); } }; };
  v.push(sis ? off({ icon: "calendar", label: "Sposta data" }, "Non modificabile") : ric ? off({ icon: "calendar", label: "Sposta data" }, "Ricevuta: non si sposta") : mA ? off({ icon: "calendar", label: "Sposta data" }, hM) : fatta ? off({ icon: "calendar", label: "Sposta data" }, "Completata: cambia la data da Modifica") :
    { icon: "calendar", label: "Sposta data", sub: [dd("Oggi", oggi()), dd("Domani", plus(oggi(), 1)), dd("Fra una settimana", plus(oggi(), 7)), { label: "Scegli data…", run: function () { apriPannello(a.deal, { id: a.id, rimanda: true }); } }] });
  v.push("-", d ? { icon: "open", label: "Apri deal", run: function () { API.schedaDeal(a.deal); } } : off({ icon: "open", label: "Apri deal" }, "Senza deal"));
  v.push("-", sis ? off({ icon: "trash", label: "Elimina azione…", danger: true }, "Revisione") : mA ? off({ icon: "trash", label: "Elimina azione…", danger: true }, hM) : { icon: "trash", label: "Elimina azione…", danger: true, run: function () { eliminaAzione(a); } });
  openMenu(e, { text: etichetta(a) + (d ? " · " + d.titolo : ""), tag: sis ? "" : fatta ? "COMPLETATA" : "DA FARE" }, v);   // in alto a destra lo stato dell'azione, senza colori (29/11)
}
document.addEventListener("contextmenu", function (e) {
  if (!e.target.closest || e.target.closest("#azP, .ctx")) return;   // nella «Lista azioni associate» del pannello niente menu
  var el = e.target.closest("[data-azr], [data-azid], [data-az-open]");
  if (el) { var id = el.dataset.azr || el.dataset.azid || el.dataset.azOpen; if (!id) return; var a = azione(id); if (a) { menuAzione(e, a); return; } }
  if (!az2On || !e.target.closest("#vAz2") || e.target.closest("button, input, select, textarea")) return;
  var c = e.target.closest(".wk-c[data-hh]"), gd = e.target.closest(".giorno[data-g], .az2-day[data-g]"), g, q;
  if (c) { g = c.dataset.g; q = g + " " + ("0" + c.dataset.hh).slice(-2) + ":00"; }
  else if (gd && gd.dataset.g && gd.dataset.g !== "~") { g = gd.dataset.g; q = g === oggi() ? adesso() : g + " 09:00"; }
  else return;
  var vg = [{ icon: "plus", label: "Nuova azione", hint: it(g) + (c ? " alle " + q.slice(11, 16) : ""), run: function () { apriPannello("", { quando: q }); } }];
  if (window.CRM_OUTLOOK && CRM_OUTLOOK.puoScrivere && CRM_OUTLOOK.puoScrivere()) vg.push({ icon: "calendar", label: "Nuovo evento Outlook", hint: "non è un'azione", run: function () { CRM_OUTLOOK.nuovoEvento({ quando: q }); } });   // 7/12
  openMenu(e, "Questo giorno", vg);
});

/* ---- una riga/tessera */
function bdg(cls, t, alt) { return '<span class="az-b hv ' + cls + '" data-alt="' + alt + '"><span class="b1">' + t + '</span><span class="b2" aria-hidden="true">' + alt + "</span></span>"; }   // badge «in debito»: al passaggio del mouse si inverte e propone l'azione opposta (per ora senza effetto al clic)
function badge(a, conSw, plain) {   // conSw: la riga ha l'interruttore DA FARE / COMPLETATA, che già dice lo stato: niente badge «COMPLETATA»
  if (a.tipo === "forz") return '<span class="az-b sis" title="Cambio di stato forzato fuori dal flusso normale: motivo e data registrati">Revisione</span>';
  var f = fase(a), t = T[a.tipo] || T.nota, h = "";
  var B = function (c, t, alt) { return plain ? '<span class="az-b ' + c + '">' + t + "</span>" : bdg(c, t, alt); };   // plain: nel pannello della singola azione il badge è solo un'etichetta, senza hover
  if (mailProg(a)) h += '<span class="az-b prog mprog" title="Outlook la manda da solo a quest\u2019ora; poi l\u2019azione diventa COMPLETATA">PROGRAMMATA ' + esc(it(a.posta.prog.slice(0, 10))) + " " + esc(a.posta.prog.slice(11, 16)) + "</span>";
  else if (ferma(a)) h += B("conf ferma", "Azione ferma", inAp(a) ? "Rispondi" : manca(a) ? "Crea follow-up" : "Gestisci");   // vince sull'etichetta di partenza
  else if (inAp(a)) h += B("rip", "Attende risposta", "Rispondi"); else if (f === "da_confermare") h += B("conf", "In ritardo", "Gestisci"); else if (f === "pianificata") h += '<span class="az-b prog">' + (a.quando && a.quando.slice(0, 10) === oggi() ? "DA FARE oggi" : "Programmata") + '</span>';
  else if (f === "fatta" && a.dir === "in") h += chiusaDi(a) === "followup" ? '<span class="az-b ok">\u2714 Follow-up</span>' : chiusaDi(a) === "fail" ? '<span class="az-b es fail">\u26D4 Fail</span>' : '<span class="az-b ok">Ricevuta</span>';
  else if (f === "fatta" && manca(a)) h += B("sf", "Manca follow-up", "Crea follow-up");
  else if (f === "fatta" && !conSw) h += '<span class="az-b ok">COMPLETATA</span>';
  if (a.datAuto) h += '<span class="az-b dtauto" title="Nessuna data indicata: usata la data di creazione del deal">DATA PRESUNTA</span>';
  var es0 = esitoDi(a); if (es0 && es0 !== "attesa" && f === "fatta") h += '<span class="az-b es ' + es0 + '">' + (es0 === "attesa" ? "In attesa" : es0 === "fail" ? "\u26D4 Fail" : "Risposta") + "</span>";
  return h;
}
function partiB(a) {   // pezzi dei comandi di un'azione: st = interruttore DA FARE / COMPLETATA (o selettore della ricevuta) · es = esito · ed = matita
  var r = { st: "", es: "", ed: "" }; if (a.tipo === "forz") return r;   // le forzature sono automatiche: niente interruttori né modifica
  var mA = mailAltrui(a), hM = mA ? "Mail di " + chiMail(a) + ": la modifica solo chi l\u2019ha mandata" : "";   // 21/12: interruttore spento, niente matita
  var f = fase(a), t = T[a.tipo] || T.nota, b = function (act, lab, cls) { return '<button type="button" class="small ' + (cls || "") + '" data-az-act="' + act + '" data-az-id="' + esc(a.id) + '">' + lab + "</button>"; };
  var sw = function (act, lab, on) { return '<button type="button" class="az-swb" role="switch" aria-checked="' + (on ? "true" : "false") + '" data-az-act="' + act + '" data-az-id="' + esc(a.id) + '"' + (mA ? ' disabled title="' + esc(hM) + '"' : "") + ">" + (lab === "COMPLETATA" ? '<span class="az-swo">DA FARE</span>' : "") + '<i></i><span class="az-swo">' + lab + "</span></button>"; };
  if (a.dir === "in") {   // ricevuta: Lascia in sospeso (di partenza) · Follow-up · Fail
    var ap = inAp(a), cd = chiusaDi(a);
    r.st = '<span class="az-es3" role="group" aria-label="Cosa fare con la ricevuta">' + [["inattesa", "Lascia in sospeso", ap, ""], ["followup", "Rispondi", cd === "followup", ""], ["infail", "\u26D4 Fail", cd === "fail", "f"]].map(function (x) { return '<button type="button" class="' + x[3] + (x[2] ? " on" : "") + '" data-az-act="' + x[0] + '" data-az-id="' + esc(a.id) + '" aria-pressed="' + x[2] + '"' + (!ap || x[0] === "inattesa" ? " disabled" : "") + ">" + x[1] + "</button>"; }).join("") + "</span>";
  }
  else if (f === "pianificata" || f === "da_confermare") r.st = sw("fatta", "COMPLETATA", false);
  else if (f === "fatta") {
    r.st = sw("ripristina", "COMPLETATA", true);
    if (comm(t) && a.dir === "out") { var es1 = esitoDi(a), fermo1 = es1 === "risposta" || es1 === "fail";   // 21/12 (Paolo): «Collega» (Risposta · Follow-up) e «Fail»; niente più «In attesa»
      r.es = '<span class="az-es3" role="group" aria-label="Esito">' +
        '<button type="button" class="az-col' + (es1 === "risposta" ? " on" : "") + '" data-az-act="collega" data-az-id="' + esc(a.id) + '" aria-haspopup="menu"' + (fermo1 ? " disabled" : "") + ">" + (es1 === "risposta" ? "Risposta" : "Collega \u25BE") + "</button>" +
        '<button type="button" class="f' + (es1 === "fail" ? " on" : "") + '" data-az-act="fail" data-az-id="' + esc(a.id) + '" aria-pressed="' + (es1 === "fail") + '"' + (fermo1 ? " disabled" : "") + ">\u26D4 Fail</button></span>"; }
  }
  if (mailLetta(a) && !mA) r.es += '<button type="button" class="small icon ghost az-link" data-az-act="scollega" data-az-id="' + esc(a.id) + '" title="Mail collegata da Outlook: scollegala dal deal (torna in «Posta da collegare»)" aria-label="Scollega la mail dal deal">' + icon("link", "ic sm") + "</button>";   // 21/12: catena
  r.ed = mA ? "" : b("modifica", icon("edit", "ic sm"), "icon ghost").replace('class="small icon ghost"', 'class="small icon ghost" title="Modifica" aria-label="Modifica"');
  return r;
}
function bottoni(a) { var r = partiB(a); return r.st + r.es + r.ed; }
try { localStorage.removeItem("crm_azp_lay"); } catch (e) {}   // la disposizione «classica» del pannello non esiste più: via anche la preferenza salvata
var VMB = function () { return '<span class="az-vm" role="group" aria-label="Visualizza o modifica"><button type="button" data-vm="v" title="Visualizza" aria-label="Visualizza">' + icon("eye", "ic") + '</button><button type="button" data-vm="m" title="Modifica" aria-label="Modifica">' + icon("edit", "ic") + "</button></span>"; };
function nomiAn(t, ks) { return window.CRM_ANAG && CRM_ANAG.nomi ? CRM_ANAG.nomi(t, ks) : esc((ks || []).join(", ")); }   // 1/12: con la matita per modificarli (anag.js)
/* 4/12 (Paolo): la descrizione lunga non deve allargare il riquadro fisso in cima al pannello: parte chiusa su 4 righe, «Mostra tutto» la apre */
function descH(t) {
  t = t || ""; var lunga = t.length > 260 || (t.match(/\n/g) || []).length >= 4;
  if (!lunga) return '<div class="azt-c w"><span>Descrizione</span><b>' + esc(t || "—") + "</b></div>";
  return '<div class="azt-c w azt-lunga"><span>Descrizione</span><b class="azt-desc">' + esc(t) + '</b><button type="button" class="azt-piu" data-azt-piu aria-expanded="false">Mostra tutto</button></div>';
}
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-azt-piu]"); if (!b) return; e.stopPropagation();
  var w = b.closest(".azt-lunga"), ap = !w.classList.contains("aperta"); w.classList.toggle("aperta", ap); b.textContent = ap ? "Mostra meno" : "Mostra tutto"; b.setAttribute("aria-expanded", String(ap));
});
function tileCorr(a) {   // azione attuale, in orizzontale: interruttore a sinistra FUORI dal riquadro, dettagli dentro, occhio/matita per passare tra vista e modifica
  var p = partiB(a), d = deal(a.deal), dirL = a.dir === "out" ? "\u2191 uscita" : a.dir === "in" ? "\u2193 entrata" : "", cts = contatti(a), ctd = d ? d.ct.filter(function (c) { return cts.indexOf(c) < 0; }) : [];
  var c = function (k, v, w) { return v ? '<div class="azt-c' + (w ? " w" : "") + '"><span>' + k + "</span><b>" + v + "</b></div>" : ""; };
  var seg = p.st; var f = fase(a);
  if (a.dir !== "in" && a.tipo !== "forz" && (f === "pianificata" || f === "da_confermare" || f === "fatta")) { var bt = function (lab, on, act) { return '<button type="button" class="' + (on ? "on" : "") + '"' + (on ? ' aria-pressed="true"' : ' aria-pressed="false" data-az-act="' + act + '" data-az-id="' + esc(a.id) + '"') + (mailAltrui(a) ? ' disabled title="' + esc("Mail di " + chiMail(a)) + '"' : "") + ">" + lab + "</button>"; }; seg = '<div class="azt-seg" role="group" aria-label="Stato">' + bt("DA FARE", f !== "fatta", "ripristina") + bt("COMPLETATA", f === "fatta", "fatta") + "</div>"; }
  var us = API.utenti().map(function (x) { return x.nome; }), asg = a.assegnata || (d ? d.resp : "");
  var asCell = '<div class="azt-c azt-as"><span>Assegnata a</span><b class="azt-v">' + esc(a.assegnata || "") + '</b><select class="azt-e" data-azas aria-label="Assegnata a">' + opts(us, asg, "\u2014 nessuno \u2014") + "</select></div>";
  return '<div class="azp-up"><div class="azt-top1"><div class="azt-sw">' + seg + "</div>" + (a.tipo === "forz" ? "" : dealBox(a.deal) + '<span class="az-vmw">' + (mailAltrui(a) ? VMB().replace('data-vm="m" title="Modifica"', 'data-vm="m" disabled title="' + esc(msgMail(a)) + '"') : VMB()) + '<button type="button" class="az-sv" id="azSalva2" title="Salva (Invio)" aria-label="Salva"' + (PN.vista ? " disabled" : "") + ">" + icon("save", "ic") + "</button></span>") + '</div><div class="az-r azt ' + fase(a) + '" data-azr="' + esc(a.id) + '"><div class="azt-h"><span class="az-ic">' + icoA(a) + '</span><b class="az-n">' + esc(etichetta(a)) + "</b>" + (dirL ? '<span class="az-dir">' + dirL + "</span>" : "") + badge(a, true, true) + '<span class="grow"></span><span class="az-q' + (ritardo(a) ? " ritardo" : "") + '">' + esc(fmt(a.quando)) + "</span></div>" +
    descH(a.testo) +
    '<div class="azt-g">' + c("Oggetto", esc(a.oggetto || "")) + c("Modalit\u00e0", esc(a.mod || "")) + c("Contatti", nomiAn("ct", cts) || "\u2014") + c("Altri contatti del deal", nomiAn("ct", ctd)) + c("Azienda", nomiAn("az", a.az && a.az.length ? a.az : d ? d.az : [])) + asCell + c("Esito", p.es) +
    (a.retro ? c("Registrazione", "Inserita retroattivamente il " + esc(fmt(a.retroIl)), 1) : compTardi(a) ? c("Registrazione", "Segnata COMPLETATA il " + esc(fmt(a.eseguita)), 1) : "") + "</div></div></div>";
}
function riponiForm() { var l = $("#azPL"), g = document.querySelector("#azP .azp-g"); if (l && g && l.parentNode !== g) g.insertBefore(l, g.firstChild); }
function posizionaForm() {   // nella disposizione nuova, con un'azione aperta, il form va sotto il riquadro (visibile solo in modifica)
  var B = PN.a ? PN.a.tipo !== "forz" : true, slot = $("#azPE"); $("#azP").classList.toggle("azp-b", !!(B && slot)); $("#azP").classList.toggle("azp-new", !PN.a);   // disposizione orizzontale anche per la nuova azione: modulo a tutta larghezza in cima, storico a scomparsa sotto
  if (B && slot) { var l = $("#azPL"); if (l.parentNode !== slot) slot.appendChild(l); slot.hidden = !!PN.vista; } else riponiForm();
  applicaVista();
}
function riga(a, intest) {
  var t = T[a.tipo] || T.nota, f = fase(a), d = deal(a.deal), dir = a.dir === "out" ? "↑ uscita" : a.dir === "in" ? "↓ entrata" : "", cts = contatti(a).join(", ");
  var sub = [t.g === "Note" || t.g === "Incontri" || t.g === "Altri canali" ? "" : t.g, cts, a.assegnata ? "→ " + a.assegnata : ""].filter(Boolean).join(" · ");
  var h = '<div class="az-r ' + f + (a.deriv ? " deriv" : "") + (a.tipo === "forz" ? " sis" : "") + (!intest && PN.a && PN.a.id === a.id && pdlg.open ? " sel" : "") + '" data-azr="' + esc(a.id) + '"' + (intest && az2On && AZ2.vista === "ag" && !a.virt ? ' draggable="true"' : "") + (d && intest ? ' data-deal="' + esc(d.id) + '"' : "") + ">";
  var agT = intest && d && az2On && AZ2.vista === "ag";   // Agenda: titolo = icona · prospect · pipeline · azione
  if (agT) h += '<div class="az-int az-int2"><span class="az-ic">' + icoA(a) + '</span><b class="az-dl">' + esc(d.titolo) + '</b><span class="az-sub"><span class="tag pip">' + esc(pipDi(d)) + '</span><b class="az-n">' + esc(etichetta(a)) + "</b></span></div>";
  else if (intest && d) { var p = pipDi(d); h += '<div class="az-int"><span class="tag pip">' + esc(p) + '</span><span class="tag">' + esc(API.stato(d, p) || "—") + '</span><b class="az-dl">' + esc(d.titolo) + "</b></div>"; }
  else if (intest) h += '<div class="az-int"><b class="az-dl">Senza deal</b></div>';
  h += '<div class="az-top">' + (agT ? "" : '<span class="az-ic">' + icoA(a) + '</span><b class="az-n">' + esc(etichetta(a)) + "</b>") + (dir ? '<span class="az-dir">' + dir + "</span>" : "") +
    '<span class="az-q' + (ritardo(a) ? " ritardo" : "") + '">' + esc(fmt(a.quando)) + "</span></div>";
  if (a.oggetto) h += '<div class="az-ogg">' + esc(a.oggetto) + "</div>";
  if (a.mod) h += '<div class="hint">' + esc(a.mod) + "</div>";
  if (a.testo) h += '<div class="az-x">' + esc(a.testo) + "</div>";
  if (a.retro) h += '<div class="az-retro">Inserita retroattivamente il ' + esc(fmt(a.retroIl)) + "</div>"; else if (compTardi(a)) h += '<div class="az-retro">Segnata COMPLETATA il ' + esc(fmt(a.eseguita)) + "</div>";
  if (sub) h += '<div class="az-s">' + esc(sub) + "</div>";
  return h + '<div class="az-bd">' + badge(a, true, !intest) + '<span class="grow"></span>' + (intest && az2On && AZ2.vista === "ag" ? "" : intest ? bottoni(a) : (function (r) { return r.st + r.es; })(partiB(a))) + "</div></div>";   // nello storico del pannello azione niente matita: si modifica aprendo la tessera
}
function pipDi(d) { return AZ2.pip && d.pl.indexOf(AZ2.pip) >= 0 ? AZ2.pip : d.pl[0] || "—"; }

/* ---- anteprima nella scheda del deal: poche azioni + pulsante grande verso il pannello «Azioni e task» */
function ordAsc(x, y) { return (x.quando || "9999") < (y.quando || "9999") ? -1 : 1; }
function ordDesc(x, y) { return (x.quando || "0000") < (y.quando || "0000") ? 1 : -1; }
function mini(a) {
  var t = T[a.tipo] || T.nota, f = fase(a);
  return '<div class="az-m ' + f + (a.tipo === "forz" ? " sis" : "") + '" data-az-open="' + esc(a.id) + '" title="Apri questa azione"><span class="az-ic">' + icoA(a) + '</span><span class="az-mn">' + esc(etichetta(a)) + (a.testo ? " · " + esc(a.testo.slice(0, 80)) : "") + '</span><span class="az-q' + (f === "da_confermare" ? " ritardo" : "") + '">' + esc(fmt(a.quando)) + "</span>" + (a.tipo === "forz" ? "" : '<div class="az-mb">' + badge(a, true, false) + '<span class="grow"></span>' + bottoni(a) + "</div>") + "</div>";   // nella scheda del deal badge e comandi sono attivi; clic sulla riga = apre quella azione
}
function blocco(id) {
  var l = perDeal(id).filter(function (a) { return !a.ann; }), fare = l.filter(function (a) { var f = fase(a); return f === "pianificata" || f === "da_confermare"; }).sort(ordAsc),
    sto = l.filter(function (a) { var f = fase(a); return f === "fatta"; }).sort(ordDesc), conf = fare.filter(ritardo).length;
  var vis = fare.slice(0, 2); vis = vis.concat(sto.slice(0, 4 - vis.length)); vis.sort(ordDesc);   // dalla più recente alla meno recente
  var ed = etichettaDeal(id), banner = ed && (ed.k === "scad" || ed.k === "fermo") ? '<div class="az-fermo" role="status"><b>' + esc(ed.t) + '</b><span>' + esc(ed.tip) + '. Prosegui il lavoro o fissa il prossimo passo.</span><button type="button" class="small primary" data-az-panel="' + esc(id) + '">Fissa un\'azione</button></div>'
    : ed && ed.k === "chk" ? '<div class="az-fermo az-chk" role="status"><b>' + icon("calendar", "ic") + 'Check date</b><span>La scadenza del deal (' + esc(it(ed.g)) + ") è passata, ma c'è un'azione in agenda il " + esc(fmt(ed.ag)) + ": il lavoro prosegue oltre la data prevista. Probabilmente la scadenza va aggiornata.</span>" + (roA(id) ? "" : '<button type="button" class="small" data-sch-scad="1">Sposta la scadenza</button>') + "</div>" : "";   // 3/12: CHECK DATE
  return banner + '<div class="az-head"><h2>Ultime azioni</h2><button type="button" class="az-big" data-az-panel="' + esc(id) + '" title="' + l.length + " azioni" + (fare.length ? " · " + fare.length + " DA FARE" : "") + (conf ? " · " + conf + " in ritardo" : "") + '">' + icon("bolt", "ic") + "Aggiungi/Gestisci azioni</button></div>" +
    '<div class="az-tl">' + (vis.map(mini).join("") || '<div class="hint">Nessuna azione registrata.</div>') + "</div>";
}

/* ---- pannello «Azioni e task» di un deal: a sinistra i comandi per aggiungere, a destra lo storico scorribile */
var pdlg = $("#azP"), PN = { deal: "", a: null, rimanda: false, retro: false, ann: false, tipo: "", aperto: false, dir: "out" };
try { localStorage.removeItem("crm_az_cf"); } catch (e) {}   // «Non mostrare più» per ora non esiste: l'avviso compare sempre
var cfD = $("#cfD"); makeDraggable(cfD); $("#cfX").innerHTML = icon("x"); cfD.tryClose = function () { cfD.close(); };
$("#cfB").addEventListener("click", function (e) { var c = CF; if (!c) return; if (e.target.id === "cfSi" || e.target.id === "cfOggi") { c.fatto = true; CF = null; cfD.close(); c.ok(e.target.id === "cfOggi" || !!e.target.dataset.cfOggi); } else if (e.target.id === "cfAnn") cfD.close(); });   // ok(oggi): «No, completata oggi» o azione futura
$("#cfX").addEventListener("click", function () { cfD.close(); });
cfD.addEventListener("close", function () { var c = CF; CF = null; if (c && !c.fatto && c.ko) c.ko(); });
$("#azPX").innerHTML = icon("x"); $("#azPX").addEventListener("click", function () { chiudiPannello(); }); makeDraggable(pdlg);
function opts(vals, sel, first) { return (first != null ? '<option value="">' + first + "</option>" : "") + vals.map(function (v) { var a = Array.isArray(v) ? v : [v, v]; return '<option value="' + esc(a[0]) + '"' + (a[0] === sel ? " selected" : "") + ">" + esc(a[1]) + "</option>"; }).join(""); }
function tipiOpt(sel) { var g = [], h = ""; TIPIU.forEach(function (t) { if (g.indexOf(t.g) < 0) g.push(t.g); });
  g.forEach(function (x) { h += '<optgroup label="' + x + '">' + TIPIU.filter(function (t) { return t.g === x; }).map(function (t) { return '<option value="' + t.k + '"' + (t.k === sel ? " selected" : "") + ">" + esc(t.n) + "</option>"; }).join("") + "</optgroup>"; }); return h; }
/* contatto dell'azione: 4 tasti — Ultimo (da storico), Contatti del deal, Contatti dell'azienda, + Nuovo */
function ctDeal(id) { var d = deal(id); return d ? d.ct.slice() : []; }
function ctAz(id) {
  var d = deal(id), r = []; if (!d) return r;
  API.deals().forEach(function (x) { if (x.id !== d.id && x.az.some(function (n) { return d.az.indexOf(n) >= 0; })) x.ct.forEach(function (c) { if (d.ct.indexOf(c) < 0 && r.indexOf(c) < 0) r.push(c); }); });
  return r;
}
function ctUltimo(id) {
  var n = adesso(), l = perDeal(id).filter(function (a) { return !a.ann && a.quando && a.quando <= n && a.ct && a.ct.length; }).sort(ordDesc);
  return l.length ? l[0].ct[0] : "";
}
function ctInit(r) {
  var u = ctUltimo(PN.deal), dl = ctDeal(PN.deal), az = ctAz(PN.deal), c = (r.ct || []).slice();
  PN.ctU = u;
  if (PN.a && c.length) { PN.cts = c; PN.ctm = c.every(function (x) { return dl.indexOf(x) >= 0 || az.indexOf(x) < 0; }) ? "deal" : "az"; PN.ctn = ""; }
  else if (PN.a) { PN.cts = []; PN.ctm = "deal"; PN.ctn = ""; }
  else if (PN.ctpre && PN.ctpre.length && PN.ctpre.some(function (x) { return dl.indexOf(x) >= 0 || az.indexOf(x) >= 0; })) {   // 7/12: contatti dell'evento Outlook (invitati che sono nel CRM)
    var inD = PN.ctpre.filter(function (x) { return dl.indexOf(x) >= 0; }); PN.ctn = ""; PN.ctm = inD.length ? "deal" : "az"; PN.cts = inD.length ? inD : PN.ctpre.filter(function (x) { return az.indexOf(x) >= 0; }); }
  else { PN.ctn = ""; if (u) { PN.ctm = "ult"; PN.cts = [u]; } else { PN.ctm = "deal"; PN.cts = dl.length ? [dl[0]] : []; } }
}
function ctRender() {
  var el = $("#azCtL"); if (!el) return; var m = PN.ctm, h = "";
  document.querySelectorAll("#azPL [data-ctm]").forEach(function (b) { b.classList.toggle("on", b.dataset.ctm === m); });
  if (!PN.deal) { el.innerHTML = '<span class="hint">Scegli prima il deal.</span>'; return; }
  var riga = function (c) { return '<label class="chk-r"><input type="checkbox" data-ctc value="' + esc(c) + '"' + (PN.cts.indexOf(c) >= 0 ? " checked" : "") + "><span>" + esc(c) + "</span></label>"; };
  if (m === "new") h = '<input type="text" data-f="ctn" placeholder="Nome e cognome del nuovo contatto" value="' + esc(PN.ctn || "") + '">';
  else {   // la scelta (PN.cts) è indipendente dalla lista che si sta consultando: cambia solo spuntando una casella; le liste sono complete e mostrano come spuntati i contatti già scelti
    var dl = ctDeal(PN.deal), az = ctAz(PN.deal), l = m === "ult" ? (PN.ctU ? [PN.ctU] : []) : m === "deal" ? dl.concat(PN.cts.filter(function (x) { return dl.indexOf(x) < 0 && az.indexOf(x) < 0 && x !== PN.ctU; }), PN.ctU && dl.indexOf(PN.ctU) < 0 && az.indexOf(PN.ctU) < 0 ? [PN.ctU] : []) : dl.concat(az);
    h = l.length ? l.map(riga).join("") : '<span class="hint">' + (m === "ult" ? "Nessun contatto nello storico di questo deal." : m === "deal" ? "Il deal non ha contatti." : "Nessun contatto per l\'azienda.") + "</span>"; }
  el.innerHTML = h;
}
function ctValori() { return PN.ctm === "new" ? ((PN.ctn || "").trim() ? [(PN.ctn || "").trim()] : []) : PN.cts.slice(); }
function apriPannello(dealId, o) {
  o = o || {};
  var ro0 = roA(o.id && azione(o.id) ? azione(o.id).deal : dealId);
  if (ro0) { if (!o.id && (o.tipo || o.chiudi)) { toast(MSG_ROA); return; } o = { id: o.id }; }   // a supporto: solo in visualizzazione
  var a = o.id ? azione(o.id) : null; if (a && a.tipo === "forz") { a = null; o = Object.assign({}, o); delete o.id; }   // una forzatura non si modifica
  if (a && mailAltrui(a) && (o.modifica || o.rimanda)) { toast(msgMail(a)); o = { id: o.id }; }   // 21/12: la mail di un collega si apre solo in visualizzazione
  PN = { sto: true, qpre: o.quando || "", aperto: !!(a || !dealId || o.tipo), dir: a && a.dir ? a.dir : o.dir || "out", chiudi: o.chiudi || "", precSel: {}, fisso: !!(dealId || a), deal: a ? a.deal : dealId || "", a: a, vista: !!a && !o.rimanda && !o.modifica, rimanda: !!o.rimanda, retro: false, ann: PN.ann, tipo: o.tipo || "", suff: o.suff || "", sto: !a && !!dealId,
    olEv: o.olEv || "", tpre: o.testo || "", espre: o.esec || "", ctpre: o.cts || [], evt: !!o.evento && !o.id, soloEvt: !!o.evento && !o.id };   // evt: modulo «evento semplice» aperto   // 7/12 (voce 72): da un evento Outlook («Salva come azione»)
  rendiL(); rendiR(); titolo();
  if (!pdlg.open) { pdlg.style.left = pdlg.style.top = ""; pdlg.classList.add("center"); openDialog(pdlg); }
  modAgg();
  var f = PN.evt ? $('#olF [name="titolo"]') : !PN.aperto ? $("#azAdd") : o.rimanda ? $('#azPL [data-f="quando"]') : PN.deal ? $('#azPL [data-f="tipo"]') : $("#azPL .dl-q"); if (f) f.focus();
}
/* 8/12 (Paolo): il deal si sceglie scrivendo in una barra di ricerca (non da un menu a tendina); ogni deal compare come «Titolo (Pipeline)».
   La usano il modulo dell'azione e quello dell'evento Outlook («Collega a Deal»). Il valore sta in un campo nascosto (attr), che manda «change». */
function etDeal(d) { return d.titolo + " (" + ((d.pl || []).join(", ") || "—") + ")"; }
function normS(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
function cercaDeal(attr, val) {
  var d = val ? deal(val) : null;
  return '<div class="dl-s"><input type="hidden" ' + attr + ' value="' + esc(val || "") + '">' + icon("search", "ic sm") +
    '<input type="search" class="dl-q" autocomplete="off" spellcheck="false" placeholder="Cerca il deal…" aria-label="Cerca il deal" role="combobox" aria-expanded="false" value="' + esc(d ? etDeal(d) : "") + '">' +
    '<div class="dl-l" role="listbox" hidden></div></div>';
}
function dlMostra(q) {
  var box = q.closest(".dl-s"), L = box.querySelector(".dl-l"), w = normS(q.value).split(/\s+/).filter(Boolean), h = box.querySelector("input[type=hidden]");
  if (h.value && deal(h.value) && q.value === etDeal(deal(h.value))) w = [];   // appena entrati nel campo: tutti
  var l = API.deals().filter(function (d) { var s = normS(etDeal(d)); return w.every(function (x) { return s.indexOf(x) >= 0; }); })
    .sort(function (x, y) { return x.titolo.toLowerCase() < y.titolo.toLowerCase() ? -1 : 1; }), n = l.length;
  L.innerHTML = n ? l.slice(0, 60).map(function (d, i) { return '<div class="dl-o' + (i ? "" : " on") + '" role="option" data-dlid="' + esc(d.id) + '">' + esc(d.titolo) + ' <span>(' + esc((d.pl || []).join(", ") || "—") + ")</span></div>"; }).join("") + (n > 60 ? '<div class="dl-n">altri ' + (n - 60) + ": scrivi di più</div>" : "") : '<div class="dl-n">Nessun deal trovato</div>';
  L.hidden = false; q.setAttribute("aria-expanded", "true");
}
function dlChiudi(box) { var L = box.querySelector(".dl-l"), q = box.querySelector(".dl-q"); if (L) L.hidden = true; if (q) q.setAttribute("aria-expanded", "false"); }
function dlScegli(box, id) {
  var h = box.querySelector("input[type=hidden]"), q = box.querySelector(".dl-q"), d = id ? deal(id) : null; if (id && !d) return;
  q.value = d ? etDeal(d) : ""; dlChiudi(box);
  if (h.value !== (id || "")) { h.value = id || ""; h.dispatchEvent(new Event("change", { bubbles: true })); }
}
document.addEventListener("click", function (e) { if (e.target.classList && e.target.classList.contains("dl-q") && e.target.closest(".dl-s").querySelector(".dl-l").hidden) { dlMostra(e.target); try { e.target.select(); } catch (x) {} } });   // l'elenco si apre con un clic, scrivendo o con la freccia giù (non quando il campo riceve il fuoco da solo)
document.addEventListener("input", function (e) { if (e.target.classList && e.target.classList.contains("dl-q")) dlMostra(e.target); });
document.addEventListener("mousedown", function (e) { var o = e.target.closest && e.target.closest(".dl-o"); if (!o) return; e.preventDefault(); dlScegli(o.closest(".dl-s"), o.dataset.dlid); });
document.addEventListener("focusout", function (e) {   // uscendo dal campo: resta il deal scelto (o nessuno, se il campo è stato svuotato)
  var q = e.target; if (!q.classList || !q.classList.contains("dl-q")) return; var box = q.closest(".dl-s"), h = box.querySelector("input[type=hidden]");
  if (!q.value.trim()) dlScegli(box, ""); else { var d = h.value ? deal(h.value) : null; q.value = d ? etDeal(d) : ""; dlChiudi(box); }
});
document.addEventListener("keydown", function (e) {
  var q = e.target; if (!q.classList || !q.classList.contains("dl-q")) return; var box = q.closest(".dl-s"), L = box.querySelector(".dl-l");
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && L.hidden) { e.preventDefault(); dlMostra(q); return; }
  if (L.hidden) return; var os = [].slice.call(L.querySelectorAll(".dl-o")), i = os.indexOf(L.querySelector(".dl-o.on"));
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!os.length) return; if (i >= 0) os[i].classList.remove("on"); i = e.key === "ArrowDown" ? Math.min(os.length - 1, i + 1) : Math.max(0, i - 1); os[i].classList.add("on"); os[i].scrollIntoView({ block: "nearest" }); }
  else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (i >= 0) dlScegli(box, os[i].dataset.dlid); }
  else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); var h = box.querySelector("input[type=hidden]"), d = h.value ? deal(h.value) : null; q.value = d ? etDeal(d) : ""; dlChiudi(box); }
}, true);
function fineEvento() { if (PN.soloEvt) { pdlg.close(); return; } PN.evt = false; rendiL(); var b = $("#azEvt"); if (b) b.focus(); }   // 7/12: evento creato o annullato
function apriForm(o) { o = o || {}; apriPannello(o.deal || "", o); }
function titolo() {
  var d = PN.deal ? deal(PN.deal) : null, t = $("#azPT");
  if (d && PN.a && PN.a.tipo !== "forz") { var ct = contatti(PN.a).join(", "); t.innerHTML = '<span class="azp-tp">' + icoA(PN.a) + "<b>" + esc(etichetta(PN.a)) + '</b></span> <span class="azp-k">Deal:</span> <span class="azp-v">' + esc(d.titolo) + '</span> \u00b7 <span class="azp-k">Pipeline:</span> <span class="azp-v">' + esc(pipDi(d)) + "</span>" + (API.standby(PN.deal) !== null ? ' <span class="az-b stb-b">STANDBY</span>' : "") + (ct ? ' \u00b7 <span class="azp-k">Contatto:</span> <span class="azp-v">' + esc(ct) + "</span>" : ""); }
  else t.textContent = (d ? "Azioni e task \u00b7 " + d.titolo : PN.soloEvt ? "Nuovo evento" : "Nuova azione") + ((PN.suff || PN.suffAuto) ? " (" + (PN.suff || PN.suffAuto) + ")" : "");   // l'etichetta è solo una indicazione a video: non viene salvata
}
function autoEs(q) { return q && q > adesso() ? "pianificata" : "fatta"; }
function rendiL() {
  var a = PN.a, r = a ? Object.assign({}, a) : Object.assign(vuota(), { tipo: PN.tipo || "", dir: PN.dir || "out", deal: PN.deal, quando: PN.qpre || adesso(), esec: PN.espre || "", testo: PN.tpre || "" });   // 11/12 (Paolo): una nuova azione parte senza tipo (prima: Email)
  if (!a && PN.tipo && !comm(T[PN.tipo])) r.dir = "";
  if (a && PN.rimanda) { r.esec = "pianificata"; r.quando = r.quando ? plus(r.quando.slice(0, 10), 1) + " " + (r.quando.slice(11, 16) && r.quando.slice(11, 16) !== "00:00" ? r.quando.slice(11, 16) : "09:00") : plus(oggi(), 1) + " 09:00"; }
  var d = deal(PN.deal), u = API.utenti().map(function (x) { return x.nome; }), cur = ""; if (!PN.ctm) ctInit(r);
  var btn = a ? '<div class="az-vm" role="group" aria-label="Visualizza o modifica"><button type="button" data-vm="v" title="Visualizza" aria-label="Visualizza">' + icon("eye", "ic") + '</button><button type="button" data-vm="m" title="Modifica" aria-label="Modifica">' + icon("edit", "ic") + "</button></div>" : '<button type="button" class="primary az-add" id="azAdd" aria-expanded="' + PN.aperto + '">' + icon("bolt", "ic") + "<span>Aggiungi azione</span>" + icon("down", "ic chev") + "</button>";
  var olOk = !a && window.CRM_OUTLOOK && CRM_OUTLOOK.puoScrivere && CRM_OUTLOOK.puoScrivere(); if (!olOk) PN.evt = false;
  if (olOk) btn = '<div class="az-add2">' + btn + '<button type="button" class="az-add ol-nuovo" id="azEvt" aria-expanded="' + !!PN.evt + '" title="Evento semplice nel tuo calendario Outlook: non è un’azione del CRM">' + icon("calendar", "ic") + "<span>Aggiungi evento semplice</span>" + icon("down", "ic chev") + "</button></div>";   // 7/12 (Paolo): due pulsanti della stessa larghezza
  if (PN.evt) { $("#azPL").innerHTML = btn + CRM_OUTLOOK.modulo(PN.qpre); CRM_OUTLOOK.monta($("#azPL")); return; }   // 7/12 (Paolo): il modulo dell'evento sta nel pannello, al posto di quello dell'azione
  if (!PN.aperto && !a) { $("#azPL").innerHTML = btn; return; }
  var sw = '<div class="az-sw" role="group" aria-label="Direzione"><button type="button" data-dirsw="out" class="' + (PN.dir !== "in" ? "on" : "") + '">In uscita</button><button type="button" data-dirsw="in" class="' + (PN.dir === "in" ? "on" : "") + '">In entrata</button></div>';
  $("#azPL").innerHTML = btn + sw +
    '<div class="az-f">' + (PN.fisso ? "" : '<div class="dl-w"><span>Deal</span>' + cercaDeal('data-f="deal"', PN.deal) + "</div>") +   // 8/12 (Paolo): barra di ricerca, non menu a tendina
    tipoCtl(r.tipo, PN.dir) +
    (function () { var es = r.esec === "non_fatta" ? "pianificata" : (r.esec || (a ? autoEs(r.quando) : "pianificata")); return '<div class="az-swr" data-w="esec"><span>Stato</span><div class="az-seg" role="group" aria-label="Stato"><button type="button" data-esb="pianificata" class="' + (es === "fatta" ? "" : "on") + '">DA FARE</button><button type="button" data-esb="fatta" class="' + (es === "fatta" ? "on" : "") + '">COMPLETATA</button></div><input type="checkbox" class="az-sr" tabindex="-1" aria-hidden="true" data-fchk="esec"' + (es === "fatta" ? " checked" : "") + '><input type="hidden" data-f="esec" value="' + es + '"></div>'; })() +
    '<label>Data e ora (obbligatoria)<input type="datetime-local" required data-f="quando" value="' + esc(toLoc(r.quando)) + '">' + (r.datAuto ? '<span class="dt-avv">\u26A0 Nessuna data era indicata: \u00e8 stata usata la data di creazione del deal. Controllala e salva per confermarla.</span>' : "") + "</label>" +
    '<div class="az-ctw"><span>Contatto</span><div class="az-sw az-sw4" role="group" aria-label="Contatto"><button type="button" data-ctm="ult">Ultimo contatto</button><button type="button" data-ctm="deal">Contatti del deal</button><button type="button" data-ctm="az">Contatti dell\'azienda</button><button type="button" data-ctm="new">+ Nuovo</button></div><div class="az-ctl" id="azCtL"></div></div>' +
    '<div class="az-prec" data-w="prec" hidden></div>' +
    '<label>Assegnata a<select data-f="assegnata">' + opts(u, r.assegnata || (d ? d.resp : ""), "— nessuno —") + "</select></label>" +
    (function () { var ag = attGG(r); return '<div class="az-att" data-w="att"><label class="az-swl az-ck"><input type="checkbox" id="azAttOn"' + (ag ? " checked" : "") + '><i></i><span>Attesa massima</span></label><input type="number" data-f="att" min="1" max="998" value="' + (ag || "") + '"' + (ag ? "" : " disabled") + ' aria-label="Giorni di attesa massima"><span class="hint">giorni · oltre, se l\'azione è ancora in debito, diventa «AZIONE FERMA»</span></div>'; })() +
    (a ? "" : '<label data-w="stato">Stato del deal<select data-f="stato"></select></label>') +
    '<label data-w="oggetto">Oggetto<input type="text" data-f="oggetto" value="' + esc(r.oggetto) + '"></label>' +
    '<label data-w="mod">Modalità<select data-f="mod">' + opts(["In presenza", "Da remoto"], r.mod, "—") + "</select></label>" +
    '<label><span id="azTL">Descrizione</span><textarea data-f="testo" rows="5" placeholder="Messaggio, com\'è andata, cosa fare…">' + esc(r.testo) + "</textarea></label></div>" +
    '<p class="hint" id="azSt"></p><div class="az-retro-box" id="azRetro" role="alertdialog" aria-label="Data passata" hidden></div><p class="sosp-err" id="azErr" role="alert" hidden></p>' +
    '<div class="buttons">' + (a ? '<button type="button" class="danger" id="azAnn">Elimina azione</button><button type="button" id="azNuova">Nuova</button>' : "") + '<span class="spacer"></span>' + (a ? "" : '<button type="button" id="azChiudi">Annulla</button>') + '<button type="button" class="primary" id="azSalva" title="Salva (Invio)">' + (a ? "Salva" : "Aggiungi") + "</button></div>";
  ctRender(); agg(); applicaVista(); PN.snap = istSnap();
}
function inModulo() { return pdlg.open && !!PN.aperto && !PN.vista; }   // modulo in scrittura (nuova azione, modifica, follow-up): lo sfondo è inerte
function istSnap() {   // tutto ciò che si può cambiare nel modulo: campi, contatti spuntati, azioni collegate (precedenti), nome del nuovo contatto
  try { return JSON.stringify([valori(), (PN.cts || []).slice().sort(), PN.ctm === "new" ? (PN.ctn || "") : "", [].map.call(document.querySelectorAll("#azPL [data-fprec]:checked"), function (c) { return c.dataset.fprec; }).sort()]); } catch (e) { return ""; }
}
function sporco() { return inModulo() && PN.snap !== undefined && istSnap() !== PN.snap; }
function modAgg() { document.body.classList.toggle("az-mod", inModulo()); }
function chiudiPannello() {   // X, Esc, clic fuori: se nel modulo c'è qualcosa di non salvato, prima chiede
  if (!sporco()) { pdlg.close(); return; }
  var b = $("#azRetro"); if (!b.hidden && b.querySelector("#azScSi")) { nudge(pdlg); return; }
  b.innerHTML = '<p><strong>Hai modifiche non salvate.</strong><br>Se chiudi adesso andranno perse.</p><div class="sosp-btns"><button type="button" class="primary" id="azScSalva">Salva</button><button type="button" id="azScSi">Scarta e chiudi</button><button type="button" id="azScNo">Continua a modificare</button></div>';
  b.hidden = false; try { b.scrollIntoView({ block: "nearest" }); } catch (e) {}
}
pdlg.tryClose = chiudiPannello;
pdlg.addEventListener("close", modAgg);
/* ---- 11/12 (Paolo): SCRIVERE LA MAIL DAL CRM. «Se uno decide di scrivere un'email, con un'animazione il pannello si allarga e compare la colonna
   a destra con tutti gli elementi per l'invio; in basso a destra invio, programma invio, salva bozza, allegati (apre Esplora risorse), gestisci firme».
   La colonna si apre da sola quando nel modulo (nuova azione o modifica) il tipo è Email in uscita; la X la chiude, «Scrivi la mail» la riapre.
   Oggetto e Testo della colonna sono quelli dell'azione (i campi del modulo si nascondono e restano aggiornati: il salvataggio non cambia).
   A e Cc partono dalle email dei contatti scelti; non si salvano ancora. Per ora funzionano solo i campi e la scelta degli allegati:
   Programma invio, Salva bozza e Gestisci firme non fanno ancora nulla (LISTA_LAVORI_CRM.md voce 76).
   11/12 (Paolo: «rendiamola intanto capace di inviare»): Invia manda la mail dalla casella Outlook di chi è entrato (CRM_OUTLOOK.mandaMail,
   funzione ms-collega, solo online) con A, Cc, oggetto, testo e allegati (al massimo 3 MB); partita la mail, l'azione si salva COMPLETATA, adesso. */
Object.assign(ICONS, {
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  clip: '<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l8.6-8.6a3.7 3.7 0 015.2 5.2l-8.6 8.6a1.8 1.8 0 01-2.6-2.6l7.9-7.9"/>',
  firma: '<path d="M3 17c2.5 0 3.5-7 6-7s1 7 3.5 7 2.5-4 4-4 1.5 2.5 3 2.5h1.5"/><path d="M3 21h18"/>'
});
var PM = { pn: null, chiusa: false, aMan: false, all: [] }, mcol = document.createElement("aside");
mcol.id = "azM"; mcol.setAttribute("aria-label", "Scrivi la mail"); pdlg.appendChild(mcol);
mcol.innerHTML = '<div class="azm-h">' + icon("mail", "ic") + '<b>Nuova email</b><span class="spacer"></span><button type="button" class="icon" id="azMX" title="Chiudi la mail (l’azione resta)" aria-label="Chiudi la mail">' + icon("x") + "</button></div>" +
  '<div class="azm-b"><div class="azm-r"><span>Da</span><b id="azMDa"></b></div>' +
  '<label class="azm-r"><span>A</span><input type="text" id="azMA" autocomplete="off" spellcheck="false"></label><p class="azm-av" id="azMAv" hidden></p>' +
  '<label class="azm-r"><span>Cc</span><input type="text" id="azMCc" autocomplete="off" spellcheck="false"></label>' +
  '<label class="azm-r"><span>Oggetto</span><input type="text" id="azMO" autocomplete="off"></label>' +
  '<textarea id="azMT" aria-label="Testo della mail" placeholder="Scrivi la mail…"></textarea>' +
  '<div class="azm-firma" id="azMFi"><div class="azm-fh"><label class="az-swl az-ck"><input type="checkbox" id="azMFiOn"><i></i><span>Firma</span></label><select id="azMFiSel" aria-label="Firma da usare" hidden></select></div>' +
  '<div class="azm-fp" id="azMFiP" hidden></div><p class="azm-fn" id="azMFiN"></p></div><div class="azm-all" id="azMAll" hidden></div></div><p class="azm-err" id="azMErr" role="alert" hidden></p>' +
  '<div class="azm-f"><input type="file" id="azMFile" multiple hidden>' +
  '<div class="azm-pr" id="azMPr" hidden><label>Invia il<input type="datetime-local" id="azMPrQ"></label><span class="spacer"></span><button type="button" id="azMPrNo">Annulla</button><button type="button" class="primary" id="azMPrOk">' + icon("clock", "ic") + '<span>Programma</span></button></div>' +
  '<div class="azm-fr">' +
  '<button type="button" id="azMClip" title="Allega file">' + icon("clip", "ic") + "<span>Allegati</span></button>" +
  '<button type="button" id="azMFirme" title="Crea, modifica e scegli le tue firme">' + icon("firma", "ic") + "<span>Gestisci firme</span></button></div>" +
  '<div class="azm-fr"><button type="button" id="azMBozza" title="Salva la mail nelle Bozze di Outlook, senza mandarla">' + icon("save", "ic") + "<span>Salva bozza</span></button>" +
  '<button type="button" id="azMProg" title="Scegli quando Outlook deve mandare la mail">' + icon("clock", "ic") + "<span>Programma invio</span></button>" +
  '<button type="button" class="primary" id="azMInvia" title="Manda la mail dalla tua casella Outlook">' + icon("send", "ic") + "<span>Invia</span></button></div></div>";
function emailDi(k) { return window.CRM_ANAG && CRM_ANAG.email ? CRM_ANAG.email(k) : ""; }
function nomeCt(k) { return window.CRM_ANAG && CRM_ANAG.nome ? CRM_ANAG.nome("ct", k) : k; }
function mailVuole() { if (!inModulo() || PN.evt) return false; if (window.CRM_OUTLOOK && CRM_OUTLOOK.postaVisibile && !CRM_OUTLOOK.postaVisibile()) return false;   // 14/12 (voce 80): spenta dall'amministratore
  var t = $('#azPL [data-f="tipo"]'), d = $('#azPL [data-f="dir"]'); return !!t && t.value === "email" && (!d || d.value !== "in"); }
function posta() {
  if (!PM || !mcol) return;
  if (PM.pn !== PN) { PM.pn = PN; PM.chiusa = false; PM.aMan = false; PM.all = []; PM.fOn = true; PM.fid = null; $("#azMA").value = $("#azMCc").value = ""; mostraAll(); }
  var vuole = mailVuole(), on = vuole && !PM.chiusa, era = pdlg.classList.contains("azp-mail");
  var ap = $("#azMApri"), tp = $("#azPL .az-tp");   // chiusa con la X: nel modulo resta il pulsante per riaprirla
  if (vuole && PM.chiusa && tp) { if (!ap) { ap = document.createElement("button"); ap.type = "button"; ap.id = "azMApri"; ap.className = "az-mapri"; ap.innerHTML = icon("mail", "ic") + "<span>Scrivi la mail</span>"; } if (ap.previousElementSibling !== tp) tp.after(ap); }
  else if (ap) ap.remove();
  if (on !== era) {
    pdlg.classList.add("azm-t"); clearTimeout(PM.tm); pdlg.classList.toggle("azp-mail", on);
    PM.tm = setTimeout(function () { pdlg.classList.remove("azm-t"); if (!pdlg.classList.contains("center") && pdlg.open) { var rc = pdlg.getBoundingClientRect(); if (rc.right > innerWidth - 8) pdlg.style.left = Math.max(8, innerWidth - rc.width - 8) + "px"; } }, 420);   // trascinata verso destra: rientra nello schermo
  }
  if (!on) return;
  if (!FIRME) caricaFirme(); else rendiFirma();
  var dentro = mcol.contains(document.activeElement), o = $('#azPL [data-f="oggetto"]'), t = $('#azPL [data-f="testo"]');
  if (!dentro || !era) { if (o) $("#azMO").value = o.value; if (t) $("#azMT").value = t.value; }
  var st = window.CRM_OUTLOOK && CRM_OUTLOOK.stato ? CRM_OUTLOOK.stato() : null;
  $("#azMDa").textContent = st && st.collegato && st.email ? st.email : window.CRM_OUTLOOK ? "Outlook non collegato: collegalo dal menu della sigla" : "La tua casella Outlook (solo nella versione online)";
  if (!PM.aMan) { var ks = (PN.ctm === "new" ? [] : PN.cts || []), con = [], senza = [];
    ks.forEach(function (k) { var m = emailDi(k); if (m) con.push(nomeCt(k) + " <" + m + ">"); else senza.push(nomeCt(k)); });
    $("#azMA").value = con.join("; "); var av = $("#azMAv"); av.hidden = !senza.length; av.textContent = senza.length ? "Senza email: " + senza.join(", ") : ""; }
  if (!era && !dentro) setTimeout(function () { var f = $("#azMA").value ? $("#azMT") : $("#azMA"); if (pdlg.classList.contains("azp-mail") && !$("#azPL").contains(document.activeElement)) try { f.focus({ preventScroll: true }); } catch (e) {} }, 380);
}
function mostraAll() {
  var el = $("#azMAll"); if (!el) return; el.hidden = !PM.all.length;
  el.innerHTML = PM.all.map(function (f, i) { var kb = f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + " KB" : (f.size / 1048576).toFixed(1).replace(".", ",") + " MB";
    return '<span class="azm-a">' + icon("clip", "ic sm") + "<span>" + esc(f.name) + "</span><small>" + kb + '</small><button type="button" class="icon" data-mtoglie="' + i + '" aria-label="Togli ' + esc(f.name) + '">' + icon("x", "ic sm") + "</button></span>"; }).join("");
}
mcol.addEventListener("input", function (e) {
  var id = e.target.id, f = id === "azMO" ? $('#azPL [data-f="oggetto"]') : id === "azMT" ? $('#azPL [data-f="testo"]') : null;
  if (f) { f.value = e.target.value; return; }   // il modulo resta il dato dell'azione: salvataggio e «modifiche non salvate» come prima
  if (id === "azMA") { PM.aMan = true; $("#azMAv").hidden = true; }
});
mcol.addEventListener("change", function (e) {
  if (e.target.id === "azMFiOn") { PM.fOn = e.target.checked; rendiFirma(); return; }
  if (e.target.id === "azMFiSel") { PM.fid = +e.target.value || e.target.value; PM.fOn = true; rendiFirma(); return; }
  if (e.target.id !== "azMFile") return; [].forEach.call(e.target.files || [], function (f) { PM.all.push(f); }); e.target.value = ""; mostraAll(); });
mcol.addEventListener("click", function (e) {
  if (e.target.closest("#azMX")) { PM.chiusa = true; posta(); var b = $("#azMApri"); if (b) b.focus(); return; }
  if (e.target.closest("#azMClip")) { $("#azMFile").click(); return; }   // Esplora risorse
  var tg = e.target.closest("[data-mtoglie]"); if (tg) { PM.all.splice(+tg.dataset.mtoglie, 1); mostraAll(); return; }
  if (e.target.closest("#azMInvia")) { invia(); return; }
  if (e.target.closest("#azMBozza")) { invia("bozza"); return; }   // 18/12 (Paolo: «collegali»)
  if (e.target.closest("#azMProg")) { var pr = $("#azMPr"); pr.hidden = !pr.hidden; if (!pr.hidden) { var dq = $("#azMPrQ"); if (!dq.value) { var dm = new Date(); dm.setDate(dm.getDate() + 1); dm.setHours(9, 0, 0, 0); dq.value = toLoc(dm.getFullYear() + "-" + ("0" + (dm.getMonth() + 1)).slice(-2) + "-" + ("0" + dm.getDate()).slice(-2) + " 09:00"); } dq.focus(); } return; }
  if (e.target.closest("#azMPrNo")) { $("#azMPr").hidden = true; return; }
  if (e.target.closest("#azMPrOk")) { invia("programma", $("#azMPrQ").value); return; }
  if (e.target.closest("#azMFirme")) { apriFirme(); return; }
});
/* ---- 18/12 (Paolo, voce 76 punto 4): FIRME. «Falle per tutti gli utenti, preattivata e con eventuale pulsante per disattivarla, e mettila
   nella lista del gestisci firme. Come formato ispirati a quella di Caterina. Ognuno ha solo le sue». Online stanno nel database (migrazione 023,
   CRM_OUTLOOK.firme/salvaFirma/eliminaFirma); offline nel browser (chiave crm_firme_v1, per utente). La predefinita è già accesa in ogni mail nuova;
   la spunta «Firma» la spegne per quella mail, la tendina ne sceglie un'altra. «Gestisci firme» apre l'elenco con l'editor (si può incollare da Outlook). */
var FIRME = null, KF = "crm_firme_v1";
function firmaBase(nome) {
  var p = function (h) { return '<p style="margin:0">' + h + "</p>"; };
  return '<div style="font-family:Aptos,Calibri,Helvetica,sans-serif;font-size:11pt;color:#000000">' + p("<b>" + esc(nome || "") + "</b>") + p("&nbsp;") +
    p("<b>A</b> Via S.Francesco da Paola, 17 - 10153 Torino, ITALY") + p("&nbsp;") + p('<a href="https://www.citiculture.com/">www.citiculture.com</a>') + p("&nbsp;") +
    p("\u2766 Please don\u2019t print this e-mail.") + p("Confidentiality Notice \u2013 This e-mail message including any attachments is for the sole use of the intended recipient") +
    p("and may contain confidential and privileged information pursuant to the European General Data Protection Regulation 679/2016 \u2013 GDPR.") +
    p("Any unauthorized review, use, disclosure, or distribution of this e-mail and its contents is strictly prohibited.<br>If you have received this e-mail in error, please notify the sender immediately and delete it from your system.<br>Thank you for your cooperation in maintaining the confidentiality of this communication.") + "</div>";
}
var FL = {   // offline: nel browser, per utente
  _l: function () { var t = {}; try { t = JSON.parse(localStorage.getItem(KF) || "{}") || {}; } catch (e) {} var u = window.CRM_UT && CRM_UT.ioId ? String(CRM_UT.ioId() || "") : "";
    if (!t[u]) { var io = window.CRM_UT && CRM_UT.io ? CRM_UT.io() : null; t[u] = { seq: 1, l: [{ id: 1, nome: "Firma Citiculture", html: firmaBase(io && io.nome || ""), predefinita: true }] }; } return { t: t, u: u }; },
  _w: function (x) { try { localStorage.setItem(KF, JSON.stringify(x.t)); } catch (e) {} return x.t[x.u].l.slice().sort(function (a, b) { return (b.predefinita ? 1 : 0) - (a.predefinita ? 1 : 0) || a.id - b.id; }); },
  firme: function () { var x = this._l(); return Promise.resolve(this._w(x)); },
  salvaFirma: function (f) { var x = this._l(), m = x.t[x.u], r = f.id ? m.l.filter(function (y) { return y.id === f.id; })[0] : null;
    if (!String(f.nome || "").trim()) return Promise.reject(new Error("Dai un nome alla firma"));
    if (f.predefinita) m.l.forEach(function (y) { y.predefinita = false; });
    if (!r) { r = { id: ++m.seq }; m.l.push(r); } r.nome = String(f.nome).trim().slice(0, 80); r.html = f.html || ""; r.predefinita = !!f.predefinita; return Promise.resolve(this._w(x)); },
  eliminaFirma: function (id) { var x = this._l(), m = x.t[x.u]; m.l = m.l.filter(function (y) { return y.id !== id; }); return Promise.resolve(this._w(x)); }
};
function FS() { return window.CRM_OUTLOOK && CRM_OUTLOOK.firme ? CRM_OUTLOOK : FL; }
function caricaFirme() { if (PM.fCar) return PM.fCar; PM.fCar = FS().firme().then(function (l) { FIRME = l || []; PM.fCar = null; rendiFirma(); return FIRME; }, function (e) { PM.fCar = null; FIRME = null; var n = $("#azMFiN"); if (n) n.textContent = "Firme non lette: " + (e && e.message || e); }); return PM.fCar; }
/* l'HTML di una firma: solo i tag e gli stili che servono (anche se incollata da Outlook o da Word) */
var F_TAG = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, P: 1, DIV: 1, SPAN: 1, BR: 1, A: 1, FONT: 1, SMALL: 1, UL: 1, OL: 1, LI: 1, TABLE: 1, TBODY: 1, TR: 1, TD: 1, HR: 1 },
  F_CSS = /^(color|background-color|font-family|font-size|font-weight|font-style|text-decoration|text-align|margin(-top|-bottom|-left|-right)?|padding(-top|-bottom|-left|-right)?|line-height)$/;
function pulisciHtml(h) {
  var doc = new DOMParser().parseFromString("<div>" + String(h || "") + "</div>", "text/html"), rad = doc.body.firstChild;
  (function giro(n) {
    [].slice.call(n.childNodes).forEach(function (c) {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1 || /^(SCRIPT|STYLE|TITLE|META|LINK|HEAD|XML|O:P|IFRAME|OBJECT|EMBED|IMG|SVG|FORM|INPUT|BUTTON)$/i.test(c.nodeName)) { c.remove(); return; }
      giro(c);
      if (!F_TAG[c.nodeName]) { while (c.firstChild) c.parentNode.insertBefore(c.firstChild, c); c.remove(); return; }
      [].slice.call(c.attributes).forEach(function (a) {
        var k = a.name.toLowerCase();
        if (k === "href" && c.nodeName === "A" && /^(https?:|mailto:|tel:)/i.test(a.value.trim())) return;
        if (k === "style") { var st = a.value.split(";").map(function (x) { var i = x.indexOf(":"); return i < 0 ? null : [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()]; })
            .filter(function (x) { return x && F_CSS.test(x[0]) && !/url\(|expression|javascript:/i.test(x[1]); }).map(function (x) { return x[0] + ":" + x[1]; }).join(";");
          if (st) { c.setAttribute("style", st); return; } }
        if (k === "color" && c.nodeName === "FONT") return;
        c.removeAttribute(a.name);
      });
    });
  })(rad);
  return rad.innerHTML.trim();
}
function corpoHtml(t) { return '<div style="font-family:Aptos,Calibri,Helvetica,sans-serif;font-size:11pt;color:#000000">' + String(t || "").split(/\r?\n/).map(function (r) { return r ? esc(r) : "<br>"; }).map(function (r) { return "<div>" + r + "</div>"; }).join("") + "</div>"; }
function firmaScelta() {
  if (!PM.fOn || !FIRME || !FIRME.length) return null;
  var f = PM.fid != null ? FIRME.filter(function (x) { return x.id === PM.fid; })[0] : null;
  return f || FIRME.filter(function (x) { return x.predefinita; })[0] || null;
}
function rendiFirma() {
  var on = $("#azMFiOn"), sel = $("#azMFiSel"), pv = $("#azMFiP"), nt = $("#azMFiN"); if (!on) return;
  var l = FIRME || [], f = l.length ? (PM.fid != null ? l.filter(function (x) { return x.id === PM.fid; })[0] : null) || l.filter(function (x) { return x.predefinita; })[0] : null;
  if (PM.fid == null && !f) PM.fOn = false;   // nessuna predefinita: la mail parte senza, finché non se ne sceglie una
  if (f) PM.fid = f.id;
  on.closest("label").hidden = !l.length; on.checked = !!(PM.fOn && f);
  sel.hidden = l.length < 2; sel.innerHTML = l.map(function (x) { return '<option value="' + esc(x.id) + '"' + (f && x.id === f.id ? " selected" : "") + ">" + esc(x.nome) + (x.predefinita ? " (predefinita)" : "") + "</option>"; }).join("");
  var vis = !!(PM.fOn && f); pv.hidden = !vis; pv.innerHTML = vis ? pulisciHtml(f.html) : "";
  nt.hidden = vis; nt.textContent = !FIRME ? "Firme in caricamento\u2026" : !l.length ? "Nessuna firma. La aggiungerai con \u00abGestisci firme\u00bb." : "Senza firma.";
}
/* «Gestisci firme»: elenco a sinistra, editor a destra */
var fd = $("#firD");   // la finestra sta in CRM.html (come le altre: così ha il suo livello, sopra il pannello azione)
fd.innerHTML = '<div class="dlg-head"><h3>Gestisci firme</h3><button type="button" class="icon" id="firX" aria-label="Chiudi">' + icon("x") + "</button></div>" +
  '<div class="dlg-body fir-b"><div class="fir-l" id="firL" role="listbox" aria-label="Le tue firme"></div><div class="fir-e">' +
  '<label>Nome<input type="text" id="firN" maxlength="80" autocomplete="off"></label>' +
  '<div class="fir-ed" id="firE" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Testo della firma"></div>' +
  '<p class="hint">Scrivi la firma o incollala da Outlook: grassetti, colori e link restano; le immagini no.</p>' +
  '<label class="az-swl az-ck"><input type="checkbox" id="firP"><i></i><span>Predefinita: già accesa in ogni mail nuova</span></label>' +
  '<p class="sosp-err" id="firErr" role="alert" hidden></p>' +
  '<div class="buttons"><button type="button" id="firNuova">' + icon("plus", "ic") + 'Nuova firma</button><button type="button" id="firDel">Elimina</button><span class="spacer"></span>' +
  '<button type="button" id="firAnn">Chiudi</button><button type="button" class="primary" id="firOk">Salva</button></div></div></div>';
if (typeof makeDraggable === "function") makeDraggable(fd); fd.tryClose = function () { fd.close(); };
var FE = { id: null, del: false };
function firErr(t) { var e = $("#firErr"); e.textContent = t || ""; e.hidden = !t; }
function firElenco() {
  $("#firL").innerHTML = (FIRME || []).map(function (x) { return '<button type="button" role="option" class="fir-i' + (x.id === FE.id ? " on" : "") + '" aria-selected="' + (x.id === FE.id) + '" data-fir="' + esc(x.id) + '"><span>' + esc(x.nome) + "</span>" + (x.predefinita ? '<small>predefinita</small>' : "") + "</button>"; }).join("") ||
    '<p class="hint">Nessuna firma.</p>';
}
function firApri(id) {
  var f = (FIRME || []).filter(function (x) { return x.id === id; })[0], io = window.CRM_UT && CRM_UT.io ? CRM_UT.io() : null;
  FE.id = f ? f.id : null; FE.del = false; $("#firDel").textContent = "Elimina"; $("#firDel").disabled = !f; firErr("");
  $("#firN").value = f ? f.nome : "Nuova firma"; $("#firE").innerHTML = f ? pulisciHtml(f.html) : pulisciHtml(firmaBase(io && io.nome || "")); $("#firP").checked = f ? !!f.predefinita : !(FIRME || []).length;
  firElenco();
}
function apriFirme() {
  var vai = function () { firApri(PM.fid != null ? PM.fid : (FIRME && FIRME[0] ? FIRME[0].id : null)); if (!fd.open) { fd.style.left = fd.style.top = ""; fd.classList.add("center"); openDialog(fd); } };
  if (FIRME) vai(); else { var c = caricaFirme(); if (c && c.then) c.then(vai); }
}
function firFatto(l, id) { FIRME = l || []; if (id === undefined) id = FE.id; if (!FIRME.some(function (x) { return x.id === id; })) id = FIRME[0] ? FIRME[0].id : null; firApri(id); rendiFirma(); }
fd.addEventListener("click", function (e) {
  if (e.target.closest("#firX, #firAnn")) { fd.close(); return; }
  var it = e.target.closest("[data-fir]"); if (it) { firApri(+it.dataset.fir || it.dataset.fir); return; }
  if (e.target.closest("#firNuova")) { firApri(null); $("#firN").select(); return; }
  if (e.target.closest("#firDel")) {
    if (FE.id == null) return;
    if (!FE.del) { FE.del = true; $("#firDel").textContent = "Conferma: elimina"; return; }
    var idD = FE.id; FS().eliminaFirma(idD).then(function (l) { if (PM.fid === idD) PM.fid = null; firFatto(l, null); toast("Firma eliminata"); }, function (x) { firErr(x && x.message || String(x)); }); return;
  }
  if (e.target.closest("#firOk")) {
    var nome = $("#firN").value.trim(); if (!nome) { firErr("Dai un nome alla firma."); return; }
    var html = pulisciHtml($("#firE").innerHTML), b = $("#firOk"); b.disabled = true; firErr("");
    var prima = (FIRME || []).map(function (x) { return x.id; });
    FS().salvaFirma({ id: FE.id, nome: nome, html: html, predefinita: $("#firP").checked }).then(function (l) {
      b.disabled = false; var nuovo = FE.id == null ? (l || []).filter(function (x) { return prima.indexOf(x.id) < 0; })[0] : null;
      if (nuovo) { PM.fid = nuovo.id; PM.fOn = true; } else if (PM.fid === FE.id) PM.fOn = true;
      firFatto(l, nuovo ? nuovo.id : FE.id); toast("Firma salvata");
    }, function (x) { b.disabled = false; firErr(x && x.message || String(x)); });
  }
});
/* «Nome <indirizzo>; altro@x.it, …» → [{nome, email}]; gli indirizzi scritti male in «errati» */
function leggiDest(s) {
  var l = [], err = [];
  String(s || "").split(/[;,](?![^<]*>)/).forEach(function (x) { x = x.trim(); if (!x) return; var m = /^(.*)<\s*([^<>\s]+)\s*>$/.exec(x), nome = m ? m[1].trim().replace(/^"|"$/g, "") : "", em = m ? m[2] : x;
    if (/^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[^\s@<>(),;:"\[\]]+$/.test(em)) l.push({ nome: nome, email: em }); else err.push(x); });
  return { l: l, err: err };
}
function erroreMail(t) { var m = $("#azMErr"); m.textContent = t; m.hidden = !t; if (t) nudge(pdlg); }
function leggiFile(f) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { var s = String(r.result || ""); ok({ nome: f.name, tipo: f.type || "application/octet-stream", dati: s.slice(s.indexOf(",") + 1) }); }; r.onerror = function () { ko(new Error("non riesco a leggere " + f.name)); }; r.readAsDataURL(f); }); }
/* modo: "" = Invia · "bozza" = Salva bozza (resta nelle Bozze di Outlook; azione DA FARE) · "programma" = Programma invio all'ora «ql»
   (Outlook la manda da solo; azione DA FARE a quell'ora). 18/12 (Paolo: «collegali, se funzionano»). */
function invia(modo, ql) {
  modo = modo || ""; if (PM.inviando) return; erroreMail("");
  var st = window.CRM_OUTLOOK && CRM_OUTLOOK.stato ? CRM_OUTLOOK.stato() : null;
  if (!window.CRM_OUTLOOK || !CRM_OUTLOOK.mandaMail) { erroreMail("La mail si manda solo dalla versione online del CRM, con Outlook collegato."); return; }
  if (!st || !st.collegato) { erroreMail("Outlook non è collegato: collegalo dal menu della sigla."); return; }
  if (roA(PN.a ? PN.a.deal : PN.deal)) { toast(MSG_ROA); return; }
  var v = valori(); if (!(PN.a ? PN.a.deal : v.deal || PN.deal)) { erroreMail("Scegli il deal: la mail resta registrata come azione del deal."); return; }
  var A = leggiDest($("#azMA").value), C = leggiDest($("#azMCc").value);
  if (A.err.length || C.err.length) { erroreMail("Indirizzo non valido: " + A.err.concat(C.err).join(", ")); return; }
  if (!A.l.length && modo !== "bozza") { erroreMail("Scrivi almeno un destinatario in A."); return; }
  if (!$("#azMO").value.trim() && modo !== "bozza") { erroreMail("Scrivi l'oggetto."); return; }
  var qp = modo === "programma" ? fromLoc(ql) : "";
  if (modo === "programma" && !qp) { erroreMail("Indica giorno e ora d'invio."); return; }
  if (modo === "programma" && qp <= adesso()) { erroreMail("L'ora d'invio deve essere nel futuro."); return; }
  var peso = PM.all.reduce(function (s, f) { return s + f.size; }, 0); if (peso > 3 * 1048576) { erroreMail("Allegati troppo pesanti: al massimo 3 MB in tutto."); return; }
  var bt = $(modo === "bozza" ? "#azMBozza" : modo === "programma" ? "#azMPrOk" : "#azMInvia"), sp = bt.querySelector("span"), sp0 = sp.textContent; PM.inviando = true; bt.disabled = true; sp.textContent = modo === "bozza" ? "Salvo\u2026" : modo === "programma" ? "Programmo\u2026" : "Invio\u2026";
  var fine = function () { PM.inviando = false; bt.disabled = false; sp.textContent = sp0; };
  Promise.all(PM.all.map(leggiFile)).then(function (al) {
    var o = { a: A.l, cc: C.l, oggetto: $("#azMO").value.trim(), testo: $("#azMT").value, allegati: al }, fi = firmaScelta();
    if (fi) o.html = corpoHtml(o.testo) + '<div><br></div>' + pulisciHtml(fi.html);   // 18/12: con la firma la mail parte formattata (HTML)
    if (modo) o.modo = modo; if (qp) o.quando = new Date(qp.replace(" ", "T")).toISOString();
    return CRM_OUTLOOK.mandaMail(o);
  }).then(function (res) {
    fine(); PM.all = []; mostraAll(); res = res || {};
    PN.posta = { modo: modo || "invia", a: A.l, cc: C.l, conv: res.conversazione || "", idInt: res.idInternet || "" }; if (qp) PN.posta.prog = qp;   // 18/12 (voce 76, migrazione 024): resta nell'azione
    if (modo) {   // bozza o programmata: l'azione resta DA FARE (la programmata all'ora d'invio)
      var q2 = $('#azPL [data-f="quando"]'), es2 = $('#azPL [data-f="esec"]'), ck2 = $('#azPL [data-fchk="esec"]');
      if (qp && q2) q2.value = toLoc(qp); if (es2) es2.value = "pianificata"; if (ck2) ck2.checked = false; PN.esT = true; $("#azMPr").hidden = true;
      var ok2 = salvaForm(true), salvata = !(ok2 === false || !$("#azErr").hidden);
      toast(modo === "bozza" ? (salvata ? "Bozza salvata nelle Bozze di Outlook e azione registrata DA FARE" : "Bozza salvata in Outlook, ma l\u2019azione non \u00e8 salvata: controlla il modulo e salva")
        : (salvata ? "Mail programmata: Outlook la manda il " + it(qp.slice(0, 10)) + " alle " + qp.slice(11, 16) : "Mail programmata in Outlook, ma l\u2019azione non \u00e8 salvata: controlla il modulo e salva"));
      return;
    }
    var q = $('#azPL [data-f="quando"]'), es = $('#azPL [data-f="esec"]'), ck = $('#azPL [data-fchk="esec"]');   // partita: l'azione è COMPLETATA, adesso
    if (q) q.value = toLoc(adesso()); if (es) es.value = "fatta"; if (ck) ck.checked = true; PN.esT = true;
    var ok; CFOK = FATTAOK = true; try { ok = salvaForm(true); } finally { CFOK = FATTAOK = false; }
    toast(ok === false || !$("#azErr").hidden ? "Mail inviata da Outlook, ma l\u2019azione non \u00e8 salvata: controlla il modulo e salva" : "Mail inviata da Outlook e registrata nel deal");
  }).catch(function (e) { fine(); erroreMail((modo === "bozza" ? "La bozza non \u00e8 stata salvata. " : modo === "programma" ? "La mail non \u00e8 stata programmata. " : "La mail non \u00e8 partita. ") + (e && e.message ? e.message : e)); });
}
$("#azPL").addEventListener("click", function (e) { if (e.target.closest("#azMApri")) { PM.chiusa = false; posta(); } });
pdlg.addEventListener("close", function () { posta(); });
document.addEventListener("click", function (e) {   // clic fuori dal modulo aperto: scarta o avvisa (solo clic veri, non quelli di prova)
  if (!e.isTrusted || !document.body.classList.contains("az-mod") || !inModulo() || e.target.closest("dialog, #toast, .toast")) return;
  if (window.dialogInCima && window.dialogInCima() !== pdlg) return;
  e.preventDefault(); e.stopPropagation(); chiudiPannello();
}, true);
function applicaVista() {   // azione esistente: si apre in sola visualizzazione (occhio); la matita abilita la modifica
  var p = $("#azPL"), nuovo = PN.a && PN.a.tipo !== "forz", ro = !!(PN.a && PN.vista) && !nuovo; p.classList.toggle("az-ro", ro);
  [].forEach.call(p.querySelectorAll(".az-sw, .az-f, .buttons"), function (x) { x.inert = ro; });
  [].forEach.call(document.querySelectorAll("#azP [data-vm]"), function (b) { var on = (b.dataset.vm === "v") === !!PN.vista; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
  var slot = $("#azPE"); if (slot) slot.hidden = !!PN.vista; $("#azP").classList.toggle("azp-ed", !PN.vista); var sv2 = $("#azSalva2"); if (sv2) sv2.disabled = !!PN.vista; modAgg(); posta();
}
$("#azP").addEventListener("click", function (e) {
  var ri = e.target.closest("#azRit"); if (ri) { agisci("fatta", ri.dataset.azId); return; }
  if (e.target.closest("#azRisp")) { var ar = azione(e.target.closest("#azRisp").dataset.azId); if (ar && inAp(ar)) apriPannello(ar.deal, { tipo: comm(T[ar.tipo]) ? ar.tipo : "email", dir: "out", chiudi: ar.id, suff: "Rispondi" }); return; }
  if (e.target.closest("#azFollow")) { var u = senzaSeguito(PN.deal); apriPannello(PN.deal, { tipo: u && comm(T[u.tipo]) ? u.tipo : "email", dir: "out", chiudi: u && manca(u) ? u.id : "", suff: "Follow-up", quando: plus(oggi(), 1) + " 09:00" }); return; }
  var eb = e.target.closest("[data-esb]"); if (eb) { var ec = $('#azPL [data-fchk="esec"]'); if (ec) { ec.checked = eb.dataset.esb === "fatta"; ec.dispatchEvent(new Event("change", { bubbles: true })); } return; }
  if (e.target.closest("#azSto")) { PN.sto = !PN.sto; rendiR(); return; }
  var b = e.target.closest("[data-vm]"); if (!b || !PN.a) return; if (b.dataset.vm === "m" && roA(PN.a.deal)) { toast(MSG_ROA); return; } if (b.dataset.vm === "m" && mailAltrui(PN.a)) { toast(msgMail(PN.a)); return; } PN.vista = b.dataset.vm === "v"; applicaVista(); if (!PN.vista) { var t = $('#azPL [data-f="testo"]'); if (t) t.focus(); }
});
function riempiStato() {
  var sel = $('#azPL [data-f="stato"]'); if (!sel) return; var w = sel.closest("label"), sd = PN.deal ? API.statiDeal(PN.deal) : null; if (!sd) { w.hidden = true; sel.innerHTML = ""; sel.dataset.d = ""; return; } w.hidden = false;
  var v = valori(), t = T[v.tipo] || T.nota, def = contatto(t) ? prossimoDi(sd) : sd.cur;   // ogni azione di contatto (in o out, fatta o programmata) porta un Prospect in Attivati, salvo scelta diversa
  if (sel.dataset.d !== PN.deal) { sel.dataset.d = PN.deal; sel.innerHTML = optStati(sd, def, false); }
  sel.value = PN.stSel && PN.stSel.deal === PN.deal ? PN.stSel.v : def;
}
function rendiR() {
  riponiForm(); var el = $("#azPR"); if (!PN.deal) { el.innerHTML = '<div id="azPE"></div><div class="hint">Scegli il deal per vedere qui il suo storico.</div>'; $("#azP").classList.remove("azp-sto"); posizionaForm(); return; }
  if (PN.a) { var fr = azione(PN.a.id); if (fr) PN.a = fr; }
  var cur = PN.a && PN.a.tipo !== "forz" ? PN.a : null, nuovo = !!cur || !PN.a;   // l'azione aperta a sinistra sta in cima; lo storico sotto contiene solo le altre
  var tutti = perDeal(PN.deal), l = tutti.filter(function (a) { return (PN.ann || !a.ann) && !(cur && a.id === cur.id); }).sort(ordDesc), n = adesso(), fare = tutti.filter(function (a) { var f = fase(a); return f === "pianificata" || f === "da_confermare"; }).length,
    conf = tutti.filter(ritardo).length, nann = tutti.filter(function (a) { return a.ann; }).length;
  var sfb = cur && senzaSeguito(PN.deal) ? '<div class="az-fermo az-sfb" role="status"><b>Senza follow-up</b><span>Nessuna azione programmata dopo l\'ultima: fissa il prossimo passo.</span><button type="button" class="small primary" id="azFollow">Fissa follow-up</button></div>' : "";
  var rsb = cur && inAp(cur) ? '<div class="az-fermo az-sfb" role="status"><b>Senza risposta</b><span>Questa comunicazione ricevuta non ha ancora una risposta.</span><button type="button" class="small primary" id="azRisp" data-az-id="' + esc(cur.id) + '">Crea risposta</button></div>' : "";
  var rtb = cur && ritardo(cur) ? '<div class="az-fermo az-sfb" role="status"><b>In ritardo</b><span>Questa azione era prevista per il ' + esc(it(String(cur.quando).slice(0, 10))) + ' e non risulta ancora completata.</span><button type="button" class="small primary" id="azRit" data-az-id="' + esc(cur.id) + '">Segna come COMPLETATA</button></div>' : "";
  var h = (nuovo ? (cur ? tileCorr(cur) + rtb + sfb + rsb : "") + '<div id="azPE">' + (cur ? '<div class="azt-et">Modifica task</div>' : "") + "</div>" : cur ? '<div class="azp-top"><b>Azione attuale</b></div><div class="azp-row azp-cur"><div class="azp-d"></div>' + riga(cur) + "</div>" : "") + (nuovo ? '<button type="button" class="azp-st" id="azSto" aria-expanded="' + !!PN.sto + '">' + icon("down", "ic sm") + "<b>Lista azioni associate</b>" : '<div class="azp-top"><b>Lista azioni associate</b>') + '<span class="hint">' + tutti.filter(function (a) { return !a.ann; }).length + " azioni · " + fare + " DA FARE" + (conf ? " · " + conf + " scadute" : "") + '</span><span class="grow"></span>' + (nuovo ? "</button>" : "") + (nuovo ? "" : (nann ? '<label class="chk-r"><input type="checkbox" id="azMA"' + (PN.ann ? " checked" : "") + "><span>Mostra annullate (" + nann + ")</span></label>" : "") + "</div>")
    + (nuovo ? '<div class="azp-sl"' + (PN.sto ? "" : " hidden") + ">" + (nann ? '<label class="chk-r"><input type="checkbox" id="azMA"' + (PN.ann ? " checked" : "") + "><span>Mostra annullate (" + nann + ")</span></label>" : "") : "");
  var futuro = l.some(function (a) { return a.quando && a.quando > n; }), segnato = false;
  if (!l.length) h += '<div class="hint">Nessuna azione precedente per questo deal.</div>';
  l.forEach(function (a) {
    if (futuro && !segnato && !(a.quando && a.quando > n)) { h += '<div class="azp-now"><span>Adesso</span></div>'; segnato = true; }
    var g = a.quando ? a.quando.slice(0, 10) : "", ora = a.quando && a.quando.slice(11, 16) !== "00:00" ? a.quando.slice(11, 16) : "";
    h += '<div class="azp-row' + (a.quando && a.quando > n ? " fut" : "") + '"><div class="azp-d">' + (g ? "<b>" + esc(it(g)) + "</b>" + (ora ? "<span>" + ora + "</span>" : "") : "<b>senza data</b>") + "</div>" + riga(a) + "</div>";
  });
  if (futuro && !segnato) h += '<div class="azp-now"><span>Adesso</span></div>';
  if (nuovo) h += "</div>";
  el.innerHTML = h; $("#azP").classList.toggle("azp-sto", !!(nuovo && PN.sto)); posizionaForm();
}
/* menu a tendina del tipo, con le icone (i <select> nativi non le mostrano) */
function icoT(k, dir) { var t = T[k] || T.nota; return icon(t.ic + (comm(t) ? (dir === "in" ? "_in" : "_out") : ""), "ic sm"); }
function etTipo(t, dir) { var n = t.g === "Altri canali" || t.g === "Incontri" || t.g === "Note" ? t.n : t.g + " · " + t.n; return n; }
function tipoCtl(k, dir) {
  var t = T[k] || T.nota; if (comm(t) && !dir) dir = "out"; if (!comm(t)) dir = "";
  return '<div class="az-tp"><span>Tipo di azione</span><input type="hidden" data-f="tipo" value="' + esc(k) + '"><input type="hidden" data-f="dir" value="' + dir + '"><button type="button" class="az-sel' + (k ? "" : " vuoto") + '" id="azTB" aria-haspopup="listbox" aria-expanded="false"><span class="az-ic" id="azTBi">' + (k ? icoT(k, dir) : "") + '</span><span class="az-sn" id="azTBn">' + esc(k ? etTipo(t, dir) : TIPO0) + "</span>" + icon("down", "ic sm") + '</button><div class="az-lst" id="azTL2" role="listbox" hidden></div></div>';
}
var TIPO0 = "Scegli il tipo\u2026";   // 11/12: nessun tipo scelto
function chiudiTipo() { var l = $("#azTL2"); if (l && !l.hidden) { l.hidden = true; $("#azTB").setAttribute("aria-expanded", "false"); } }
function apriTipo() {
  var l = $("#azTL2"), cur = $('#azPL [data-f="tipo"]').value, g = [], h = "";
  TIPIU.forEach(function (t) { if (g.indexOf(t.g) < 0) g.push(t.g); });
  var op = function (t, d) { var on = t.k === cur; return '<button type="button" role="option" class="az-lo' + (on ? " on" : "") + '" data-tv="' + t.k + '" data-dv="' + d + '" aria-selected="' + on + '"><span class="az-ic">' + icoT(t.k, d) + "</span>" + esc(t.n) + "</button>"; };
  g.forEach(function (x) { h += '<div class="az-lg">' + esc(x) + "</div>" + TIPIU.filter(function (t) { return t.g === x; }).map(function (t) { return op(t, comm(t) ? PN.dir : ""); }).join(""); });
  l.innerHTML = h; l.hidden = false; $("#azTB").setAttribute("aria-expanded", "true"); var on = l.querySelector(".on"); if (on) { on.focus(); on.scrollIntoView({ block: "nearest" }); }
}
$("#azPL").addEventListener("click", function (e) {
  var cb = e.target.closest("[data-ctm]");
  if (cb) {
    if (cb.dataset.ctm === "new") { if (!PN.deal) { var er = $("#azErr"); er.textContent = "Scegli prima il deal: il nuovo contatto viene collegato a lui."; er.hidden = false; return; }
      apriNuovoContatto({ dealId: PN.deal, consentiNuovaAz: true, ok: function (k) { PN.ctm = "deal"; if (PN.cts.indexOf(k) < 0) PN.cts.push(k); ctRender(); agg(); } }); return; }
    PN.ctm = cb.dataset.ctm; ctRender(); posta(); return; }
  if (e.target.closest("#azEvt")) { PN.evt = !PN.evt; if (PN.evt) PN.aperto = false; rendiL(); var fe = PN.evt ? $('#olF [name="titolo"]') : $("#azEvt"); if (fe) fe.focus(); return; }   // 7/12: evento semplice in Outlook, nel pannello
  if (e.target.closest("#olAnn")) { fineEvento(); return; }
  if (e.target.closest("#azAdd") && roA(PN.deal)) { toast(MSG_ROA); return; }
  if (e.target.closest("#azAdd")) { PN.aperto = !PN.aperto; PN.evt = false; rendiL(); var tb = $(PN.aperto ? "#azTB" : "#azAdd"); if (tb) tb.focus(); return; }
  var sb = e.target.closest("[data-dirsw]");
  if (sb) { PN.dir = sb.dataset.dirsw; document.querySelectorAll("#azPL [data-dirsw]").forEach(function (x) { x.classList.toggle("on", x === sb); });
    var tk = $('#azPL [data-f="tipo"]').value; $('#azPL [data-f="dir"]').value = comm(T[tk] || T.nota) ? PN.dir : ""; chiudiTipo(); agg(); return; }
  if (e.target.closest("#azTB")) { if ($("#azTL2").hidden) apriTipo(); else chiudiTipo(); return; }
  var o = e.target.closest(".az-lo"); if (o) { var h = $('#azPL [data-f="tipo"]'); $('#azPL [data-f="dir"]').value = o.dataset.dv; h.value = o.dataset.tv; chiudiTipo(); h.dispatchEvent(new Event("change", { bubbles: true })); $("#azTB").focus(); }
});
$("#azPL").addEventListener("keydown", function (e) {   // Invio salva (nella descrizione: Ctrl+Invio, perché Invio va a capo)
  if (e.key !== "Enter" || e.isComposing || !inModulo()) return;
  var l0 = $("#azTL2"); if (l0 && !l0.hidden) return;
  var t = e.target, ok = (t.tagName === "INPUT" && t.dataset.f && /^(text|datetime-local|date|time|number)$/.test(t.type)) || (t.tagName === "TEXTAREA" && (e.ctrlKey || e.metaKey));
  if (ok) { e.preventDefault(); salvaForm(false); }
});
$("#azPL").addEventListener("keydown", function (e) {
  var l = $("#azTL2"); if (!l) return;
  if (e.target.id === "azTB" && (e.key === "ArrowDown" || e.key === "ArrowUp") && l.hidden) { e.preventDefault(); apriTipo(); return; }
  if (l.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudiTipo(); $("#azTB").focus(); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); var os = [].slice.call(l.querySelectorAll(".az-lo")), i = os.indexOf(document.activeElement); i = e.key === "ArrowDown" ? Math.min(os.length - 1, i + 1) : Math.max(0, i - 1); os[i].focus(); }
});
document.addEventListener("click", function (e) { if (!e.target.closest(".az-tp")) chiudiTipo(); });
function valori() { var v = {}; document.querySelectorAll("#azPL [data-f]").forEach(function (e) { v[e.dataset.f] = e.value; }); return v; }
function agg() {
  var v = valori(), t = T[v.tipo] || T.nota, q = fromLoc(v.quando), futura = q && q > adesso(), c = comm(t), out = v.dir === "out" || (!v.dir && c);
  var es0 = $('#azPL [data-f="esec"]'); if (es0 && PN.a && !PN.esT && (es0.value === "fatta" || es0.value === "pianificata")) es0.value = autoEs(q);
  var ck0 = $('#azPL [data-fchk="esec"]'); if (ck0 && es0) ck0.checked = es0.value === "fatta";
  if (es0) [].forEach.call(document.querySelectorAll('#azPL [data-esb]'), function (bt) { bt.classList.toggle("on", (bt.dataset.esb === "fatta") === (es0.value === "fatta")); });
  var w = function (n, on) { var e = $('#azPL [data-w="' + n + '"]'); if (e) e.hidden = !on; };
  w("dir", c); w("esec", !(c && v.dir === "in")); w("oggetto", !!t.og); w("mod", !!t.mod);
  var pb = $('#azPL [data-w="prec"]');   // azioni precedenti non gestite del deal: la nuova azione può gestirle (risponde a una ricevuta / conta come follow-up di un'uscita)
  if (pb) { var apl = !PN.a && v.dir !== "in" && PN.deal ? nonGestite(PN.deal).sort(ordDesc) : [], ulN = apl[0] || null;
    if (!apl.length) { pb.hidden = true; pb.innerHTML = ""; pb.dataset.h = ""; PN.suffAuto = ""; }
    else { var multi = apl.length > 1, open = !!PN.precOpen, nsel = 0, recSel = false, uno = null, ulOut = apl.filter(function (x) { return x.dir !== "in"; })[0] || null;   // preselezione: risposta = solo la ricevuta scelta; follow-up = solo l'ultima uscita non gestita
      var rows = apl.map(function (x) { var rec = x.dir === "in", sel = PN.precSel && PN.precSel[x.id] !== undefined ? PN.precSel[x.id] : (PN.chiudi ? x.id === PN.chiudi : x === ulOut), pv = (x.testo || x.oggetto || "").replace(/\s+/g, " ").trim().slice(0, 140); if (sel) { nsel++; uno = x; if (rec) recSel = true; }
        return '<div class="az-pr"><label class="az-swl' + (multi ? " az-ck" : "") + '"><input type="checkbox"' + (multi ? "" : ' role="switch"') + ' data-fprec="' + esc(x.id) + '"' + (sel ? " checked" : "") + ">" + (multi ? "" : "<i></i>") + '<span><b class="az-tg">' + (rec ? "Risposta a" : "Follow-up di") + ":</b> " + esc(etichetta(x) + " del " + fmt(x.quando)) + "</span></label>" + (pv ? '<div class="az-pt">' + esc(pv) + "</div>" : "") + "</div>"; }).join("");
      var sm = nsel === 0 ? "Nessuna azione selezionata" : nsel === 1 ? (uno.dir === "in" ? "Risposta a " : "Follow-up di ") + etichetta(uno) + " del " + fmt(uno.quando) : nsel + " azioni selezionate (su " + apl.length + ")";
      PN.suffAuto = PN.suff ? "" : nsel ? (recSel ? "Rispondi" : "Follow-up") : "";
      var hh2 = '<span class="az-pl">Gestisce le azioni precedenti</span>' + (multi ? '<div class="az-ps"><span class="az-sum">' + esc(sm) + '</span><button type="button" class="az-pv' + (open ? " on" : "") + '" data-fprecc aria-expanded="' + open + '">Cambia</button></div><div class="az-plist"' + (open ? "" : " hidden") + ">" + rows + "</div>" : rows);
      if (pb.dataset.h !== hh2) { pb.innerHTML = hh2; pb.dataset.h = hh2; } pb.hidden = false; } titolo(); }
  riempiStato(); var bi = $("#azTBi"); if (bi) { bi.innerHTML = v.tipo ? icoT(v.tipo, v.dir) : ""; $("#azTBn").textContent = v.tipo ? etTipo(t, v.dir) : TIPO0; $("#azTB").classList.toggle("vuoto", !v.tipo); }
  $("#azTL").textContent = v.tipo && (t.solo || t.desc) ? "Descrizione (obbligatoria)" : "Descrizione";
  $("#azSt").textContent = !q ? "" : futura && v.dir === "in" ? "Un'azione in entrata non può avere una data futura." : v.dir === "in" ? "Sarà registrata come ricevuta «in attesa di risposta»: si chiude con un Follow-up o un Fail." : futura ? "Con questa data sarà programmata: se scade senza essere fatta risulterà in ritardo." : v.esec === "fatta" ? (q.slice(0, 10) < oggi() ? "Data passata: sarà registrata come COMPLETATA e segnata come inserita retroattivamente." : "Sarà registrata come già COMPLETATA.") : (q.slice(0, 10) < oggi() ? "Data passata: sarà una cosa da fare già scaduta (in ritardo)." : "Sarà registrata come da fare.");
  posta();   // 11/12: colonna della mail
}
$("#azPL").addEventListener("input", function (e) { if (e.target.closest("#olF")) return;   /* 7/12: il modulo dell'evento Outlook si gestisce da sé (outlook.js) */ if (e.target.dataset.fchk || e.target.dataset.fprec) return; if (e.target.dataset.f === "esec") PN.esT = true; if (e.target.dataset.f === "ctn") PN.ctn = e.target.value; if (PN.retro || !$("#azRetro").hidden) { PN.retro = false; $("#azRetro").hidden = true; } if (e.target.dataset.f !== "deal") agg(); });
$("#azPL").addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-fprecc]"); if (!b) return; e.preventDefault(); PN.precOpen = !PN.precOpen; agg(); });
$("#azPL").addEventListener("change", function (e) { if (e.target.closest("#olF")) return;
  if (e.target.dataset && e.target.dataset.fprec) { PN.precSel = PN.precSel || {}; PN.precSel[e.target.dataset.fprec] = e.target.checked; agg(); return; }
  var ck = e.target.closest && e.target.closest("[data-fchk]"); if (ck) { if (ck.dataset.fchk === "esec") { var hh = $('#azPL [data-f="esec"]'); hh.value = ck.checked ? "fatta" : "pianificata"; PN.esT = true; } agg(); return; }
  if (e.target.matches("[data-ctc]")) { var v0 = e.target.value, i0 = PN.cts.indexOf(v0); if (e.target.checked && i0 < 0) PN.cts.push(v0); if (!e.target.checked && i0 >= 0) PN.cts.splice(i0, 1); posta(); return; }
  var f = e.target.dataset.f; if (f === "esec") PN.esT = true; if (f === "stato") PN.stSel = { deal: PN.deal, v: e.target.value };
  if (f === "tipo") { var t = T[e.target.value], d = $('#azPL [data-f="dir"]'); d.value = comm(t) ? PN.dir || "out" : ""; var er = $("#azErr"); if (er && /tipo/.test(er.textContent)) er.hidden = true; }   // 11/12: scelto il tipo, l'errore «Scegli il tipo.» sparisce
  if (f === "deal") { PN.deal = e.target.value; PN.ctm = null; PN.esT = false; ctInit({}); ctRender(); var dd = deal(PN.deal), as = $('#azPL [data-f="assegnata"]'); if (dd && as && !as.value) as.value = dd.resp || ""; titolo(); rendiR(); }
  agg();
});
var CFOK = false, FATTAOK = false;
function salvaForm(confermaRetro) {
  if (roA(PN.a ? PN.a.deal : PN.deal)) { toast(MSG_ROA); return false; }
  if (PN.a && mailAltrui(PN.a)) { toast(msgMail(PN.a)); return false; }
  var v = valori(), t = T[v.tipo], q = fromLoc(v.quando), err = "", m = $("#azErr"), a = PN.a; m.hidden = true; var did = a ? a.deal : v.deal || PN.deal;
  if (!did) err = "Scegli il deal: le azioni si registrano sempre su un deal."; else if (!t) err = "Scegli il tipo."; else if (!q) err = "Indica la data e l'ora."; else if ((t.solo || t.desc) && !v.testo.trim()) err = "Per questo tipo il testo è obbligatorio.";
  else if (PN.ctm === "new" && !(PN.ctn || "").trim()) err = "Scrivi il nome del nuovo contatto.";
  if (err) { m.textContent = err; m.hidden = false; nudge(pdlg); return; }
  var c = comm(t), dir = c ? (v.dir || "out") : "", futura = q > adesso(), g = q.slice(0, 10), passata = g < oggi() && (!a || a.quando.slice(0, 10) !== g);
  if (futura && (dir === "in" || v.esec === "fatta")) {
    var bb = $("#azRetro"); bb.innerHTML = "<p><strong>" + (dir === "in" ? "Un'azione in entrata non può essere futura." : "Un'azione futura non può essere già COMPLETATA.") + "</strong><br>" + (dir === "in" ? "Una comunicazione in entrata l'hai già ricevuta, quindi la sua data è oggi o precedente." : "Una cosa con data futura è DA FARE, non COMPLETATA.") + " Per registrarla così devi cambiare la data: oggi o una data passata.</p><div class=\"sosp-btns\"><button type=\"button\" class=\"primary\" id=\"azBlkOk\">Imposta ad adesso</button><button type=\"button\" id=\"azRetroNo\">Cambia la data</button></div>"; bb.hidden = false; bb.scrollIntoView({ block: "nearest" }); nudge(pdlg); return;
  }
  var compPas = dir !== "in" && v.esec === "fatta" && g < oggi() && (!a || a.esec !== "fatta");   // 7/12 (Paolo): completata nel passato, nuova o da fare → completata. Un solo avviso, che vale anche come conferma della data passata e di «già COMPLETATA» (prima i due avvisi si rimandavano l'uno all'altro)
  if (compPas && !confermaRetro && !FATTAOK) {
    var cb = $("#azRetro"); cb.innerHTML = "<p><strong>Stai per salvare questa azione come COMPLETATA nel passato, il " + esc(it(g)) + ". Sei sicuro?</strong><br>" + (a ? "" : "Un'azione completata non compare più tra quelle da gestire. ") + "Data e ora di oggi restano nel registro come momento in cui l'hai segnata.</p><div class=\"sosp-btns\"><button type=\"button\" class=\"primary\" id=\"azCpSi\">Sì, completata il " + esc(it(g)) + "</button><button type=\"button\" id=\"azCpOggi\">No, completata oggi</button><button type=\"button\" id=\"azRetroNo\">Cambia la data</button></div>"; cb.hidden = false; cb.scrollIntoView({ block: "nearest" }); nudge(pdlg); return;
  }
  if (!a && dir !== "in" && v.esec === "fatta" && !FATTAOK) {   // nuova azione segnata come già fatta: chiede conferma
    var fb = $("#azRetro"); fb.innerHTML = "<p><strong>Hai segnato l'azione come già COMPLETATA.</strong><br>Un'azione fatta non compare più tra quelle da gestire. Se devi ancora farla, lasciala «DA FARE».</p><div class=\"sosp-btns\"><button type=\"button\" class=\"primary\" id=\"azFattaSi\">S\u00ec, \u00e8 gi\u00e0 COMPLETATA</button><button type=\"button\" id=\"azFattaNo\">No, segna DA FARE</button></div>"; fb.hidden = false; fb.scrollIntoView({ block: "nearest" }); nudge(pdlg); return;
  }
  if (passata && !confermaRetro && !(a && a.retro)) {
    var rb = $("#azRetro"); rb.innerHTML = "<p><strong>Stai registrando un'azione con data passata (" + esc(it(g)) + ").</strong><br>Verrà salvata come <b>inserita retroattivamente</b>, con data e ora di oggi nel registro. Vuoi continuare?</p><div class=\"sosp-btns\"><button type=\"button\" class=\"primary\" id=\"azRetroSi\">Sì, registra</button><button type=\"button\" id=\"azRetroNo\">Cambia la data</button></div>"; rb.hidden = false; rb.scrollIntoView({ block: "nearest" }); nudge(pdlg); return;
  }
  var fq = !!a && a.esec !== "fatta" && v.esec === "fatta" && servSeguito(a);   // da fare → fatta dal modulo: stesso avviso e stesso follow-up proposto
  if (fq && !CFOK) { confermaFatta(a, function () { CFOK = true; try { salvaForm(confermaRetro); } finally { CFOK = false; } }, function () {}); return; }
  var d = deal(did), ct = ctValori();
  var base = { att: v.att ? Math.min(998, Math.max(1, parseInt(v.att, 10) || 1)) : 999, tipo: v.tipo, dir: dir, quando: q, deal: did, ct: ct, az: d ? d.az : [], assegnata: v.assegnata, oggetto: t.og ? v.oggetto.trim() : "", mod: t.mod ? v.mod : "", testo: v.testo.trim(), esec: dir === "in" ? "fatta" : (v.esec || autoEs(q)) };
  if (passata) { base.retro = true; base.retroIl = adesso(); }
  if (PN.posta) base.posta = PN.posta;   // 18/12: la mail appena mandata (o messa in bozza o programmata) dal CRM
  var s = istantanea(), dopo = null, stN = !a ? v.stato : "", stCur = !a && stN ? API.statiDeal(did).cur : "";
  if (a) {
    var p = base; p.datAuto = false; if (PN.rimanda) p.riprog = (a.riprog || 0) + 1; if (v.esec === "fatta" && a.esec !== "fatta") { p.eseguita = adesso(); if (a.quando && q.slice(0, 10) !== a.quando.slice(0, 10)) p.prev = a.quando; }   /* 7/12: completata in un altro giorno da quello previsto: la data prevista resta in prev */ if (v.esec !== "fatta") p.eseguita = "";
    mod(a, p);
  } else {
    var n = aggiungi(Object.assign(base, { eseguita: base.esec === "fatta" ? adesso() : "", olEv: PN.olEv || "" }));   // olEv: nata da un evento Outlook   // 7/12: eseguita = quando è stata segnata completata (la data dell'azione è «quando»)
  }
  if (!a && dir !== "in" && n) { var lg = []; [].slice.call(document.querySelectorAll('#azPL [data-fprec]')).filter(function (c) { return c.checked; }).forEach(function (c) { var x = azione(c.dataset.fprec); if (!x) return; lg.push(x.id); }); if (lg.length) mod(n, { lega: lg }); }
  PN.chiudi = ""; PN.precSel = {}; PN.olEv = ""; PN.posta = null; PN.tpre = ""; PN.espre = ""; PN.ctpre = []; PN.a = null; PN.rimanda = false; PN.retro = false; PN.tipo = v.tipo; PN.deal = did; PN.aperto = false; PN.ctm = null; PN.esT = false; rendiL(); ridisegnaTutto(); titolo();
  toast(a ? "Azione aggiornata" : futura ? "Cosa da fare registrata" : passata ? "Azione registrata come retroattiva" : "Azione registrata", function () { ripristina(s); });
  PN.stSel = null; if (dopo) apriRisposta(dopo.a, dopo.k);
  if (stN && stN !== stCur) API.sposta(did, stN);
  if (fq && a) chiediSeguito(azione(a.id));
}
$("#azP").addEventListener("click", function (e) {
  if (e.target.closest("#azSalva, #azSalva2")) salvaForm(false); else if (e.target.closest("#azScSi")) { PN.snap = istSnap(); pdlg.close(); } else if (e.target.closest("#azScNo")) { $("#azRetro").hidden = true; } else if (e.target.closest("#azScSalva")) { $("#azRetro").hidden = true; salvaForm(false); } else if (e.target.closest("#azChiudi")) { PN.aperto = false; rendiL(); var ab = $("#azAdd"); if (ab) ab.focus(); }
  else if (e.target.closest("#azBlkOk")) { var qf2 = $('#azPL [data-f="quando"]'), ef = $('#azPL [data-f="esec"]'); if (qf2) qf2.value = toLoc(adesso()); if (ef) ef.value = "fatta"; $("#azRetro").hidden = true; agg(); }
  else if (e.target.closest("#azFattaSi")) { FATTAOK = true; try { salvaForm(false); } finally { FATTAOK = false; } }
  else if (e.target.closest("#azCpSi")) { $("#azRetro").hidden = true; PN.retro = true; FATTAOK = true; try { salvaForm(true); } finally { FATTAOK = false; } }   // 7/12: completata nel passato, confermata
  else if (e.target.closest("#azCpOggi")) { var qo = $('#azPL [data-f="quando"]'); if (qo) qo.value = toLoc(adesso()); $("#azRetro").hidden = true; agg(); FATTAOK = true; try { salvaForm(false); } finally { FATTAOK = false; } }   // 7/12: «No, completata oggi»
  else if (e.target.closest("#azFattaNo")) { var he = $('#azPL [data-f="esec"]'), ce = $('#azPL [data-fchk="esec"]'); if (he) he.value = "pianificata"; if (ce) ce.checked = false; PN.esT = true; $("#azRetro").hidden = true; agg(); salvaForm(false); }
  else if (e.target.closest("#azRetroSi")) { PN.retro = true; salvaForm(true); } else if (e.target.closest("#azRetroNo")) { $("#azRetro").hidden = true; var qf = $('#azPL [data-f="quando"]'); if (qf) qf.focus(); }
  else if (e.target.closest("[data-dbx]") && PN.deal) { var bd = e.target.closest("[data-dbx]"), kk = bd.dataset.dbx; if (bd.disabled) return;
    gestisciDeal(PN.deal, kk); }
  else if (e.target.closest("#azNuova")) { PN.a = null; PN.rimanda = false; PN.aperto = true; PN.ctm = null; PN.esT = false; rendiL(); }
  else if (e.target.closest("#azAnn") && PN.a) { eliminaAzione(PN.a, function () { PN.a = null; PN.aperto = false; PN.ctm = null; PN.esT = false; rendiL(); }); }   // dal 29/11 chiede il motivo (come dal tasto destro)
  else if (e.target.id === "azMA") { PN.ann = e.target.checked; rendiR(); }
});
$("#azP").addEventListener("change", function (e) { if (e.target.closest("#olF")) return;   // attesa massima: l'interruttore accende o spegne i giorni (spenta = campo vuoto, salvata come 999)
  if (e.target.id === "azAttOn") { var na = $('#azPL [data-f="att"]'); if (na) { if (e.target.checked) { na.disabled = false; na.value = na.dataset.prev || 7; na.focus(); } else { na.dataset.prev = na.value; na.value = ""; na.disabled = true; } } return; }
 if (e.target.matches && e.target.matches("[data-azas]")) { var as = $('#azPL [data-f="assegnata"]'); if (as) as.value = e.target.value; return; } if (e.target.id === "azMA") { PN.ann = e.target.checked; rendiR(); } });


/* ---- «Nuovo contatto» e «Nuova azienda» al volo (da un'azione).
   Regole: il contatto nasce già collegato al deal; l'azienda si sceglie o si crea (solo campi essenziali, nessun contatto);
   dal popup azienda non si va oltre, e un contatto nato per una azienda nuova non può crearne altre (azFissa / consentiNuovaAz). */
var ANA = window.CRM_ANAG, ncD = $("#ncD"), ncF = $("#ncF"), naD = $("#naD"), naF = $("#naF"), NC = null;
if (ANA) { makeDraggable(ncD); makeDraggable(naD); $("#ncX").innerHTML = icon("x"); $("#naX").innerHTML = icon("x"); ncD.tryClose = function () { ncD.close(); }; naD.tryClose = function () { naD.close(); }; }
function ncDisegna(msg) {
  var d = deal(NC.dealId), az = d ? d.az.slice() : [], tutte = ANA.aziende(), altre = tutte.filter(function (x) { return az.indexOf(x[0]) < 0; });
  var v = NC.v || {}, selAz = NC.azFissa ? NC.azFissa : (v.az !== undefined ? v.az : (az[0] || ""));
  var optAz = function (k, n) { return '<option value="' + esc(k) + '"' + (k === selAz ? " selected" : "") + ">" + esc(n) + "</option>"; };
  var campoAz = NC.azFissa ? '<label>Azienda<input type="text" value="' + esc(NC.azFissaNome || NC.azFissa) + '" disabled></label>' :
    '<label>Azienda<select name="az">' + (NC.nuovaAz ? '<option value="__nuova" selected>' + esc(NC.nuovaAz.nome) + " (nuova)</option>" : "") + (az.length ? '<optgroup label="Aziende del deal">' + az.map(function (k) { return optAz(k, (tutte.filter(function (x) { return x[0] === k; })[0] || [k, k])[1]); }).join("") + "</optgroup>" : "") +
    '<option value=""' + (!selAz && !NC.nuovaAz ? " selected" : "") + ">— nessuna —</option>" +
    '<optgroup label="Altre aziende">' + altre.map(function (x) { return optAz(x[0], x[1]); }).join("") + "</optgroup>" + (NC.consentiNuovaAz ? '<option value="__crea">+ ' + (NC.nuovaAz ? "Modifica la nuova azienda…" : "Nuova azienda…") + "</option>" : "") + "</select></label>";
  ncF.innerHTML = '<label>Deal<input type="text" value="' + esc(d ? d.titolo : "") + '" disabled></label>' +
    '<div class="due"><label>Nome<input type="text" name="nome" value="' + esc(v.nome || "") + '"></label><label>Cognome<input type="text" name="cognome" value="' + esc(v.cognome || "") + '"></label></div>' + campoAz +
    '<label>Ruolo<input type="text" name="ruolo" value="' + esc(v.ruolo || "") + '" placeholder="Facoltativo"></label><p class="hint">Il contatto viene aggiunto ai contatti del deal. Gli altri dati si completano poi nell\'area Contatti.</p>' +
    '<p class="sosp-err" id="ncErr" role="alert"' + (msg ? "" : " hidden") + ">" + esc(msg || "") + '</p><div class="buttons"><span class="spacer"></span><button type="button" id="ncAnn">Annulla</button><button type="submit" class="primary">Crea contatto</button></div>';
}
function ncLeggi() { var E = ncF.elements, v = { nome: E.nome.value, cognome: E.cognome.value, ruolo: E.ruolo.value }; if (E.az) v.az = E.az.value; return v; }
function apriNuovoContatto(o) {
  if (!ANA) return; NC = { dealId: o.dealId, ok: o.ok, azFissa: o.azFissa || "", azFissaNome: o.azFissaNome || "", consentiNuovaAz: o.azFissa ? false : o.consentiNuovaAz !== false, nuovaAz: null, v: {} };
  ncDisegna(""); ncD.style.left = ncD.style.top = ""; ncD.classList.add("center"); openDialog(ncD); var f = ncF.elements.nome; if (f) f.focus();
}
ncF.addEventListener("change", function (e) {
  if (e.target.name === "az" && e.target.value === "__crea") { NC.v = ncLeggi(); NC.v.az = NC.nuovaAz ? "__nuova" : ""; apriNuovaAzienda(); }
});
ncF.addEventListener("click", function (e) { if (e.target.id === "ncAnn") ncD.close(); });
$("#ncX").addEventListener("click", function () { ncD.close(); });
ncF.addEventListener("submit", function (e) {
  e.preventDefault(); var v = ncLeggi(), d = deal(NC.dealId), err = "";
  if (!v.nome.trim() && !v.cognome.trim()) err = "Scrivi almeno il nome o il cognome."; else if (v.az === "__crea") err = "Scegli l'azienda o creane una nuova.";
  else if (ANA.trovaCt(v.nome.trim(), v.cognome.trim())) err = "Esiste già un contatto con questo nome: sceglilo dall'elenco dei contatti.";
  if (err) { NC.v = v; var m = $("#ncErr"); m.textContent = err; m.hidden = false; nudge(ncD); return; }
  var kA = NC.azFissa || v.az || ""; if (v.az === "__nuova" && NC.nuovaAz) kA = ANA.creaAzienda(Object.assign({ origine: d ? d.origine : "", resp: d ? d.resp : "" }, NC.nuovaAz));
  var kC = ANA.creaContatto({ nome: v.nome, cognome: v.cognome, azienda: kA, ruolo: v.ruolo, origine: d ? d.origine : "", resp: d ? d.resp : "" });
  API.aggiungiAlDeal(NC.dealId, "ct", kC); if (kA) API.aggiungiAlDeal(NC.dealId, "az", kA);
  var ok = NC.ok; ncD.close(); API.rischeda(); if (ok) ok(kC); toast("Contatto «" + kC + "» creato e aggiunto al deal" + (v.az === "__nuova" ? " (con la nuova azienda)" : ""));
});
function apriNuovaAzienda() {
  var d = deal(NC.dealId), n = NC.nuovaAz || {};
  naF.innerHTML = '<label>Deal<input type="text" value="' + esc(d ? d.titolo : "") + '" disabled></label><label>Nome dell\'azienda<input type="text" name="nome" value="' + esc(n.nome || "") + '"></label>' +
    '<div class="due"><label>Tipo<select name="tipo">' + opts(ANA.tipiAz, n.tipo || "", "—") + '</select></label><label>Settore<input type="text" name="settore" value="' + esc(n.settore || "") + '"></label></div>' +
    '<div class="due"><label>Città<input type="text" name="citta" value="' + esc(n.citta || "") + '"></label><label>Sito web<input type="text" name="sito" value="' + esc(n.sito || "") + '"></label></div>' +
    '<p class="hint">L\'azienda viene creata quando salvi il contatto. Contatti e altri dati si aggiungono poi dall\'area Aziende.</p><p class="sosp-err" id="naErr" role="alert" hidden></p>' +
    '<div class="buttons"><span class="spacer"></span><button type="button" id="naAnn">Annulla</button><button type="submit" class="primary">Usa questa azienda</button></div>';
  naD.style.left = naD.style.top = ""; naD.classList.add("center"); openDialog(naD); naF.elements.nome.focus();
}
function naChiudi() { naD.close(); if (ncD.open) { NC.v.az = NC.nuovaAz ? "__nuova" : (NC.v.az === "__crea" ? "" : NC.v.az); ncDisegna(""); } }
naF.addEventListener("click", function (e) { if (e.target.id === "naAnn") naChiudi(); });
$("#naX").addEventListener("click", naChiudi);
naF.addEventListener("submit", function (e) {
  e.preventDefault(); var E = naF.elements, nome = E.nome.value.trim(), m = $("#naErr");
  if (!nome) { m.textContent = "Scrivi il nome dell'azienda."; m.hidden = false; nudge(naD); return; }
  var ex = ANA.trovaAz(nome); if (ex) { m.textContent = "Esiste già l'azienda «" + ex + "»: scegliela dall'elenco."; m.hidden = false; nudge(naD); return; }
  NC.nuovaAz = { nome: nome, tipo: E.tipo.value, settore: E.settore.value.trim(), citta: E.citta.value.trim(), sito: E.sito.value.trim() }; NC.v.az = "__nuova"; naD.close(); ncDisegna("");
});

/* ---- clic su pulsanti: valgono nella scheda deal e nell'area Azioni */
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-az-act]"); if (b) { e.preventDefault(); if (b.dataset.azAct === "collega") { var rb = b.getBoundingClientRect(); menuCollega({ preventDefault: function () {}, clientX: rb.left, clientY: rb.bottom + 2 }, azione(b.dataset.azId)); return; } if (b.dataset.azAct === "modifica" && b.closest(".az-m")) apriForm({ id: b.dataset.azId, modifica: true }); else agisci(b.dataset.azAct, b.dataset.azId); return; }   // matita dalla scheda del deal: si apre già in modifica
  var tp = e.target.closest("#azP .az-r[data-azr]");   // storico del pannello azione: clic sulla tessera = apre quell'azione (in visualizzazione; la matita del titolo abilita la modifica)
  if (tp && !e.target.closest("button, input, label, select, textarea, a")) { var at = azione(tp.dataset.azr); if (at && at.deal) { if (sporco()) { nudge(pdlg); return; } apriPannello(at.deal, { id: at.id }); } return; }
  b = e.target.closest("[data-az-open]"); if (b) { e.preventDefault(); var ao = azione(b.dataset.azOpen); if (ao && ao.deal) apriPannello(ao.deal, { id: ao.id }); return; }
  b = e.target.closest("[data-az-panel]"); if (b) { e.preventDefault(); apriPannello(b.dataset.azPanel); }
});

/* =====================================================================
   Area «Azioni»: Agenda · Settimana · Mese. L'Agenda ha due colonne (Da gestire · Gestite), ciascuna divisa per giorno.
   Barra comune a tutte le viste: navigazione · filtri · «Mostra solo azioni ancora da gestire» / «Mostra anche azioni future».
   ===================================================================== */
var az2On = false, AZ2 = { vis: "tutto", fs: [], fut: 0, cat: "", vista: "ag", ref: oggi(), chiusi: {}, aperti: {}, m: { dafare: 1, attesa: 1, fatta: 1 }, ass: "", pip: "", stato: "", gruppo: "", tipo: "", dir: "", esito: "", q: "" }, MAXC = 150;
try { var s2 = JSON.parse(localStorage.getItem("crm_az2") || "{}"); /* 29/11, decisione di Paolo: l'area Azioni si apre sempre su Agenda (la vista salvata non si rilegge; in futuro sarà una scelta dell'utente) */ var VF = ["oggi", "scadute", "senza", "seguito"]; if (Array.isArray(s2.fs)) AZ2.fs = s2.fs.filter(function (x) { return VF.indexOf(x) >= 0; }); else if (VF.indexOf(s2.ft) >= 0) AZ2.fs = [s2.ft]; if (s2.v3 === 1) { AZ2.fut = s2.fut ? 1 : 0; AZ2.vis = s2.vis === "task" ? "task" : "tutto"; } if (s2.m) { AZ2.m = { dafare: s2.m.dafare === 0 || s2.m.dafare === false ? 0 : 1, attesa: s2.m.attesa === 0 || s2.m.attesa === false ? 0 : 1, fatta: s2.m.fatta === 0 || s2.m.fatta === false ? 0 : 1 }; if (!AZ2.m.dafare && !AZ2.m.attesa && !AZ2.m.fatta) AZ2.m = { dafare: 1, attesa: 1, fatta: 1 }; } } catch (e) {}
function salva2() { try { localStorage.setItem("crm_az2", JSON.stringify({ vista: AZ2.vista, m: AZ2.m, fut: AZ2.fut, vis: AZ2.vis, fs: AZ2.fs, v3: 1 })); } catch (e) {} }
var GG2 = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"];
function d2(sd) { var p = sd.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function lun2(sd) { var x = d2(sd); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return isoD(x); }
function cap2(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
function col2(a) { return bk(a); }
function colAg(a) { var k = col2(a); return k === "fatta" && manca(a) ? "seguito" : k; }   // colonna dell'Agenda: le fatte senza follow-up stanno a sinistra, in «Fatte» solo quelle gestite   // colonna dell'Agenda: le ricevute da rispondere stanno in «In attesa»
function bk(a) { var f = fase(a); if (inAp(a)) return "attesa"; return f === "fatta" || progr(a) ? "fatta" : "dafare"; }   // «In attesa» = solo ricevute aperte (dall'esterno); «Da fare» = solo azioni in uscita
var FT = [["tutte", "Tutte"], ["oggi", "In scadenza oggi"], ["scadute", "Scadute"], ["senza", "Senza risposta"], ["seguito", "Senza follow-up"]];
function pf(a, f) { var k = colAg(a); return f === "tutte" ? true : f === "oggi" ? k === "dafare" && !!a.quando && a.quando.slice(0, 10) === oggi() : f === "scadute" ? (ritardo(a) || ferma(a)) : f === "senza" ? k === "attesa" : f === "seguito" ? k === "seguito" : true; }   // filtri comuni ad Agenda, Settimana e Mese
function ftOk(a) { return !AZ2.fs.length || AZ2.fs.some(function (f) { return pf(a, f); }); }   // filtri combinabili (somma); nessuno acceso = Tutte
function lista2(noFt) {
  var q = AZ2.q.toLowerCase(), n = adesso(), ag = AZ2.vista === "ag";
  return tutte().filter(function (a) {
    var f = fase(a), d = a.deal ? deal(a.deal) : null; if (a.deal && !d) return false; if (a.tipo === "forz") return false; if ((bk(a) !== "fatta" || progr(a)) && chiuso(d)) return false;   // l'Agenda è per il lavoro da fare: le forzature stanno solo nello storico del deal
    if (!AZ2.fut && a.quando && a.quando.slice(0, 10) > oggi()) return false;   // «Mostra anche azioni future», uguale nelle tre viste
    if (!ag && AZ2.vis === "task" && colAg(a) === "fatta") return false;   // «Mostra solo azioni ancora da gestire»
    if (!ag && !noFt && !ftOk(a)) return false;   // in Agenda il filtro agisce sulla sola colonna «Da gestire» (vedi ag2)
    if (AZ2.ass && (AZ2.ass === "__n" ? a.assegnata : a.assegnata !== AZ2.ass)) return false;
    if (AZ2.cat && (!d || !d.pl.some(function (x) { return API.categoria(x) === AZ2.cat; }))) return false;   // 29/11: Categoria della pipeline; i «Non assegnati» non hanno categoria
    if (AZ2.pip && (!d || d.pl.indexOf(AZ2.pip) < 0)) return false;
    // «Tutte» include anche i deal «Non assegnati» (per ora la maggior parte dei deal importati lo è); la regola «Tutte li esclude» tornerà quando saranno assegnati
    if (AZ2.stato && (!d || API.stato(d, pipDi(d)) !== AZ2.stato)) return false;
    if (AZ2.gruppo && T[a.tipo].g !== AZ2.gruppo) return false; if (AZ2.tipo && a.tipo !== AZ2.tipo) return false; if (AZ2.dir && a.dir !== AZ2.dir) return false;   // 29/11: Tipo in tutte e tre le viste; il filtro Esito non c'è più
    if (q && testoCerca2(a, d).toLowerCase().indexOf(q) < 0) return false;
    return true; });
}
/* «Cerca per» dell'area Azioni (29/11): come nei Deal, riparte da «Tutto» a ogni apertura; vale per Agenda, Settimana e Mese */
var SC2 = "tutto", PH2 = { tutto: "Cerca in tutto…", deal: "Cerca un deal…", azienda: "Cerca un'azienda…", contatto: "Cerca un contatto…", testo: "Cerca nel testo…", cat: "Cerca una categoria…", pip: "Cerca una pipeline…" };
function testoCerca2(a, d) { var pl = d ? d.pl : [];
  return SC2 === "deal" ? (d ? d.titolo : "") : SC2 === "azienda" ? (d ? d.az.join(" ") : "") : SC2 === "contatto" ? contatti(a).join(" ") : SC2 === "testo" ? a.oggetto + " " + a.testo : SC2 === "cat" ? pl.map(function (p) { return API.categoria(p); }).join(" ") : SC2 === "pip" ? pl.join(" ")
    : etichetta(a) + " " + a.testo + " " + a.oggetto + " " + (d ? d.titolo + " " + d.az.join(" ") : "") + " " + contatti(a).join(" ") + " " + a.assegnata; }
function filtri2() {   // barra comune: filtri + due spunte, nella stessa posizione in Agenda, Settimana e Mese
  var lc = lista2(true), c = {}, ag = AZ2.vista === "ag", on = function (k) { return k === "tutte" ? !AZ2.fs.length : AZ2.fs.indexOf(k) >= 0; };
  FT.forEach(function (f) { c[f[0]] = 0; });
  lc.forEach(function (a) { if (ag && colAg(a) === "fatta") return; FT.forEach(function (f) { if (pf(a, f[0])) c[f[0]]++; }); });
  var att = AZ2.fs.slice(), nomeF = function (k) { return FT.filter(function (f) { return f[0] === k; })[0][1]; }, tot = lc.filter(function (a) { return !(ag && colAg(a) === "fatta") && ftOk(a); }).length;
  var lab = !att.length ? "Tutte" : att.length === 1 ? nomeF(att[0]) : att.length + " filtri";   // 29/11: i filtri stanno in una tendina, sempre nella stessa posizione delle tre viste
  return '<span class="az2-fg"><span class="az2-fdd"><button type="button" class="az2-fbtn" data-ag="fmenu" aria-haspopup="true" aria-expanded="' + (AZ2.fOpen ? "true" : "false") + '" title="' + esc(att.length ? att.map(nomeF).join(", ") : "Tutte le azioni") + '">' + icon("filter", "ic") + '<span class="lab">' + esc(lab) + '</span><b class="n">' + tot + "</b>" + icon("down", "ic chev") + "</button>" +
    '<span class="az2-fmenu"' + (AZ2.fOpen ? "" : " hidden") + '><span class="az2-fl" role="group" aria-label="Filtra le azioni">' + FT.map(function (f) { return '<button type="button" role="checkbox" class="az2-f f-' + f[0] + (on(f[0]) ? " on" : "") + '" aria-checked="' + (on(f[0]) ? "true" : "false") + '" data-agf="' + f[0] + '"><i class="cb"></i><span>' + f[1] + '</span><b class="n">' + c[f[0]] + "</b></button>"; }).join("") + "</span></span></span>" +
    '<span class="az2-tg"><button type="button" class="az2-fut" role="switch" aria-checked="' + (AZ2.vis === "task" ? "true" : "false") + '" data-ag="vis" title="Mostra solo azioni ancora da gestire"><i></i><span class="lg">Mostra solo azioni ancora da gestire</span><span class="sh">Solo da gestire</span></button><button type="button" class="az2-fut" role="switch" aria-checked="' + (AZ2.fut ? "true" : "false") + '" data-ag="fut" title="Mostra anche azioni future"><i></i><span class="lg">Mostra anche azioni future</span><span class="sh">Anche future</span></button></span>' + (window.CRM_OUTLOOK ? CRM_OUTLOOK.selettore(AZ2.vista) : "") + "</span>";   // 6/12 (voce 72): Solo task / Tutti gli impegni (outlook.js)
}
function lato2() {   // 29/11: stessi filtri, nello stesso ordine, in Agenda, Settimana e Mese (Esito tolto, Tipo anche in Agenda, Categoria nuova)
  var ut = API.utenti().map(function (u) { return u.nome; }), gruppi = []; TIPI.forEach(function (t) { if (gruppi.indexOf(t.g) < 0) gruppi.push(t.g); });
  var pips = API.pipeline(), cats = []; pips.forEach(function (p) { var c = API.categoria(p); if (c && cats.indexOf(c) < 0) cats.push(c); });
  if (AZ2.cat && cats.indexOf(AZ2.cat) < 0) AZ2.cat = "";
  var pipC = AZ2.cat ? pips.filter(function (p) { return API.categoria(p) === AZ2.cat; }) : pips; if (AZ2.pip && pipC.indexOf(AZ2.pip) < 0) AZ2.pip = "";
  var stati = AZ2.pip ? API.stati(AZ2.pip) : []; if (AZ2.stato && stati.indexOf(AZ2.stato) < 0) AZ2.stato = "";
  var tipi = TIPI.filter(function (t) { return !AZ2.gruppo || t.g === AZ2.gruppo; }); if (AZ2.tipo && !tipi.some(function (t) { return t.k === AZ2.tipo; })) AZ2.tipo = "";
  var sel = function (id, l, v, o, first) { return "<label>" + l + '<select data-fz2="' + id + '">' + opts(o, v, first) + "</select></label>"; };
  $("#azSide2").innerHTML = (window.CRM_OUTLOOK && CRM_OUTLOOK.pannello ? CRM_OUTLOOK.pannello(AZ2.vista) : "") +   // 10/12 (voce 72): pannello «Calendari» di Outlook (outlook.js), in Settimana e Mese
    '<h2>Filtri</h2><div class="stack">' + sel("ass", "Assegnata a", AZ2.ass, [["__n", "— nessuno —"]].concat(ut), "Tutti") + sel("cat", "Categoria", AZ2.cat, cats, "Tutte") + sel("pip", "Pipeline", AZ2.pip, pipC, "Tutte") + (stati.length ? sel("stato", "Status del deal", AZ2.stato, stati, "Tutti") : "") +
    sel("gruppo", "Canale", AZ2.gruppo, gruppi, "Tutti") + sel("tipo", "Tipo", AZ2.tipo, tipi.map(function (t) { return [t.k, (AZ2.gruppo ? "" : t.g + " · ") + t.n]; }), "Tutti") + sel("dir", "Direzione", AZ2.dir, [["out", "In uscita"], ["in", "In entrata"]], "Tutte") +
    '<button id="az2Azz" class="ghost">Azzera filtri</button></div>';
}
function chip2(a) {   // Settimana e Mese: icona a sinistra, testo a sinistra: ora · prospect · pipeline · azione
  if (a.ol) return CRM_OUTLOOK.chip(a);   // 4/12 (voce 72): evento del calendario Outlook (outlook.js), non è un'azione
  var d = a.deal ? deal(a.deal) : null, b = bk(a), ora = a.quando && !senzaOra(a) ? a.quando.slice(11, 16) + " " : "";
  var cls = ritardo(a) || ferma(a) ? "ritardo" : b === "attesa" ? "az2-att" : b === "dafare" ? "" : "fatta", tx = (d ? esc(d.titolo) : esc(etichetta(a)));
  return '<button type="button" class="ev az2-ev ' + cls + '" data-azid="' + esc(a.id) + '" title="' + esc(etichetta(a) + " · " + (d ? d.titolo + " · " + pipDi(d) : "") + (a.testo ? " · " + a.testo.slice(0, 100) : "")) + '">' + icoA(a) + "<span>" + ora + "<b>" + tx + "</b>" + (d ? " · " + esc(pipDi(d)) + " · " + esc(etichetta(a)) : "") + "</span></button>";
}
function senzaOra(a) { if (a.ol) return !!a.ev.tutto; var h = a.quando ? a.quando.slice(11, 16) : ""; return !h || h === "00:00" || h === "23:00"; }   // 00:00 = solo la data; 23:00 = orario segnaposto delle vecchie azioni senza data
function sett2(l) {   // Settimana: fasce orarie 7–23 con scorrimento; azioni impilate nella loro ora; «Senza orario» in cima, «Prima delle 7» chiusa
  var da = lun2(AZ2.ref), x0 = d2(da), x1 = d2(plus(da, 6)), ml = function (x) { return x.toLocaleDateString("it-IT", { month: "long" }); }, t0 = oggi(), n = adesso(), nowH = +n.slice(11, 13), nowM = +n.slice(14, 16), per = {}, days = [], LIM = 3;
  var tit = x0.getMonth() === x1.getMonth() ? x0.getDate() + " – " + x1.getDate() + " " + ml(x1) + " " + x1.getFullYear() : x0.getDate() + " " + ml(x0) + " – " + x1.getDate() + " " + ml(x1) + " " + x1.getFullYear();
  for (var i = 0; i < 7; i++) days.push(plus(da, i));
  if (window.CRM_OUTLOOK) l = (CRM_OUTLOOK.modo() === "mio" ? [] : l).concat(CRM_OUTLOOK.eventi(days[0], days[6]));   /* 7/12 (Paolo): «Solo il mio calendario» = senza le azioni */   // 4/12 (voce 72): eventi del calendario Outlook accanto alle azioni
  l.forEach(function (a) { var g = a.quando ? a.quando.slice(0, 10) : ""; if (g < days[0] || g > days[6]) return; var c = per[g] = per[g] || { s: [], p: [], h: {} };
    if (senzaOra(a)) c.s.push(a); else { var hh = +a.quando.slice(11, 13); if (hh < 7) c.p.push(a); else (c.h[hh] = c.h[hh] || []).push(a); } });
  var ordq = function (p, q) { return (p.quando || "") < (q.quando || "") ? -1 : 1; }, get = function (g, k) { return (per[g] && per[g][k] || []).slice().sort(ordq); };
  var celle = function (arr, key) { var ap = !!AZ2.aperti[key], vis = ap ? arr : arr.slice(0, LIM); return vis.map(chip2).join("") + (arr.length > LIM ? '<button type="button" class="altri" data-az2-esteso="' + key + '">' + (ap ? "Meno" : "+" + (arr.length - LIM) + " altri") + "</button>" : ""); };
  var totP = 0; days.forEach(function (g) { totP += get(g, "p").length; });
  var h = '<div class="wk"><div class="wk-top"><div class="cal-bar"><button class="icon az2-fr" data-c2="prev" aria-label="Precedente">' + icon("chevL") + '</button><button data-c2="oggi">Oggi</button><button class="icon az2-fr" data-c2="next" aria-label="Successivo">' + icon("chevR") + '</button>' + filtri2() + '<h3 class="tit">' + esc(tit) + '</h3></div><div class="wk-hd"><span></span>' +
    days.map(function (g, i) { var x = d2(g); return '<div class="wk-dh' + (g === t0 ? " oggi" : "") + '"><span class="d">' + GG2[i] + '</span><span class="num">' + x.getDate() + '</span><button type="button" class="icon piu" data-az2-new="' + g + '" aria-label="Nuova azione il ' + it(g) + '" title="Nuova azione il ' + it(g) + '">' + icon("plus") + "</button></div>"; }).join("") + '</div></div><div class="wk-body">';
  h += '<div class="wk-l wk-ls" title="Azioni senza un orario">Senza orario</div>' + days.map(function (g) { return '<div class="wk-c wk-cs" data-g="' + g + '"><div class="evs">' + celle(get(g, "s"), "w:" + g + ":s") + "</div></div>"; }).join("");
  if (totP) h += '<button type="button" class="wk-l wk-lp" data-wk-pre aria-expanded="' + !!AZ2.pre + '" title="Azioni prima delle 7">' + icon("down", "ic sm") + "Prima delle 7 · " + totP + "</button>" + days.map(function (g) { var a = get(g, "p"); return '<div class="wk-c wk-cp" data-g="' + g + '">' + (AZ2.pre ? '<div class="evs">' + celle(a, "w:" + g + ":p") + "</div>" : (a.length ? '<span class="wk-n">' + a.length + "</span>" : "")) + "</div>"; }).join("");
  for (var hr = 7; hr <= 23; hr++) {
    h += '<div class="wk-l" data-wkh="' + hr + '">' + ("0" + hr).slice(-2) + ":00</div>" + days.map(function (g) { var arr = (per[g] && per[g].h[hr] || []).slice().sort(ordq);
      return '<div class="wk-c" data-g="' + g + '" data-hh="' + hr + '">' + (g === t0 && hr === nowH ? '<i class="wk-now" style="top:' + Math.round(nowM / 60 * 100) + '%"></i>' : "") + '<div class="evs">' + celle(arr, "w:" + g + ":" + hr) + "</div></div>"; }).join("");
  }
  return h + "</div></div>";
}
function cal2(l) {
  if (AZ2.vista === "sett") return sett2(l);
  var sett = AZ2.vista === "sett", ref = d2(AZ2.ref), da, n, tit, per = {}, tot = 0, h = "";
  if (sett) { da = lun2(AZ2.ref); n = 7; var x0 = d2(da), x1 = d2(plus(da, 6)), ml = function (x) { return x.toLocaleDateString("it-IT", { month: "long" }); };
    tit = x0.getMonth() === x1.getMonth() ? x0.getDate() + " – " + x1.getDate() + " " + ml(x1) + " " + x1.getFullYear() : x0.getDate() + " " + ml(x0) + " – " + x1.getDate() + " " + ml(x1) + " " + x1.getFullYear();
  } else { var primo = new Date(ref.getFullYear(), ref.getMonth(), 1), ult = new Date(ref.getFullYear(), ref.getMonth() + 1, 0); da = lun2(isoD(primo)); n = Math.ceil((Math.round((ult - d2(da)) / 864e5) + 1) / 7) * 7; tit = cap2(ref.toLocaleDateString("it-IT", { month: "long", year: "numeric" })); }
  var fine = plus(da, n - 1);
  if (window.CRM_OUTLOOK) l = (CRM_OUTLOOK.modo() === "mio" ? [] : l).concat(CRM_OUTLOOK.eventi(da, fine));   /* 7/12 (Paolo): «Solo il mio calendario» = senza le azioni */   // 4/12 (voce 72): eventi del calendario Outlook accanto alle azioni
  l.forEach(function (a) { var g = a.quando ? a.quando.slice(0, 10) : ""; if (g >= da && g <= fine) { (per[g] = per[g] || []).push(a); tot++; } });
  h += '<div class="cal-bar"><button class="icon az2-fr" data-c2="prev" aria-label="Precedente">' + icon("chevL") + '</button><button data-c2="oggi">Oggi</button><button class="icon az2-fr" data-c2="next" aria-label="Successivo">' + icon("chevR") + '</button>' + filtri2() + '<h3 class="tit">' + esc(tit) + '</h3></div>';
  if (!tot) h += '<div class="hint cal-vuoto">' + (window.CRM_OUTLOOK && CRM_OUTLOOK.modo() === "mio" ? "Nessun appuntamento del tuo calendario in questo periodo." : "Nessuna azione con questi filtri in questo periodo.") + "</div>";
  h += '<div class="cal-grid' + (sett ? ' sett' : '') + '">'; if (!sett) h += GG2.map(function (g) { return '<div class="cal-dow">' + g + "</div>"; }).join("");
  for (var i = 0; i < n; i++) {
    var g = plus(da, i), x = d2(g), arr = (per[g] || []).slice().sort(function (p, q) { return (p.quando || "") < (q.quando || "") ? -1 : 1; }), lim = sett ? 999 : 4, ap = !!AZ2.aperti[g], vis = ap ? arr : arr.slice(0, lim);
    h += '<div class="giorno' + (!sett && x.getMonth() !== ref.getMonth() ? " fuori" : "") + (g === oggi() ? " oggi" : "") + '" data-g="' + g + '"><div class="giorno-h"><span class="num">' + (sett ? GG2[i] + " " : "") + x.getDate() +
      '</span><button class="icon piu" data-az2-new="' + g + '" aria-label="Nuova azione il ' + it(g) + '" title="Nuova azione il ' + it(g) + '">' + icon("plus") + '</button></div><div class="evs">' + vis.map(chip2).join("") +
      (arr.length > lim ? '<button class="altri" data-az2-esteso="' + g + '">' + (ap ? "Meno" : "+" + (arr.length - lim) + " altri") + "</button>" : "") + "</div></div>";
  }
  return h + "</div>";
}
/* agenda: una riga per giorno (come l'agenda di Google Calendar), colonne: Da gestire · Gestite.
   Le righe dei giorni attraversano tutte e tre le colonne senza interruzioni. */
function ag2(l) {
  var solo = AZ2.vis === "task", NC2 = solo ? ["att"] : ["att", "fatta"], t0 = oggi(), per = {}, tot = { dafare: 0, attesa: 0, seguito: 0, fatta: 0 };
  l.forEach(function (a) { tot[colAg(a)]++; });
  var vediL = function (a) { return ftOk(a); };
  var shown = l.slice().sort(ordAsc).reverse().slice(0, 400), cella = function (g) { return per[g] || (per[g] = { att: [], fatta: [] }); };
  shown.forEach(function (a) { var k = colAg(a), g = a.quando ? a.quando.slice(0, 10) : "~"; if (k === "fatta") { if (!solo) cella(g).fatta.push(a); } else if (vediL(a)) cella(g).att.push(a); });
  cella(t0);
  var rango = function (g) { return g === "~" ? 1 : g > t0 ? 2 : 0; };   // prima oggi e i giorni passati (dal più recente), poi «senza data», in fondo le azioni programmate (dalla più vicina)
  var giorni = Object.keys(per).sort(function (x, y) { var rx = rango(x), ry = rango(y); return rx !== ry ? rx - ry : rx === 2 ? (x < y ? -1 : 1) : (x < y ? 1 : -1); }), mese = "";
  var h = '<div class="az2-ag' + (solo ? " due" : "") + '"><div class="az2-top"><div class="cal-bar az2-bar"><button type="button" class="icon az2-fr" data-ag="su" aria-label="Giorno più recente" title="Giorno più recente">' + icon("up") + '</button><button type="button" data-ag="oggi">Oggi</button><button type="button" class="icon az2-fr" data-ag="giu" aria-label="Giorno precedente" title="Giorno precedente">' + icon("down") + '</button>' + filtri2() + '</div><div class="az2-hd"><span></span>' +
    '<h3 class="az2-colh az2-filtri">Da gestire <span class="n">' + (tot.dafare + tot.attesa + tot.seguito) + "</span></h3>" +
    (solo ? "" : '<h3 class="az2-colh az2-fatta">Gestite <span class="n">' + tot.fatta + "</span></h3>") + "</div></div>";
  giorni.forEach(function (g) {
    var x = g === "~" ? null : d2(g), m = g === "~" ? "~" : g.slice(0, 7);
    if (m !== mese) { mese = m; h += '<div class="az2-mh">' + (x ? esc(cap2(x.toLocaleDateString("it-IT", { month: "long", year: "numeric" }))) : "Senza data") + "</div>"; }
    var rel = g === t0 ? "Oggi" : g === plus(t0, 1) ? "Domani" : g === plus(t0, -1) ? "Ieri" : "", c = per[g], ord = function (p, q) { return (p.quando || "") < (q.quando || "") ? -1 : 1; };
    h += '<div class="az2-day' + (g === t0 ? " oggi" : "") + (g !== "~" && g > t0 ? " fut" : "") + '" data-g="' + g + '"><div class="az2-dd"><b>' + (x ? x.getDate() : "–") + "</b><span>" + (x ? GG2[(x.getDay() + 6) % 7] : "") + "</span>" + (rel ? "<em>" + rel + "</em>" : "") + "</div>" +
      '<div class="az2-c az2-att' + (g !== "~" && g < t0 && c.att.some(function (a) { return col2(a) === "dafare"; }) ? " az2-scaduta" : "") + '" data-k="att">' + c.att.sort(ord).map(function (a) { return riga(a, true); }).join("") + "</div>" +
      (solo ? "" : '<div class="az2-c az2-fatta" data-k="fatta">' + c.fatta.sort(ord).map(function (a) { return riga(a, true); }).join("") + "</div>") + "</div>";
  });
  if (l.length > 400) h += '<p class="hint">Mostrate 400 azioni su ' + l.length + ": restringi i filtri.</p>";
  return h + "</div>";
}
function oraSett() {   // porta la Settimana sull'ora corrente (o sulle 8 se la settimana non contiene oggi)
  var v = $("#vAz2"), top = v.querySelector(".wk-top"), t0 = oggi(), da = lun2(AZ2.ref), dentro = t0 >= da && t0 <= plus(da, 6), hr = dentro ? Math.min(23, Math.max(7, +adesso().slice(11, 13) - 1)) : 8, r = v.querySelector('[data-wkh="' + hr + '"]'); if (!r) return;
  if (hr <= 8) { v.scrollTop = 0; return; }   // in mattinata si resta in cima: le fasce «Senza orario» e «Prima delle 7» restano visibili
  v.scrollTop = r.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - (top ? top.offsetHeight : 0);
}
function oggiAgenda() {
  var v = $("#vAz2"), r = v.querySelector(".az2-day.oggi"), hd = v.querySelector(".az2-top"); if (!r) return;
  v.scrollTop = r.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - (hd ? hd.offsetHeight : 0) - 2;
}
function giornoVai(dir) {   // un giorno alla volta: «su» = più recente, «giù» = più indietro
  var v = $("#vAz2"), hd = v.querySelector(".az2-top"), rows = [].slice.call(v.querySelectorAll(".az2-day")); if (!rows.length) return;
  var top = v.getBoundingClientRect().top + (hd ? hd.offsetHeight : 0) + 2, i = 0; while (i < rows.length - 1 && rows[i].getBoundingClientRect().bottom <= top + 3) i++;
  var al = Math.abs(rows[i].getBoundingClientRect().top - top) <= 3, j = dir === "giu" ? Math.min(rows.length - 1, i + 1) : Math.max(0, al ? i - 1 : i);
  v.scrollTop += rows[j].getBoundingClientRect().top - top;
}
function disegna2() {
  if (!az2On) return; var l = lista2(), y0 = $("#vAz2").scrollTop, v = AZ2.vista;
  var nv = v === "ag" && AZ2.vis === "task" ? l.filter(function (a) { return bk(a) !== "fatta"; }).length : l.length; $("#az2Conta").textContent = nv + (nv === 1 ? " azione" : " azioni");
  $("#bAz2A").classList.toggle("on", v === "ag"); $("#bAz2S").classList.toggle("on", v === "sett"); $("#bAz2M").classList.toggle("on", v === "mese");
  $("#vAz2").innerHTML = v === "ag" ? ag2(l) : cal2(l); $("#vAz2").classList.toggle("az2-agv", v === "ag");
  if (v === "ag" && AZ2.vai) { AZ2.vai = false; oggiAgenda(); requestAnimationFrame(oggiAgenda); }
  else if (v === "sett" && AZ2.vai) { AZ2.vai = false; oraSett(); requestAnimationFrame(oraSett); } else $("#vAz2").scrollTop = y0;
  if (API.segnoFiltri) API.segnoFiltri($("#menuToggle4"), ["ass", "cat", "pip", "stato", "gruppo", "tipo", "dir"].filter(function (k) { return AZ2[k]; }).length);   // 29/11: filtri laterali attivi, segnati sul pulsante del menu quando è chiuso
}
$("#azSide2").addEventListener("change", function (e) {
  
  var k = e.target.dataset.fz2; if (!k) return; AZ2[k] = e.target.value; if (k === "pip") AZ2.stato = ""; lato2(); disegna2();   // lato2 toglie da solo una pipeline fuori categoria e un tipo fuori canale
});
$("#azSide2").addEventListener("click", function (e) { if (e.target.id === "az2Azz") { AZ2.m = { dafare: 1, attesa: 1, fatta: 1 }; AZ2.fs = []; AZ2.ass = AZ2.cat = AZ2.pip = AZ2.stato = AZ2.gruppo = AZ2.tipo = AZ2.dir = AZ2.esito = AZ2.q = ""; $("#az2Q").value = ""; salva2(); lato2(); disegna2(); } });
$("#az2Scope").value = "tutto"; $("#az2Scope").addEventListener("change", function (e) { SC2 = e.target.value; $("#az2Q").placeholder = PH2[SC2]; disegna2(); });
var qt2; $("#az2Q").addEventListener("input", function () { clearTimeout(qt2); qt2 = setTimeout(function () { AZ2.q = $("#az2Q").value.trim(); disegna2(); }, 120); });
$("#az2Nuovo").innerHTML = icon("plus") + " Azione"; $("#az2Nuovo").title = "Nuova azione (N)"; $("#az2Nuovo").addEventListener("click", function () { apriPannello(""); });
$("#bAz2A").innerHTML = icon("bolt") + "Agenda task";   /* 6/12 (Paolo): l'Agenda contiene solo task; icona col fulmine */ $("#bAz2S").innerHTML = icon("calendar") + "Settimana"; $("#bAz2M").innerHTML = icon("calendar") + "Mese";
function vista2(v) { AZ2.vista = v; AZ2.vai = true; salva2(); lato2(); disegna2(); }
$("#bAz2A").addEventListener("click", function () { vista2("ag"); }); $("#bAz2S").addEventListener("click", function () { vista2("sett"); }); $("#bAz2M").addEventListener("click", function () { vista2("mese"); });
$("#menuToggle4").innerHTML = icon("panel"); $("#menuToggle4").addEventListener("click", function () { $("#menuToggle").click(); });
function chiudiFdd() { if (!AZ2.fOpen) return false; AZ2.fOpen = false; var m = document.querySelector("#vAz2 .az2-fmenu"), b = document.querySelector("#vAz2 .az2-fbtn"); if (m) m.hidden = true; if (b) b.setAttribute("aria-expanded", "false"); return true; }   // tendina dei filtri: si chiude con un clic fuori o con Esc
document.addEventListener("pointerdown", function (e) { if (AZ2.fOpen && !(e.target.closest && e.target.closest(".az2-fdd"))) chiudiFdd(); }, true);
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && AZ2.fOpen && chiudiFdd()) { e.preventDefault(); e.stopPropagation(); } }, true);
$("#vAz2").addEventListener("dblclick", function (e) {   // Settimana: doppio clic su una fascia = nuova azione a quell'ora
  var c = e.target.closest(".wk-c[data-hh]"); if (!c || e.target.closest("button")) return; apriPannello("", { quando: c.dataset.g + " " + ("0" + c.dataset.hh).slice(-2) + ":00" });
});
$("#vAz2").addEventListener("click", function (e) {
  var agb = e.target.closest("[data-ag]");
  var fb = e.target.closest("[data-agf]"); if (fb) { var kf = fb.dataset.agf, ix = AZ2.fs.indexOf(kf); if (kf === "tutte") AZ2.fs = []; else if (ix >= 0) AZ2.fs.splice(ix, 1); else AZ2.fs.push(kf); salva2(); disegna2(); return; }   // «Tutte» spegne gli altri; accendere un filtro spegne «Tutte»; nessuno acceso = Tutte
  if (agb && agb.dataset.ag === "fmenu") { AZ2.fOpen = !AZ2.fOpen; disegna2(); return; }
  if (agb && agb.dataset.ag === "oggi") { oggiAgenda(); return; }
  if (agb && agb.dataset.ag === "vis") { AZ2.vis = AZ2.vis === "task" ? "tutto" : "task"; salva2(); disegna2(); return; }
  if (agb && agb.dataset.ag === "fut") { AZ2.fut = AZ2.fut ? 0 : 1; salva2(); disegna2(); return; }
  if (agb && (agb.dataset.ag === "su" || agb.dataset.ag === "giu")) { giornoVai(agb.dataset.ag); return; }
  if (e.target.closest("[data-wk-pre]")) { AZ2.pre = !AZ2.pre; disegna2(); return; }
  var c = e.target.closest("[data-c2]");
  if (c) { var k = c.dataset.c2;
    if (k === "oggi") AZ2.ref = oggi(); else { var dir = k === "next" ? 1 : -1; if (AZ2.vista === "sett") AZ2.ref = plus(AZ2.ref, 7 * dir); else { var r = d2(AZ2.ref); AZ2.ref = isoD(new Date(r.getFullYear(), r.getMonth() + dir, 1)); } }
    disegna2(); return; }
  var nw = e.target.closest("[data-az2-new]"); if (nw) { var g = nw.dataset.az2New; apriPannello("", { quando: g === oggi() ? adesso() : g + " 09:00" }); return; }
  var ex = e.target.closest("[data-az2-esteso]"); if (ex) { var g2 = ex.dataset.az2Esteso; AZ2.aperti[g2] = !AZ2.aperti[g2]; disegna2(); return; }
  var ev = e.target.closest("[data-azid]"); if (ev) { var a = azione(ev.dataset.azid); if (a && a.deal) apriPannello(a.deal, { id: a.id }); return; }
  var ra = AZ2.vista === "ag" && e.target.closest(".az-r[data-azr]"); if (ra && !e.target.closest("button")) { var a2 = azione(ra.dataset.azr); if (a2 && a2.deal) { apriPannello(a2.deal, { id: a2.id }); return; } }
  if (e.target.closest("button")) return; var r2 = e.target.closest("[data-deal]"); if (r2) API.schedaDeal(r2.dataset.deal);
});
/* trascinamento: spostare un'azione in un'altra colonna dell'agenda ne cambia lo stato */
var dragId = "";
$("#vAz2").addEventListener("dragstart", function (e) { var r = e.target.closest && e.target.closest(".az-r[data-azr]"); if (!r || !r.closest(".az2-c")) return; var ra = azione(r.dataset.azr); if (ra && roA(ra.deal)) { e.preventDefault(); toast(MSG_ROA); return; } if (ra && mailAltrui(ra)) { e.preventDefault(); toast(msgMail(ra)); return; } dragId = r.dataset.azr; r.classList.add("trasc"); try { e.dataTransfer.setData("text/plain", dragId); e.dataTransfer.effectAllowed = "move"; } catch (x) {} });
$("#vAz2").addEventListener("dragend", function () { dragId = ""; dzPulisci(); document.querySelectorAll("#vAz2 .trasc").forEach(function (n) { n.classList.remove("trasc"); }); });
function dzPulisci() { document.querySelectorAll("#vAz2 .dz-h, #vAz2 .dz-v, #vAz2 .sopra").forEach(function (n) { n.classList.remove("dz-h", "dz-v", "sopra"); }); }
$("#vAz2").addEventListener("dragover", function (e) {
  var c = e.target.closest(".az2-c"); if (!dragId || !c) return; var sa = azione(dragId), s1 = sa ? col2(sa) : "";
  e.preventDefault(); var dr = c.closest(".az2-day"), g = dr ? dr.dataset.g : "~", g0 = sa && sa.quando ? sa.quando.slice(0, 10) : "~";
  var cambiaRiga = g !== g0, cambiaCol = (colAg(sa) === "fatta") !== (c.dataset.k === "fatta"); dzPulisci();
  if (cambiaRiga && dr) dr.classList.add("dz-h");   // si sposta di giorno: si accende la riga divisoria orizzontale
  if (cambiaCol) c.classList.add("dz-v");            // si sposta di colonna: si accende la linea verticale
});
function riapri(a) {   // gestite → da gestire per un'azione già gestita: si scollega la gestione (le azioni successive restano, non si annulla nulla) e resta una nota nello storico
  var gs = gestitaDa(a).slice();
  opera("Azione riaperta: torna in \u00abDa gestire\u00bb", function () {
    gs.forEach(function (x) { mod(x, { lega: lega(x).filter(function (id) { return id !== a.id; }) }); });
    creaForz(a.deal, { k: "azione_riaperta", titolo: "Azione riaperta", da: "\u00abGestita\u00bb", a: a.dir === "in" ? "\u00abSenza risposta\u00bb" : "\u00abSenza follow-up\u00bb", motivo: "Riaperta trascinandola in \u00abDa gestire\u00bb: \u00ab" + etichetta(a) + "\u00bb del " + fmt(a.quando) + " non \u00e8 pi\u00f9 collegata a " + gs.map(function (x) { return "\u00ab" + etichetta(x) + "\u00bb del " + fmt(x.quando); }).join(", ") + " (le azioni restano)." });
  });
}
$("#vAz2").addEventListener("drop", function (e) {   // due colonne: «Da gestire» (da fare, senza risposta, senza follow-up) e «Gestite» (tutto il resto); il percorso dipende dallo stato dell'azione
  var c = e.target.closest(".az2-c"); if (!dragId || !c) return; e.preventDefault(); var a = azione(dragId), k = c.dataset.k === "fatta" ? "fatta" : "att", dr = c.closest(".az2-day"), g = dr ? dr.dataset.g : "~"; dragId = "";
  if (!a) { disegna2(); return; }
  var cambiaL = (colAg(a) === "fatta" ? "fatta" : "att") !== k;
  var nq = g !== "~" && (!a.quando || a.quando.slice(0, 10) !== g) ? g + " " + (a.quando ? a.quando.slice(11, 16) : "09:00") : "";
  if (progr(a)) { if (nq) opera("Azione spostata al " + it(nq.slice(0, 10)), function () { mod(a, { quando: nq }); }); else disegna2(); return; }   // programmata (già gestita): cambia solo il giorno
  if (!nq && !cambiaL) { disegna2(); return; }
  var fq = nq || a.quando; if (a.dir === "in" && fq && (fq > adesso() || fq.slice(0, 10) > oggi())) { disegna2(); toast("Un'azione in entrata non pu\u00f2 avere una data futura"); return; }
  var dest = cambiaL ? (k === "fatta" ? "fatta" : gestita(a) ? col2(a) : "dafare") : col2(a);   // stato dopo lo spostamento
  if (fq && fq.slice(0, 10) > oggi()) {   // data futura: se è da fare resta da fare (programmata, già gestita) e cambia solo il giorno; un'azione già completata non può essere futura
    if (a.esec === "fatta") { disegna2(); toast("Un'azione gi\u00e0 completata non pu\u00f2 avere una data futura"); return; }
    if (nq) opera("Azione programmata per il " + it(nq.slice(0, 10)), function () { mod(a, { quando: nq }); }); else disegna2(); return;
  }
  var soloData = function () { if (nq) opera("Azione spostata al " + it(nq.slice(0, 10)), function () { mod(a, { quando: nq }); }); };
  if (!cambiaL) { soloData(); return; }
  if (k === "fatta") {   // da gestire → gestite
    if (a.dir === "in") { disegna2(); if (inAp(a)) confermaGestita(a, function () { apriPannello(a.deal, { tipo: comm(T[a.tipo]) ? a.tipo : "email", dir: "out", chiudi: a.id, suff: "Rispondi" }); }, disegna2); return; }
    if (manca(a)) { disegna2(); confermaGestita(a, function () { soloData(); chiediSeguito(azione(a.id)); }, disegna2); return; }
    confermaFatta(a, function (og) { opera("Azione segnata come COMPLETATA" + (nq ? " e spostata al " + it(nq.slice(0, 10)) : ""), function () { if (a.esec !== "fatta") segnaFatta(a, og); if (nq) mod(a, { quando: nq }); }); chiediSeguito(a); }, disegna2, !nq); return;   // trascinata su un altro giorno: vale quel giorno; sullo stesso giorno chiede la data come il pulsante
  }
  if (gestita(a)) {   // gestite → da gestire, azione già gestita: forzatura con nota nello storico, senza annullare le azioni collegate
    if (a.deriv === "fail" || !dealAttivo(a.deal)) { disegna2(); toast(a.deriv === "fail" ? "Un fail non si riapre da qui" : "Il deal non \u00e8 attivo (chiuso, in standby o non assegnato): l'azione non pu\u00f2 tornare da gestire"); return; }
    soloData(); riapri(a); return;
  }
  if (a.dir === "in") { disegna2(); toast("Il deal non \u00e8 attivo: la ricevuta non pu\u00f2 tornare in attesa di risposta"); return; }
  opera("Azione riaperta: torna in \u00abDa gestire\u00bb", function () { derivati(a).forEach(function (x) { mod(x, { ann: true }); }); mod(a, { esec: "pianificata", eseguita: "" }); if (nq) mod(a, { quando: nq }); });
});
/* ---- registra risposta / fail: popup che crea l'azione di risposta, imposta l'esito e (per il fail) chiude il deal */
var rsD = $("#rsD"), rsF = $("#rsF"), RS = null;
makeDraggable(rsD); $("#rsX").innerHTML = icon("x"); rsD.tryClose = function () { rsD.close(); }; $("#rsX").addEventListener("click", function () { rsD.close(); });
function tipiIn(sel) { var g = [], h = ""; TIPI.filter(comm).forEach(function (t) { if (g.indexOf(t.g) < 0) g.push(t.g); });
  g.forEach(function (x) { h += '<optgroup label="' + x + '">' + TIPI.filter(function (t) { return comm(t) && t.g === x; }).map(function (t) { return '<option value="' + t.k + '"' + (t.k === sel ? " selected" : "") + ">" + esc(t.n) + " (in entrata)</option>"; }).join("") + "</optgroup>"; }); return h; }
function contatto(t) { return !!t && t.g !== "Note" && t.g !== "Sistema"; }   // azioni che coinvolgono (o cercano di coinvolgere) l'azienda: comunicazioni, incontri, eventi; non le note né le automatiche
function prossimoDi(sd) { var n = sd.stati[1]; return sd.cur === sd.stati[0].n && n && n.t === "aperto" ? n.n : sd.cur; }   // da Prospect si passa allo step dopo, salvo diverse indicazioni
function optStati(sd, sel, senzaFail) { return sd.stati.filter(function (x) { return !(senzaFail && x.t === "perso"); }).map(function (x) { return '<option value="' + esc(x.n) + '"' + (x.n === sel ? " selected" : "") + (x.t === "vinto" ? ' style="color:var(--c-ok)"' : x.t === "perso" ? ' style="color:var(--c-danger)"' : "") + ">" + (x.t === "vinto" ? "\u2714 " : x.t === "perso" ? "\u26D4 " : "") + esc(x.n) + "</option>"; }).join(""); }
function apriRisposta(a, kind) {
  var d = deal(a.deal); if (!d) return; var sd = API.statiDeal(a.deal), fail = kind === "fail", fs = sd ? sd.stati.filter(function (x) { return x.t === "perso"; })[0] : null; RS = { id: a.id, kind: kind };
  $("#rsT").textContent = fail ? "Registra risposta negativa (fail)" : "Registra risposta";
  var stOpt = sd ? optStati(sd, prossimoDi(sd), true) : "";
  rsF.innerHTML = '<label>Deal<input type="text" disabled value="' + esc(d.titolo) + '"></label>' +
    '<label>Tipo di risposta (solo in entrata)<select name="tipo">' + tipiIn(comm(T[a.tipo] || T.nota) ? a.tipo : "email") + "</select></label>" +
    '<label>Data e ora<input type="datetime-local" name="quando" required value="' + esc(toLoc(adesso())) + '"></label>' +
    "<label>" + (fail ? "Messaggio di fail (diventa anche il motivo del fail)" : "Testo della risposta") + '<textarea name="testo" rows="5"' + (fail ? ' maxlength="300" required' : "") + ' placeholder="' + (fail ? "Perché la trattativa finisce, o cosa ha risposto" : "Cosa ha risposto") + '"></textarea></label>' +
    (!fail && sd ? "<label>Stato del deal in «" + esc(sd.p) + '»<select name="stato">' + stOpt + "</select></label>" : "") +
    (fail ? '<p class="hint"><span class="st-i fail">\u26D4</span> Il deal passa a «' + esc(fs ? fs.n : "Fail") + "» e la trattativa finisce.</p>" : "") +
    '<p class="sosp-err" id="rsErr" role="alert" hidden></p><div class="buttons"><span class="spacer"></span><button type="button" id="rsAnn">Annulla</button><button type="submit" class="primary">' + (fail ? "Registra il fail" : "Registra risposta") + "</button></div>";
  rsD.style.left = rsD.style.top = ""; rsD.classList.add("center"); openDialog(rsD); rsF.elements.testo.focus();
}
rsF.addEventListener("click", function (e) { if (e.target.id === "rsAnn") rsD.close(); });
rsF.addEventListener("submit", function (e) {
  e.preventDefault(); var a = RS && azione(RS.id); if (!a) return;
  if (RS.kind === "failric") { var tx = rsF.elements.testo.value.trim(), er0 = $("#rsErr"); if (!tx) { er0.textContent = "Scrivi il motivo del fail."; er0.hidden = false; nudge(rsD); return; }
    var s0 = istantanea(); var nf = aggiungi({ tipo: "nota", dir: "", quando: adesso(), deal: a.deal, ct: a.ct, az: a.az, assegnata: a.assegnata, testo: tx, esec: "fatta", eseguita: adesso(), lega: [a.id], deriv: "failnota" }); var u0 = API.fail(a.deal, tx, nf.id); RS = null; rsD.close(); ridisegnaTutto(); toast("Fail registrato: deal in fail", function () { ripristina(s0); if (u0) u0(); }); return; }
  var E = rsF.elements, q = fromLoc(E.quando.value), testo = E.testo.value.trim(), fail = RS.kind === "fail", er = $("#rsErr"), err = "";
  if (!q) err = "Indica la data e l'ora."; else if (q > adesso()) err = "Una risposta ricevuta non può avere una data futura."; else if (fail && !testo) err = "Scrivi il messaggio di fail: diventa il motivo.";
  if (err) { er.textContent = err; er.hidden = false; nudge(rsD); return; }
  var t = T[E.tipo.value] || T.nota, kind = RS.kind, stNuovo = E.stato ? E.stato.value : "", sd = API.statiDeal(a.deal), s = istantanea();
  var n = aggiungi({ tipo: E.tipo.value, dir: comm(t) ? "in" : "", quando: q, deal: a.deal, ct: a.ct, az: a.az, assegnata: a.assegnata, testo: testo, esec: "fatta", eseguita: adesso(), lega: [a.id], deriv: fail ? "fail" : "risp", retro: q.slice(0, 10) < oggi(), retroIl: q.slice(0, 10) < oggi() ? adesso() : "" });
  var u = fail ? API.fail(a.deal, testo, n.id) : null; RS = null; rsD.close(); ridisegnaTutto();
  toast(fail ? "Risposta negativa registrata: deal in fail" : "Risposta registrata", function () { ripristina(s); if (u) u(); });
  if (!fail && stNuovo && sd && stNuovo !== sd.cur) API.sposta(a.deal, stNuovo);
});
rsD.addEventListener("close", function () { RS = null; });
function dettaglioAz(id) {
  var a = azione(id); if (!a || a.deriv === "failnota") return ""; var h = '<div class="az-top"><span class="az-ic">' + icoA(a) + '</span><b class="az-n">' + esc(etichetta(a)) + "</b>" + (a.dir ? '<span class="az-dir">' + (a.dir === "out" ? "\u2191 uscita" : "\u2193 entrata") + "</span>" : "") + '<span class="az-q">' + esc(fmt(a.quando)) + "</span></div>";
  if (a.oggetto) h += '<div class="az-ogg">' + esc(a.oggetto) + "</div>"; if (a.testo) h += '<div class="az-x">' + esc(a.testo) + "</div>"; var c = contatti(a).join(", "); if (c) h += '<div class="az-s">' + esc(c) + "</div>"; return h;
}
function mostra2(on) {
  az2On = on; document.body.classList.toggle("azi2", on); $("#mAz2").hidden = !on; $("#azSide2").hidden = !on; $("#rAzioni").classList.toggle("on", on); $("#rAzioni").toggleAttribute("aria-current", on);
  if (on) { $("#mAnag").hidden = true; $("#anagSide").hidden = true; document.body.classList.remove("anag"); var ad = $("#anagD"); if (ad && ad.open) ad.close(); document.querySelectorAll(".layout > main:not(#mAz2)").forEach(function (m) { m.hidden = true; });
    ["rDeal", "rContatti", "rAziende"].forEach(function (i) { $("#" + i).classList.remove("on"); $("#" + i).removeAttribute("aria-current"); }); lato2(); AZ2.vai = true; disegna2(); try { localStorage.setItem("crm_area", "azioni"); } catch (e) {} }
}
$("#rAzioni").innerHTML = '<span class="ic-az">' + icon("calendar") + '<span class="ic-bolt">' + icon("bolt") + "</span></span>"; $("#rAzioni").addEventListener("click", function () { mostra2(true); });   // icona: calendario con il fulmine sovrapposto
["rDeal", "rContatti", "rAziende"].forEach(function (i) { $("#" + i).addEventListener("click", function () { if (az2On) mostra2(false); }); });
document.addEventListener("keydown", function (e) {
  if (!az2On || e.ctrlKey || e.metaKey || e.altKey) return; var tg = e.target; if (tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable) || pdlg.open) return;
  if ("1234".indexOf(e.key) >= 0 && e.key.length === 1) { e.stopImmediatePropagation(); return; }
  if (e.key === "n" || e.key === "N") { e.stopImmediatePropagation(); e.preventDefault(); apriPannello(""); }
}, true);
var giornoVisto = oggi();
/* 18/12 (Paolo): passata l'ora d'invio, la mail programmata è partita da Outlook: l'azione diventa COMPLETATA (a quell'ora).
   La segna chi può modificare l'azione; in «Vedi come» e a supporto no. */
function chiudiProgrammate() {
  if (pdlg.open) return 0; var n = 0, ora = adesso();
  tutte().forEach(function (x) { if (mailProg(x) && x.posta.prog <= ora && !roA(x.deal)) { mod(x, { esec: "fatta", eseguita: x.posta.prog, quando: x.posta.prog }); n++; } });
  if (n) { try { ridisegnaTutto(); } catch (e) {} }
  return n;
}
function tickGiorno() { try { chiudiProgrammate(); } catch (e) {} if (!az2On || pdlg.open) return; if (oggi() !== giornoVisto) { giornoVisto = oggi(); AZ2.ref = oggi(); aggiornaScad(); API.ridisegna(); AZ2.vai = true; } disegna2(); }
setInterval(tickGiorno, 60000); document.addEventListener("visibilitychange", function () { if (!document.hidden) tickGiorno(); });

/* 7/12 (Paolo, voce 72): «Salva come azione» su un evento Outlook. Apre il pannello già compilato: Meeting, data e ora, titolo e luogo nella descrizione;
   futuro → DA FARE (task), passato → COMPLETATA (con l'avviso «completata nel passato»). Gli invitati che sono contatti del CRM diventano i contatti;
   se stanno in un solo deal attivo, quel deal è proposto. L'azione ricorda l'evento (olEv): il riquadro tratteggiato non compare più. */
function daEvento(e) {
  if (!e) return; var q = e.tutto ? e.inizio.slice(0, 10) + " 00:00" : e.inizio, fut = q > adesso();
  var cts = []; (e.part || []).forEach(function (m) { var k = window.CRM_ANAG && CRM_ANAG.perEmail ? CRM_ANAG.perEmail(m) : ""; if (k && cts.indexOf(k) < 0) cts.push(k); });
  var ds = cts.length ? API.deals().filter(function (d) { return dealAttivo(d.id) && !roA(d.id) && (d.ct || []).some(function (c) { return cts.indexOf(c) >= 0; }); }) : [];
  apriPannello(e.deal && deal(e.deal) && !roA(e.deal) ? e.deal : ds.length === 1 ? ds[0].id : "", { tipo: "meeting", quando: q, testo: (e.titolo || "") + (e.luogo ? " — " + e.luogo : ""), olEv: e.id, esec: fut ? "pianificata" : "fatta", cts: cts, suff: "da Outlook" });   // 8/12: evento creato con «Collega a Deal» → quel deal
}
window.CRM_AZ = { ridisegna: function () { if (az2On) disegna2(); }, daEvento: daEvento, fineEvento: fineEvento, cercaDeal: cercaDeal, etDeal: function (id) { var d = deal(id); return d ? etDeal(d) : ""; },   /* 8/12: barra di ricerca dei deal (anche per outlook.js) */
  scegliDeal: function (id, sel) { var b = document.querySelector((sel || "#azPL") + " .dl-s"); if (b) dlScegli(b, id); }, daEventi: function () { var m = {}; tutte().forEach(function (x) { if (x.olEv && !x.ann) m[x.olEv] = x.id; }); return m; },   /* 7/12: eventi Outlook già diventati azioni */   /* 4/12 (voce 72): per outlook.js, quando arrivano gli eventi */
  daPosta: daPosta, normOgg: normOgg, dealBar: dealBox, gestisci: gestisciDeal, manca: function (id) { var a = azione(id); return !!a && manca(a); }, gestita: function (id) { var a = azione(id); return !!a && gestita(a); }, chiusaDi: function (id) { var a = azione(id); return a ? chiusaDi(a) : ""; }, esitoDi: function (id) { var a = azione(id); return a ? esitoDi(a) : ""; }, inAttesa: function (id) { var a = azione(id); return !!a && inAp(a); }, inUscita: function (id) { return perDeal(id).filter(function (a) { return !a.ann && a.dir === "out" && a.esec === "fatta"; }).sort(ordDesc).map(function (a) { return etichetta(a) + " del " + fmt(a.quando); }); },
  forzatura: creaForz, standbyScheda: standbyScheda,
  contattati: function (id) { return perDeal(id).filter(function (a) { var t = T[a.tipo]; return !a.ann && t && comm(t) && (a.dir === "out" || a.dir === "in") && a.esec === "fatta"; }).sort(ordDesc).map(function (a) { return etichetta(a) + " del " + fmt(a.quando); }); },
  notaFail: function (dealId, testo) { var d = deal(dealId), n = aggiungi({ tipo: "nota", dir: "", quando: adesso(), deal: dealId, ct: d ? d.ct : [], az: d ? d.az : [], testo: testo, esec: "fatta", eseguita: adesso(), deriv: "failnota" }); return n.id; },
  /* 29/11 sera, area «Da sistemare»: azioni senza data (o con la data presunta) e date date a più azioni insieme; restituiscono l'annullamento */
  senzaData: function () { return tutte().filter(function (a) { return a.tipo !== "forz" && (!a.quando || a.datAuto); }); },
  /* 30/11 (lista lavori AU, decisione di Paolo): con una data futura si spostano solo le azioni DA FARE; quelle già COMPLETATE (e le ricevute)
     restano come sono, perché una cosa già fatta non può stare nel futuro (MODELLO_E_REGOLE.md §7.3.7). L'annullamento dice quante: .cambiate, .saltate */
  datiMolte: function (ids, q) {
    var s = istantanea(), fut = !!q && q.slice(0, 10) > oggi(), cambiate = 0, saltate = 0;
    tutte().forEach(function (a) { if (ids.indexOf(a.id) < 0) return; if (fut && (a.esec === "fatta" || a.dir === "in")) { saltate++; return; } mod(a, q ? { quando: q, datAuto: false } : { datAuto: false }); cambiate++; });
    ridisegnaTutto(); var u = function () { ripristina(s); }; u.cambiate = cambiate; u.saltate = saltate; return u;
  },
  annullata: function (id) { tutte(); return cache.some(function (x) { return x.id === id && x.ann; }); },   // 29/11: per il cestino
  ripristina: function (id, der) { tutte(); var ok = false; cache.forEach(function (x) { if ((x.id === id || (der || []).indexOf(x.id) >= 0) && x.ann) { mod(x, { ann: false }); ok = ok || x.id === id; } }); if (ok) ridisegnaTutto(); return ok; },
  etichettaDeal: etichettaDeal, ultimaAz: function (id) { return ultimaAz(id); }, inAgenda: function (id) { return inAgenda(id); },
  elimina: function (id) { var a = azione(id); if (a) { mod(a, { ann: true }); riapriDa(a); } }, dettaglio: dettaglioAz, aggiornaTesto: function (id, testo) { var a = azione(id); if (!a) return false; mod(a, { testo: testo }); return true; }, blocco: blocco, prossima: prossima, tutte: tutte, perDeal: perDeal, nuova: apriPannello, fase: fase, tipi: TIPI, stato: function () { return ST; }, chiudiProgrammate: chiudiProgrammate };
try { if (!localStorage.getItem("crm_azdata_v1")) { var sv = oggi() + " 23:00"; tutte().forEach(function (x) { if (x.esec === "pianificata" && !x.quando) mod(x, { quando: sv }); }); localStorage.setItem("crm_azdata_v1", "1"); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v2")) { var nw = adesso(); tutte().forEach(function (x) { if (x.ann) return;
  if (x.dir === "in" && (x.esec === "pianificata" || x.quando > nw)) mod(x, { esec: "fatta", eseguita: x.eseguita || nw, quando: x.quando && x.quando <= nw ? x.quando : nw });
  else if (x.esec === "fatta" && x.quando > nw) mod(x, { quando: x.eseguita && x.eseguita <= nw ? x.eseguita : nw }); }); localStorage.setItem("crm_azdata_v2", "1"); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v3")) { tutte().forEach(function (x) { if (x.deriv === "forza") mod(x, { tipo: "forz", deriv: "", oggetto: "Forzatura (registrata prima del cambio)", fz: { k: "vecchia", da: "", a: "" } }); }); localStorage.setItem("crm_azdata_v3", "1"); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v4")) { tutte().forEach(function (x) {   // ricevute: già gestite (c'è un'azione successiva o l'avevi segnata ripresa) → chiuse; altrimenti tornano «In attesa di risposta»; deal chiusi: restano come sono
  if (x.ann || x.dir !== "in" || x.esec !== "fatta" || x.tipo === "forz") return;
  if (x.deriv === "fail") { mod(x, { chiusa: "fail" }); return; }
  var d = deal(x.deal); if (!d || !d.pl || !d.pl.length) return;
  if (API.tipo(API.stato(d, d.pl[0])) !== "aperto") return;
  var seg = perDeal(x.deal).some(function (y) { return !y.ann && y.id !== x.id && y.tipo !== "forz" && y.quando && y.quando > (x.quando || "") && (y.dir === "out" || y.esec !== "fatta"); });
  if (x.ripresa === "si" || seg) mod(x, { chiusa: "followup" }); else mod(x, { esec: "pianificata", eseguita: "" }); }); localStorage.setItem("crm_azdata_v4", "1"); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v5")) { var LG = { uscite: 0, ricevute: 0, senzaSuccessore: 0 };   // collegamenti: ogni uscita fatta e ogni ricevuta chiusa con follow-up viene legata all'azione che l'ha gestita (la prima successiva nel deal)
  tutte().forEach(function (x) { if (x.ann || x.tipo === "forz") return;
    var succ = function () { var b = null; perDeal(x.deal).forEach(function (y) { if (y.id === x.id || y.tipo === "forz" || !y.quando || !x.quando || y.quando <= x.quando) return; if (!b || y.quando < b.quando) b = y; }); return b; };
    if (x.dir === "out" && x.esec === "fatta") { var y = succ(); if (y && lega(y).indexOf(x.id) < 0) { mod(y, { lega: lega(y).concat(x.id) }); LG.uscite++; } }
    else if (x.dir === "in" && x.chiusa === "followup") { var z = x.chiusaDa ? azione(x.chiusaDa) : succ(); if (z && z.id !== x.id) { if (lega(z).indexOf(x.id) < 0) mod(z, { lega: lega(z).concat(x.id) }); if (!x.chiusaDa) mod(x, { chiusaDa: z.id }); LG.ricevute++; } else LG.senzaSuccessore++; } });
  localStorage.setItem("crm_azdata_v5", JSON.stringify(LG)); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v6")) { var G6 = { risposte: 0, failRicevute: 0, ricevuteFatte: 0, orfane: 0 };   // via i campi del vecchio modello (esito, chiusa, chiusaDa, ripresa, origA): lo stato si legge solo dai collegamenti
  tutte(); var tt = cache.slice();
  tt.forEach(function (x) { if (x.origA && lega(x).indexOf(x.origA) < 0) { mod(x, { lega: lega(x).concat(x.origA) }); G6.risposte++; } });
  tt.forEach(function (x) { if (x.ann || x.dir !== "in" || x.chiusa !== "fail" || x.deriv === "fail") return;
    var fn = tt.filter(function (y) { return !y.ann && y.deal === x.deal && y.deriv === "failnota" && !lega(y).length; }).sort(function (u, v) { return (u.quando || "") < (v.quando || "") ? 1 : -1; })[0];
    if (fn) { mod(fn, { lega: [x.id] }); G6.failRicevute++; } else G6.orfane++; });
  tt.forEach(function (x) { if (x.dir === "in" && x.esec !== "fatta") { mod(x, { esec: "fatta", eseguita: x.eseguita || x.quando || adesso() }); G6.ricevuteFatte++; } });
  ["esito", "chiusa", "chiusaDa", "ripresa", "origA"].forEach(function (k) { ST.nuove.forEach(function (r) { delete r[k]; }); Object.keys(ST.ov).forEach(function (id) { delete ST.ov[id][k]; }); tt.forEach(function (r) { delete r[k]; }); });
  salva(); localStorage.setItem("crm_azdata_v6", JSON.stringify(G6)); } } catch (e) {}
try { if (!localStorage.getItem("crm_azdata_v7")) { var G7 = { collegate: 0 };   // catena delle azioni: ogni azione fatta (non ricevuta) senza gestione viene legata alla successiva del deal (per data, poi per sigla); resta «manca follow-up» solo l'ultima
  tutte(); var t7 = cache.filter(function (x) { return !x.ann && x.tipo !== "forz"; }), kx = function (x) { return (x.quando || "") + "|" + x.id; };
  t7.forEach(function (x) { if (x.dir === "in" || x.esec !== "fatta" || gestita(x)) return;
    var y = null; t7.forEach(function (z) { if (z.deal === x.deal && z.id !== x.id && kx(z) > kx(x) && (!y || kx(z) < kx(y))) y = z; });
    if (!y) t7.forEach(function (z) { if (z.deal === x.deal && z.id !== x.id && (z.esec !== "fatta" || inAp(z)) && (!y || kx(z) < kx(y))) y = z; });   // nessuna azione successiva: va bene una già programmata (anche se datata prima)
    if (y) { mod(y, { lega: lega(y).concat(x.id) }); G7.collegate++; } });
  localStorage.setItem("crm_azdata_v7", JSON.stringify(G7)); } } catch (e) {}
try { chiudiProgrammate(); } catch (e) {}   // 18/12: mail programmate già partite mentre il CRM era chiuso
aggiornaScad(); API.ridisegna();
try { localStorage.removeItem("crm_az_vista"); var ar = localStorage.getItem("crm_area"); if (ar === "azioni" || ar === "azioni2") mostra2(true); } catch (e) {}   // la vecchia sezione Azioni non esiste più: ne cancello lo stato salvato
})();
