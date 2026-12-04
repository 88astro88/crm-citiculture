/* =====================================================================
   STILE PAOLO — comportamenti dell'interfaccia (micro-interazioni)
   Va con stile-paolo.css. JavaScript semplice, nessuna libreria.
   Ogni funzione è indipendente: si copia solo quella che serve.
   ===================================================================== */

/* ---------- 1. TEMA: Chiaro / Sabbia / Salvia / Scuro, deciso PRIMA del disegno.
   Alla prima apertura (nessuna scelta salvata) si segue il sistema operativo, chiaro o scuro;
   appena l'utente sceglie un tema la scelta viene salvata e vince. Niente pulsante "Sistema".
   Mettere queste righe in uno <script> dentro <head>, prima del CSS:
     (function(){ var m=null; try{ m=localStorage.getItem("tema"); }catch(e){}
       if(["light","sabbia","salvia","dark"].indexOf(m)<0) m = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
       document.documentElement.dataset.theme = m; })();
   Così non c'è mai il lampo bianco prima del tema scuro. */
const TEMI = ["light", "sabbia", "salvia", "dark"];
function temaSalvato() { try { const m = localStorage.getItem("tema"); return TEMI.includes(m) ? m : null; } catch { return null; } }
function temaSistema() { return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }
function applyTheme(mode) {                       // mode: uno di TEMI (scelta esplicita dell'utente)
  if (!TEMI.includes(mode)) mode = temaSistema();
  try { localStorage.setItem("tema", mode); } catch {}
  document.documentElement.dataset.theme = mode;
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (!temaSalvato()) document.documentElement.dataset.theme = temaSistema();   // finché non sceglie, segue Windows
});

/* ---------- 2. AVVISO A COMPARSA con «Annulla».
   Ogni azione che cambia dati mostra cosa è successo e offre di tornare indietro.
   L'annullamento è l'OPERAZIONE INVERSA (non un "ripristina tutto"). Ctrl+Z fa lo stesso. */
let _toastTimer, _lastUndo = null;
function toast(msg, undo /* funzione opzionale */, ms = 6000) {
  let el = document.querySelector(".toast");
  if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.append(el); }
  el.innerHTML = "";
  const t = document.createElement("span"); t.textContent = msg; el.append(t);
  _lastUndo = undo || null;
  if (undo) {
    const b = document.createElement("button");
    b.innerHTML = 'Annulla <kbd>Ctrl+Z</kbd>';
    b.onclick = () => { hideToast(); const u = _lastUndo; _lastUndo = null; u && u(); };
    el.append(b);
  }
  el.classList.add("show");
  clearTimeout(_toastTimer); _toastTimer = setTimeout(hideToast, ms);
}
function hideToast() { document.querySelector(".toast")?.classList.remove("show"); }
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !isTyping(e) && _lastUndo) {
    e.preventDefault(); hideToast(); const u = _lastUndo; _lastUndo = null; u();
  }
});

/* ---------- 3. CARICAMENTO "educato".
   Niente indicatore se l'attesa è breve (sotto 500 ms sarebbe solo uno sfarfallio).
   Oltre 500 ms: barra sottile. Oltre 1 s e contenitore ancora vuoto: «Carico…».
   Uso: await delayedLoading(document.querySelector("#lista"), fetch("/api/dati")) */
async function delayedLoading(el, promise, isEmpty = () => !el.querySelector("[data-item], .item, .block")) {
  el.classList.add("loadable");
  const t1 = setTimeout(() => el.classList.add("is-loading"), 500);
  const t2 = setTimeout(() => el.classList.toggle("is-waiting", isEmpty()), 1000);
  try { return await promise; }
  finally { clearTimeout(t1); clearTimeout(t2); el.classList.remove("is-loading", "is-waiting"); }
}

/* ---------- 4. SCOSSA ("aptica" visiva): richiama l'occhio su qualcosa che va guardato,
   es. la barra «modifiche non salvate» quando provi a chiudere di nuovo. Riavviabile. */
function nudge(el) {
  el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge");
  if (navigator.vibrate && matchMedia("(pointer: coarse)").matches) navigator.vibrate(12);  // su telefono: vibrazione minima
}

/* ---------- 5. MODIFICHE NON SALVATE: confronto con la fotografia iniziale (non "ho toccato un campo").
   Se l'utente rimette il valore di prima, la finestra torna "pulita". */
