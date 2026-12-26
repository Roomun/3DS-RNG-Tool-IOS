const C="rng-v95";const F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
// v95: fetched past the browser's HTTP cache (GitHub Pages lets it keep files 10 minutes), so a new release never saves an old page
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting()))});
// v92: the site (roomun.github.io) also hosts Piano Quest in docs/piano-quest/, which shares this origin's caches:
// only delete this app's own old caches, and leave that app's requests to its own service worker.
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.indexOf("rng-")===0).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// v95 (owner: as fast as possible): the page opens at once from the saved copy and is refreshed in the background
// (about 535 KB, mostly icons, no longer downloaded before the app shows; unchanged pages come back as a small 304).
// A release brings a new sw.js: it installs, takes over and the page shows "New version ready · tap to reload"
// (v80's complaint, an old copy until the second open, came from the old cache-first worker that had no such button).
// Nothing saved yet (the first visit): from the network. Icons and the manifest stay cache-first.
const saved=()=>caches.match("index.html").then(m=>m||caches.match("./"));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;if(new URL(r.url).pathname.indexOf("/piano-quest/")>-1)return;
if(r.mode==="navigate"||r.destination==="document"){
const net=fetch(r,{cache:"no-cache"}).then(res=>{if(res&&res.ok){const c=res.clone();e.waitUntil(caches.open(C).then(x=>x.put("index.html",c)))}return res});
e.respondWith(saved().then(m=>{if(m){e.waitUntil(net.catch(()=>{}));return m}return net.catch(()=>saved())}));return}
e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r)))});
