# Esegue le prove del CRM e dà per ognuna un esito chiaro: OK / FALLITA / ERRORE.
# Uso:  python3 strumenti/esegui_prove.py <cartella CRM> [nome ...]     (senza nomi: tutte)
# Le prove che scrivono «FALLITI: []» o «TUTTO OK» si leggono da sole; le prove che stampano solo un riepilogo (dump)
# sono controllate qui sotto con i valori attesi (solo quelli stabili: niente conteggi che dipendono dai dati).
import sys, os, re, json, glob, subprocess, ast
RADICE = sys.argv[1]; NOMI = sys.argv[2:]
AQUI = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("LD_LIBRARY_PATH", "/tmp/xd/usr/lib/x86_64-linux-gnu")

def kv(out):   # righe «chiave = valore»
    d = {}
    for riga in out.splitlines():
        m = re.match(r"^(\w+) = (.*)$", riga)
        if m: d[m.group(1)] = m.group(2)
        m = re.match(r"^ERR (.*)$", riga)
        if m: d["ERR"] = m.group(1)
    return d
def lit(v):
    try: return ast.literal_eval(v)
    except Exception: return v
def js(out):   # JSON (anche su più righe)
    i = min([x for x in (out.find("{"), out.find("[")) if x >= 0] or [0]); return json.loads(out[i:])

def _primo_json(out):   # primo oggetto/elenco JSON che inizia a capo (ignora le righe di testo prima e dopo)
    m = re.search(r"^[\[{]", out, re.M)
    return json.JSONDecoder().raw_decode(out[m.start():])[0] if m else {}
def j1(out):   # un solo oggetto (se la prova stampa un elenco, il primo); aggiunge ERR dalla riga «ERR [...]»
    o = _primo_json(out); o = o[0] if isinstance(o, list) else o
    m = re.search(r"^ERR (\[.*\])", out, re.M)
    if m and "ERR" not in o: o["ERR"] = lit(m.group(1))
    return o
def jl(out):   # sempre un elenco di oggetti (uno per tema)
    o = _primo_json(out); return o if isinstance(o, list) else [o]
def testo(out): return out
def T(*chiavi):   # scorciatoia: True in tutti i temi
    return lambda r: all(all(t[k] is True for k in chiavi) for t in r)

