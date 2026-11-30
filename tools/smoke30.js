// Horde encounters per route: node tools/smoke30.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
const cards = p => p.evaluate(() => [...document.querySelectorAll('#hlist .htb')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rng-layout-v1', 'all'); }); await p.reload(); await p.waitForTimeout(600);
  await set(p, 'game', '6'); await set(p, 'kind', 'horde');
  await set(p, 'hver', 'x'); await set(p, 'harea', '28:0');
  let cs = await cards(p); console.log('   X Route 5:', cs.join(' | '));
  ok(cs.length === 3 && /Horde 1 · 60%/.test(cs[0]) && /Gulpin ×5/.test(cs[0]) && /Plusle ×4 \+ Minun ×1/.test(cs[2]) && /5%/.test(cs[2]), 'X Route 5: three hordes, rates, mixed Plusle horde');
  await set(p, 'hver', 'y'); cs = await cards(p);
  ok(/Minun ×4 \+ Plusle ×1/.test(cs[2]) && await p.evaluate(() => harea.value === '28:0'), 'Y swaps Plusle/Minun, route kept');
  await set(p, 'hver', 'as'); ok(await p.evaluate(() => harea.value === '' && hlist.innerHTML === ''), 'switching to OR/AS clears an X/Y route');
  await set(p, 'harea', '230:0'); cs = await cards(p);
  ok(/Lotad ×4 \+ Swablu ×1/.test(cs[1]), 'AS Route 114: Lotad horde with a Swablu ' + cs[1]);
  // X Route 11, Nidoran♂ horde with one Nidoran♀ in position 5: gender per position
  await set(p, 'hver', 'x'); await set(p, 'harea', '54:0');
  await p.tap('#hlist .htb[data-t="1"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => hratio.disabled && /set by the horde/.test(hratioL.textContent)), 'picking a horde locks the gender ratio');
  await set(p, 'seed', '1A2B3C4D'); await set(p, 'from', '0'); await set(p, 'to', '200'); await set(p, 'hpos', '0');
  await p.evaluate(() => run()); await p.waitForTimeout(800);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#out .hrow')].map(r => [r.querySelector('b').textContent, r.querySelector('.hrh span').textContent]));
  const pos5 = rows.filter(r => r[0] === '5'), pos1 = rows.filter(r => r[0] === '1');
  ok(pos5.length && pos5.every(r => /Nidoran♀/.test(r[1]) && /♀/.test(r[1].replace('Nidoran♀', ''))) && pos1.every(r => /Nidoran♂/.test(r[1]) && /♂/.test(r[1].replace('Nidoran♂', ''))), 'Route 11: positions 1-4 ♂ Nidoran♂, position 5 ♀ Nidoran♀ (' + pos5.length + ' frames)');
  ok(await p.evaluate(() => [...document.querySelectorAll('#out .card')].every(c => c.querySelectorAll('.hrow').length >= 1 && /Nidoran♂ horde · Lv 11/.test(c.textContent))), 'one card per frame, titled "Nidoran♂ horde · Lv 11"');
  // X Reflection Cave: Mime Jr. horde has 3 perfect IVs
  await p.evaluate(() => document.querySelectorAll('details.sec').forEach(d => d.open = true));
  await set(p, 'harea', '56:0'); await p.tap('#hlist .htb[data-t="1"]'); await p.waitForTimeout(200);
  ok(/3 perfect IVs/.test((await cards(p))[0]), 'Mime Jr. horde marked 3 perfect IVs');
  await p.evaluate(() => run()); await p.waitForTimeout(800);
  const iv31 = await p.evaluate(() => [...document.querySelectorAll('#out .hrow')].map(r => [...r.querySelectorAll('.stats div')].filter(d => /(^|\D)31$/.test(d.textContent.trim())).length));
  ok(iv31.length && iv31.every(n => n >= 3), 'every Mime Jr. result has at least three 31s (' + iv31.length + ' Pokémon)');
  // remembered after reload
  await p.reload(); await p.waitForTimeout(800);
  { const st = await p.evaluate(() => [hver.value, harea.value, htype.value, !!document.querySelector('#hlist .htb.on'), hratio.disabled, (JSON.parse(localStorage.getItem('eggrng-v1') || '{}')).htype]);
    ok(JSON.stringify(st) === '["x","56:0","1",true,true,"1"]', 'game, route and horde restored after reload ' + JSON.stringify(st)); }
  // unpick -> back to one ratio
  await p.evaluate(() => document.querySelectorAll('details.sec').forEach(d => d.open = true)); await p.tap('#hlist .htb.on'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => htype.value === '0' && !hratio.disabled), 'tapping the picked horde again unpicks it');
  // per-version positions (checked against PKHeX): Y Route 11 Nidoran♀ in position 2, Y Route 12 Miltank in 4, OR Route 110 Plusle in 4
  const pv = await p.evaluate(() => { const a = (gm, loc) => HORDE6[gm].find(x => x[0] === loc);
    return [hordeSpecies('xy', true, a('xy', 54), 0).indexOf(29), hordeSpecies('xy', false, a('xy', 54), 0).indexOf(29), hordeSpecies('xy', true, a('xy', 62), 2).indexOf(241), hordeSpecies('oras', false, a('oras', 222), 2).indexOf(311)]; });
  ok(JSON.stringify(pv) === '[1,4,3,3]', 'per-version mixed positions ' + JSON.stringify(pv));
  ok(await p.evaluate(() => [...document.querySelectorAll('#hlist .htb')].every(b => b.querySelector('img'))), 'horde cards have sprites');
  // v65: tables from the games' data the original tool lacked, and sub-area names
  const ar = async (v, txt) => { await set(p, 'hver', v); return p.evaluate(t => [...harea.options].filter(o => o.text.includes(t)).map(o => o.text), txt); };
  let vr = await ar('x', 'Victory Road'); ok(vr.length === 2 && vr.some(t => /rooms 2 and 3/.test(t)) && vr.some(t => /rooms 1 and 4/.test(t)), 'X Victory Road: two tables, ' + vr.join(' / '));
  await set(p, 'harea', '104:2'); ok(/Graveler ×5/.test((await cards(p))[1]), '  rooms 2 and 3: Graveler horde');
  let mf = await ar('or', 'Meteor Falls'); ok(mf.length === 3, 'OR Meteor Falls: three tables, ' + mf.join(' / '));
  let r104 = await ar('or', 'Route 104'); ok(r104.some(t => /North/.test(t)) && r104.some(t => /South/.test(t)), 'Route 104 North / South: ' + r104.join(' / '));
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
