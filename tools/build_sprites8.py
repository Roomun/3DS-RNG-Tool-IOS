#!/usr/bin/env python3
"""Pokémon icons from PokéSprite's Gen 8 set (v93, owner: "use the ones from
https://msikma.github.io/pokesprite/overview/dex-gen8.html").

That overview page is generated from the msikma/pokesprite repository, so the icons come from the repository itself:
  https://raw.githubusercontent.com/msikma/pokesprite/master/pokemon-gen8/{regular,shiny}/<slug>.png   (68x56)
  https://raw.githubusercontent.com/msikma/pokesprite/master/data/pokemon.json                      (slugs, forms)
Icons © Nintendo / Creatures Inc. / GAME FREAK inc.; PokéSprite by Michiel Sikma (msikma).

Every key the app already has an icon for (the PS keys = Gen 7 searches, the PS6 keys = Gen 6 searches and fallbacks) gets
the Gen 8 icon, regular and shiny, cropped to the drawing (the page draws it at up to 2x, bottom-centred in its slot, see
fitSpr) and recompressed losslessly (exact palette PNG + zopfli). Keys: species number, species | form << 11, m0-m6 =
Minior cores (MINI order). Writes `const SP8`, `SP8S` and the key lists `SPK7` / `SPK6` into index.html.

usage: python3 -I tools/build_sprites8.py index.html pokemon.json ICON_DIR [ZOPFLI_SITE_PACKAGES]
       (ICON_DIR has regular/ and shiny/; --urls prints the files to download)
"""
import base64, io, json, re, sys

FORM = {1: {19: 'alola', 20: 'alola', 27: 'alola', 37: 'alola', 50: 'alola', 51: 'alola', 52: 'alola', 74: 'alola', 75: 'alola',
            88: 'alola', 103: 'alola', 423: 'east', 550: 'blue-striped', 669: 'yellow', 741: 'pom-pom', 745: 'midnight'},
        2: {741: 'pau', 745: 'dusk'}, 3: {670: 'blue', 741: 'sensu'}}
MINI = ['red', 'orange', 'yellow', 'green', 'blue', 'indigo', 'violet']


def keys_of(s, name, old):
    m = re.search(r"const %s = '([^']*)';" % name, s)
    if m: return m.group(1).split()
    return list(json.loads(re.search(r'\bconst %s = (\{.*?\});' % old, s).group(1)))  # first run: the old tables' keys


def slug(k, dex):
    if k.startswith('m'): return 'minior-' + MINI[int(k[1:])]
    c = int(k); sp, f = c & 2047, c >> 11
    base = dex['%03d' % sp]['slug']['eng']
    if not f: return base
    fn = FORM[f][sp]
    assert fn in dex['%03d' % sp]['gen-8']['forms'], (k, fn)
    return base + '-' + fn


def exact_p(im):
    """RGBA -> palette image with the same pixels (index 0 = transparent), or None"""
    px = list(im.get_flattened_data()) if hasattr(im, 'get_flattened_data') else list(im.getdata())
    if not {p[3] for p in px} <= {0, 255}: return None
    cols = sorted({p[:3] for p in px if p[3] == 255})
    if len(cols) > 255: return None
    idx = {c: i + 1 for i, c in enumerate(cols)}
    from PIL import Image
    p = Image.new('P', im.size); p.putdata([idx[q[:3]] if q[3] == 255 else 0 for q in px])
    pal = [0, 0, 0] + [v for c in cols for v in c]; p.putpalette(pal + [0] * (768 - len(pal)))
    return p


def encode(im, zp):
    from PIL import Image
    best = None
    for cand in (im, exact_p(im)):
        if cand is None: continue
        b = io.BytesIO(); cand.save(b, 'PNG', optimize=True, **({'transparency': 0} if cand.mode == 'P' else {}))
        v = b.getvalue()
        if zp: v = zp.optimize(v)
        back = Image.open(io.BytesIO(v)).convert('RGBA')
        same = all(a == c or (a[3] == 0 and c[3] == 0) for a, c in zip(back.getdata(), im.getdata()))
        assert same and back.size == im.size, 'not lossless'
        if best is None or len(v) < len(best): best = v
    return best