function snapshot(form) { return JSON.stringify([...new FormData(form)]); }
function guardClose(dialog, form, savebar) {
  const start = snapshot(form);
  dialog.tryClose = () => {
    if (snapshot(form) === start) { dialog.close(); return; }
    if (!savebar.hidden) { nudge(savebar); return; }    // seconda volta: scuote invece di ripetere la domanda
    savebar.hidden = false;                             // prima volta: Salva / Non salvare / Continua a modificare
  };
}

/* ---------- 6. FINESTRA NON MODALE, trascinabile dall'intestazione.
   Si apre con show() (non showModal): puoi continuare a usare il resto dell'app.
   L'animazione di comparsa parte SOLO all'apertura vera, mai quando la sposti. */
function openDialog(dlg, { x, y } = {}) {
  if (x != null) { dlg.style.left = x + "px"; dlg.style.top = y + "px"; dlg.classList.remove("center"); }
  const fresh = !dlg.open;
  dlg.show();
  if (fresh) { dlg.classList.remove("appear"); void dlg.offsetWidth; dlg.classList.add("appear"); }
  dlg.querySelector("input, select, textarea, button.primary")?.focus();
}
function makeDraggable(dlg) {
  const head = dlg.querySelector(".dlg-head"); if (!head) return;
  head.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = dlg.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    dlg.classList.remove("center", "appear"); dlg.classList.add("dragging");
    dlg.style.left = r.left + "px"; dlg.style.top = r.top + "px";
    head.setPointerCapture(e.pointerId);
    const move = (ev) => {
      dlg.style.left = Math.min(Math.max(0, ev.clientX - dx), innerWidth - r.width) + "px";
      dlg.style.top = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40) + "px";
    };
    const up = () => { dlg.classList.remove("dragging"); head.removeEventListener("pointermove", move); };
    head.addEventListener("pointermove", move); head.addEventListener("pointerup", up, { once: true });
  });
}
// Esc chiude la finestra in primo piano (la stessa del bordo: window.dialogInCima; passando dal controllo delle modifiche, se c'è)
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const d = window.dialogInCima ? window.dialogInCima() : [...document.querySelectorAll("dialog[open]")].pop();
  if (d) { e.preventDefault(); d.tryClose ? d.tryClose() : d.close(); }
});

/* ---------- 7. MENU DEL TASTO DESTRO: ogni oggetto ha il suo menu con le azioni possibili.
   items: [{ icon, label, hint, danger, run }, "-" per separatore]. Si chiude con clic fuori, Esc, scroll. */
