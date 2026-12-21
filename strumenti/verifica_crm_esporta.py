# Verifica: esportazione in Excel (21/12/2026, decisioni di Paolo; esporta.js, migrazione 028).
# Pagina offline (CRM.html) con un CRM_DB finto che risponde come il database (crm_esporta_permesso, crm_esporta_registra,
# crm_esporta_tutto) e con le tabelle (leggi); poi si carica il vero esporta.js. Il file scaricato si apre con openpyxl.
import sys, os, json, tempfile
from playwright.sync_api import sync_playwright
import openpyxl
root = sys.argv[1]; ERR = []; OK = []
def chk(n, v): OK.append((n, bool(v)))
T = {"utente": [{"id": 1, "nome": "Paolo Astrua", "sigla": "PA", "attivo": True}, {"id": 2, "nome": "Caterina Massa", "sigla": "CM", "attivo": True}],
     "pipeline": [{"id": 8, "nome": "PIACENZA", "ordine": 1}, {"id": 7, "nome": "SAN LUIGI", "ordine": 2}],
     "pipeline_stato": [{"id": 92, "pipeline_id": 8, "nome": "Prospect", "ordine": 1, "tipo": "aperto", "ruolo": "prospect"}, {"id": 93, "pipeline_id": 8, "nome": "Vinto", "ordine": 2, "tipo": "vinto", "ruolo": "win"},
                        {"id": 71, "pipeline_id": 7, "nome": "Prospect", "ordine": 1, "tipo": "aperto", "ruolo": "prospect"}],
     "deal": [{"id": 10, "codice": "DL-000010", "titolo": "Rossi & <Vini>", "pipeline_id": 8, "stato_id": 92, "responsabile_id": 1, "stato_dal": "2026-12-01T08:30:00Z", "creato_il": "2026-11-30T10:00:00Z", "obiettivo_eur": "5000.00"},
              {"id": 11, "codice": "DL-000011", "titolo": "Chiuso", "pipeline_id": 8, "stato_id": 93, "chiusa_il": "2026-12-10T10:00:00Z", "chiusura_importo": "100"},
              {"id": 12, "codice": "DL-000012", "titolo": "Torino", "pipeline_id": 7, "stato_id": 71},
              {"id": 13, "codice": "DL-000013", "titolo": "Eliminato", "pipeline_id": 7, "stato_id": 71, "eliminato_il": "2026-12-11T10:00:00Z"}],
     "deal_collaboratore": [{"deal_id": 10, "utente_id": 2, "ruolo": "supporto"}], "deal_azienda": [{"deal_id": 10, "azienda_id": 45, "ordine": 0}, {"deal_id": 12, "azienda_id": 46, "ordine": 0}],
     "deal_contatto": [{"deal_id": 10, "contatto_id": 210, "principale": True, "ordine": 0}],
     "azienda": [{"id": 45, "codice": "AZ-000045", "nome": "Rossi Vini Srl", "domini": ["rossivini.it"]}, {"id": 46, "codice": "AZ-000046", "nome": "Torinese Spa", "domini": []}],
     "contatto": [{"id": 210, "codice": "CT-000210", "nome": "Mario", "cognome": "Rossi"}, {"id": 211, "codice": "CT-000211", "nome": "Senza", "cognome": "Deal"}],
     "azienda_contatto": [{"azienda_id": 45, "contatto_id": 210, "principale": True, "ruolo": "Direttore"}],
     "recapito": [{"id": 1, "contatto_id": 210, "tipo": "email", "valore": "mario@rossivini.it", "principale": True}, {"id": 2, "contatto_id": 210, "tipo": "cell", "valore": "+39 333 1234567"},
                  {"id": 3, "azienda_id": 45, "tipo": "email_gen", "valore": "info@rossivini.it"}],
     "indirizzo": [{"id": 1, "azienda_id": 45, "citta": "Piacenza", "provincia": "PC"}], "azione_tipo": [{"codice": "email", "nome": "Email", "comunicazione": True, "ordine": 1}],
     "azione": [{"id": 500, "codice": "AC-000500", "tipo": "email", "direzione": "uscita", "quando": "2026-12-17T09:30:00Z", "deal_id": 10, "stato": "completata", "oggetto": "Invito"},
                {"id": 501, "codice": "AC-000501", "tipo": "email", "quando": "2027-01-04T08:00:00Z", "solo_data": True, "deal_id": 10, "stato": "da_fare"},
                {"id": 502, "codice": "AC-000502", "tipo": "email", "quando": "2026-12-01T08:00:00Z", "deal_id": 11, "stato": "completata"}],
     "azione_contatto": [{"azione_id": 500, "contatto_id": 210}], "azione_azienda": [], "azione_collegamento": [{"azione_id": 501, "gestisce_azione_id": 500}]}
