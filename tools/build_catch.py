# Builds the CATCH table for the catch-rate calculator from the original tool's personal tables (MIT):
# reference/personal_ao (Gen 6, OR/AS, 0x50 per entry) and reference/personal_uu (Gen 7, US/UM, 0x54 per entry),
# names from reference/text_Species_en.txt, weights (hectograms) from PokeAPI's pokemon.csv (reference/pokeapi_pokemon.csv).
# Per species 1-807: catch rate OR/AS (0 if not in Gen 6), catch rate US/UM, base HP and Speed (Gen 7), types (Gen 7 type ids), weight.
# X/Y and Sun/Moon catch rates that differ (Dragonfly Cave, Gen VI/VII capture mechanics) are applied in the page (CATCH_OLD).
# Usage: python3 tools/build_catch.py > /tmp/catch.js
import base64, csv, json, struct
ao = open('reference/personal_ao', 'rb').read(); uu = open('reference/personal_uu', 'rb').read()
names = open('reference/text_Species_en.txt', encoding='utf-8-sig').read().split('\n')
wt = {int(r['id']): int(r['weight']) for r in csv.DictReader(open('reference/pokeapi_pokemon.csv')) if int(r['id']) <= 807}
cr6, cr7, hp6, sp6, hp7, sp7, ty, w = (bytearray() for _ in range(8))
for s in range(1, 808):
    u = uu[s * 0x54:(s + 1) * 0x54]
    a = ao[s * 0x50:(s + 1) * 0x50] if s <= 721 else bytes(0x50)
    cr6.append(a[8]); cr7.append(u[8]); hp6.append(a[0]); sp6.append(a[3]); hp7.append(u[0]); sp7.append(u[3]); ty += bytes([u[6], u[7]])
    w += struct.pack('<H', wt[s])
b = lambda x: base64.b64encode(bytes(x)).decode()
print('const CATCH = ' + json.dumps({'n7': names[722:808], 'cr6': b(cr6), 'cr7': b(cr7), 'hp6': b(hp6), 'sp6': b(sp6), 'hp7': b(hp7), 'sp7': b(sp7), 'ty': b(ty), 'wt': b(w)}, separators=(',', ':'), ensure_ascii=False) + ';')
