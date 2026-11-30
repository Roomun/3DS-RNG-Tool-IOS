// v86 fluid steps: the tab fill flows from the old tab into the new one, a swipe follows the finger (page + tab fill),
// springs back when short, slides out / in when long; sections slide in one after another; opened sections ease in.
// node tools/smoke43.js [index.html]   (IOS=1 for the iPhone switch path)
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  const cdp = await c.newCDPSession(p), W = 390;
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, x1, y, steps = 6, y1 = y) => { await touch('touchStart', x0, y); for (let i = 1; i <= steps; i++) await touch('touchMove', x0 + (x1 - x0) * i / steps, y + (y1 - y) * i / steps); };
  // how much of a tab the accent fill covers, and which edge it is cut from: [fraction, left cut, right cut]
  const clip = (pg, s) => pg.evaluate(s => { const v = getComputedStyle(document.querySelector('#steps button[data-s="' + s + '"]'), '::after').clipPath.replace(/^inset\(|\)$/g, '').split(' ').map(x => parseFloat(x) / 100);
    const [t, r, b, l] = v.length === 1 ? [v[0], v[0], v[0], v[0]] : v.length === 2 ? [v[0], v[1], v[0], v[1]] : v.length === 3 ? [v[0], v[1], v[2], v[1]] : v; return [Math.max(0, 1 - r - l), l, r]; }, s);
  const fill = async s => (await clip(p, s))[0];
  const st = () => p.evaluate(() => document.querySelector('main').dataset.step);
  const tx = () => p.evaluate(() => [...document.querySelectorAll('main > [data-st]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.style.transform));
  // a spot on the page that is not a field: the first visible section heading
  const spot = () => p.evaluate(() => { const s = [...document.querySelectorAll('main > [data-st] summary, main > [data-st] legend')].find(e => e.offsetParent && e.getBoundingClientRect().top > 120); const r = s.getBoundingClientRect(); return r.top + r.height / 2; });

  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(500);
  // 1. tapping a tab: the fill drains out of tab 2 toward tab 3 and fills tab 3 from the left
  await p.tap('#steps button[data-s="3"]'); await p.waitForTimeout(140);
  const mid = [await fill(2), await fill(3)];
  const sides = [await clip(p, 2), await clip(p, 3)];
  ok(mid[0] > 0 && mid[0] < 1 && mid[1] >= 0 && mid[1] < 1, 'mid-way: tab 2 draining (' + mid[0].toFixed(2) + '), tab 3 filling (' + mid[1].toFixed(2) + ')');
  ok(sides[0][1] > 0 && sides[0][2] === 0 && sides[1][1] === 0 && sides[1][2] > 0, 'tab 2 drains toward the right (cut from the left), tab 3 fills from the left (cut from the right)');
  ok(await p.evaluate(() => { const b = document.querySelector('#steps button[data-s="3"]'); return getComputedStyle(b, '::after').content === '"' + b.textContent.trim() + '"' && getComputedStyle(b).color !== getComputedStyle(b, '::after').color; }), 'the fill carries its own light label, so the text reads on both parts');
  await p.waitForTimeout(600);
  ok(await fill(2) === 0 && await fill(3) === 1 && await st() === '3', 'then tab 3 is full and tab 2 empty, step 3 shown');
  // sections slide in one after another
  await p.tap('#steps button[data-s="2"]'); await p.waitForTimeout(30);
  const stag = await p.evaluate(() => [...document.querySelectorAll('main > [data-st]')].filter(e => getComputedStyle(e).display !== 'none').map(e => [getComputedStyle(e).animationName, parseFloat(getComputedStyle(e).animationDelay)]));
  ok(stag.length >= 2 && stag.every((x, i) => x[0] === 'stIn' && (!i || x[1] > stag[i - 1][1])), 'step 2 sections slide in one after another (delays ' + stag.slice(0, 4).map(x => x[1] + 's').join(', ') + ')');
  await p.waitForTimeout(700);

  // 2. a swipe follows the finger: page moves, tab 2 drains as tab 3 fills
  let y = await spot();
  await drag(300, 240, y);
  const t1 = await tx(), f2 = await fill(2), f3 = await fill(3);
  ok(t1.length && t1.every(t => /translateX\(-30(\.0)?px\)/.test(t)), 'mid-swipe the page follows the finger (' + t1[0] + ')');
  ok(Math.abs(f2 - (1 - 60 / (W * .55))) < 0.02 && Math.abs(f3 - 60 / (W * .55)) < 0.02 && await st() === '2', 'mid-swipe the tab fill follows too (tab 2 ' + f2.toFixed(2) + ', tab 3 ' + f3.toFixed(2) + ')');
  // a slow short swipe springs back
  await p.waitForTimeout(800); await touch('touchEnd'); await p.waitForTimeout(450);
  ok(await st() === '2' && (await tx()).every(t => !t) && await fill(2) === 1 && await fill(3) === 0, 'a slow short swipe springs back (step 2, tabs as before)');
  // a long swipe: slides out, step 3 slides in, tab 3 full
  await drag(330, 160, y); await touch('touchEnd'); await p.waitForTimeout(60);
  const out = await tx();
  ok(await st() === '2' && out.every(t => /translateX\(-156px\)/.test(t)), 'a long swipe slides the page out first (' + out[0] + ')');
  await p.waitForTimeout(200);
  ok(await st() === '3', 'then step 3 comes in');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('main')).getPropertyValue('--dx').trim() === '44px' && [...document.querySelectorAll('main > [data-st]')].some(e => getComputedStyle(e).display !== 'none' && getComputedStyle(e).animationName === 'stIn')), 'step 3 slides in from the right');
  await p.waitForTimeout(700);
  ok(await fill(3) === 1 && await fill(2) === 0 && await p.evaluate(() => document.querySelector('#steps button[data-s="3"]').classList.contains('on') && [...document.querySelectorAll('main [data-st]')].every(e => !e.style.transform && !e.style.opacity)), 'tab 3 full, no leftover transforms');
  // swiping right goes back; swiping right on step 1 just rubber-bands
  y = await spot(); await drag(80, 260, y); await touch('touchEnd'); await p.waitForTimeout(900);
  ok(await st() === '2', 'swiping right goes back to step 2');
  await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(300); y = await spot();
  await drag(80, 280, y); const rb = await tx(); await touch('touchEnd'); await p.waitForTimeout(500);
  ok(await st() === '1' && rb.every(t => /translateX\(30(\.0)?px\)/.test(t)) && await fill(1) === 1, 'nothing before step 1: a small rubber band (' + rb[0] + '), stays');
  // vertical scrolling is not a swipe
  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(300); y = await spot();
  await drag(200, 230, y, 6, y - 200); const vt = await tx(); await touch('touchEnd'); await p.waitForTimeout(300);
  ok(vt.every(t => !t) && await st() === '2', 'a vertical drag leaves the page in place');

  // 3. a section opened by a tap eases its content in
  const op = await p.evaluate(() => { const d = [...document.querySelectorAll('main details.sec')].find(x => x.offsetParent && x.open); d.open = false; return [...document.querySelectorAll('main details.sec')].indexOf(d); });
  await p.waitForTimeout(100);
  await p.evaluate(i => document.querySelectorAll('main details.sec')[i].querySelector('summary').scrollIntoView({ block: 'center', behavior: 'instant' }), op); await p.waitForTimeout(150);
  await p.tap('main details.sec:nth-of-type(1) >> nth=' + op + ' >> summary').catch(async () => { await p.evaluate(i => document.querySelectorAll('main details.sec')[i].querySelector('summary').click(), op); });
  await p.waitForTimeout(40);
  ok(await p.evaluate(i => { const d = document.querySelectorAll('main details.sec')[i]; return d.open && [...d.children].some(c => c.tagName !== 'SUMMARY' && c.getAnimations().length); }, op), 'a tapped section opens with its content easing in');
  ok(!errs.length, 'no page errors ' + errs);

  // 4. reduced motion: the swipe still changes steps, without moving the page
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p2 = await c2.newPage();
  await p2.goto(URL); await p2.evaluate(() => { localStorage.clear(); }); await p2.reload(); await p2.waitForTimeout(500);
  await p2.evaluate(() => setStep(2, true)); await p2.waitForTimeout(200);
  const cdp2 = await c2.newCDPSession(p2), y2 = await p2.evaluate(() => { const s = [...document.querySelectorAll('main > [data-st] summary')].find(e => e.offsetParent && e.getBoundingClientRect().top > 120); return s.getBoundingClientRect().top + 8; });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: y2 }] });
  for (let i = 1; i <= 6; i++) await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - 170 * i / 6, y: y2 }] });
  const rt = await p2.evaluate(() => [...document.querySelectorAll('main > [data-st]')].map(e => e.style.transform).filter(Boolean));
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p2.waitForTimeout(100);
  ok(!rt.length && await p2.evaluate(() => document.querySelector('main').dataset.step) === '3', 'reduced motion: the page doesn’t move, the swipe still goes to step 3');
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
