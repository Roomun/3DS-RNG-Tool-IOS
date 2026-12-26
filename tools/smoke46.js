// v94 the seed and setup stay when the target changes: one seed per format (Gen 6 initial seed, Gen 7 initial seed, Gen 7 egg
// seed, Gen 6 ID RNG state), trainer fields untouched, the user's own frame range kept within a game. node tools/smoke46.js
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  const type = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = ''; e.focus(); }, [id, v]); await p.keyboard.type(String(v)); await p.evaluate(id => document.getElementById(id).dispatchEvent(new Event('change', { bubbles: true })), id); };
  // like the user: pick the game and the kind on the Target step
  const pick = async (g, k) => { await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(150);
    if (g) { await p.evaluate(g => document.querySelector('#cards .seg button[data-g="' + g + '"]').click(), g); await p.waitForTimeout(150); }
    if (k) { await p.evaluate(k => document.querySelector('#cards .kc[data-k="' + k + '"]').click(), k); await p.waitForTimeout(700); } };
  const v = () => p.evaluate(() => ({ seed: seed.value, from: from.value, to: to.value, tsv: tsv.value, tid: tid.value, charm: charm.checked, kind: kind.value, game: game.value }));
  await pick('6', 'stat');
  await p.evaluate(() => setStep(2, true));
  await type('seed', '1A2B3C4D'); await type('tsv', '1234'); await type('tid', '54321'); await type('from', '500'); await type('to', '3000');
  await p.evaluate(() => { charm.checked = true; charm.dispatchEvent(new Event('change', { bubbles: true })); });
  let s = await v();
  ok(s.seed === '1A2B3C4D' && s.from === '500' && s.to === '3000', 'Gen 6 stationary: seed, trainer and range filled in');
  await pick(null, 'horde'); s = await v();
  ok(s.kind === 'horde' && s.seed === '1A2B3C4D' && s.tsv === '1234' && s.tid === '54321' && s.charm, 'on to hordes: the seed and trainer info stay');
  ok(s.from === '500' && s.to === '3000', 'and the range you set stays too (500–3000)');
  await pick(null, 'dex'); s = await v();
  ok(s.seed === '1A2B3C4D' && s.from === '500', 'DexNav: still the same seed and range');
  // the Gen 6 ID RNG uses another format: its own (empty) field, then back
  await pick(null, 'id'); s = await v();
  ok(s.seed === '' && s.from === '0', 'Gen 6 ID RNG (TinyMT state, another format): its own empty seed and default range');
  await type('seed', '11111111,22222222,33333333,44444444');
  await pick(null, 'horde'); s = await v();
  ok(s.seed === '1A2B3C4D', 'back to hordes: the initial seed comes back');
  await pick(null, 'id'); s = await v();
  ok(s.seed === '11111111,22222222,33333333,44444444', 'and the ID RNG gets its own state back');
  // Gen 7: its own initial seed; eggs use the egg seed
  await pick('7', 'stat'); s = await v();
  ok(s.game === '7' && s.seed === '' && s.tsv === '1234', 'Gen 7 (another game): no Gen 6 seed carried over, trainer info stays');
  ok(s.from === '418' || s.from === '478', 'and Gen 7 stationary starts at its own default frame (' + s.from + ')');
  await type('seed', 'ABCDEF12');
  await pick(null, 'wild'); s = await v();
  ok(s.seed === 'ABCDEF12', 'Gen 7 stationary → wild: seed stays');
  await pick(null, 'egg'); s = await v();
  ok(s.seed === '', 'Gen 7 eggs (egg seed, four words): its own field');
  await type('seed', '1,2,3,4');
  await pick(null, 'sos'); s = await v();
  ok(s.seed === 'ABCDEF12', 'SOS: the Gen 7 initial seed is back');
  ok(s.to !== '100' && +s.to === +s.from + 10000, 'coming from “eggs to list”, the range is a frame range again (' + s.from + '–' + s.to + ')');
  await pick(null, 'egg'); s = await v();
  ok(s.seed === '1,2,3,4', 'Gen 7 eggs: the egg seed is back');
  // kept with the page
  await p.reload(); await p.waitForTimeout(700); s = await v();
  ok(s.seed === '1,2,3,4', 'after reloading the egg seed is still there');
  await pick(null, 'stat'); s = await v();
  ok(s.seed === 'ABCDEF12', 'and switching after a reload still brings back the right seed');
  await pick('6', 'horde'); s = await v();
  ok(s.seed === '1A2B3C4D', 'back on Gen 6: the Gen 6 seed');
  // seeds the app puts in are filed too (Seed here, profiles)
  await p.evaluate(() => { seed.value = 'CAFEBABE'; }); await pick(null, 'stat'); s = await v();
  ok(s.seed === 'CAFEBABE', 'a seed put in by the app (Scan, Seed here, a profile) is kept as well');
  // the default range still follows the kind when you never changed it
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(600);
  await pick('7', 'stat'); const d1 = await v(); await pick(null, 'id'); const d2 = await v();
  ok(+d2.from === +(await p.evaluate(() => idver.value)) && d2.from !== d1.from, 'untouched ranges still follow the kind (stationary ' + d1.from + ', ID RNG ' + d2.from + ')');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
