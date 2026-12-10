/* CRM Citiculture — CALENDARIO OUTLOOK NELLE VISTE SETTIMANA E MESE (4/12/2026, voce 72, primo passo: sola lettura; 7/12: scrittura).
   7/12 (Paolo): per tutti gli utenti; «Nuovo evento» (pulsante sdoppiato nel pannello, «+ Evento» nella barra, menu del giorno);
   clic su un evento: «Salva come azione» / «Apri in Outlook»; dopo i salvataggi di azioni si aggiornano i calendari «CRM Citiculture».
   Richiesta di Paolo: «senza modificare l'aspetto della vista calendario del CRM, connettiamolo in modo che mostri anche gli eventi del mio calendario».
   Solo nella versione online (lo carica db.js dopo azioni.js); nella versione offline non c'è.
   - Il collegamento: voce «Collega Outlook» nel menu della sigla (per ora solo il superamministratore). La pagina chiede alla funzione
     «ms-collega» l'indirizzo della pagina di accesso Microsoft e ci va; Microsoft torna alla funzione «ms-ritorno», che salva il collegamento
     e rimanda qui con ?outlook=collegato (o ?outlook=errore&motivo=…). La pagina non vede mai i token.
   - Gli eventi: all'avvio si leggono dalla copia nel database (crm_outlook_eventi, solo i propri), poi si chiede a «ms-collega» di
     rileggere il calendario da Microsoft (al massimo ogni 5 minuti) e si ridisegna; poi ogni 15 minuti finché la pagina è aperta.
   - Nelle viste: azioni.js chiede CRM_OUTLOOK.eventi(da, a) e li mette accanto alle azioni, nelle stesse fasce orarie; CRM_OUTLOOK.chip()
     li disegna come riquadri neutri, con il bordo tratteggiato. Un clic apre l'evento in Outlook sul web, in una scheda nuova.
     Non sono azioni: niente pannello, niente menu dell'azione, niente trascinamento, nessun conteggio o filtro.
   - «Vedi come»: niente Outlook (si sta guardando il CRM di un'altra persona). */
