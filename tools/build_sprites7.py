#!/usr/bin/env python3
"""Add Gen 7 box icons to PS6 in index.html for species that have no sprite yet (v71).

Icons: PokeAPI/sprites, sprites/pokemon/versions/generation-vii/icons/<n>.png (40x30), downloaded
beforehand into ICON_DIR (one file per species). Each is cropped to x 3..37 (35x30), like the PS6
sprites added in v51, and stored as base64 PNG under its species number.

usage: python3 -I tools/build_sprites7.py index.html ICON_DIR 15 18 57 ...
       python3 -I tools/build_sprites7.py index.html ICON_DIR --check 316   (compare with an existing PS6 sprite)
"""
import base64, io, json, re, sys
from PIL import Image


def crop(path):
    im = Image.open(path).convert('RGBA')
    assert im.size == (40, 30), (path, im.size)
    return im.crop((3, 0, 38, 30))


def png64(im):
    b = io.BytesIO()
    im.save(b, 'PNG', optimize=True)
    return base64.b64encode(b.getvalue()).decode()


def main():
    page, icons, args = sys.argv[1], sys.argv[2], sys.argv[3:]
    s = open(page, encoding='utf-8').read()
    m = re.search(r'const PS6 = (\{.*?\});\n', s, re.S)
    ps6 = json.loads(m.group(1))
    if args and args[0] == '--check':
        for n in args[1:]:
            old = Image.open(io.BytesIO(base64.b64decode(ps6[n]))).convert('RGBA')
            new = crop('%s/%s.png' % (icons, n))
            print(n, 'same pixels' if old.tobytes() == new.tobytes() else 'DIFFERENT', old.size, new.size)
        return
    added = []
    for n in args:
        if n in ps6:
            continue
        ps6[n] = png64(crop('%s/%s.png' % (icons, n)))
        added.append(n)
    s = s[:m.start(1)] + json.dumps(ps6, separators=(',', ':')) + s[m.end(1):]
    open(page, 'w', encoding='utf-8').write(s)
    print('added', len(added), ' '.join(added))


main()
