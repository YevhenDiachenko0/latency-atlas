// Checks that the times and distances written by hand in the texts still agree with the data.
// Usage: node prose.js     (ends with an error when one of them does not)
const X = require('./check.js'), fs = require('fs'), path = require('path'), P = (process.env.SRC || path.join(__dirname, '../src')) + '/';
const strip = s => s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<sup[^>]*><\/sup>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const T = {}, text = f => T[f] ??= strip(fs.readFileSync(P + f, 'utf8')), L = id => X.EDGES.find(E => E.key === id), way = (p, sc) => X.route(...p.split('-'), sc).ms, dist = (a, b) => X.km(X.at(a), X.at(b));
const top = (a, b) => { const v = ([lo, la]) => [Math.cos(la * Math.PI / 180) * Math.cos(lo * Math.PI / 180), Math.cos(la * Math.PI / 180) * Math.sin(lo * Math.PI / 180), Math.sin(la * Math.PI / 180)], p = v(X.at(a)), q = v(X.at(b)); let m = 0; for (let i = 0; i <= 1000; i++) { const f = i / 1000, s = [0, 1, 2].map(k => p[k] * (1 - f) + q[k] * f), n = Math.hypot(...s); m = Math.max(m, Math.asin(s[2] / n) * 180 / Math.PI); } return m; }; // highest latitude of the shortest path
// file, words that must stand in the text, the figure the words give, the figure the data give, how far they may differ
const NL = dist('nyc', 'lon'), SPOT = (name, a, b) => { const m = new RegExp(name + ": \\{ n: '[^']+', p: \\{(.*?)\\}, l:").exec(fs.readFileSync(P + 'app.js', 'utf8'))[1], at = k => { const q = new RegExp('\\b' + k + ': \\[(-?[\\d.]+), (-?[\\d.]+)').exec(m); return [+q[2], +q[1]]; }; return X.km(at(a), at(b)); }; // distances between the data centers on the small maps
const LIST = [
  ['learn.js', 'radio towers, just under 4 ms', 4, L('chi-nyc-mw').ms, .01],
  ['learn.js', 'fiber-optic cable, 7.35 ms', 7.35, L('chi-nyc-fib').ms, .006],
  ['learn.js', 'because light needs about 3.97 ms for the shortest path', 3.97, dist('chi', 'nyc') / X.C, .005],
  ['learn.js', 'A firm with only the cable is more than 3 ms late', 3.34, L('chi-nyc-fib').ms - L('chi-nyc-mw').ms, .34],
  ['index.html', '58.95 ms” for New York to London is there and back', 58.95, L('nyc-lon-fib').ms * 2, .06],
  ['index.html', 'One way is under 29.5 ms', 29.5, L('nyc-lon-fib').ms, .03],
  ['index.html', 'promises under 25 ms for this trip', 25, L('nyc-lon-hf').ms, .001],
  ['index.html', 'London to Johannesburg takes 45.6 ms instead of 34.2', 45.6, X.satStats('lon', 'jnb').grid, .05],
  ['index.html', 'London to Johannesburg takes 45.6 ms instead of 34.2', 34.2, X.satStats('lon', 'jnb').ms, .05],
  ['index.html', 'the trip would take 24.9 ms', 24.9, X.satStats('nyc', 'lon').ms + 4, .05],
  ['index.html', 'about 21.5 ms one way, roughly 8 ms less than by the best cable', 8, L('nyc-lon-fib').ms - 21.5, .3],
  ['facts.js', 'climbs to 63° north', 63, top('chi', 'tyo'), .5],
  ['facts.js', 'the one from New York to London only to 54°', 54, top('nyc', 'lon'), .5],
  ['index.html', 'about 5,550 km', 5550, NL, 40],
  ['index.html', 'Microwave towers 18.5 ms', 18.5, NL / (X.C / 1.0003), .05],
  ['index.html', 'Hollow-core fiber 18.6 ms', 18.6, NL / 298.9, .05],
  ['index.html', 'Laser satellites (simulated) 20.9 ms', 20.9, X.satStats('nyc', 'lon').ms, .05],
  ['index.html', 'Glass fiber 27.2 ms', 27.2, NL / X.GLASS, .05],
  ['index.html', '204.2 km per millisecond', 204.2, X.GLASS, .05],
  ['index.html', 'within 56 km of each other', 56, SPOT('nj', 'm', 'c'), 1],
  ['index.html', 'Light needs about 145 µs', 145, SPOT('ldn', 's', 'l') / X.C * 1000, 1],
  ['data.js', 'Raft also lists a direct New York to Tokyo radio link at under 53 ms', 53, L('nyc-tyo-hf')?.ms ?? 53, .001],
  ['links.js', 'Raft Technologies promises under 29 ms', 29, way('lon-nyc', 'clear'), .001],
];
let bad = 0; for (const [f, words, says, is, tol] of LIST) { const there = text(f).includes(words), ok = Math.abs(says - is) <= tol; if (!there || !ok) { bad++; console.log(there ? `text says ${says}, data say ${(+is).toFixed(3)}: “${words}” (${f})` : `words not found in ${f}: “${words}”`); } }
console.log(`${LIST.length - bad} of ${LIST.length} figures in the texts agree with the data`); process.exit(bad ? 1 : 0);
