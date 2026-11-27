// Final Screen button on the results: node tools/smoke34.js [index.html]   (IOS=1 for the iPhone tap path)
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rng-layout-v1', 'all'); }); await p.reload(); await p.waitForTimeout(600);
  // pick a stationary Pokémon by species (+ optional test on the item), Gen 6 or 7
  const pick6 = (ver, sp, gift) => p.evaluate(([ver, sp, gift]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true }));
    sver.value = ver; ev(sver); for (const ci of [...scat.options].map(o => o.value)) { scat.value = ci; ev(scat); for (const pi of [...spoke.options].map(o => o.value)) { spoke.value = pi; ev(spoke); const it = curPoke(); if (it && it.s === sp && (gift === null || !!it.gift === gift)) return true; } } return false; }, [ver, sp, gift]);
  const pick7 = (ver, sp) => p.evaluate(([ver, sp]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true }));
    s7ver.value = ver; ev(s7ver); for (const ci of [...s7cat.options].map(o => o.value)) { s7cat.value = ci; ev(s7cat); for (const pi of [...s7poke.options].map(o => o.value)) { s7poke.value = pi; ev(s7poke); const it = curP7(); if (it && it.s === sp) return true; } } return false; }, [ver, sp]);
  const btn = async () => { await p.evaluate(() => { out.innerHTML = ''; out.innerHTML = '<div class="card">x</div>'; }); await p.waitForTimeout(80); return p.evaluate(() => sumFS.textContent.replace(/^\S+\s(Final screen: )?/, '')); };
  // the real case: Electrode, Omega Ruby, with a search
  await set(p, 'game', '6'); await set(p, 'kind', 'stat'); await set(p, 'seed', '1A2B3C4D');
  ok(await pick6('OR', 101, null), 'picked Electrode (OR)');
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => sumFS.textContent) === '📺 Final screen: Voltorb, Electrode', 'results show: ' + await p.evaluate(() => sumFS.textContent));
  await p.evaluate(() => sumFS.scrollIntoView({ block: 'center' })); await p.tap('#sumFS'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => pnl.classList.contains('on') && document.querySelector('#pBody .fst').textContent === 'Voltorb, Electrode' && /No dialogue/.test(pBody.textContent) || /Voltorb/.test(document.querySelector('#pBody .fst').textContent)), 'tap opens the Voltorb, Electrode final screen');
  await p.tap('#pClose'); await p.waitForTimeout(450);
  const cases = [];
  ok(await pick6('X', 150, null), 'picked Mewtwo (X)'); cases.push(['Mewtwo (X)', 'Mewtwo', await btn()]);
  await pick6('AS', 483, null); cases.push(['Dialga (AS)', 'Soaring legends', await btn()]);
  await pick6('OR', 243, null); cases.push(['Raikou (OR)', 'Portal (Hoopa Ring)', await btn()]);
  await pick6('OR', 381, true); cases.push(['Latios gift (OR)', 'Storyline Latios / Latias', await btn()]);
  await pick6('OR', 380, false); cases.push(['Latias (OR)', 'Eon Ticket Latios / Latias', await btn()]);
  await pick6('Y', 1, null); cases.push(['Bulbasaur (Y)', 'Kanto starters', await btn()]);
  await set(p, 'kind', 'horde'); cases.push(['Horde', 'Horde', await btn()]);
  await set(p, 'kind', 'egg'); await set(p, 'acc', '1'); cases.push(['Egg accept', 'Eggs: accepting', await btn()]);
  await set(p, 'acc', '0'); cases.push(['Egg reject', 'Eggs: rejecting', await btn()]);
  await set(p, 'game', '7'); await set(p, 'kind', 'stat');
  ok(await pick7('usun', 101), 'picked Electrode (Ultra Sun)'); cases.push(['Electrode (US)', 'Electrode', await btn()]);
  await pick7('usun', 785); cases.push(['Tapu Koko', 'Tapus', await btn()]);
  await pick7('sun', 731); cases.push(['Pikipek (Sun)', 'Pikipek', await btn()]);
  await set(p, 'kind', 'fish7'); cases.push(['Gen 7 fishing', 'Fishing (timer user)', await btn()]);
  await set(p, 'kind', 'sos'); cases.push(['SOS (no entry)', 'Final screens', await btn()]);
  for (const [what, want, got] of cases) ok(got === want, what + ' → ' + got);
  // no entry: opens the list; the list shows the suggestion when there is one
  await p.evaluate(() => sumFS.scrollIntoView({ block: 'center' })); await p.tap('#sumFS'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => pnl.classList.contains('on') && !!document.getElementById('fsQ')), 'no entry: opens the Final Screen list');
  await p.tap('#pClose'); await p.waitForTimeout(450);
  await set(p, 'kind', 'stat'); await pick7('usun', 101);
  await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#fsB'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /For your current search/.test(pBody.textContent) && document.querySelector('.fsSug .frow').textContent === 'Electrode'), 'menu Final Screen list starts with the current search');
  await p.tap('.fsSug .frow'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector('#pBody .fst').textContent === 'Electrode'), '  and it opens that entry');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
