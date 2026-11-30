// Catch rate calculator: node tools/smoke36.js [index.html]
// Compares the page with an independent implementation of the published Gen VI/VII formula (Dragonfly Cave, Gen VI/VII
// capture mechanics) without the 1/4096 rounding, plus exact checks of ball rules, and the UI.
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
// reference: X = ((3M - 2H) * C * B / 3M) * S * O (max 255); Y = floor(65536 / (255/X)^(3/16)); CC = floor(min(255,X) * P / 6)
function ref(m, h, C, B, S, O, P) {
  const X = Math.min(255, ((3 * m - 2 * h) * C * B / (3 * m)) * S * O); if (X <= 0) return 0;
  const q = Math.min(1, Math.floor(65536 / Math.pow(255 / X, 3 / 16)) / 65536), cc = Math.min(1, Math.floor(X * P / 6) / 256);
  return cc * q + (1 - cc) * Math.pow(q, 4);
}
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rng-layout-v1', 'all'); }); await p.reload(); await p.waitForTimeout(600);
  const base = { game: 'oras', g7: false, sp: 101, lv: 40, pct: 100, hp1: false, status: 'none', turn: 1, hpiv: 20, dark: false, water: false, caught: false, fish: false, love: false, yourLv: 50, dex: 2, opow: 1 };
  const R = async o => { const rs = await p.evaluate(c => catchResults(c), Object.assign({}, base, o)); const m = {}; rs.forEach(r => m[r.id] = r); return m; };
  // Electrode (catch rate 60, base HP 60), Lv 40, HP IV 20 → max HP = floor((120+20)*40/100)+50 = 106
  let r = await R({});
  const M = 106, P1 = 1;
  ok(Math.abs(r.ultra.p - ref(M, M, 60, 2, 1, 1, P1)) < 0.003, 'Electrode full HP, Ultra Ball: ' + (r.ultra.p * 100).toFixed(2) + '% (reference ' + (ref(M, M, 60, 2, 1, 1, P1) * 100).toFixed(2) + '%)');
  ok(r.master.p === 1, 'Master Ball 100%');
  ok(r.quick.b === 5 && !r.quick.off, 'Quick Ball 5× on turn 1');
  r = await R({ turn: 2 }); ok(r.quick.b === 1 && !!r.quick.off, 'Quick Ball 1× on turn 2');
  r = await R({ turn: 11 }); ok(Math.abs(r.timer.b - 4) < 1e-9, 'Timer Ball 4× on turn 11 (' + r.timer.b + ')');
  r = await R({ lv: 20 }); ok(Math.abs(r.nest.b - 2.1) < 1e-9, 'Nest Ball 2.1× at level 20');
  r = await R({ dark: true }); const r7 = await R({ dark: true, game: 'usum', g7: true });
  ok(r.dusk.b === 3.5 && r7.dusk.b === 3, 'Dusk Ball 3.5× in Gen 6, 3× in Gen 7');
  const k6 = await R({ sp: 129 }), k7 = await R({ sp: 129, game: 'usum', g7: true }); ok(k6.net.b === 3 && k7.net.b === 3.5, 'Net Ball on Magikarp: 3× Gen 6, 3.5× Gen 7');
  ok(!('beast' in k6) && !('heavy' in k6) && 'beast' in k7, 'Gen 6 lists no Beast/Apricorn balls, Gen 7 does');
  const ub = await R({ sp: 799, lv: 65, game: 'usum', g7: true }); ok(Math.abs(ub.ultra.b - 410 / 4096) < 1e-12 && ub.beast.b === 5, 'Guzzlord: Ultra Ball 0.1×, Beast Ball 5×');
  const bel6 = await R({ sp: 374, lv: 10, game: 'sm', g7: true }), bel7 = await R({ sp: 374, lv: 10, game: 'usum', g7: true });
  ok(bel6.heavy.p === 0 && bel7.heavy.p > 0, 'Heavy Ball on Beldum: 0% in Sun/Moon, above 0 in Ultra Sun/Moon (' + bel7.heavy.p.toExponential(2) + ')');
  const ky6 = await p.evaluate(() => [catchResults({ game: 'xy', g7: false, sp: 382, lv: 45, pct: 100, hp1: false, status: 'none', turn: 1, hpiv: 31, dex: 2, opow: 1, yourLv: 1 }), catchResults({ game: 'oras', g7: false, sp: 382, lv: 45, pct: 100, hp1: false, status: 'none', turn: 1, hpiv: 31, dex: 2, opow: 1, yourLv: 1 })].map(l => l.find(x => x.id === 'ultra').p));
  ok(ky6[0] > ky6[1], 'Kyogre easier in X/Y (catch rate 5) than in OR/AS (3)');
  r = await R({ dex: 0 }); ok(r.ultra.crit === 0, 'no critical captures with 30 or fewer caught');
  // a wide sweep against the reference (no 1/4096 rounding: small differences allowed)
  let worst = 0, n = 0;
  for (const [sp, cr, hp] of [[101, 60, 60], [129, 255, 20], [382, 3, 100], [25, 190, 35], [143, 25, 160]]) for (const lv of [5, 30, 70]) for (const pct of [100, 50, 10]) for (const status of ['none', 'slp', 'par']) for (const dex of [0, 2, 5]) {
    const o = { sp, lv, pct, status, dex, hpiv: 15 }, rr = await R(o), m = Math.floor((2 * hp + 15) * lv / 100 + lv + 10), h = Math.max(1, Math.round(m * pct / 100));
    for (const [id, B] of [['poke', 1], ['great', 1.5], ['ultra', 2]]) { const d = Math.abs(rr[id].p - ref(m, h, cr, B, { none: 1, slp: 2.5, par: 1.5 }[status], 1, [0, 0.5, 1, 1.5, 2, 2.5][dex])); worst = Math.max(worst, d); n++; }
  }
  ok(worst < 0.005, n + ' cases vs the reference formula: largest difference ' + (worst * 100).toFixed(3) + ' percentage points');
  // UI: menu entry, results sorted best first; results-bar button fills in the hunted Pokémon
  await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#ccB'); await p.waitForTimeout(300);
  await set(p, 'ccS', 'Electrode'); await set(p, 'ccL', '40'); await p.waitForTimeout(100);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#ccOut .ccr')].map(r => [r.querySelector('b').textContent, parseFloat(r.querySelector('.ccp b').textContent)]));
  ok(rows.length >= 10 && rows.every((x, i) => i === 0 || rows[i - 1][1] >= x[1] || isNaN(x[1])) && rows[0][0] === 'Master Ball', 'menu: ' + rows.length + ' balls, best first (' + rows.slice(0, 3).map(x => x[0] + ' ' + x[1] + '%').join(', ') + ')');
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#ccOut .ccr')]; return r.length > 10 && r.every(x => { const i = x.querySelector('img.bi'); return i && i.naturalWidth === 20 && i.getBoundingClientRect().width === 40; }); }), 'every ball row has its 20 px icon shown at 2x');
  // v78: matching balls (Legal Matching Pokéballs 2.1): glow + badges on the matching rows
  const MB = (pre) => p.evaluate(pre => { openCatch(pre); const rows = {}; document.querySelectorAll('#ccOut .ccr').forEach(r => { const bw = r.querySelector('.bw'); rows[r.querySelector('b').textContent] = [r.classList.contains('match'), !!(bw && bw.classList.contains('mr')), !!(bw && bw.classList.contains('ms')), (r.querySelector('.mtx') || {}).textContent || '']; });
    return { rows, legend: (document.querySelector('#ccOut .bml') || {}).textContent || '' }; }, pre);
  let mm = await MB({ sp: 1, lv: 5, game: 'usum', shiny: false });
  ok(mm.rows['Great Ball'][1] && mm.rows['Lure Ball'][1] && !mm.rows['Nest Ball'][0] && mm.rows['Friend Ball'][1] && mm.rows['Friend Ball'][3] === 'Matches its colours' && !mm.rows['Poké Ball'][0] && !mm.rows['Premier Ball'][0] && !mm.rows['Ultra Ball'][0] && /✦ matches Bulbasaur’s colours/.test(mm.legend) && /Legal Matching Pokéballs 2\.1/.test(mm.legend),
    'normal Bulbasaur (US/UM): Great, Lure and Friend glow gold (v85: Friend Ball has its own row), no shiny matches shown');
  mm = await MB({ sp: 1, lv: 5, game: 'usum', shiny: true });
  ok(mm.rows['Nest Ball'][2] && !mm.rows['Great Ball'][0] && !mm.rows['Lure Ball'][0] && mm.rows['Friend Ball'][2] && mm.rows['Friend Ball'][3] === 'Matches its shiny colours' && !mm.rows['Poké Ball'][0] && /★ matches shiny Bulbasaur’s colours/.test(mm.legend),
    'shiny Bulbasaur: only Nest and Friend (blue)');
  ok(await p.evaluate(() => document.querySelector('#ccTg .on').dataset.m === 'shi' && document.querySelector('#ccTg [data-m="shi"]').getAttribute('aria-pressed') === 'true'), 'the switch shows ★ Shiny colours');
  ok(await p.evaluate(() => { const bw = document.querySelector('#ccOut .bw.ms'), i = bw.querySelector('.bi');
    return /radial-gradient/.test(getComputedStyle(bw, '::before').backgroundImage) && getComputedStyle(bw, '::before').animationName === 'ballGlow' && getComputedStyle(i).filter === 'none' && i.naturalWidth === 20; }), 'v80: the glow is a circle behind the ball, no CSS filter on the sprite (iPhone drew filtered sprites as nothing)');
  await p.tap('#ccTg [data-m="reg"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#ccOut .ccr')].find(x => x.querySelector('b').textContent === 'Great Ball'); return r.classList.contains('match') && !document.querySelector('#ccOut .bw.ms'); }), 'tapping Normal colours switches to the normal matches');
  mm = await MB({ sp: 1, lv: 5, game: 'oras', shiny: false });
  ok(mm.rows['Great Ball'][1] && !mm.rows['Poké Ball'][0] && !mm.rows['Friend Ball'] && /not in X\/Y\/OR\/AS or this calculator: Friend Ball, Lure Ball/.test(mm.legend), 'Bulbasaur (OR/AS): no Friend Ball row; Friend and Lure listed as not in Gen 6');
  // v85: Premier, Luxury, Heal (and Friend in Gen 7) have their own rows, icons and the Poké Ball's chance
  ok(await p.evaluate(() => { const c = { sp: 1, lv: 5, pct: 100, hp1: false, status: 'none', turn: 1, hpiv: -1, dex: 2, opow: 1, yourLv: 1 }, r = catchResults(Object.assign({ game: 'usum', g7: true }, c)), q = catchResults(Object.assign({ game: 'oras', g7: false }, c)), id = l => l.map(x => x.id);
    return ['premier', 'luxury', 'heal', 'friend'].every(k => id(r).includes(k) && r.find(x => x.id === k).p === r.find(x => x.id === 'poke').p) && ['premier', 'luxury', 'heal'].every(k => id(q).includes(k)) && !id(q).includes('friend'); }),
    'Premier/Luxury/Heal/Friend rows (Friend Gen 7 only), same chance as the Poké Ball');
  mm = await MB({ sp: 19, lv: 5, game: 'usum', shiny: false });
  ok(/Rattata \(Alola\)/.test(mm.legend) && mm.rows['Ultra Ball'][1] && mm.rows['Timer Ball'][1], 'Rattata in US/UM uses the Alolan form’s matches');
  mm = await MB({ sp: 19, lv: 5, game: 'oras', shiny: true });
  ok(!/Alola/.test(mm.legend) && mm.rows['Nest Ball'][2] && !mm.rows['Poké Ball'][0] && /Safari Ball/.test(mm.legend), 'shiny Rattata in OR/AS: Nest, plus the Safari Ball listed');
  await p.evaluate(() => { fShiny.checked = true; }); mm = await MB({ sp: 1, lv: 5, game: 'usum' });
  ok(mm.rows['Nest Ball'][2], 'from the menu with the Shiny filter on: shiny colours');
  await p.evaluate(() => { fShiny.checked = false; }); mm = await MB({ sp: 1, lv: 5, game: 'usum' });
  ok(mm.rows['Great Ball'][1] && !mm.rows['Nest Ball'][0], 'from the menu without it: normal colours');
  await p.evaluate(() => openCatch({ sp: 101, lv: 40, game: 'oras' })); await p.waitForTimeout(100);
  await set(p, 'ccS', 'Electrode'); await set(p, 'ccL', '40'); await p.waitForTimeout(100);
  // v73: HP bar (tap / drag), % field and the 1 HP box
  const second = () => p.evaluate(() => parseFloat(document.querySelectorAll('#ccOut .ccr')[1].querySelector('.ccp b').textContent));
  const bar = () => p.evaluate(() => [+ccH.value, ccFill.className, Math.round(parseFloat(ccFill.style.width) * 48 / 100), ccBar.getAttribute('aria-valuenow'), ccH1.checked]);
  const tr = await (await p.$('#ccTr')).boundingBox(), at = f => [tr.x + tr.width * f, tr.y + tr.height / 2];
  await p.touchscreen.tap(...at(0.75)); await p.waitForTimeout(150);
  let bv = await bar(); const p75 = await second();
  ok(bv[0] === 75 && bv[1] === '' && bv[2] === 36 && bv[3] === '75' && p75 > rows[1][1], 'tap the bar at 3/4: 75%, green, 36 of 48 pixels, chance up (' + rows[1][1] + '% -> ' + p75 + '%) ' + JSON.stringify(bv));
  await p.touchscreen.tap(...at(0.1)); await p.waitForTimeout(150); bv = await bar();
  ok(bv[0] === 10 && bv[1] === 'low', 'tap at 10%: red ' + JSON.stringify(bv));
  await p.mouse.move(...at(0.9)); await p.mouse.down(); for (const f of [0.8, 0.6, 0.45, 0.4]) await p.mouse.move(...at(f)); await p.mouse.up(); await p.waitForTimeout(150); bv = await bar();
  ok(bv[0] === 40 && bv[1] === 'mid', 'drag from 90% to 40%: yellow ' + JSON.stringify(bv));
  ok(await p.evaluate(() => ccOut.textContent.length > 0 && +ccH.value === 40), 'dragging leaves the panel open and the results shown');
  await p.fill('#ccH', '30'); await p.waitForTimeout(100); bv = await bar();
  ok(bv[0] === 30 && bv[2] === 15 && bv[1] === 'mid', 'typing 30 moves the bar to 15 of 48 ' + JSON.stringify(bv));
  await p.fill('#ccH', '250'); await p.dispatchEvent('#ccH', 'change'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => ccH.value === '100'), 'over 100 is read as 100 (as Dragonfly Cave does)');
  await p.focus('#ccBar'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('PageDown');
  ok(await p.evaluate(() => ccH.value === '89'), 'arrow keys move the bar');
  await set(p, 'ccH1', true); await p.waitForTimeout(100); bv = await bar();
  ok(bv[4] && bv[2] === 1 && bv[1] === 'low' && bv[3] === '1', '1 HP box: one pixel, red ' + JSON.stringify(bv));
  const pokeB = () => p.evaluate(() => parseFloat([...document.querySelectorAll('#ccOut .ccr')].find(r => r.querySelector('b').textContent === 'Poké Ball').querySelector('.ccp b').textContent));
  await set(p, 'ccH1', false); const pFull = await pokeB(); await set(p, 'ccH1', true); const p1 = await pokeB(); await set(p, 'ccSt', 'slp'); const p1s = await pokeB();
  ok(p1s > p1 && p1 > pFull, '1 HP + asleep raises the Poké Ball chance (' + pFull + '% -> ' + p1 + '% -> ' + p1s + '%)');
  await p.touchscreen.tap(...at(0.5)); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !ccH1.checked && ccH.value === '50'), 'tapping the bar again unticks 1 HP');
  await p.tap('#pClose'); await p.waitForTimeout(450);
  await set(p, 'game', '6'); await set(p, 'kind', 'stat'); await set(p, 'seed', '1A2B3C4D');
  await p.evaluate(() => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })); sver.value = 'OR'; ev(sver); for (const ci of [...scat.options].map(o => o.value)) { scat.value = ci; ev(scat); for (const pi of [...spoke.options].map(o => o.value)) { spoke.value = pi; ev(spoke); if (curPoke().s === 101) return; } } });
  await p.evaluate(() => run()); await p.waitForTimeout(900);
  await p.evaluate(() => sumCC.scrollIntoView({ block: 'center' })); await p.tap('#sumCC'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => ccS.value === 'Electrode' && ccG.value === 'oras' && +ccL.value === curPoke().lv && document.querySelectorAll('#ccOut .ccr').length > 5), 'results 🎯 button: Electrode, OR/AS, its level (' + await p.evaluate(() => ccL.value) + ') filled in');
  await set(p, 'ccG', 'sm'); ok(await p.evaluate(() => ccOL.textContent === 'Roto Catch' && getComputedStyle(cc7).display !== 'none'), 'Gen 7 shows Roto Catch and Apricorn ball options');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
