/* CRM Citiculture — ESPORTA IN EXCEL (21/12/2026, richiesta e decisioni di Paolo; migrazione 028).
   Solo nella versione online (lo carica db.js dopo posta.js). Si apre da Impostazioni › «Esporta e importa», per ogni utente.
   - Un solo file Excel: Info, Deal, Contatti, Aziende, Azioni, Istruzioni, Valori ammessi. Niente CSV (Paolo, 21/12).
   - Permesso D6 dell'utenza: «no», «visibile» (ciò che vede: preimpostazione), «tutto» (lo dà solo il superamministratore).
     «visibile»: si leggono le tabelle con le regole di chi è entrato (CRM_DB.leggi), quindi il file ha esattamente ciò che vede.
     «tutto»: crm_esporta_tutto, che controlla il permesso nel database. Il superamministratore vede già tutto: legge come «visibile».
   - Ogni esportazione va nel registro (crm_esporta_registra; per «tutto» la scrive crm_esporta_tutto).
   - Il formato è pensato anche per l'importazione e per essere compilato da un'AI fuori dal CRM: un dato per cella, intestazioni
     chiare, codici DL- CT- AZ- AC- come legami tra fogli (vuoto = nuovo), date AAAA-MM-GG, foglio Istruzioni e Valori ammessi.
     «Scarica il modello vuoto» dà lo stesso file senza righe.
   Il file .xlsx si scrive a mano (ZIP senza compressione + SpreadsheetML), senza librerie: ARCHITETTURA.md §1. */
