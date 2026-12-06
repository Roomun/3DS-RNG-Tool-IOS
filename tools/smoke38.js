// Backup / restore (Settings): node tools/smoke38.js [index.html]
const { chromium } = require('playwright'), path = require('path'), url = require('url'), fs = require('fs'), os = require('os');
const URL = url.pathToFileURL(path.resolve(process.argv[2] || 'index.html')).href;
const VER = (fs.readFileSync(path.resolve(process.argv[2] || 'index.html'), 'utf8').match(/name="rng-version" content="(v\d+)"/) || [])[1]; // the page's own version, so a release needs no test edit
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  if (process.env.IOS) await c.addInitScript('delete Navigator.prototype.vibrate');
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  // some data: a profile, two targets, a recent search
  await p.evaluate(() => { localStorage.setItem('eggrng-profiles-v1', JSON.stringify({ list: [{ id: 'a', name: 'Main save', data: { tid: '12345' } }], active: 'a' }));
    localStorage.setItem('rng-targets-v1', JSON.stringify([{ k: 'x', l: 'one', x: 'Frame 1', t: 1 }, { k: 'y', l: 'two', x: 'Frame 2', t: 2 }]));
    localStorage.setItem('rng-recent-v1', JSON.stringify([{ l: 'r', d: {} }])); });
  await p.reload(); await p.waitForTimeout(500);
  const openSet = async () => { await p.tap('#toolFab'); await p.waitForTimeout(500); await p.tap('#setB'); await p.waitForTimeout(400); await p.evaluate(() => bkSave.scrollIntoView({ block: 'center' })); };
  await openSet();
  ok(await p.evaluate(() => /Backup/.test(pBody.innerText) && !!bkSave && !!bkFile), 'Settings has a Backup section');
  const dl = p.waitForEvent('download', { timeout: 4000 }).catch(() => null); await p.tap('#bkSave'); const d = await dl;
  let file = null; if (d) { file = path.join(os.tmpdir(), 'rng-bk-' + Date.now() + '.json'); await d.saveAs(file); }
  const saved = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  ok(saved && saved.app === 'gen67-rng-tool' && saved.version === VER && saved.data['rng-targets-v1'] && saved.data['eggrng-profiles-v1'], 'Save backup downloads ' + (d && d.suggestedFilename()) + ' with profiles and targets');
  const txt = await p.evaluate(() => JSON.stringify(rngBackup.collect()));
  // wipe, then restore by pasting
  await p.evaluate(() => { pClose.click(); localStorage.clear(); }); await p.reload(); await p.waitForTimeout(500);
  await openSet(); await p.tap('#bkPaste'); await p.fill('#bkTxt', 'hello'); 
  ok(await p.evaluate(() => /isn’t a backup/.test(bkS.textContent) && !document.getElementById('bkGo')), 'non-backup text is refused');
  const evil = JSON.parse(txt); evil.data['some-other-key'] = 'x'; evil.data['rng-view-v1'] = 'compact';
  await p.fill('#bkTxt', JSON.stringify(evil)); await p.waitForTimeout(100);
  ok(await p.evaluate(() => /1 profile\(s\), 2 target\(s\), 1 recent/.test(bkOk.innerText)), 'pasted backup is summarised: ' + await p.evaluate(() => bkOk.innerText.split('\n')[0]));
  await Promise.all([p.waitForNavigation(), p.evaluate(() => bkGo.click())]); await p.waitForTimeout(500);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rng-targets-v1')).length === 2 && JSON.parse(localStorage.getItem('eggrng-profiles-v1')).list[0].name === 'Main save' && localStorage.getItem('rng-view-v1') === 'compact' && localStorage.getItem('some-other-key') === null), 'restored after reload; unknown keys ignored');
  // restore from the saved file
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500); await openSet();
  const fc = p.waitForEvent('filechooser'); await p.tap('#bkFile'); const ch = await fc; await ch.setFiles(file); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.getElementById('bkGo')), 'restore from file offers the backup');
  await Promise.all([p.waitForNavigation(), p.evaluate(() => bkGo.click())]); await p.waitForTimeout(400);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rng-targets-v1') || '[]').length === 2), 'restored from file');
  // copy as text
  await c.grantPermissions(['clipboard-read', 'clipboard-write']); await openSet(); await p.tap('#bkCopy'); await p.waitForTimeout(200);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok(/gen67-rng-tool/.test(clip) && /Backup copied/.test(await p.evaluate(() => bkS.textContent)), 'Copy as text puts the backup on the clipboard');
  // inside claude.ai: Save goes through the downloads capability (mocked here)
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c2.addInitScript(() => { window.__saved = null; window.claude = { use: async n => n === 'downloads' ? { save: async r => { window.__saved = r; return { status: 'saved' }; } } : null }; });
  const p2 = await c2.newPage(); await p2.goto(URL); await p2.waitForTimeout(500);
  await p2.tap('#toolFab'); await p2.waitForTimeout(500); await p2.tap('#setB'); await p2.waitForTimeout(400); await p2.evaluate(() => bkSave.scrollIntoView({ block: 'center' }));
  await p2.tap('#bkSave'); await p2.waitForTimeout(300);
  ok(await p2.evaluate(() => window.__saved && /^rng-backup-.*\.json$/.test(window.__saved.filename) && /gen67-rng-tool/.test(window.__saved.data) && /Backup saved/.test(bkS.textContent)), 'in claude.ai: Save uses the downloads capability');
  await c2.close();
  if (file) fs.unlinkSync(file);
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
