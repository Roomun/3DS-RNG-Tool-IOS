#!/usr/bin/env python3
"""Matching Poké Balls per species (v78) from the community sheet "Legal Matching Pokéballs 2.1"
(compiled by reddit.com/user/OracleLink, original design by reddit.com/user/adamlutz):
https://docs.google.com/spreadsheets/d/1bvIx7Q2Lxp7efHRrUh48WkuwirNlKardwSHVz_R8kA0/htmlview

Inputs (downloaded beforehand into SHEET_DIR, read as data only):
  intro.html  htmlview/sheet?headers=true&gid=1553039354  (the "Pokéball Key": each ball name next to its image)
  g1.html ... g7.html  the Gen 1-7 tabs (gid 346001556 271399814 263371746 1422322760 646185180 1662337469 822447246)
Each Pokémon block in a tab: a row with its number and name, then 3 rows with the regular sprite and up to 3 matching
balls in the column to its left, then 3 rows with the shiny sprite and its balls. Balls are images; the key maps them.

Writes `const BALLMATCH = {...}` into index.html: species number (or "19a" for an Alolan form) -> "regular|shiny" ball
codes, one letter per ball (CODES below), up to 3 each, best match first.

usage: python3 -I tools/build_ballmatch.py index.html SHEET_DIR
"""
import json, re, sys
from html.parser import HTMLParser

CODES = {'Poké Ball': 'p', 'Great Ball': 'g', 'Ultra Ball': 'u', 'Master Ball': 'm', 'Premier Ball': 'P', 'Heal Ball': 'h',
         'Net Ball': 'n', 'Nest Ball': 'N', 'Dive Ball': 'd', 'Dusk Ball': 'D', 'Strange Ball': 'S', 'Timer Ball': 't',
         'Quick Ball': 'q', 'Repeat Ball': 'r', 'Luxury Ball': 'x', 'Safari Ball': 's', 'Fast Ball': 'f', 'Friend Ball': 'F',
         'Lure Ball': 'l', 'Level Ball': 'L', 'Heavy Ball': 'H', 'Cherish Ball': 'c', 'Love Ball': 'o', 'Moon Ball': 'M',
         'Dream Ball': 'R', 'Beast Ball': 'b', 'Sport Ball': 'B'}


def imgkey(src):
    return re.sub(r'=s\d+.*$', '', src)


class Table(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows = []; self.cell = None; self.depth = 0

    def handle_starttag(self, t, a):
        a = dict(a)
        if t == 'table': self.depth += 1
        if not self.depth: return
        if t == 'tr': self.rows.append([])
        elif t in ('td', 'th') and self.rows:
            self.cell = {'t': '', 'img': [], 'rs': int(a.get('rowspan', 1)), 'cs': int(a.get('colspan', 1))}; self.rows[-1].append(self.cell)
        elif t == 'img' and self.cell is not None: self.cell['img'].append(imgkey(a.get('src', '')))

    def handle_endtag(self, t):
        if t in ('td', 'th'): self.cell = None
        if t == 'table': self.depth -= 1

    def handle_data(self, d):
        if self.cell is not None: self.cell['t'] += d


def grid(path):
    p = Table(); p.feed(open(path, encoding='utf-8').read())
    G = {}
    for r, row in enumerate(p.rows):
        c = 0
        for cell in row:
            while (r, c) in G: c += 1
            for dr in range(cell['rs']):
                for dc in range(cell['cs']):
                    G[(r + dr, c + dc)] = cell if (dr, dc) == (0, 0) else {'t': '', 'img': []}
            c += cell['cs']
    return G


def main():
    page, D = sys.argv[1], sys.argv[2]
    G = grid(D + '/intro.html')
    key = {}
    for (r, c), cell in G.items():
        t = cell['t'].strip()
        if t in CODES:
            for dc in (1, 2, 3):
                L = G.get((r, c - dc))
                if L and L['img']: key[L['img'][0]] = CODES[t]; break
    assert len(key) == len(CODES), ('ball key incomplete', len(key))
    out, odd, forms, ent = {}, [], 0, {}
    for g in range(1, 8):
        G = grid('%s/g%d.html' % (D, g))
        for (r, c), cell in sorted(G.items()):
            num = cell['t'].strip()
            if not re.fullmatch(r'\d{4}', num): continue
            name = G.get((r, c + 1), {}).get('t', '').strip().rstrip('*').strip()
            if not name: continue
            sp = int(num)
            if sp > 807: continue
            def balls(rows):
                b = []
                for rr in rows:
                    for k in G.get((rr, c), {}).get('img', []):
                        if k in key: b.append(key[k])
                        else: odd.append((num, name, 'unknown image'))
                return ''.join(b)
            reg, shi = balls(range(r + 1, r + 4)), balls(range(r + 4, r + 7))
            if not G.get((r + 1, c + 1), {}).get('img') or not G.get((r + 4, c + 1), {}).get('img'):
                odd.append((num, name, 'no sprite where expected'))
            m = re.fullmatch(r'(.*?)\s*\((.+)\)', name)
            form = m.group(2) if m else ''
            if form: forms += 1
            ent.setdefault(sp, []).append((form, reg + '|' + shi))
    # per species: the plain entry, else the first form listed (its name kept as a label); Alolan forms separately
    lbl = {}
    for sp, es in ent.items():
        plain = [e for e in es if not e[0]]
        if plain: out[str(sp)] = plain[0][1]
        else:
            f = [e for e in es if e[0] not in ('Alola', 'Galar', 'Hisui', 'Paldea')] or es
            out[str(sp)] = f[0][1]; lbl[str(sp)] = f[0][0]
        al = [e for e in es if e[0] == 'Alola']
        if al: out[str(sp) + 'a'] = al[0][1]
    s = open(page, encoding='utf-8').read()
    out['_form'] = lbl  # species shown by one of its forms: that form's name
    line = ('  // matching balls per species (regular|shiny colours), from "Legal Matching Pokéballs 2.1" by reddit.com/user/OracleLink '
            '(tools/build_ballmatch.py); one letter per ball, see BCODE\n  const BALLMATCH = ' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n')
    m = re.search(r'  // matching balls per species.*?\n  const BALLMATCH = \{.*?\n', s, re.S)
    if m: s = s[:m.start()] + line + s[m.end():]
    else:
        a = s.index('  const BALLS = [ // id, name, gen 6, gen 7'); s = s[:a] + line + s[a:]
    open(page, 'w', encoding='utf-8').write(s)
    print('entries', len(out) - 1, '| forms seen', forms, '| shown by a form', len(lbl), '| missing species', [i for i in range(1, 808) if str(i) not in out])
    print('odd blocks', len(odd), odd[:10])


main()
