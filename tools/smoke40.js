// Service worker of the offline / home-screen copy. v95: the page opens at once from the saved copy and is refreshed in the
// background (a page change shows on the open after next; a release with a new sw.js offers “New version ready”), and the saved copy
// opens offline. (v80-v94 were network-first.) Serves a copy of docs/ over http://localhost: node tools/smoke40.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
let fails = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); fails += !c; };
const SRC = path.resolve(__dirname, '../docs'), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rngsw-'));
for (const f of fs.readdirSync(SRC)) { const src = path.join(SRC, f); if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(DIR, f)); } // v92: skip docs/piano-quest (another app)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let down = false, slow = false;
const srv = http.createServer((q, s) => {
  if (down) { q.socket.destroy(); return; } // like being offline: the request fails
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(DIR, f); if (!p.startsWith(DIR) || !fs.existsSync(p)) { s.writeHead(404); s.end(); return; }
  const send = () => { s.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); s.end(fs.readFileSync(p)); };
  if (slow && p.endsWith('.html')) setTimeout(send, 3000); else send(); // slow: a weak connection
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 } }), p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const ver = () => p.evaluate(() => document.querySelector('meta[name="rng-version"]').content);
  await p.goto(URL); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(500);
  const v0 = await ver();
  ok(await p.evaluate(() => !!navigator.serviceWorker.controller) && /^v\d+$/.test(v0), 'service worker installed and controls the page (' + v0 + ')');
  // a weak connection: the saved copy opens at once instead of waiting for the page to download
  slow = true; await p.reload({ waitUntil: 'domcontentloaded' });
  const dcl = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)); slow = false;
  ok(dcl < 1500, 'opens in ' + dcl + ' ms while the server takes 3 s (saved copy)');
  await p.waitForTimeout(3500);
  // a page change without a new sw.js: the saved copy opens, the background refresh brings the new page on the open after
  fs.writeFileSync(path.join(DIR, 'index.html'), fs.readFileSync(path.join(DIR, 'index.html'), 'utf8').replace('content="' + v0 + '"', 'content="' + v0 + '-new"'));
  await p.reload(); await p.waitForTimeout(600); const n1 = await ver();
  await p.reload(); await p.waitForTimeout(600); const n2 = await ver();
  ok(n1 === v0 && n2 === v0 + '-new', 'page change: the saved copy at once (' + n1 + '), the refreshed page on the open after (' + n2 + ')');
  // offline: the saved copy (the last one fetched) still opens
  down = true; await p.reload(); await p.waitForTimeout(800);
  ok(await ver() === v0 + '-new' && await p.evaluate(() => !!document.getElementById('go')), 'offline: the saved copy opens (' + await ver() + ')');
  ok(await p.evaluate(() => /App version v\d+/.test((() => { document.getElementById('setB') && document.getElementById('setB').click(); return document.body.innerText; })())), 'Settings shows the app version');
  // upgrade from the old cache-first service worker (what phones have from v79 and before): the new one takes over by the second open
  const oldSw = 'const C="rng-v79";const F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];\n' +
    'self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});\n' +
    'self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});\n' +
    'self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});\n';
  const newSw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8'), idx = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const c2 = await b.newContext(), p2 = await c2.newPage(); down = false;
  fs.writeFileSync(path.join(DIR, 'sw.js'), oldSw); fs.writeFileSync(path.join(DIR, 'index.html'), idx.replace('content="' + v0 + '"', 'content="vOLD"'));
  await p2.goto(URL); await p2.evaluate(() => navigator.serviceWorker.ready); await p2.reload(); await p2.waitForTimeout(400);
  const v2 = () => p2.evaluate(() => document.querySelector('meta[name="rng-version"]').content);
  const a0 = await v2();
  fs.writeFileSync(path.join(DIR, 'sw.js'), newSw); fs.writeFileSync(path.join(DIR, 'index.html'), idx);
  await p2.reload(); await p2.waitForTimeout(8000); const a1 = await v2(); // the browser checks for the new service worker a few seconds after opening
  await p2.reload(); await p2.waitForTimeout(800); const a2 = await v2();
  ok(a0 === 'vOLD' && a2 === v0, 'phone with the old service worker: open 1 ' + a1 + ', open 2 ' + a2 + ' (new version from the second open on)');
  // from now on: coming back to the app checks for a new version and offers a reload
  fs.writeFileSync(path.join(DIR, 'sw.js'), newSw.replace(/rng-v\d+/, 'rng-vNEXT')); fs.writeFileSync(path.join(DIR, 'index.html'), idx.replace('content="' + v0 + '"', 'content="vNEXT"'));
  await p2.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const btn = await p2.waitForSelector('#swNew', { timeout: 15000 }).catch(() => null);
  ok(!!btn && /New version ready · tap to reload/.test(await btn.textContent()), 'back in the app: “New version ready · tap to reload” appears');
  if (btn) { await Promise.all([p2.waitForNavigation(), btn.click()]); await p2.waitForTimeout(400); }
  ok(await v2() === 'vNEXT', 'tapping it shows the new version (' + await v2() + ')');
  ok(!errs.length, 'no page errors ' + errs);
  await b.close(); srv.close(); fs.rmSync(DIR, { recursive: true, force: true }); console.log('FAILS', fails); process.exit(fails ? 1 : 0);
})();
