// Gen 7 egg shortest path (v81): node tools/smoke42.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  await c.addInitScript("localStorage.setItem('rng-layout-v1','all')");
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(600);
  const set = (id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
  await set('game', '7'); await set('kind', 'egg'); await set('seed', '11111111,22222222,33333333,44444444'); await set('charm', true); await set('mode', 'frame'); await set('from', '300'); await set('to', '400');
  await p.evaluate(() => run()); await p.waitForTimeout(1200);
  const tf = await p.evaluate(() => { const b = document.querySelector('#out .card button[data-path]'); return b ? b.dataset.path : null; });
  ok(!!tf, 'frame-range egg cards have “Shortest path here” (' + tf + ')');
  await p.locator('#out .card button[data-path]').first().scrollIntoViewIfNeeded(); await p.locator('#out .card button[data-path]').first().tap(); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => ({ mode: mode.value, to: to.value, toL: toL.textContent, from: getComputedStyle(fromBox).display, steps: document.querySelectorAll('#out .epath li').length, cards: document.querySelectorAll('#out .card').length,
    head: (document.querySelector('#out .card .big') || {}).textContent, msg: msg.textContent, sum: (document.querySelector('#out .epath p') || {}).textContent }));
  ok(r.mode === 'path' && r.to === tf && r.toL === 'Target frame' && r.from === 'none', 'switches to Shortest path with Target frame ' + r.to);
  ok(r.steps >= 2 && r.cards === 1 && r.head === 'Frame ' + tf && /^Shortest path to frame/.test(r.msg), 'shows the steps and the target egg card (' + r.sum + ')');
  // the listed steps really lead to the target: replay them with the frames each accepted egg uses
  ok(await p.evaluate(T => { const o = { gp: GP[+ratio.value] || 0, nido: nido.checked, mi: +mi.value, fi: +fi.value, inhAb: fd.checked ? +mab.value : +fab.value, mIV: ivs('mIVs'), fIV: ivs('fIVs'), homog: homog.checked, fDitto: fd.checked, tsv: -1, trv: 0, charm: true, mm: mm.checked };
    const eggs = search(parseSeed(seed.value), o, PASS_ALL, 'frame', 0, +T, 1e9); let f = 0;
    for (const li of document.querySelectorAll('#out .epath li')) { const t = li.textContent; let m;
      if ((m = t.match(/^Reject (\d+) egg/))) f += +m[1]; else if ((m = t.match(/^Accept the egg at frame (\d+)/))) { if (+m[1] !== f) return false; f += eggs[f].used; } else if (/^Accept the target egg/.test(t)) return f === +T; }
    return false; }, tf), 'replaying the steps lands exactly on frame ' + tf);
  ok(await p.evaluate(() => !document.querySelector('#furtherBox button')), 'no “Next 10,000 frames” in path mode');
  await set('to', '99999'); await p.evaluate(() => run()); await p.waitForTimeout(500);
  ok(/up to 30,000/.test(await p.evaluate(() => msg.textContent)), 'a target over 30,000 is explained');
  // v81 main RNG egg PID (no Shiny Charm / Masuda)
  await set('mode', 'frame');
  ok(await p.evaluate(() => getComputedStyle(me7Box).display === 'none'), 'Main RNG egg option hidden with Shiny Charm on');
  await set('charm', false); await set('mm', false);
  ok(await p.evaluate(() => getComputedStyle(me7Box).display !== 'none' && getComputedStyle(me7Opts).display === 'none'), 'shown without Shiny Charm / Masuda');
  await set('me7', true);
  ok(await p.evaluate(() => getComputedStyle(me7Opts).display !== 'none' && from.value === '418' && to.value === '10418' && mode.disabled && me7npc.value === '4' && me7delay.value === '38'), 'ticking it: seed, game, 4 NPCs, delay 38, frames from 418');
  await set('me7ver', 'usum');
  ok(await p.evaluate(() => from.value === '478'), 'Ultra Sun / Ultra Moon start at frame 478');
  await set('me7seed', 'ABCD1234'); await set('to', '700'); await set('fShiny', false);
  await p.evaluate(() => run()); await p.waitForTimeout(1200);
  const m1 = await p.evaluate(() => ({ cards: document.querySelectorAll('#out .card').length, head: (document.querySelector('#out .epath') || {}).textContent || '', pid: (document.querySelector('#out .card .meta + .meta') || {}).textContent || '' }));
  ok(m1.cards > 100 && /The egg \(next egg from your egg seed\)/.test(m1.head) && /PID [0-9A-F]{8} · PSV \d{4}/.test(m1.pid), 'lists main RNG frames with PID / PSV and the egg from the egg seed (' + m1.cards + ' frames)');
  const psv = await p.evaluate(() => +document.querySelectorAll('#out .card .meta + .meta')[7].textContent.match(/PSV (\d+)/)[1]);
  await set('tsv', String(psv)); await set('fShiny', true); await p.evaluate(() => run()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => document.querySelectorAll('#out .card.shiny').length >= 1 && document.querySelectorAll('#out .card').length === document.querySelectorAll('#out .card.shiny').length), 'with your TSV and Shiny only: the shiny PID frames (TSV ' + psv + ')');
  await set('fShiny', false); await set('tsv', ''); await set('me7', false);
  ok(await p.evaluate(() => getComputedStyle(me7Opts).display === 'none' && !mode.disabled), 'unticking goes back to the egg modes');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
