// v93 Pokémon icons from PokéSprite's Gen 8 set: every key has a regular and a shiny icon, cropped to the drawing; fitSpr draws
// each one at up to 2x (1x on the target cards), bottom-centred, and the slot keeps its size. node tools/smoke45.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  const t = await p.evaluate(() => ({ n: Object.keys(SP8).length, ns: Object.keys(SP8S).length, k7: Object.keys(PS).length, k6: Object.keys(PS6).length,
    shiny: Object.keys(PS).every(k => PSS[k]) && Object.keys(PS6).every(k => PSS6[k]), dims: Object.keys(SP8).map(k => [k, pngWH('base64,' + SP8[k]), pngWH('base64,' + SP8S[k])]) }));
  ok(t.n === 414 && t.ns === 414 && t.k7 === 173 && t.k6 === 250, 'icons: ' + t.n + ' regular + ' + t.ns + ' shiny; ' + t.k7 + ' Gen 7 keys (PS), ' + t.k6 + ' Gen 6 keys (PS6)');
  ok(t.shiny, 'every Pokémon now has its shiny icon too');
  ok(t.dims.every(([k, d, s]) => d && s && d[0] <= 68 && d[1] <= 56 && d[0] > 4 && d[1] > 4), 'every icon is a PNG of at most 68x56 (cropped to the drawing)');
  const big = t.dims.filter(([k, d]) => d[0] > 33 || d[1] > 30).map(x => x[0]);
  ok(['716', '249', '250', '382', '384'].every(k => big.includes(k)), 'Gen 8 art: Xerneas, Lugia, Ho-Oh, Kyogre, Rayquaza are larger than the old 33x30 icons (' + big.length + ' larger in all)');
  ok(await p.evaluate(() => [2789, 2793, 6885, 'm0', 'm6', 2067].every(k => SP8[k] && SP8S[k])), 'forms: Oricorio, Lycanroc Midnight, Minior cores, Alolan Rattata');
  // fitted into their slots. Off-screen result cards skip rendering (content-visibility:auto, v82), and newer Chromium (CI's 153)
  // gives their icons no size at all, so measure every card as if it were on screen, like smoke31 does
  await p.addStyleTag({ content: '#out .card{content-visibility:visible!important}' });
  const fit = sel => p.evaluate(sel => [...document.querySelectorAll(sel)].map(i => { const r = i.getBoundingClientRect(), cs = getComputedStyle(i), d = pngWH(i.getAttribute('src')),
    cw = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ch = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const pc = getComputedStyle(i.parentElement);
    return { w: Math.round(r.width), h: Math.round(r.height), k: cw / d[0], k2: ch / d[1], pb: cs.paddingBottom, pl: parseFloat(cs.paddingLeft), pr: parseFloat(cs.paddingRight),
      rw: +r.width.toFixed(2), rh: +r.height.toFixed(2), sw: i.style.width, sh: i.style.height, png: d.join('x'), par: i.parentElement.className + ' ' + pc.display + ' ' + Math.round(i.parentElement.getBoundingClientRect().width), fl: cs.flex, mw: cs.maxWidth, src: (i.getAttribute('src') || '').slice(0, 30) }; }), sel);
  const why = (f, good) => { const bad = f.filter(x => !good(x)); return bad.length ? ' | ' + bad.length + ' off, e.g. ' + JSON.stringify(bad.slice(0, 2)) + ' ua ' + p.context().browser().version() : ''; };
  await set(p, 'game', '7'); await set(p, 'kind', 'wild'); await set(p, 'seed', '1A2B3C4D');
  await p.evaluate(() => { const a = document.getElementById('warea'); a.value = [...a.options].map(o => o.value).find(v => v); a.dispatchEvent(new Event('change', { bubbles: true })); setStep(3, true); });
  await p.waitForTimeout(300);
  let f = await fit('#slotsBox img.spr-s');
  ok(f.length === 10 && f.every(x => x.w === 50 && x.h === 45 && x.k <= 2.001 && Math.abs(x.k - x.k2) < 0.01 && x.pb === '0px' && Math.abs(x.pl - x.pr) < 0.01), 'slot list: 10 icons, each in its 50x45 slot, ≤ 2x, even scale, bottom-centred');
  await p.evaluate(() => run()); await p.waitForTimeout(1200); await p.evaluate(() => setStep(4, true)); await p.waitForTimeout(600);
  f = await fit('#out .card img.spr');
  { const good = x => x.w === 66 && x.h === 60 && x.k <= 2.001 && x.pb === '0px'; ok(f.length > 10 && f.every(good), 'result cards: icons in their 66x60 slot at ≤ 2x, bottom-aligned (' + f.length + ')' + why(f, good)); }
  await set(p, 'game', '6'); await set(p, 'kind', 'stat'); await set(p, 'seed', '1A2B3C4D'); await p.evaluate(() => run()); await p.waitForTimeout(1200);
  f = await fit('#out .card img.spr');
  { const good = x => x.w === 66 && x.h === 60 && x.k < 2 && x.k > 1; ok(f.length && f.every(good), 'a big Gen 8 icon (Xerneas) shrinks to fit its slot (' + (f[0] && f[0].k.toFixed(2)) + 'x)' + why(f, good)); }
  await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(300);
  f = await fit('#cards .kc img');
  ok(f.length >= 5 && f.every(x => x.k <= 1.001), 'target cards: icons at most 1x, as before');
  // credits
  await p.tap('#toolFab'); await p.waitForTimeout(700); await p.tap('#hlpB'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /Pokémon icons: PokéSprite \(msikma\), Gen 8/.test(document.getElementById('pBody').textContent)), 'Help credits PokéSprite');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
