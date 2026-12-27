// Runs all checks side by side and ends with an error when one of them fails. Usage: npm test
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-test-')), same = path.join(tmp, 'facts.js');
const run = (name, cmd, args, after) => new Promise(done => {
  const t0 = Date.now(), p = spawn(cmd, args, { cwd: root }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('error', e => done({ name, bad: true, out: String(e) }));
  p.on('close', code => { let bad = code !== 0, more = ''; if (!bad && after) { more = after(out); bad = !!more; } done({ name, bad, out: out.trim() + (more ? '\n' + more : ''), sec: (Date.now() - t0) / 1000 }); });
});
const python = process.platform === 'win32' ? 'python' : 'python3';
const R = await Promise.all([
  run('routes: nothing faster than light, bad weather never faster', 'node', ['tools/allpairs.js']),
  run('data: every link with its sources', 'node', ['tools/audit.js']),
  run('texts: figures agree with the data', 'node', ['tools/prose.js']),
  run('texts about pairs of cities: numbers and sources', 'node', ['tools/pair.mjs', '--check']),
  run('texts: filler and clichés', 'node', ['tools/slop.mjs']),
  run('no private text in any file', 'node', ['tools/private.mjs']),
  run('links: times agree with the research', 'node', ['tools/merge.mjs', 'research', 'research'], o => /\b[1-9]\d* times? changed/.test(o) ? 'src/links.js differs from research/. Run: node tools/merge.mjs research research --write' : ''),
  run('sources: facts.js is up to date', 'node', ['tools/facts.mjs', 'research', 'research', same], () => fs.readFileSync(same, 'utf8') === fs.readFileSync(path.join(root, 'src/facts.js'), 'utf8') ? '' : 'src/facts.js is old. Run: node tools/facts.mjs research research src/facts.js'),
  run('second calculation, parts 1 to 3', python, ['tools/recompute.py', '--parts', '1,2,3']),
  run('second calculation, parts 4 to 6', python, ['tools/recompute.py', '--parts', '4,5,6']),
]);
fs.rmSync(tmp, { recursive: true, force: true });
for (const r of R) { const v = process.argv.includes('-v') || r.bad; console.log(`${r.bad ? 'FAILED' : 'ok    '} ${r.name}${r.sec ? ` (${r.sec.toFixed(0)} s)` : ''}`); if (v) console.log(r.out.split('\n').slice(-60).map(l => '       ' + l).join('\n')); }
process.exit(R.some(r => r.bad) ? 1 : 0);
