# Parse Serebii horde pages (untrusted HTML, read as data) -> JSON: {game: {mixed: [[loc, v1main, v1odd, v2main, v2odd]], species: [[num, versionTag|null, [locations]]]}}
import re, sys, json
out = {}
for game, f in (('oras', 'omegarubyalphasapphire_hordes.shtml'), ('xy', 'xy_hordes.shtml')):
    s = open(sys.argv[1] + '/' + f, encoding='latin-1').read()
    s = re.sub(r'\s+', ' ', s)
    mixed = []
    m = re.search(r'<table class="dextable"[^>]*>.*?</table>', s)
    if m:
        for row in re.findall(r'<tr>(.*?)</tr>', m.group(0)):
            loc = re.search(r'class="fooinfo">(.*?)</td>', row)
            nums = re.findall(r'/pokedex-xy/icon/(\d+)\.png', row)
            if loc and len(nums) == 4:
                mixed.append([re.sub(r'<[^>]+>', '', loc.group(1)).strip()] + [int(x) for x in nums])
    species = []
    parts = re.split(r'<td class="cen"> #(\d+) </td>', s)
    for k in range(1, len(parts), 2):
        num, rest = int(parts[k]), parts[k + 1]
        rest = rest.split('</tr> <tr>')[0] if '/pokearth/' in rest.split('</tr> <tr>')[0] else rest[:6000]
        tag = re.search(r'<i>(OmegaRuby|AlphaSapphire|X|Y|Omega Ruby|Alpha Sapphire)</i>', rest)
        cells = re.findall(r'<td class="cen">(.*?)</td>', rest)
        locs = []
        for c in cells:
            if '/pokearth/' in c:
                locs = [re.sub(r'<[^>]+>', '', x).strip() for x in re.findall(r'<a href="/pokearth/[^"]*">(.*?)</a>', c)]
        species.append([num, tag.group(1).replace(' ', '') if tag else None, locs])
    out[game] = {'mixed': mixed, 'species': species}
json.dump(out, open(sys.argv[2], 'w'), indent=0)
for g in out: print(g, len(out[g]['mixed']), 'mixed rows,', len(out[g]['species']), 'species rows; locations:', sorted({l for r in out[g]['species'] for l in r[2]}))