# valori attesi per le prove «a riepilogo»: (descrizione, funzione sul risultato letto)
ATTESI = {
 "agenda_regole": (kv, [
   ("vecchio filtro assente", lambda r: r["vecchio_filtro_assente"] == "True"),
   ("frecce giorno ok", lambda r: r["frecce_ok"] == "True"),
   ("interruttore fisso in alto", lambda r: r["switch_sticky"] == "True"),
   ("future nascoste di default", lambda r: r["future_visibili_default"] == "False" and r["future_nascoste"] == "True"),
   ("in entrata futura bloccata", lambda r: all(lit(r["in_futura_bloccata"]))),
   ("data riportata ad adesso", lambda r: r["data_riportata_a_ora"] == "True"),
   ("uscita futura già fatta bloccata", lambda r: all(lit(r["out_futura_fatta_bloccata"]))),
   ("ricevuta salvata come fatta", lambda r: lit(r["in_salvata_fatta"])[1:] == ["in", "fatta"]),
   ("nessuna anomalia dopo la migrazione", lambda r: lit(r["migrazione"]) == {"in_future": 0, "fatte_future": 0}),
   ("nessun errore", lambda r: r["ERR"] == "[]")]),
 "26nov": (kv, [
   ("righe dell'Agenda senza pulsanti", lambda r: r["righe_senza_pulsanti"] == "0"),
   ("interruttore «solo da gestire» spento", lambda r: r["switch_task_aria"] == "false"),
   ("in entrata: «fatta» nascosta e già fatta", lambda r: r["switch_fatta_nascosto_in_entrata"] == "True" and lit(r["entrata"]) == ["in", "fatta", ""]),
   ("nessun errore", lambda r: r["ERR"] == "[]")]),
 "agenda_dnd": (js, [
   ("«Oggi» allineato in alto all'apertura (la riga può essere più alta della finestra)", lambda r: 0 <= r["oggi_visibile_all_apertura"][0] <= 4),
   ("bottone fisso in alto", lambda r: r["bottone_sticky"][:2] == [True, True]),
   ("regola dell'uscita", lambda r: r["regola_uscita_ok"] is True),
   ("da fare su mezza colonna resta da fare", lambda r: r["dafare_su_mezza_colonna_resta_dafare"] is True),
   ("contatori: «Tutte» è la somma", lambda r: r["tutte_e_somma"] is True),
   ("due colonne", lambda r: r["colonne_totali"] == 2),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "standby_azione": (js, [
   ("bottone Standby visibile", lambda r: r["bottone_visibile"][0] is True),
   ("popup del motivo", lambda r: all(r["popup_motivo"])),
   ("standby attivo con il motivo", lambda r: bool(r["standby_attivo"]) and r["bottone_ora"].startswith("Standby") and r["titolo_standby"] is True),
   ("nota «Deal in standby» creata", lambda r: len(r["nota_creata"]) == 1 and r["nota_creata"][0][0] == "Deal in standby"),
   ("fuori da «senza follow-up»", lambda r: r["fuori_da_senza_followup"] is True),
   ("standby tolto con nota", lambda r: r["bottone_dopo"].startswith("Standby") and len(r["nota_tolto"]) == 2 and r["nota_tolto"][1][0] == "Standby tolto"),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "filtri_checklist": (js, [
   ("nessun errore (chiaro e scuro)", lambda r: all(t["errori"] == [] for t in r)),
   ("Azzera riporta lo stato iniziale", lambda r: all(t["azzera"] == t["inizio"] for t in r)),
   ("scelta multipla: «2 scelti»", lambda r: all(t["res_multi"][2].replace(" ", "").startswith("2scelti") and t["pip_multi"][1].replace(" ", "").startswith("2scelti") for t in r)),
   ("scelte conservate passando a Elenco", lambda r: all(all(x.replace(" ", "").startswith("2scelti") for x in t["elenco_dopo"]) for t in r))]),
 "bacheca_raggruppamenti": (js, [
   ("nessun errore (chiaro e scuro)", lambda r: all(t["errori"] == [] for t in r)),
   ("viste e colonne", lambda r: all(t["vista_righe"] == 1 and t["vista_bottoni"] == 3 and t["bac_colonne"] == 5 for t in r)),
   ("raggruppamenti visibili e comprimibili", lambda r: all(t["grp_visibile"] is True and t["comprime"] is True and t["piatto"] is True for t in r)),
   ("scheda si apre", lambda r: all(t["scheda_aperta"] is True for t in r)),
   ("gruppi non in pipeline", lambda r: all(t["grp_in_pipeline"] is False for t in r))]),
 "anagrafiche": (j1, [
   ("scheda deal e collegamenti", lambda r: r["deal_ok"] is True and r["scheda_aperta"] is True and r["contatti_collegati"] >= 1 and r["deal_collegati"] >= 1 and r["scheda_deal_aperta"] is True),
   ("area Azioni: deal nascosto nelle liste laterali", lambda r: r["az_main_deal_nascosto"] is True and r["az_lato_deal_nascosto"] is True and r["az_rail"] is True),
   ("totale dei tre voti calcolato e poi sospeso", lambda r: r["tot"].startswith("Totale") and "si calcola" in r["tot_dopo_toglie"]),
   ("salvataggio dei campi", lambda r: r["salvato"] == [4, 3, 5, "Arredamento", "info@abet.it"]),
   ("nuova azienda: crea, elimina, annulla, bozza scartata", lambda r: r["nuovo_aperto"] is True and r["nuovo_in_elenco"] == 1 and r["dopo_elimina"] == 0 and r["dopo_annulla"] == 1 and r["bozza_scartata"] is True),
   ("contatti: gruppi e scheda di nascita", lambda r: r["ct_gruppi"] is True and r["ct_scheda_nascita"] is True),
   ("area ricordata e ritorno ai deal", lambda r: r["area_ricordata"] is True and r["torna_deal"] is True),
   ("riga unica a 1200 px", lambda r: r["riga_unica_1200"] is True),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "avanzamento_colonne": (jl, [
   ("la freccia avanza di una colonna alla volta", T("avanza_di_uno", "avanza_di_uno_2", "step_avanza_di_uno")),
   ("sinistra torna all'inizio, in vista niente scroll", T("sinistra_inizia_da", "in_vista_nessuno_scroll")),
   ("nessun errore (chiaro e scuro)", lambda r: all(t["errori"] == [] for t in r))]),
 "azioni2": (j1, [
   ("scheda chiusa al cambio vista", lambda r: r["scheda_chiusa_al_cambio_vista"] is True),
   ("tre viste", lambda r: r["viste"] == ["Agenda task", "Settimana", "Mese"]),
   ("area Azioni completa", lambda r: all(r["area"])),
   ("Agenda: due colonne e righe a tutta larghezza", lambda r: r["agenda_colonne"][0].startswith("Da gestire") and r["agenda_colonne"][1].startswith("Gestite") and r["riga_a_tutta_larghezza"] is True and r["agenda_giorno"] is True),
   ("oggi in cima, senza raggruppamento", lambda r: r["oggi_in_cima"][1] is True and r["senza_raggruppa"] is True),
   ("Settimana ok; dopo il ricaricamento l'area Azioni riparte da Agenda (anche se si era su Mese, 29/11)", lambda r: r["settimana"][2] is True and all(r["dopo_reload"])),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "bacheca_colonne": (jl, [
   ("«Colonne per» offre Pipeline, «Poi per» anche", lambda r: all("pip" in t["g1_opzioni"] and t["g2_ha_pip"] is True and t["etichette"][0] == "Colonne per" for t in r)),
   ("colonna spostata, ordine cambiato e ricordato", lambda r: all(t["spostata"] is True and t["persiste"] is True and t["prima"] != t["dopo"] for t in r)),
   ("nessun errore (chiaro e scuro)", lambda r: all(t["errori"] == [] for t in r))]),
 "bacheca_navigazione": (jl, [
   ("elementi di navigazione presenti, frecce tonde", T("frecce_tonde", "tacche_visibili", "sfondi_uguali", "con_corsie_ok", "pipeline_stile", "pipeline_inizio")),
   ("avanza di uno", lambda r: all(t["inizio"] == [0, 1, 2] and t["avanza_uno"] == [1, 2, 3] for t in r)),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "bacheca_scrub": (testo, [
   ("barra compatta e a riga unica a tutte le larghezze", lambda o: "'compatto': False" not in o and "'riga': False" not in o and "'compatto': True" in o),
   ("clic a metà: la finestra salta", lambda o: "dopo clic a metà" in o),
   ("nessun errore", lambda o: "ERR []" in o)]),
 "bacheca_separatori": (jl, [
   ("«Poi per»: pipeline sì, stato no; «Colonne per» include pipeline", lambda r: all(t["g2_pip_si_stato_no"] is True and t["g1_senza_stato_pip"] is False and t["g1_default"] == "resp" for t in r)),
   ("separatori dentro lo spazio tra le colonne", T("sep_dentro_spazio", "ok_basso", "ok_feedback")),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "menu_filtri": (jl, [
   ("menu Stile: tre voci, si apre e chiude con Esc", lambda r: all(len(t["menu_voci"]) == 3 and t["menu_voci"][-1] == "Nessuno" and t["aria_aperto"] == "true" and t["esc_chiude"] is True and t["aria_chiuso"] == "false" for t in r)),
   ("pannello laterale: si chiude, la bacheca si allarga, scelta ricordata", lambda r: all(t["laterale"]["inert"] is True and t["laterale"]["board_dopo"] > t["laterale"]["board_prima"] and t["laterale"]["toggle_visibile"] is True and t["persiste_chiuso"] is True and t["riapre"] is True for t in r)),
   ("tasto M apre e chiude", T("tasto_m_chiude", "tasto_m_apre")),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "navigazione": (jl, [
   ("tre passi a destra: tutti uguali", lambda r: all(abs((t["dopo_3_destra"][1] - t["dopo_3_destra"][0]) - (t["dopo_3_destra"][2] - t["dopo_3_destra"][1])) < 2 for t in r)),
   ("Inizio riporta a 0, a fine corsa il pulsante si spegne", lambda r: all(t["dopo_inizio"] == 0 and t["a_fine_dx_disabilitato"] is True for t in r)),
   ("nascosto in Elenco, visibile in Pipeline", T("nascosto_in_elenco", "visibile_in_pipeline")),
   ("contrasto sufficiente", lambda r: all(t["contrasto"] is None or t["contrasto"] >= 4.5 for t in r)),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "nuovo_contatto": (j1, [
   ("popup con le aziende e «+ Nuova azienda…»", lambda r: r["popup"][1] is True and r["popup"][3] == "+ Nuova azienda…"),
   ("avvisi: nome vuoto, azienda senza nome, duplicato", lambda r: r["err_vuoto"].startswith("Scrivi") and r["err_az"].startswith("Scrivi") and r["duplicato"].startswith("Esiste già")),
   ("torna al contatto e chiude i popup giusti", lambda r: r["chiusi"] == [False, True] and r["torna_al_contatto"][1] is True),
   ("contatto e deal creati", lambda r: r["anagrafica"][0] is True and r["deal"] == [True, True] and r["esistente"] == [1]),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "nuovo_da_area": (jl, [
   ("Pipeline: doppio clic e menu aprono il nuovo deal in PIACENZA", lambda r: all(t["pip_dbl"][1] is True and t["pip_dbl"][2]["pip"] == "PIACENZA" and t["pip_menu_apre"][0] is True for t in r)),
   ("Bacheca: il nuovo deal prende il responsabile della colonna", lambda r: all(t["bac_head_dbl"][1] is True and t["bac_head_dbl"][2]["resp"] == "Luca Balbiano" and t["bac_menu_apre"][0] is True for t in r)),
   ("Elenco: doppio clic apre la scheda, non un nuovo deal", T("elenco_dbl_scheda_non_nuovo", "tasto_n")),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "pipeline_categorie": (j1, [
   ("categorie di base e raggruppamento nel menu", lambda r: r["cats"] == ["Adozione", "Location", "Formazione"] and r["optgroups"] == ["Adozione", "Location"] and r["ha_select"] is True),
   ("rinomina applicata a tutte le pipeline della categoria", lambda r: set(r["rinom"].values()) == {"Adozioni"} and r["cats2"][0] == "Adozioni"),
   ("limite di 15 categorie: «Aggiungi» spento", lambda r: r["cont15"].startswith("15 / 15") and r["add_disabled"] is True),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "progresso_ricerca": (jl, [
   ("barra: niente sovrapposizioni, riga unica, conteggio intero", T("nessuna_sovrapposizione", "riga_unica", "conta_dentro_cornice", "conta_non_tagliata")),
   ("modo tacche di default, nastro e modo «nessuno»", lambda r: all(t["modo_predefinito"] == "tacche" and t["nastro_visibile"] is True and t["tacche_nascoste"] is True and t["nessuno"]["nastro"] is False and t["nessuno"]["tacche"] is False and t["persiste_nessuno"] == "nessuno" for t in r)),
   ("in Elenco la navigazione sparisce", lambda r: all(all(t["elenco_nasconde_nav"]) for t in r)),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "prospect_avvisi": (j1, [
   ("schema base di stati", lambda r: r["schema_base"] == ["Prospect", "Attivati", "In corso", "Vinto", "Perso"]),
   ("stato proposto dopo un contatto: Attivati", lambda r: r["stato_proposto"] == "Attivati" and r["stato_in_uscita"] == "Attivati" and r["dopo_salvataggio"] == "Attivati" and r["dopo_risposta"] == "Attivati"),
   ("tipi di risposta presenti, tipi nota assenti", lambda r: r["tipi_risposta"] is True and r["tipo_note_assenti"] is True),
   ("avviso da deal PERSO: rinuncia lascia Perso, conferma lo riapre", lambda r: "PERSO" in r["avviso_chiuso"] and r["dopo_rinuncia"][0] == "Perso" and r["dopo_conferma"][0] == "Interessato"),
   ("avviso per il ritorno in Prospect di un deal già avviato", lambda r: "Prospect" in r["avviso_prospect"] and "comunicazioni" in r["avviso_prospect"])]),
 "relazioni": (j1, [
   ("un deal ha una sola pipeline, la copia vive a parte", lambda r: r["con_piu_pipeline"] == 0 and len(r["ego"]) == 2 and "copia di" in r["ego"][1]),
   ("bottone «Presente in N altri deal» e popup", lambda r: r["bottone"][0].startswith("PRESENTE IN") and r["popup_az"][0].startswith("Altri deal") and r["popup_ct"][0] == 1),
   ("apre l'altro deal", lambda r: r["apre_altro"][0] is True),
   ("dopo il ricaricamento i deal sono gli stessi", lambda r: r["dopo_reload"] == r["deal_totali"]),
   ("nessun errore", lambda r: r["ERR"] == [])]),
 "scheda_agganciata": (jl, [
   ("la scheda si aggancia alla tessera senza coprirla e segue il cambio", lambda r: all(t["apertura"]["stato"]["aperta"] is True and t["apertura"]["non_copre"] is True and t["durante_scivolata"] is True and t["cambio"]["id_cambiato"] is True and t["cambio"]["non_copre"] is True for t in r)),
   ("riagganciata dopo il trascinamento", T("riagganciata")),
   ("clic nel vuoto ed Esc chiudono, il trascinamento di una tessera no", T("clic_vuoto_chiude", "selezione_tolta", "esc_chiude", "drag_tessera_non_chiude", "menu_chiuso_da_esc")),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "selezione": (jl, [
   ("selezione di una carta: scheda aperta", lambda r: all(t["sel"]["aperto"] is True and t["sel"]["n"] == 2 for t in r)),
   ("dopo lo spostamento lo stato cambia, chiusa la scheda la selezione sparisce", lambda r: all(t["dopo_spostamento"][1] == "Interessato" and t["dopo_chiusura"] == 0 for t in r)),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
 "temi": (j1, [
   ("tema predefinito = quello del sistema (chiaro e scuro)", lambda r: r["default_light"][0] == "light" and r["default_dark"][0] == "dark"),
   ("quattro temi, ognuno applicato", lambda r: r["default_light"][2] == ["Chiaro", "Sabbia", "Salvia", "Scuro"] and all(r["scelta_" + k][0] == k and r["scelta_" + k][1] == k for k in ("sabbia", "salvia", "light", "dark"))),
   ("la scelta resta dopo il ricaricamento", lambda r: r["dopo_ricarica"] == ["sabbia", "sabbia"]),
   ("i pulsanti entrano nella colonna", lambda r: r["pulsanti_entrano"][2] is True),
   ("nessun errore", lambda r: r["errori"] == [])]),
 "trascinamento_ricerca": (jl, [
   ("la ricerca porta ai deal giusti (deal, azienda, contatto)", lambda r: all(t["deal_Milkline"]["n"] == 1 and t["azienda_Raja"]["n"] == 1 and t["contatto_Ferrari"]["n"] == 1 for t in r)),
   ("ricerca per etichetta; «Cerca per» senza Pipeline (29/11)", lambda r: all(t["etichetta_poli"]["n"] >= 1 and t["senza_pipeline"] for t in r)),
   ("nessun errore", lambda r: all(t["errori"] == [] for t in r))]),
}

def esegui(nome):
    p = os.path.join(AQUI, "verifica_crm_%s.py" % nome)
    try: r = subprocess.run([sys.executable, p, RADICE], capture_output=True, text=True, encoding="utf-8", errors="replace", env=dict(os.environ, PYTHONIOENCODING="utf-8"), timeout=110)   # 30/11: su Windows l'uscita va letta in utf-8
    except subprocess.TimeoutExpired: return "ERRORE", "troppo lenta (oltre 110 s)"
    out = (r.stdout or "") + ("\n" + r.stderr if r.returncode else "")
    if "Traceback" in out or r.returncode: return "ERRORE", (out.strip().splitlines() or ["?"])[-1][:200]
    if nome in ATTESI:
        lettura, controlli = ATTESI[nome]
        try: dati = lettura(r.stdout)
        except Exception as e: return "ERRORE", "output non leggibile (%s)" % e
        ko = []
        for d, f in controlli:
            try:
                if not f(dati): ko.append(d)
            except Exception as e: ko.append("%s (%s)" % (d, type(e).__name__))
        return ("OK", "%d controlli" % len(controlli)) if not ko else ("FALLITA", "; ".join(ko))
    m = re.search(r"FALLITI:\s*(\[.*\])", r.stdout)
    if m: return ("OK", "") if m.group(1).strip() == "[]" else ("FALLITA", m.group(1)[:300])
    if "TUTTO OK" in r.stdout: return "OK", ""
    # prova a riepilogo senza valori attesi: si controlla almeno che non ci siano errori della pagina (campo «errori» / «ERR»)
    err = re.findall(r'"(?:errori|ERR)":\s*(\[[^\]]*\])', r.stdout) + re.findall(r"^ERR (\[.*\])$", r.stdout, re.M)
    if err: return ("BASE", "solo: nessun errore e nessuna eccezione (%d letture)" % len(err)) if all(e.strip() in ("[]",) for e in err) else ("FALLITA", "errori della pagina: " + "; ".join(e for e in err if e.strip() != "[]")[:250])
    return "SENZA ESITO", "la prova non dichiara se è andata bene e non riporta gli errori"

nomi = NOMI or sorted(os.path.basename(f)[len("verifica_crm_"):-3] for f in glob.glob(os.path.join(AQUI, "verifica_crm_*.py")))
tot = {}
for n in nomi:
    e, nota = esegui(n); tot[e] = tot.get(e, 0) + 1
    print("%-12s %-26s %s" % (e, n, nota), flush=True)
print("RIEPILOGO:", tot)
