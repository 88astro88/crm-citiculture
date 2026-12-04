# Proposta di pipeline per i deal «Non assegnati» (4/12/2026). Sola lettura: legge import/non_assegnati_indizi.json
# (da localizza_non_assegnati.py) e scrive import/proposta_pipeline_non_assegnati.csv (da aprire con Excel) per l'ok di Paolo.
# Regole (Paolo, 4/12): Illumia → PIACENZA e responsabile Paolo; etichetta Mokapen di altri deal della stessa azienda o contatto → quella pipeline;
# deal di Paolo → tendenzialmente PIACENZA; deal di Alberto → tendenzialmente Torino = SAN LUIGI (nota: San Luigi vale anche per il Politecnico);
# deal di Caterina → secondo la sede dell'azienda. Indizi forti di luogo (prefisso 0523, «Genova» nel nome…) prevalgono e sono segnalati.
import os, json, csv

QUI = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(QUI, "import", "non_assegnati_indizi.json"), encoding="utf-8"))

# Sede delle aziende di Caterina: conoscenza generale di Claude (4/12), NON verificata sul web. «?» = da verificare.
SEDE = {
    "Coop Alleanza 3.0": "BO", "Guala Closures": "AL", "Heineken Italia": "MI", "Intercos": "MB", "Park Hyatt Milano": "MI", "Promotica": "BS",
    "RadiciGroup": "BG", "Socotec Italia": "MI?", "TXT Group": "MI", "ABB SpA": "MI", "Cogne Acciai Speciali": "AO", "KRUK Italia": "MI",
    "MILAREX": "?", "Siemens SpA": "MI", "Synergie Italia": "TO", "Gino Spa": "CN", "Philip Morris Manufacturing": "BO", "Iveco Group": "TO",
    "MV Agusta": "VA", "Tenaris": "BG", "Ferrero": "CN", "B. Braun": "MI", "Bracco Imaging": "MI", "W-Group": "?", "Casa del Caffe Vergnano": "TO",
    "Dussmann Service": "BG?", "Dimar": "CN", "ANIE": "MI", "Fondazione Cassa di Risparmio di Fossano": "CN", "Confindustria Cuneo": "CN",
    "LUIGI BANDERA": "VA", "San Bernardo": "CN", "Engineering Group": "RM", "Feralpi": "BS", "Pinin Pero": "CN", "Energy System Integrator": "?",
    "Princes Group": "?", "Cerved": "MI", "UNRAE": "RM", "Viatris": "MI", "Latteria Soresina": "CR", "Tinexta": "RM", "LMA srl": "TO",
    "Sapio": "MB", "Duferco Energia": "GE", "Fondazione CRT": "TO", "Villar Perosa": "TO", "Ring Mill": "?", "Fontanafredda": "CN",
    "De Agostini": "NO", "Spallanzani": "RM", "Teseo": "?", "Emerson": "PC?", "Laminati Cavanna": "?", "Adler Pelzer": "?", "Allison Off-Highway": "?",
    "PureLabs": "?", "General Medical Merate": "LC", "Affidea": "?", "CM Service": "?", "CELLINO": "TO", "Rigamonti": "SO", "Eataly": "TO",
    "EMPOWER BRANDS": "?", "CIR": "MI", "Humanitas Gradenigo": "TO", "GEDI": "TO", "Bluvacanze": "MI", "L'Oréal": "MI (stabilimento a Settimo T.se)",
    "Mattioli": "?", "Molini Bongiovanni": "TO", "PASTA BERRUTO": "TO", "Edison Next": "MI", "Rai Pubblicità": "TO", "Angelini Pharma": "RM",
    "Aon Italia": "MI", "CIDIMU": "TO", "Fresia Alluminio": "CN?", "Sanpellegrino": "MI", "Zendra Systems": "?", "SACE": "RM", "Corcym": "VC",
    "Diasorin": "VC", "Kelemata": "TO", "AVL Italia": "TO",
}
REG = {"SAN LUIGI": {"TO", "CN", "AT", "AL", "VC", "NO", "BI", "AO", "VB"}, "PIACENZA": {"PC", "CR", "LO", "PR", "PV"}, "GENOVA": {"GE", "SP", "SV", "IM"},
       "MILANO": {"MI", "MB", "BG", "BS", "VA", "LC", "SO", "CO"}}
