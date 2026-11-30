// Frame range: last frame = first + 10,000 by default, and the "Next 10,000 frames" button: node tools/smoke35.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
const ft = p => p.evaluate(() => [+from.value, +to.value]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rng-layout-v1', 'all'); }); await p.reload(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !eggsMode() || +to.value <= 500), 'fresh load: Gen 7 "eggs to list" stays small (' + await p.evaluate(() => to.value) + ')');
  await set(p, 'game', '6'); await set(p, 'kind', 'horde');
  ok(JSON.stringify(await ft(p)) === '[0,10000]', 'horde: 0 – 10000');
  await set(p, 'game', '7'); await set(p, 'kind', 'wild');
  let r = await ft(p); ok(r[0] > 0 && r[1] === r[0] + 10000, 'Gen 7 wild: start frame ' + r[0] + ' → last ' + r[1]);
  await p.fill('#from', '5000'); r = await ft(p); ok(r[1] === 15000, 'typing first frame 5000 → last 15000');
  await p.fill('#to', '7000'); await p.fill('#from', '6000'); r = await ft(p); ok(r[1] === 7000, 'a last frame you typed (7000) is kept when first frame becomes 6000');
  await p.fill('#from', '8000'); r = await ft(p); ok(r[1] === 18000, 'first frame past it (8000) → last 18000');
  await set(p, 'kind', 'egg'); await set(p, 'mode', 'eggs'); r = await ft(p);
  ok(r[1] === 100 && await p.evaluate(() => toL.textContent) === 'Eggs to list', 'Gen 7 eggs mode: 100 eggs');
  await set(p, 'mode', 'frame'); r = await ft(p); ok(r[1] === r[0] + 10000, 'Gen 7 egg frame mode: first + 10000');
  // next 10,000 button: capped list (no filters) continues after the last result
  await set(p, 'game', '6'); await set(p, 'kind', 'horde'); await set(p, 'seed', '1A2B3C4D'); await set(p, 'ext', true);
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  let bt = await p.evaluate(() => { const b = document.getElementById('further'); return b && b.textContent; });
  const lastF = await p.evaluate(() => Math.max(...[...document.querySelectorAll('#out .card')].map(c => +((c.textContent.match(/Frame (\d+)/) || [0, -1])[1]))));
  ok(bt === 'Next 10,000 frames (' + lastF.toLocaleString('en-US') + ' – ' + (lastF + 9999).toLocaleString('en-US') + ')', 'capped horde list: ' + bt + ' (last result frame ' + lastF + ')');
  await p.evaluate(() => further.scrollIntoView({ block: 'center' })); await p.tap('#further'); await p.waitForTimeout(900);
  r = await ft(p); ok(r[0] === lastF && r[1] === lastF + 9999, 'tap: searched ' + r.join(' – '));
  ok(await p.evaluate(() => /Frame (\d+)/.exec(document.querySelector('#out .card').textContent)[1]) == lastF, '  first result is at that frame');
  // filtered (not capped): continues after the searched range
  await set(p, 'from', '0'); await set(p, 'to', '10000'); await set(p, 'fNat', '3');
  await p.evaluate(() => { document.querySelectorAll('#minIVs input[type=number]').forEach(x => x.value = 31); }); await set(p, 'ext', false);
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  bt = await p.evaluate(() => { const b = document.getElementById('further'); return b && b.textContent; });
  ok(bt === 'Next 10,000 frames (10,001 – 20,000)', 'not capped: ' + bt);
  await p.evaluate(() => { document.querySelectorAll('#minIVs input[type=number]').forEach(x => x.value = 0); }); await set(p, 'fNat', '-1');
  // Gen 7 eggs mode: no frame button
  await set(p, 'game', '7'); await set(p, 'kind', 'egg'); await set(p, 'mode', 'eggs'); await set(p, 'seed', '1A2B3C4D,11111111,22222222,33333333');
  await p.evaluate(() => run()); await p.waitForTimeout(700);
  ok(await p.evaluate(() => !document.getElementById('further')), 'Gen 7 "eggs to list": no frame button');
  // remembered after reload
  await set(p, 'game', '6'); await set(p, 'kind', 'horde'); await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true)); await p.fill('#from', '2000'); await p.fill('#to', '2500'); await p.evaluate(() => save());
  await p.reload(); await p.waitForTimeout(800); r = await ft(p); ok(r[0] === 2000 && r[1] === 2500, 'range restored after reload ' + r.join(' – '));
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
