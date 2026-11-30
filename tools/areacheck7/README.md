# Gen 7 encounter areas against PKHeX (v81)

Compares every Gen 7 table the app shows (grass/honey day and night, fishing incl. bubbling spots, ambush spots,
Crabrawler, SOS allies for every caller and weather) with PKHeX's encounter data, which is extracted from the games.

    git clone --depth 1 --filter=blob:none --sparse https://github.com/kwsch/PKHeX /tmp/pkhex
    (cd /tmp/pkhex && git sparse-checkout set PKHeX.Core/Resources/legality/wild/Gen7)
    python3 -I tools/areacheck7/pk7.py /tmp/pkhex/PKHeX.Core/Resources/legality/wild/Gen7 /tmp/pk7.json
    node tools/areacheck7/compare.js /tmp/pk7.json        # N=400 for every line

PKHeX keeps one list per location (species, form, level range; standard and SOS), without slot order or rates, so this
checks species, forms and levels, not which slot a species is in. Only the comparison is kept here; no PKHeX data is
copied into the app.

## Fixed in v81 (the app's tables come from the original tool, which had these too)

- Drampa on Mount Lanakila: the original swaps Drampa → Absol in Moon unless the area is flagged "reverse"; the
  Lanakila tables aren't, so Sun / Ultra Sun showed Drampa and Moon / Ultra Moon Absol twice. PKHeX: Drampa is Moon /
  Ultra Moon only. The swap now applies in Sun / Ultra Sun (`areaTable`).
- Forms (`FORM7`, `FORM7F`): Oricorio Pom-Pom (Melemele Meadow), Pa'u (Route 6), Sensu (Poni Meadow); Gastrodon East
  Sea (Poni Wilds, Ancient Poni Path, Poni Breaker Coast, Exeggutor Island); Flabébé Yellow (Melemele Meadow, US/UM); Floette
  Blue (Poni Meadow, US/UM); Blue-Striped Basculin when fishing in Ultra Moon. Pom-Pom Oricorio is Electric, so a
  Static lead now pulls it like the game does. Names (`FORMN7`), types and icons added.
- Whole-area level ranges one level low in US/UM (`LVFIX7`): Hano Beach 22-25, Malie Garden 25-28, Melemele Meadow
  in Ultra Moon 10-12.

The engine check (tools/gen6ref) still matches the original with these tables (it runs the original on the page's
own species list).

## Remaining differences (not changed)

- Location numbers: a few areas use the original tool's zone number where PKHeX uses the met location (Trainers'
  School vs Route 1, Shopping District vs Hau'oli City, Ten Carat Hill rooms, Malie City vs Malie Garden, Route 15
  areas...). Same species; only the internal number differs.
- Level ranges that differ per slot (US/UM Route 2 area 1, Golbat on Mount Lanakila in Sun): the app has one range
  per area.
- US/UM Poni Meadow slots 6-7 are Ledian/Ariados in the original data; PKHeX has no Ledian/Ariados there, but without
  slot order it can't say what those slots are.
- Not in the original tool at all: Poké Pelago / Island Scan location 30016, SOS while surfing or fishing, a
  Crabrawler spot at location 44, the low-level Pikipek entries PKHeX lists at several locations.
