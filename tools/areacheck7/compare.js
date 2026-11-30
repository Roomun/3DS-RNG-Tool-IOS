// Gen 7 encounter areas of the app vs PKHeX's encounter data (v81): node tools/areacheck7/compare.js pk7.json [index.html]
// The page's own UI expands every table (honey/grass day and night, fishing incl. bubbling spots, ambush, Crabrawler, SOS allies
// for every caller and weather) per game; each species+form and level range is looked up in PKHeX at the same location.
// PKHeX keeps one list per location (no slot order or rates), so this checks species, forms and levels, not slot order.
const { chromium } = require('playwright'), path = require('path'), url = require('url'), fs = require('fs');
const PK = JSON.parse(fs.readFileSync(process.argv[2])), URL = url.pathToFileURL(path.resolve(process.argv[3] || 'index.html')).href;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.goto(URL); await p.waitForTimeout(500);
  const PAGE = await p.evaluate(() => {
    const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, v) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; ev(e); };
    const opts = id => [...document.getElementById(id).options].map(o => o.value).filter(v => v !== '');
    const lv = () => [+$('wlmin').value, +$('wlmax').value], out = {};
    S('game', '7');
    for (const [v, V] of [['sun', 'sn'], ['moon', 'mn'], ['usun', 'us'], ['umoon', 'um']]) {
      const R = out[V] = { std: [], sos: [] }, std = (loc, src, c, l) => { if (c) R.std.push([loc, c & 2047, c >> 11, l[0], l[1], src]); };
      // grass / honey tables, day and night, and the SOS allies of every caller in them
      for (const night of [0, 1]) {
        S('kind', 'wild'); S('wver', v); S('wtime', String(night));
        for (const a of opts('warea')) { S('warea', a); const sp = slotView(), loc = +a.split(':')[0]; if (!sp) continue; sp.slice(1).forEach(c => std(loc, 'grass ' + a + (night ? ' night' : ''), c, lv())); }
        S('kind', 'sos'); S('wver', v); S('wtime', String(night));
        for (const a of opts('warea')) { S('warea', a); const loc = +a.split(':')[0];
          for (const caller of opts('ospec').filter(x => x !== '0')) for (const w of ['0', '1', '2', '3']) { S('ospec', caller); S('oweather', w); const sp = slotView(); if (!sp) continue;
            sp.slice(1).forEach(c => { if (c) R.sos.push([loc, c & 2047, c >> 11, 'caller ' + caller + ' at ' + a + (night ? ' night' : '') + (w !== '0' ? ' weather ' + w : '')]); }); } }
      }
      // fishing spots (bubbling spots too in US/UM)
      S('kind', 'fish7'); S('wver', v);
      for (const a of opts('warea')) for (const bub of v[0] === 'u' ? [false, true] : [false]) { S('fbub', bub); S('warea', a); const f = XD.fish[v[0] === 'u' ? 'us' : 'sm'][+a], sp = slotView(); if (!sp) continue;
        sp.slice(1).forEach(c => std(f[0], 'fishing ' + a + (bub ? ' bubbling' : ''), c, lv())); }
      S('fbub', false);
      // ambush spots (day and night), Crabrawler
      S('kind', 'spec7'); S('sptype', 'amb'); S('wver', v);
      for (const night of [0, 1]) { S('wtime', String(night)); for (const a of opts('warea')) { S('warea', a); const m = SP.misc[v[0] === 'u' ? 'us' : 'sm'][+a], sp = slotView(); if (!sp) continue; sp.slice(1).forEach(c => std(m[0], 'ambush ' + a + (night ? ' night' : ''), c, lv())); } }
      SP.crab.forEach(loc => R.std.push([loc, 739, 0, 0, 0, 'Crabrawler']));
    }
    return out;
  });
  await b.close();
  const name = (sp, f) => sp + (f ? '-' + f : '');
  let issues = 0;
  for (const V of ['sn', 'mn', 'us', 'um']) {
    const pk = PK[V], std = {}, sos = {};
    for (const [loc, typ, sl] of pk) for (const [sp, f, mn, mx] of sl) ((typ ? sos : std)[loc] = (typ ? sos : std)[loc] || []).push([sp, f, mn, mx]);
    const P = PAGE[V], pageStd = {}, pageSos = {};
    for (const r of P.std) (pageStd[r[0]] = pageStd[r[0]] || []).push(r);
    for (const r of P.sos) (pageSos[r[0]] = pageSos[r[0]] || []).push(r);
    const out = { notInPk: new Map(), level: new Map(), notInApp: new Map(), sosNotInPk: new Map(), sosNotInApp: new Map() };
    const add = (m, k, v) => { if (!m.has(k)) m.set(k, v); };
    for (const [loc, sp, f, mn, mx, src] of P.std) {
      const cand = (std[loc] || []).filter(x => x[0] === sp && x[1] === f);
      if (!cand.length) add(out.notInPk, loc + ' ' + name(sp, f), src);
      else if (mn && !cand.some(x => x[2] === mn && x[3] === mx)) add(out.level, loc + ' ' + name(sp, f) + ' Lv ' + mn + '-' + mx, src + ' (PKHeX: ' + cand.map(x => x[2] + '-' + x[3]).join(', ') + ')');
    }
    for (const loc in std) for (const [sp, f, mn, mx] of std[loc]) if (!(pageStd[loc] || []).some(r => r[1] === sp && r[2] === f)) add(out.notInApp, loc + ' ' + name(sp, f), 'Lv ' + mn + '-' + mx);
    for (const [loc, sp, f, src] of P.sos) if (!(sos[loc] || []).some(x => x[0] === sp && x[1] === f)) add(out.sosNotInPk, loc + ' ' + name(sp, f), src);
    for (const loc in sos) for (const [sp, f] of sos[loc]) if (!(pageSos[loc] || []).some(r => r[1] === sp && r[2] === f)) add(out.sosNotInApp, loc + ' ' + name(sp, f), '');
    console.log('\n== ' + V + ': page ' + P.std.length + ' slots, ' + P.sos.length + ' SOS allies; PKHeX ' + Object.values(std).flat().length + ' / ' + Object.values(sos).flat().length);
    for (const [k, m] of Object.entries(out)) { issues += m.size; console.log('  ' + k + ': ' + m.size); [...m].slice(0, +(process.env.N || 12)).forEach(([a, b]) => console.log('     ' + a + '  [' + b + ']')); }
  }
  console.log('\ntotal differences', issues);
})();
