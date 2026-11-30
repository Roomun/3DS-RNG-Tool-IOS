// Gen 7 area fixes from the PKHeX check (v81): node tools/smoke41.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(600);
  const T = (v, area, night) => p.evaluate(([v, area, night]) => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, x) => { const e = document.getElementById(id); e.value = x; ev(e); };
    S('game', '7'); S('kind', 'wild'); S('wver', v); S('wtime', String(night || 0)); S('warea', area);
    return { sp: slotView().slice(1), lv: [+wlmin.value, +wlmax.value], names: slotView().slice(1).map(x => x ? sname(x) : ''), slots: slotsBox.innerText }; }, [v, area, night]);
  // Drampa is Moon / Ultra Moon only (Mount Lanakila)
  const lsun = await T('sun', '146:2'), lmoon = await T('moon', '146:2'), lus = await T('usun', '146:4'), lum = await T('umoon', '146:4');
  ok(!lsun.sp.includes(780) && lmoon.sp.includes(780) && !lus.sp.includes(780) && lum.sp.includes(780), 'Drampa only in Moon / Ultra Moon on Mount Lanakila');
  ok(lus.names.includes('Vulpix (Alolan)') && lum.names.includes('Sandshrew (Alolan)'), 'the Vulpix / Sandshrew swap in the same table is unchanged');
  // Oricorio forms, with types (Pom-Pom is Electric)
  const mm = await T('sun', '40:0'), r6 = await T('moon', '54:2'), pm = await T('usun', '156:0');
  ok(mm.names.includes('Oricorio (Pom-Pom)') && r6.names.includes('Oricorio (Pa’u)') && pm.names.includes('Oricorio (Sensu)') && pm.names.includes('Floette (Blue)'), 'Oricorio styles per meadow, Floette Blue on Poni Meadow');
  ok(await p.evaluate(() => sinfo(2789).types.includes(12) && sinfo(6885).types.includes(7) && sinfo(741).types.includes(9)), 'Pom-Pom is Electric, Sensu Ghost, Baile Fire');
  ok(await p.evaluate(() => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })); wver.value = 'sun'; ev(wver); warea.value = '40:0'; ev(warea); lead.value = '6'; ev(lead); seed.value = '1234abcd'; ev(seed); let cap = null; missCap = x => { cap = x; }; try { run0(() => {}); } finally { missCap = null; }
    return cap && cap.o.sm && cap.o.sm.some(i => slotView()[i] === 2789); }), 'a Static lead pulls Pom-Pom Oricorio on Melemele Meadow');
  ok(/Oricorio \(Pom-Pom\)/.test(mm.slots) && await p.evaluate(() => !!PS6[2789]), 'slot list names it and has its icon');
  // Gastrodon East Sea, levels
  const pw = await T('sun', '158:1');
  ok(pw.names.includes('Gastrodon (East Sea)'), 'Gastrodon East Sea on Poni Wilds');
  ok(JSON.stringify((await T('usun', '64:0')).lv) === '[22,25]' && JSON.stringify((await T('umoon', '134:0')).lv) === '[25,28]' && JSON.stringify((await T('umoon', '40:0')).lv) === '[10,12]' && JSON.stringify((await T('usun', '40:0')).lv) !== '[10,12]', 'US/UM level ranges: Hano Beach 22-25, Malie Garden 25-28, Melemele Meadow (UM) 10-12');
  // Basculin Blue-Striped when fishing in Ultra Moon
  ok(await p.evaluate(() => { const ev = el => el.dispatchEvent(new Event('change', { bubbles: true })), S = (id, x) => { const e = document.getElementById(id); e.value = x; ev(e); };
    S('kind', 'fish7'); S('wver', 'umoon'); const i = XD.fish.us.findIndex(a => a[0] === 86 && a[9].includes(550)); S('warea', String(i)); const um = slotView().includes(2598);
    S('wver', 'usun'); S('warea', String(i)); return um && !slotView().includes(2598) && slotView().includes(550); }), 'fishing at Brooklet Hill: Blue-Striped Basculin in Ultra Moon, Red-Striped in Ultra Sun');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