FINTO = """(function(T){
  window.__ch=[]; window.__perm='tutto';   // il superamministratore: «tutto», come crm_esporta_permesso
  window.CRM_DB={schema:'prova',solaLettura:false,attendiSalvataggio:function(){return Promise.resolve()},
    leggi:function(t){window.__ch.push('leggi:'+t);return Promise.resolve(T[t]||[])},
    rpc:function(n,a){window.__ch.push(n);window.__ultimo=[n,a];
      if(n==='crm_esporta_permesso')return Promise.resolve(window.__perm);
      if(n==='crm_esporta_tutto')return Promise.resolve(T);
      return Promise.resolve(1)}};
})(%s)""" % json.dumps(T)
tmp = tempfile.mkdtemp()
def scarica(pg, sel):
    with pg.expect_download() as dl: pg.click(sel)
    f = os.path.join(tmp, dl.value.suggested_filename); dl.value.save_as(f); return f, dl.value.suggested_filename
def righe(wb, n): return [[x for x in r if x not in (None, "")] for r in wb[n].iter_rows(values_only=True)]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1400, "height": 900}, accept_downloads=True)
    pg.on("pageerror", lambda e: ERR.append(str(e)))
    pg.goto("file://" + root + "/CRM.html?utente=PA"); pg.wait_for_timeout(800)
    pg.evaluate(FINTO); pg.add_script_tag(path=os.path.join(root, "esporta.js")); pg.wait_for_timeout(300)
    voci = lambda: pg.evaluate("[].map.call(document.querySelectorAll('.ctx button'),function(b){return b.querySelector('span').textContent})")
    pg.click("#rImpost"); pg.wait_for_timeout(300)
    chk("1 Impostazioni: voce «Esporta e importa»", "Esporta e importa" in voci())
    pg.evaluate("[].filter.call(document.querySelectorAll('.ctx button'),function(b){return /Esporta e importa/.test(b.textContent)})[0].click()"); pg.wait_for_timeout(400)
    chk("2 finestra aperta, quattro fogli spuntati, scelta della pipeline", pg.evaluate("!!document.querySelector('#exD[open]')") and pg.evaluate("[].filter.call(document.querySelectorAll('#exD [data-ex-f]'),function(c){return c.checked}).length") == 4 and pg.evaluate("!!document.querySelector('#exPip')"))
    chk("2b superadmin: niente scelta «ciò che vedo / tutto»", not pg.evaluate("!!document.querySelector('[name=exAmb]')"))
    f, nome = scarica(pg, "#exVai"); pg.wait_for_timeout(300)
    wb = openpyxl.load_workbook(f)
    chk("3 file .xlsx con nome e fogli giusti", nome.startswith("CRM_Citiculture_export_") and nome.endswith(".xlsx") and wb.sheetnames == ["Info", "Deal", "Contatti", "Aziende", "Azioni", "Istruzioni", "Valori ammessi"])
    D = righe(wb, "Deal")
    chk("4 Deal: intestazione e righe non eliminate (3)", D[0][0] == "Codice deal" and len(D) == 4 and not any(r and r[0] == "DL-000013" for r in D))
    r10 = [r for r in D if r[0] == "DL-000010"][0]
    chk("5 Deal: nome con caratteri speciali, pipeline, stato, responsabile, azienda, contatto, cifra", r10[:6] == ["DL-000010", "Rossi & <Vini>", "PIACENZA", "Prospect", "aperto", "Paolo Astrua"] and "Rossi Vini Srl" in r10 and "Mario Rossi" in r10 and 5000 in r10)
    chk("6 Deal: prossima azione e ultima fatta", "2026-12-17" in r10 and "2027-01-04" in r10)
    C = righe(wb, "Contatti")
    chk("7 Contatti: tutti i visibili (anche senza deal), email e cellulare", len(C) == 3 and ["CT-000210", "Mario", "Rossi", "AZ-000045", "Rossi Vini Srl", "Direttore", "mario@rossivini.it", "+39 333 1234567"] == C[1][:8])
    A = righe(wb, "Aziende")
    chk("8 Aziende: dominio, email generica, città, legami", A[1][:4] == ["AZ-000045", "Rossi Vini Srl", "rossivini.it", "info@rossivini.it"] and "CT-000210" in A[1] and "DL-000010" in A[1])
    X = righe(wb, "Azioni")
    chk("9 Azioni: data e ora di Roma, stato, legame alla precedente", ["AC-000500", "DL-000010", "Rossi & <Vini>", "Email", "uscita", "2026-12-17", "10:30", "completata"] == X[1][:8] and "AC-000500" in [r for r in X if r[0] == "AC-000501"][0])
    chk("10 Istruzioni e Valori ammessi", wb["Istruzioni"].max_row > 90 and ["Pipeline", "PIACENZA"] == righe(wb, "Valori ammessi")[1][:2])
    chk("11 Deal con riga d'intestazione bloccata e filtro", wb["Deal"].freeze_panes == "A2" and wb["Deal"].auto_filter.ref == "A1:AC4")
    ul = pg.evaluate("window.__ultimo")
    chk("12 registro: crm_esporta_registra con ambito e righe", ul[0] == "crm_esporta_registra" and ul[1]["p_ambito"] == "tutto" and ul[1]["p_riepilogo"]["righe"]["Deal"] == 3)
    chk("13 messaggio con i conti", "deal 3" in pg.evaluate("document.querySelector('#exSt').textContent"))
    # una pipeline, senza chiusi, senza Azioni
    pg.select_option("#exPip", "PIACENZA"); pg.uncheck("#exChiusi"); pg.uncheck('#exD [data-ex-f="Azioni"]')
    f, _ = scarica(pg, "#exVai"); wb = openpyxl.load_workbook(f)
    chk("14 una pipeline, senza chiusi: un deal; contatti e aziende solo dei suoi deal; niente foglio Azioni",
        "Azioni" not in wb.sheetnames and len(righe(wb, "Deal")) == 2 and len(righe(wb, "Contatti")) == 2 and len(righe(wb, "Aziende")) == 2)
    pg.uncheck('#exD [data-ex-f="Deal"]'); pg.uncheck('#exD [data-ex-f="Contatti"]'); pg.uncheck('#exD [data-ex-f="Aziende"]'); pg.click("#exVai"); pg.wait_for_timeout(200)
    chk("15 nessun foglio: «Scegli almeno un foglio»", "almeno un foglio" in pg.evaluate("document.querySelector('#exSt').textContent"))
    f, nome = scarica(pg, "#exMod"); wb = openpyxl.load_workbook(f)
    chk("16 modello vuoto: stessi fogli, solo intestazioni, Valori ammessi pieni", nome == "CRM_Citiculture_modello_import.xlsx" and wb.sheetnames == ["Info", "Deal", "Contatti", "Aziende", "Azioni", "Istruzioni", "Valori ammessi"]
        and len(righe(wb, "Deal")) == 1 and righe(wb, "Deal")[0][0] == "Codice deal" and len(righe(wb, "Valori ammessi")) > 5)
    # non superadmin con «tutto»: compare la scelta; «tutto» passa da crm_esporta_tutto (che scrive il registro da sé)
    pg.evaluate("CRM_UT.isSuper=function(){return false}; window.__perm='tutto'; document.querySelector('#exD').close(); CRM_ESPORTA.apri()"); pg.wait_for_timeout(300)
    chk("17 D6 «tutto»: scelta «Ciò che vedo / Tutto il CRM»", pg.evaluate("document.querySelectorAll('[name=exAmb]').length") == 2)
    pg.check('[name=exAmb][value="tutto"]'); pg.evaluate("window.__ch=[]")
    f, _ = scarica(pg, "#exVai"); pg.wait_for_timeout(200); ch = pg.evaluate("window.__ch")
    chk("18 «tutto»: dati da crm_esporta_tutto, nessuna lettura di tabelle, nessuna seconda riga di registro", "crm_esporta_tutto" in ch and not any(c.startswith("leggi:") for c in ch) and "crm_esporta_registra" not in ch)
    pg.check('[name=exAmb][value="visibile"]'); pg.evaluate("window.__ch=[]"); scarica(pg, "#exVai"); pg.wait_for_timeout(200); ch = pg.evaluate("window.__ch")
    chk("19 «ciò che vedo»: tabelle lette con le regole di chi è entrato e registro", "leggi:deal" in ch and "crm_esporta_registra" in ch and pg.evaluate("window.__ultimo[1].p_ambito") == "visibile")
    pg.evaluate("window.__perm='no'; document.querySelector('#exD').close(); CRM_ESPORTA.apri()"); pg.wait_for_timeout(300)
    chk("20 D6 «no»: niente pulsante, il messaggio lo dice", not pg.evaluate("!!document.querySelector('#exVai')") and "Non hai il permesso" in pg.evaluate("document.querySelector('#exB').textContent"))
    r = pg.evaluate("CRM_ESPORTA.esporta({}).then(function(){return 'ok'},function(e){return e.message})")
    chk("21 D6 «no»: anche chiamata direttamente rifiuta", "PERMESSO" in r)
    chk("22 nessun errore nella pagina", not ERR)
    b.close()
F = [n for n, v in OK if not v]
for n, v in OK: print(("OK  " if v else "NO  ") + n)
if ERR: print("ERRORI:", ERR)
print("FALLITI:", F)
