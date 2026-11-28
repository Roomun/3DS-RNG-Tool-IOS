const fs = require('fs'), p = fs.readFileSync('index.html', 'utf8');
const seg = p.slice(p.indexOf('const DEX6 = '), p.indexOf('const hGame'));
const H = new Function(seg + '; return { HORDE6, hordeSpecies, DEX6 };')();
const SB = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), nm = s => H.DEX6.n[s - 1] || s;
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+-\s+.*$/, '').trim();
let diffs = 0;
for (const [ver, gm, alt, sgame, tagMe] of [['X', 'xy', false, 'xy', 'X'], ['Y', 'xy', true, 'xy', 'Y'], ['OR', 'oras', false, 'oras', 'OmegaRuby'], ['AS', 'oras', true, 'oras', 'AlphaSapphire']]) {
  const sb = {}, add = (l, s) => { (sb[norm(l)] = sb[norm(l)] || new Set()).add(s); };
  for (const [num, tag, locs] of SB[sgame].species) if (!tag || tag === tagMe) locs.forEach(l => add(l, num));
  for (const [loc, a, b, c, d] of SB[sgame].mixed) { const [m1, o1] = alt ? [c, d] : [a, b]; add(loc, m1); add(loc, o1); }
  const app = {};
  for (const a of H.HORDE6[gm]) { const k = norm(a[2]); app[k] = app[k] || new Set(); for (const t of [0, 1, 2]) H.hordeSpecies(gm, alt, a, t).forEach(x => app[k].add(x)); }
  for (const k of new Set([...Object.keys(sb), ...Object.keys(app)])) {
    const A = app[k] || new Set(), B = sb[k] || new Set();
    const onlyApp = [...A].filter(x => !B.has(x)), onlySb = [...B].filter(x => !A.has(x));
    if (onlyApp.length || onlySb.length) { diffs++; console.log(ver.padEnd(3), k.padEnd(18), (app[k] ? '' : '[not in app] ') + (sb[k] ? '' : '[not on Serebii] ') + (onlyApp.length ? 'only app: ' + onlyApp.map(nm).join(', ') + '  ' : '') + (onlySb.length ? 'only Serebii: ' + onlySb.map(nm).join(', ') : '')); }
  }
}
console.log('location/version differences:', diffs);
// sub-area names: which Serebii sub-locations hold each app area's species
for (const [gm, sgame] of [['oras', 'oras'], ['xy', 'xy']]) {
  const byName = {}; H.HORDE6[gm].forEach(a => (byName[a[2]] = byName[a[2]] || []).push(a));
  for (const [n, list] of Object.entries(byName)) if (list.length > 1) for (const a of list) {
    const sp = new Set([0, 1, 2].flatMap(t => H.hordeSpecies(gm, false, a, t)));
    const subs = {}; for (const [num, tag, locs] of SB[sgame].species) for (const l of locs) if (norm(l) === norm(n)) (subs[l] = subs[l] || new Set()).add(num);
    const fit = Object.entries(subs).filter(([l, s]) => [...sp].every(x => s.has(x)) && [...s].every(x => sp.has(x))).map(([l]) => l);
    console.log('area', n, a[1], [...sp].map(nm).join('/'), '→', fit.join(', ') || '(no exact sub-location match)');
  }
}