function openMenu(e, title, items) {
  e.preventDefault(); closeMenu();
  const m = document.createElement("div"); m.className = "ctx"; m.setAttribute("role", "menu");
  if (title) { const t = document.createElement("div"); t.className = "ctx-title";
    if (typeof title === "object") { t.classList.add("con-tag"); t.innerHTML = `<span class="ctx-tt"></span><span class="ctx-tag"></span>`; t.children[0].textContent = title.text || ""; t.children[1].textContent = title.tag || ""; }   // titolo con etichetta a destra (es. lo stato di un'azione)
    else t.textContent = title;
    m.append(t); }
  for (const it of items) {
    if (it === "-") { const s = document.createElement("div"); s.className = "ctx-sep"; m.append(s); continue; }
    const b = document.createElement("button"); b.setAttribute("role", "menuitem");
    if (it.danger) b.className = "danger";
    if (it.disabled) b.disabled = true;   // voce visibile ma non usabile (il suggerimento dice perché)
    b.innerHTML = (it.icon ? icon(it.icon) : "") + `<span></span>` + (it.hint ? `<span class="ctx-hint"></span>` : "");
    b.children[it.icon ? 1 : 0].textContent = it.label;
    if (it.hint) b.querySelector(".ctx-hint").textContent = it.hint;
    if (it.sub && !it.disabled) {   // sottomenu (una voce spenta non lo apre): si apre al passaggio del mouse, al clic o con la freccia destra
      b.classList.add("has-sub"); b.setAttribute("aria-haspopup", "menu"); b.insertAdjacentHTML("beforeend", `<span class="ctx-arr">›</span>`);
      const apri = () => _apriSub(m, b, it.sub);
      b.onclick = apri; b.addEventListener("mouseenter", apri);
      b.addEventListener("keydown", (k) => { if (k.key === "ArrowRight") { k.preventDefault(); apri(); } });
    } else {
      b.onclick = () => { closeMenu(); it.run(); };
      b.addEventListener("mouseenter", () => _chiudiSub(m));
    }
    m.append(b);
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();   // resta sempre dentro lo schermo
  m.style.left = Math.min(e.clientX, innerWidth - r.width - 8) + "px";
  m.style.top = Math.min(e.clientY, innerHeight - r.height - 8) + "px";
  m.querySelector("button")?.focus();
  setTimeout(() => {
    addEventListener("pointerdown", _menuOutside, true); addEventListener("scroll", closeMenu, true);
    addEventListener("keydown", _menuKeys, true);
  });
}
function _chiudiSub(m) { let n = m.nextElementSibling; while (n && n.classList.contains("ctx-sub")) { const x = n; n = n.nextElementSibling; x.remove(); } m.querySelectorAll(".open-sub").forEach((b) => b.classList.remove("open-sub")); }
function _apriSub(m, b, items) {
  if (b.classList.contains("open-sub")) return;
  _chiudiSub(m); b.classList.add("open-sub");
  const s = document.createElement("div"); s.className = "ctx ctx-sub"; s.setAttribute("role", "menu");
  for (const it of items) {
    if (it === "-") { const x = document.createElement("div"); x.className = "ctx-sep"; s.append(x); continue; }   // 4/12: separatore anche nei sottomenu
    const c = document.createElement("button"); c.setAttribute("role", "menuitem");
    c.innerHTML = `<span></span>` + (it.hint ? `<span class="ctx-hint"></span>` : "") + (it.sub ? `<span class="ctx-arr">›</span>` : ""); c.children[0].textContent = it.label;
    if (it.hint) c.querySelector(".ctx-hint").textContent = it.hint;
    if (it.danger) c.className = "danger"; if (it.disabled) c.disabled = true;
    if (it.sub) { c.classList.add("has-sub"); const ap = () => _apriSub(s, c, it.sub); c.onclick = ap; c.addEventListener("mouseenter", ap); c.addEventListener("keydown", (k) => { if (k.key === "ArrowRight") { k.preventDefault(); ap(); } }); }
    else { c.onclick = () => { closeMenu(); it.run(); }; c.addEventListener("mouseenter", () => _chiudiSub(s)); }
    s.append(c);
  }
  document.body.append(s); m.after(s);
  const rb = b.getBoundingClientRect(), r = s.getBoundingClientRect();
  let x = rb.right + 2; if (x + r.width > innerWidth - 8) x = Math.max(8, rb.left - r.width - 2);
  s.style.left = x + "px"; s.style.top = Math.min(rb.top, innerHeight - r.height - 8) + "px";
}
function _menuOutside(e) { if (!e.target.closest(".ctx")) closeMenu(); }
function _menuKeys(e) {
  const ms = [...document.querySelectorAll(".ctx")]; if (!ms.length) return;
  const m = ms.find((x) => x.contains(document.activeElement)) || ms[0];
  if (e.key === "ArrowLeft" && m.classList.contains("ctx-sub")) { e.preventDefault(); const pm = m.previousElementSibling; m.remove(); pm?.querySelector(".open-sub")?.focus(); return; }
  const bs = [...m.querySelectorAll("button:not(:disabled)")], i = bs.indexOf(document.activeElement);
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(); }
  if (e.key === "ArrowDown") { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
  if (e.key === "ArrowUp") { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
}
function closeMenu() {
  document.querySelectorAll(".ctx").forEach((x) => x.remove());
  removeEventListener("pointerdown", _menuOutside, true); removeEventListener("scroll", closeMenu, true);
  removeEventListener("keydown", _menuKeys, true);
}

/* ---------- 8. SCORCIATOIE DA TASTIERA a una lettera, che NON scattano mentre scrivi.
   Uso: shortcuts({ n: nuovo, t: oggi, "/": palette }) */
function isTyping(e) {
  const t = e.target;
  return t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
}
function shortcuts(map) {
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || document.querySelector(".ctx")) return;
    const fn = map[e.key.toLowerCase()] || map[e.key];
    if (fn) { e.preventDefault(); fn(e); }
  });
}

/* ---------- 9. RINOMINA SUL POSTO: doppio clic sul nome → campo. Invio salva, Esc annulla,
   vuoto = nome originale; mentre scrivi le scorciatoie non scattano. */
function renameInPlace(span, original, onSave) {
  const inp = document.createElement("input");
  inp.type = "text"; inp.value = span.textContent; inp.placeholder = original;
  inp.title = "Invio per salvare, Esc per annullare. Vuoto = nome originale";
  inp.style.cssText = "flex:1;min-width:0;font-weight:var(--fw-sb);min-height:22px;padding:1px var(--s-1)";
  span.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const finish = (save) => {
    if (done) return; done = true;
    const v = inp.value.trim() || original;
    if (save) { span.textContent = v; onSave(v === original ? null : v); }
    inp.replaceWith(span);
  };
  inp.onkeydown = (e) => { e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); finish(true); }
    if (e.key === "Escape") { e.preventDefault(); finish(false); } };
  inp.onblur = () => finish(true);
}

