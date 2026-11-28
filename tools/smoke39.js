// "Check a miss" for DexNav, Gen 6 wild and the Gen 7 kinds (v70): node tools/smoke39.js [index.html]
// The Pokémon "you got" is built with the page's own search settings (missCap) at a known frame or delay,
// entered in the form, and the reported offset / delay advice is checked.
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const set = (p, id, v) => p.evaluate(([id, v]) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  await c.addInitScript("localStorage.setItem('rng-layout-v1','all')");
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(600);
  // the Pokémon at frame F with the current settings (fields in `mods` changed only for this), plus o overrides
  const at = (F, mods = {}, over = {}) => p.evaluate(([F, mods, over]) => {
    const keep = {}; for (const k in mods) { const el = document.getElementById(k); keep[k] = el.type === 'checkbox' ? el.checked : el.value; if (el.type === 'checkbox') el.checked = mods[k]; else el.value = mods[k]; }
    let c = null, err = null; missCap = x => { c = x; };
    try { run0(t => { err = t; }); } finally { missCap = null; for (const k in keep) { const el = document.getElementById(k); if (el.type === 'checkbox') el.checked = keep[k]; else el.value = keep[k]; } }
    if (!c) return { err };
    let e;
    if (c.all) e = c.all(F, F)[0];
    else { const m = new MT(); m.seed(c.seed); const buf = []; for (let i = 0; i < F + c.delay + 400; i++) buf.push(m.next()); e = c.gen6(buf, F + c.delay + 1, Object.assign({}, c.o, over)); }
    return { nature: e.nature, iv: e.iv, gender: e.gender, sp: c.spOf ? c.spOf(e) & 2047 : 0, slot: e.slot };
  }, [F, mods, over]);
  const open = async T => { await p.evaluate(T => openMiss(T, 0), T); await p.waitForTimeout(250); };
  const fill = async (t, sp) => {
    await set(p, 'mxN', String(t.nature));
    if (t.gender === 1 || t.gender === 2) await set(p, 'mxG', String(t.gender));
    if (sp !== undefined) await p.evaluate(sp => { mxS.value = sp; mxS.dispatchEvent(new Event('input')); }, sp);
    await p.evaluate(iv => document.querySelectorAll('#mxI input').forEach((x, i) => x.value = iv[i]), t.iv);
    await p.tap('#mxGo');
    await p.waitForFunction(() => !/Checking…/.test(mxOut.innerText), null, { timeout: 15000 });
    return p.evaluate(() => document.getElementById('mxOut').innerText);
  };
  // ---------- Gen 6 DexNav ----------
  await set(p, 'game', '6'); await set(p, 'kind', 'dex'); await set(p, 'seed', '1A2B3C4D'); await set(p, 'tsv', '');
  await set(p, 'dcd', false); await set(p, 'dsync', '255');
  let t = await at(1007); await open(1000);
  ok(/different Pokémon than predicted/.test(await p.evaluate(() => pBody.innerText)), 'DexNav: form opens');
  let out = await fill(t);
  ok(/Frame 1007\s*\n?\s*\+7/.test(out) && /tick “Take the delay into account” and set Delay to 7 \(now 0\)/.test(out), 'DexNav +7 found, advice to tick the delay and set 7');
  // Synchronize set but not assumed: a synchronized Pokémon is found as that variant
  await set(p, 'dsync', '3'); await set(p, 'das', false);
  t = await at(1200, {}, { assume: true }); await open(1200); out = await fill(t);
  ok(/Frame 1200/.test(out) && /Synchronize triggered/.test(out), 'DexNav: synchronized Pokémon found with “Synchronize triggered”');
  await set(p, 'dsync', '255');
  // ---------- Gen 6 wild ----------
  await set(p, 'kind', 'w6'); await set(p, 'seed', '1A2B3C4D'); await set(p, 'vtype', 'normal'); await set(p, 'vcd', true); await set(p, 'vdelay', '10'); await set(p, 'vsync', '255');
  t = await at(2003); if (t.err) console.log('capture:', t.err); await open(2000); out = await fill(t);
  ok(/Frame 2003/.test(out) && /set Delay to 13 \(now 10\)/.test(out) && !/tick/.test(out), 'Gen 6 wild +3, delay advice 13');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  await set(p, 'from', '500'); await set(p, 'to', '520'); await p.evaluate(() => run()); await p.waitForTimeout(800);
  let cb = await p.evaluate(() => { const b = document.querySelector('#out .mxb'); if (!b) return null; const f = b.dataset.f; b.click(); return f; });
  await p.waitForTimeout(300);
  ok(cb && await p.evaluate(f => mxT.value === f, cb), 'Gen 6 wild card has Missed? (frame ' + cb + ')');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  // ---------- Gen 7 stationary ----------
  await set(p, 'game', '7'); await set(p, 'kind', 'stat'); await set(p, 's7ver', 'sun'); await set(p, 'seed', 'ABCD1234'); await set(p, 's7cd', true);
  const D = +(await p.evaluate(() => s7delay.value)), T7 = 600;
  t = await at(T7 + 6); await open(T7);
  const nm7 = await p.evaluate(() => mxS.value);
  out = await fill(t);
  ok(/Frame 606\s*\n?\s*\+6/.test(out) && /you hit frame 606, 6 frames late/.test(out), 'Gen 7 stationary (' + nm7 + ', delay ' + D + '): +6 found, “you hit frame 606”');
  // the delay is off: what frame 600 gives with Delay D+4
  t = await at(T7, { s7delay: String(D + 4) }); await open(T7); out = await fill(t);
  ok(new RegExp('with Delay ' + (D + 4) + '( or [-\\d]+)* \\(now ' + D + '\\), your target frame 600 gives exactly this Pokémon').test(out), 'Gen 7 stationary: delay ' + (D + 4) + ' found for the target frame');
  ok(await p.evaluate(D => s7delay.value === String(D), D), 'delay field restored after the delay check');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  await set(p, 'from', '600'); await set(p, 'to', '620'); await p.evaluate(() => run()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!document.querySelector('#out .card .mxb') && !!document.querySelector('#out .card .ccb')), 'Gen 7 stationary cards have Missed? and Catch rate');
  // ---------- Gen 7 wild (honey) ----------
  await set(p, 'kind', 'wild'); await set(p, 'seed', 'ABCD1234'); await set(p, 'wver', 'sun');
  await p.evaluate(() => { const s = warea, o = [...s.options].find(x => x.value !== ''); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(200);
  t = await at(803); await open(800);
  const spn = await p.evaluate(sp => (sp <= 721 ? DEX6.n[sp - 1] : CATCH.n7[sp - 722]), t.sp);
  out = await fill(t, spn);
  ok(/Frame 803/.test(out) && new RegExp(spn + ' · Slot ' + t.slot).test(out) && /you hit frame 803, 3 frames late/.test(out), 'Gen 7 wild: +3 found, ' + spn + ' slot ' + t.slot + ' shown');
  await open(800); out = await fill(t, spn === 'Bulbasaur' ? 'Charmander' : 'Bulbasaur');
  ok(/No frame within ±300/.test(out) && new RegExp('Differs: [^\\n]*' + spn).test(out), 'Gen 7 wild: wrong species → no exact match, differs by species');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  await set(p, 'from', '800'); await set(p, 'to', '830'); await p.evaluate(() => run()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!document.querySelector('#out .card .mxb')), 'Gen 7 wild cards have Missed?');
  // ---------- SOS with settings missing: the search's own message ----------
  await set(p, 'kind', 'sos'); await set(p, 'seed', 'ABCD1234'); await set(p, 'oseed', ''); await open(500);
  const sosTxt = await p.evaluate(() => pBody.innerText); ok(/Pick an area|SOS RNG seed|can’t call/.test(sosTxt), 'SOS: the search’s own message: ' + sosTxt.slice(0, 120).replace(/\n/g, ' '));
  await p.tap('#pClose'); await p.waitForTimeout(500);
  // ---------- Gen 7 fishing ----------
  await set(p, 'kind', 'fish7'); await set(p, 'seed', 'ABCD1234');
  await p.evaluate(() => { const s = warea, o = [...s.options].find(x => x.value !== ''); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(200);
  t = await at(902); if (t.err) console.log('capture:', t.err); await open(900); out = await fill(t);
  ok(/Frame 902/.test(out) && /2 frames late/.test(out), 'Gen 7 fishing: +2 found');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  // v71: every fishing species has a sprite (Gen 7 icons added to PS6)
  await set(p, 'from', '418'); await set(p, 'to', '700'); await p.evaluate(() => run()); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => { const cs = [...document.querySelectorAll('#out .card')]; return cs.length > 5 && cs.every(c => c.querySelector('img.spr')); }), 'Gen 7 fishing cards all show a sprite');
  ok(await p.evaluate(() => { const ok = []; for (const t of ['sm', 'us']) { XD.fish[t].forEach(a => a[9].forEach(c => ok.push(!c || !!(PS[c] || PS6[c])))); for (const k of ['ub', 'scan']) SP.spec[t][k].forEach(x => ok.push(!!(PS[x[0]] || PS6[x[0]]))); } return ok.every(Boolean) && !!PS6[739]; }), 'sprites for every fishing, Ultra Beast, Island Scan species and Crabrawler');
  // ---------- Gen 7 eggs ----------
  await set(p, 'kind', 'egg'); await set(p, 'seed', '11111111,22222222,33333333,44444444'); await set(p, 'mode', 'frame'); await set(p, 'charm', false); await set(p, 'mm', false);
  t = await at(48); await open(50); out = await fill(t);
  ok(/Frame 48/.test(out) && /2 frames before your target/.test(out) && /rejected/.test(out), 'Gen 7 egg: −2 found, advice about rejected eggs');
  await p.tap('#pClose'); await p.waitForTimeout(500);
  await set(p, 'from', '0'); await set(p, 'to', '20'); await p.evaluate(() => run()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!document.querySelector('#out .card .mxb')), 'Gen 7 egg cards have Missed?');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
