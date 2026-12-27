// node unused.mjs [--write]   finds the short source codes in src/data.js that no text and no measurement uses, and takes them out
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import vm from 'vm';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/'), file = dir + 'data.js', text = fs.readFileSync(file, 'utf8'), box = { window: {} }; vm.createContext(box);
const DATA = vm.runInContext(text + '\n;DATA', box), used = new Set([...Object.values(DATA.net), ...Object.values(DATA.notes)].flatMap(v => v[1])); // the page asks for these codes in two places: public network times and route notes
const all = Object.keys(DATA.src), idle = all.filter(k => !used.has(k)); console.log(`${all.length} short source codes, ${used.size} used: ${[...used].join(' ')}`); console.log(idle.length ? `${idle.length} not used: ${idle.join(' ')}` : 'all are used');
if (process.argv.includes('--write') && idle.length) { let t = text, n = 0; for (const k of idle) { const r = new RegExp(`^ *${k}: \\[.*\\],?\\n`, 'm'); if (r.test(t)) { t = t.replace(r, ''); n++; } } fs.writeFileSync(file, t); console.log(`took out ${n}`); }
