// Looks for holes in the data. Prints a list of remarks and ends with an error when a rule is broken.
// Usage: node audit.js
const X = require('./check.js'), fs = require('fs'), path = require('path'), D = X.DATA, SRC = process.env.SRC || path.join(__dirname, '../src'), list = s => [].concat(s || []);
const w = {}; new Function('window', fs.readFileSync(path.join(SRC, 'facts.js'), 'utf8'))(w); const F = w.FACTS; let broken = 0;
const rule = (name, bad) => { if (bad.length) broken++; console.log(`${bad.length ? 'BROKEN' : 'ok    '} ${name}${bad.length ? ': ' + bad.join(' | ') : ''}`); }, note = (name, l) => console.log(`       ${name}: ${l.length ? l.join(' | ') : 'none'}`);
const known = s => D.src[s] || /^ripe:\d+(:\d+)?$/.test(s);
// 1. every link on the page has a record with an opened source for its path or its time
const live = X.EDGES.filter(E => !E.off);
rule('links without a record', live.filter(E => !F.links[E.key]).map(E => `${E.key} ${E.ms}`));
rule('links whose record has no source', live.filter(E => F.links[E.key] && !F.links[E.key].s.length && !F.links[E.key].t?.s.length).map(E => E.key));
rule('a time on the page that is not the time of its record', live.filter(E => { const t = F.links[E.key]?.t; return !E.est && (!t || Math.abs(t.ms - E.ms) > .006); }).map(E => `${E.key} ${E.ms}`));
// 2. measurements on ordinary networks
const net = Object.entries(D.net), slow = [];
rule('measurements without a known source', net.filter(([, v]) => !known(v[1])).map(([k, v]) => `${k} ${v[1]}`));
rule('measured faster than straight glass', net.filter(([k, v]) => v[0] / 2 < X.km(X.at(k.slice(0, 3)), X.at(k.slice(4))) / 204.2).map(([k, v]) => `${k} ${v[0]}`));
for (const [k, v] of net) { const r = X.route(k.slice(0, 3), k.slice(4), 'both'); if (r.ms * 2 > v[0] * 1.02) slow.push(`${k} cable ${(r.ms * 2).toFixed(1)}, measured ${v[0]}${v[2] ? ` (${v[2]})` : ''}`); }
note('the best cable is slower than an ordinary network, there and back', slow);
// 3. weather never makes a route quicker
const order = []; for (const p of D.cities) for (const q of D.cities) if (p.id !== q.id) { const r = {}; for (const s of ['clear', 'rain', 'storm', 'both']) r[s] = X.route(p.id, q.id, s).ms; if (r.clear > r.rain + 1e-6 || r.clear > r.storm + 1e-6 || r.rain > r.both + 1e-6 || r.storm > r.both + 1e-6) order.push(`${p.id}-${q.id}`); }
rule('pairs that get quicker in worse weather', order);
// 4. short names of sources
const used = new Set([...D.edges.map(e => e.src), ...net.map(([, v]) => v[1]), ...Object.values(D.notes).map(v => v[1]), ...(D.air || []).map(v => v.src)].flatMap(list));
rule('short names without a source', [...used].filter(s => !known(s))); rule('sources that nothing uses', Object.keys(D.src).filter(s => !used.has(s)));
// 5. a direct cable that is much slower than a detour through a third city
const tri = new Map(); for (const p of D.cities) for (const q of D.cities) if (p.id < q.id) { const d = X.route(p.id, q.id, 'both').ms; for (const m of D.cities) if (m !== p && m !== q) { const v = X.route(p.id, m.id, 'both').ms + X.route(m.id, q.id, 'both').ms, k = `${p.id}-${q.id}`; if (v < d * .93 && !(tri.get(k)?.v < v)) tri.set(k, { v, t: `${k} by ${m.id} ${d.toFixed(1)} against ${v.toFixed(1)}` }); } }
note('slower than a detour', [...tri.values()].map(t => t.t));
process.exit(broken ? 1 : 0);
