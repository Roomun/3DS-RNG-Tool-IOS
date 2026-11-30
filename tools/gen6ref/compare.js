// Compare the page's Gen 6 generators (eggs, hordes, stationary, DexNav, wild) and Gen 7 wild (honey, UB/QR, ambush + triggers, Minior) with the original tool's C# engine (built in this folder):
//   dotnet build -p:OrigSrc=<clone>/3DSRNGTool && node tools/gen6ref/compare.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url'), { execFileSync } = require('child_process');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href, DLL = path.join(__dirname, 'bin/Debug/net8.0/gen6ref.dll');
const cs = cfg => JSON.parse(execFileSync('dotnet', [DLL], { input: JSON.stringify(cfg), env: Object.assign({}, process.env, { GEN6REF_DATA: path.join(__dirname, '../../reference') }), maxBuffer: 1 << 28 }).toString());
let rnd = 12345; const R = n => { rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0; return Math.floor(rnd / 4294967296 * n); };
const KEYS = ['gender', 'nature', 'ability', 'iv', 'ec', 'pid', 'shiny'];
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext()).newPage(); await p.goto(URL); await p.waitForTimeout(500);
  const ANY = { shiny: false, nature: -1, hp: -1, gender: 0, ability: 0, minIV: [0, 0, 0, 0, 0, 0], ex: null, slot: 0, blinkOnly: false };
  let cases = 0, mons = 0, bad = 0; const fails = {};
  const cmp = (what, page, ref, skip) => { cases++;
    if (page.length !== ref.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + ref.length); return; }
    for (let i = 0; i < ref.length; i++) { mons++; const a = page[i], r = ref[i];
      for (const k of KEYS) { if (skip && skip.includes(k)) continue; const av = k === 'iv' ? a.iv.join() : k === 'shiny' ? !!a.shiny : k === 'ec' || k === 'pid' ? a[k] >>> 0 : a[k], rv = k === 'iv' ? r.iv.join() : r[k];
        if (av !== rv) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ' ' + k + ': page ' + av + ' / C# ' + rv); break; } } } };
  const RUN6 = process.env.ONLY !== '7', RUN7 = process.env.ONLY !== '6';
  let areas = [], items = [], tmplDiff = [], g7n = 0, minior = 0;
  if (RUN6) {
  // ---- eggs
  for (let t = 0; t < 60; t++) {
    const charm = !!R(2), mm = R(4) === 0, accept = !!R(2), ratio = [0x7f, 0x1f, 0x3f, 0xbf, 0xe1, 0x00, 0xfe, 0xff][R(8)], mi = R(9), fi = R(9), inhAb = R(3), nido = R(8) === 0;
    const mIV = [...Array(6)].map(() => R(32)), fIV = [...Array(6)].map(() => R(32)), tsv = R(2) ? R(4096) : 0, trv = R(16), seed = R(4294967296), min = R(3000), delay = R(2) ? (accept && !charm && !mm ? 16 : 0) : R(40);
    const cfg = { kind: 'egg6', seed, min, max: min + 150, delay, ratio, mi, fi, inhAb, mIV, fIV, charm, mm, nido, tsv, trv, accept };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(c => { const o = { gp: GP[c.ratio] || 0, nido: c.nido, mi: c.mi, fi: c.fi, inhAb: c.inhAb, mIV: c.mIV, fIV: c.fIV, homog: false, fDitto: false, tsv: c.tsv, trv: c.trv, charm: c.charm, mm: c.mm };
      o.main = !o.charm && !o.mm && c.accept; return search6(c.seed, o, { shiny: false, nature: -1, hp: -1, gender: 0, ability: 0, minIV: [0, 0, 0, 0, 0, 0], ex: null }, c.min, c.max, c.delay, 100000); }, cfg);
    // no PID to predict when rejecting without Shiny Charm / Masuda: C# leaves PID 0 then, the page too
    cmp('egg', page, ref);
  }
  // ---- hordes: every area and horde type of all four games, random seeds and settings
  areas = await p.evaluate(() => { const l = []; for (const [gm, alt, v] of [['xy', false, 'x'], ['xy', true, 'y'], ['oras', false, 'or'], ['oras', true, 'as']]) for (const a of HORDE6[gm]) for (const t of [0, 1, 2]) l.push({ gm, alt, v, key: a[0] + ':' + a[1], t, sp: hordeSpecies(gm, alt, a, t), lv: a[4] }); return l; });
  for (const A of areas) {
    const seed = R(4294967296), min = R(5000), syncNat = R(3) ? 255 : R(25), assume = !!R(2), ha = R(3) ? 0 : 1 + R(5), charm = !!R(2), tsv = R(4096), trv = R(16), delay = R(2) ? 174 : R(300);
    const cfg = { kind: 'horde6', seed, min, max: min + 40, delay, species: A.sp, level: A.lv, oras: A.gm === 'oras', syncNat, assume, ha, charm, tsv, trv };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(([c, A, ANY]) => { const s = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
      s('hver', A.v); s('harea', A.key); document.getElementById('htype').value = String(A.t + 1);
      const o = { assume: c.assume, charm: c.charm, tsv: c.tsv, trv: c.trv, ha: c.ha, gp: 0, rnd: false, syncNat: c.syncNat, pos: 0 }; hordeOpts(o);
      return searchHorde6(c.seed, o, ANY, c.min, c.max, c.delay, 100000); }, [cfg, A, ANY]);
    cmp('horde ' + A.v + ' ' + A.key + ' type ' + (A.t + 1), page, ref);
  }
  // ---- stationary / gifts: every non-Link entry of X, Y, OR, AS
  items = await p.evaluate(() => { const l = [], ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), g = document.getElementById('game'), k = document.getElementById('kind');
    g.value = '6'; ev(g); k.value = 'stat'; ev(k);
    for (const v of ['X', 'Y', 'OR', 'AS']) { sver.value = v; ev(sver); const seen = {}; [...scat.options].forEach(co => { scat.value = co.value; ev(scat); [...spoke.options].forEach(po => { spoke.value = po.value; ev(spoke); const it = curPoke(); if (!it || it.bank) return; const kk = it.s + ':' + !!it.gift; seen[kk] = (seen[kk] || 0) + 1; l.push({ v, cat: co.value, poke: po.value, s: it.s, gift: !!it.gift, nth: seen[kk] - 1, dl: it.dl, lv: it.lv, name: (it.c || '') }); }); }); }
    return l; });
  for (const it of items) {
    const seed = R(4294967296), min = R(5000), syncNat = R(3) ? 255 : R(25), assume = !!R(2), charm = !!R(2), tsv = R(4096), trv = R(16);
    const out = await p.evaluate(([it, c]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true }));
      sver.value = it.v; ev(sver); scat.value = it.cat; ev(scat); spoke.value = it.poke; ev(spoke);
      seed.value = (c.seed >>> 0).toString(16).toUpperCase(); ssync.value = String(c.syncNat); ev(ssync); sas.checked = c.assume; charm.checked = c.charm; tsv.value = String(c.tsv); trv.value = String(c.trv); scd.checked = true; sdelay.value = String(it.dl || 0);
      const cf = stat6Cfg(); return { rows: searchStat6(c.seed, cf.o, { shiny: false, nature: -1, hp: -1, gender: 0, ability: 0, minIV: [0, 0, 0, 0, 0, 0], ex: null, slot: 0, blinkOnly: false }, c.min, c.min + 40, cf.delay, 100000), delay: cf.delay }; }, [it, { seed, min, syncNat, assume, charm, tsv, trv }]);
    let ref; try { ref = cs({ kind: 'stat6', seed, min, max: min + 40, delay: out.delay, species: it.s, ver: it.v, gift: it.gift, nth: it.nth, syncNat, assume, charm, tsv, trv }); }
    catch (e) { tmplDiff.push(it.v + ' #' + it.s + (it.name ? ' (' + it.name + ')' : '') + (it.gift ? ' gift' : '') + ' nth ' + it.nth + ': no matching entry in the original'); continue; }
    if ((ref.template.delay || 0) !== (it.dl || 0) || (ref.template.level || 0) !== (it.lv || 0)) tmplDiff.push(it.v + ' ' + it.s + (it.name ? ' (' + it.name + ')' : '') + ': page delay ' + it.dl + ' lv ' + it.lv + ' / C# delay ' + ref.template.delay + ' lv ' + ref.template.level);
    cmp('stationary ' + it.v + ' #' + it.s + (it.gift ? ' gift' : '') + (it.nth ? ' (' + (it.nth + 1) + ')' : ''), out.rows, ref.rows);
  }
  // ---- DexNav and Gen 6 wild (no species: gender from the ratio picked, as in the page)
  const RATIOS = [0x7f, 0x1f, 0x3f, 0xbf, 0xe1, 0x00, 0xfe, 0xff];
  for (let t = 0; t < 60; t++) {
    const unown = R(6) === 0, ratio = unown ? 0xff : RATIOS[R(8)], potential = R(4), ha = !!R(2), forced = R(4) === 0, syncNat = R(3) ? 255 : R(25), assume = !!R(2), charm = !!R(2), tsv = R(4096), trv = R(16), seed = R(4294967296), min = R(5000), delay = R(2) ? 8 : R(200);
    const cfg = { kind: 'dex6', seed, min, max: min + 80, delay, ratio, unown, potential: unown ? 3 : potential, ha, forced, syncNat, assume, charm, tsv, trv };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(([c, ANY]) => searchDex6(c.seed, { assume: c.assume, charm: c.charm, forced: c.forced, tsv: c.tsv, trv: c.trv, piv: c.unown ? 3 : c.potential, ha: c.ha, unown: c.unown, gp: gpOf(c.ratio), rnd: c.ratio > 0x0f && c.ratio < 0xef, syncNat: c.syncNat }, ANY, c.min, c.max, c.delay, 100000), [cfg, ANY]);
    cmp('DexNav' + (unown ? ' Unown' : ''), page, ref);
  }
  for (let t = 0; t < 120; t++) {
    const type = ['normal', 'rock', 'fish', 'radar', 'safari', 'shadow', 'trap'][t % 7], ratio = RATIOS[R(8)], chain = R(3) ? R(100) : 0, ha = !!R(2), forced = !!R(2), syncNat = R(3) ? 255 : R(25), assume = !!R(2), charm = !!R(2), tsv = R(4096), trv = R(16), seed = R(4294967296), min = R(5000), delay = R(300), oras = !!R(2);
    const cfg = { kind: 'wild6', type, seed, min, max: min + 80, delay, ratio, chain, ha, forced, syncNat, assume, charm, tsv, trv, oras };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(([c, ANY]) => { const w = w6opts(c.type, c.chain, c.charm), patch = c.type === 'radar' && c.chain > 0 && c.forced, locked = c.type === 'radar' && c.chain > 0 && !patch;
      const o = { assume: c.assume, tsv: c.tsv, trv: c.trv, piv: w.piv, ha: w.ha && c.ha, forced: patch, locked, rolls: w.rolls + (c.charm && !locked ? 3 : 1), gp: gpOf(c.ratio), rnd: c.ratio > 0x0f && c.ratio < 0xef, syncNat: c.syncNat };
      return searchWild6(c.seed, o, ANY, c.min, c.max, c.delay, 100000); }, [cfg, ANY]);
    cmp('wild ' + type + (chain ? ' chain ' + chain : ''), page, ref);
  }
  } // RUN6
  if (RUN7) {
  // ---- Gen 7 wild (honey, UB / Quick Scan via honey, ambush with each trigger): the page's own settings (missCap) run through the original Wild7
  const K7 = ['gender', 'nature', 'ability', 'iv', 'ec', 'pid', 'shiny', 'slot', 'level', 'item', 'special'];
  const cmp7 = (what, page, ref) => { cases++;
    if (page.length !== ref.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + ref.length); return; }
    for (let i = 0; i < ref.length; i++) { mons++; const a = page[i], r = ref[i];
      const ks = a.forme !== undefined ? K7.concat('forme') : K7; if (a.forme !== undefined) minior++;
      for (const k of ks) { const av = k === 'iv' ? a.iv.join() : k === 'shiny' || k === 'special' ? !!a[k] : k === 'ec' || k === 'pid' ? a[k] >>> 0 : a[k], rv = k === 'iv' ? r.iv.join() : r[k];
        if (av !== rv) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ' ' + k + ': page ' + av + ' / C# ' + rv); break; } } } };
  const list7 = await p.evaluate(() => { const l = [];
    for (const v of ['sun', 'moon', 'usun', 'umoon']) { const t = v[0] === 'u' ? 'us' : 'sm';
      WD[t].forEach(a => [0, 1].forEach(night => l.push({ v, mode: 'honey', area: a[0] + ':' + a[1], night, mini: a[10].includes(774) || a[10].includes(173) })));
      SP.misc[t].forEach((a, i) => l.push({ v, mode: 'amb', area: String(i), night: 0, d1: a[6] })); }
    return l; });
  // all Minior areas, all ambush spots (each trigger), and a sample of the other honey areas
  const pick7 = process.env.EGGONLY ? [] : list7.filter(x => x.mode === 'amb' || x.mini || R(6) === 0);
  for (const X of pick7) for (const trig of X.mode === 'amb' && X.d1 === 1 ? [0, 3, 4] : [0]) {
    const seed = R(4294967296), min = 400 + R(3000), lead = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9][R(11)], syncNat = R(25), charm = !!R(2), tsv = R(4096), trv = R(16), npc = R(4), delay = R(2) ? 0 : 2 * R(60), rain = R(5) === 0;
    const spec7 = X.mode === 'honey' && R(4) === 0 ? (X.v[0] === 'u' ? 'scan' : ['ub', 'scan'][R(2)]) : '';
    const pg = await p.evaluate(([X, c]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, v) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; ev(e); };
      S('game', '7'); S('kind', X.mode === 'amb' || c.spec7 ? 'spec7' : 'wild'); if (X.mode === 'amb') S('sptype', 'amb'); else if (c.spec7) S('sptype', c.spec7);
      S('seed', (c.seed >>> 0).toString(16)); S('wver', X.v); S('wtime', String(X.night));
      if (c.spec7) { const tl = spTargets(); if (!tl.length) return { skip: 'no target' }; S('sptarget', String(c.seed % tl.length)); }
      S('warea', X.area); if ($('warea').value !== X.area) return { skip: 'area not listed' };
      S('lead', String(c.lead)); S('syncNat', String(c.syncNat)); S('charm', c.charm); S('tsv', String(c.tsv)); S('trv', String(c.trv)); S('wcd', true);
      S('npc', String(+$('npc').value + c.npc)); S('wdelay', String(c.delay)); if (!$('rain').disabled) S('rain', c.rain);
      if (X.mode === 'amb') { S('sptrig', String(c.trig)); S('spdelay2', String(60 + 2 * (c.seed % 40))); }
      if (c.spec7) S('sponly', false);
      let cap = null, err = null; missCap = x => { cap = x; }; try { run0(t => { err = t; }); } finally { missCap = null; }
      if (!cap) return { skip: err };
      const o = cap.o, spec = slotView(), rows = cap.all(c.min, c.min + 60).map(e => ({ gender: e.gender, nature: e.nature, ability: e.ability, iv: e.iv, ec: e.ec, pid: e.pid, shiny: e.shiny, slot: e.slot, level: e.level, item: e.item, special: !!e.special, forme: e.forme }));
      const sf = [o.tspec && o.mode === 'honey' ? o.tspec : 0].concat(spec.slice(1).map(x => x || 0));
      return { rows, ref: { kind: 'wild7', seed: c.seed, min: c.min, max: c.min + 60, cd: o.consider, models: o.models, delay: +$('wdelay').value, rain: o.raining, corr: o.corr, ultra: !!o.ultra,
        spec: sf, slots: o.slots, lmin: o.lmin, lmax: o.lmax, rate: o.mode === 'honey' ? o.rate : 0, ub: !!o.isUB, slvl: o.slvl || 0, lead: c.lead === 1 ? 0 : c.lead, syncNat: c.lead === 1 ? c.syncNat : 255,
        tsv: c.tsv, trv: c.trv, charm: c.charm, misc: o.mode === 'misc', trig: c.trig, d1: X.d1 || 0, d2: o.d2 || 0, cry: !!o.cry, delay2: +$('spdelay2').value } };
    }, [X, { seed, min, lead, syncNat, charm, tsv, trv, npc, delay, rain, trig, spec7 }]);
    if (pg.skip) { (fails['skipped'] = fails['skipped'] || []).push(X.v + ' ' + X.area + ': ' + pg.skip); continue; }
    g7n++;
    cmp7('Gen 7 ' + (spec7 || X.mode) + ' ' + X.v + ' ' + X.area + (X.night ? ' night' : '') + (trig ? ' trigger ' + trig : '') + ' lead ' + lead, pg.rows, cs(pg.ref).rows);
  }
  // ---- Gen 7 fishing (every spot), SOS (every area and calling Pokémon) and Crabrawler, with the page's own settings;
  // compared frame by frame where the original says a Pokémon appears (the page skips hooked items / no bite)
  const KW = ['gender', 'nature', 'ability', 'iv', 'ec', 'pid', 'shiny', 'slot', 'level', 'item'];
  const cmpF = (what, page, ref) => { cases++; const pm = new Map(page.map(x => [x.frame, x]));
    const want = ref.filter(r => r.pokemon && !(r.special && what.startsWith('fish')));
    if (want.length !== page.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + want.length); return; }
    for (const r of want) { mons++; const a = pm.get(r.frame); if (!a) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ' missing on the page'); return; }
      for (const k of KW) { const av = k === 'iv' ? a.iv.join() : k === 'shiny' ? !!a.shiny : k === 'ec' || k === 'pid' ? a[k] >>> 0 : a[k], rv = k === 'iv' ? r.iv.join() : r[k];
        if (av !== rv) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ' ' + k + ': page ' + av + ' / C# ' + rv); return; } } } };
  const capW = async (setup) => p.evaluate(([setup, ANY]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, v) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; ev(e); };
    for (const [id, v] of setup.steps) { if (id === '!') { if (!document.getElementById(v[0]).disabled) S(v[0], v[1]); continue; } S(id, v); if (document.getElementById(id).value !== String(v) && document.getElementById(id).type !== 'checkbox') return { skip: id + '=' + v + ' not available' }; }
    let cap = null, err = null; missCap = x => { cap = x; }; try { run0(t => { err = t; }); } finally { missCap = null; }
    if (!cap) return { skip: err };
    const o = cap.o, spec = slotView() || [];
    const rows = cap.all(setup.min, setup.min + 60).map(e => ({ frame: e.frame, gender: e.gender, nature: e.nature, ability: e.ability, iv: e.iv, ec: e.ec, pid: e.pid, shiny: e.shiny, slot: e.slot, level: e.level, item: e.item }));
    const sf = Array(Math.max(10, spec.length)).fill(0); spec.forEach((x, i) => { if (i) sf[i] = x || 0; });
    return { rows, o: { models: o.models, rain: o.raining, corr: o.corr || 0, ultra: !!o.ultra, cd: o.consider, slots: o.slots, lmin: o.lmin, lmax: o.lmax, specialRate: o.specialRate, overview: !!o.overview, bite: o.bite, plat: o.plat, suction: !!o.suction,
      weather: !!o.weather, clevel: o.clevel, spec: sf, delay: +$('wdelay').value } }; }, [setup, ANY]);
  const common = c => [['seed', (c.seed >>> 0).toString(16)], ['lead', String(c.lead)], ['syncNat', String(c.syncNat)], ['charm', c.charm], ['tsv', String(c.tsv)], ['trv', String(c.trv)], ['wcd', true]];
  const runW = async (what, setup, extra) => { const pg = await capW(setup);
    if (pg.skip) { (fails['skipped'] = fails['skipped'] || []).push(what + ': ' + pg.skip); return; }
    const o = pg.o, c = setup.c;
    const ref = cs(Object.assign({ kind: 'wild7', seed: c.seed, min: setup.min, max: setup.min + 60, cd: o.cd, models: o.models, delay: o.delay, rain: o.rain, corr: o.corr, ultra: o.ultra, spec: o.spec, slots: o.slots,
      lmin: o.lmin, lmax: o.lmax, rate: 0, ub: false, slvl: 0, lead: c.lead === 1 ? 0 : c.lead === 10 ? 0 : c.lead, syncNat: c.lead === 1 ? c.syncNat : 255, tsv: c.tsv, trv: c.trv, charm: c.charm }, extra(o)));
    g7n++; cmpF(what, pg.rows, ref.rows); };
  const rnd7 = fishing => ({ seed: R(4294967296), lead: (fishing ? [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10] : [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])[R(fishing ? 13 : 11)], syncNat: R(25), charm: !!R(2), tsv: R(4096), trv: R(16) });
  const fishSpots = process.env.EGGONLY ? [] : await p.evaluate(() => { const l = []; for (const v of ['sun', 'moon', 'usun', 'umoon']) XD.fish[v[0] === 'u' ? 'us' : 'sm'].forEach((a, i) => l.push({ v, i })); return l; });
  for (const F of fishSpots) {
    const c = rnd7(true), overview = !!R(2), bite = 60 + R(40), bub = !!R(2), dly = R(3) ? 0 : R(40) - 10, min = 400 + R(3000);
    await runW('fish ' + F.v + ' spot ' + F.i + (overview ? ' overview' : '') + (c.lead === 10 ? ' suction' : ''), { c, min, steps: [['game', '7'], ['kind', 'fish7'], ['wver', F.v], ['warea', String(F.i)], ...common(c), ['fover', overview], ['fbite', String(bite)], ['!', ['fbub', bub]], ['wdelay', String(dly)]] },
      o => ({ fish: true, overview: o.overview, bite: o.bite, suction: o.suction, plat: o.plat, rate: o.specialRate }));
  }
  const sosAreas = process.env.EGGONLY ? [] : await p.evaluate(() => { const l = [], ev = el => el.dispatchEvent(new Event('change', { bubbles: true }));
    game.value = '7'; ev(game); kind.value = 'sos'; ev(kind);
    for (const v of ['sun', 'moon', 'usun', 'umoon']) { wver.value = v; ev(wver); for (const n of [0, 1]) { wtime.value = String(n); ev(wtime);
      [...warea.options].filter(o => o.value !== '').forEach(o => { warea.value = o.value; ev(warea); const sp = [...ospec.options].filter(x => x.value && x.value !== '0').map(x => x.value); if (sp.length) l.push({ v, n, a: o.value, sp }); }); } }
    return l; });
  for (const A of sosAreas.filter(() => R(3) === 0)) {
    const c = rnd7(false), sp = A.sp[R(A.sp.length)], weather = R(3) === 0 ? String(1 + R(3)) : '0', chain = [0, 1, 4, 10, 11, 20, 21, 30, 31, 40, 70, 255][R(12)], sosSeed = R(4294967296), sosFrame = R(500), min = 400 + R(3000);
    await runW('sos ' + A.v + (A.n ? ' night' : '') + ' area ' + A.a + ' caller ' + sp + ' chain ' + chain + (weather !== '0' ? ' weather ' + weather : ''),
      { c, min, steps: [['game', '7'], ['kind', 'sos'], ['wver', A.v], ['wtime', String(A.n)], ['warea', A.a], ['ospec', sp], ['!', ['oweather', weather]], ['ochain', String(chain)], ['oseed', (sosSeed >>> 0).toString(16)], ['oframe', String(sosFrame)], ...common(c), ['wdelay', String(R(3) ? 0 : 2 * R(20))]] },
      o => ({ sos: true, weather: o.weather, chain, sosSeed, sosFrame }));
  }
  const crabs = process.env.EGGONLY ? [] : await p.evaluate(() => SP.crab.slice());
  for (const loc of crabs) for (const v of ['sun', 'usun']) {
    const c = rnd7(false), lvl = 15 + R(40), min = 400 + R(3000);
    await runW('crab ' + v + ' ' + loc, { c, min, steps: [['game', '7'], ['kind', 'spec7'], ['sptype', 'crab'], ['wver', v], ['warea', String(loc)], ...common(c), ['splevel', String(lvl)], ['wdelay', String(R(3) ? 0 : 2 * R(20))]] },
      o => ({ crab: true, clevel: o.clevel, spec: [0, 739], slots: [100] }));
  }
  // ---- Gen 7 stationary / gifts / trades / Pelago: every entry of Sun, Moon, Ultra Sun, Ultra Moon with the page's own settings
  let st7 = 0;
  const vers7 = [['sun', 'SN'], ['moon', 'MN'], ['usun', 'US'], ['umoon', 'UM']];
  for (const [v, V] of (process.env.EGGONLY ? [] : vers7)) {
    const n = await p.evaluate(v => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })); game.value = '7'; ev(game); kind.value = 'stat'; ev(kind); s7ver.value = v; ev(s7ver);
      return g7().reduce((a, g) => a + g.l.filter(x => !x.cust).length, 0); }, v);
    for (let idx = 0; idx < n; idx++) {
      const seed = R(4294967296), min = 400 + R(3000), syncNat = R(3) ? 255 : R(25), charm = !!R(2), tsv = R(4096), trv = R(16), dd = R(3) ? 0 : 2 * R(20) - 20 + R(2), npcAdd = R(4) === 0 ? 1 : 0, rain = !!R(2), shift = R(20), forced = !!R(2);
      const pg = await p.evaluate(([v, idx, c]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, val) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = val; else e.value = val; ev(e); };
        S('game', '7'); S('kind', 'stat'); S('s7ver', v);
        let k = idx, gi = 0, pi = 0; const gs = g7(); for (gi = 0; gi < gs.length; gi++) { const l = gs[gi].l.filter(x => !x.cust); if (k < l.length) { pi = gs[gi].l.indexOf(l[k]); break; } k -= l.length; }
        S('s7cat', String(gi)); S('s7poke', String(pi));
        const it = curP7(); S('seed', (c.seed >>> 0).toString(16)); S('tsv', String(c.tsv)); S('trv', String(c.trv)); S('charm', c.charm); S('s7cd', true);
        if (!$('s7sync').disabled) S('s7sync', String(c.syncNat));
        S('s7npc', String(+$('s7npc').value + c.npcAdd)); S('s7delay', String(+$('s7delay').value + c.dd));
        if (!$('s7rain').disabled) S('s7rain', c.rain);
        S('s7corr', String(c.shift)); if (it.uw) S('s7forced', c.forced);
        let cap = null, err = null; missCap = x => { cap = x; }; try { run0(t => { err = t; }); } finally { missCap = null; }
        if (!cap) return { skip: err };
        const o = cap.o;
        return { s: it.s, rows: cap.all(c.min, c.min + 50).map(e => ({ gender: e.gender, nature: e.nature, ability: e.ability, iv: e.iv, ec: e.ec, pid: e.pid, shiny: e.shiny })),
          ref: { models: o.models, delay: +$('s7delay').value, rain: o.raining, cd: o.consider, syncNat: +$('s7sync').value, shift: +$('s7corr').value, forced: !!o.forced } }; }, [v, idx, { seed, min, syncNat, charm, tsv, trv, dd, npcAdd, rain, shift, forced }]);
      if (pg.skip) { (fails['skipped'] = fails['skipped'] || []).push(V + ' #' + idx + ': ' + pg.skip); continue; }
      st7++;
      const ref = cs(Object.assign({ kind: 'stat7', ver: V, idx, seed, min, max: min + 50, tsv, trv, charm }, pg.ref));
      cmp('Gen 7 stationary ' + V + ' #' + pg.s + ' (entry ' + idx + ')', pg.rows, ref.rows);
    }
  }
  console.log('Gen 7 stationary entries run:', st7);
  // ---- Gen 7 eggs: frame mode and eggs accepted back to back (frames used per egg), random parents and settings
  let eg7 = 0;
  const KE = ['gender', 'nature', 'ability', 'iv', 'ec', 'pid', 'shiny', 'ball', 'used'];
  const cmpE = (what, page, ref) => { cases++;
    if (page.length !== ref.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + ref.length); return; }
    for (let i = 0; i < ref.length; i++) { mons++; const a = page[i], r = ref[i];
      for (const k of KE.concat(r.egg ? ['frame'] : [])) { const av = k === 'iv' ? a.iv.join() : k === 'shiny' ? !!a.shiny : k === 'ec' || k === 'pid' ? a[k] >>> 0 : a[k], rv = k === 'iv' ? r.iv.join() : r[k];
        if (av !== rv) { bad++; (fails[what] = fails[what] || []).push((r.egg ? 'egg ' + r.egg : 'frame ' + r.frame) + ' ' + k + ': page ' + av + ' / C# ' + rv); break; } } } };
  for (let t = 0; t < (process.env.WONLY ? 0 : 120); t++) {
    const state = [R(4294967296), R(4294967296), R(4294967296), R(4294967296)];
    if (!state.some(x => x)) state[0] = 1;
    const charm = !!R(2), mm = R(4) === 0, ratio = [0x7f, 0x1f, 0x3f, 0xbf, 0xe1, 0x00, 0xfe, 0xff][R(8)], mi = R(9), fi = R(9), inhAb = R(3), nido = R(8) === 0, homog = !!R(2), fDitto = R(4) === 0;
    const mIV = [...Array(6)].map(() => R(32)), fIV = [...Array(6)].map(() => R(32)), tsv = R(4096), trv = R(16), list = t % 2 === 1, min = list ? 0 : R(2000);
    const cfg = { kind: 'egg7', mode: list ? 'list' : 'frame', state, seed: 0, min, max: list ? 40 : min + 120, ratio, mi, fi, inhAb, mIV, fIV, charm, mm, nido, homog, fDitto, tsv, trv };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(([c, ANY]) => { const o = { gp: GP[c.ratio] || 0, nido: c.nido, mi: c.mi, fi: c.fi, inhAb: c.inhAb, mIV: c.mIV, fIV: c.fIV, homog: c.homog, fDitto: c.fDitto, tsv: c.tsv, trv: c.trv, charm: c.charm, mm: c.mm };
      const st = c.state.map(x => x >>> 0);
      return search(st, o, ANY, c.mode === 'list' ? 'eggs' : 'frame', c.min, c.max, 100000).map(e => ({ frame: e.frame, egg: e.eggNo, gender: e.gender, nature: e.nature, ability: e.ability, iv: e.iv, ec: e.ec, pid: e.pid, shiny: e.shiny, ball: e.ball, used: e.used })); }, [cfg, ANY]);
    eg7++;
    cmpE('Gen 7 eggs ' + cfg.mode + (charm ? ' charm' : '') + (mm ? ' MM' : '') + (fDitto ? ' ditto' : '') + ' items ' + mi + '/' + fi, page, ref);
  }
  // shortest path (Gen7EggPath.Calc) to random targets
  for (let t = 0; t < (process.env.WONLY && !process.env.PATH7 ? 0 : 40); t++) {
    const state = [R(4294967296), R(4294967296), R(4294967296), R(4294967296)], charm = !!R(2), mm = R(4) === 0, ratio = [0x7f, 0x1f, 0xbf, 0xff, 0xfe][R(5)], mi = R(9), fi = R(9), inhAb = R(3);
    const mIV = [...Array(6)].map(() => R(32)), fIV = [...Array(6)].map(() => R(32)), T = 20 + R(t < 30 ? 600 : 6000);
    const cfg = { kind: 'egg7', mode: 'path', state, seed: 0, min: 0, max: T, ratio, mi, fi, inhAb, mIV, fIV, charm, mm, nido: false, homog: false, fDitto: false, tsv: 0, trv: 0 };
    const ref = cs(cfg).rows;
    const page = await p.evaluate(([c, ANY]) => { const o = { gp: GP[c.ratio] || 0, nido: false, mi: c.mi, fi: c.fi, inhAb: c.inhAb, mIV: c.mIV, fIV: c.fIV, homog: false, fDitto: false, tsv: 0, trv: 0, charm: c.charm, mm: c.mm };
      return eggPath(search(c.state.map(x => x >>> 0), o, ANY, 'frame', 0, c.max, 1e9).map(e => e.used)); }, [cfg, ANY]);
    cases++; mons += ref.length; eg7++;
    if (JSON.stringify(page) !== JSON.stringify(ref)) { bad++; (fails['egg path'] = fails['egg path'] || []).push('target ' + T + ': page ' + page.slice(0, 8).join(',') + '… / C# ' + ref.slice(0, 8).join(',') + '…'); }
  }
  // main RNG egg PID (no Shiny Charm / Masuda)
  for (let t = 0; t < (process.env.WONLY && !process.env.PATH7 ? 0 : 40); t++) {
    const seed = R(4294967296), min = 418 + R(3000), models = 1 + (R(3) ? 4 : R(8)), delay = R(3) ? 38 : R(80), tsv = R(4096), trv = R(16);
    const ref = cs({ kind: 'mainegg7', seed, min, max: min + 200, models, delay, tsv, trv }).rows;
    const page = await p.evaluate(([seed, min, models, delay, tsv, trv]) => searchMainEgg7(seed, { models, dt: Math.trunc(delay / 2) + 2, consider: true, raining: false, tsv, trv }, { shiny: false, blinkOnly: false }, min, min + 200, 1e9)
      .map(e => ({ frame: e.frame, pid: e.pid, shiny: e.shiny })), [seed, min, models, delay, tsv, trv]);
    cases++; eg7++; const what = 'main RNG egg';
    if (page.length !== ref.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + ref.length); continue; }
    for (let i = 0; i < ref.length; i++) { mons++; const a = page[i], r = ref[i]; if (a.frame !== r.frame || a.pid >>> 0 !== r.pid || !!a.shiny !== r.shiny) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ': page ' + (a.pid >>> 0) + ' / C# ' + r.pid); break; } }
  }
  console.log('Gen 7 egg cases:', eg7);
  } // RUN7
  if (process.env.ONLY !== '6' && process.env.ONLY !== '7' || process.env.ID) {
  // ---- ID RNG: Gen 6 (TinyMT state) and Gen 7 (SFMT seed), every frame, against ID6 / ID7
  let idn = 0;
  for (let t = 0; t < 60; t++) {
    const g6 = t % 2 === 0, min = R(5000), state = [R(4294967296), R(4294967296), R(4294967296), R(4294967296)], seed = R(4294967296);
    const ref = cs({ kind: 'id', g6, state, seed, min, max: min + 300 }).rows;
    const page = await p.evaluate(([g6, state, seed, min, max]) => { const f = { type: 0, re: false, ids: [], tsv: new Set(), rand: '', full: new Set() };
      return (g6 ? searchId6(state.map(x => x >>> 0), f, min, max, 1e9) : searchId7(seed, f, min, max, 1e9)).map(r => ({ frame: r.frame, tid: r.tid, sid: r.sid, tsv: r.tsv, trv: r.trv, g7: r.g7, clock: r.clock })); }, [g6, state, seed, min, min + 300]);
    cases++; idn++; const what = 'ID ' + (g6 ? 'Gen 6' : 'Gen 7');
    if (page.length !== ref.length) { bad++; (fails[what] = fails[what] || []).push('count ' + page.length + ' vs ' + ref.length); continue; }
    for (let i = 0; i < ref.length; i++) { mons++; const a = page[i], r = ref[i];
      for (const k of g6 ? ['frame', 'tid', 'sid', 'tsv', 'trv'] : ['frame', 'tid', 'sid', 'tsv', 'trv', 'g7', 'clock']) if (a[k] !== r[k]) { bad++; (fails[what] = fails[what] || []).push('frame ' + r.frame + ' ' + k + ': page ' + a[k] + ' / C# ' + r[k]); break; } }
  }
  console.log('ID RNG cases:', idn);
  }
  console.log('cases', cases, '| Pokémon compared', mons, '| mismatching cases', bad, '| stationary entries', items.length, '| horde tables', areas.length, '| Gen 7 wild cases', g7n, '| Minior compared', minior);
  for (const [k, v] of Object.entries(fails)) console.log('DIFF', k, '—', v.slice(0, 3).join('; '));
  if (tmplDiff.length) console.log('template differences (delay/level):\n  ' + tmplDiff.join('\n  '));
  await b.close(); process.exit(bad ? 1 : 0);
})();
