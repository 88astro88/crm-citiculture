# le vecchie verifiche usavano select_option sui filtri: ora i filtri sono liste di spunte
from playwright.sync_api import Page
_o = Page.select_option
MAP = {"#fPip": "cpip", "#fSta": "csta", "#fRes": "cres", "#fEsi": "cesi"}
def so(self, sel, value=None, **kw):
    if sel not in MAP: return _o(self, sel, value, **kw)
    d = MAP[sel]; self.evaluate(f"document.querySelector('#{d}').open=true")
    while self.locator(f"#{d} input[type=checkbox]:checked").count(): self.locator(f"#{d} input[type=checkbox]:checked").first.click()
    if value: self.locator(f'#{d} input[value="{value}"]').click()
Page.select_option = so
