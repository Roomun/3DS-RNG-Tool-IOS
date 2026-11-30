#!/usr/bin/env python3
"""Embed the ball icons of the catch rate calculator (v77) as `const BALLSPR = {...}` in index.html.

Icons: PokeAPI/sprites, sprites/items/<id>-ball.png (30x30 bag icons), downloaded beforehand into ICON_DIR as <id>.png
(poke great ultra quick timer dusk net dive repeat nest level lure moon love heavy fast beast master). Each is cropped to
the 20x20 box the balls sit in (x/y 5..24) and stored as base64 PNG; the page shows them at 2x, pixelated.

usage: python3 -I tools/build_balls.py index.html ICON_DIR
"""
import base64, io, json, re, sys
from PIL import Image

IDS = 'poke premier luxury heal friend great ultra quick timer dusk net dive repeat nest level lure moon love heavy fast beast master'.split()


def main():
    page, icons = sys.argv[1], sys.argv[2]
    out = {}
    for i in IDS:
        im = Image.open('%s/%s.png' % (icons, i)).convert('RGBA')
        assert im.size == (30, 30), (i, im.size)
        b = io.BytesIO()
        im.crop((5, 5, 25, 25)).save(b, 'PNG', optimize=True)
        out[i] = base64.b64encode(b.getvalue()).decode()
    s = open(page, encoding='utf-8').read()
    line = '  const BALLSPR = ' + json.dumps(out, separators=(',', ':')) + '; // ball icons, tools/build_balls.py (PokeAPI/sprites items)\n'
    m = re.search(r'  const BALLSPR = \{.*?\n', s)
    if m:
        s = s[:m.start()] + line + s[m.end():]
    else:
        a = s.index('  const BALLS = [ // id, name, gen 6, gen 7')
        s = s[:a] + line + s[a:]
    open(page, 'w', encoding='utf-8').write(s)
    print('ball icons:', len(out), sum(len(v) for v in out.values()), 'bytes of base64')


main()
