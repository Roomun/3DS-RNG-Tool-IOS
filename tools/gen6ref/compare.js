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
  const pick7 = list7.filter(x => x.mode === 'amb' || x.mini || R(6) === 0);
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
  } // RUN7
  console.log('cases', cases, '| Pokémon compared', mons, '| mismatching cases', bad, '| stationary entries', items.length, '| horde tables', areas.length, '| Gen 7 wild cases', g7n, '| Minior compared', minior);
  for (const [k, v] of Object.entries(fails)) console.log('DIFF', k, '—', v.slice(0, 3).join('; '));
  if (tmplDiff.length) console.log('template differences (delay/level):\n  ' + tmplDiff.join('\n  '));
  await b.close(); process.exit(bad ? 1 : 0);
})();
