// Offline scan (Live Text / paste) + Claude scan path with a mocked window.claude: node tools/smoke28.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch();
  // --- offline: no window.claude ---
  let c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  await c.addInitScript("localStorage.setItem('rng-layout-v1','all')");
  let p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(600);
  await p.evaluate("kind.value='stat';kind.dispatchEvent(new Event('change',{bubbles:true}))"); await p.waitForTimeout(300); // Gen 7 Eggs takes the egg seed instead
  await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#scB'); await p.waitForTimeout(500);
  ok(await p.evaluate("pnl.classList.contains('on') && /Scan Text/.test(pBody.textContent) && !!document.getElementById('scSeed') && !!document.getElementById('scOffCam')"), 'menu Scan opens the offline form with Take photo');
  await p.fill('#scTxt', 'Initial Seed: 1a2b3c4O\nMT Advances: 1,234\nTID: 12345  SID: 54321\nTSV: 0777');
  const v = await p.evaluate("['scSeed','scFrame','scTid','scSid','scTsv'].map(i=>document.getElementById(i).value)");
  ok(JSON.stringify(v) === JSON.stringify(['1A2B3C40', '1234', '12345', '54321', '0777']), 'paste parsed ' + JSON.stringify(v) + ' / ' + await p.textContent('#scTxtS'));
  await p.fill('#scSeed', 'Seed: 0xDEADBEEF'); await p.dispatchEvent('#scSeed', 'change');
  ok(await p.inputValue('#scSeed') === 'DEADBEEF', 'Live-Text-style line cleaned to value');
  await p.fill('#scFrame', 'Frames 5O0');
  await p.tap('#scApply'); await p.waitForTimeout(500);
  const f = await p.evaluate("[seed.value, from.value, tid.value, sid.value, pnl.classList.contains('on'), msg.textContent]");
  ok(f[0] === 'DEADBEEF' && f[1] === '500' && f[2] === '12345' && f[3] === '54321' && !f[4], 'apply fills form ' + JSON.stringify(f));
  const PNG = { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') };
  // 📷 Scan next to the seed opens the camera straight away, then shows the photo for Live Text + the paste box
  let fc = p.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null); await p.tap('#seedCam'); let ch = await fc;
  ok(ch && ch.element && await ch.element().evaluate(e => e.getAttribute('capture') === 'environment'), '📷 Scan opens the camera offline (one tap)');
  if (ch) { await ch.setFiles(PNG); await p.waitForTimeout(400); }
  ok(await p.evaluate("pnl.classList.contains('on') && !!document.getElementById('scPic') && /Press and hold on the numbers/.test(pBody.textContent) && !!document.getElementById('scTxt') && scOffCam.textContent==='Retake photo'"), '  photo shown with Live Text instructions and paste box');
  fc = p.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null); await p.tap('#scOffPick'); ch = await fc;
  ok(ch && await ch.element().evaluate(e => !e.hasAttribute('capture')), '  Choose photo opens the photo library');
  // v63: TSV detection: misread labels, TSV/TRV pairs, label columns, and worked out from TID + SID
  const P = x => p.evaluate(x => { const r = scanParse(x); return [r.tsv, r.trv, r.tid, r.sid]; }, x);
  ok(JSON.stringify(await P('T5V: O123\nTRV 5')) === '["0123","5",null,null]', 'misread label "T5V: O123" + TRV read');
  ok(JSON.stringify(await P('TSV/TRV: 1234/5')) === '["1234","5",null,null]', '"TSV/TRV: 1234/5" read');
  ok(JSON.stringify(await P('TID\nSID\nTSV\n12345\n54321\n0777')) === '["0777",null,"12345","54321"]', 'labels column + values column read');
  ok(JSON.stringify(await P('TID: 12345  SID: 54321')) === '["3648","8","12345","54321"]', 'TSV/TRV worked out from TID 12345 + SID 54321 (3648/8)');
  // in the offline form: paste TID/SID only → TSV/TRV filled with a note; Apply fills the main form
  await p.evaluate(() => pClose.click()); await p.waitForTimeout(500);
  await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#scB'); await p.waitForTimeout(500);
  await p.fill('#scTxt', 'TID: 12345\nSID: 54321');
  ok(await p.evaluate(() => scTsv.value === '3648' && scTrv.value === '8' && /worked out from TID and SID/.test(scTsvH.textContent) && /TSV \(from TID and SID\)/.test(scTxtS.textContent)), 'form: TSV 3648 / TRV 8 filled from TID+SID with a note');
  await p.fill('#scSid', '1'); await p.dispatchEvent('#scSid', 'input');
  ok(await p.evaluate(() => scTsv.value === String((12345 ^ 1) >> 4)), 'editing SID updates the worked-out TSV');
  await p.fill('#scTsv', '4000'); await p.dispatchEvent('#scTsv', 'input'); await p.fill('#scSid', '2'); await p.dispatchEvent('#scSid', 'input');
  ok(await p.evaluate(() => scTsv.value === '4000'), 'a TSV you typed is kept');
  await p.fill('#scTxt', 'ID No. 123456\nSID 1234'); await p.evaluate(() => { scTsv.value = ''; }); await p.fill('#scTxt', 'ID No. 123456\nSID 1234 ');
  await p.evaluate(() => scApply.scrollIntoView({ block: 'center' })); await p.tap('#scApply'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => [tid.value, sid.value, tsv.value, trv.value].join()) === '15040,18831,1844,15', 'Gen 7 6-digit ID + SID applied as 16-bit TID/SID with TSV 1844 / TRV 15: ' + await p.evaluate(() => [tid.value, sid.value, tsv.value, trv.value].join()));
  ok(await p.evaluate("(r => r.eggSeed === '11111111,22222222,33333333,44444444' && r.initSeed == null && r.tsv == null)(scanParse('Egg Seed: 11111111,22222222,33333333,44444444'))"), 'egg seed label not taken as initial seed');
  ok(!errs.length, 'no page errors ' + errs); await c.close();
  // --- Claude path (mocked) still shows the photo flow ---
  c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  await c.addInitScript("window.claude={use:async()=>({limits:async()=>({images:true}),json:async()=>({initSeed:'ABCDEF12',frame:42,tid:12345,sid:54321,tsv:null,note:'mock'})})}");
  p = await c.newPage(); errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.waitForTimeout(600);
  await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#scB'); await p.waitForTimeout(500);
  ok(await p.evaluate("!!document.getElementById('scCam') && !document.getElementById('scTxt')"), 'Claude path: Take photo / Choose photo shown');
  await p.setInputFiles('#scIn', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await p.waitForTimeout(600);
  ok(await p.evaluate("scSeed.value==='ABCDEF12' && scFrame.value==='42' && !!document.querySelector('#scBox img') && scAgain.textContent==='Retake'"), 'Claude path: result form with photo');
  ok(await p.evaluate("scTsv.value==='3648' && scTrv.value==='8'"), 'Claude path: TSV worked out from the TID/SID Claude read');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
