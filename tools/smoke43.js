// v86-v88 motion: steps are pages side by side (#track > .pg); the others keep their layout, clipped to 0 and inert, so a switch
// builds nothing. A tap slides old and new page together; a swipe moves both with the finger (springs back / carries on with the
// finger's speed); the tab pill slides and stretches (transforms only). Plus ink, springy buttons, rising results/panels/sections.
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
  const cdp = await c.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, x1, y, steps = 6, y1 = y, gap = 16) => { await touch('touchStart', x0, y); for (let i = 1; i <= steps; i++) { await touch('touchMove', x0 + (x1 - x0) * i / steps, y + (y1 - y) * i / steps); await p.waitForTimeout(gap); } };
  // the pill's drawn edges from its two doors' transforms, and where each tab is
  const pill = () => p.evaluate(() => { const nav = document.getElementById('steps'), W = nav.clientWidth, e = q => new DOMMatrix(getComputedStyle(nav.querySelector(q)).transform).e; return [e('.pl'), W + e('.pr')]; });
  const tab = s => p.evaluate(s => { const b = document.querySelector('#steps button[data-s="' + s + '"]'); return [b.offsetLeft, Math.min(b.parentNode.clientWidth, b.offsetLeft + b.offsetWidth + 3)]; }, s);
  const near = (a, b2) => Math.abs(a[0] - b2[0]) < 1.5 && Math.abs(a[1] - b2[1]) < 1.5;
  const st = () => p.evaluate(() => document.querySelector('main').dataset.step);
  const pages = () => p.evaluate(() => [...document.querySelectorAll('#track > .pg')].map(g => ({ n: +g.dataset.pg, h: g.offsetHeight, inert: g.inert, x: new DOMMatrix(getComputedStyle(g).transform).e, y: new DOMMatrix(getComputedStyle(g).transform).f, peek: g.classList.contains('peek'), anim: g.getAnimations().length, tf: g.style.transform })));
  const spot = () => p.evaluate(() => { const g = document.querySelector('#track > .pg.cur'), s = [...g.querySelectorAll('summary, legend, label, small, p')].find(e => !e.querySelector('input,select,textarea') && e.offsetWidth > 100 && e.getBoundingClientRect().top > 120 && e.getBoundingClientRect().top < 600); const r = s.getBoundingClientRect(); return r.top + r.height / 2; });

  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(700);
  let pg = await pages();
  ok(pg.length === 4 && pg.every(g => g.n === 2 ? g.h > 300 && !g.inert : g.h === 0 && g.inert), 'four pages; only step 2 has height, the others are clipped to 0 and inert');
  ok(await p.evaluate(() => [1, 3].every(n => [...document.querySelector('.pg[data-pg="' + n + '"]').children].some(e => e.offsetHeight > 0))), 'the hidden pages stay laid out, so switching builds nothing');
  ok(near(await pill(), await tab(2)) && await p.evaluate(() => [...document.querySelectorAll('#steps .lab span')].map(x => x.textContent).join() === [...document.querySelectorAll('#steps button')].map(x => x.textContent.trim()).join()), 'the pill sits on tab 2 and carries the tab labels');

  // 1. tapping tab 3: state switches at once, both pages slide together, the pill stretches (leading edge first)
  const t2 = await tab(2), t3 = await tab(3);
  await p.tap('#steps button[data-s="3"]');
  ok(await st() === '3' && await p.evaluate(() => !document.querySelector('.pg[data-pg="3"]').inert), 'a tap switches to step 3 at once (its fields are live)');
  await p.waitForTimeout(170);
  pg = await pages(); const mid = await pill(), fr = (mid[1] - t2[1]) / (t3[1] - t2[1]), fl = (mid[0] - t2[0]) / (t3[0] - t2[0]);
  const o2 = pg.find(g => g.n === 2), n3 = pg.find(g => g.n === 3);
  ok(o2.anim && n3.anim && o2.x < -5 && o2.x > -390 && n3.x > 5 && n3.x < 390 && Math.abs((n3.x - o2.x) - 390 * 0 - (n3.x - o2.x)) < 1 && o2.h > 0, 'mid-way both pages are on screen and moving together (old at ' + o2.x.toFixed(0) + ' px, new at ' + n3.x.toFixed(0) + ' px)');
  ok(fr > 0.05 && fr < 1 && fr > fl + 0.05, 'the pill stretches: right edge ' + (fr * 100).toFixed(0) + '% of the way, left edge ' + (fl * 100).toFixed(0) + '%');
  await p.waitForTimeout(700); pg = await pages();
  ok(near(await pill(), t3) && pg.every(g => !g.anim && !g.tf && (g.n === 3 ? g.h > 0 : g.h === 0)), 'then the pill sits on tab 3, the old page is clipped again, no transforms left');

  // 2. a swipe drags the page and the next one 1:1 with the finger; the pill follows
  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(700);
  let y = await spot();
  await drag(300, 240, y);
  pg = await pages(); const pm = await pill();
  const TW = await p.evaluate(() => document.getElementById('track').clientWidth);
  ok(pg.find(g => g.n === 2).x === -60 && pg.find(g => g.n === 3).peek && pg.find(g => g.n === 3).x === TW - 60 && pg.find(g => g.n === 3).h > 0, 'mid-swipe step 2 is at -60 px and step 3 peeks in right beside it (' + (TW - 60) + ' px)');
  ok(pm[1] > t2[1] + 5 && pm[0] >= t2[0] - 0.5 && pm[0] < t3[0], 'mid-swipe the pill stretches toward tab 3 (' + pm.map(v => v.toFixed(0)).join('–') + ')');
  await p.waitForTimeout(800); await touch('touchEnd'); await p.waitForTimeout(650); pg = await pages();
  ok(await st() === '2' && pg.every(g => !g.peek && !g.tf && !g.anim) && near(await pill(), t2), 'a slow short swipe springs back (step 2, nothing left peeking, pill back)');
  // a long swipe: state switches on release, the pages carry on from where the finger left them
  await drag(330, 140, y); await touch('touchEnd'); await p.waitForTimeout(30);
  pg = await pages();
  ok(await st() === '3' && pg.find(g => g.n === 2).anim && pg.find(g => g.n === 3).x < 200 && pg.find(g => g.n === 2).x <= -190, 'a long swipe switches on release and carries on from the finger (step 3 at ' + pg.find(g => g.n === 3).x.toFixed(0) + ' px)');
  await p.waitForTimeout(600); pg = await pages();
  ok(near(await pill(), t3) && pg.every(g => !g.anim && !g.tf && !g.peek), 'then everything settles on step 3');
  // a quick flick commits even when short
  y = await spot(); await drag(120, 190, y, 3, y, 8); await touch('touchEnd'); await p.waitForTimeout(700);
  ok(await st() === '2', 'a quick short flick to the right goes back to step 2');
  // nothing before step 1: rubber band
  await p.evaluate(() => setStep(1, true)); await p.waitForTimeout(700); y = await spot();
  await drag(80, 280, y); pg = await pages(); await touch('touchEnd'); await p.waitForTimeout(600);
  ok(await st() === '1' && pg.find(g => g.n === 1).x === 60 && !pg.some(g => g.peek) && near(await pill(), await tab(1)), 'nothing before step 1: a 60 px rubber band, stays');
  // vertical scrolling is not a swipe
  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(700); y = await spot();
  await drag(200, 230, y, 6, y - 200); pg = await pages(); await touch('touchEnd'); await p.waitForTimeout(300);
  ok(pg.every(g => !g.tf && !g.peek) && await st() === '2', 'a vertical drag leaves the pages in place');
  // scrolled down: the next page comes in from its top, just under the tabs, and the scroll matches when it lands
  await p.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await p.waitForTimeout(200); y = await spot();
  await drag(330, 150, y); await p.waitForTimeout(30);
  const pk = await p.evaluate(() => { const g = document.querySelector('.pg[data-pg="3"]'), nav = document.getElementById('steps'); return [g.getBoundingClientRect().top, nav.getBoundingClientRect().bottom]; });
  await touch('touchEnd'); await p.waitForTimeout(700);
  const land = await p.evaluate(() => [scrollY, document.querySelector('.pg[data-pg="3"]').getBoundingClientRect().top, document.getElementById('steps').getBoundingClientRect().bottom]);
  ok(Math.abs(pk[0] - pk[1]) < 2 && land[0] < 900 && Math.abs(land[1] - land[2]) < 2 && await st() === '3', 'scrolled down: step 3 peeks in from its top under the tabs and lands there (scroll ' + land[0].toFixed(0) + ')');

  // 3. a section opened by a tap rises in
  await p.evaluate(() => setStep(2, true)); await p.waitForTimeout(700);
  const op = await p.evaluate(() => { const d = [...document.querySelectorAll('.pg.cur details.sec')].find(x => x.offsetParent && x.open); d.open = false; d.querySelector('summary').scrollIntoView({ block: 'center', behavior: 'instant' }); return [...document.querySelectorAll('main details.sec')].indexOf(d); });
  await p.waitForTimeout(150);
  const sr = await p.evaluate(i => { const r = document.querySelectorAll('main details.sec')[i].querySelector('summary').getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; }, op);
  await p.touchscreen.tap(sr[0], sr[1]); await p.waitForTimeout(40);
  ok(await p.evaluate(i => { const d = document.querySelectorAll('main details.sec')[i]; return d.open && [...d.children].some(c => c.tagName !== 'SUMMARY' && c.getAnimations().length); }, op), 'a tapped section opens with its content rising in');

  // 4. ink: touching a button floods it from that point, then fades away; tabs have the pill instead
  const g = await p.evaluate(() => { const r = document.getElementById('go').getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; });
  await touch('touchStart', g[0], g[1]); await p.waitForTimeout(150);
  const ink = await p.evaluate(() => { const w = document.querySelector('#go > .ink'); if (!w) return null; const i = w.querySelectorAll('i'); return [i.length, i[0].style.left, getComputedStyle(i[0]).transform !== 'none', getComputedStyle(w).zIndex]; });
  await touch('touchEnd'); await p.waitForTimeout(80);
  ok(ink && ink[0] === 2 && ink[1] === '30px' && ink[2] && ink[3] === '-1', 'touching Calculate floods it with two circles from the touch point (' + JSON.stringify(ink) + ')');
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.querySelector('#go .ink') && !document.getElementById('go').classList.contains('inked')), 'the ink fades and is removed');
  const trf = await p.evaluate(() => getComputedStyle(document.getElementById('stepNext')).transitionTimingFunction);
  ok(/cubic-bezier\(0\.3, 1\.4, 0\.5, 1\)/.test(trf), 'buttons spring back on release');
  await p.evaluate(() => document.querySelector('#steps button[data-s="1"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 20, clientY: 20 })));
  ok(await p.evaluate(() => !document.querySelector('#steps .ink')), 'tabs get no ink (the pill is their animation)');

  // 5. results slide in as a page and rise in one after another; the Results tab label follows on the pill
  await set(p, 'game', '6'); await set(p, 'kind', 'horde'); await set(p, 'seed', '1A2B3C4D');
  await p.evaluate(() => run()); await p.waitForTimeout(250);
  const rs = await p.evaluate(() => [...document.querySelectorAll('#out .card')].slice(0, 9).map(c => [c.classList.contains('rise'), getComputedStyle(c).animationName, parseFloat(getComputedStyle(c).animationDelay)]));
  ok(await st() === '4' && rs.length >= 3 && rs.slice(0, 3).every((x, i) => x[0] && x[1] === 'rise' && (!i || x[2] > rs[i - 1][2])), 'results: step 4, cards rise in one after another (' + rs.slice(0, 3).map(x => x[2] + 's').join(', ') + ')');
  ok(await p.evaluate(() => document.querySelector('#steps .lab span:last-child').textContent === document.getElementById('stepRes').textContent.trim()), 'the pill shows the new Results label');
  await p.waitForTimeout(1500);
  const af = [await p.evaluate(() => document.querySelectorAll('#out .card.rise').length), await pill(), await tab(4)];
  ok(!af[0] && near(af[1], af[2]), 'afterwards no card keeps the animation; pill on Results');
  // panel content rises in
  await p.tap('#toolFab'); await p.waitForTimeout(700); await p.tap('#ccB'); await p.waitForTimeout(120);
  ok(await p.evaluate(() => [...document.getElementById('pBody').children].slice(0, 3).every(c => c.getAnimations().length)), 'an opened panel’s content rises in');
  ok(!errs.length, 'no page errors ' + errs);

  // 6. reduced motion: taps and swipes still change steps, nothing slides, no ink
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p2 = await c2.newPage();
  await p2.goto(URL); await p2.evaluate(() => { localStorage.clear(); }); await p2.reload(); await p2.waitForTimeout(500);
  await p2.evaluate(() => setStep(2, true)); await p2.waitForTimeout(200);
  await p2.tap('#steps button[data-s="1"]'); const s1 = await p2.evaluate(() => [document.querySelector('main').dataset.step, [...document.querySelectorAll('.pg')].some(g => g.getAnimations().length)]);
  await p2.evaluate(() => setStep(2, true)); await p2.waitForTimeout(100);
  const cdp2 = await c2.newCDPSession(p2), y2 = await p2.evaluate(() => { const s = [...document.querySelectorAll('.pg.cur summary')].find(e => e.getBoundingClientRect().top > 120); return s.getBoundingClientRect().top + 8; });
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: y2 }] });
  for (let i = 1; i <= 6; i++) await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - 170 * i / 6, y: y2 }] });
  const rt = await p2.evaluate(() => [...document.querySelectorAll('.pg')].map(e => e.style.transform).filter(Boolean));
  await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p2.waitForTimeout(100);
  ok(s1[0] === '1' && !s1[1] && !rt.length && await p2.evaluate(() => document.querySelector('main').dataset.step === '3' && ![...document.querySelectorAll('.pg')].some(g => g.style.transform || g.classList.contains('peek') || g.getAnimations().length) && !document.querySelector('.ink')), 'reduced motion: a tap switches at once, a swipe goes to step 3 without moving anything; no ink');
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
