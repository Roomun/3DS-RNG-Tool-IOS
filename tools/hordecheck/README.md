# Horde list check against PKHeX

Compares the app's horde table (HORDE6 + hordeSpecies, all 4 games, every position) with the horde
areas in PKHeX's encounter data (github.com/kwsch/PKHeX, extracted from the games). v51: 0 differences.

    git clone --depth 1 --filter=blob:none --sparse https://github.com/kwsch/PKHeX /tmp/pkhex
    (cd /tmp/pkhex && git sparse-checkout set PKHeX.Core/Resources/legality/wild/Gen6)
    python3 -I tools/hordecheck/pk_hordes.py /tmp/pkhex/PKHeX.Core/Resources/legality/wild/Gen6 /tmp/pk_hordes.json
    node tools/hordecheck/compare.js /tmp/pk_hordes.json

Only the comparison is kept here; no PKHeX data is copied into the app.

## Against Serebii (v65)

    mkdir -p /tmp/sb && cd /tmp/sb
    curl -sS -A "Mozilla/5.0" -o omegarubyalphasapphire_hordes.shtml https://www.serebii.net/omegarubyalphasapphire/hordes.shtml
    curl -sS -A "Mozilla/5.0" -o xy_hordes.shtml https://www.serebii.net/xy/hordes.shtml
    cd - && python3 -I tools/hordecheck/serebii_parse.py /tmp/sb /tmp/serebii.json
    node tools/hordecheck/compare_serebii.js /tmp/serebii.json        # species per location and version
    node tools/hordecheck/compare_serebii_mixed.js /tmp/serebii.json  # mixed hordes, species per sub-area

Serebii lists species per location (not horde types, rates or positions). v65 result: it showed the X/Y Victory Road
Graveler table (rooms 2-3) the app lacked; PKHeX had it too, so it was added along with a missing OR/AS Meteor Falls table.
Remaining differences are Serebii vs the games' data, kept as the game data has them: Route 19 Skorupi (not a horde in the
data), Terminus Cave Aron/Larvitar and Route 10 Houndour/Electrike (Serebii doesn't split X/Y), AS Fiery Path Grimer (Serebii:
Koffing), AS Route 114 Lotad ×4 + Swablu (Serebii: Lotad ×5).