/* ---------- 10. AGGIORNAMENTO OTTIMISTA: lo schermo cambia SUBITO, il salvataggio va dietro.
   Se il salvataggio fallisce, si torna indietro e lo si dice chiaramente (con il motivo). */
async function optimistic({ apply, revert, save, done, label }) {
  apply();                                    // 1. si vede subito
  try { await save(); done && toast(label, revert ? () => revert(true) : null); }   // 2. conferma + Annulla
  catch (err) { revert(false); toast(`Non riuscito: ${err.message || err}`); }      // 3. torna com'era
}

/* ---------- 11. ERRORI DELLA PAGINA: mai silenziosi. Un messaggio leggibile all'utente
   e (se c'è un server) una riga nel registro, con la versione della pagina. */
const PAGE_VERSION = "1";
function pageError(msg) {
  try { fetch("/api/clientlog", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "errore", msg: `[${PAGE_VERSION}] ${msg}` }) }).catch(() => {}); } catch {}
  toast("Si è verificato un errore: " + String(msg).split("\n")[0]);
}
addEventListener("error", (e) => pageError(e.message + " @ " + e.filename + ":" + e.lineno));
addEventListener("unhandledrejection", (e) => pageError(e.reason?.stack || e.reason));

/* ---------- 12. ICONE: un solo set a tratto 1,5 px (stile "Lucide"), disegnate in SVG.
   Aggiungerne altre con lo stesso tratto; mai mescolare con emoji o icone piene. */
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0V4z"/><path d="M8 6H4v1a3 3 0 003 3M16 6h4v1a3 3 0 01-3 3M12 13v4M8 20h8"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6A2 2 0 0022 18L13.7 3.9a2 2 0 00-3.4 0z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  save: '<path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
};
function icon(name, cls = "ic") {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------- LIVELLI E PRIMO PIANO. Un solo ordine per tutte le finestre aperte: prima il livello (50 base, 60 pannello azione, 70 secondarie, 80 avvisi),
   poi l'ordine di apertura (l'ultima aperta sta davanti). Da questo ordine dipendono: z-index reale (nel livello, l'ultima tiene il valore del livello,
   le precedenti scendono di uno ciascuna), bordo e spegnimento delle altre, tasto Esc (window.dialogInCima). Solo il livello più vicino a chi guarda è
   a pieni colori e bordato; tutto il resto si «spegne», pannello di lavoro compreso; resta com'è solo la barra stretta delle aree. */
(function () {
  var seq = 0;
  function z(d) { var v = parseInt(getComputedStyle(d).zIndex, 10); return isNaN(v) ? 0 : v; }
  document.querySelectorAll("dialog").forEach(function (d) { d.dataset.tier = z(d) || 50; });   // il livello è quello del CSS, letto una volta sola a finestre chiuse
  function ordine() {   // finestre aperte dal fondo alla cima
    var a = [].slice.call(document.querySelectorAll("dialog[open]"));
    a.forEach(function (d) { if (!d.dataset.seq) d.dataset.seq = ++seq; });
    return a.sort(function (x, y) { return (x.dataset.tier - y.dataset.tier) || (x.dataset.seq - y.dataset.seq); });
  }
  window.dialogInCima = function () { var o = ordine(); return o.length ? o[o.length - 1] : null; };
  function livelli() {
    document.querySelectorAll("dialog:not([open])").forEach(function (d) { delete d.dataset.seq; d.style.zIndex = ""; });
    var o = ordine(), top = o.length ? o[o.length - 1] : null, per = {};
    o.forEach(function (d) { (per[d.dataset.tier] = per[d.dataset.tier] || []).push(d); });
    Object.keys(per).forEach(function (t) { var g = per[t]; g.forEach(function (d, i) { d.style.zIndex = String(+t - Math.min(9, g.length - 1 - i)); }); });
    document.querySelectorAll("dialog").forEach(function (d) { d.classList.toggle("sotto", d.open && d !== top); d.classList.toggle("sopra", d === top); });
    document.body.classList.toggle("con-fin", o.length > 0);   // c'è almeno una finestra: il pannello di lavoro (livello 0) si spegne
    if (!o.length) seq = 0;
  }
  var mo = new MutationObserver(livelli);
  document.querySelectorAll("dialog").forEach(function (d) { mo.observe(d, { attributes: true, attributeFilter: ["open"] }); });
  livelli();
})();
