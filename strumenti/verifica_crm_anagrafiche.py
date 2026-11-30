# Prova delle aree Contatti e Aziende. Uso: python verifica_crm_anagrafiche.py <cartella CRM>
import sys, pathlib, json
from playwright.sync_api import sync_playwright
B = pathlib.Path(sys.argv[1]).resolve(); url = (B/"CRM.html").as_uri() + "?utente=PA"; R = {}; err = []
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(viewport={"width":1400,"height":900})
    pg.on("pageerror", lambda e: err.append(str(e))); pg.on("console", lambda m: m.type=="error" and err.append(m.text))
    pg.goto(url); pg.evaluate("localStorage.clear()"); pg.goto(url); pg.wait_for_timeout(300)
    R["deal_ok"] = pg.locator("#vElenco tr[data-id]").count() > 100
    pg.click("#rAziende"); pg.wait_for_timeout(300)
    R["az_righe"] = pg.locator("#vAnag tr[data-k]").count()
    R["az_main_deal_nascosto"] = pg.evaluate("document.querySelector('.layout > main:not(#mAnag)').hidden")
    R["az_lato_deal_nascosto"] = not pg.locator("#vista").is_visible()
    R["az_rail"] = pg.evaluate("document.querySelector('#rAziende').classList.contains('on')")
    pg.fill("#aQ", "abet"); pg.wait_for_timeout(300); R["az_cerca"] = pg.locator("#vAnag tr[data-k]").count()
    pg.click("#vAnag tr[data-k]"); pg.wait_for_timeout(300); R["scheda_aperta"] = pg.evaluate("document.querySelector('#anagD').open")
    R["scheda_titolo"] = pg.inner_text("#anagT")
    pg.click('[data-pt="pert"][data-v="4"]'); pg.click('[data-pt="pot"][data-v="3"]'); pg.click('[data-pt="racc"][data-v="5"]')
    R["tot"] = pg.inner_text("#valTot")
    pg.click('[data-pt="racc"][data-v="0"]'); R["tot_dopo_toglie"] = pg.inner_text("#valTot")
    pg.click('[data-pt="racc"][data-v="5"]')
    pg.fill('[data-f="settore"]', "Arredamento"); pg.dispatch_event('[data-f="settore"]', "change")
    pg.click("#addRec"); pg.fill('.rec-r input[type=text]', "info@abet.it"); pg.dispatch_event('.rec-r input[type=text]', "change")
    R["contatti_collegati"] = pg.locator(".leg-r").count()
    R["deal_collegati"] = pg.locator(".deal-r").count()
    pg.click(".deal-r"); pg.wait_for_timeout(400); R["scheda_deal_aperta"] = pg.evaluate("document.querySelector('#sch').open")
    pg.evaluate("document.querySelector('#sch').close()"); pg.evaluate("document.querySelector('#anagD').close()")
    pg.fill("#aQ", ""); pg.wait_for_timeout(300)
    R["az_riga_val"] = pg.inner_text("#vAnag tr[data-k]:first-of-type") if False else ""
    st = json.loads(pg.evaluate("localStorage.getItem('crm_anag')")); r = [v for v in st["az"].values() if v["nome"].lower().startswith("abet")][0]
    R["salvato"] = [r["pert"], r["pot"], r["racc"], r["settore"], r["rec"][0]["v"]]
    # nuovo
    pg.click("#aNuovo"); pg.wait_for_timeout(300); R["nuovo_aperto"] = pg.evaluate("document.querySelector('#anagD').open")
    pg.fill('[data-f="nome"]', "Azienda di prova"); pg.dispatch_event('[data-f="nome"]', "change"); pg.wait_for_timeout(200)
    pg.fill("#aQ", "prova"); pg.wait_for_timeout(300); R["nuovo_in_elenco"] = pg.locator("#vAnag tr[data-k]").count()
    # elimina + annulla
    pg.click("#anagDel"); pg.click("#anagSi"); pg.wait_for_timeout(300); R["dopo_elimina"] = pg.locator("#vAnag tr[data-k]").count()
    pg.locator(".toast button, [class*=toast] button").first.click(); pg.wait_for_timeout(300); R["dopo_annulla"] = pg.locator("#vAnag tr[data-k]").count()
    pg.fill("#aQ", ""); pg.wait_for_timeout(300)
    # nuovo vuoto e chiuso -> scartato
    n0 = pg.locator("#vAnag tr[data-k]").count(); pg.click("#aNuovo"); pg.wait_for_timeout(200); pg.evaluate("document.querySelector('#anagD').close()"); pg.wait_for_timeout(200)
    R["bozza_scartata"] = pg.locator("#vAnag tr[data-k]").count() == n0
    # contatti
    pg.click("#rContatti"); pg.wait_for_timeout(300); R["ct_righe"] = pg.locator("#vAnag tr[data-k]").count()
    pg.select_option("#aGr", "az"); pg.wait_for_timeout(200); R["ct_gruppi"] = pg.locator("#vAnag tr.gh").count() > 10
    pg.select_option("#aGr", ""); pg.check('[data-fc="senzaaz"]'); pg.wait_for_timeout(200); R["ct_senza_azienda"] = pg.locator("#vAnag tr[data-k]").count()
    pg.click("#aAzz"); pg.wait_for_timeout(200)
    pg.locator("#vAnag tr[data-k]").first.click(); pg.wait_for_timeout(300)
    R["ct_scheda_nascita"] = pg.locator('[data-f="nascita"]').count() == 1
    R["ct_rap_utenti"] = pg.locator(".rap-r").count()
    pg.evaluate("document.querySelector('#anagD').close()")
    pg.keyboard.press("n"); pg.wait_for_timeout(300); R["tasto_n"] = pg.evaluate("document.querySelector('#anagD').open") and pg.evaluate("document.querySelector('#nuovoD').open") == False
    pg.evaluate("document.querySelector('#anagD').close()")
    # ricarica: l'area resta e i dati restano
    pg.reload(); pg.wait_for_timeout(400); R["area_ricordata"] = pg.evaluate("document.body.classList.contains('anag')")
    pg.click("#rDeal"); pg.wait_for_timeout(300); R["torna_deal"] = pg.locator("#vElenco tr[data-id]").count() > 100 and pg.locator("#vista").is_visible()
    # una larghezza stretta
    pg.set_viewport_size({"width":1200,"height":800}); pg.click("#rContatti"); pg.wait_for_timeout(300)
    R["riga_unica_1200"] = pg.evaluate("(function(){var t=document.querySelector('#mAnag .toolbar'),c=[...t.children].filter(e=>e.offsetParent&&!e.classList.contains('grow'));var tops=c.map(e=>e.getBoundingClientRect().top);return Math.max.apply(null,tops)-Math.min.apply(null,tops)<8})()")
    pg.screenshot(path=str(B/"verifica"/"anag_contatti.png")); pg.click("#rAziende"); pg.wait_for_timeout(300); pg.screenshot(path=str(B/"verifica"/"anag_aziende.png"))
    br.close()
print(json.dumps(R, ensure_ascii=False, indent=1)); print("ERR", err)
