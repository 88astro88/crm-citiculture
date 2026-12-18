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
/* 10/12 (Paolo, voce 72): pannello «Calendari» nel menu laterale dell'area Azioni (Settimana e Mese), come nel Calendario unificato.
   CALS = i miei calendari Outlook (crm_outlook_calendari, migrazione 020): spunta e colore stanno nel database, per persona.
   CALOK = il database ha la 020 (senza, niente pannello e si vede solo il calendario principale, come prima). */
var CALS = [], CALOK = false;
/* decisione di Paolo del 10/12: i calendari condivisi dai colleghi vengono dopo; il database li conosce già (spenti), il pannello non li mostra */
var CONDIVISI = false;
var TAV = ["#3B6FE0", "#D9603B", "#2E9461", "#9B59D0", "#D4A21E", "#1E9AB0", "#D0487F", "#6A7FDB", "#7FA63A", "#C27C3A", "#5E6B7D", "#1FA39A"];   // tavolozza del Calendario unificato
if (typeof ICONS !== "undefined" && !ICONS.lock) ICONS.lock = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>';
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
  /* 10/12: il colore del calendario. Mai testo sul colore pieno: sfondo tenue (15%, nel tema scuro 30%) e barra piena a sinistra */
  ".ev.ol-ev.ol-c{background:color-mix(in srgb,var(--olc) 15%,var(--c-bg));border-left:3px solid var(--olc);opacity:1}[data-theme=dark] .ev.ol-ev.ol-c{background:color-mix(in srgb,var(--olc) 30%,var(--c-bg));border-left-color:color-mix(in srgb,var(--olc) 75%,#fff)}" +
  /* pannello «Calendari» */
  "#olCal{margin-bottom:var(--s-4,16px)}#olCal:empty{display:none}#olCal h2{display:flex;align-items:center}" +
  "#azSide2 h2.ol-fis{display:flex;align-items:center;gap:6px;cursor:pointer;user-select:none}#azSide2 h2.ol-fis .ic{transition:transform .3s ease}#azSide2 h2.ol-fis[aria-expanded=false] .ic{transform:rotate(-90deg)}" +
  /* 11/12 (Paolo): i due elenchi scorrono aprendosi e chiudendosi, in una cornice col colore di dettaglio e gli angoli arrotondati */
  "#azSide2 .ol-fb{display:grid;grid-template-rows:1fr;transition:grid-template-rows .3s ease,opacity .3s ease;margin-bottom:var(--s-3,12px)}#azSide2 .ol-fb.chiuso{grid-template-rows:0fr;opacity:0;margin-bottom:0}" +
  "#azSide2 .ol-fin{overflow:hidden;min-height:0}#azSide2 .ol-box,#azSide2 > .stack{border:1px solid var(--c-line);border-radius:var(--r-m,10px);padding:8px 10px}#olCal{margin-bottom:0}" +
  /* 11/12 (Paolo): bordo grigio chiaro, non a contrasto, anche nei Filtri senza fisarmonica (Agenda task). L'animazione resta anche con
     «riduci movimento» di Windows (prefers-reduced-motion): la vuole Paolo, ed è breve */
  "@media (prefers-reduced-motion: reduce){#azSide2 .ol-fb,#azSide2 h2.ol-fis .ic{transition-duration:.3s !important}}" +
  "#olCal .ol-ren{border:0;background:transparent;padding:0;width:18px;height:18px;min-width:0;min-height:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:inherit;opacity:0}#olCal .ol-ah:hover .ol-ren,#olCal .ol-ren:focus-visible{opacity:.7}" +
  "#olCal .ol-anin{flex:1;min-width:0;font:inherit;padding:1px 4px}#olCal .ol-ah{display:flex;align-items:center;gap:6px;padding:4px 0;font-weight:600}" +
  "#olCal .ol-chev{border:0;background:transparent;padding:0;width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:inherit}#olCal .ol-acct.chiuso .ol-chev{transform:rotate(-90deg)}#olCal .ol-acct.chiuso .ol-ab{display:none}" +
  "#olCal .ol-an{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}#olCal .ol-prov{font-size:11px;font-weight:600;padding:1px 6px;border:1px solid var(--line,#ccc);border-radius:6px;opacity:.8}" +
  "#olCal .ol-cr{display:flex;align-items:center;gap:8px;padding:3px 0 3px 24px;cursor:pointer;font-weight:400}#olCal .ol-cr .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
  "#olCal .ol-cr.spento .nm,#olCal .ol-cr.nt .nm{opacity:.55}#olCal .ol-cr.crm{cursor:default}#olCal .ol-cr .ic{opacity:.6}" +
  "#olCal .ol-dot{width:14px;height:14px;min-width:0;min-height:0;max-height:14px;align-self:center;box-sizing:border-box;border-radius:4px;border:0;padding:0;flex:none;cursor:pointer}#olCal .ol-cr.crm .ol-dot{cursor:default}" +
  "#olCal .ol-st{width:8px;height:8px;border-radius:50%;flex:none}#olCal .ol-st[data-st=ok]{background:var(--c-ok)}#olCal .ol-st[data-st=err]{background:var(--c-danger);box-shadow:0 0 0 3px color-mix(in srgb,var(--c-danger) 25%,transparent)}" +
  "#olCal .ol-nasc{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:13px;cursor:pointer}#olCal .ol-nasc span{flex:1}#olCal .ol-nasc .toggle{flex:none;margin-right:6px}#olCal .hint{font-size:12px;opacity:.75;margin:6px 0 0}" +
  ".ol-pal{position:fixed;z-index:60;display:grid;grid-template-columns:repeat(6,22px);gap:6px;padding:10px;background:var(--c-bg);border:1px solid var(--line,#ccc);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.18)}" +
  ".ol-pal button{width:22px;height:22px;border-radius:5px;border:0;padding:0;cursor:pointer}.ol-pal button[aria-pressed=true]{outline:2px solid var(--c-text,#000);outline-offset:2px}.ol-pal .ol-palms{grid-column:1/-1;width:auto;height:auto;padding:4px 6px;background:transparent;border:1px solid var(--line,#ccc);font-size:12px;color:inherit}" +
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
  return l.filter(function (x) { return !fatti[x.ev.id] && visibile(x.ev); });
}
function calDi(e) { if (!e.cal) return null; for (var i = 0; i < CALS.length; i++) if (CALS[i].id === e.cal) return CALS[i]; return null; }
function visibile(e) { var c = calDi(e); return !CALOK || !c || !!c.acceso; }   // un evento di un calendario sconosciuto (letto prima della 020) si vede
function chip(x) {
  var e = x.ev, ora = e.tutto ? "" : e.inizio.slice(11, 16) + " ", tit = e.titolo || (e.privato ? "Privato" : "(senza titolo)"), c = calDi(e);
  var tip = "Outlook" + (c ? " · " + c.nome : "") + " · " + tit + (e.tutto ? " · tutto il giorno" : " · " + e.inizio.slice(11, 16) + "–" + e.fine.slice(11, 16)) + (e.luogo ? " · " + e.luogo : "") +
    (e.anche && e.anche.length ? " · anche in: " + e.anche.join(", ") : "") + (e.web ? " · clic per aprire in Outlook" : "");
  var col = c && /^#[0-9A-Fa-f]{6}$/.test(c.colore) ? c.colore : "";
  return '<button type="button" class="ev ol-ev' + (col ? " ol-c" : "") + '" data-olid="' + esc(e.id) + '" title="' + esc(tip) + '"' + (col ? ' style="--olc:' + col + '"' : "") + ">" + (typeof icon === "function" ? icon("calendar", "ic sm") : "") + "<span>" + esc(ora) + esc(tit) + "</span></button>";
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
/* 11/12 (voce 76): manda una mail dalla casella Outlook di chi è entrato (ms-collega, azione «mail»). o = {a, cc, oggetto, testo, allegati} */
function mandaMail(o) { return DB.funzione("ms-collega", Object.assign({ azione: "mail", schema: DB.schema }, o)); }
/* 18/12 (Paolo, voce 76 punto 4): le firme della mail, una o più per persona, nel database (migrazione 023); ognuno vede solo le sue */
function firme() { return DB.rpc("crm_firme"); }
function salvaFirma(f) { return DB.rpc("crm_firma_salva", { p_id: f.id || null, p_nome: f.nome, p_html: f.html, p_predefinita: !!f.predefinita }); }
function eliminaFirma(id) { return DB.rpc("crm_firma_elimina", { p_id: id }); }
/* 14/12 (Paolo, voce 80): interruttore della funzione mail, uguale per tutti (impostazione «posta_attiva», migrazione 022).
   Spenta: la colonna della mail la vede solo il superamministratore (Paolo, 14/12: «solo superadmin»); gli altri registrano le mail come prima. Si legge all'avvio;
   database senza la 022 o lettura non riuscita = spenta. La cambia il superamministratore da Impostazioni › «Mail dal CRM». */
var POSTA = false;
function admin() { return !!(window.CRM_ACC && CRM_ACC.isSuper && CRM_ACC.isSuper()); }   // solo il superamministratore
function leggiPosta() { return DB.rpc("crm_impostazioni").then(function (o) { POSTA = !!(o && o.posta_attiva === true); }, function () { POSTA = false; }); }
function postaVisibile() { return POSTA || admin(); }
function vocePosta() {   // voce del menu Impostazioni (utenti.js), solo per il superamministratore
  if (!admin()) return null;
  return { icon: "mail", label: "Mail dal CRM", hint: POSTA ? "attiva per tutti" : "nascosta: la vedi solo tu", disabled: !!DB.solaLettura, run: function () {
    var on = !POSTA;
    DB.rpc("crm_imposta", { p_chiave: "posta_attiva", p_valore: on }).then(function (o) {
      POSTA = !!(o && o.posta_attiva === true);
      avviso(POSTA ? "Mail dal CRM attiva per tutti (gli altri la vedono quando ricaricano la pagina)" : "Mail dal CRM nascosta: ora la vedi solo tu");
    }, function (e) { avviso("Impostazione non cambiata: " + ((e && e.message) || e)); });
  } };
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
  ridisegna(); aggiornaPannello();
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
    .then(function (r) { if (r && r.collegato === false) { ST.collegato = false; EV = []; PERDAY = null; ridisegna(); return; } if (r && !r.saltato) return leggiCalendari().then(leggiEventi).then(leggiStato).then(function () { aggiornaPannello(); if (forza) avviso("Calendario Outlook aggiornato: " + (r.eventi || 0) + " eventi" + (r.avvisoTask ? " · calendario CRM: " + r.avvisoTask : r.task ? " · calendario CRM aggiornato" : "")); }); if (forza) avviso("Calendario Outlook già aggiornato"); })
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
    .then(function () { ST = { collegato: false, pronto: true }; EV = []; CALS = []; PERDAY = null; ridisegna(); aggiornaPannello(); pulsanteBarra(); avviso("Outlook scollegato: i suoi eventi non compaiono più nel CRM"); })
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

/* ---- 10/12 (Paolo, voce 72): pannello «Calendari» (account → calendari, spunta, colore, pallino verde o rosso, «Mostra nascosti»).
   Sta in cima al menu laterale dell'area Azioni, in Settimana e Mese: azioni.js (lato2) mette quello che dà pannello(); qui lo si ridisegna da soli.
   Regole dal Calendario unificato (RISPOSTA_PANNELLO_CALENDARI.md): la spunta dell'account è solo una scorciatoia (tre stati);
   il pallino dice solo «va» (verde) o «non va» (rosso), il resto nel suggerimento; il clic sul quadratino del colore non tocca la spunta;
   il calendario «CRM Citiculture» c'è ma resta spento e bloccato (le task sono già nel CRM). */
var KN = "crm_outlook_nascosti", KC = "crm_outlook_chiuso";
/* 11/12 (Paolo): l'account si può rinominare (solo nel CRM, nel browser; vuoto = torna l'indirizzo); «Calendari» e «Filtri» nel menu
   laterale sono una fisarmonica: aprendone uno si chiude l'altro; di partenza aperto «Filtri». */
var KA = "crm_outlook_nome_account", KL = "crm_outlook_lato";
function nomeAccount() { try { return localStorage.getItem(KA) || ""; } catch (e) { return ""; } }
function latoCal() { try { return localStorage.getItem(KL) === "cal"; } catch (e) { return false; } }
function ls(k) { try { return localStorage.getItem(k) === "1"; } catch (e) { return false; } }
function lsSet(k, v) { try { localStorage.setItem(k, v ? "1" : "0"); } catch (e) {} }
function righe() { return CALS.filter(function (c) { return c.mio || c.principale || c.crm || CONDIVISI; }); }
function spuntabili() { return righe().filter(function (c) { return !c.crm && !c.non_trovato; }); }
function vistaAttuale() { return inAgenda() ? "ag" : "cal"; }
function pannello(vista) {   // HTML del pannello (contenitore vuoto se non c'è niente da mostrare: lo si riempie quando arrivano i calendari)
  setTimeout(aggiornaPannello, 0);   // la spunta a tre stati dell'account si dà solo da script
  return '<div id="olCal">' + dentro(vista) + "</div>";
}
function dentro(vista) {
  if (!ST.collegato || DB.solaLettura || vista === "ag" || !CALOK || !CALS.length) return "";
  var R = righe(), nasc = ls(KN), chiuso = ls(KC), nN = R.filter(function (c) { return !c.acceso && !c.crm; }).length;
  var S = spuntabili(), nOn = S.filter(function (c) { return c.acceso; }).length, errA = !!ST.errore || R.some(function (c) { return !c.crm && (c.errore || c.non_trovato) && c.acceso; });
  var ic = function (n, c) { return typeof icon === "function" ? icon(n, c || "ic sm") : ""; };
  var nA = nomeAccount() || ST.email || "Outlook", aperto = latoCal();
  var h = '<h2 class="ol-fis" data-ollato="cal" role="button" tabindex="0" aria-expanded="' + aperto + '">' + ic("down") + "Calendari</h2>" +
    '<div class="ol-fb' + (aperto ? "" : " chiuso") + '"><div class="ol-fin"><div class="ol-box">';   // 11/12: si apre e si chiude scorrendo (fisarmonica)
  h += '<div class="ol-acct' + (chiuso ? " chiuso" : "") + '"><div class="ol-ah">' +
    '<button type="button" class="ol-chev" data-olacc="apri" aria-label="Apri o chiudi" aria-expanded="' + !chiuso + '">' + ic("down") + "</button>" +
    '<input type="checkbox" data-olacc="tutti" title="Mostra o nascondi tutti i calendari"' + (nOn && nOn === S.length ? " checked" : "") + (nOn && nOn < S.length ? ' data-indet="1"' : "") + ">" +
    '<span class="ol-an" data-olacc="apri" title="' + esc((ST.email || "Outlook") + " · doppio clic per rinominare") + '">' + esc(nA) + '</span>' +
    '<button type="button" class="ol-ren" data-olren="1" title="Rinomina (solo nel CRM)" aria-label="Rinomina l\'account">' + ic("edit") + '</button><span class="ol-prov">Outlook</span>' +
    '<span class="ol-st" data-st="' + (errA ? "err" : nOn ? "ok" : "") + '" title="' + esc(errA ? "Qualcosa non va: " + (ST.errore || "un calendario non si legge") + " (menu della sigla › Outlook › Aggiorna ora o Ricollega)" : nOn ? "Collegato e aggiornato" : "Nessun calendario acceso") + '"></span></div><div class="ol-ab">';
  R.forEach(function (c) {
    var spento = !c.acceso && !c.crm;
    if (spento && !nasc) return;   // «Mostra nascosti» spento: le righe spente non si vedono
    var err = c.acceso && (c.errore || c.non_trovato), st = c.crm || !c.acceso ? "" : err ? "err" : "ok";
    var tip = c.crm ? "Qui Outlook mostra le task del CRM: nel CRM sono già le azioni, per questo resta spento" :
      c.non_trovato ? "Non trovato in Outlook (cancellato o non più condiviso): le scelte restano, nel caso torni" :
      c.errore ? "Non si legge: " + c.errore : (c.principale ? "Calendario principale" : c.mio ? "Calendario tuo" : "Condiviso da " + (c.proprietario || "un collega")) + (c.sola ? " · sola lettura" : "");
    h += '<label class="ol-cr' + (spento ? " spento" : "") + (c.crm ? " crm" : "") + (c.non_trovato ? " nt" : "") + '" data-olcal="' + esc(c.id) + '" title="' + esc(tip) + '">' +
      '<input type="checkbox" data-olspunta="' + esc(c.id) + '"' + (c.acceso && !c.crm ? " checked" : "") + (c.crm ? " disabled" : "") + ">" +
      '<button type="button" class="ol-dot" data-olcol="' + esc(c.id) + '" style="background:' + esc(c.colore) + '" title="' + (c.crm ? "" : "Cambia colore") + '"' + (c.crm ? " disabled" : "") + "></button>" +
      '<span class="nm">' + esc(c.nome || "(senza nome)") + "</span>" + (c.sola || c.crm ? ic("lock") : "") + '<span class="ol-st" data-st="' + st + '"></span></label>';
  });
  h += "</div></div>";
  if (nN) h += '<label class="ol-nasc"><span>Mostra nascosti (' + nN + ')</span><input type="checkbox" class="toggle" data-olacc="nascosti"' + (nasc ? " checked" : "") + "></label>";
  if (MODO === "task") h += '<p class="hint">Gli appuntamenti si vedono con «Tutti gli impegni» o «Solo il mio calendario».</p>';   // 11/12 (Paolo): tolta la nota sulla spunta
  return h + "</div></div></div>";
}
function aggiornaPannello() {
  var el = document.getElementById("olCal"); if (!el) return;
  el.innerHTML = dentro(vistaAttuale());
  var t = el.querySelector('[data-olacc="tutti"]'); if (t) t.indeterminate = !!t.dataset.indet;   // il terzo stato si dà solo da script
  fisarmonica(el);
}
function fisarmonica(el) {   // i Filtri sono di azioni.js (lato2): qui si chiudono solo se c'è il pannello «Calendari» ed è aperto
  var side = el.parentNode; if (!side) return;
  var hf = null; for (var n = el.nextElementSibling; n; n = n.nextElementSibling) if (n.tagName === "H2") { hf = n; break; }
  if (!hf) return;
  var st = hf.nextElementSibling, c = el.innerHTML !== "" && latoCal();
  hf.classList.toggle("ol-fis", el.innerHTML !== ""); hf.dataset.ollato = "filtri";
  if (el.innerHTML !== "") { hf.setAttribute("role", "button"); hf.tabIndex = 0; hf.setAttribute("aria-expanded", String(!c)); if (!hf.querySelector(".ic") && typeof icon === "function") hf.insertAdjacentHTML("afterbegin", icon("down", "ic sm")); }
  else { hf.removeAttribute("role"); hf.removeAttribute("tabindex"); hf.removeAttribute("aria-expanded"); var x = hf.querySelector(".ic"); if (x) x.remove(); }
  if (!st) return;
  var fb = st.classList.contains("ol-fb") ? st : null;
  if (!fb && st.classList.contains("stack")) {   // i filtri entrano nella stessa cornice del pannello (bordo e scorrimento)
    if (el.innerHTML === "") return;
    fb = document.createElement("div"); fb.className = "ol-fb"; fb.innerHTML = '<div class="ol-fin"><div class="ol-box"></div></div>';
    st.parentNode.insertBefore(fb, st); fb.querySelector(".ol-box").appendChild(st);
  }
  if (fb) fb.classList.toggle("chiuso", c);
}
function scegliLato(k) {   // senza ridisegnare: così l'apertura e la chiusura scorrono
  try { localStorage.setItem(KL, k); } catch (e) {}
  var el = document.getElementById("olCal"); if (!el) return;
  var cal = k === "cal", hc = el.querySelector("h2.ol-fis"), fc = el.querySelector(".ol-fb");
  if (hc) hc.setAttribute("aria-expanded", String(cal)); if (fc) fc.classList.toggle("chiuso", !cal);
  fisarmonica(el);
}
document.addEventListener("click", function (ev) {
  var h = ev.target.closest && ev.target.closest("#azSide2 [data-ollato]"); if (!h || !document.getElementById("olCal")) return;
  scegliLato(h.dataset.ollato === "cal" && !latoCal() ? "cal" : "filtri");
});
document.addEventListener("keydown", function (ev) {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  var h = ev.target.closest && ev.target.closest("#azSide2 [data-ollato]"); if (!h) return;
  ev.preventDefault(); h.click();
});
function rinomina() {   // campo al posto del nome: Invio salva, Esc annulla, vuoto = torna l'indirizzo
  var a = document.querySelector("#olCal .ol-an"); if (!a) return;
  var i = document.createElement("input"); i.type = "text"; i.className = "ol-anin"; i.maxLength = 60; i.value = nomeAccount() || ST.email || ""; i.setAttribute("aria-label", "Nome dell'account nel CRM");
  a.replaceWith(i); i.focus(); i.select();
  var fatto = false, fine = function (salva) {
    if (fatto) return; fatto = true;
    if (salva) { var v = i.value.trim(); try { if (!v || v === ST.email) localStorage.removeItem(KA); else localStorage.setItem(KA, v); } catch (e) {} }
    aggiornaPannello();
  };
  i.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); fine(true); } else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fine(false); } });
  i.addEventListener("blur", function () { fine(true); });
}

