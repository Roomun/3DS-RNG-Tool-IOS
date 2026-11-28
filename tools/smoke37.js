// v66 UI round: filters open on step 3 + chips, horde cards per frame, compact list, catch rate from a result: node tools/smoke37.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  // 1. step 3 opens the filters; active filters show as chips
  await p.evaluate(() => setStep(3)); await p.waitForTimeout(300);
  ok(await p.evaluate(() => fShiny.closest('details').open && fShiny.offsetParent !== null), 'step 3 shows the filters open');
  await set(p, 'game', '6'); await set(p, 'kind', 'horde'); await set(p, 'seed', '1A2B3C4D'); await set(p, 'fNat', '3');
  await p.evaluate(() => { const n = document.querySelectorAll('#minIVs input[type=number]'); n[0].value = 20; const q = document.querySelector('#minIVs input[data-q="31"][data-i="5"]'); q.checked = true; q.dispatchEvent(new Event('change')); });
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  const chips = await p.evaluate(() => [...document.querySelectorAll('#sumBar .fchip')].map(x => x.textContent));
  ok(chips.includes('Adamant') && chips.includes('HP 20+') && chips.includes('Spe = 31'), 'filter chips: ' + chips.join(' | '));
  await set(p, 'fNat', '-1'); await p.evaluate(() => { document.querySelectorAll('#minIVs input[type=number]').forEach(x => x.value = 0); document.querySelectorAll('#minIVs input[data-q]').forEach(x => { x.checked = false; x.dispatchEvent(new Event('change')); }); });
  // 2. hordes: one card per frame with 5 rows; Missed? opens with position "don't know"; 🎯 per row opens the calculator for that Pokémon
  await p.evaluate(() => setStep(2)); await set(p, 'hver', 'or'); await set(p, 'harea', '222:0'); await p.evaluate(() => document.querySelector('#hlist .htb[data-t="3"]').click());
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  const hc = await p.evaluate(() => [...document.querySelectorAll('#out .card')].slice(0, 3).map(c => [c.querySelectorAll('.hrow').length, (c.innerText.match(/Frame (\d+)/) || [])[1]]));
  ok(hc.length && hc.every(x => x[0] === 5) && new Set(hc.map(x => x[1])).size === hc.length, 'one card per frame with 5 rows: ' + JSON.stringify(hc));
  ok(await p.evaluate(() => /Minun horde · Lv 6/.test(document.querySelector('#out .card .top').textContent) && [...document.querySelector('#out .card').querySelectorAll('.hrow .hrh span')].filter(x => /Plusle/.test(x.textContent)).length === 1), 'mixed horde: title + the Plusle row named');
  const r3 = await p.evaluate(() => { const r = document.querySelectorAll('#out .card')[0].querySelectorAll('.hrow')[2]; return [r.querySelector('.ccb').dataset.sp, r.querySelector('.stats div').innerText.replace(/\D/g, '')]; });
  await p.evaluate(() => document.querySelectorAll('#out .card')[0].querySelectorAll('.hrow')[2].querySelector('.ccb').scrollIntoView({ block: 'center' }));
  await p.tap('#out .card:first-child .hrow:nth-of-type(3) .ccb').catch(async () => p.evaluate(() => document.querySelectorAll('#out .card')[0].querySelectorAll('.hrow')[2].querySelector('.ccb').click()));
  await p.waitForTimeout(300);
  ok(await p.evaluate(([sp, iv]) => pnl.classList.contains('on') && ccS.value === (sp === '311' ? 'Plusle' : 'Minun') && ccIV.value === iv && ccL.value === '6' && ccG.value === 'oras', r3), 'row 🎯 opens Catch rate with that Pokémon, Lv 6 and its HP IV (' + r3.join(', ') + ')');
  await p.evaluate(() => pClose.click()); await p.waitForTimeout(450);
  // 3. compact list: toggle, smaller cards, tap to open, remembered
  const h0 = await p.evaluate(() => document.querySelector('#out .card').getBoundingClientRect().height);
  await p.evaluate(() => sumView.scrollIntoView({ block: 'center' })); await p.tap('#sumView'); await p.waitForTimeout(200);
  const h1 = await p.evaluate(() => document.querySelector('#out .card').getBoundingClientRect().height);
  ok(await p.evaluate(() => out.classList.contains('compact') && sumView.textContent === '▦ Cards') && h1 < h0 * 0.7, 'compact: card ' + Math.round(h0) + ' → ' + Math.round(h1) + ' px');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#out .card .btns')).display === 'none' && getComputedStyle(document.querySelector('#out .card .hrow .meta')).display === 'none'), 'compact hides EC lines and buttons');
  await p.evaluate(() => document.querySelector('#out .card .top').scrollIntoView({ block: 'center' })); await p.tap('#out .card .top'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelector('#out .card').classList.contains('open') && getComputedStyle(document.querySelector('#out .card .btns')).display !== 'none'), 'tapping a compact card opens it');
  await p.reload(); await p.waitForTimeout(700); await p.evaluate(() => run()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => out.classList.contains('compact')), 'compact choice remembered after reload');
  // compact works for other kinds too (stationary): EC line hidden, nature line kept
  await set(p, 'kind', 'stat'); await set(p, 'seed', '1A2B3C4D');
  await p.evaluate(() => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })); sver.value = 'OR'; ev(sver); for (const ci of [...scat.options].map(o => o.value)) { scat.value = ci; ev(scat); for (const pi of [...spoke.options].map(o => o.value)) { spoke.value = pi; ev(spoke); if (curPoke().s === 101) return; } } });
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => { const c = document.querySelector('#out .card'), m = [...c.children].filter(x => x.classList.contains('meta')); return m.every(x => getComputedStyle(x).display === 'none') && /Ability/.test(c.innerText); }), 'compact stationary card: EC hidden, nature line shown');
  await p.evaluate(() => sumView.click()); await p.waitForTimeout(150);
  // 4. stationary card 🎯 Catch rate
  const iv0 = await p.evaluate(() => document.querySelector('#out .card .stats div').innerText.replace(/\D/g, ''));
  await p.evaluate(() => document.querySelector('#out .card .ccb').scrollIntoView({ block: 'center' })); await p.tap('#out .card .ccb'); await p.waitForTimeout(300);
  ok(await p.evaluate(iv => ccS.value === 'Electrode' && ccL.value === String(curPoke().lv) && ccIV.value === iv && /averaged/.test(ccOut.innerText) === false, iv0), 'stationary 🎯: Electrode, its level and HP IV ' + iv0 + ' (no IV averaging)');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
