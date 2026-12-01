// v90 several natures in the filter: the Nature button opens a 5x5 chart (rows raised stat, columns lowered stat), tap several;
// searches keep exactly the frames with one of them; chips, saving and old single values keep working.
// node tools/smoke44.js [index.html]   (IOS=1 for the iPhone switch path)
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  await set(p, 'game', '6'); await set(p, 'kind', 'stat'); await set(p, 'seed', '1A2B3C4D'); await set(p, 'from', '0'); await set(p, 'to', '140');
  await p.evaluate(() => setStep(3, true)); await p.waitForTimeout(300);
  // the chart
  await p.evaluate(() => document.getElementById('fNatB').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await p.tap('#fNatB'); await p.waitForTimeout(450);
  ok(await p.evaluate(() => !natGrid.hidden && fNatB.getAttribute('aria-expanded') === 'true' && natGrid.querySelectorAll('.nb').length === 25 &&
    natGrid.querySelector('.nb[data-n="3"]').textContent === 'Adamant' && natGrid.querySelector('.nb[data-n="13"]').title === 'Jolly (+Spe −SpA)' && natGrid.querySelectorAll('.nb.neu').length === 5), 'Nature opens a 5x5 chart (+raised / −lowered, 5 neutral natures)');
  await p.tap('#natGrid .nb[data-n="3"]'); await p.waitForTimeout(120); await p.tap('#natGrid .nb[data-n="13"]'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => fNat.value === '3,13' && fNatL.textContent === 'Adamant, Jolly' && [...natGrid.querySelectorAll('.nb.on')].map(b => b.dataset.n).join() === '3,13' && natGrid.querySelector('.nb[data-n="3"]').getAttribute('aria-pressed') === 'true'), 'tapping Adamant and Jolly selects both');
  await p.tap('#natGrid .nb[data-n="10"]'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => fNat.value === '3,10,13' && fNatL.textContent === '3 natures'), 'a third one: “3 natures”');
  await p.tap('#natGrid .nb[data-n="10"]'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => fNat.value === '3,13'), 'tapping again removes it');
  await p.tap('#natDone'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => natGrid.hidden && fNatB.getAttribute('aria-expanded') === 'false'), 'Done closes the chart');
  // searching: exactly the frames with one of those natures
  const read = () => p.evaluate(() => { const N = ["Hardy","Lonely","Brave","Adamant","Naughty","Bold","Docile","Relaxed","Impish","Lax","Timid","Hasty","Serious","Jolly","Naive","Modest","Mild","Quiet","Bashful","Rash","Calm","Gentle","Sassy","Careful","Quirky"];
    return [...document.querySelectorAll('#out .card')].map(c => { const t = c.textContent, f = (t.match(/Frame (\d+)/) || [])[1], n = N.find(x => new RegExp('\\b' + x + '\\b').test(t)); return f + ':' + n; }); });
  await p.evaluate(() => run()); await p.waitForTimeout(900); const two = await read();
  await set(p, 'fNat', '-1'); await p.evaluate(() => run()); await p.waitForTimeout(900); const all = await read();
  const want = all.filter(x => /:(Adamant|Jolly)$/.test(x));
  ok(all.length > 50 && all.length < 150 && two.length && JSON.stringify(two) === JSON.stringify(want), 'with Adamant + Jolly the search keeps exactly the ' + want.length + ' of ' + all.length + ' frames that have one of them');
  await set(p, 'fNat', '3,13'); await p.evaluate(() => run()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => [...document.querySelectorAll('#sumBar .fchip')].some(x => x.textContent === 'Adamant / Jolly')), 'the results bar shows “Adamant / Jolly”');
  // engine level: a list, one nature, any
  ok(await p.evaluate(() => { const e = { nature: 13, iv: [0, 0, 0, 0, 0, 0], ever: false }, f = n => Object.assign({}, PASS_ALL, { nature: n }); return passes(e, f([3, 13])) && !passes(e, f([3])) && passes(e, f(13)) && !passes(e, f(3)) && passes(e, f(-1)) && passes(Object.assign({}, e, { ever: true }), f([3])); }), 'passes(): list, single nature, any; Everstone eggs pass (their nature is the parent’s)');
  // saved with the page, and old single values still work
  await p.reload(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => fNat.value === '3,13' && fNatL.textContent === 'Adamant, Jolly'), 'kept after reloading');
  await set(p, 'fNat', '3');
  ok(await p.evaluate(() => fNatL.textContent === 'Adamant' && natF().join() === '3'), 'a single saved value (old format) still works');
  await p.evaluate(() => setStep(3, true)); await p.evaluate(() => { natGrid.hidden = false; }); await p.evaluate(() => document.getElementById('natAny').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await p.tap('#natAny'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => fNat.value === '-1' && fNatL.textContent === 'Any' && natF() === -1 && !natGrid.querySelector('.nb.on')), 'Any nature clears it');
  ok(await p.evaluate(() => [...document.querySelectorAll('#natGrid .nb')].every(b => b.scrollWidth <= b.clientWidth + 1)), 'no nature name is cut off at 390 px');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
