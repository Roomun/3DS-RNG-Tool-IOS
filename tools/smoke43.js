// v86/v87 motion: the tab pill slides and stretches between tabs (leading edge first), taps slide the page out then the next
// step in, a swipe drives page + pill with the finger (springs back / slides out), sections rise in one after another,
// buttons get an ink flood from the touch point and a springy release, results and panel content rise in.
// node tools/smoke43.js [index.html]   (IOS=1 for the iPhone switch path)
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(600);
  const cdp = await c.newCDPSession(p), W = 390;
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, x1, y, steps = 6, y1 = y) => { await touch('touchStart', x0, y); for (let i = 1; i <= steps; i++) await touch('touchMove', x0 + (x1 - x0) * i / steps, y + (y1 - y) * i / steps); };
  // the pill's drawn edges (px from the nav's left edge), and where each tab is
  const pill = () => p.evaluate(() => { const nav = document.getElementById('steps'), W = nav.clientWidth, px = v => parseFloat(v.split(' ')[1]) || 0;
    const R = getComputedStyle(nav.querySelector('.pa')).clipPath.replace(/^inset\(|\)$/g, '').split(' '), L = getComputedStyle(nav.querySelector('.pb')).clipPath.replace(/^inset\(|\)$/g, '').split(' ');
    return [parseFloat(L[3] || L[1]), W - parseFloat(R[1])]; });
  const tab = s => p.evaluate(s => { const b = document.querySelector('#steps button[data-s="' + s + '"]'); return [b.offsetLeft, Math.min(b.parentNode.clientWidth, b.offsetLeft + b.offsetWidth + 3)]; }, s);
  const near = (a, b2) => Math.abs(a[0] - b2[0]) < 1.5 && Math.abs(a[1] - b2[1]) < 1.5;
  const st = () => p.evaluate(() => document.querySelector('main').dataset.step);
  const tx = () => p.evaluate(() => [...document.querySelectorAll('main > [data-st]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.style.transform));
  const spot = () => p.evaluate(() => { const s = [...document.querySelectorAll('main > [data-st] summary, main > [data-st] legend')].find(e => e.offsetParent && e.getBoundingClientRect().top > 120); const r = s.getBoundingClientRect(); return r.top + r.height / 2; });

  await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(700);
  ok(near(await pill(), await tab(1)) && await p.evaluate(() => [...document.querySelectorAll('#steps .pb span')].map(x => x.textContent).join() === [...document.querySelectorAll('#steps button')].map(x => x.textContent.trim()).join()), 'the pill sits on tab 1 and carries the tab labels');
  // 1. tapping tab 3: the pill's leading (right) edge runs ahead, the trailing edge follows: it stretches across
  const t1 = await tab(1), t3 = await tab(3);
  await p.tap('#steps button[data-s="3"]'); await p.waitForTimeout(170);
  const mid = await pill(), fr = (mid[1] - t1[1]) / (t3[1] - t1[1]), fl = (mid[0] - t1[0]) / (t3[0] - t1[0]);
  ok(fr > 0.05 && fr < 1 && fr > fl + 0.05, 'mid-way the pill stretches: right edge ' + (fr * 100).toFixed(0) + '% of the way, left edge ' + (fl * 100).toFixed(0) + '%');
  // the page slid out before step 3 came in
  await p.waitForTimeout(700);
  ok(near(await pill(), t3) && await st() === '3', 'then the pill sits on tab 3, step 3 shown');
  await p.tap('#steps button[data-s="2"]'); await p.waitForTimeout(40);
  const leaving = await p.evaluate(() => [document.querySelector('main').dataset.step, [...document.querySelectorAll('main > [data-st]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getAnimations().length)]);
  ok(leaving[0] === '3' && leaving[1].length && leaving[1].every(n => n > 0), 'a tap slides the current step out first (still step 3, ' + leaving[1].length + ' sections animating out)');
  await p.waitForTimeout(160);
  const stag = await p.evaluate(() => [document.querySelector('main').dataset.step, [...document.querySelectorAll('main > [data-st]')].filter(e => getComputedStyle(e).display !== 'none').map(e => [getComputedStyle(e).animationName, parseFloat(getComputedStyle(e).animationDelay)])]);
  ok(stag[0] === '2' && stag[1].length >= 2 && stag[1].every((x, i) => x[0] === 'stIn' && (!i || x[1] > stag[1][i - 1][1])), 'then step 2 slides in, sections one after another (delays ' + stag[1].slice(0, 4).map(x => x[1] + 's').join(', ') + ')');
  await p.waitForTimeout(900);

  // 2. a swipe drives page and pill with the finger
  let y = await spot(); const t2 = await tab(2);
  await drag(300, 240, y);
  const d1 = await tx(), pm = await pill();
  ok(d1.length && d1.every(t => /translateX\(-30(\.0)?px\)/.test(t)), 'mid-swipe the page follows the finger (' + d1[0] + ')');
  ok(pm[1] > t2[1] + 5 && pm[0] >= t2[0] - 0.5 && pm[0] < t3[0], 'mid-swipe the pill stretches toward tab 3 (' + pm.map(v => v.toFixed(0)).join('–') + ')');
  await p.waitForTimeout(800); await touch('touchEnd'); await p.waitForTimeout(700);
  ok(await st() === '2' && (await tx()).every(t => !t) && near(await pill(), t2), 'a slow short swipe springs back (step 2, pill back on tab 2)');
  await drag(330, 160, y); await touch('touchEnd'); await p.waitForTimeout(60);
  const out = await tx();
  ok(await st() === '2' && out.every(t => /translateX\(-156px\)/.test(t)), 'a long swipe slides the page out first (' + out[0] + ')');
  await p.waitForTimeout(200);
  ok(await st() === '3' && await p.evaluate(() => getComputedStyle(document.querySelector('main')).getPropertyValue('--dx').trim() === '48px'), 'then step 3 slides in from the right');
  await p.waitForTimeout(900);
  ok(near(await pill(), t3) && await p.evaluate(() => document.querySelector('#steps button[data-s="3"]').getAttribute('aria-current') === 'step' && [...document.querySelectorAll('main [data-st]')].every(e => !e.style.transform && !e.style.opacity)), 'pill on tab 3, no leftover transforms');
  y = await spot(); await drag(80, 260, y); await touch('touchEnd'); await p.waitForTimeout(1000);
  ok(await st() === '2', 'swiping right goes back to step 2');
  await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(800); y = await spot();
  await drag(80, 280, y); const rb = await tx(); await touch('touchEnd'); await p.waitForTimeout(700);
  ok(await st() === '1' && rb.every(t => /translateX\(30(\.0)?px\)/.test(t)) && near(await pill(), t1), 'nothing before step 1: a small rubber band (' + rb[0] + '), stays');
  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(800); y = await spot();
  await drag(200, 230, y, 6, y - 200); const vt = await tx(); await touch('touchEnd'); await p.waitForTimeout(300);
  ok(vt.every(t => !t) && await st() === '2', 'a vertical drag leaves the page in place');

  // 3. a section opened by a tap rises in
  const op = await p.evaluate(() => { const d = [...document.querySelectorAll('main details.sec')].find(x => x.offsetParent && x.open); d.open = false; d.querySelector('summary').scrollIntoView({ block: 'center', behavior: 'instant' }); return [...document.querySelectorAll('main details.sec')].indexOf(d); });
  await p.waitForTimeout(150);
  const sr = await p.evaluate(i => { const r = document.querySelectorAll('main details.sec')[i].querySelector('summary').getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; }, op);
  await p.touchscreen.tap(sr[0], sr[1]); await p.waitForTimeout(40);
  ok(await p.evaluate(i => { const d = document.querySelectorAll('main details.sec')[i]; return d.open && [...d.children].some(c => c.tagName !== 'SUMMARY' && c.getAnimations().length); }, op), 'a tapped section opens with its content rising in');

  // 4. ink: touching a button floods it from that point, then it fades away; tabs have the pill instead
  const g = await p.evaluate(() => { const r = document.getElementById('go').getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; });
  await touch('touchStart', g[0], g[1]); await p.waitForTimeout(150);
  const ink = await p.evaluate(() => { const w = document.querySelector('#go > .ink'); if (!w) return null; const i = w.querySelectorAll('i'); return [i.length, i[0].style.left, getComputedStyle(i[0]).transform !== 'none', getComputedStyle(w).zIndex]; });
  await touch('touchEnd'); await p.waitForTimeout(80);
  ok(ink && ink[0] === 2 && ink[1] === '30px' && ink[2] && ink[3] === '-1', 'touching Calculate floods it with two circles from the touch point (' + JSON.stringify(ink) + ')');
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.querySelector('#go .ink') && !document.getElementById('go').classList.contains('inked')), 'the ink fades and is removed');
  const tr = await p.evaluate(() => getComputedStyle(document.getElementById('stepNext')).transitionTimingFunction);
  ok(/cubic-bezier\(0\.3, 1\.4, 0\.5, 1\)/.test(tr), 'buttons spring back on release (' + tr.split(',').slice(0, 4).join(',') + ')');
  await p.evaluate(() => document.querySelector('#steps button[data-s="1"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 20, clientY: 20 })));
  ok(await p.evaluate(() => !document.querySelector('#steps .ink')), 'tabs get no ink (the pill is their animation)');

  // 5. results rise in one after another; the Results tab label follows on the pill
  await set(p, 'game', '6'); await set(p, 'kind', 'horde'); await set(p, 'seed', '1A2B3C4D');
  await p.evaluate(() => run()); await p.waitForTimeout(250);
  const rs = await p.evaluate(() => [...document.querySelectorAll('#out .card')].slice(0, 9).map(c => [c.classList.contains('rise'), getComputedStyle(c).animationName, parseFloat(getComputedStyle(c).animationDelay)]));
  ok(rs.length >= 3 && rs.slice(0, 3).every((x, i) => x[0] && x[1] === 'rise' && (!i || x[2] > rs[i - 1][2])), 'results rise in one after another (' + rs.slice(0, 3).map(x => x[2] + 's').join(', ') + ')');
  ok(await p.evaluate(() => document.querySelector('#steps .pb span:last-child').textContent === document.getElementById('stepRes').textContent.trim()), 'the pill shows the new Results label (' + await p.evaluate(() => document.getElementById('stepRes').textContent.trim()) + ')');
  await p.waitForTimeout(1500);
  const af = [await p.evaluate(() => document.querySelectorAll('#out .card.rise').length), await pill(), await tab(4)];
  ok(!af[0] && near(af[1], af[2]), 'afterwards no card keeps the animation; pill on Results ' + JSON.stringify(af));
  // panel content rises in
  await p.tap('#toolFab'); await p.waitForTimeout(700); await p.tap('#ccB'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => [...document.getElementById('pBody').children].slice(0, 3).every(c => c.getAnimations().length)), 'an opened panel’s content rises in');
  ok(!errs.length, 'no page errors ' + errs);

  // 6. reduced motion: taps and swipes still change steps, nothing slides, no ink
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p2 = await c2.newPage();
  await p2.goto(URL); await p2.evaluate(() => { localStorage.clear(); }); await p2.reload(); await p2.waitForTimeout(500);
  await p2.evaluate(() => setStep(2, true)); await p2.waitForTimeout(200);
  await p2.tap('#steps button[data-s="1"]'); const s1 = await p2.evaluate(() => document.querySelector('main').dataset.step);
  await p2.evaluate(() => setStep(2, true)); await p2.waitForTimeout(100);
  const cdp2 = await c2.newCDPSession(p2), y2 = await p2.evaluate(() => { const s = [...document.querySelectorAll('main > [data-st] summary')].find(e => e.offsetParent && e.getBoundingClientRect().top > 120); return s.getBoundingClientRect().top + 8; });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: y2 }] });
  for (let i = 1; i <= 6; i++) await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - 170 * i / 6, y: y2 }] });
  const rt = await p2.evaluate(() => [...document.querySelectorAll('main > [data-st]')].map(e => e.style.transform).filter(Boolean));
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p2.waitForTimeout(100);
  ok(s1 === '1' && !rt.length && await p2.evaluate(() => document.querySelector('main').dataset.step === '3' && !document.querySelector('.ink')), 'reduced motion: a tap switches at once, the page doesn’t move on a swipe, which still goes to step 3; no ink');
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
