// A small web server for your own computer. Nobody else can reach it: it listens on 127.0.0.1 only.
// Usage: node tools/serve.mjs [folder] [port]     Without a folder it shows site/, the result of the build.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
export function serve(folder, port) {
  const root = fs.realpathSync(folder) + path.sep, no = r => { r.writeHead(404); r.end(); };
  const server = http.createServer((q, r) => {
    let file; try { file = path.join(root, path.normalize('/' + decodeURIComponent(q.url.split(/[?#]/)[0]))); if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); file = fs.realpathSync(file); } catch { return no(r); }
    if (!file.startsWith(root)) return no(r); // never a file outside the folder
    r.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); fs.createReadStream(file).on('error', () => r.destroy()).pipe(r);
  });
  return new Promise((ok, bad) => { server.on('error', bad); server.listen(port, '127.0.0.1', () => ok(server)); });
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) { const here = path.dirname(fileURLToPath(import.meta.url)), s = await serve(process.argv[2] || path.join(here, '../site'), +(process.argv[3] || 8080)); console.log(`http://127.0.0.1:${s.address().port}/`); }
