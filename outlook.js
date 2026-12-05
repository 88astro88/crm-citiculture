/* CRM Citiculture — CALENDARIO OUTLOOK NELLE VISTE SETTIMANA E MESE (4/12/2026, voce 72, primo passo: sola lettura).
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
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
function pad(n) { return ("0" + n).slice(-2); }
function isoD(x) { return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
function plus(g, n) { var p = g.split("-"), x = new Date(+p[0], +p[1] - 1, +p[2]); x.setDate(x.getDate() + n); return isoD(x); }
function ridisegna() { if (window.CRM_AZ && CRM_AZ.ridisegna) CRM_AZ.ridisegna(); }
function avviso(m) { if (typeof toast === "function") toast(m); }

var css = document.createElement("style");
css.textContent = ".ev.ol-ev{background:transparent;border:1px dashed var(--line-strong,var(--line,#9aa0a6));color:inherit;opacity:.9}" +
  ".ev.ol-ev:hover{opacity:1;border-style:solid}.ev.ol-ev .ic{opacity:.7}";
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
  if (!ST.collegato || !EV.length) return [];
  if (!PERDAY) indicizza();
  var l = []; for (var g = da, n = 0; g <= a && n < 62; g = plus(g, 1), n++) if (PERDAY[g]) l = l.concat(PERDAY[g]);
  return l;
}
function chip(x) {
  var e = x.ev, ora = e.tutto ? "" : e.inizio.slice(11, 16) + " ", tit = e.titolo || (e.privato ? "Privato" : "(senza titolo)");
  var tip = "Outlook · " + tit + (e.tutto ? " · tutto il giorno" : " · " + e.inizio.slice(11, 16) + "–" + e.fine.slice(11, 16)) + (e.luogo ? " · " + e.luogo : "") + (e.web ? " · clic per aprire in Outlook" : "");
  return '<button type="button" class="ev ol-ev" data-olid="' + esc(e.id) + '" title="' + esc(tip) + '">' + (typeof icon === "function" ? icon("calendar", "ic sm") : "") + "<span>" + esc(ora) + esc(tit) + "</span></button>";
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-olid]"); if (!b) return;
  var e = EV.filter(function (x) { return x.id === b.dataset.olid; })[0]; if (e && e.web) window.open(e.web, "_blank", "noopener");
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
    .then(function (r) { if (r && r.collegato === false) { ST.collegato = false; EV = []; PERDAY = null; ridisegna(); return; } if (r && !r.saltato) return leggiEventi().then(leggiStato).then(function () { if (forza) avviso("Calendario Outlook aggiornato: " + (r.eventi || 0) + " eventi"); }); if (forza) avviso("Calendario Outlook già aggiornato"); })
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
    .then(function () { ST = { collegato: false, pronto: true }; EV = []; PERDAY = null; ridisegna(); avviso("Outlook scollegato: i suoi eventi non compaiono più nel CRM"); })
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

window.CRM_OUTLOOK = { eventi: eventi, chip: chip, voce: voce, stato: function () { return Object.assign({}, ST, { eventi: EV.length }); }, sincronizza: sincronizza };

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
  return leggiEventi().then(function () { return sincronizza(false); });
}).catch(function () { ST = { collegato: false, pronto: false }; });   // database senza la migrazione 017: Outlook semplicemente non c'è
TIMER = setInterval(function () { sincronizza(false); }, 15 * 60e3);
})();