def main():
    page, pj = sys.argv[1], sys.argv[2]
    s = open(page, encoding='utf-8').read(); dex = json.load(open(pj, encoding='utf-8'))
    k7, k6 = keys_of(s, 'SPK7', 'PS'), keys_of(s, 'SPK6', 'PS6')
    allk = list(dict.fromkeys(k7 + k6))
    if sys.argv[3] == '--urls':
        for k in allk:
            for t in ('regular', 'shiny'): print('https://raw.githubusercontent.com/msikma/pokesprite/master/pokemon-gen8/%s/%s.png' % (t, slug(k, dex)))
        return
    icons = sys.argv[3]
    zp = None
    if len(sys.argv) > 4:
        sys.path.insert(0, sys.argv[4]); import zopfli.png as zp
    from PIL import Image
    T = {'regular': {}, 'shiny': {}}
    for k in allk:
        for t in T:
            im = Image.open('%s/%s/%s.png' % (icons, t, slug(k, dex))).convert('RGBA')
            assert im.size == (68, 56), (k, im.size)
            T[t][k] = base64.b64encode(encode(im.crop(im.getbbox()), zp)).decode()
    js = lambda d: json.dumps(d, separators=(',', ':'))
    block = ('// v93 Pokémon icons: PokéSprite’s Gen 8 set (github.com/msikma/pokesprite, pokemon-gen8 regular + shiny; icons © Nintendo /\n'
             '// Creatures / GAME FREAK), cropped to the drawing, drawn at up to 2x by fitSpr (tools/build_sprites8.py). Keys: species,\n'
             '// species | form << 11, m0-m6 = Minior cores. SPK7 = keys of the Gen 7 searches (PS), SPK6 = Gen 6 searches and fallbacks (PS6).\n'
             'const SP8 = ' + js(T['regular']) + ';\nconst SP8S = ' + js(T['shiny']) + ';\n'
             "const SPK7 = '" + ' '.join(k7) + "';\nconst SPK6 = '" + ' '.join(k6) + "';\n"
             "const spPick = (ks, T) => { const o = {}; ks.split(' ').forEach(k => { if (T[k]) o[k] = T[k]; }); return o; };\n"
             'const PSW = 33, PSH = 30;\nconst PS = spPick(SPK7, SP8), PSS = spPick(SPK7, SP8S);\n'
             'const S6W = 35, S6H = 30;\n')
    m = re.search(r'// v93 Pokémon icons:.*?\nconst S6W = 35, S6H = 30;\n', s, re.S)
    if m: s = s[:m.start()] + block + s[m.end():]
    else:
        a = s.index('const PSW = 33, PSH = 30;\n'); b = s.index('const S6W = 35, S6H = 30;\n') + len('const S6W = 35, S6H = 30;\n')
        assert b - a < 300000, 'unexpected layout'
        s = s[:a] + block + s[b:]
    s = re.sub(r'const PS6 = \{.*?\};\nconst PSS6 = \{.*?\};\n', 'const PS6 = spPick(SPK6, SP8), PSS6 = spPick(SPK6, SP8S);\n', s, count=1, flags=re.S)
    assert 'const PS6 = spPick(SPK6, SP8), PSS6 = spPick(SPK6, SP8S);' in s
    open(page, 'w', encoding='utf-8').write(s)
    print('icons', len(allk), '(Gen 7 keys', len(k7), ', Gen 6 keys', len(k6), ') base64 KB regular', sum(map(len, T['regular'].values())) // 1024,
          'shiny', sum(map(len, T['shiny'].values())) // 1024)


main()
