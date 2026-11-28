const fs = require('fs'), p = fs.readFileSync('index.html', 'utf8');
const seg = p.slice(p.indexOf('const DEX6 = '), p.indexOf('const hGame'));
const H = new Function(seg + '; return { HORDE6, hordeSpecies, DEX6 };')();
const SB = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), nm = s => H.DEX6.n[s - 1] || s;
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+-\s+.*$/, '').trim();
console.log('--- mixed hordes: Serebii vs app (main ×4 + odd ×1)');
for (const [gm, vers] of [['xy', [['X', false, 1, 2], ['Y', true, 3, 4]]], ['oras', [['OR', false, 1, 2], ['AS', true, 3, 4]]]]) for (const row of SB[gm].mixed) for (const [v, alt, i, j] of vers) {
  const sbM = row[i], sbO = row[j], areas = H.HORDE6[gm].filter(a => norm(a[2]) === norm(row[0]));
  const appMix = areas.flatMap(a => [0, 1, 2].map(t => H.hordeSpecies(gm, alt, a, t))).filter(sp => new Set(sp).size > 1).map(sp => { const c = {}; sp.forEach(x => c[x] = (c[x] || 0) + 1); const ks = Object.keys(c).map(Number); return [ks.find(k => c[k] === 4), ks.find(k => c[k] === 1)]; });
  const same = appMix.some(m => m[0] === sbM && m[1] === sbO) || (sbM === sbO && !appMix.some(m => m[0] === sbM));
  console.log((same ? 'same ' : 'DIFF ') + v.padEnd(3), row[0].padEnd(16), 'Serebii', nm(sbM) + ' ×4 + ' + nm(sbO), '| app', appMix.map(m => nm(m[0]) + ' ×4 + ' + nm(m[1])).join('; ') || 'no mixed horde');
}
console.log('--- Serebii species per sub-area');
for (const [gm, n] of [['oras', 'Granite Cave'], ['oras', 'Shoal Cave'], ['oras', 'Meteor Falls'], ['oras', 'Mt. Pyre'], ['xy', 'Route 19'], ['xy', 'Victory Road'], ['xy', 'Terminus Cave'], ['xy', 'Route 10'], ['oras', 'Fiery Path']]) {
  const subs = {}; for (const [num, tag, locs] of SB[gm].species) for (const l of locs) if (norm(l) === norm(n)) (subs[l] = subs[l] || []).push(nm(num) + (tag ? ' (' + tag + ')' : ''));
  console.log(gm, n, JSON.stringify(subs));
}
