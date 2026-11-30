# PKHeX Gen 7 wild encounter data (PKHeX.Core/Resources/legality/wild/Gen7/encounter_{sn,mn,us,um}.pkl, BinLinker:
# 2-byte id, u16 count, u32 offsets; each area: u16 location, u8 type (0 standard, 1 SOS), u8 pad, then 4-byte slots
# u16 species|form<<11, u8 min level, u8 max level) -> JSON {ver: [[loc, type, [[species, form, min, max], ...]], ...]}
import json, struct, sys
W, out = sys.argv[1], {}
for g in ['sn', 'mn', 'us', 'um']:
    d = open(f'{W}/encounter_{g}.pkl', 'rb').read()
    n = struct.unpack_from('<H', d, 2)[0]
    offs = struct.unpack_from('<%dI' % (n + 1), d, 4)
    areas = []
    for i in range(n):
        a = d[offs[i]:offs[i + 1]]
        loc, typ = struct.unpack_from('<H', a, 0)[0], a[2]
        sl = [struct.unpack_from('<H', a, 4 + 4 * k)[0] for k in range((len(a) - 4) // 4)]
        areas.append([loc, typ, [[s & 0x3FF, s >> 11, a[6 + 4 * k], a[7 + 4 * k]] for k, s in enumerate(sl) if s & 0x3FF]])
    out[g] = areas
    print(g, n, 'areas', sum(len(x[2]) for x in areas), 'slots')
json.dump(out, open(sys.argv[2], 'w'))
