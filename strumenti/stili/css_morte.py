# Trova (e con --scrivi toglie) le dichiarazioni «morte» di un CSS: stessa regola (stesso selettore, stesso contesto @media/@container),
# stessa proprietà, ridichiarata più avanti senza !important in meno. Sicuro: la dichiarazione successiva vince sempre.
import sys, re
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
def norm(x): return re.sub(r"\s+", " ", re.sub(r"/\*.*?\*/", "", x, flags=re.S)).strip()
rules = []   # (ctx, sel, [(prop, imp, start, end)])
i, n = 0, len(s); stack = []
def skip_comment(i):
    return s.index("*/", i) + 2
def parse_block(i, ctx):
    # dentro un blocco di regole (top-level o @media): legge regole fino a '}' di chiusura
    while i < n:
        if s.startswith("/*", i): i = skip_comment(i); continue
        c = s[i]
        if c in " \t\r\n": i += 1; continue
        if c == "}": return i + 1
        # prelude
        j = i; depth = 0
        while j < n:
            if s.startswith("/*", j): j = skip_comment(j); continue
            if s[j] == "(": depth += 1
            elif s[j] == ")": depth -= 1
            elif s[j] in "{;" and depth == 0: break
            j += 1
        pre = norm(s[i:j])
        if s[j] == ";": i = j + 1; continue   # @import ecc.
        if pre.startswith("@media") or pre.startswith("@container") or pre.startswith("@supports"):
            i = parse_block(j + 1, ctx + (pre,)); continue
        if pre.startswith("@keyframes") or pre.startswith("@font-face"):
            # salta il blocco intero
            d = 0; k = j
            while k < n:
                if s[k] == "{": d += 1
                elif s[k] == "}":
                    d -= 1
                    if d == 0: break
                k += 1
            i = k + 1; continue
        # regola: dichiarazioni fino a '}'
        k = j + 1; decls = []; st = k; par = 0; q = None
        while k < n:
            if q:
                if s[k] == q: q = None
            elif s.startswith("/*", k): k = skip_comment(k); continue
            elif s[k] in "\"'": q = s[k]
            elif s[k] == "(": par += 1
            elif s[k] == ")": par -= 1
            elif (s[k] == ";" or s[k] == "}") and par == 0:
                txt = s[st:k]; t = norm(txt)
                if t and ":" in t:
                    prop = t.split(":", 1)[0].strip().lower(); imp = "!important" in t.replace(" ", "")
                    # inizio reale (senza spazi/commenti iniziali)
                    m = re.match(r"(\s|/\*.*?\*/)*", txt, re.S); a = st + m.end()
                    decls.append((prop, imp, a, k + (1 if s[k] == ";" else 0)))
                if s[k] == "}": break
                st = k + 1
            k += 1
        rules.append((ctx, pre, decls)); i = k + 1
    return i
parse_block(0, ())
# raggruppa per (ctx, selettore normalizzato)
last = {}; dead = []
for ri in range(len(rules) - 1, -1, -1):
    ctx, sel, decls = rules[ri]; key = (ctx, re.sub(r"\s*,\s*", ",", sel))
    seen = last.setdefault(key, {})
    for prop, imp, a, b in reversed(decls):
        if prop in seen and (seen[prop] or not imp): dead.append((a, b, sel, prop))
        else:
            if prop in seen: pass
            seen[prop] = seen.get(prop, False) or imp
        # nota: dentro la stessa regola vale lo stesso (l'ultima vince)
print("regole:", len(rules), "dichiarazioni morte:", len(dead))
for a, b, sel, prop in sorted(dead)[:400]:
    ln = s.count("\n", 0, a) + 1
    if "-v" in sys.argv: print(ln, sel[:70], "|", s[a:b].strip()[:90])
if "--scrivi" in sys.argv:
    out = s
    for a, b, sel, prop in sorted(dead, reverse=True):
        out = out[:a] + out[b:]
    # regole rimaste vuote: «sel { }» → via
    out = re.sub(r"(?m)^[^{}\n/]*\{\s*\}[ \t]*\n?", "", out)
    out = re.sub(r"(?<=[}\n]) *[^{}\n/;]+\{\s*\}", "", out)
    open(p, "w", encoding="utf-8").write(out)
    print("scritto")