function imposta(c, acceso, colore) {   // nel database (per persona); intanto si vede subito
  var prima = { acceso: c.acceso, colore: c.colore };
  if (acceso !== null) c.acceso = acceso; if (colore) c.colore = colore;
  PERDAY = null; aggiornaPannello(); ridisegna();
  return DB.rpc("crm_outlook_calendario_imposta", { p_id: c.id, p_acceso: acceso, p_colore: colore || null })
    .catch(function (e) { c.acceso = prima.acceso; c.colore = prima.colore; aggiornaPannello(); ridisegna(); avviso("Non riesco a salvare la scelta del calendario: " + e.message); throw e; });
}
function calPerId(id) { for (var i = 0; i < CALS.length; i++) if (CALS[i].id === id) return CALS[i]; return null; }
document.addEventListener("change", function (ev) {
  var x = ev.target; if (!x.closest || !x.closest("#olCal")) return;
  if (x.dataset.olacc === "nascosti") { lsSet(KN, x.checked); aggiornaPannello(); return; }
  var accendo = x.checked, l = x.dataset.olacc === "tutti" ? spuntabili() : [calPerId(x.dataset.olspunta)].filter(function (c) { return c && !c.crm; });
  var nuovi = l.filter(function (c) { return accendo && !c.acceso; });
  Promise.all(l.map(function (c) { return imposta(c, accendo, null); })).then(function () {
    if (nuovi.length) { avviso("Carico gli appuntamenti di " + (nuovi.length === 1 ? "«" + nuovi[0].nome + "»" : nuovi.length + " calendari") + "…"); sincronizza(true); }   // un calendario appena acceso non ha ancora eventi copiati
  }).catch(function () {});
});
document.addEventListener("click", function (ev) {
  if (ev.target.closest && ev.target.closest("#olCal [data-olren]")) { ev.preventDefault(); ev.stopPropagation(); rinomina(); return; }
  if (ev.target.closest && ev.target.closest("#olCal .ol-anin")) return;
  var x = ev.target.closest && ev.target.closest("#olCal [data-olacc=apri], #olCal [data-olcol]"); if (!x) return;
  ev.preventDefault(); ev.stopPropagation();   // il quadratino del colore sta nella riga: non deve spuntare la casella
  if (x.dataset.olacc === "apri") { lsSet(KC, !ls(KC)); aggiornaPannello(); if (ev.detail === 2 && x.classList.contains("ol-an")) rinomina(); return; }   // doppio clic sul nome: il gruppo torna com'era e si rinomina
  var c = calPerId(x.dataset.olcol); if (c && !c.crm) tavolozza(c, x);
}, true);
function chiudiTav() { var p = document.querySelector(".ol-pal"); if (p) p.remove(); }
function tavolozza(c, dove) {
  var p = document.querySelector(".ol-pal"); if (p && p.dataset.cal === c.id) { chiudiTav(); return; } chiudiTav();
  p = document.createElement("div"); p.className = "ol-pal"; p.dataset.cal = c.id; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Colore di " + c.nome);
  p.innerHTML = TAV.map(function (k) { return '<button type="button" data-olk="' + k + '" style="background:' + k + '" aria-label="' + k + '" aria-pressed="' + (k.toLowerCase() === String(c.colore).toLowerCase()) + '"></button>'; }).join("") +
    (c.colore_ms && /^#?[0-9A-Fa-f]{6}$/.test(c.colore_ms) ? '<button type="button" class="ol-palms" data-olk="#' + esc(c.colore_ms.replace("#", "")) + '">Colore di Outlook</button>' : "");
  document.body.appendChild(p);
  var r = dove.getBoundingClientRect(); p.style.left = Math.min(r.left, innerWidth - p.offsetWidth - 8) + "px"; p.style.top = (r.bottom + 6) + "px";
  p.addEventListener("click", function (ev) { var b = ev.target.closest("[data-olk]"); if (!b) return; chiudiTav(); imposta(c, null, b.dataset.olk).catch(function () {}); });
}
document.addEventListener("mousedown", function (ev) { if (!ev.target.closest || !ev.target.closest(".ol-pal, [data-olcol]")) chiudiTav(); });
document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") chiudiTav(); });
function leggiCalendari() {
  return DB.rpc("crm_outlook_calendari").then(function (l) { CALS = Array.isArray(l) ? l : []; CALOK = true; PERDAY = null; aggiornaPannello(); ridisegna(); })
    .catch(function () { CALS = []; CALOK = false; aggiornaPannello(); });   // database senza la 020: niente pannello
}

window.CRM_OUTLOOK = { pannello: pannello, calendari: function () { return CALS.slice(); }, eventi: eventi, chip: chip, voce: voce, selettore: selettore, nuovoEvento: nuovoEvento, modulo: modulo, monta: monta, puoScrivere: puoScrivere, mandaMail: mandaMail, firme: firme, salvaFirma: salvaFirma, eliminaFirma: eliminaFirma, postaAttiva: function () { return POSTA; }, postaVisibile: postaVisibile, vocePosta: vocePosta, modo: function () { return MODO; }, stato: function () { return Object.assign({}, ST, { eventi: EV.length }); }, sincronizza: sincronizza };

/* avvio */
leggiPosta();   // 14/12 (voce 80): anche in «Vedi come», per vedere il pannello come lo vede l'altra persona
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
  return leggiCalendari().then(leggiEventi).then(function () { return sincronizza(false); });
}).catch(function () { ST = { collegato: false, pronto: false }; });   // database senza la migrazione 017: Outlook semplicemente non c'è
TIMER = setInterval(function () { sincronizza(false); }, 15 * 60e3);
})();
