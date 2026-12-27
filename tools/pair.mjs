// Everything the atlas knows about a pair of cities, as plain text with the addresses of the sources.
// Usage: node tools/pair.mjs nyc-lon [chi-nyc ...]     node tools/pair.mjs --check compares every number in pages/pairs.json with the data
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { engine } from './engine.mjs';
const X = engine(), { city, route, straight, satStats, ordinary, noteOf, tm, path: way, prov, proof, FACTS, kmf, fmt, cityName, EDGES } = X, here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const plain = s => String(s ?? '').replace(/<\/dt>/g, ': ').replace(/<\/b>(?=\S)/g, ' ').replace(/<\/(div|li|p)>/g, '\n').replace(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '$2 [$1]').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'), WX = { clear: 'clear sky', rain: 'heavy rain', storm: 'solar storm', both: 'rain and solar storm' };
export function sheet(a, b) {
  const O = [], say = t => O.push(t), L = straight(a, b), S = satStats(a, b), N = ordinary(a, b), seen = new Map(); say(`# ${city[a].n} to ${city[b].n} (${a}-${b})\nStraight distance ${kmf(L.len)} km. Light limit ${fmt(L.ms)} one way. ${S ? `Simulated satellites about ${fmt(S.ms)}.` : 'No satellites: the trip is shorter than 1,000 km.'} ${N ? `An ordinary network needs ${fmt(N[0] / 2)} one way, ${N[0]} ms there and back${N[2] ? ` (${N[2]})` : ''}.` : ''}`);
  for (const [f, t] of [[a, b], [b, a]]) for (const w of Object.keys(WX)) { const r = route(f, t, w); say(`${city[f].n} to ${city[t].n}, ${WX[w]}: ${tm(r)} ${plain(way(r))} [${r.legs.map(l => `${l.E.key}: ${tm({ ...l.E, ms: l.ms })}, ${proof(l.E)}`).join(' + ')}]`); for (const l of r.legs) seen.set(l.E.key, l.E); }
  const note = noteOf(a, b) || noteOf(b, a); if (note) say('Remark on the page: ' + plain(note[0]));
  for (const E of seen.values()) say(`\n## Link ${E.key}: ${cityName(E.a)} to ${cityName(E.b)}, ${tm(E)}, ${proof(E)}\nCard: ${E.op || ''}\n${plain(prov(E)).trim()}`);
  for (const E of EDGES) if ((E.a === a && E.b === b || E.a === b && E.b === a) && !seen.has(E.key)) say(`\n## Also between them: ${E.key}, ${tm(E)}, ${proof(E)}\nCard: ${E.op || ''}\n${plain(prov(E)).trim()}`);
  for (const id of [a, b]) { const c = city[id]; say(`\n## ${c.n}\n${c.mk || ''} ${c.open ? `${c.open} to ${c.close}, local time` : ''}. ${c.more || ''}\nData centers: ${(c.dc || []).map(d => d.join(' at ')).join('; ')}\nFirms with an office: ${(c.firms || []).join(', ')}`); }
  return O.join('\n');
}
const args = process.argv.slice(2);
if (args[0] === '--check') {
  let bad = 0, n = 0; const NUM = /\d[\d,]*(?:\.\d+)?(?=[\s\u00a0]*(?:ms|µs|km|kbit|Mbit|Gbit|Tbit|%))/g; for (const p of JSON.parse(fs.readFileSync(path.join(here, 'pages/pairs.json'), 'utf8'))) { const S = sheet(p.a, p.b), all = [p.lead, ...p.text].join(' '), cited = [...all.matchAll(/\{([a-z0-9:.-]+)\}/g)].map(m => m[1].startsWith('link:') ? '' : (FACTS.fact[m[1]] || [''])[0]).join(' '), known = new Set((S + ' ' + cited).match(/\d[\d,]*(?:\.\d+)?/g).map(v => +v.replace(/,/g, '')));
    for (const m of [p.lead, ...p.text].join(' ').matchAll(/\{([^{}]+)\}/g)) if (m[1].startsWith('link:') ? !FACTS.links[m[1].slice(5)] : !FACTS.fact[m[1]]) { bad++; console.log(`${p.a}-${p.b}: no source with the name ${m[1]}`); }
    for (const v of all.match(NUM) || []) { n++; const x = +v.replace(/,/g, ''); if (![...known].some(k => Math.abs(k - x) < 1e-9 || (v.split('.')[1] || '').length < 2 && Math.abs(k - x) <= .05 * (v.includes('.') ? 1 : 10) + 1e-9 && /about|under/.test(all.slice(Math.max(0, all.indexOf(v) - 14), all.indexOf(v))))) { bad++; console.log(`${p.a}-${p.b}: ${v} isn't in the data: …${all.slice(Math.max(0, all.indexOf(v) - 50), all.indexOf(v) + 40)}…`); } } }
  console.log(`${n - bad} of ${n} numbers in the texts about pairs agree with the data`); process.exit(bad ? 1 : 0);
}
for (const p of args) console.log(sheet(...p.split('-')) + '\n'); if (!args.length) console.log(Object.entries(FACTS.fact).filter(([, v]) => v[0]).map(([k, v]) => `{${k}} ${plain(v[0])}`).join('\n'));
