// Writes checked times from the research files into src/links.js. Prints every change; add --write to save it.
// Usage: node merge.mjs <folder with links.json> <folder with *.final.json and decisions.json> [--write]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { us } from './words.mjs';
const [, , INV, RES, save] = process.argv, here = path.dirname(fileURLToPath(import.meta.url)), file = path.join(here, '../src/links.js'), text = fs.readFileSync(file, 'utf8'), cut = text.indexOf('DATA.edges = [');
const L = JSON.parse(text.slice(cut + 13).replace(/;\s*$/, '')), by = Object.fromEntries(L.map(e => [e.id, e])), M = { microwave: 'mw', shortwave: 'hf', 'radio and cable mix': 'hy', fibre: 'fib' }, n = {}, key = {};
for (const l of JSON.parse(fs.readFileSync(path.join(INV, 'links.json')))) { const k = `${l.a}-${l.b}-${M[l.medium]}`; n[k] = (n[k] || 0) + 1; key[l.id] = n[k] > 1 ? k + n[k] : k; }
const FLAG = { limit: 'lim', quoted: 'qt', measured: 'ord' }, kind = e => e.ms === undefined ? 'calculated' : e.lim ? 'limit' : e.qt ? 'quoted' : e.ord ? 'measured' : 'published', DEC = JSON.parse(fs.readFileSync(path.join(RES, 'decisions.json'))); let ch = 0;
for (const f of fs.readdirSync(RES).filter(f => f.endsWith('.final.json') && !f.startsWith('topic'))) for (const q of JSON.parse(fs.readFileSync(path.join(RES, f)))) {
  const e = by[key[q.id]], d = DEC[key[q.id]] || {}; if (!e) continue; const was = `${kind(e)} ${e.ms ?? ''}`; // links dropped as duplicates are not in the file any more
  const t = d.calc ? {} : d.set || (d.take ? { kind: d.kind, one_way_ms: d.take } : { ...q.time, ...(d.kind && { kind: d.kind }) }); if (d.calc) { if (e.ms !== undefined) console.log(`!! ${e.id}: decided to calculate, but the file has ${was}`); continue; }
  if (!t.kind || t.kind === 'none' || !t.one_way_ms) { if (e.ms !== undefined) console.log(`!! ${q.id} ${e.id}: the page has ${was}, the research found no time`); continue; }
  const ms = +(+t.one_way_ms).toFixed(4); for (const k of ['lim', 'qt', 'ord']) delete e[k]; e.ms = ms; if (FLAG[t.kind]) e[FLAG[t.kind]] = 1; const now = `${kind(e)} ${e.ms}`; if (now !== was) { ch++; console.log(`${q.id} ${e.id}: ${was} -> ${now}`); }
}
const TXT = path.join(RES, 'texts.json'); if (fs.existsSync(TXT)) { const T = JSON.parse(fs.readFileSync(TXT)); let c = 0; for (const e of L) if (T[e.id]) { const w = us(T[e.id].text); if ((e.op || '') !== w) c++; if (w) e.op = w; else delete e.op; } console.log(c, 'texts changed'); } // the sentence that stands first on a link's card
const O = ['id', 'm', 'a', 'b', 'stops', 'ms', 'back', 'lim', 'qt', 'ord', 'hy', 'one', 'sea', 'cab', 'cabms', 'land', 'k', 'hopN', 'hrs', 'op', 'via'], row = e => JSON.stringify(Object.fromEntries(O.filter(k => e[k] !== undefined).map(k => [k, e[k]])));
for (const e of L) { const odd = Object.keys(e).filter(k => !O.includes(k)); if (odd.length) throw Error(e.id + ' has unknown fields: ' + odd); }
console.log(ch, 'times changed'); if (save === '--write') { fs.writeFileSync(file, text.slice(0, cut) + 'DATA.edges = [\n' + L.map(row).join(',\n') + '\n];\n'); console.log('saved'); }
