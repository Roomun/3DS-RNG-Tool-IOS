// Syntax check of every inline <script> in index.html (and docs/index.html, offline/sw.js): node tools/check_scripts.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let bad = 0;
for (const f of ['index.html', 'docs/index.html']) {
  const p = path.resolve(__dirname, '..', f); if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8'), m = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  m.forEach((x, i) => { try { new vm.Script(x[1], { filename: f + ' script ' + i }); } catch (e) { bad++; console.log('FAIL', f, 'script', i, e.message); } });
  console.log(f + ':', m.length, 'scripts');
}
try { new vm.Script(fs.readFileSync(path.resolve(__dirname, '../offline/sw.js'), 'utf8')); console.log('offline/sw.js ok'); } catch (e) { bad++; console.log('FAIL sw.js', e.message); }
process.exit(bad ? 1 : 0);