(function () {
"use strict";
var DB = window.CRM_DB; if (!DB || !DB.rpc || !DB.funzione) return;
var ST = { collegato: false, pronto: false }, EV = [], PERDAY = null, TIMER = 0, OCCUPATO = false;
/* 6/12 (Paolo): selettore «Solo task / Tutti gli impegni» nella barra dell'area Azioni; di partenza «Solo task»; la scelta resta in questo browser.
   L'Agenda task contiene solo task: lì il selettore non c'è (Paolo, 6/12: «leva lo switch da agenda»). */
var KM = "crm_outlook_modo", MODI = ["task", "tutti", "mio"], MODO = (function () { try { var v = localStorage.getItem(KM); return MODI.indexOf(v) >= 0 ? v : "task"; } catch (e) { return "task"; } })();   // 7/12 (Paolo): terza scelta «Solo il mio calendario» (mio)
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
function pad(n) { return ("0" + n).slice(-2); }
function isoD(x) { return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
function plus(g, n) { var p = g.split("-"), x = new Date(+p[0], +p[1] - 1, +p[2]); x.setDate(x.getDate() + n); return isoD(x); }
function ridisegna() { if (window.CRM_AZ && CRM_AZ.ridisegna) CRM_AZ.ridisegna(); }
function avviso(m) { if (typeof toast === "function") toast(m); }

var css = document.createElement("style");
css.textContent = "#vAz2 .ol-sel{display:inline-flex;align-items:center;gap:2px;padding:2px;border:1.5px solid var(--c-accent);border-radius:999px;flex:none}" +
  "#vAz2 .ol-sel button{display:inline-flex;align-items:center;gap:6px;padding:3px 12px;font-size:12.5px;font-weight:600;white-space:nowrap;border:0;border-radius:999px;background:transparent;color:var(--c-text-2,inherit);cursor:pointer}" +
  "#vAz2 .ol-sel button:not([aria-pressed=true]):hover{background:var(--c-sunken)}#vAz2 .ol-sel button[aria-pressed=true]{background:var(--c-accent);color:var(--c-on-accent,#fff)}" +
  "#vAz2 .ol-sel .sh{display:none}" +
  /* con il selettore la barra ha bisogno di più spazio: le scritte (degli interruttori e del selettore) si accorciano prima che in crm.css */
  "@container (max-width: 1420px){#vAz2 .ol-sel .lg,#vAz2 .cal-bar:has(.ol-sel) .az2-fut .lg{display:none}#vAz2 .ol-sel .sh,#vAz2 .cal-bar:has(.ol-sel) .az2-fut .sh{display:inline}}" +
  "@container (max-width: 1045px){#vAz2 .cal-bar:has(.ol-sel) .az2-fut .sh{display:none}#vAz2 .cal-bar:has(.ol-sel) .az2-fbtn{min-width:0}}" +
  ".ev.ol-ev{background:transparent;border:1px dashed var(--line-strong,var(--line,#9aa0a6));color:inherit;opacity:.9}" +
  ".ev.ol-ev:hover{opacity:1;border-style:solid}.ev.ol-ev .ic{opacity:.7}" +
  /* 7/12 (Paolo): «Aggiungi azione» e «Aggiungi evento semplice» della stessa larghezza; quello Outlook ha il bordo tratteggiato blu degli eventi Outlook */
  ".az-add2{display:flex;gap:var(--s-2,8px);align-items:stretch}.az-add2>.az-add{flex:1 1 0;min-width:0;width:auto}.az-add2 .az-add span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  /* stessa altezza in ogni stato: lo spazio del cerchietto attorno all'icona c'è sempre, il cerchietto si vede solo sul pulsante aperto */
  ".az-add2 .az-add .ic:first-child{box-sizing:content-box;padding:3px;border:1px solid transparent;border-radius:50%}.az-add2 .az-add[aria-expanded=true] .ic:first-child{border-color:currentColor}" +
  ".ol-nuovo{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:var(--s-2,8px) var(--s-4,16px);font-weight:600;border:1.5px dashed var(--c-ol,#0f6cbd);color:var(--c-ol,#0f6cbd);background:transparent;border-radius:var(--r-2,8px);cursor:pointer}" +
  ".ol-nuovo:hover{background:color-mix(in srgb,var(--c-ol,#0f6cbd) 10%,transparent);border-style:solid}[data-theme=dark] .ol-nuovo{--c-ol:#6cb8f6}" +
  ".az-add.ol-nuovo[aria-expanded=true],.az-add.ol-nuovo[aria-expanded=true]:hover{background:var(--c-bg);color:var(--c-ol,#0f6cbd);border:1.5px solid var(--c-ol,#0f6cbd)}" +
  ".az-add.ol-nuovo[aria-expanded=true] .ic{color:var(--c-ol,#0f6cbd);stroke:currentColor}.az-add.ol-nuovo[aria-expanded=true] .ic:first-child{border-color:var(--c-ol,#0f6cbd)}" +
  /* modulo dell'evento nel pannello azione */
  "#azP .ol-mod{margin-top:var(--s-3,12px);grid-template-columns:minmax(0,1fr)!important}#azP .ol-mod .ol-ck{display:inline-flex;flex-direction:row;align-items:center;gap:8px;justify-self:start}#azP .ol-mod .ol-ck span{display:inline-flex;align-items:center;gap:6px}.ol-mod .ol-r{display:flex;gap:var(--s-3,12px)}.ol-mod .ol-r label{flex:1}.ol-mod .hint{font-size:12.5px;opacity:.75;margin:0}.ol-mod .sosp-err{color:var(--c-danger,#c62828);margin:0}";
document.head.appendChild(css);

/* elementi per le viste: uno per giorno per gli eventi di tutto il giorno su più giorni; gli altri al loro inizio */
function indicizza() {
  PERDAY = {};
  EV.forEach(function (e) {
    var g = e.inizio.slice(0, 10), push = function (g2, q) { (PERDAY[g2] = PERDAY[g2] || []).push({ ol: true, id: "OL-" + e.id, quando: q, ev: e }); };
    if (e.tutto) { var f = e.fine.slice(0, 10), n = 0; for (var d = g; (d < f || d === g) && n < 60; d = plus(d, 1), n++) push(d, d + " 00:00"); }
    else push(g, e.inizio);
  });
}
function eventi(da, a) {   // elementi Outlook tra due giorni (compresi), nella forma che usano Settimana e Mese
  if (!ST.collegato || !EV.length || MODO === "task") return [];
  if (!PERDAY) indicizza();
  var l = []; for (var g = da, n = 0; g <= a && n < 62; g = plus(g, 1), n++) if (PERDAY[g]) l = l.concat(PERDAY[g]);
  var fatti = window.CRM_AZ && CRM_AZ.daEventi ? CRM_AZ.daEventi() : {};   // 7/12: un evento già salvato come azione non compare due volte
  return l.filter(function (x) { return !fatti[x.ev.id]; });
}
function chip(x) {
  var e = x.ev, ora = e.tutto ? "" : e.inizio.slice(11, 16) + " ", tit = e.titolo || (e.privato ? "Privato" : "(senza titolo)");
  var tip = "Outlook · " + tit + (e.tutto ? " · tutto il giorno" : " · " + e.inizio.slice(11, 16) + "–" + e.fine.slice(11, 16)) + (e.luogo ? " · " + e.luogo : "") + (e.web ? " · clic per aprire in Outlook" : "");
  return '<button type="button" class="ev ol-ev" data-olid="' + esc(e.id) + '" title="' + esc(tip) + '">' + (typeof icon === "function" ? icon("calendar", "ic sm") : "") + "<span>" + esc(ora) + esc(tit) + "</span></button>";
}
function menuEvento(ev) {   // 7/12 (Paolo): un clic apre il menu «Salva come azione» / «Apri in Outlook»; 8/12: anche il tasto destro
  var b = ev.target.closest && ev.target.closest("[data-olid]"); if (!b) return;
  if (ev.type === "contextmenu") ev.preventDefault();
  var e = EV.filter(function (x) { return x.id === b.dataset.olid; })[0]; if (!e) return;
  var fut = (e.tutto ? e.inizio.slice(0, 10) + " 00:00" : e.inizio) > adessoS(), v = [];
  if (!DB.solaLettura && window.CRM_AZ && CRM_AZ.daEvento) v.push({ icon: "bolt", label: "Salva come azione", hint: fut ? "diventa una task (DA FARE)" : "diventa un'azione COMPLETATA", run: function () { CRM_AZ.daEvento(Object.assign({}, e, { deal: dealDi(e.id) })); } });
  if (e.web) v.push({ icon: "calendar", label: "Apri in Outlook", run: function () { window.open(e.web, "_blank", "noopener"); } });
  if (!v.length) return;
  if (typeof openMenu === "function") openMenu(ev, { text: e.titolo || "Evento Outlook", tag: "Outlook" }, v); else v[v.length - 1].run();
}
document.addEventListener("click", menuEvento);
document.addEventListener("contextmenu", menuEvento);
/* 8/12: eventi creati qui con «Collega a Deal»: il deal si ricorda in questo browser, e «Salva come azione» lo propone */
var KD = "crm_outlook_deal";
function dealDi(id) { try { return (JSON.parse(localStorage.getItem(KD) || "{}") || {})[id] || ""; } catch (e) { return ""; } }
function ricordaDeal(id, d) { try { var m = JSON.parse(localStorage.getItem(KD) || "{}") || {}; m[id] = d; localStorage.setItem(KD, JSON.stringify(m)); } catch (e) {} }
function adessoS() { var d = new Date(); return isoD(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }

/* 7/12 (Paolo): «Aggiungi evento semplice» = evento nel calendario Outlook principale (non è un'azione del CRM); di partenza senza promemoria.
   Il modulo sta nel pannello azione, al posto del modulo dell'azione (Paolo: «non voglio questo ennesimo livello»): azioni.js lo mette con modulo() e monta(). */
function inAgenda() { var ag = document.getElementById("bAz2A"); return !!(ag && ag.classList.contains("on") && ag.offsetParent); }
function dtl(x) { return isoD(x) + "T" + pad(x.getHours()) + ":" + pad(x.getMinutes()); }
function modulo(quando) {
  var q = String(quando || "").replace(" ", "T").slice(0, 16);
  if (!q) { var x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); q = dtl(x); }
  var f = new Date(q); f.setHours(f.getHours() + 1);
  return '<form id="olF" class="az-f ol-mod" novalidate>' +
    /* 8/12 (Paolo): niente frase di spiegazione; in cima la spunta «Collega a Deal», che apre la barra di ricerca dei deal */
    (window.CRM_AZ && CRM_AZ.cercaDeal ? '<label class="az-swl ol-ck"><input type="checkbox" name="collega"><i></i><span>' + (typeof icon === "function" ? icon("bolt", "ic sm") : "") + 'Collega a Deal</span></label>' +
      '<div class="ol-dl" hidden>' + CRM_AZ.cercaDeal('name="deal"', "") + "</div>" : "") +
    (inAgenda() ? '<p class="sosp-err" id="olAg">L\u2019Agenda task mostra solo le task. Questo evento lo vedrai in Settimana e Mese.</p>' : "") +   // 7/12 (Paolo): dall'Agenda si può, ma con l'avviso
    '<label>Titolo<input type="text" name="titolo" maxlength="250" required></label>' +
    '<label class="az-swl ol-ck"><input type="checkbox" name="tutto"><i></i><span>Tutto il giorno</span></label>' +
    '<div class="ol-r"><label>Inizio<input type="datetime-local" name="inizio" required value="' + esc(q) + '"></label><label>Fine<input type="datetime-local" name="fine" value="' + esc(dtl(f)) + '"></label></div>' +
    '<label>Luogo<input type="text" name="luogo" maxlength="250"></label>' +
    '<label class="az-swl ol-ck"><input type="checkbox" name="promemoria"><i></i><span>Promemoria 15 minuti prima</span></label>' +
    '<p class="sosp-err" id="olErr" role="alert" hidden></p>' +
    '<div class="buttons"><span class="spacer"></span><button type="button" id="olAnn">Annulla</button><button type="submit" class="primary" id="olOk">Crea in Outlook</button></div></form>';
}
function monta(root) {
  var F = root.querySelector("#olF"); if (!F) return;
  F.elements.tutto.addEventListener("change", function () { ["inizio", "fine"].forEach(function (n) { var x = F.elements[n], v = x.value; x.type = F.elements.tutto.checked ? "date" : "datetime-local"; x.value = F.elements.tutto.checked ? v.slice(0, 10) : (v.length === 10 ? v + (n === "inizio" ? "T09:00" : "T10:00") : v); }); });
  if (F.elements.collega) F.elements.collega.addEventListener("change", function () { var w = F.querySelector(".ol-dl"); w.hidden = !F.elements.collega.checked; if (!w.hidden) w.querySelector(".dl-q").focus(); });
  F.elements.inizio.addEventListener("change", function () { var i = F.elements.inizio.value, f = F.elements.fine; if (!i || F.elements.tutto.checked) return; if (!f.value || f.value <= i) { var d = new Date(i); d.setHours(d.getHours() + 1); f.value = dtl(d); } });
  F.addEventListener("submit", function (ev) {
    ev.preventDefault(); var E = F.elements, err = F.querySelector("#olErr"); err.hidden = true;
    var tutto = E.tutto.checked, ini = E.inizio.value, fin = E.fine.value, dl = E.collega && E.collega.checked ? E.deal.value : "";
    var m = E.collega && E.collega.checked && !dl ? "Scegli il deal (o togli la spunta «Collega a Deal»)." : !E.titolo.value.trim() ? "Scrivi il titolo." : !ini ? "Indica " + (tutto ? "il giorno." : "giorno e ora d'inizio.") : fin && fin < ini ? "La fine è prima dell'inizio." : "";
    if (m) { err.textContent = m; err.hidden = false; return; }
    var ok = F.querySelector("#olOk"); ok.disabled = true;
    DB.funzione("ms-collega", { azione: "evento", schema: DB.schema, titolo: E.titolo.value.trim(), tutto: tutto, inizio: tutto ? ini.slice(0, 10) + "T00:00" : ini, fine: fin ? (tutto ? fin.slice(0, 10) + "T00:00" : fin) : "",
      luogo: E.luogo.value.trim(), promemoria: E.promemoria.checked, nota: dl ? "Deal: " + CRM_AZ.etDeal(dl) + " \u2014 dal CRM Citiculture" : "" })
      .then(function (r) { if (dl && r && r.id) ricordaDeal(r.id, dl); if (MODO === "task") { MODO = "tutti"; try { localStorage.setItem(KM, MODO); } catch (e) {} } avviso("Evento creato nel tuo calendario Outlook"); if (window.CRM_AZ && CRM_AZ.fineEvento) CRM_AZ.fineEvento(); return leggiEventi(); })
      .catch(function (e) { err.textContent = "Outlook: " + e.message; err.hidden = false; ok.disabled = false; });
  });
}
function nuovoEvento(o) {   // da «+ Evento» e dal menu del giorno: si apre il pannello azione già sul modulo dell'evento
  if (!puoScrivere()) { avviso("Per creare eventi collega Outlook dal menu della sigla"); return; }
  o = o || {}; if (window.CRM_AZ && CRM_AZ.nuova) CRM_AZ.nuova("", { quando: o.quando || "", evento: true });
}
function puoScrivere() { return !!ST.collegato && !DB.solaLettura; }

/* 7/12: pulsante «+ Evento» accanto a «+ Azione» nella barra dell'area Azioni */
function pulsanteBarra() {
  var n = document.getElementById("az2Nuovo"), b = document.getElementById("az2Evento"); if (!n) return;
  if (!puoScrivere()) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement("button"); b.type = "button"; b.id = "az2Evento"; b.className = "ol-nuovo"; b.title = "Nuovo evento nel tuo calendario Outlook (non è un\u2019azione)";
  b.innerHTML = (typeof icon === "function" ? icon("plus") : "+") + " Evento"; b.addEventListener("click", function () { nuovoEvento({}); });
  n.insertAdjacentElement("afterend", b);
}

/* 7/12: dopo un salvataggio di azioni si aggiornano i calendari «CRM Citiculture» di chi ha collegato Outlook (anche dei colleghi) */
var TT = 0;
window.addEventListener("crm-azioni-salvate", function () {
  if (DB.solaLettura || !ST.pronto) return;
  clearTimeout(TT); TT = setTimeout(function giro(n) {
    DB.funzione("ms-collega", { azione: "task", schema: DB.schema })
      .then(function (r) { if (r && r.io && r.io.occupato && (n || 0) < 3) TT = setTimeout(function () { giro((n || 0) + 1); }, 30000); })   // 7/12: un altro giro stava scrivendo; si riprova
      .catch(function () {});
  }, 8000);
});

function selettore(vista) {   // HTML del selettore per la barra dell'area Azioni (vuoto se Outlook non è collegato)
  if (!ST.collegato || DB.solaLettura || vista === "ag") return "";
  var m = MODO;
  var b = function (k, lg, sh, tip) { return '<button type="button" data-olmodo="' + k + '" aria-pressed="' + (m === k) + '" title="' + esc(tip) + '"><span class="lg">' + lg + '</span><span class="sh">' + sh + "</span></button>"; };
  return '<span class="ol-sel" role="group" aria-label="Cosa mostrare nel calendario">' + b("task", "Solo task", "Task", "Solo le azioni del CRM") +
    b("tutti", "Tutti gli impegni", "Tutto", "Le azioni del CRM e gli appuntamenti del tuo calendario Outlook") + b("mio", "Solo il mio calendario", "Mio", "Solo gli appuntamenti del tuo calendario Outlook, senza le azioni del CRM") + "</span>";
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-olmodo]"); if (!b) return;
  MODO = MODI.indexOf(b.dataset.olmodo) >= 0 ? b.dataset.olmodo : "task"; try { localStorage.setItem(KM, MODO); } catch (e) {}
  ridisegna();
});

/* dati */
function finestra() { var o = new Date(), da = new Date(o.getFullYear(), o.getMonth() - 3, 1), a = new Date(o.getFullYear(), o.getMonth() + 13, 0); return [isoD(da), isoD(a)]; }
function leggiEventi() {
  var f = finestra();
  return DB.rpc("crm_outlook_eventi", { p_da: f[0], p_a: f[1] }).then(function (l) { EV = Array.isArray(l) ? l : []; PERDAY = null; ridisegna(); });
}
function leggiStato() { return DB.rpc("crm_outlook_stato").then(function (s) { ST = Object.assign({ pronto: true }, s || { collegato: false }); return ST; }); }
function sincronizza(forza) {
  if (!ST.collegato || OCCUPATO) return Promise.resolve();
  OCCUPATO = true;
  return DB.funzione("ms-collega", { azione: "sincronizza", schema: DB.schema, forza: !!forza })
    .then(function (r) { if (r && r.collegato === false) { ST.collegato = false; EV = []; PERDAY = null; ridisegna(); return; } if (r && !r.saltato) return leggiEventi().then(leggiStato).then(function () { if (forza) avviso("Calendario Outlook aggiornato: " + (r.eventi || 0) + " eventi" + (r.avvisoTask ? " · calendario CRM: " + r.avvisoTask : r.task ? " · calendario CRM aggiornato" : "")); }); if (forza) avviso("Calendario Outlook già aggiornato"); })
    .catch(function (e) { ST.errore = e.message; if (forza || e.stato === 409) avviso("Outlook: " + e.message); })
    .then(function () { OCCUPATO = false; });
}
function collega() {
  var u = new URL(location.href); u.searchParams.delete("outlook"); u.searchParams.delete("motivo"); u.hash = "";
  DB.funzione("ms-collega", { azione: "collega", schema: DB.schema, ritorno: u.toString() })
    .then(function (r) { if (r && r.url) location.href = r.url; })
    .catch(function (e) { avviso("Non riesco a collegare Outlook: " + e.message); });
}
function scollega() {
  DB.funzione("ms-collega", { azione: "scollega", schema: DB.schema })
    .then(function () { ST = { collegato: false, pronto: true }; EV = []; PERDAY = null; ridisegna(); pulsanteBarra(); avviso("Outlook scollegato: i suoi eventi non compaiono più nel CRM"); })
    .catch(function (e) { avviso("Non riesco a scollegare Outlook: " + e.message); });
}
function hh(t) { if (!t) return "mai"; var d = new Date(t); return isoD(d) === isoD(new Date()) ? "oggi alle " + pad(d.getHours()) + ":" + pad(d.getMinutes()) : d.toLocaleDateString("it-IT") + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function voce() {   // voce del menu della sigla (utenti.js)
  if (DB.solaLettura) return null;
  if (!ST.collegato) return { icon: "calendar", label: "Collega Outlook", hint: "il tuo calendario Microsoft 365", run: collega };
  return { icon: "calendar", label: "Outlook", hint: (ST.email || "collegato") + (ST.errore ? " · errore" : ""), sub: [
    { label: "Aggiorna ora", hint: "ultimo: " + hh(ST.sincronizzato_il), run: function () { sincronizza(true); } },
    { label: "Ricollega", hint: "altro account o permessi nuovi", run: collega },
    "-", { label: "Scollega", danger: true, run: scollega }] };
}

window.CRM_OUTLOOK = { eventi: eventi, chip: chip, voce: voce, selettore: selettore, nuovoEvento: nuovoEvento, modulo: modulo, monta: monta, puoScrivere: puoScrivere, modo: function () { return MODO; }, stato: function () { return Object.assign({}, ST, { eventi: EV.length }); }, sincronizza: sincronizza };

/* avvio */
if (DB.solaLettura) return;
(function esitoRitorno() {   // tornati da Microsoft
  var p = new URLSearchParams(location.search), o = p.get("outlook"); if (!o) return;
  var m = p.get("motivo") || "";
  setTimeout(function () { avviso(o === "collegato" ? "Outlook collegato: carico il tuo calendario…" : "Outlook non collegato: " + (m || "errore")); }, 800);
  var u = new URL(location.href); u.searchParams.delete("outlook"); u.searchParams.delete("motivo"); history.replaceState(null, "", u.toString());
})();
leggiStato().then(function (s) {
  if (!s.collegato) return;
  ridisegna(); pulsanteBarra();   // il selettore e «+ Evento» compaiono appena si sa che Outlook è collegato
  return leggiEventi().then(function () { return sincronizza(false); });
}).catch(function () { ST = { collegato: false, pronto: false }; });   // database senza la migrazione 017: Outlook semplicemente non c'è
TIMER = setInterval(function () { sincronizza(false); }, 15 * 60e3);
})();