def pip_di(prov):
    p = prov.replace("?", "").split(" ")[0]
    for k, v in REG.items():
        if p in v: return k
    return "GENERALE" if p else ""
def sede(az):
    for k, v in SEDE.items():
        if k.lower() in az.lower(): return v
    return ""

righe = []
for o in L:
    az = ", ".join(o["aziende"]); resp = o["responsabile"]; ind = o["indizi"]; note = []; aff = "media"; fonte = ""
    et = sorted(set(ind.get("etichette Mokapen (azienda)", []) + ind.get("etichette Mokapen (contatto)", [])))
    luo = sorted(set(ind.get("prefisso telefono", []) + ind.get("luoghi nei testi", [])))
    nuovo_resp = ""
    if "illumia" in (az + o["titolo"]).lower():
        pip, aff, fonte, nuovo_resp = "PIACENZA", "certa", "Paolo (4/12)", "Paolo Astrua"
    elif len(et) == 1:
        pip, aff, fonte = et[0], "alta", "etichetta Mokapen di un altro deal della stessa azienda o contatto"
    elif resp == "Paolo Astrua":
        pip, fonte = "PIACENZA", "regola di Paolo: deal di Paolo → Piacenza"
        if et: note.append("etichette Mokapen: " + " o ".join(et))
    elif resp == "Alberto Cardile":
        pip, fonte = "SAN LUIGI", "regola di Paolo: deal di Alberto → Torino (San Luigi)"
        note.append("San Luigi vale anche per il Politecnico: da decidere come gestirli")
    else:
        s = sede(az or o["titolo"]); pip = pip_di(s) if s and s != "?" else ""
        fonte = ("sede dell'azienda: " + s + " (conoscenza generale, non verificata)") if s and s != "?" else "sede dell'azienda da verificare"
        aff = "bassa" if (not s or "?" in s) else "media"
    # indizi forti di luogo che contraddicono la proposta
    forti = {"PC": "PIACENZA", "GE": "GENOVA"}
    for l in luo:
        if l in forti and forti[l] != pip and aff != "certa" and not (len(et) == 1):
            note.append("indizio %s (%s) → forse %s" % (l, "prefisso telefono" if l in ind.get("prefisso telefono", []) else "citato nei testi", forti[l]))
    if luo and not note: note.append("luoghi negli indizi: " + ", ".join(luo))
    if not pip: pip, aff = "", "da decidere"
    righe.append([o["codice"], o["titolo"], az, ", ".join(o["contatti"]), resp or "—", nuovo_resp, o["stato"], o["esito"], pip, aff, fonte, "; ".join(note), ", ".join(o["domini"])])

righe.sort(key=lambda r: (r[4], r[8], r[2]))
f = os.path.join(QUI, "import", "proposta_pipeline_non_assegnati.csv")
with open(f, "w", encoding="utf-8-sig", newline="") as h:
    w = csv.writer(h, delimiter=";")
    w.writerow(["Codice", "Deal", "Azienda", "Contatti", "Responsabile", "Nuovo responsabile", "Stato", "Esito", "Pipeline proposta", "Affidabilità", "Perché", "Note", "Domini email/sito"])
    w.writerows(righe)
import collections
print("scritto:", f)
print("per pipeline:", dict(collections.Counter(r[8] or "(da decidere)" for r in righe)))
print("per affidabilità:", dict(collections.Counter(r[9] for r in righe)))
print("con note:", sum(1 for r in righe if r[11]))
for r in righe:
    if r[11] and "Politecnico" not in r[11]: print("  ", r[0], r[2][:40], "→", r[8], "|", r[11])
for r in righe:
    if r[9] in ("bassa", "da decidere"): print("  ?", r[0], r[2][:45], "→", r[8] or "—")
