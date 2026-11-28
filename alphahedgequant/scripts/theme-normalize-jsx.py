#!/usr/bin/env python3
"""Apply theme-normalize's role mapping to inline colours in JSX (style objects / SVG attrs)."""
import importlib.util, re, sys, os
spec = importlib.util.spec_from_file_location("tn", os.path.join(os.path.dirname(__file__), "theme-normalize.py"))
tn = importlib.util.module_from_spec(spec); spec.loader.exec_module(tn)
COLOR = re.compile(r'#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)')
def role(before):
    b = before[-60:].lower()
    hits = [(b.rfind(k), r) for k, r in [("background", "bg"), ("border", "border"), ("solid", "border"), ("outline", "border"), ("fill", "fill"), ("stroke", "stroke"), ("color", "text"), ("shadow", "shadow")]]
    hits = [h for h in hits if h[0] >= 0]
    return max(hits)[1] if hits else "text"
for f in sys.argv[1:]:
    s = open(f).read()
    out, i, n = [], 0, 0
    for m in COLOR.finditer(s):
        out.append(s[i:m.start()])
        rep = tn.map_theme(m.group(0), role(s[:m.start()]), False)
        out.append(rep); n += rep != m.group(0); i = m.end()
    out.append(s[i:])
    open(f, "w").write("".join(out)); print(f, n, "colours mapped")
