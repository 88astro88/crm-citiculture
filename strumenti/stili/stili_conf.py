import json, sys
a = json.load(open(sys.argv[1]))["R"]; b = json.load(open(sys.argv[2]))["R"]; n = 0
for s in a:
    if s not in b: print("manca stato", s); continue
    ka, kb = set(a[s]), set(b[s])
    if ka != kb: print(s, "elementi diversi:", len(ka ^ kb), list(ka ^ kb)[:3])
    for k in ka & kb:
        if a[s][k] != b[s][k]:
            n += 1
            if n <= 25: print(s, k[-110:])
print("differenze:", n)
