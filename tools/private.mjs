// No private text may leave this folder. private-words.txt holds one word per line and stays on your computer (see .gitignore).
// build.mjs looks through everything it makes. Usage for all files of the repository: node tools/private.mjs
// The credit line at the bottom of the page and the address of the repository are the two places that name a person.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), own = path.join(root, 'private-words.txt');
const words = [...(fs.existsSync(own) ? fs.readFileSync(own, 'utf8').split('\n').map(w => w.trim()).filter(Boolean) : [])], find = list => new RegExp('.{0,60}(' + list.map(w => w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|') + ').{0,60}', 'gi');
export const privateText = (text, more = []) => text.replace(/base64,[A-Za-z0-9+/=]+/g, 'base64').replace(/<footer id="credit">[\s\S]*?<\/footer>/g, '').replace(/(?:https:\/\/)?github\.com\/YevhenDiachenko0\/latency-atlas/g, '').match(find(['/users/', ...more, ...words]));
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(f => f && f !== 'tools/private.mjs' && fs.statSync(path.join(root, f), { throwIfNoEntry: false })?.isFile()), bad = [];
  for (const f of files) { const hit = privateText(fs.readFileSync(path.join(root, f), 'latin1')) || privateText(fs.readFileSync(path.join(root, f), 'utf8')) || privateText(f); if (hit) bad.push(`${f}: ${hit.slice(0, 3).join(' | ').slice(0, 300)}`); }
  console.log(bad.length ? bad.join('\n') : `no private text in ${files.length} files${words.length ? '' : ' (private-words.txt is missing, so only paths of a computer were looked for)'}`); process.exit(bad.length ? 1 : 0);
}
