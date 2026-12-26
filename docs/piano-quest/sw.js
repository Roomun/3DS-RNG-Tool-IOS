const CACHE = 'piano-quest-v15';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
// fetched past the browser's HTTP cache (GitHub Pages lets it keep files 10 minutes), so a new release never saves an old page
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
// Shares its origin with other apps (the RNG tool on roomun.github.io): only delete Piano Quest's own old caches.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith('piano-quest-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// The page opens at once from the saved copy and is refreshed in the background for next time. A new release
// also brings a new sw.js: it installs, takes over, and the page shows "New version ready · tap to reload".
// With nothing saved yet (the first visit), it comes from the network.
const saved = () => caches.match('./index.html').then(m => m || caches.match('./'));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate' || req.destination === 'document') {
    const net = fetch(req, {cache: 'no-cache'}).then(res => { if (res && res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('./index.html', copy))); } return res; });
    e.respondWith(saved().then(hit => { if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net.catch(() => saved()); }));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