(function () {
"use strict";
var DB = window.CRM_DB;
var VUOTO = { voce: function () { return null; }, apri: function () {} };
if (!DB || !DB.rpc || !DB.leggi) { window.CRM_ESPORTA = VUOTO; return; }
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
function avviso(m, ms) { if (typeof toast === "function") toast(m, null, ms || 6000); }
function ic(n, c) { return typeof icon === "function" ? icon(n, c || "ic sm") : ""; }
var FORMATO = "crm-citiculture-excel 1";
var PERM = null;   // 'no' | 'visibile' | 'tutto' (dal database, crm_esporta_permesso)
function leggiPermesso() {
  if (DB.solaLettura) { PERM = "no"; return Promise.resolve(PERM); }
  return DB.rpc("crm_esporta_permesso").then(function (p) { PERM = p === "tutto" || p === "visibile" ? p : "no"; return PERM; }, function () { PERM = "no"; return PERM; });
}
function isSuper() { return !!(window.CRM_UT && CRM_UT.isSuper && CRM_UT.isSuper()); }

/* ================= scrittura del file .xlsx ================= */
var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {   // files: [{nome, dati: Uint8Array}] → Uint8Array (metodo 0, senza compressione)
  var enc = new TextEncoder(), parti = [], centr = [], pos = 0, d = new Date();
  var ora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), giorno = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  files.forEach(function (f) {
    var nome = enc.encode(f.nome), c = crc32(f.dati), n = f.dati.length;
    var h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, ora, true); h.setUint16(12, giorno, true);
    h.setUint32(14, c, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nome.length, true); h.setUint16(28, 0, true);
    var cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true); cd.setUint16(12, ora, true); cd.setUint16(14, giorno, true);
    cd.setUint32(16, c, true); cd.setUint32(20, n, true); cd.setUint32(24, n, true); cd.setUint16(28, nome.length, true); cd.setUint32(42, pos, true);
    parti.push(new Uint8Array(h.buffer), nome, f.dati); centr.push(new Uint8Array(cd.buffer), nome);
    pos += 30 + nome.length + n;
  });
  var dimC = centr.reduce(function (s, x) { return s + x.length; }, 0), fine = new DataView(new ArrayBuffer(22));
  fine.setUint32(0, 0x06054b50, true); fine.setUint16(8, files.length, true); fine.setUint16(10, files.length, true); fine.setUint32(12, dimC, true); fine.setUint32(16, pos, true);
  var tutto = parti.concat(centr, [new Uint8Array(fine.buffer)]), out = new Uint8Array(pos + dimC + 22), o = 0;
  tutto.forEach(function (x) { out.set(x, o); o += x.length; });
  return out;
}
function xe(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function col(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
/* un foglio: {nome, righe: [[...]], larghe: [n...], intestazione: vero se la prima riga è l'intestazione} */
function foglioXml(f) {
  var nc = Math.max(1, f.righe.reduce(function (m, r) { return Math.max(m, r.length); }, 0));
  var righe = f.righe.map(function (r, i) {
    return '<row r="' + (i + 1) + '">' + r.map(function (v, j) {
      if (v == null || v === "") return "";
      var ref = col(j) + (i + 1), st = f.intestazione && i === 0 ? ' s="1"' : f.titoli && f.titoli[i] ? ' s="2"' : "";
      if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '"' + st + "><v>" + v + "</v></c>";
      return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + "</t></is></c>";
    }).join("") + "</row>";
  }).join("");
  var larghe = "<cols>" + Array.apply(null, Array(nc)).map(function (_, j) { var w = (f.larghe && f.larghe[j]) || 16; return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>";
  var pane = f.intestazione ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  var filtro = f.intestazione && f.righe.length ? '<autoFilter ref="A1:' + col(nc - 1) + f.righe.length + '"/>' : "";
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    pane + larghe + "<sheetData>" + righe + "</sheetData>" + filtro + "</worksheet>";
}
function xlsx(fogli) {
  var enc = new TextEncoder(), F = [];
  var S = function (nome, testo) { F.push({ nome: nome, dati: enc.encode(testo) }); };
  var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  S("[Content_Types].xml", X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    fogli.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>");
  S("_rels/.rels", X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  S("xl/workbook.xml", X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
    fogli.map(function (f, i) { return '<sheet name="' + xe(f.nome) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets><definedNames>" +
    fogli.map(function (f, i) { if (!f.intestazione || !f.righe.length) return ""; var nc = f.righe.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
      return '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + xe(f.nome) + "'!$A$1:$" + col(nc - 1) + "$" + f.righe.length + "</definedName>"; }).join("") + "</definedNames></workbook>");
  S("xl/_rels/workbook.xml.rels", X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    fogli.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") +
    '<Relationship Id="rId' + (fogli.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  S("xl/styles.xml", X + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF4"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  fogli.forEach(function (f, i) { S("xl/worksheets/sheet" + (i + 1) + ".xml", foglioXml(f)); });
  return zip(F);
}

/* ================= dalle tabelle ai fogli ================= */
var fmtRoma = (function () { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }); } catch (e) { return null; } })();
function roma(ts) {   // «AAAA-MM-GG HH:MM» nell'ora di Roma
  if (!ts) return ""; var d = new Date(ts); if (isNaN(d)) return String(ts);
  return fmtRoma ? fmtRoma.format(d).replace("T", " ").replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}).*$/, "$1 $2:$3").replace(" 24:", " 00:") : d.toISOString().slice(0, 16).replace("T", " ");
}
function giorno(ts) { return roma(ts).slice(0, 10); }
function sn(b) { return b ? "sì" : "no"; }
function num(v) { if (v == null || v === "") return ""; var n = Number(v); return isFinite(n) ? n : String(v); }
function per(l, k) { var m = {}; (l || []).forEach(function (x) { (m[x[k]] = m[x[k]] || []).push(x); }); return m; }
function perId(l) { var m = {}; (l || []).forEach(function (x) { m[x.id] = x; }); return m; }
var ESITO = { aperto: "aperto", vinto: "vinto", perso: "perso" };
var TIPI_REC = { email: "email", email_gen: "email generica", cell: "cellulare", tel: "telefono", centr: "centralino", sito: "sito", linkedin: "LinkedIn", sales: "Sales Navigator", cerca: "ricerca", facebook: "Facebook", instagram: "Instagram", x: "X", altro: "altro" };
var STATO_AZ = { da_fare: "da fare", completata: "completata" };
var SEP = "; ";

/* Colonne di ogni foglio: [intestazione, cosa contiene, obbligatoria per l'importazione, esempio, larghezza, valore(riga, contesto)].
   La stessa descrizione scrive i dati e il foglio Istruzioni. */
var COLONNE = {
  Deal: [
    ["Codice deal", "Codice del deal nel CRM. Vuoto = deal nuovo.", "no", "DL-060123", 12, function (d) { return d.codice; }],
    ["Nome del deal", "Il nome del deal, di solito il nome dell'azienda o del progetto.", "sì", "Rossi Vini · vigna Cavallerizza", 34, function (d) { return d.titolo; }],
    ["Pipeline", "Nome esatto di una pipeline (foglio Valori ammessi).", "sì", "PIACENZA", 14, function (d, c) { return c.pip(d.pipeline_id); }],
    ["Stato", "Nome esatto di uno stato di quella pipeline. Vuoto = Prospect.", "no", "Prospect", 16, function (d, c) { return c.stato(d.stato_id).nome || ""; }],
    ["Esito", "aperto, vinto o perso (dipende dallo stato).", "no", "aperto", 9, function (d, c) { return ESITO[c.stato(d.stato_id).tipo] || ""; }],
    ["Responsabile", "Nome e cognome di una persona del CRM (foglio Valori ammessi).", "no", "Paolo Astrua", 18, function (d, c) { return c.u(d.responsabile_id); }],
    ["Collaboratori", "Persone del team con ruolo collaboratore, separate da «; ».", "no", "", 18, function (d, c) { return c.team(d.id, "collaboratore"); }],
    ["A supporto", "Persone del team a supporto, separate da «; ».", "no", "", 18, function (d, c) { return c.team(d.id, "supporto"); }],
    ["Codice azienda", "Codice dell'azienda principale del deal (foglio Aziende).", "no", "AZ-000045", 12, function (d, c) { var a = c.azDeal(d.id)[0]; return a ? a.codice : ""; }],
    ["Azienda", "Nome dell'azienda principale del deal.", "no", "Rossi Vini Srl", 26, function (d, c) { var a = c.azDeal(d.id)[0]; return a ? a.nome : ""; }],
    ["Altre aziende (codici)", "Codici delle altre aziende del deal, separati da «; ».", "no", "", 16, function (d, c) { return c.azDeal(d.id).slice(1).map(function (a) { return a.codice; }).join(SEP); }],
    ["Codice contatto principale", "Codice del contatto principale (foglio Contatti).", "no", "CT-000210", 12, function (d, c) { var x = c.ctDeal(d.id)[0]; return x ? x.codice : ""; }],
    ["Contatto principale", "Nome e cognome del contatto principale.", "no", "Mario Rossi", 22, function (d, c) { var x = c.ctDeal(d.id)[0]; return x ? c.nomeCt(x) : ""; }],
    ["Altri contatti (codici)", "Codici degli altri contatti del deal, separati da «; ».", "no", "", 16, function (d, c) { return c.ctDeal(d.id).slice(1).map(function (x) { return x.codice; }).join(SEP); }],
    ["Descrizione", "Testo libero.", "no", "", 40, function (d) { return d.descrizione || ""; }],
    ["Origine", "Da dove arriva il deal (testo libero).", "no", "evento", 14, function (d) { return d.origine || ""; }],
    ["Obiettivo €", "Valore atteso, numero senza simbolo.", "no", "5000", 11, function (d) { return num(d.obiettivo_eur); }],
    ["Scadenza", "Data AAAA-MM-GG.", "no", "2027-03-31", 11, function (d) { return d.scadenza || ""; }],
    ["In standby", "sì o no.", "no", "no", 9, function (d) { return sn(d.standby); }],
    ["Motivo standby", "Obbligatorio se In standby = sì.", "no", "", 20, function (d) { return d.standby_motivo || ""; }],
    ["Nello stato dal", "Data e ora AAAA-MM-GG HH:MM (ora di Roma).", "no", "2026-12-01 09:30", 16, function (d) { return roma(d.stato_dal); }],
    ["Chiuso il", "Data e ora di chiusura (vinto o perso).", "no", "", 16, function (d) { return roma(d.chiusa_il); }],
    ["Motivo chiusura", "Perché è stato vinto o perso.", "no", "", 24, function (d) { return d.chiusura_motivo || ""; }],
    ["Importo chiusura €", "Solo per i vinti: numero senza simbolo.", "no", "", 12, function (d) { return num(d.chiusura_importo); }],
    ["Ultima azione fatta", "Data dell'ultima azione completata (solo lettura).", "no", "2026-12-17", 12, function (d, c) { return c.ultima(d.id); }],
    ["Prossima azione", "Data della prima azione da fare (solo lettura).", "no", "2027-01-04", 12, function (d, c) { var a = c.prossima(d.id); return a ? giorno(a.quando) : ""; }],
    ["Tipo prossima azione", "Tipo della prima azione da fare (solo lettura).", "no", "Email", 16, function (d, c) { var a = c.prossima(d.id); return a ? c.tipo(a.tipo) : ""; }],
    ["Creato il", "Data di creazione (solo lettura).", "no", "2026-11-30", 11, function (d) { return giorno(d.creato_il); }],
    ["Creato da", "Chi l'ha creato (solo lettura).", "no", "", 16, function (d, c) { return c.u(d.creato_da); }]
  ],
  Contatti: [
    ["Codice contatto", "Codice del contatto nel CRM. Vuoto = contatto nuovo.", "no", "CT-000210", 12, function (x) { return x.codice; }],
    ["Nome", "Nome di battesimo. Serve almeno uno tra Nome e Cognome.", "sì*", "Mario", 14, function (x) { return x.nome || ""; }],
    ["Cognome", "Cognome. Serve almeno uno tra Nome e Cognome.", "sì*", "Rossi", 16, function (x) { return x.cognome || ""; }],
    ["Saluto", "Come rivolgersi (Dott., Ing., …).", "no", "Dott.", 8, function (x) { return x.saluto || ""; }],
    ["Codice azienda", "Codice dell'azienda dove lavora (foglio Aziende). Per un'azienda nuova lasciare vuoto e scrivere Azienda.", "no", "AZ-000045", 12, function (x, c) { var l = c.azCt(x.id)[0]; return l ? l.az.codice : ""; }],
    ["Azienda", "Nome dell'azienda dove lavora.", "no", "Rossi Vini Srl", 24, function (x, c) { var l = c.azCt(x.id)[0]; return l ? l.az.nome : ""; }],
    ["Ruolo in azienda", "Ruolo o qualifica.", "no", "Direttore commerciale", 20, function (x, c) { var l = c.azCt(x.id)[0]; return l ? l.ruolo || "" : ""; }],
    ["Altre aziende (codici)", "Codici di altre aziende a cui è legato, separati da «; ».", "no", "", 14, function (x, c) { return c.azCt(x.id).slice(1).map(function (l) { return l.az.codice; }).join(SEP); }],
    ["Email", "Email principale.", "no", "mario.rossi@rossivini.it", 28, function (x, c) { return c.rec("contatto_id", x.id, ["email"], true); }],
    ["Altre email", "Altre email, separate da «; ».", "no", "", 24, function (x, c) { return c.rec("contatto_id", x.id, ["email", "email_gen"], false); }],
    ["Cellulare", "Cellulare principale, con il prefisso se estero.", "no", "+39 333 1234567", 16, function (x, c) { return c.rec("contatto_id", x.id, ["cell"], true); }],
    ["Telefono", "Telefono fisso principale.", "no", "", 16, function (x, c) { return c.rec("contatto_id", x.id, ["tel", "centr"], true); }],
    ["LinkedIn", "Indirizzo del profilo LinkedIn.", "no", "https://www.linkedin.com/in/mariorossi", 28, function (x, c) { return c.rec("contatto_id", x.id, ["linkedin"], true); }],
    ["Altri recapiti", "Altri recapiti nella forma «tipo: valore», separati da «; ».", "no", "", 24, function (x, c) { return c.altri("contatto_id", x.id, ["email", "email_gen", "cell", "tel", "centr", "linkedin"]); }],
    ["Lingue", "Lingue parlate.", "no", "italiano, inglese", 12, function (x) { return x.lingue || ""; }],
    ["Priorità", "A, B o C.", "no", "B", 8, function (x) { return x.priorita_dato || ""; }],
    ["Non reinviare", "sì o no: non mandargli altre comunicazioni.", "no", "no", 10, function (x) { return sn(x.non_reinviare); }],
    ["Motivo non reinviare", "Perché non reinviare.", "no", "", 18, function (x) { return x.non_reinviare_motivo || ""; }],
    ["Responsabile", "Persona del CRM che segue il contatto.", "no", "", 16, function (x, c) { return c.u(x.responsabile_id); }],
    ["Origine", "Da dove arriva il contatto.", "no", "", 12, function (x) { return x.origine || ""; }],
    ["Fonte", "Fonte del dato (file, sito, persona).", "no", "Aziende piacenza.xlsx", 16, function (x) { return x.fonte || ""; }],
    ["Descrizione", "Testo libero.", "no", "", 30, function (x) { return x.descrizione || ""; }],
    ["Note", "Testo libero.", "no", "", 30, function (x) { return x.note || ""; }],
    ["Deal (codici)", "Codici dei deal in cui è contatto, separati da «; » (solo lettura).", "no", "DL-060123", 16, function (x, c) { return c.dealDiCt(x.id); }],
    ["Creato il", "Data di creazione (solo lettura).", "no", "", 11, function (x) { return giorno(x.creato_il); }]
  ],
  Aziende: [
    ["Codice azienda", "Codice dell'azienda nel CRM. Vuoto = azienda nuova.", "no", "AZ-000045", 12, function (a) { return a.codice; }],
    ["Nome", "Ragione sociale o nome dell'azienda.", "sì", "Rossi Vini Srl", 28, function (a) { return a.nome; }],
    ["Tipo", "Cliente, Prospect, Fornitore, Partner o Istituzione.", "no", "Prospect", 12, function (a) { return a.tipo || ""; }],
    ["Settore", "Settore di attività.", "no", "vitivinicolo", 16, function (a) { return a.settore || ""; }],
    ["Dimensione", "Micro, Piccola, Media o Grande.", "no", "Media", 10, function (a) { return a.dimensione || ""; }],
    ["Fatturato", "Fatturato (testo libero).", "no", "", 12, function (a) { return a.fatturato || ""; }],
    ["Domini email", "Domini della posta aziendale, senza @, separati da «; ».", "no", "rossivini.it", 18, function (a) { return (a.domini || []).join(SEP); }],
    ["Sito", "Sito web.", "no", "https://www.rossivini.it", 24, function (a, c) { return c.rec("azienda_id", a.id, ["sito"], true); }],
    ["Email generica", "Casella generica (info@, commerciale@…).", "no", "info@rossivini.it", 24, function (a, c) { return c.rec("azienda_id", a.id, ["email_gen", "email"], true); }],
    ["Telefono", "Centralino o telefono principale.", "no", "", 16, function (a, c) { return c.rec("azienda_id", a.id, ["centr", "tel"], true); }],
    ["LinkedIn", "Pagina LinkedIn dell'azienda.", "no", "", 24, function (a, c) { return c.rec("azienda_id", a.id, ["linkedin"], true); }],
    ["Altri recapiti", "Altri recapiti nella forma «tipo: valore», separati da «; ».", "no", "", 22, function (a, c) { return c.altri("azienda_id", a.id, ["sito", "email_gen", "email", "centr", "tel", "linkedin"]); }],
    ["Via", "Indirizzo della sede.", "no", "Via Emilia 10", 20, function (a, c) { return c.ind(a.id).via || ""; }],
    ["CAP", "", "no", "29121", 7, function (a, c) { return c.ind(a.id).cap || ""; }],
    ["Città", "", "no", "Piacenza", 14, function (a, c) { return c.ind(a.id).citta || ""; }],
    ["Provincia", "Sigla della provincia.", "no", "PC", 9, function (a, c) { return c.ind(a.id).provincia || ""; }],
    ["Regione", "", "no", "Emilia-Romagna", 14, function (a, c) { return c.ind(a.id).regione || ""; }],
    ["Paese", "", "no", "Italia", 10, function (a, c) { return c.ind(a.id).paese || ""; }],
    ["Responsabile", "Persona del CRM che segue l'azienda.", "no", "", 16, function (a, c) { return c.u(a.responsabile_id); }],
    ["Origine", "Da dove arriva l'azienda.", "no", "", 12, function (a) { return a.origine || ""; }],
    ["Fonte", "Fonte del dato (file, sito, persona).", "no", "", 16, function (a) { return a.fonte || ""; }],
    ["Descrizione", "Testo libero.", "no", "", 30, function (a) { return a.descrizione || ""; }],
    ["Note", "Testo libero.", "no", "", 30, function (a) { return a.note || ""; }],
    ["Contatti (codici)", "Codici dei contatti che ci lavorano, separati da «; » (solo lettura).", "no", "CT-000210", 16, function (a, c) { return c.ctDiAz(a.id); }],
    ["Deal (codici)", "Codici dei deal dell'azienda, separati da «; » (solo lettura).", "no", "DL-060123", 16, function (a, c) { return c.dealDiAz(a.id); }],
    ["Numero deal", "Quanti deal ha (solo lettura).", "no", "1", 8, function (a, c) { return c.nDealAz(a.id); }],
    ["Creato il", "Data di creazione (solo lettura).", "no", "", 11, function (a) { return giorno(a.creato_il); }]
  ],
  Azioni: [
    ["Codice azione", "Codice dell'azione nel CRM. Vuoto = azione nuova.", "no", "AC-000512", 12, function (a) { return a.codice; }],
    ["Codice deal", "Codice del deal su cui sta l'azione (foglio Deal). Un'azione sta sempre su un deal.", "sì", "DL-060123", 12, function (a, c) { return c.deal(a.deal_id).codice || ""; }],
    ["Deal", "Nome del deal (solo lettura).", "no", "Rossi Vini · vigna Cavallerizza", 28, function (a, c) { return c.deal(a.deal_id).titolo || ""; }],
    ["Tipo", "Nome esatto di un tipo di azione (foglio Valori ammessi).", "sì", "Email", 16, function (a, c) { return c.tipo(a.tipo); }],
    ["Entrata o uscita", "Solo per le comunicazioni: uscita (mandata da noi) o entrata (ricevuta).", "no", "uscita", 9, function (a) { return a.direzione || ""; }],
    ["Data", "Data AAAA-MM-GG.", "sì", "2026-12-17", 11, function (a) { return giorno(a.quando); }],
    ["Ora", "Ora HH:MM; vuota = senza ora.", "no", "10:30", 7, function (a) { return a.solo_data ? "" : roma(a.quando).slice(11, 16); }],
    ["Stato", "da fare o completata. Un'azione in entrata è sempre completata; una completata non può essere nel futuro.", "no", "completata", 11, function (a) { return STATO_AZ[a.stato] || a.stato || ""; }],
    ["Assegnata a", "Persona del CRM che deve farla.", "no", "Paolo Astrua", 16, function (a, c) { return c.u(a.assegnata_a); }],
    ["Oggetto", "Oggetto (per mail e inviti).", "no", "Invito presentazione 20/1", 28, function (a) { return a.oggetto || ""; }],
    ["Modalità", "Come si è svolta (per incontri e chiamate).", "no", "", 12, function (a) { return a.modalita || ""; }],
    ["Descrizione", "Testo dell'azione o della mail.", "no", "", 40, function (a) { return a.descrizione || ""; }],
    ["Durata (minuti)", "Numero di minuti.", "no", "", 8, function (a) { return num(a.durata_min); }],
    ["Contatti (codici)", "Codici dei contatti coinvolti, separati da «; ».", "no", "CT-000210", 16, function (a, c) { return c.ctAz(a.id); }],
    ["Aziende (codici)", "Codici delle aziende coinvolte, separati da «; ».", "no", "", 14, function (a, c) { return c.azAz(a.id); }],
    ["Gestisce (codici)", "Codici delle azioni precedenti a cui questa risponde o dà seguito, separati da «; ».", "no", "AC-000498", 14, function (a, c) { return c.gestisce(a.id); }],
    ["Autore", "Chi l'ha registrata (solo lettura).", "no", "", 16, function (a, c) { return c.u(a.autore); }],
    ["Creata il", "Data di registrazione (solo lettura).", "no", "", 11, function (a) { return giorno(a.creato_il); }]
  ]
};
var ORDINE = ["Deal", "Contatti", "Aziende", "Azioni"];

/* il contesto: mappe e funzioni che le colonne usano */
function contesto(T, deal, aziende, contatti, azioni) {
  var U = perId(T.utente), P = perId(T.pipeline), S = perId(T.pipeline_stato), A = perId(T.azienda), C = perId(T.contatto), D = perId(T.deal), TP = {};
  (T.azione_tipo || []).forEach(function (t) { TP[t.codice] = t.nome; });
  var inDeal = {}; deal.forEach(function (d) { inDeal[d.id] = 1; });
  var inAz = {}; aziende.forEach(function (a) { inAz[a.id] = 1; });
  var inCt = {}; contatti.forEach(function (x) { inCt[x.id] = 1; });
  var collab = per(T.deal_collaboratore, "deal_id"), dAz = per(T.deal_azienda, "deal_id"), dCt = per(T.deal_contatto, "deal_id");
  var azDeal = per(T.deal_azienda, "azienda_id"), ctDeal = per(T.deal_contatto, "contatto_id");
  var acCt = per(T.azienda_contatto, "contatto_id"), acAz = per(T.azienda_contatto, "azienda_id");
  var recC = per((T.recapito || []).filter(function (r) { return r.contatto_id != null; }), "contatto_id"), recA = per((T.recapito || []).filter(function (r) { return r.azienda_id != null; }), "azienda_id");
  var indA = per((T.indirizzo || []).filter(function (r) { return r.azienda_id != null; }), "azienda_id");
  var azPerDeal = per(azioni, "deal_id"), axC = per(T.azione_contatto, "azione_id"), axA = per(T.azione_azienda, "azione_id"), coll = per(T.azione_collegamento, "azione_id"), AX = perId(T.azione);
  var ord = function (l, k) { return (l || []).slice().sort(function (a, b) { return (a[k] || 0) - (b[k] || 0); }); };
  var c = {
    u: function (id) { return id != null && U[id] ? U[id].nome : ""; },
    pip: function (id) { return P[id] ? P[id].nome : ""; },
    stato: function (id) { return S[id] || {}; },
    tipo: function (cod) { return TP[cod] || cod || ""; },
    deal: function (id) { return D[id] || {}; },
    nomeCt: function (x) { return [x.nome, x.cognome].filter(Boolean).join(" "); },
    team: function (did, ruolo) { return (collab[did] || []).filter(function (r) { return r.ruolo === ruolo; }).map(function (r) { return c.u(r.utente_id); }).filter(Boolean).join(SEP); },
    azDeal: function (did) { return ord(dAz[did], "ordine").map(function (r) { return A[r.azienda_id]; }).filter(Boolean); },
    ctDeal: function (did) { var l = (dCt[did] || []).slice().sort(function (a, b) { return (b.principale ? 1 : 0) - (a.principale ? 1 : 0) || (a.ordine || 0) - (b.ordine || 0); }); return l.map(function (r) { return C[r.contatto_id]; }).filter(Boolean); },
    azCt: function (cid) { return (acCt[cid] || []).slice().sort(function (a, b) { return (b.principale ? 1 : 0) - (a.principale ? 1 : 0) || (b.attivo === false ? -1 : 0); }).map(function (r) { return A[r.azienda_id] ? { az: A[r.azienda_id], ruolo: r.ruolo } : null; }).filter(Boolean); },
    rec: function (k, id, tipi, principale) {
      var l = ((k === "contatto_id" ? recC : recA)[id] || []).filter(function (r) { return tipi.indexOf(r.tipo) >= 0; });
      l.sort(function (a, b) { return (tipi.indexOf(a.tipo) - tipi.indexOf(b.tipo)) || ((b.principale ? 1 : 0) - (a.principale ? 1 : 0)) || (a.id - b.id); });
      if (principale) return l.length ? l[0].valore : "";
      var p = c.rec(k, id, tipi.slice(0, 1), true); return l.map(function (r) { return r.valore; }).filter(function (v, i, arr) { return v !== p && arr.indexOf(v) === i; }).join(SEP);
    },
    altri: function (k, id, usati) { return ((k === "contatto_id" ? recC : recA)[id] || []).filter(function (r) { return usati.indexOf(r.tipo) < 0; }).map(function (r) { return (TIPI_REC[r.tipo] || r.tipo) + ": " + r.valore; }).join(SEP); },
    ind: function (aid) { return (indA[aid] || [])[0] || {}; },
    dealDiCt: function (cid) { return (ctDeal[cid] || []).filter(function (r) { return inDeal[r.deal_id]; }).map(function (r) { return D[r.deal_id].codice; }).join(SEP); },
    dealDiAz: function (aid) { return (azDeal[aid] || []).filter(function (r) { return inDeal[r.deal_id]; }).map(function (r) { return D[r.deal_id].codice; }).join(SEP); },
    nDealAz: function (aid) { return (azDeal[aid] || []).filter(function (r) { return inDeal[r.deal_id]; }).length; },
    ctDiAz: function (aid) { return (acAz[aid] || []).filter(function (r) { return inCt[r.contatto_id]; }).map(function (r) { return C[r.contatto_id].codice; }).join(SEP); },
    ultima: function (did) { var l = (azPerDeal[did] || []).filter(function (a) { return a.stato === "completata"; }); if (!l.length) return ""; return giorno(l.reduce(function (m, a) { return a.quando > m.quando ? a : m; }).quando); },
    prossima: function (did) { var l = (azPerDeal[did] || []).filter(function (a) { return a.stato === "da_fare"; }); return l.length ? l.reduce(function (m, a) { return a.quando < m.quando ? a : m; }) : null; },
    ctAz: function (xid) { return (axC[xid] || []).map(function (r) { return C[r.contatto_id] && C[r.contatto_id].codice; }).filter(Boolean).join(SEP); },
    azAz: function (xid) { return (axA[xid] || []).map(function (r) { return A[r.azienda_id] && A[r.azienda_id].codice; }).filter(Boolean).join(SEP); },
    gestisce: function (xid) { return (coll[xid] || []).map(function (r) { return AX[r.gestisce_azione_id] && AX[r.gestisce_azione_id].codice; }).filter(Boolean).join(SEP); }
  };
  return c;
}

/* opz: {fogli: ["Deal", …], pipeline: "" (tutte) o nome, chiusi: vero/falso, ambito, chi, vuoto: vero per il modello} */
function cartella(T, opz) {
  var P = perId(T.pipeline), S = perId(T.pipeline_stato);
  var deal = (T.deal || []).filter(function (d) {
    if (d.eliminato_il) return false;
    if (opz.pipeline && (P[d.pipeline_id] || {}).nome !== opz.pipeline) return false;
    if (!opz.chiusi && S[d.stato_id] && S[d.stato_id].tipo !== "aperto") return false;
    return true;
  });
  var aziende = (T.azienda || []).filter(function (a) { return !a.eliminato_il; }), contatti = (T.contatto || []).filter(function (x) { return !x.eliminato_il; });
  if (opz.pipeline) {   // una pipeline: solo le aziende e i contatti dei suoi deal (e i contatti di quelle aziende)
    var dk = {}; deal.forEach(function (d) { dk[d.id] = 1; });
    var ak = {}, ck = {};
    (T.deal_azienda || []).forEach(function (r) { if (dk[r.deal_id]) ak[r.azienda_id] = 1; });
    (T.deal_contatto || []).forEach(function (r) { if (dk[r.deal_id]) ck[r.contatto_id] = 1; });
    (T.azienda_contatto || []).forEach(function (r) { if (ak[r.azienda_id]) ck[r.contatto_id] = 1; });
    aziende = aziende.filter(function (a) { return ak[a.id]; }); contatti = contatti.filter(function (x) { return ck[x.id]; });
  }
  var dk2 = {}; deal.forEach(function (d) { dk2[d.id] = 1; });
  var azioni = (T.azione || []).filter(function (a) { return !a.eliminata && dk2[a.deal_id]; }).sort(function (a, b) { return a.deal_id - b.deal_id || (a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : 0); });
  if (opz.vuoto) { deal = []; aziende = []; contatti = []; azioni = []; }
  var ctx = contesto(T, deal, aziende, contatti, azioni), dati = { Deal: deal, Contatti: contatti, Aziende: aziende, Azioni: azioni };
  var scelti = ORDINE.filter(function (n) { return opz.fogli.indexOf(n) >= 0; }), conti = {};
  var fogli = scelti.map(function (n) {
    var C = COLONNE[n]; conti[n] = dati[n].length;
    return { nome: n, intestazione: true, larghe: C.map(function (x) { return x[4]; }),
      righe: [C.map(function (x) { return x[0]; })].concat(dati[n].map(function (r) { return C.map(function (x) { var v = x[5](r, ctx); return v == null ? "" : v; }); })) };
  });
  var info = [["CRM Citiculture · esportazione"], [],
    ["Formato", FORMATO], ["Esportato il", roma(new Date().toISOString())], ["Esportato da", opz.chi || ""],
    ["Contenuto", opz.vuoto ? "modello vuoto, da compilare per un'importazione" : opz.ambito === "tutto" ? "tutto il CRM" : "ciò che chi esporta vede nel CRM"],
    ["Pipeline", opz.pipeline || "tutte"], ["Deal vinti e persi", opz.chiusi ? "inclusi" : "esclusi"]]
    .concat(opz.vuoto ? [] : scelti.map(function (n) { return ["Righe nel foglio " + n, conti[n]]; }))
    .concat([[], ["Come si legge", "Ogni foglio ha una riga per scheda. I fogli si collegano con i codici (DL- deal, CT- contatti, AZ- aziende, AC- azioni)."],
      ["", "Il foglio «Istruzioni» spiega ogni colonna; il foglio «Valori ammessi» dà i nomi esatti di pipeline, stati, tipi di azione e persone."]]);
  var titoli = {}; titoli[0] = 1;
  var istr = [["Foglio", "Colonna", "Cosa contiene", "Obbligatoria per l'importazione", "Esempio"],
    ["(tutti)", "(regole)", "Una riga = una scheda. Un dato per cella. Più valori nella stessa cella si separano con «; » (punto e virgola e spazio).", "", ""],
    ["(tutti)", "(regole)", "Il codice (DL-, CT-, AZ-, AC-) identifica una scheda che esiste già: con il codice l'importazione la aggiorna; con il codice vuoto ne crea una nuova.", "", ""],
    ["(tutti)", "(regole)", "I fogli si collegano con i codici: un'azione porta il codice del suo deal, un contatto il codice della sua azienda. Per collegare schede nuove dello stesso file, lasciare vuoto il codice e ripetere il nome esatto.", "", ""],
    ["(tutti)", "(regole)", "Date nel formato AAAA-MM-GG (es. 2026-12-21); ore nel formato HH:MM, ora di Roma. Sì/no si scrivono «sì» o «no».", "", ""],
    ["(tutti)", "(regole)", "Pipeline, stati, tipi di azione e persone vanno scritti esattamente come nel foglio «Valori ammessi». Le colonne «solo lettura» si ignorano nell'importazione.", "", ""],
    ["(tutti)", "(regole)", "Un deal nuovo entra nella sua pipeline nello stato Prospect se lo stato è vuoto; un'azione deve sempre avere una data e un deal.", "", ""]];
  ORDINE.forEach(function (n) { COLONNE[n].forEach(function (x) { istr.push([n, x[0], x[1], x[2] === "sì*" ? "sì (Nome o Cognome)" : x[2], x[3]]); }); });
  var val = [["Campo", "Valore ammesso", "Note"]];
  (T.pipeline || []).forEach(function (p) { if (p.attiva !== false) val.push(["Pipeline", p.nome, p.speciale ? "deal non ancora collocati" : ""]); });
  (T.pipeline_stato || []).forEach(function (s) { var p = P[s.pipeline_id]; if (p && p.attiva !== false) val.push(["Stato (" + p.nome + ")", s.nome, ESITO[s.tipo] + (s.ruolo === "prospect" ? " · stato di partenza" : "")]); });
  (T.azione_tipo || []).forEach(function (t) { if (t.attivo !== false && !t.sistema) val.push(["Tipo di azione", t.nome, t.comunicazione ? "comunicazione: va indicato entrata o uscita" : ""]); });
  (T.utente || []).forEach(function (u) { if (u.attivo !== false) val.push(["Persona", u.nome, "sigla " + (u.sigla || "")]); });
  ["Cliente", "Prospect", "Fornitore", "Partner", "Istituzione"].forEach(function (v) { val.push(["Tipo di azienda", v, ""]); });
  ["Micro", "Piccola", "Media", "Grande"].forEach(function (v) { val.push(["Dimensione azienda", v, ""]); });
  ["A", "B", "C"].forEach(function (v) { val.push(["Priorità contatto", v, ""]); });
  ["uscita", "entrata"].forEach(function (v) { val.push(["Entrata o uscita", v, ""]); });
  ["da fare", "completata"].forEach(function (v) { val.push(["Stato azione", v, ""]); });
  ["aperto", "vinto", "perso"].forEach(function (v) { val.push(["Esito deal", v, "dipende dallo stato"]); });
  var tutti = [{ nome: "Info", righe: info, larghe: [24, 90], titoli: titoli }].concat(fogli, [
    { nome: "Istruzioni", intestazione: true, righe: istr, larghe: [10, 24, 90, 16, 28] },
    { nome: "Valori ammessi", intestazione: true, righe: val, larghe: [24, 32, 40] }]);
  return { fogli: tutti, conti: conti };
}

/* ================= lettura dei dati ================= */
var TAB = { utente: "id", pipeline: "ordine,id", pipeline_stato: "pipeline_id,ordine", deal: "id", deal_collaboratore: "deal_id,utente_id", deal_azienda: "deal_id,ordine",
  deal_contatto: "deal_id,ordine", azienda: "id", contatto: "id", azienda_contatto: "azienda_id,contatto_id", recapito: "id", indirizzo: "id", azione_tipo: "ordine",
  azione: "id", azione_contatto: "azione_id,contatto_id", azione_azienda: "azione_id,azienda_id", azione_collegamento: "azione_id,gestisce_azione_id" };
var PICCOLE = ["utente", "pipeline", "pipeline_stato", "azione_tipo"];
function leggiTabelle(nomi) {
  var T = {};
  return Promise.all(nomi.map(function (t) { return DB.leggi(t, TAB[t]).then(function (x) { T[t] = x || []; }); })).then(function () { return T; });
}
function io() { var u = window.CRM_UT && CRM_UT.io ? CRM_UT.io() : null; return u ? u.nome : ""; }
function scarica(byte, nome) {
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([byte], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function nomeFile(pre) { var t = roma(new Date().toISOString()); return pre + "_" + t.slice(0, 10) + "_" + t.slice(11, 13) + t.slice(14, 16) + ".xlsx"; }
/* esporta: restituisce {byte, nome, conti}; scarica il file se opz.scarica */
function esporta(opz) {
  opz = Object.assign({ fogli: ORDINE.slice(), pipeline: "", chiusi: true, ambito: "visibile" }, opz || {});
  return leggiPermesso().then(function (p) {
    if (p === "no") throw new Error("PERMESSO: non puoi esportare");
    if (opz.ambito === "tutto" && p !== "tutto") throw new Error("PERMESSO: non puoi esportare tutto");
    if (p === "tutto" && isSuper()) opz.ambito = "tutto";   // il superamministratore vede già tutto
    opz.chi = io();
    var scelte = { fogli: opz.fogli, pipeline: opz.pipeline || "tutte", chiusi: !!opz.chiusi };
    var dati = opz.ambito === "tutto" && !isSuper() ? DB.rpc("crm_esporta_tutto", { p_riepilogo: scelte }) : (DB.attendiSalvataggio ? DB.attendiSalvataggio() : Promise.resolve()).then(function () { return leggiTabelle(Object.keys(TAB)); });
    return dati.then(function (T) {
      var r = cartella(T, opz), byte = xlsx(r.fogli), nome = nomeFile("CRM_Citiculture_export");
      var reg = opz.ambito === "tutto" && !isSuper() ? Promise.resolve() : DB.rpc("crm_esporta_registra", { p_ambito: opz.ambito, p_riepilogo: Object.assign({ righe: r.conti }, scelte) });
      return reg.then(function () { if (opz.scarica) scarica(byte, nome); return { byte: byte, nome: nome, conti: r.conti }; });
    });
  });
}
function modello(opz) {
  return leggiTabelle(PICCOLE).then(function (T) {
    var r = cartella(T, { fogli: ORDINE.slice(), vuoto: true, chiusi: true, chi: io() }), byte = xlsx(r.fogli), nome = "CRM_Citiculture_modello_import.xlsx";
    if (opz && opz.scarica) scarica(byte, nome);
    return { byte: byte, nome: nome };
  });
}

/* ================= finestra «Esporta e importa» ================= */
var exD = null;
var css = document.createElement("style");
css.textContent = "#exD{width:min(720px,96vw)}#exB fieldset{margin:0 0 14px}#exB .ex-f{display:flex;flex-wrap:wrap;gap:6px 18px;margin:6px 0 10px}#exB .ex-r{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px}#exB .ex-st{min-height:1.4em}";
document.head.appendChild(css);
function apri() {
  if (!exD) {
    exD = document.createElement("dialog"); exD.id = "exD"; exD.setAttribute("aria-label", "Esporta e importa");
    exD.innerHTML = '<div class="dlg-head"><h3>Esporta e importa</h3><button class="icon" type="button" id="exX" aria-label="Chiudi">' + ic("x", "ic") + '</button></div><div id="exB" class="dlg-body"></div>';
    document.body.appendChild(exD); exD.querySelector("#exX").onclick = function () { exD.close(); }; exD.tryClose = function () { exD.close(); };
    if (window.makeDraggable) makeDraggable(exD);
    exD.addEventListener("click", function (e) {
      if (e.target.closest("#exVai")) vai();
      else if (e.target.closest("#exMod")) modello({ scarica: true }).then(function () { avviso("Modello scaricato (cartella Download)."); }, function (er) { avviso("Modello NON scaricato: " + (er.message || er), 10000); });
    });
  }
  var b = exD.querySelector("#exB"); b.innerHTML = '<p class="hint">Un momento…</p>';
  if (!exD.open) { exD.classList.add("center"); if (typeof openDialog === "function") openDialog(exD); else exD.showModal(); }
  leggiPermesso().then(disegna);
}
function disegna() {
  var b = exD.querySelector("#exB"), su = isSuper(), pips = window.CRM_API && CRM_API.pipeline ? CRM_API.pipeline() : [];
  var esp = PERM === "no" ? '<p>Non hai il permesso di esportare: chiedilo al superamministratore.</p>' :
    '<p class="hint">' + (su ? "Vedi tutto il CRM: il file contiene tutto." : PERM === "tutto" ? "Puoi esportare ciò che vedi o tutto il CRM." : "Il file contiene solo ciò che vedi nel CRM.") + " L'esportazione resta nel registro.</p>" +
    '<div class="ex-f">' + ORDINE.map(function (n) { return '<label class="ut-ck"><input type="checkbox" data-ex-f="' + n + '" checked> ' + n + "</label>"; }).join("") + "</div>" +
    '<div class="ex-f"><label>Pipeline <select id="exPip"><option value="">Tutte</option>' + pips.map(function (p) { return '<option value="' + esc(p) + '">' + esc(p) + "</option>"; }).join("") + "</select></label>" +
    '<label class="ut-ck"><input type="checkbox" id="exChiusi" checked> Anche i deal vinti e persi</label></div>' +
    (PERM === "tutto" && !su ? '<div class="ex-f"><label class="ut-ck"><input type="radio" name="exAmb" value="visibile" checked> Ciò che vedo</label><label class="ut-ck"><input type="radio" name="exAmb" value="tutto"> Tutto il CRM</label></div>' : "") +
    '<p class="hint">Con una pipeline scelta, contatti e aziende sono solo quelli dei suoi deal. Le azioni sono quelle dei deal esportati.</p>' +
    '<div class="ex-r"><button type="button" class="primary" id="exVai">' + ic("save") + " Scarica Excel</button><span class=\"hint ex-st\" id=\"exSt\" role=\"status\"></span></div>";
  b.innerHTML = '<fieldset class="ut-vis"><legend>Esporta</legend>' + esp + "</fieldset>" +
    '<fieldset class="ut-vis"><legend>Importa</legend><p class="hint">L\'importazione è in arrivo. Il file da importare avrà la stessa forma dell\'esportazione: ' +
    "un foglio per Deal, Contatti, Aziende e Azioni, con i fogli «Istruzioni» e «Valori ammessi». Si può far compilare il modello anche a un'AI, dandole il file e la lista da inserire.</p>" +
    '<div class="ex-r"><button type="button" id="exMod">' + ic("save") + " Scarica il modello vuoto</button></div></fieldset>";
}
function vai() {
  var b = exD.querySelector("#exB"), st = b.querySelector("#exSt"), bt = b.querySelector("#exVai");
  var fogli = [].filter.call(b.querySelectorAll("[data-ex-f]"), function (c) { return c.checked; }).map(function (c) { return c.dataset.exF; });
  if (!fogli.length) { st.textContent = "Scegli almeno un foglio."; return; }
  var amb = b.querySelector("[name=exAmb]:checked");
  bt.disabled = true; st.textContent = "Preparo il file…";
  esporta({ fogli: fogli, pipeline: b.querySelector("#exPip").value, chiusi: b.querySelector("#exChiusi").checked, ambito: amb ? amb.value : "visibile", scarica: true }).then(function (r) {
    bt.disabled = false; st.textContent = "Scaricato «" + r.nome + "»: " + ORDINE.filter(function (n) { return r.conti[n] != null; }).map(function (n) { return n.toLowerCase() + " " + r.conti[n]; }).join(", ") + ".";
  }, function (e) { bt.disabled = false; st.textContent = "Non riuscito: " + (/PERMESSO/.test(e.message || "") ? "non hai il permesso." : e.message || e); });
}
function voce() { return { icon: "save", label: "Esporta e importa", hint: "Excel", run: apri }; }

leggiPermesso();
window.CRM_ESPORTA = { apri: apri, voce: voce, esporta: esporta, modello: modello, permesso: function () { return PERM; }, _cartella: cartella, _xlsx: xlsx, _colonne: COLONNE };
})();
