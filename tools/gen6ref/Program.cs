// Runs the original tool's Gen 6 generators (and Gen 7 wild: honey, UB/QR, ambush with trigger) on one test case (JSON on stdin) and prints every frame's result as JSON,
// for tools/gen6ref/compare.js. Setup mirrors MainForm.getsetting / Search6_* (RNGPool buffer, delay, igenerator).
using System;
using System.Linq;
using System.Text.Json;
using System.Collections.Generic;
using Pk3DSRNGTool;
using Pk3DSRNGTool.Core;
using Pk3DSRNGTool.RNG;
using PKHeX.Core;

public static class P
{
    static int I(JsonElement e, string k, int d = 0) => e.TryGetProperty(k, out var v) ? v.GetInt32() : d;
    static bool B(JsonElement e, string k) => e.TryGetProperty(k, out var v) && v.GetBoolean();
    static int[] A(JsonElement e, string k) => e.GetProperty(k).EnumerateArray().Select(x => x.GetInt32()).ToArray();
    static object Row(int frame, RNGResult r) => new { frame, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny, sync = r.Synchronize };

    public static void Main()
    {
        var c = JsonDocument.Parse(Console.In.ReadToEnd()).RootElement;
        string kind = c.GetProperty("kind").GetString();
        if (kind == "dump6") // every Gen 6 stationary template as the original builds it, per version
        {
            var all = new List<object>();
            foreach (var (ver, gv, lists) in new[] { ("X", GameVersion.X, PKM6.Species_XY), ("Y", GameVersion.Y, PKM6.Species_XY), ("OR", GameVersion.OR, PKM6.Species_ORAS), ("AS", GameVersion.AS, PKM6.Species_ORAS) })
                foreach (var l in lists) foreach (var pm in l.List.OfType<PKM6>())
                {
                    if (pm.Conceptual || pm.Bank || !pm.Version.Contains(gv)) continue;
                    all.Add(new { ver, cat = l.Text, species = (int)pm.Species, forme = (int)pm.Forme, level = (int)pm.Level, ability = (int)pm.Ability, nature = (int)pm.Nature, ivs = pm.IVs, iv3 = pm.IV3 && !pm.Egg,
                        gift = pm.Gift, egg = pm.Egg, delay = (int)pm.Delay, locked = pm.ShinyLocked, alwaysSync = pm.AlwaysSync, syncable = pm.Syncable, ot = pm.OTTSV, ratio = (int)pm.GenderRatio, unstable = pm.Unstable });
                }
            Console.WriteLine(JsonSerializer.Serialize(all)); return;
        }
        if (kind == "dump7") // every Gen 7 stationary template as the original builds it, per version
        {
            var all = new List<object>();
            foreach (var (ver, gv, lists) in new[] { ("SN", GameVersion.SN, PKM7.Species_SM), ("MN", GameVersion.MN, PKM7.Species_SM), ("US", GameVersion.US, PKM7.Species_USUM), ("UM", GameVersion.UM, PKM7.Species_USUM) })
                foreach (var l in lists) foreach (var pm in l.List.OfType<PKM7>())
                {
                    if (pm.Conceptual || !pm.Version.Contains(gv)) continue;
                    all.Add(new { ver, cat = l.Text, species = (int)pm.Species, forme = (int)pm.Forme, level = (int)pm.Level, ability = (int)pm.Ability, nature = (int)pm.Nature, ivs = pm.IVs, iv3 = pm.IV3 || pm.iv3,
                        gift = pm.Gift, egg = pm.Egg, delay = (int)pm.Delay, dtype = (int)pm.DelayType, npc = (int)pm.NPC, rain = pm.Raining, pelago = pm.IsPelago, locked = pm.ShinyLocked, alwaysSync = pm.AlwaysSync,
                        syncable = pm.Syncable, ot = pm.OTTSV, ratio = (int)pm.GenderRatio, unstable = pm.Unstable, uw = pm.UltraWormhole, totem = pm.Totem });
                }
            Console.WriteLine(JsonSerializer.Serialize(all)); return;
        }
        uint seed = (uint)c.GetProperty("seed").GetInt64();
        int min = I(c, "min"), max = I(c, "max"), delay = I(c, "delay");
        var rng = new MersenneTwister(seed);
        for (int i = 0; i < min; i++) rng.Next();
        RNGPool.Clear();
        RNGPool.Considerdelay = !c.TryGetProperty("cd", out var cdv) || cdv.GetBoolean();
        RNGPool.DelayTime = delay;
        var outp = new List<object>(); object tmpl = null;
        if (kind == "egg6")
        {
            var e = new Egg6
            {
                FemaleIVs = A(c, "fIV"), MaleIVs = A(c, "mIV"), MaleItem = (byte)I(c, "mi"), FemaleItem = (byte)I(c, "fi"),
                ShinyCharm = B(c, "charm"), TSV = (ushort)I(c, "tsv"), TRV = (byte)I(c, "trv"), Gender = FuncUtil.getGenderRatio(I(c, "ratio")),
                IsMainRNGEgg = !B(c, "charm") && !B(c, "mm") && B(c, "accept"), InheritAbility = (byte)I(c, "inhAb"), MMethod = B(c, "mm"), NidoType = B(c, "nido"),
                ConsiderOtherTSV = false, OtherTSVs = new int[0]
            };
            e.MarkItem();
            RNGPool.igenerator = e;
            RNGPool.CreateBuffer(rng, 4 + (RNGPool.Considerdelay ? delay : 0));
            for (int i = min; i <= max; i++, RNGPool.AddNext(rng))
            {
                var r = (ResultE6)RNGPool.Generate6();
                outp.Add(new { frame = i, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny });
            }
        }
        else if (kind == "horde6")
        {
            var sp = A(c, "species");
            var w = new Wild6
            {
                Wildtype = EncounterType.Horde, IsORAS = B(c, "oras"), Synchro_Stat = (byte)I(c, "syncNat", 255), TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ShinyCharm = B(c, "charm"),
                SpecForm = new[] { 0 }.Concat(sp).ToArray(), SlotLevel = new byte[6].Select((x, i) => (byte)(i == 0 ? 0 : I(c, "level"))).ToArray()
            };
            w.Markslots();
            RNGPool.igenerator = w;
            RNGPool.TinySynced = B(c, "assume");
            RNGPool.HASlot = (byte)I(c, "ha");
            RNGPool.CreateBuffer(rng, 150 + (RNGPool.Considerdelay ? delay : 0));
            for (int i = min; i <= max; i++, RNGPool.AddNext(rng))
                foreach (var r in RNGPool.GenerateHorde6()) outp.Add(Row(i, r));
        }
        else if (kind == "stat6")
        {
            string ver = c.GetProperty("ver").GetString();
            var gv = ver == "X" ? GameVersion.X : ver == "Y" ? GameVersion.Y : ver == "OR" ? GameVersion.OR : GameVersion.AS;
            var lists = ver == "X" || ver == "Y" ? PKM6.Species_XY : PKM6.Species_ORAS;
            int species = I(c, "species"); bool gift = B(c, "gift");
            int nth = I(c, "nth"); // the n-th entry with this species and gift flag in this version (e.g. three Kecleon)
            var pm = lists.SelectMany(l => l.List).OfType<PKM6>().Where(p => p.Species == species && p.Gift == gift && !p.Bank && p.Version.Contains(gv)).ElementAt(nth);
            // as MainForm.SetPersonalInfo: no Synchronize nature for templates that can't sync
            var st = new Stationary6 { Synchro_Stat = (byte)(pm.Syncable ? I(c, "syncNat", 255) : 255), TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ShinyCharm = B(c, "charm") };
            st.UseTemplate(pm);
            RNGPool.PM = pm;
            RNGPool.igenerator = st;
            RNGPool.TinySynced = B(c, "assume");
            RNGPool.CreateBuffer(rng, 150 + (RNGPool.Considerdelay ? delay : 0));
            for (int i = min; i <= max; i++, RNGPool.AddNext(rng)) outp.Add(Row(i, RNGPool.Generate6()));
            tmpl = new { species = (int)pm.Species, level = (int)pm.Level, delay = pm.Delay, gift = pm.Gift, ability = (int)pm.Ability, nature = (int)pm.Nature, iv3 = pm.IV3, alwaysSync = pm.AlwaysSync, shinyLocked = pm.ShinyLocked };
        }
        else if (kind == "dex6" || kind == "wild6")
        {
            // as MainForm.getWildSetting for a conceptual (no species) Gen 6 encounter without a timeline
            string ty = kind == "dex6" ? "dexnav" : c.GetProperty("type").GetString();
            var et = ty switch { "dexnav" => EncounterType.DexNav, "rock" => EncounterType.RockSmash, "fish" => EncounterType.Fishing, "radar" => EncounterType.PokeRadar, "safari" => EncounterType.FriendSafari, "shadow" => EncounterType.CaveShadow, "trap" => EncounterType.Trap, _ => EncounterType.Normal };
            var w = new Wild6 { Wildtype = et, IsORAS = kind == "dex6" || B(c, "oras"), Synchro_Stat = (byte)I(c, "syncNat", 255), TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ShinyCharm = B(c, "charm"), BlankGenderRatio = I(c, "ratio") };
            int chain = I(c, "chain");
            switch (et)
            {
                case EncounterType.DexNav:
                    w.SpecForm = new int[13]; if (B(c, "unown")) for (int i = 0; i < 13; i++) w.SpecForm[i] = 201;
                    w.SlotLevel = new byte[13]; w.IsForcedShiny6 = B(c, "forced"); w.DexNavHA = B(c, "ha"); w._ivcnt = I(c, "potential"); break;
                case EncounterType.PokeRadar when chain > 0:
                    if (B(c, "forced")) w.IsForcedShiny6 = true; else w.IsShinyLocked = true;
                    w._ivcnt = Math.Min(3, chain / 20); w.SpecForm = new int[1]; w.SlotLevel = new byte[] { 30 }; break;
                case EncounterType.FriendSafari:
                    w._ivcnt = 2; w._PIDroll_count = 4; w.HA = B(c, "ha"); w.SpecForm = new int[4]; w.SlotLevel = new byte[] { 30, 30, 30, 30 }; break;
                case EncounterType.Fishing:
                    w.SpecForm = new int[4]; w.SlotLevel = new byte[4]; w._PIDroll_count = Math.Min(40, 2 * chain); break;
                case EncounterType.RockSmash:
                    w.SpecForm = new int[6]; w.SlotLevel = new byte[6]; break;
                default:
                    w.SpecForm = new int[13]; w.SlotLevel = new byte[13]; break;
            }
            w.Markslots();
            RNGPool.igenerator = w;
            RNGPool.TinySynced = B(c, "assume");
            RNGPool.CreateBuffer(rng, 150 + 400 + (RNGPool.Considerdelay ? delay : 0));
            for (int i = min; i <= max; i++, RNGPool.AddNext(rng)) outp.Add(Row(i, RNGPool.Generate6()));
        }
        else if (kind == "id")
        {
            // as Search6_ID (TinyMT state) / Search7_ID (SFMT seed): every frame, no filter
            if (B(c, "g6"))
            {
                var trng = new TinyMT(c.GetProperty("state").EnumerateArray().Select(x => (uint)x.GetInt64()).ToArray());
                for (int i = 0; i < min; i++) trng.Next();
                for (int i = min; i <= max; i++) { var r = new ID6(trng); outp.Add(new { frame = i, tid = (int)r.TID, sid = (int)r.SID, tsv = (int)r.TSV, trv = (int)r.TRV }); }
            }
            else
            {
                var sf = new SFMT(seed);
                for (int i = 0; i < min; i++) sf.Next();
                for (int i = min; i <= max; i++) { var r = new ID7(sf.Nextulong()); outp.Add(new { frame = i, tid = (int)r.TID, sid = (int)r.SID, tsv = (int)r.TSV, trv = (int)r.TRV, g7 = (long)r.G7TID, clock = (int)r.Clock }); }
            }
        }
        else if (kind == "mainegg7")
        {
            // MainEggRNG (Gen 7 egg PID from the main RNG) + Search7_Normal, NPC models and the delay
            int models = I(c, "models"), dly = I(c, "delay");
            // as getmaineggrng: the egg itself comes from the egg RNG first (only its PID is replaced)
            var e7 = new Egg7 { FemaleIVs = new int[6], MaleIVs = new int[6], Gender = FuncUtil.getGenderRatio(127), ConsiderOtherTSV = false, OtherTSVs = new int[0] }; e7.MarkItem();
            RNGPool.igenerator = e7; RNGPool.CreateBuffer(new TinyMT(new uint[] { 1, 2, 3, 4 }), 50); ResultME7.Egg = RNGPool.GenerateEgg7() as EggResult;
            var me = new MainEggRNG { TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ConsiderOtherTSV = false, OtherTSVs = new int[0] };
            RNGPool.igenerator = me; RNGPool.modelnumber = (byte)models; RNGPool.DelayTime = dly / 2 + 2; RNGPool.raining = false;
            var sf = new SFMT(seed);
            for (int i = 0; i < min; i++) sf.Next();
            var status = new ModelStatus((byte)models, sf); var stmp = new ModelStatus((byte)models, sf);
            RNGPool.CreateBuffer(sf, 150 + (RNGPool.Considerdelay ? models * RNGPool.DelayTime : 0) + 400);
            for (int i = min; i <= max;)
            {
                int fa;
                do fa = status.NextState(); while (fa == 0);
                do
                {
                    RNGPool.CopyStatus(stmp);
                    var r = RNGPool.Generate7();
                    RNGPool.AddNext(sf);
                    fa--; i++;
                    if (i > max + 1) continue;
                    outp.Add(new { frame = i - 1, pid = r.PID, shiny = r.Shiny });
                }
                while (fa > 0);
                status.CopyTo(stmp);
            }
        }
        else if (kind == "egg7")
        {
            // as MainForm.getEggRNG (Gen 7) + Search7_Egg (frame mode) / Search7_EggList (eggs accepted back to back)
            var st = c.GetProperty("state").EnumerateArray().Select(x => (uint)x.GetInt64()).ToArray();
            var e = new Egg7
            {
                FemaleIVs = A(c, "fIV"), MaleIVs = A(c, "mIV"), MaleItem = (byte)I(c, "mi"), FemaleItem = (byte)I(c, "fi"), ShinyCharm = B(c, "charm"), TSV = (ushort)I(c, "tsv"), TRV = (byte)I(c, "trv"),
                Gender = FuncUtil.getGenderRatio(I(c, "ratio")), Homogeneous = B(c, "homog"), FemaleIsDitto = B(c, "fDitto"), InheritAbility = (byte)I(c, "inhAb"), MMethod = B(c, "mm"), NidoType = B(c, "nido"),
                ConsiderOtherTSV = false, OtherTSVs = new int[0]
            };
            e.MarkItem();
            var trng = new TinyMT(st);
            RNGPool.igenerator = e;
            if (c.GetProperty("mode").GetString() == "path")
            {   // Search7_EggShortestPath: eggs at frames 0..max, then Gen7EggPath.Calc on the frames each uses
                RNGPool.CreateBuffer(trng, 100);
                var list = new List<int>();
                for (int i = 0; i <= max; i++, RNGPool.AddNext(trng)) list.Add(((ResultE7)RNGPool.GenerateEgg7()).FramesUsed);
                Console.WriteLine(JsonSerializer.Serialize(new { template = (object)null, rows = Gen7EggPath.Calc(list.ToArray()) })); return;
            }
            if (c.GetProperty("mode").GetString() == "frame")
            {
                for (int i = 0; i < min; i++) trng.Next();
                RNGPool.CreateBuffer(trng, 100);
                for (int i = min; i <= max; i++, RNGPool.AddNext(trng))
                {
                    var r = (ResultE7)RNGPool.GenerateEgg7();
                    outp.Add(new { frame = i, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny, used = r.FramesUsed, ball = (int)r.Ball });
                }
            }
            else
            {
                RNGPool.CreateBuffer(trng, 100);
                int frame = 0;
                for (int i = 0; i < max; i++)
                {
                    var r = (ResultE7)RNGPool.GenerateEgg7();
                    outp.Add(new { frame, egg = i + 1, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny, used = r.FramesUsed, ball = (int)r.Ball });
                    frame += r.FramesUsed;
                    for (int j = r.FramesUsed; j > 0; j--) RNGPool.AddNext(trng);
                }
            }
        }
        else if (kind == "stat7")
        {
            // as MainForm.getStaSettings (template) + getsetting (Gen 7) + Search7_Normal
            string ver = c.GetProperty("ver").GetString();
            var gv = ver == "SN" ? GameVersion.SN : ver == "MN" ? GameVersion.MN : ver == "US" ? GameVersion.US : GameVersion.UM;
            var lists = ver == "SN" || ver == "MN" ? PKM7.Species_SM : PKM7.Species_USUM;
            var pm = lists.SelectMany(l => l.List).OfType<PKM7>().Where(p => !p.Conceptual && p.Version.Contains(gv)).ElementAt(I(c, "idx"));
            int models = I(c, "models"), dly = I(c, "delay");
            var st = new Stationary7 { Synchro_Stat = (byte)(pm.Syncable ? I(c, "syncNat", 255) : 255), TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ShinyCharm = B(c, "charm"), Level = (byte)pm.Level };
            if (B(c, "forced")) st.IsForcedShiny = true;
            if (pm.IsPelago) st.PelagoShift = (byte)I(c, "shift");
            RNGPool.PM = pm;
            st.UseTemplate(pm);
            RNGPool.igenerator = st;
            RNGPool.modelnumber = (byte)models; RNGPool.DelayTime = dly / 2 + 2; RNGPool.raining = B(c, "rain");
            if (RNGPool.DelayType == 4 && (dly & 1) == 1) RNGPool.DelayType = 6;
            var sf = new SFMT(seed);
            for (int i = 0; i < min; i++) sf.Next();
            var status = new ModelStatus((byte)models, sf); var stmp = new ModelStatus((byte)models, sf);
            status.raining = stmp.raining = B(c, "rain");
            int bs = 150 + (RNGPool.Considerdelay ? models * RNGPool.DelayTime : 0) + (pm.DelayType > 0 ? 3 * RNGPool.DelayTime : 0) + (pm.IsPelago ? 256 : 0) + 400;
            RNGPool.CreateBuffer(sf, bs);
            for (int i = min; i <= max;)
            {
                int fa;
                do fa = status.NextState(); while (fa == 0);
                do
                {
                    RNGPool.CopyStatus(stmp);
                    var r = RNGPool.Generate7();
                    RNGPool.AddNext(sf);
                    fa--; i++;
                    if (i > max + 1) continue;
                    outp.Add(new { frame = i - 1, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny, sync = r.Synchronize });
                }
                while (fa > 0);
                status.CopyTo(stmp);
            }
            tmpl = new { species = (int)pm.Species, level = (int)pm.Level, delay = (int)pm.Delay, dtype = (int)pm.DelayType, npc = (int)pm.NPC };
        }
        else if (kind == "wild7")
        {
            // as MainForm.getsetting / getWildSetting (honey, UB/QR via honey, ambush "misc" with trigger) + Search7_Normal
            int models = I(c, "models"), dly = I(c, "delay");
            var sf = new SFMT(seed);
            for (int i = 0; i < min; i++) sf.Next();
            var status = new ModelStatus((byte)models, sf); var stmp = new ModelStatus((byte)models, sf);
            status.raining = stmp.raining = B(c, "rain");
            var w = new Wild7 { Synchro_Stat = (byte)I(c, "syncNat", 255), TSV = I(c, "tsv"), TRV = (byte)I(c, "trv"), ShinyCharm = B(c, "charm"),
                Levelmin = (byte)I(c, "lmin"), Levelmax = (byte)I(c, "lmax"), SpecialEnctr = (byte)I(c, "rate"), UB = B(c, "ub"), CompoundEye = I(c, "lead") == 4,
                SpecForm = A(c, "spec"), SpecialLevel = (byte)I(c, "slvl") };
            switch (I(c, "lead")) { case 2: w.CuteCharmGender = 1; break; case 3: w.CuteCharmGender = 2; break; case 5: w.ModifiedLevel = 101; break;
                case 6: w.Static = true; break; case 7: w.Magnet = true; break; case 8: w.Flute = 1; break; case 9: w.Flute = -1; break; }
            RNGPool.modelnumber = (byte)models; RNGPool.DelayTime = dly / 2 + 2; RNGPool.raining = B(c, "rain");
            RNGPool.PreHoneyCorrection = I(c, "corr"); RNGPool.HoneyDelay = B(c, "ultra") ? 63 : 93; RNGPool.ultrawild = B(c, "ultra");
            if (B(c, "misc")) { RNGPool.DelayType = (byte)(I(c, "trig") > 0 ? I(c, "trig") : I(c, "d1")); RNGPool.WildCry = B(c, "cry"); w.DelayType = (byte)I(c, "d2"); w.DelayTime = I(c, "delay2") / 2; }
            else if (B(c, "fish"))
            {   // as getWildSetting gen7fishing
                w.Fishing = true;
                RNGPool.DelayType = (byte)(RNGPool.Considerdelay && B(c, "overview") ? 2 : 1);
                RNGPool.fsetting = new FishingSetting { basedelay = I(c, "bite"), suctioncups = B(c, "suction"), platdelay = I(c, "plat"), pkmdelay = (dly + 4) / 2 };
                w.HookedItemSlot = new byte[] { 50, 100 };
            }
            else if (B(c, "sos"))
            {   // as getWildSetting gen7sos
                RNGPool.DelayType = 1; w.SOS = true;
                SOSRNG.Weather = B(c, "weather"); SOSRNG.ChainLength = I(c, "chain");
                SOSRNG.SetBuffer(seed: (uint)c.GetProperty("sosSeed").GetInt64(), frame: I(c, "sosFrame"));
            }
            else if (B(c, "crab")) { RNGPool.DelayType = 1; w.Crabrawler = true; w.ModifiedLevel = (byte)I(c, "clevel"); }
            else RNGPool.DelayType = 0;
            w.Markslots();
            w.SlotSplitter = A(c, "slots").Select(x => (byte)x).ToArray();
            RNGPool.igenerator = w;
            int bs = 150 + models * 500 + (RNGPool.Considerdelay ? models * RNGPool.DelayTime : 0);
            RNGPool.CreateBuffer(sf, bs);
            for (int i = min; i <= max;)
            {
                int fa;
                do fa = status.NextState(); while (fa == 0);
                do
                {
                    RNGPool.CopyStatus(stmp);
                    var r = (ResultW7)RNGPool.Generate7();
                    RNGPool.AddNext(sf);
                    fa--; i++;
                    if (i > max + 1) continue;
                    outp.Add(new { frame = i - 1, gender = (int)r.Gender, nature = (int)r.Nature, ability = (int)r.Ability, iv = r.IVs, ec = r.EC, pid = r.PID, shiny = r.Shiny, sync = r.Synchronize,
                        slot = (int)r.Slot, level = (int)r.Level, forme = (int)r.Forme, item = (int)r.Item, special = r.IsSpecial, pokemon = RNGResult.IsPokemon });
                }
                while (fa > 0);
                status.CopyTo(stmp);
            }
        }
        Console.WriteLine(JsonSerializer.Serialize(new { template = tmpl, rows = outp }));
    }
}
