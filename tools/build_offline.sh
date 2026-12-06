#!/usr/bin/env bash
# Builds dist/rng-offline-<cache>.zip: index.html + manifest link + service-worker registration + offline/ files.
set -euo pipefail
cd "$(dirname "$0")/.."
V=$(grep -o 'rng-v[0-9]*' offline/sw.js | head -1)
B=$(mktemp -d); mkdir -p dist
python3 - "$B/index.html" <<'PY'
import sys
s=open('index.html',encoding='utf-8').read()
assert s.count('</head>')==1 and s.count('</body>')==1
s=s.replace('</head>','<link rel="manifest" href="manifest.webmanifest">\n</head>')
# v80: check for a new version when the app comes back to the front (iPhone home-screen apps resume without reloading)
# and every hour; when a new version takes over, offer a reload instead of reloading under the user's fingers
reg=('<script>(function(){if(!("serviceWorker"in navigator)||location.protocol==="file:")return;var sw=navigator.serviceWorker,had=!!sw.controller;'
 'addEventListener("load",function(){sw.register("sw.js").then(function(r){var u=function(){r.update().catch(function(){})};'
 'document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")u()});setInterval(u,36e5)}).catch(function(){})});'
 'sw.addEventListener("controllerchange",function(){if(!had){had=true;return}if(document.getElementById("swNew"))return;var b=document.createElement("button");'
 'b.type="button";b.id="swNew";b.textContent="New version ready \\u00b7 tap to reload";'
 'b.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:40;width:auto;'
 'padding:10px 16px;border:2px solid var(--fg);border-radius:8px;background:var(--ac);color:var(--acfg);box-shadow:2px 2px 0 var(--fg);font-weight:700";'
 'b.onclick=function(){location.reload()};document.body.appendChild(b)})})();</script>\n')
s=s.replace('</body>',reg+'</body>')
open(sys.argv[1],'w',encoding='utf-8').write(s)
PY
cp offline/sw.js offline/manifest.webmanifest offline/icon-192.png offline/icon-512.png offline/apple-touch-icon.png "$B/"
# GitHub Pages copy: Settings -> Pages -> Deploy from a branch -> this branch, folder /docs
# v92: keep docs/piano-quest (a separate app hosted on the same Pages site)
mkdir -p docs && find docs -mindepth 1 -maxdepth 1 ! -name piano-quest -exec rm -rf {} + && cp "$B"/* docs/ && touch docs/.nojekyll
rm -f "dist/$V-offline.zip"; (cd "$B" && zip -q -X "$OLDPWD/dist/$V-offline.zip" *)
rm -rf "$B"; echo "dist/$V-offline.zip"
