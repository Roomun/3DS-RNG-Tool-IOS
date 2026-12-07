const CACHE = 'piano-quest-v11';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
// Shares its origin with other apps (the RNG tool on roomun.github.io): only delete Piano Quest's own old caches.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.startsWith('piano-quest-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// The page is network-first (so a new version shows on the next open), with the saved copy when offline or after 4 s.
const saved = () => caches.match('./index.html').then(m => m || caches.match('./'));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate' || req.destination === 'document') {
    const net = fetch(req, {cache: 'no-cache'}).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); } return res; });
    e.respondWith(Promise.race([net.catch(() => saved()), new Promise(ok => setTimeout(ok, 4000)).then(() => saved().then(m => m || net))]).then(x => x || saved()));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
