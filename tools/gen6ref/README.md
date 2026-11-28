# Gen 6 check against the original tool's C# engine

Compiles the original 3DS RNG Tool's engine (RNG, Core, Gen6, Pokemon folders; MIT) into a console program, with stubs for
its UI-side string tables and resources (`Stubs.cs`), and compares it with the page's Gen 6 generators frame by frame.

    git clone --depth 1 https://github.com/wwwwwwzx/3DSRNGTool /tmp/orig
    sudo apt-get install -y dotnet-sdk-8.0
    (cd tools/gen6ref && dotnet build -p:OrigSrc=/tmp/orig/3DSRNGTool)
    node tools/gen6ref/compare.js

`Program.cs` reads one case as JSON on stdin (`egg6`, `horde6`, `stat6`, `dex6`, `wild6`, or `dump6` for all stationary
templates) and sets the generator up the way MainForm.getsetting / Search6_* do. compare.js runs random seeds, frame ranges and
settings through both: eggs (items, abilities, gender ratios, Shiny Charm/Masuda, accept/reject), every horde table of X/Y/OR/AS
(Synchronize, Hidden Ability slot), all 246 stationary/gift entries, DexNav (potential, HA, Unown, forced shiny) and Gen 6 wild
(normal, Rock Smash, fishing chains, Poké Radar chains, Friend Safari, cave shadow, trap).

v69 result: 852 cases, 108,756 Pokémon, 0 differences, after fixing 14 stationary entries whose data the page had extracted
incompletely (fixed IVs of in-game trades, Beldum and Lapras/Lucario; Lapras/Lucario being gifts with delays 18/20, Lucario's
shiny lock and gender; Cosplay Pikachu's 3 perfect IVs) and the rule that gifts the original can't Synchronize ignore the Sync nature.

v71: Gen 7 wild too (`wild7`: the original Wild7 + Search7_Normal with NPC model status). compare.js sets the page up for each
honey area (day and night, all four games), Island Scan / Ultra Beasts through honey, and every ambush spot with each trigger
(Default / Make a step / Close the menu), takes the page's own settings via `missCap`, and runs them through both. Result:
340 cases, 20,740 Pokémon (142 of them Minior with their colour), 0 differences. `ONLY=6` or `ONLY=7` runs one generation.
Fishing, SOS and Crabrawler are not in this harness (they were checked against tools/ref7.js earlier).
