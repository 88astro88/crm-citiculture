# 11/12/2026 (Paolo): una nuova azione parte senza tipo, e con Email in uscita si apre la colonna della mail (azioni.js).
# Le prove scritte prima davano per scontato «Email» di partenza e il campo Descrizione visibile: questo aggancio, dopo «Aggiungi azione»
# e prima di scrivere nel modulo o di salvare, sceglie Email dal menu dei tipi (se nessun tipo è scelto) e chiude la colonna della mail.
# La colonna della mail si prova a parte (verifica_crm_posta.py).
SCEGLI = """(function(){var h=document.querySelector('#azPL [data-f=tipo]');
 if(h && !h.value){var b=document.querySelector('#azTB'); if(b){b.click(); var o=document.querySelector('#azTL2 .az-lo[data-tv=email]'); if(o) o.click();}}
 var x=document.querySelector('#azP.azp-mail #azMX'); if(x) x.click();})()"""

def aggancia(pg):
    click0, fill0 = pg.click, pg.fill
    def email():
        try: pg.evaluate(SCEGLI)
        except Exception: pass
    def click(sel, *a, **k):
        if sel == "#azSalva": email()
        r = click0(sel, *a, **k)
        if sel == "#azAdd" or (isinstance(sel, str) and "data-dirsw" in sel): email()
        return r
    def fill(sel, *a, **k):
        if isinstance(sel, str) and sel.startswith("#azPL"): email()
        return fill0(sel, *a, **k)
    pg.click, pg.fill = click, fill
