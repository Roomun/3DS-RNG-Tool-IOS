const C="rng-v92";const F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
// v92: the site (roomun.github.io) also hosts Piano Quest in docs/piano-quest/, which shares this origin's caches:
// only delete this app's own old caches, and leave that app's requests to its own service worker.
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.indexOf("rng-")===0).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// v80: the page itself is network-first (the home-screen app showed the copy it saved earlier until it was opened twice),
// with the saved copy when offline or after 4 s; icons and the manifest stay cache-first.
const saved=()=>caches.match("index.html").then(m=>m||caches.match("./"));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;if(new URL(r.url).pathname.indexOf("/piano-quest/")>-1)return;
if(r.mode==="navigate"||r.destination==="document"){
const net=fetch(r,{cache:"no-cache"}).then(res=>{if(res&&res.ok){const c=res.clone();caches.open(C).then(x=>x.put("index.html",c))}return res});
e.respondWith(Promise.race([net.catch(()=>saved()),new Promise(ok=>setTimeout(ok,4000)).then(()=>saved().then(m=>m||net))]).then(x=>x||saved()));return}
e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r)))});
