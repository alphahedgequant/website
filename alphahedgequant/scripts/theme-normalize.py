#!/usr/bin/env python3
"""Map off-palette colours in a stylesheet onto the AHQ theme by role.

theme mode: every colour becomes a site token (var(--ahq-*)), so the page follows dark/light.
paper mode: the paper reading surface stays; ink is normalised to the paper ink tokens and
            saturated accents (blue/purple/crimson/orange) become the paper gold accent.
Green/red stay semantic (gain/loss). Pure black/white low-alpha overlays and shadows are kept.
Usage: theme-normalize.py theme|paper FILE [FILE...]
"""
import colorsys, re, sys

PROPS_BG = ("background", "background-color", "background-image")
DECL = re.compile(r'(?P<prop>[a-zA-Z-]+)\s*:\s*(?P<val>[^;{}]+)')
COLOR = re.compile(r'#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)')

def parse(c):
    if c.startswith('#'):
        h = c[1:]
        if len(h) == 3: h = ''.join(x * 2 for x in h)
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0
    n = [x.strip() for x in c[c.index('(') + 1:-1].split(',')]
    return int(n[0]), int(n[1]), int(n[2]), float(n[3]) if len(n) > 3 else 1.0

def kind(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); h *= 360
    if s < 0.22 or l < 0.07 or l > 0.95: return 'neutral', l, s
    if 25 <= h <= 55: return ('gold', l, s) if (s > 0.25 and 0.25 < l < 0.82) else ('neutral', l, s)
    if 75 <= h <= 170 and s > 0.3: return 'green', l, s
    if (h < 15 or h >= 352) and s > 0.35: return 'red', l, s
    if 170 < h <= 260 and s < 0.5 and (l < 0.25 or l > 0.8): return 'neutral', l, s  # navy/slate tints
    return ('accent', l, s) if s > 0.35 else ('neutral', l, s)

def alpha(var, a):
    return var if a >= 0.995 else f"color-mix(in srgb,{var} {round(a * 100, 1):g}%,transparent)"

def role_of(prop):
    p = prop.lower()
    if p in PROPS_BG or p.startswith('background'): return 'bg'
    if 'shadow' in p: return 'shadow'
    if p.startswith('border') or p.startswith('outline') or p.startswith('column-rule'): return 'border'
    if p in ('fill',): return 'fill'
    if p in ('stroke',): return 'stroke'
    if p.startswith('--'):
        if re.search(r'(bg|night|ink|paper|panel|surface|card|base|shell|field|wash|fill|back)', p) and not re.search(r'(text|muted|fg|ink-?muted|paper-ink|paper-muted)', p): return 'bg'
        if re.search(r'(line|border|rule|grid)', p): return 'border'
        return 'text'
    return 'text'

def map_theme(c, role, on_accent):
    r, g, b, a = parse(c)
    if (r, g, b) in ((0, 0, 0), (255, 255, 255)) and a < 0.6: return c        # overlays
    if role == 'shadow' and max(r, g, b) < 60: return c
    k, l, s = kind(r, g, b)
    if k == 'green': return alpha('var(--ahq-gain,#2dd482)', a)
    if k == 'red': return alpha('var(--ahq-loss,#f0564f)', a)
    if k in ('gold', 'accent'):
        return alpha('var(--ahq-gold)', a)
    # neutral by role
    if role == 'bg' and PAPER_KEEP and l >= 0.9 and r >= g >= b: return c
    if role == 'bg':
        if l <= 0.1: return alpha('var(--ahq-ink)', a)
        if l <= 0.3: return alpha('var(--ahq-surface)', a)
        if l >= 0.9: return alpha('var(--ahq-surface)', a)
        if l >= 0.75: return alpha('var(--ahq-raised)', a)
        return alpha('var(--ahq-raised)', a)
    if role == 'border':
        return 'var(--ahq-line)' if a >= 0.995 else alpha('var(--ahq-muted)', min(a, 0.35))
    if role in ('text', 'fill', 'stroke', 'var', 'shadow'):
        if on_accent and (l < 0.2 or l > 0.85): return 'var(--ahq-ink)'
        if 0.4 <= l <= 0.72: return alpha('var(--ahq-muted)', a)
        return alpha('var(--ahq-body)', a)
    return c

PAPER_KEEP = False
import os
SKIP_VARS = os.environ.get("SKIP_VARS", "1") == "1"
PAPER_INK, PAPER_MUTED, PAPER_ACCENT = '#263449', '#52627b', '#88632d'
def map_paper(c, role, on_accent):
    r, g, b, a = parse(c)
    k, l, s = kind(r, g, b)
    hx = lambda h: h if a >= 0.995 else f"rgba({int(h[1:3],16)},{int(h[3:5],16)},{int(h[5:7],16)},{a:g})"
    if k == 'accent':
        if role == 'bg' and l < 0.45: return hx(PAPER_INK)               # e.g. selected button fills
        return hx(PAPER_ACCENT)
    hue = colorsys.rgb_to_hls(r/255, g/255, b/255)[0] * 360
    if k == 'neutral' and 300 <= hue < 352 and s > 0.2 and 0.2 < l < 0.7: return hx(PAPER_ACCENT)   # muted crimson notes
    if k == 'neutral' and 170 < hue <= 260 and l >= 0.55 and l < 0.97:
        if role == 'border': return hx('#d7cbb8')
        if role == 'bg': return hx('#f3ede1')
        if role in ('text', 'fill', 'stroke'): return hx(PAPER_MUTED)
    if k == 'neutral' and role in ('text', 'fill', 'stroke', 'var') and 170 < hue <= 260:
        if l < 0.33: return hx(PAPER_INK)
        if l < 0.55: return hx(PAPER_MUTED)
    return c

def transform(css, mode, paper_sel=None):
    out, i = [], 0
    # walk rule blocks so we know whether a rule paints an accent background
    for m in re.finditer(r'([^{}]*)\{([^{}]*)\}', css):
        out.append(css[i:m.start()])
        sel, body = m.group(1), m.group(2)
        on_accent = False
        for d in DECL.finditer(body):
            if role_of(d.group('prop')) == 'bg' and not d.group('prop').startswith('--'):
                for c in COLOR.findall(d.group('val')):
                    r, g, b, a = parse(c)
                    if a > 0.6 and kind(r, g, b)[0] in ('gold', 'accent'): on_accent = True
        def fix_decl(d):
            prop, val = d.group('prop'), d.group('val')
            if prop.startswith('--') and SKIP_VARS: return d.group(0)
            role = role_of(prop)
            fn = map_paper if (mode == 'paper' or (paper_sel and re.search(paper_sel, sel))) else map_theme
            return f"{prop}:{COLOR.sub(lambda c: fn(c.group(0), role, on_accent), val)}"
        out.append(sel + '{' + DECL.sub(fix_decl, body) + '}')
        i = m.end()
    out.append(css[i:])
    return ''.join(out)

if __name__ == '__main__':
    mode, files = sys.argv[1], sys.argv[2:]
    paper_sel = None
    if files and files[0].startswith('--paper-sel='):
        paper_sel, files = files[0].split('=', 1)[1], files[1:]
    for f in files:
        s = open(f).read()
        t = transform(s, mode, paper_sel)
        if t != s:
            open(f, 'w').write(t)
            print(f"{f}: {len(COLOR.findall(s))} colours before, {len(COLOR.findall(t))} literal after")
